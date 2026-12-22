// Exercise the regional control channel with real local WebSockets.
// node tests/resident-sockets.mjs path/to/graph.gz
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {localRelay,road} from './fixtures/room-relay.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';

test('regional subscriptions in eight local four-seat road rooms', {timeout:140000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'resident-sockets-'));
  const open=await localRelay(t,{RELAY_ROAD_CAPACITY:'4',RELAY_RESIDENT_GRAPH:process.argv[2],
    RELAY_RESIDENT_STATE:join(dir,'traffic.json')});
  t.after(async()=>{await wait(500);await rm(dir,{recursive:true,force:true})});
  const rooms=[];
  for(let i=0;i<8;i++){
    const host=await open();
    const {code,version}=await host.ask({...road,t:'create',capacity:4},'created');
    host.send({t:'ready',version,build:road.build,ready:true});
    const {round}=await host.ask({t:'prepare',version},'prepare');
    const start=await host.ask({t:'loaded',round,version,build:road.build},'start');
    assert.ok(start.resident);
    for(let j=0;j<3;j++){
      const guest=await open();
      const {id,start:joined}=await guest.ask({...road,t:'join',code},'joined');
      assert.equal(joined.residentSeconds,start.residentSeconds);
      guest.send({t:'roadReady',round,build:road.build,tick:108,base:2,id:1});
      await host.get('roadReady',m=>m.id===id);
      host.send({t:'roadAdmit',round,id});
      await guest.get('members',m=>m.list.find(p=>p.id===id)?.loaded);
    }
    rooms.push({host,round});
  }
  const points=WELLINGTON_ROOM.samples.map(s=>s.position);
  const batches=[],sizes=[];
  async function sample({host,round},i,spread){
    const centres=Array.from({length:4},(_,j)=>points[(i+(spread?j:0))%points.length]);
    const reply=await host.ask({t:'residentNear',round,centres},'residentRows',undefined,4000);
    assert.equal(reply.rows.length,new Set(reply.rows.map(c=>c.id)).size);
    assert.ok(reply.rows.length<=(spread?192:48));
    return reply;
  }
  const [a,...others]=rooms;
  const first=await sample(a,0,false);
  await a.host.ask({t:'hostPause',round:a.round,paused:true},'hostPause');
  const pause=Date.now();
  assert.equal((await a.host.ask({t:'residentNear',round:a.round,centres:[points[0]]},'err')).reason,'state');
  for(let i=0;i<45;i++){
    const start=performance.now();
    const result=await Promise.all(others.map((room,j)=>sample(room,j,!!(i%2))));
    batches.push(performance.now()-start);
    sizes.push(Buffer.byteLength(JSON.stringify(result)));
    await wait(Math.max(0,pause+2000*(i+1)-Date.now()));
  }
  await a.host.ask({t:'hostPause',round:a.round,paused:false},'hostPause',m=>!m.paused);
  const result=await Promise.all(rooms.map((room,i)=>sample(room,i,true)));
  assert.ok(result[0].seconds-first.seconds>=85);
  const p95=values=>values.sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
  console.log({rooms:rooms.length,connections:32,pausedSeconds:(Date.now()-pause)/1000,
    advanced:result[0].seconds-first.seconds,p95ActiveBatchMs:p95(batches),p95ActiveBatchBytes:p95(sizes)});
});
