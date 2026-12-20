import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose,trafficSameLevel} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';
import {restoreTrafficScene} from './fixtures/traffic-scene.mjs';

const recorded=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/wellington-rigid-turn.json.gz',import.meta.url))));

function approach(back=10,otherBack=0){
  const {scene,tick,ids}=recorded;
  const state=restoreTrafficScene(scene),shift=new Set([3641,4291,5190,5982]);
  // Move the recorded queue upstream to test the admission
  // decision before the long vehicle reaches the junction footprint.
  for(const car of state.cars){
    car.at-=shift.has(car.id)?back:otherBack;
    trafficPose(car);
  }
  const truck=state.cars.find(car=>car.id===ids[0]);
  const straight=state.cars.find(car=>car.id===ids[1]);
  const node=truck.path.nodes.find(row=>row.id===44017);
  assert.ok(truck&&straight);
  assert.ok(node.at-truck.at>node.width*.5+truck.halfLength,
    'the truck is outside the junction footprint when its wide-turn staging line is crossed');
  assert.ok(!state.cars.some((car,i)=>state.cars.slice(i+1).some(other=>
    trafficSameLevel(car,other,1.65)&&footprintContact(car,other,.035))));
  assert.ok(!state.cars.some(car=>state.players.some(person=>
    trafficSameLevel(car,person,1.65)&&footprintContact(car,person,.035))));
  return {...state,truck,straight};
}

test('Wellington long turn waits outside the swept exit and lets the straight car clear',()=>{
  const outcomes=[];
  for(const reverse of [false,true]){
    const {cars,players,track,tick,truck,straight}=approach();
    const order=reverse?cars.slice().reverse():cars.slice();
    const start=new Map(cars.map(car=>[car,car.at])),crossings=[];
    let straightCrossed=false,truckCrossed=false;
    for(let step=1;step<=1800&&(!straightCrossed||!truckCrossed);step++){
      advanceTraffic(order,players,track,(tick+step)/60,1/60,event=>{
        if(event.node!==44017)return;
        crossings.push(event.id);
        if(event.id===straight.id)straightCrossed=true;
        if(event.id===truck.id)truckCrossed=true;
      });
      for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
        const a=cars[i],b=cars[j];
        if(trafficSameLevel(a,b,1.65))assert.ok(!footprintContact(a,b,.035),`contact ${a.id}/${b.id}`);
      }
      for(const car of cars)for(const person of players){
        if(trafficSameLevel(car,person,1.65))assert.ok(!footprintContact(car,person,.035),`contact ${car.id}/${person.id}`);
      }
    }
    assert.ok(straightCrossed&&truckCrossed,JSON.stringify(cars.map(car=>[
      car.id,car.at-start.get(car),car.reason,car.leaderId,
    ])));
    assert.deepEqual(crossings,[straight.id,truck.id],
      'the waiting straight car clears before the rigid turning vehicle crosses once');
    outcomes.push(cars.map(car=>car.at-start.get(car)));
  }
  assert.deepEqual(...outcomes);
});

test('a short final way on Bowen does not truncate the truck sweep on the continuous through lane',()=>{
  // One driver has crossed the signal but is still on the previous way.
  // Vary arrival speed and distance without inheriting 30 s of priority.
  for(const [a,b,v,u] of [[10,0,0,0],[14,5,3,3],[18,5,6,0],[22,5,6,3],[10,10,3,6],[14,15,0,3]]){
    const orders=[];
    for(const reverse of [false,true]){
      const {cars,players,track,tick,truck,straight}=approach(a,b);
      const watched=[truck,straight];
      const nodes=watched.map(c=>c.path.nodes.find(n=>n.id===44017));
      assert.notEqual(straight.edge.road,nodes[1].edge.road);
      for(const car of cars){
        car.waitAt=car.at;car.waited=car.still=0;
        car.reason='';car.previousYield=car.leaderId=null;
      }
      truck.speed=v;straight.speed=u;
      const order=reverse?cars.slice().reverse():cars;
      const all=cars.concat(players),crossings=[];
      const clear=()=>watched.every((c,j)=>c.at>nodes[j].at+12);
      for(let i=1;i<=2400&&!clear();i++){
        advanceTraffic(order,players,track,(tick+i)/60,1/60,e=>{
          if(e.node===44017&&recorded.ids.includes(e.id))crossings.push(e.id);
        });
        for(let j=0;j<cars.length;j++)for(let k=j+1;k<all.length;k++){
          if(trafficSameLevel(cars[j],all[k],1.65))assert.ok(!footprintContact(cars[j],all[k],.035));
        }
      }
      assert.ok(clear(),JSON.stringify({a,b,v,u,reverse,crossings}));
      assert.deepEqual(crossings.slice().sort(),recorded.ids.slice().sort());
      orders.push(crossings);
    }
    assert.deepEqual(...orders);
  }
});
