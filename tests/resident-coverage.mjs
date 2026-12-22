import {residentSchedule} from '../server/resident-schedule.mjs';
// Offline survey. The same queries can be repeated without affecting RNG or routing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createResidentTraffic} from '../server/resident-traffic.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';
const graph=JSON.parse(gunzipSync(readFileSync(process.argv[2])));
const count=8192,seed=Number(process.argv[4]??1),schedule=residentSchedule(graph);
const sim=createResidentTraffic(graph,{count,seed,busRoutes:graph.busRoutes,schedule});
const locations=WELLINGTON_ROOM.samples.map(({id,position})=>({id,...position,counts:[]}));
const steps=[],hourly=[];
const duration=Number(process.argv[3]??600);
for(let i=0;i<duration;i++){
  const start=performance.now();
  sim.advance(1);
  steps.push(performance.now()-start);
  if((i+1)%3600===0){
    const cars=sim.save().vehicles;
    assert.equal(new Set(cars.map(v=>v.id)).size,count);
    assert.ok(cars.every(v=>v.distance>=0&&v.distance<=graph.edges[v.edgeId].length&&Number.isFinite(v.speed)));
    const report={hour:(i+1)/3600,active:cars.filter(v=>!v.parked).length,
      stalled:cars.filter(v=>!v.parked&&v.still>=300).length,
      missed:cars.reduce((sum,v)=>sum+(v.missed??0),0)};
    for(const purpose of ['bus','freight','commute']){
      const fleet=cars.filter(v=>v.duty&&(schedule.route(v).purpose==='bus'?'bus':schedule.route(v).purpose==='freight'?'freight':'commute')===purpose);
      report[purpose]=fleet.reduce((sum,v)=>sum+(v.completed??0),0);
    }
    hourly.push(report);
    console.error(JSON.stringify(report));
  }
  if((i+1)%30===0)for(const p of locations)
    p.counts.push(sim.near(p.x,p.z,750,count).length);
}
const state=sim.save();
if(duration>=86400){
  assert.equal(hourly.length,Math.floor(duration/3600));
  assert.ok(hourly.every(h=>h.active>0));
  for(const duty of ['commute','bus','freight'])assert.ok(hourly.at(-1)[duty]>0,duty);
}
assert.equal(state.vehicles.length,count);
assert.equal(new Set(state.vehicles.map(c=>c.id)).size,count);
const restored=createResidentTraffic(graph,{state,busRoutes:graph.busRoutes,schedule:residentSchedule(graph)});
restored.advance(10);
sim.advance(10);
assert.deepEqual(sim.save(),restored.save());
const windows=locations.map(({id,counts})=>({
  id,min:Math.min(...counts),max:Math.max(...counts),mean:counts.reduce((a,b)=>a+b,0)/counts.length,
  empty:counts.filter(n=>n===0).length
}));
console.log(JSON.stringify({edges:graph.edges.length,count,seed,hourly,seconds:state.seconds,
  moving:state.vehicles.filter(v=>!v.parked&&v.speed>.1).length,
  parked:state.vehicles.filter(v=>v.parked>0).length,
  busRoutes:graph.busRoutes?.map(r=>[r.line,r.edges.length,r.stops.length]),
  stalled:state.vehicles.filter(v=>!v.parked&&v.still>=300).length,recoveries:state.recoveries,
  p95ms:steps.sort((a,b)=>a-b)[Math.ceil(duration*.95)-1],windows},null,2));
