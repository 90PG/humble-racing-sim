import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {roomAddresses,trafficReplica,trafficGraph} from '../src/js/world/road-network/traffic-trips.mjs';

test('a scheduled trip leaves and re-enters three windows with other sample numbers and no timetable reset',()=>{
  const stops=[{x:0,z:10,street:'Karori Road'},{x:0,z:5510,street:'Lambton Quay'}];
  const feed=roomAddresses(7);
  feed.register(7,'wellington',stops);
  feed.register(7,'wellington',stops);
  assert.equal(feed.size,2);
  const flow=createTraffic({role:'host',round:7,track:roadFixture(),lanePath,random:()=>.3,
    addresses:feed.consume,nearby,ready:()=>false});
  const p=player(1,300,2800);
  flow.tick(.05,0,p,'auto',null,{hour:5});
  flow.tick(.05,1,p,'auto',null,{hour:6.4});
  const bus=flow.population.find(c=>c.busLine==='Metlink 21');
  assert.ok(bus);
  const {tripId,serviceId,id}=bus;
  assert.ok(tripId&&serviceId);
  assert.equal(flow.lines[0].a.length,1);
  assert.equal(flow.lines[0].b.length,1);
  const schedule=flow.lines[0].next;
  const before=bus.z;
  for(let i=0;i<3;i++){
    const prev=bus.mileage;
    flow.rebind(roadFixture({way:2,x:12000}));
    assert.equal(bus.trip,null);
    assert.equal(bus.journey.spans[0].way,1);
    assert.equal(bus.journey.spans[0].dir,-1);
    flow.tick(1,2+i,p,'auto',null,{hour:6.4});
    assert.ok(bus.mileage>prev&&bus.z<before);
    flow.rebind(roadFixture({prefix:(i+1)*31}));
    flow.tick(.05,3+i,p,'auto',null,{hour:6.4});
    assert.equal(bus.trip.edges[bus.index].road.id,1);
    assert.ok(bus.trip.edges[bus.index].from>=(i+1)*31);
    assert.equal(flow.lines[0].next,schedule);
    assert.equal(flow.lines[0].a.length,1);
    assert.equal(flow.lines[0].b.length,1);
    assert.deepEqual(flow.population.filter(c=>c.busLine).map(c=>[c.tripId,c.serviceId,c.id]),[[tripId,serviceId,id]]);
    assert.equal(bus.generation,0);
  }
  flow.rebind(roadFixture({layer:1}));
  assert.equal(bus.trip,null,'never rebind to a different road layer');
});

test('a replica owns no planner and a stale address callback cannot enter the next round',async()=>{
  const replica=trafficReplica(12);
  assert.equal(replica.apply(11,[{id:9}]),false);
  assert.equal(replica.apply(12,[{id:2,x:3,generation:0}]),true);
  replica.tick(.1,1,player(2,0,0),'off');
  assert.equal(replica.cars[0].x,3);
  assert.equal(replica.role,'replica');
  assert.equal(replica.population.length,1);
  const feed=roomAddresses(12);
  const late=Promise.resolve().then(()=>feed.register(12,'wellington',[{x:0,z:10,street:'Karori Road'}]));
  feed.reset(13);
  await late;
  assert.equal(feed.size,0);
  assert.equal(feed.register(13,'wellington',[{x:0,z:1,street:'Lambton Quay'},{x:0,z:2,street:'Lambton Quay'}]),2);
  assert.equal(feed.register(13,'wellington',[{x:0,z:1,street:'Lambton Quay'}]),0);
  assert.equal(feed.size,2,'distinct dwellings may share one street');
});

