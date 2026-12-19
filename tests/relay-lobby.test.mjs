import test from 'node:test';
import assert from 'node:assert/strict';
import {localRelay,road,circuit} from './fixtures/room-relay.mjs';

async function pair(t,desc=circuit,env={}){
  const open=await localRelay(t,env),h=await open(),b=await open();
  const created=await h.ask({...desc,t:'create',config:desc.mode==='race'?{ai:6}:{}},'created');
  assert.equal(created.version,1);
  const {code}=created;
  const joined=await b.ask({...desc,t:'join',code},'joined');
  assert.equal(joined.version,2);
  await h.get('members',m=>m.version===2);
  const ready=async(version=2)=>{
    for(const user of [h,b])user.send({t:'ready',version,build:desc.build,ready:true});
    await h.get('members',m=>m.version===version&&m.list.every(p=>p.ready));
  };
  return {open,h,b,code,ready,id:joined.id};
}
const ai=Array.from({length:6},(_,i)=>({type:'s2000',name:'AI'+i}));
test('lobby settings require host and current version, car and roster changes invalidate readiness',async t=>{
  const {h,b,ready,id}=await pair(t);
  await ready();
  const config={t:'roomConfig',version:2,config:{weather:'rain',time:'dusk',laps:4}};
  assert.equal((await b.ask(config,'err')).reason,'host');
  assert.equal((await h.ask({...config,config:{laps:14}},'err')).reason,'config');
  const changed=await h.ask(config,'members',m=>m.version===3);
  assert.equal(changed.config.weather,'rain');
  assert.equal(changed.config.ai,6);
  assert.ok(changed.list.every(m=>!m.ready));
  const stale=await h.ask({...config,config:{time:'night'}},'err');
  assert.equal(stale.version,3);
  assert.deepEqual(stale.config,changed.config);
  await ready(3);
  const cleared=await b.ask({t:'sync',version:3,car:'c6z06',name:'Bob'},'members',m=>m.version===4);
  assert.ok(cleared.list.every(m=>!m.ready));
  assert.equal((await h.ask({t:'prepare',version:4,ai},'err')).reason,'ready');
  assert.equal((await b.ask({t:'kick',version:4,id:1},'err')).reason,'host');
  const after=await h.ask({t:'kick',version:4,id},'members',m=>m.version===5);
  assert.equal(after.list.length,1);
  await b.get('removed');
});
test('one confirmed start for both sides, stale load/guest start rejected, AI capped and race locked',async t=>{
  const {h,b,ready,open,code}=await pair(t);
  await ready();
  for(const type of ['prepare','start'])assert.equal((await b.ask({t:type,version:2},'err')).reason,'host');
  const prep={t:'prepare',version:2,ai};
  h.send(prep);h.send(prep);
  const p=await h.get('prepare');
  assert.equal(p.round,1);
  assert.equal((await h.get('err')).reason,'state');
  assert.equal((await b.get('prepare')).round,p.round);
  const loaded={t:'loaded',version:2,round:p.round,build:circuit.build};
  assert.equal((await b.ask({...loaded,round:0},'err')).reason,'round');
  h.send(loaded);b.send(loaded);
  const a=await h.get('start');
  assert.deepEqual(a,await b.get('start'));
  assert.equal(a.slots.length,8);
  assert.equal(new Set(a.slots.map(s=>s.id)).size,8);
  assert.deepEqual(a.slots.map(s=>s.slot),[0,1,2,3,4,5,6,7]);
  assert.equal((await h.ask(loaded,'err')).reason,'state');
  assert.equal((await h.ask({t:'roomConfig',version:2,config:{weather:'rain'}},'err')).reason,'state');
  assert.equal((await (await open()).ask({...circuit,t:'join',code},'err')).reason,'state');
  assert.ok(!h.messages.some(m=>m.t==='start'));
  const back=await h.ask({t:'finish',round:1,rows:[]},'members',m=>m.version===3);
  assert.ok(back.list.every(m=>!m.ready&&!m.loaded));
});
test('road loading timeout identifies seat and missing resource, wait and cancel discard late load',async t=>{
  const {h,b,ready,id}=await pair(t,road,{RELAY_LOAD_MS:'90'});
  assert.equal((await h.ask({t:'roomConfig',version:2,config:{ai:2}},'err')).reason,'config');
  await ready();
  const p=await h.ask({t:'prepare',version:2},'prepare');
  assert.equal(p.slots.length,2);
  const msg={t:'loaded',version:2,round:p.round,build:road.build};
  h.send(msg);b.send({...msg,t:'loading',resource:'terrain'});
  const slow=await h.get('loadTimeout');
  assert.deepEqual(slow.missing,[{id,resource:'terrain'}]);
  await h.ask({t:'wait',round:p.round,version:2},'loadTimeout');
  const cancel=await h.ask({t:'cancel',round:p.round,version:2},'members',m=>m.version===3);
  assert.equal(cancel.state,'lobby');
  assert.ok(cancel.list.every(m=>!m.loaded&&!m.ready));
  await b.ask(msg,'err');
  assert.ok(!h.messages.some(m=>m.t==='start'));
});
test('departure during load cancels the tentative grid without starting',async t=>{
  const {h,b,ready}=await pair(t);
  await ready();
  await h.ask({t:'prepare',version:2,ai},'prepare');
  b.send({t:'leave'});
  const news=await h.get('members',m=>m.version===3);
  assert.equal(news.state,'lobby');
  assert.equal(news.list[0].ready,false);
  assert.ok(!h.messages.some(m=>m.t==='start'));
});

