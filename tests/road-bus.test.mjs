import test from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,nearby,roadFixture,player} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {roomAddresses} from '../src/js/world/road-network/traffic-trips.mjs';

function setup({oneway=false,separate=false}={}){
  const track=roadFixture({oneway,more:separate?[[2,130,0,560]]:[]});
  const feed=roomAddresses(7);
  feed.register(7,'wellington',[{x:separate?130:0,z:10,street:'Karori Road'},{x:0,z:5510,street:'Lambton Quay'}]);
  const events=[];
  const flow=createTraffic({role:'host',round:7,track,lanePath,random:()=>.3,
    addresses:feed.consume,nearby,ready:()=>true,onEvent:e=>events.push(e)});
  const tick=(i,hour=8)=>flow.tickPlayers(1/60,i/60,[player(1,15,5240)],'auto',{hour});
  return {track,flow,tick,events};
}
test('start at 08:00 departs now, includes both end streets and does not fire once per tick',()=>{
  const {flow,tick,events}=setup();
  for(let i=1;i<=60;i++)tick(i);
  const [bus]=flow.population.filter(c=>c.busLine==='Metlink 21');
  assert.ok(bus,'08:00 departure did not run');
  assert.equal(bus.origin,551);
  assert.equal(bus.destination,1);
  assert.equal(bus.trip.edges.at(-1).to,1);
  assert.equal(bus.serviceId,'Metlink 21/b/28800');
  assert.equal(events.filter(e=>e.reason==='scheduled-departure').length,1);
  assert.ok(flow.lines[0].next>8);
});
test('a scheduled line must not fake an arrival with an unreachable terminus',()=>{
  for(const options of [{oneway:true},{separate:true}]){
    const {flow,tick}=setup(options);
    for(let i=1;i<=20;i++)tick(i);
    assert.equal(flow.population.filter(c=>c.busLine).length,0);
    assert.equal(flow.lines[0].unavailable,'route');
  }
});
test('the bus comes to rest before a ten-second stop, then resumes the same trip',()=>{
  const {flow,tick,events}=setup();
  for(let i=1;i<=2500;i++)tick(i);
  const stops=events.filter(e=>e.type==='bus-stop'||e.type==='bus-leave');
  assert.ok(stops.length>=2);
  assert.equal(stops[0].type,'bus-stop');
  assert.equal(stops[0].speed,0);
  assert.equal(stops[1].type,'bus-leave');
  assert.equal(stops[0].tripId,stops[1].tripId);
  assert.ok(Math.abs(stops[1].time-stops[0].time-10)<.017);
  assert.equal(flow.population.filter(c=>c.serviceId).length,1);
});

test('room time runs between fixed displays, jumps neither fill missed slots nor duplicate a departure',()=>{
  const {flow,events}=setup();
  const step=(i,hour,serviceHour,serviceEpoch)=>flow.tickPlayers(1/60,i/60,
    [player(1,15,5240)],'auto',{hour,serviceHour,serviceEpoch});
  for(let i=0;i<10;i++)step(i,8,8,1);
  for(let i=10;i<20;i++)step(i,8,8+1/6,1);
  assert.equal(events.filter(e=>e.serviceId&&e.type==='spawn').length,2);
  for(let i=20;i<30;i++)step(i,22,22,2);
  for(let i=30;i<40;i++)step(i,8,8,3);
  const labels=events.filter(e=>e.serviceId&&e.type==='spawn').map(e=>e.serviceId);
  assert.equal(labels.length,3);
  assert.equal(labels.filter(s=>s.endsWith('/28800')).length,1);
});
test('switching off never clears a near bus mid stop or permits another scheduled departure',()=>{
  const {flow,tick,events}=setup();
  for(let i=1;i<=2500&&!events.some(e=>e.type==='bus-stop');i++)tick(i);
  const bus=flow.cars.find(b=>b.busLine);
  assert.ok(bus);
  const current=flow.elapsed;
  for(let j=1;j<=60;j++)flow.tickPlayers(1/60,current+j/60,[player(1,15,5240)],'off',{hour:8});
  assert.ok(flow.cars.includes(bus));
  assert.ok(flow.elapsed>=current+.99);
  for(let j=61;j<=120;j++)flow.tickPlayers(1/60,current+j/60,[player(1,15,9000)],'off',{hour:8});
  assert.equal(flow.population.length,0);
});