test('a combined road graph includes both players but an overlapping way only once',()=>{
  const a=roadFixture(),g=roadFixture({x:60000,way:5});
  const overlap=roadFixture({prefix:8});
  const graph=trafficGraph([a,overlap,g]);
  assert.equal(graph.roads.filter(r=>r.id===1).length,1);
  assert.equal(graph.roads.filter(r=>r.id===5).length,1);
  const [i]=graph.samplesNear(60000,50,3);
  assert.equal(graph.roads[graph.samples[i].road].id,5);
  assert.equal(graph.samples[i].p.z,50);
  assert.equal(a.roads[0]._start,0);
});

test('the real address pump drops a retired load and a local off setting cannot clear a room replica',async()=>{
  const {readFileSync}=await import('node:fs');
  const src=readFileSync(new URL('../src/js/application/driver/461-traffic.js',import.meta.url),'utf8');
  const replica=trafficReplica(9),game={traffic:replica};
  const api=new Function('game','net','params','settings','RallyRuntime','nationReadAddrStreet',
    src+';return {updateTraffic,roomAddressFeed};')(game,{on:true},new URLSearchParams(),{traffic:'off'},
      {BUS_LINES:[{ends:['Lambton Quay']}],roomAddresses},()=>[{x:12,z:1,hn:'8'}]);
  const pack={streets:[['Lambton Quay',0,0,10,1]]};
  let valid=true;
  const late=api.roomAddressFeed({loadAddrPack:async()=>pack},9,()=>valid);
  valid=false;
  await late.loaded;
  valid=true;
  late(80,()=>assert.fail('obsolete address'));
  const feed=api.roomAddressFeed({loadAddrPack:async()=>pack},10,()=>true);
  await feed.loaded;
  const rows=[];
  feed(80,row=>rows.push(row));feed(80,row=>rows.push(row));
  assert.deepEqual(rows.map(r=>r.x),[10,12]);
  replica.apply(9,[{id:17}]);
  api.updateTraffic(.1);
  assert.equal(game.traffic.cars[0].id,17);
});

test('re-indexed junctions refer to the new graph and keep the assigned approach',()=>{
  const a=roadFixture({n:10,more:[[2,0,90,10]]});
  a.junctionBySample.set(9,[9,10]);
  a.junctionBySample.set(10,[9,10]);
  const graph=trafficGraph([roadFixture({way:9,x:80,n:12}),a]);
  assert.deepEqual(graph.junctionBySample.get(21),[21,22]);
  assert.equal(graph.roads[graph.samples[22].road].id,2);
});

test('an out-of-window bus still stops for ten seconds and rejoins with the same service',()=>{
  const events=[];
  const feed=roomAddresses(7);
  feed.register(7,'wellington',[{x:0,z:10,street:'Karori Road'},{x:0,z:5510,street:'Lambton Quay'}]);
  const flow=createTraffic({role:'host',round:7,track:roadFixture(),lanePath,random:()=>.3,
    addresses:feed.consume,nearby,ready:()=>false,onEvent:e=>events.push(e)});
  const p=player(1,300,2800);
  const step=(t,hour=6.4)=>flow.tick(.05,t,p,'auto',null,{hour});
  step(0,5);step(1);
  const bus=flow.population.find(c=>c.busLine==='Metlink 21');
  const stop={meter:bus.mileage+.2,id:99,street:'Lambton Quay'};
  bus.serviceStops=[stop];bus.nextStop=0;
  const service=bus.serviceId;
  flow.rebind(roadFixture({way:2,x:12000}));
  for(let i=1;i<=200;i++)step(1+i/20);
  assert.equal(bus.mileage,stop.meter);
  assert.equal(bus.speed,0);
  flow.rebind(roadFixture({prefix:31}));
  for(let i=201;i<=220;i++)step(1+i/20);
  assert.ok(bus.mileage>stop.meter);
  assert.equal(bus.nextStop,1);
  assert.deepEqual(events.filter(e=>e.stop===99).map(e=>[e.serviceId,e.type,e.time]),
    [[service,'bus-stop',1.05],[service,'bus-leave',11.05]]);
});