test('unverified assets, malformed lobby values and forged grids cannot start a second round',async t=>{
  const {h,b,ready,open,code}=await pair(t);
  const stale=await b.ask({t:'ready',version:2,ready:true,build:'old'},'err');
  assert.equal(stale.reason,'build');
  for(const config of [{skill:'none'},{weather:'offline'},{meeting:'lambton'},{ai:4.5},{time:'local'},null]){
    assert.equal((await h.ask({t:'roomConfig',version:2,config},'err')).reason,'config');
  }
  await ready();
  assert.equal((await h.ask({t:'prepare',version:2,ai:[]},'err')).reason,'config');
  const prep=await h.ask({t:'prepare',version:2,ai,slots:[{id:42}]},'prepare');
  assert.equal(prep.slots[0].id,1);
  assert.equal((await (await open()).ask({...circuit,t:'join',code},'err')).reason,'state');
  assert.equal((await b.ask({t:'loaded',version:2,round:prep.round,build:'old'},'err')).reason,'build');
  assert.equal((await b.ask({t:'cancel',version:2,round:prep.round},'err')).reason,'host');
  await h.ask({t:'cancel',version:2,round:prep.round},'members',m=>m.version===3);
  await ready(3);
  const next=await h.ask({t:'prepare',version:3,ai},'prepare');
  assert.ok(next.round>prep.round);
  assert.equal((await b.ask({t:'loaded',version:3,round:prep.round,build:circuit.build},'err')).reason,'round');
});

test('ten race rounds leave no ready status, host-only finish and round gates stay monotonic',async t=>{
  const {h,b,ready}=await pair(t);
  for(let round=1;round<=10;round++){
    const version=round+1;
    await ready(version);
    await h.ask({t:'prepare',version,ai},'prepare',m=>m.round===round);
    for(const p of [h,b])p.send({t:'loaded',round,version,build:circuit.build});
    const start=await h.get('start');
    assert.deepEqual(start,await b.get('start'));
    assert.equal(start.round,round);
    assert.equal(start.slots.length,8);
    assert.equal((await b.ask({t:'finish',round},'err')).reason,'host');
    assert.equal((await h.ask({t:'finish',round:round-1},'err')).reason,'round');
    h.send({t:'finish',round,rows:[]});
    const lobby=await b.get('members',m=>m.version===version+1);
    assert.equal(lobby.state,'lobby');
    assert.ok(lobby.list.every(p=>!p.ready&&!p.loaded));
  }
});
