import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {restoreTrafficScene} from './fixtures/traffic-scene.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

// Four seats on Featherston Street, tick 57960. At the recorded standstill
// the rear of the straight car cannot reverse past the signal. Start before
// the conflict and let the trailer articulate as it goes through the turn.
const scene=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/featherston-trailer.json.gz',import.meta.url))));
function approach(da,db,va,vb,reverse){
  const {cars,players,track,tick}=restoreTrafficScene(scene);
  const [tractor,straight]=cars;
  tractor.trailer=null;
  for(const [i,c] of cars.entries()){
    c.at-=i?db:da;
    c.waitAt=c.at;c.still=c.waited=0;c.speed=i?vb:va;
    c.reason='';c.leaderId=c.previousYield=null;
    trafficPose(c);
    assert.ok(c.path.nodes.every(n=>n.at-c.at>n.width+(c.rearLength||c.halfLength)+3));
  }
  assert.ok(!footprintContact(tractor,straight,.035));
  const order=reverse?[straight,tractor]:cars;
  const crossings=[],nodes=cars.map(c=>c.path.nodes.find(n=>n.id===52293));
  const clear=()=>cars.every((c,i)=>c.at>nodes[i].at+12);
  for(let i=0;i<3600&&!clear();i++){
    const prev=cars.map(c=>c.at);
    advanceTraffic(order,players,track,(tick+i)/60,1/60,e=>crossings.push(e.id));
    assert.ok(!footprintContact(tractor,straight,.035),'tail clearance at '+i);
    assert.ok(cars.every((c,j)=>c.at>=prev[j]),'neither driver should need to reverse');
  }
  assert.ok(clear(),JSON.stringify({da,db,va,vb,reverse,wait:cars.map(c=>[c.id,c.at,c.reason,c.leaderId])}));
  assert.deepEqual(crossings.slice().sort(),[tractor.id,straight.id].sort());
  return crossings;
}

test('an articulated right turn reserves tail swing in the adjacent straight lane',()=>{
  for(const da of [27,30,32])for(const db of [18,26,32])for(const va of [0,3,7])for(const vb of [0,3,7]){
    const crossings=approach(da,db,va,vb,false);
    assert.deepEqual(approach(da,db,va,vb,true),crossings);
    if(da===32&&db===32&&va===3&&vb===3)assert.deepEqual(crossings,[13195,14199]);
  }
});

const bend=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/bowen-trailer-bend.json.gz',import.meta.url))));
test('Bowen bend leaves room for an articulated trailer between intersections',()=>{
  const distances=[14,18,22,26,30];
  for(const da of distances)for(const db of distances)for(const va of [0,3,7])for(const vb of [0,3,7])for(const reverse of [false,true]){
    const {cars,players,track,tick}=restoreTrafficScene(bend);
    const [car,truck]=cars,order=reverse?[truck,car]:cars;
    const end=cars.map(c=>c.at+14);
    truck.trailer=null;
    for(const c of cars){
      c.at-=c===truck?da:db;
      c.waitAt=c.at;c.still=c.waited=0;c.speed=c===truck?va:vb;
      c.reason='';c.leaderId=c.previousYield=null;
      trafficPose(c);
    }
    assert.equal(car.edge.road,truck.edge.road);
    assert.notEqual(car.edge.lane,truck.edge.lane);
    assert.ok(!footprintContact(truck,car,.035));
    const clear=()=>cars.every((c,j)=>c.at>end[j]);
    for(let i=0;i<2400&&!clear();i++){
      advanceTraffic(order,players,track,(tick+i)/60,1/60);
      assert.ok(!footprintContact(truck,car,.035));
    }
    assert.ok(clear(),JSON.stringify({da,db,va,vb,reverse,wait:cars.map(c=>[c.id,c.at,c.reason,c.leaderId])}));
  }
});
