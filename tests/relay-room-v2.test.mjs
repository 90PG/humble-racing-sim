import test from 'node:test';
import assert from 'node:assert/strict';
import {localRelay,road,circuit} from './fixtures/room-relay.mjs';

test('legacy bytes and lobby messages survive beside an inspectable version two road room',async t=>{
  const open=await localRelay(t),host=await open(),other=await open(),guest=await open();
  const first=await host.ask({t:'create',stage:'test-loop'},'created');
  assert.ok(!('room' in first));
  const {code,room}=await other.ask({...road,t:'create',capacity:4},'created');
  assert.equal(room.capacity,2);
  assert.equal(room.region,'wellington');
  const summary=await guest.ask({t:'inspect',code},'inspection');
  assert.equal(summary.count,1);
  assert.equal(summary.room.build,road.build);
  assert.ok(!('ticket' in summary));
  assert.equal((await guest.ask({...road,site:'main',t:'join',code},'err')).reason,'site');
  assert.equal((await guest.ask({...road,build:'old',t:'join',code},'err')).reason,'build');
  assert.equal((await guest.ask({t:'join',code},'err')).reason,'protocol');
  assert.equal((await guest.ask({t:'inspect',code},'inspection')).count,1);
  await guest.ask({t:'join',code:first.code},'joined');
  host.send(Uint8Array.from([1,4,0,6]));
  assert.deepEqual((await guest.get('bytes')).bytes,[1,4,0,6]);
  guest.send(Uint8Array.from([2,33]));
  assert.deepEqual((await host.get('bytes')).bytes,[2,2,33]);
  const b=await open(),c=await open();
  await b.ask({...road,t:'join',code},'joined');
  assert.equal((await c.ask({...road,t:'join',code},'err')).reason,'full');
});

test('capability limits admission but preserves a reserved seat',async t=>{
  const open=await localRelay(t,{RELAY_ROAD_CAPACITY:'4'});
  const host=await open(),{code,room}=await host.ask({...road,t:'create',capacity:4},'created');
  assert.equal(room.capacity,4);
  const b=await open(),join={...road,t:'join',code};
  const {id,ticket}=await b.ask(join,'joined');
  for(let i=0;i<2;i++)await (await open()).ask(join,'joined');
  const fifth=await open();
  assert.equal((await fifth.ask(join,'err')).reason,'full');
  b.ws.close();
  await host.get('members',m=>m.list.some(x=>x.id===id&&x.away));
  assert.equal((await fifth.ask(join,'err')).reason,'full');
  assert.equal((await fifth.ask({...road,t:'resume',id,code,ticket},'resumed')).id,id);
});

test('road switch leaves version two circuits and legacy creation usable',async t=>{
  const open=await localRelay(t,{RELAY_ROAD_ROOMS:'0'}),host=await open();
  assert.equal((await host.ask({...road,t:'create'},'err')).reason,'disabled');
  const info=await host.ask({...circuit,t:'create'},'created');
  assert.equal(info.room.mode,'race');
  assert.equal(info.room.capacity,8);
});
