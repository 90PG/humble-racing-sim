import test from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {packTrafficCar,unpackTrafficCar} from '../src/js/world/road-network/traffic-handover.mjs';
import {advanceJourney} from '../src/js/world/road-network/traffic-trips.mjs';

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

test('coarse transfer follows bends on one road even before the next road window is loaded',()=>{
  const model={type:'fit08',halfWidth:1,halfLength:2},points=[];
  for(let i=0;i<=80;i++){
    const phi=i*Math.PI/80;
    points.push(46000+60*Math.cos(phi),20+8*Math.sin(2*phi),150000+60*Math.sin(phi),60*phi);
  }
  const length=points.at(-1);
  const route={points:new Float64Array(points),length,spans:[{way:52,dir:1,layer:0,limit:70,
    start:0,end:length,first:0,last:80}]};
  const original={residentId:5,sourceTrip:100,type:model.type,journey:route,basePace:1,pace:1,speed:10,
    x:points[0],y:points[1],z:points[2],yaw:0,mileage:0};
  const data=JSON.parse(JSON.stringify(packTrafficCar(original)));
  const copy=unpackTrafficCar(data,model);
  assert.equal(copy.journey.spans.length,1);
  assert.ok(copy.journey.points.length<points.length,'straight portions should be simplified');
  for(let i=0;i<80;i++){
    const m=length*i/80;
    original.mileage=copy.mileage=m;
    assert.ok(advanceJourney(original,0)&&advanceJourney(copy,0));
    assert.ok(Math.hypot(original.x-copy.x,original.y-copy.y,original.z-copy.z)<.4,'bend lost at '+m);
  }
  // The packed endpoint may have a fractional centimetre remaining.
  const ending={...original,mileage:188.491,journey:{...route,length:188.492,points:route.points.slice()}};
  ending.journey.points[points.length-1]=ending.journey.length;
  assert.ok(unpackTrafficCar(packTrafficCar(ending),model));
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

for(const changedBefore of [true,false])test('a clock rewind '+(changedBefore?'before':'during')+' promotion cannot suppress the new schedule',()=>{
  const a=host(),b=host({prefix:11});
  const commute={...row,purpose:'work',ahead:[{index:5,way:1,x:0,z:420,terminal:true}]};
  a.receiveResidents([commute],.1);step(a);
  if(changedBefore)step(a,101,2);
  const checkpoint=save(a);
  assert.equal(b.restoreHandover(checkpoint,101),1);
  // The old visible car should finish naturally. Its arrival must not
  // suppress the earlier trip that is now valid on the new service clock.
  step(b,101,2);
  assert.equal(b.population[0].tripId,'region/4/52');
  for(let i=1;i<1800&&b.population.length;i++)step(b,101+i/60,2);
  assert.equal(b.population.length,0);
  assert.deepEqual(save(b).completed,[]);
  b.receiveResidents([{...commute,tripId:51}],32);
  step(b,133,2);
  assert.equal(b.cars[0]?.sourceTrip,51);
});

test('a saved lane entry must belong to this approach and have a unit tangent',()=>{
  const a=host();
  a.receiveResidents([row],.1);step(a);
  const [car]=save(a).cars;
  const pose={x:0,y:0,z:300,fx:0,fz:1};
  const restore=laneStart=>{
    const b=host();
    assert.equal(b.restoreHandover({cars:[{...car,laneStart}]},100),1);
    return b.cars[0].laneStart;
  };
  assert.deepEqual(restore({...pose,extra:'unused'}),pose);
  for(const invalid of [{x:200},{z:-1000},{y:40},{fx:NaN},{fz:0},{fx:1}]){
    assert.equal(restore({...pose,...invalid}),undefined);
  }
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

test('solo detail limit moves its single detailed slot between residents',()=>{
  const flow=createTraffic({role:'solo',resident:true,detailLimit:1,track:roadFixture(),
    random:()=>.5,nearby,lanePath,ready:()=>true,massOf:()=>1250});
  flow.receiveResidents([{...row,id:0},{...row,id:1024,z:410}],.1);
  const run=(start,z)=>{
    for(let i=0;i<120;i++){
      flow.tickPlayers(1/60,start+i/60,[player(1,0,z)],'busy',
        {hour:8,serviceHour:8,serviceEpoch:1});
      assert.ok(flow.cars.length<=1);
    }
  };
  run(100,0);
  assert.equal(flow.population.length,2);
  assert.deepEqual(flow.cars.map(c=>c.residentId),[0]);
  const first=flow.population.find(c=>c.residentId===0);
  const second=flow.population.find(c=>c.residentId===1024);
  const mileage=[first.mileage,second.mileage];
  run(102,650);
  assert.deepEqual(flow.cars.map(c=>c.residentId),[1024]);
  assert.equal(first.path,null);
  assert.ok(second.path);
  assert.ok(first.mileage>mileage[0]&&second.mileage>mileage[1]);
});

test('delayed source updates cannot teleport a locally driven resident',()=>{
  const flow=host();
  flow.receiveResidents([row],.1);
  for(let i=0;i<90;i++)step(flow,100+i/60);
  const car=flow.population[0],before={z:car.z,mileage:car.mileage,tripId:car.tripId};
  flow.receiveResidents([{...row,z:20,speed:0}],.2);
  flow.receiveResidents([{...row,z:900}],.15);
  step(flow,102);
  assert.equal(flow.population[0],car);
  assert.equal(car.tripId,before.tripId);
  assert.ok(car.z>=before.z&&car.z-before.z<1);
  assert.ok(car.mileage>=before.mileage&&car.mileage-before.mileage<1);
  assert.equal(car.latestSource.z,20);
});

test('a far journey rebinds on a new graph and continues from its chainage',()=>{
  const a=host(),b=host({prefix:70});
  a.receiveResidents([row],.1);
  for(let i=0;i<120;i++)step(a,100+i/60);
  const original=a.population[0];
  a.tickPlayers(1/60,102,[player(1,3000,0)],'busy',{hour:8,serviceHour:8,serviceEpoch:1});
  assert.equal(original.path,null);
  const state=save(a);
  assert.equal(b.restoreHandover(state,102),1);
  const copy=b.population[0];
  assert.equal(copy.sourceTrip,original.sourceTrip);
  assert.equal(copy.mileage,original.mileage);
  assert.equal(copy.z,original.z);
  for(let i=0;i<90;i++)step(b,102+i/60);
  assert.equal(b.population[0],copy);
  assert.ok(copy.mileage>original.mileage);
  assert.ok(copy.z>original.z);
  assert.ok(copy.z-original.z<100);
  assert.equal(copy.edge.road.id,1);
});