test('a change of windows does not search every distant ordinary route again in one tick',async()=>{
  const {planTrip}=await import('../src/js/world/road-network/traffic-route.mjs');
  const {journeyFor}=await import('../src/js/world/road-network/traffic-trips.mjs');
  const track=roadFixture();
  let lookups=0;
  const flow=createTraffic({role:'host',round:4,track,lanePath,random:()=>.3,
    nearby:(...args)=>{lookups++;return nearby(...args)},ready:()=>false});
  for(let id=1;id<=300;id++){
    const trip=planTrip(track,10,1,()=>.3);
    const journey=journeyFor(track,trip);
    flow.population.push({id,tripId:'4/'+id,trip,journey,x:0,y:0,z:100,index:0,offset:0,
      updated:0,pace:1,mileage:0,speed:3,still:0,preference:0,halfWidth:1,halfLength:2});
  }
  flow.rebind(roadFixture({prefix:21}));
  flow.tick(.5,.5,player(1,0,2800),'auto',null,{hour:8});
  assert.ok(lookups<50,'distant road lookups '+lookups);
  assert.ok(flow.population.every(c=>c.mileage>0&&c.z>100));
  const car=flow.population[0];
  flow.tick(.05,.55,player(1,0,100),'auto',null,{hour:8});
  assert.equal(car.trip.edges[car.index].road.id,1);
  assert.equal(car.trip.edges[car.index].from,31);
});

test('clearing a window address index limits departures without retiring trips until the host turns traffic off',()=>{
  const feed=roomAddresses(12);
  feed.register(12,'wellington',[{x:0,z:10,street:'Karori Road'},{x:0,z:5510,street:'Lambton Quay'}]);
  const log=[];
  const flow=createTraffic({role:'host',round:12,track:roadFixture(),lanePath,random:()=>.3,
    addresses:feed.consume,nearby,ready:()=>false,onEvent:e=>log.push(e)});
  const p=player(1,0,5510);
  flow.tick(.05,0,p,'normal',null,{hour:5});
  flow.tick(.05,1,p,'normal',null,{hour:6.4});
  const bus=flow.population.find(c=>c.busLine==='Metlink 21');
  assert.ok(bus);
  const far=player(1,12000,1900);
  flow.rebind(roadFixture({way:2,x:12000}));
  flow.tick(.05,2,far,'normal',null,{hour:6.4});
  assert.equal(flow.tripCapacity(),0);
  assert.ok(flow.population.includes(bus));
  flow.tick(.05,3,far,'off',null,{hour:6.4});
  assert.ok(!flow.population.includes(bus));
  assert.equal(log.filter(e=>e.id===bus.id&&e.reason==='demand-reduction').length,1);
});

test('distant rendering preserves each tick of scheduled travel and stops',()=>{
  function trace(enabled){
    const feed=roomAddresses(7),events=[];
    feed.register(7,'wellington',[{x:0,z:10,street:'Karori Road'},{x:0,z:5510,street:'Lambton Quay'}]);
    const flow=createTraffic({role:'host',round:7,track:roadFixture(),lanePath,random:()=>.3,
      addresses:feed.consume,nearby,ready:()=>false,onEvent:e=>events.push(e)});
    const p=player(1,500,2800),rows=[];
    flow.tick(.05,0,p,'auto',null,{hour:5});
    let far=0;
    for(let i=1;i<=2000;i++){
      flow.tick(.05,i/20,p,'auto',null,{hour:6.4});
      const bus=flow.population.find(c=>c.busLine==='Metlink 21');
      assert.ok(bus);
      flow.selectVisible(()=>true,{x:500,z:bus.z},enabled);
      if(flow.rendered.includes(bus))far++;
      rows.push([bus.tripId,bus.mileage,bus.speed,bus.nextStop,bus.haltUntil,bus.x,bus.z]);
    }
    assert.equal(far,enabled?2000:0);
    return {events,rows};
  }
  assert.deepEqual(trace(true),trace(false));
});
