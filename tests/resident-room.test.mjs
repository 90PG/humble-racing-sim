import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {gzipSync} from 'node:zlib';
import {localRelay,road} from './fixtures/room-relay.mjs';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';

const row={id:4,tripId:1,type:'fit08',x:0,z:302,way:1,yaw:0,speed:5};
function host(){
  return createTraffic({role:'host',resident:true,track:roadFixture(),random:()=>.5,
    nearby,lanePath,ready:()=>true,massOf:()=>1200});
}
test('regional handoff is unique across overlapping windows and stale replies',()=>{
  const flow=host(),players=[player(1,0,0),player(2,5,0)];
  const tick=(mode='busy')=>flow.tickPlayers(1/60,1,players,mode,{hour:8});
  flow.receiveResidents([row,row,{...row,id:5,way:77}],10);
  tick();
  assert.equal(flow.population.length,1);
  const car=flow.population[0];
  assert.equal(car.tripId,'region/4/1');
  assert.ok(Math.abs(car.z-row.z)<2);
  assert.equal(flow.cars.length,1);
  flow.selectVisible(()=>false);
  assert.equal(flow.rendered.length,0);
  flow.receiveResidents([{...row,id:88}],9);
  tick();
  flow.receiveResidents([{...row,z:505}],12);
  tick();
  assert.equal(flow.population.length,1);
  assert.equal(flow.population[0],car);
  assert.ok(car.z<310);
  flow.selectVisible(()=>true);
  assert.equal(flow.rendered[0],car);
  const other=host();
  other.receiveResidents([row],10);
  other.tickPlayers(1/60,1,players,'off',{hour:8});
  assert.equal(other.population.length,0);
});

test('only active road host receives nearby vehicles from a world started before the room',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'regional-room-'));
  const path=join(dir,'graph.gz');
  // Enough room for the full 8192-vehicle baseline, with one direction per edge.
  const edges=Array.from({length:1024},(_,id)=>({id,way:1,from:id,to:(id+1)%1024,
    x:0,z:id*100,endX:0,endZ:id*100+100,speed:10,length:100,zone:'test'}));
  writeFileSync(path,gzipSync(JSON.stringify({version:1,edges})));
  const open=await localRelay(t,{RELAY_RESIDENT_GRAPH:path,RELAY_RESIDENT_STATE:join(dir,'state.json')});
  await new Promise(resolve=>setTimeout(resolve,1100));
  const h=await open(),{code,version}=await h.ask({...road,t:'create'},'created');
  h.send({t:'ready',version,build:road.build,ready:true});
  const {round}=await h.ask({t:'prepare',version},'prepare');
  const start=await h.ask({t:'loaded',round,version,build:road.build},'start');
  assert.equal(start.resident,true);
  const b=await open();
  await b.ask({...road,t:'join',code},'joined');
  const centre={x:0,z:1200},query={t:'residentNear',round,centres:[centre,centre]};
  assert.equal((await b.ask(query,'err')).reason,'host');
  assert.equal((await h.ask({...query,round:0},'err')).reason,'round');
  const {rows,seconds}=await h.ask(query,'residentRows');
  assert.ok(seconds>=1);
  assert.ok(rows.length>0&&rows.length<=48);
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  assert.ok(rows.every(r=>Math.abs(r.z-centre.z)<=750));
  // localRelay owns the child; remove temporary files after graceful shutdown.
  t.after(async()=>{await new Promise(resolve=>setTimeout(resolve,200));rmSync(dir,{recursive:true,force:true})});
});

test('hand back only aligned vehicles and reattach with a fresh generation',()=>{
  const flow=host();
  let n=0;
  const step=z=>flow.tickPlayers(1/60,++n/60,[player(1,0,z)],'busy',{hour:8});
  flow.receiveResidents([row],1);
  step(0);
  const car=flow.population[0];
  step(-300);
  flow.receiveResidents([{...row,z:row.z+80}],2);
  step(-300);
  assert.equal(flow.population[0],car);
  flow.receiveResidents([{...row,x:car.x,z:car.z,speed:car.speed,yaw:car.yaw}],3);
  step(-300);
  assert.equal(flow.population.length,0);
  flow.receiveResidents([row],4);
  step(-300);
  assert.equal(flow.population.length,0);
  flow.receiveResidents([row],5);
  step(0);
  assert.equal(flow.population[0].generation,car.generation+1);
  assert.equal(flow.population[0].plate,car.plate);
});

