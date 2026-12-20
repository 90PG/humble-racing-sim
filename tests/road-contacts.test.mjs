import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation,SURFACE_DEFAULTS} from '../src/js/simulation/index.mjs';
import {trafficBodyContacts,trafficContactCandidates} from '../src/js/simulation/collision-system/traffic-body.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficRoute,trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {roadFixture,lanePath} from './fixtures/traffic-world.mjs';
function trial(view,reverse=false,second=false,swap=false,farTraffic=false){
  const track=roadFixture();
  const sim=createSimulation({settings:{setup:{},upgrades:{}},track,SURFACE_PARAMS:SURFACE_DEFAULTS});
  const flow=createTraffic({track,lanePath,ready:()=>true,random:()=>.3});
  function human(seat,x,sign=1){
    const car={spec:sim.CAR_SPECS.taycan,position:{x,y:0,z:0},yaw:(reverse?-1:1)*sign*Math.PI/2,speed:reverse?-6:6};
    sim.ensureRb(car);
    return {seat,car};
  }
  const drivers=[human(1,-3)];
  if(second)drivers.push(human(2,3,-1));
  if(swap)drivers.reverse();
  const c={id:55,generation:2,x:0,y:0,z:0,halfLength:2.4,halfWidth:1,type:'sedan05',speed:0,yaw:0,edge:{from:0}};
  const bridge={...c,id:56,y:6},far={...c,id:57,x:230};
  flow.cars.push(c,bridge,far);
  flow.selectVisible(view,{x:-200,z:0},farTraffic);
  if(farTraffic)assert.equal(far.lod,'far');
  const contacts=trafficContactCandidates(drivers,flow.cars);
  assert.deepEqual(contacts.map(c=>c.id),[55]);
  const events=[];
  const step=trafficBodyContacts(drivers,contacts,sim,()=>assert.fail('new contact body advanced twice'),e=>events.push(e));
  step(4);
  assert.ok(c.body);
  const v=[...c.body.rb.v];
  flow.selectVisible(()=>false);
  assert.ok(c.body);
  assert.equal(flow.rendered.length,0);
  step(4);
  assert.deepEqual(c.body.rb.v,v,'same substep cannot apply a second impulse');
  assert.equal(events.length,drivers.length);
  assert.equal(new Set(events.map(e=>e.otherId)).size,drivers.length);
  assert.equal(bridge.body,undefined);
  return {events,velocities:drivers.sort((a,b)=>a.seat-b.seat).map(p=>p.car.rb.v),v};
}
test('front, back and hidden views have the same collision object and velocities, including reverse contact',()=>{
  for(const reverse of [false,true]){
    const reference=trial(()=>true,reverse);
    assert.deepEqual(trial(()=>true,reverse,false,false,true),reference);
    assert.deepEqual(trial(c=>c.z<0,reverse),reference);
    assert.deepEqual(trial(()=>false,reverse),reference);
    assert.ok(reference.v[0]>0);
  }
});
test('two humans trap the same car without duplicate impulses, independent of seat order',()=>{
  const first=trial(()=>false,false,true,false);
  assert.deepEqual(first,trial(()=>true,false,true,true));
  assert.deepEqual(first.events.map(e=>e.otherId),[1,2]);
});
test('an upright car cannot return to a blocked lane, and rejoins after both gaps open',()=>{
  const track=roadFixture();
  const path=trafficRoute(track,0,1,lanePath,()=>.4);
  const c={path,id:30,at:60,ptr:0,pace:1,speed:0,halfLength:2.2,halfWidth:.9,still:0};
  trafficPose(c);
  c.body={age:3,lateral:0,yawRate:0,rb:{v:[0,0,0],travel:[1,1,1,1],q:[0,0,0,1]}};
  const players=[{seat:1,x:c.x,y:c.y,z:c.z-8,fx:0,fz:1,speed:12,halfLength:2.3,halfWidth:.9},
    {seat:2,x:c.x,y:c.y,z:c.z+5,fx:0,fz:1,speed:0,halfLength:2.3,halfWidth:.9}];
  advanceTraffic([c],players,track,.1,.05);
  assert.ok(c.body);
  players[1].x+=12;
  advanceTraffic([c],players,track,.15,.05);
  assert.ok(c.body);
  players[0].x+=12;
  advanceTraffic([c],players,track,.2,.05);
  assert.equal(c.body,null);
});

test('host reports a single ordered player pair per step and skips the lower bridge layer',async()=>{
  const {createFleet}=await import('../src/js/simulation/physics-world/fleet.mjs');
  const sim=createSimulation({settings:{setup:{},upgrades:{}},track:roadFixture(),SURFACE_PARAMS:SURFACE_DEFAULTS});
  const fleet=createFleet({}, {...sim,stepVehicleMotion(){}});
  const pairs=[];
  const motions=[3,2,1].map(gridSlot=>{
    const car={gridSlot,spec:sim.CAR_SPECS.taycan,position:{x:gridSlot===2?3:0,y:gridSlot===3?-6:0,z:0},
      yaw:Math.PI/2,speed:gridSlot===1?10:0,impactSpeed:0};
    sim.ensureRb(car);
    car.rb.contactNormal=[0,1,0];
    return {car};
  });
  const world={motionAcc:0,layered:true,onDriverContact:(a,b)=>pairs.push([a,b])};
  fleet.stepFleet(world,motions,1/60);
  assert.deepEqual(pairs,[[1,2]]);
  assert.ok(motions[1].car.impactSpeed>1);
});
