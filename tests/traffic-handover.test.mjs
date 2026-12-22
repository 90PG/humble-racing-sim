import test from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';

const row={id:4,tripId:52,rid:16,type:'fit08',x:0,z:302,way:1,layer:0,yaw:0,speed:5};
const observer=player(1,0,0);
const host=(opts={},role='host')=>createTraffic({role,resident:true,track:roadFixture(opts),random:()=>.5,
  nearby,lanePath,ready:()=>true,massOf:()=>1250});
const step=(flow,time=100,epoch=1)=>flow.tickPlayers(1/60,time,[observer],'busy',
  {hour:8,serviceHour:8,serviceEpoch:epoch});
const save=flow=>JSON.parse(JSON.stringify(flow.saveHandover(body=>({copy:body.label}))));

test('handover rebinds detailed cars on different local indices without a second arrival',()=>{
  const a=host(),b=host({prefix:40});
  a.receiveResidents([row],.1);
  step(a);
  const car=a.cars[0];
  const state=save(a);
  assert.equal(state.cars.length,1);
  assert.equal(b.restoreHandover(state,100),1);
  const copy=b.cars[0];
  assert.ok(copy);
  for(const key of ['id','tripId','plate','generation','style','x','y','z','speed','yaw','mileage'])
    assert.equal(copy[key],car[key],key);
  assert.notEqual(copy.edge.from,car.edge.from);
  assert.equal(copy.edge.road.id,car.edge.road.id);
  assert.equal(copy.edge.road.structure,car.edge.road.structure);
  assert.equal(b.restoreHandover(state,100),0);
  b.receiveResidents([row,row],.2);
  for(let i=0;i<120;i++)step(b,100+i/60);
  assert.equal(b.population.length,1);
  assert.equal(b.cars[0],copy);
  assert.ok(copy.mileage>car.mileage&&copy.z>car.z);
});

test('a bus keeps its direction, dwell, scheduled stops and route request on promotion',()=>{
  const a=host(),b=host({prefix:31});
  const bus={...row,type:'bus',direction:'b',line:'Metlink 21',purpose:'bus',serviceId:'21/b/123',
    routeIndex:4,wait:6,ahead:[{index:10,way:1,x:0,z:540,stop:true},{index:20,way:1,x:0,z:800}]};
  a.receiveResidents([bus],.1);step(a);
  assert.equal(b.restoreHandover(save(a),101),1);
  const c=b.cars[0];
  assert.equal(c.direction,'b');
  assert.equal(c.serviceId,bus.serviceId);
  assert.equal(c.serviceStops[1].id,10);
  assert.equal(c.haltUntil,106);
  assert.deepEqual(b.residentRequests(),a.residentRequests());
  assert.equal(b.residentRequests()[0].rid,16);
  step(b,105);
  assert.equal(c.speed,0);
  step(b,107);
  assert.equal(c.nextStop,1);
});

test('a transferred incident remains attached to its physical lane and body',()=>{
  const a=host(),b=host({prefix:5});
  a.receiveResidents([row],.1);step(a);
  const car=a.cars[0];
  car.body={label:'held'};
  car.impact={x:car.x,z:car.z,vx:1,vz:2};
  const state=save(a);
  const sim={SPEC_BASE:{fit08:{id:'fit08'}}};
  assert.equal(b.restoreHandover(state,100,sim,(body,data)=>{
    body.label=data.copy;
    return true;
  }),1);
  assert.equal(b.cars[0].body.label,'held');
  assert.deepEqual(b.cars[0].impact,car.impact);
  assert.equal(b.cars[0].body.trackIndex,b.cars[0].edge.from);
  const deck=host({layer:1});
  assert.equal(deck.restoreHandover(state,100,sim,()=>true),1);
  assert.equal(deck.cars.length,0);
  assert.equal(deck.population[0].body,undefined);
});

test('a completed commute remains suppressed until a deliberate clock change',()=>{
  const a=host(),b=host();
  const commute={...row,purpose:'work',ahead:[{index:5,way:1,x:0,z:420,terminal:true}]};
  a.receiveResidents([commute],.1);step(a);
  assert.equal(a.population.length,1);
  for(let i=1;i<1800&&a.population.length;i++)step(a,100+i/60);
  const state=save(a);
  assert.deepEqual(state.completed,[[4,52]]);
  b.restoreHandover(state,130);
  b.receiveResidents([commute],.1);step(b,130);
  assert.equal(b.population.length,0);
  step(b,131,2);
  b.receiveResidents([{...commute,tripId:51}],2);
  step(b,132,2);
  assert.equal(b.population.length,1);
  assert.equal(b.population[0].sourceTrip,51);
});

test('invalid transfer rows are ignored and neither duplicates nor stale roads bind',()=>{
  const a=host(),b=host();
  a.receiveResidents([row],.1);step(a);
  const [c]=save(a).cars;
  const invalid=[{...c,type:'missing'},{...c,path:[null]},{...c,x:NaN},{...c,residentId:8192},
    {...c,path:[]},{...c,sourceTrip:-1},null];
  assert.equal(b.restoreHandover({cars:[...invalid,c,c]},100),1);
  assert.equal(b.cars.length,1);
  assert.equal(b.fallbackToAddresses(),false);
});

test('solo scheduled mode respects detail budget and startup fallback is one-way',()=>{
  const flow=host({},'solo');
  flow.receiveResidents([row],.1);step(flow);
  assert.equal(flow.role,'solo');
  assert.equal(flow.cars[0].tripId,'region/4/52');
  assert.equal(flow.fallbackToAddresses(),false);
  const cold=host({},'solo');
  assert.equal(cold.fallbackToAddresses(),true);
  cold.receiveResidents([row],.1);step(cold);
  assert.equal(cold.population.length,0);
  assert.equal(cold.fallbackToAddresses(),false);
});