test('a regional bus binds to its downstream corridor without a duplicate local departure',()=>{
  const flow=host();
  flow.receiveResidents([{...row,line:'Metlink 21',type:'bus',ahead:[{way:1,x:0,z:1000}]}],1);
  flow.tickPlayers(1/60,1,[player(1,0,0)],'busy',{hour:8});
  assert.equal(flow.population.length,1);
  assert.equal(flow.population[0].busLine,'Metlink 21');
  assert.equal(flow.population[0].serviceId,'Metlink 21/region/4/1');
});

test('same way on a different structure cannot take over or release a resident',()=>{
  const flow=host();
  let n=0;
  const step=z=>flow.tickPlayers(1/60,++n/60,[player(1,0,z)],'busy',{hour:8});
  flow.receiveResidents([{...row,layer:1}],1);
  step(0);
  assert.equal(flow.population.length,0);
  flow.receiveResidents([row],2);
  step(0);
  const car=flow.population[0];
  for(const change of [{way:2},{layer:1},{tripId:2}]){
    flow.receiveResidents([{...row,...change,x:car.x,z:car.z,speed:car.speed,yaw:car.yaw}],++n+2);
    step(-300);
    assert.equal(flow.population[0],car);
  }
});

test('a fixed commute reaches its own destination once and ignores old trip replies',()=>{
  const flow=host();
  const commute={...row,purpose:'work',ahead:[{index:5,way:1,x:0,z:420,terminal:true}]};
  let frame=0;
  const step=()=>flow.tickPlayers(1/60,++frame/60,[player(1,0,0)],'busy',{hour:8});
  flow.receiveResidents([commute],1);
  step();
  assert.equal(flow.population[0].terminal,true);
  assert.ok(flow.population[0].trip.length<150);
  for(let i=0;i<1800&&flow.population.length;i++)step();
  assert.equal(flow.population.length,0);
  flow.receiveResidents([commute],2);
  step();
  assert.equal(flow.population.length,0);
  flow.receiveResidents([{...commute,tripId:2,purpose:'home'}],3);
  step();
  assert.equal(flow.population[0].purpose,'home');
});

test('an inbound bus keeps the remaining stop time and its next stop',()=>{
  const flow=host();
  flow.receiveResidents([{...row,type:'bus',line:'Metlink 21',direction:'b',purpose:'bus',
    routeIndex:4,wait:6,ahead:[{index:10,way:1,x:0,z:540,stop:true},{index:20,way:1,x:0,z:800}]}],1);
  const step=t=>flow.tickPlayers(1/60,t,[player(1,0,0)],'busy',{hour:8});
  step(100);
  const car=flow.population[0];
  assert.equal(car.direction,'b');
  assert.equal(car.serviceStops[1].id,10);
  assert.equal(car.haltUntil,106);
  step(105);
  assert.equal(car.speed,0);
  step(107);
  assert.equal(car.nextStop,1);
});

test('a delayed local commute can extend its original route after the source has left',()=>{
  const flow=host();
  let frame=0;
  const step=()=>flow.tickPlayers(1/60,++frame/60,[player(1,0,0)],'busy',{hour:8});
  flow.receiveResidents([{...row,purpose:'home',ahead:[{index:51,way:1,x:0,z:440}]}],1);
  step();
  const car=flow.population[0];
  const [request]=flow.residentRequests();
  assert.deepEqual(request,{id:4,tripId:1,leg:1,after:51});
  const ahead=[{index:64,way:1,x:0,z:680,terminal:true}];
  flow.receiveResidents([],2,[{...request,tripId:0,ahead}]);
  assert.equal(flow.residentRequests().length,1);
  flow.receiveResidents([],3,[{...request,ahead}]);
  assert.equal(flow.residentRequests().length,0);
  for(let i=0;i<1500&&!car.terminal;i++)step();
  assert.equal(flow.population[0],car);
  assert.equal(car.anchorIndex,64);
  assert.ok(car.terminal);
  assert.equal(car.tripId,'region/4/1');
});

test('an evicted local route can finish without accessing a stale road index',()=>{
  const flow=host();
  flow.receiveResidents([row],1);
  flow.tickPlayers(1/60,1,[player(1,0,0)],'busy',{hour:8});
  const car=flow.population[0];
  flow.rebind(roadFixture({way:3}));
  assert.equal(car.trip,null);
  car.mileage=car.journey.length;
  flow.tickPlayers(.5,1.5,[player(1,0,0)],'busy',{hour:8});
  assert.equal(flow.population.length,0);
});
