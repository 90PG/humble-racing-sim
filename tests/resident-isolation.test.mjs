import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {localRelay,road,circuit} from './fixtures/room-relay.mjs';

test('road rooms isolate weather and controls while sharing the regional world',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'resident-isolation-'));
  t.after(()=>setTimeout(()=>rmSync(dir,{recursive:true,force:true}),400).unref());
  const edges=Array.from({length:1024},(_,id)=>({id,way:1,from:id,to:(id+1)%1024,
    x:0,z:id*100,endX:0,endZ:id*100+100,speed:10,length:100}));
  const graph=join(dir,'graph.gz');
  writeFileSync(graph,gzipSync(JSON.stringify({version:1,edges})));
  const open=await localRelay(t,{RELAY_RESIDENT_GRAPH:graph,RELAY_RESIDENT_STATE:join(dir,'state.json')});
  const h=await open(),other=await open();
  async function start(p,weather){
    const {code,version}=await p.ask({...road,t:'create'},'created');
    const cfg=await p.ask({t:'roomConfig',version,config:{weather}},'members',m=>m.version>version);
    p.send({t:'ready',version:cfg.version,build:road.build,ready:true});
    const {round}=await p.ask({t:'prepare',version:cfg.version},'prepare');
    const started=await p.ask({t:'loaded',round,version:cfg.version,build:road.build},'start');
    return {code,round,version:cfg.version};
  }
  const a=await start(h,'rain'), b=await start(other,'dry');
  const centres=[{x:0,z:1200}];
  const query=r=>({t:'residentNear',round:r,centres});
  const ar=await h.ask(query(a.round),'residentRows');
  const br=await other.ask(query(b.round),'residentRows');
  assert.ok(ar.rows.length && br.rows.length);
  assert.ok(Math.abs(ar.seconds-br.seconds)<3);
  assert.equal((await h.ask({t:'hostPause',round:a.round,paused:true},'hostPause')).paused,true);
  assert.equal((await h.ask(query(a.round),'err')).reason,'state');
  const change=await other.ask({t:'environment',round:b.round,version:b.version,tick:10,
    config:{traffic:'off',weather:'wet'}},'environment');
  assert.equal(change.config.traffic,'off');
  await new Promise(resolve=>setTimeout(resolve,850));
  assert.equal((await other.ask(query(b.round),'residentRows',undefined,2500)).round,b.round);
  const restored=await other.ask({t:'environment',round:b.round,version:change.version,tick:20,
    config:{traffic:'light'}},'environment');
  assert.equal(restored.config.traffic,'light');
  await h.ask({t:'hostPause',round:a.round,paused:false},'hostPause');
  assert.equal((await h.ask(query(a.round),'residentRows',undefined,2500)).round,a.round);
  const plane=await open();
  const flight={...circuit,stage:'aircraft-test'};
  await plane.ask({...flight,t:'create'},'created');
  assert.equal((await plane.ask(query(a.round),'err')).reason,'state');
  const guest=await open();
  const {id,ticket}=await guest.ask({...road,t:'join',code:a.code},'joined');
  guest.ws.close();
  const rejoined=await open();
  await h.get('members',m=>m.list.some(p=>p.id===id&&p.away));
  const resumed=await rejoined.ask({...road,t:'resume',code:a.code,id,ticket},'resumed');
  assert.equal(resumed.id,id);
  assert.equal((await rejoined.ask(query(a.round),'err')).reason,'host');
});
