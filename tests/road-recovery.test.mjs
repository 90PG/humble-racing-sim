import {localRelay,road} from './fixtures/room-relay.mjs';
import * as driving from '../src/js/application/driver/road-world.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
test('an open socket with a stalled tick freezes controls until both a fresh tick and a baseline arrive',()=>{
  const gate=driving.roadContinuity();
  gate.motion(90,1000);
  gate.baseline(90);
  assert.equal(gate.blocked(1100),false);
  gate.motion(90,2400);
  assert.equal(gate.blocked(2500),true);
  gate.motion(93,2600);
  assert.equal(gate.blocked(2600),true);
  gate.baseline(89);
  assert.equal(gate.blocked(2600),true);
  gate.baseline(93);
  assert.equal(gate.blocked(2600),false);
  gate.break();
  assert.equal(gate.blocked(2610),true);
  gate.baseline(93);
  assert.equal(gate.blocked(2610),true);
  gate.motion(96,2620);
  assert.equal(gate.blocked(2620),false);
});
for(const reason of ['left','timeout','lostWorld'])test('announce why a road host is gone: '+reason,async t=>{
  const open=await localRelay(t,{RELAY_RESUME_MS:'110'});
  const a=await open(),b=await open();
  const {code}=await a.ask({...road,t:'create'},'created');
  await b.ask({...road,t:'join',code},'joined');
  if(reason==='timeout')a.ws.close(4001);
  else a.send({t:'leave',reason});
  assert.equal((await b.get('closed')).reason,reason);
});
test('default 15 s seat survives 5 s, expires at 20 s and only the live ticket resumes',async t=>{
  const open=await localRelay(t);
  const a=await open(),b=await open(),c=await open(),d=await open();
  const {code}=await a.ask({...road,t:'create'},'created');
  const {id,ticket}=await b.ask({...road,t:'join',code},'joined');
  const msg={...road,t:'resume',code,id,ticket};
  assert.equal((await c.ask(msg,'resumeDenied')).busy,true);
  b.ws.close(4001);
  await a.get('members',m=>m.list.some(p=>p.away));
  await new Promise(resolve=>setTimeout(resolve,5000));
  const back=await c.ask(msg,'resumed');
  assert.equal(back.id,id);
  assert.notEqual(back.ticket,ticket);
  c.ws.close(4001);
  await a.get('members',m=>m.list.some(p=>p.away));
  assert.equal((await d.ask(msg,'resumeDenied')).busy,false);
  const start=Date.now();
  await a.get('members',m=>m.list.length===1&&m.version>3,18000);
  const elapsed=Date.now()-start;
  assert.ok(elapsed>=14500&&elapsed<17500);
  await new Promise(resolve=>setTimeout(resolve,20000-elapsed));
  assert.equal((await d.ask({...msg,ticket:back.ticket},'resumeDenied')).busy,false);
  console.log('seat removed after',elapsed,'ms');
});

test('braking does not leave a permanent position error or change suspension height',()=>{
  const c={position:{x:0,y:3,z:0},rb:{p:[0,3.6,0],v:[0,0,0]}};
  for(let i=0;i<60;i++){
    const {x,z}=c.position;
    driving.settleRoadPosition(c,2,1,1/60);
    assert.ok(Math.hypot(x-c.position.x,z-c.position.z)<.14);
    assert.deepEqual(c.rb.p,[c.position.x,3.6,c.position.z]);
  }
  assert.ok(Math.hypot(c.position.x-2,c.position.z-1)<.026);
  assert.deepEqual(c.rb.v,[0,0,0]);
});
