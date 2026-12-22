// Run: node tests/resident-load.mjs /path/to/graph.gz
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createResidentTraffic} from '../server/resident-traffic.mjs';
import {residentSchedule} from '../server/resident-schedule.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';

const path = process.argv[2];
if (!path) throw new Error('Pass the compressed traffic graph path');
const graph = JSON.parse(gunzipSync(readFileSync(path)));
const create = () => createResidentTraffic(graph, {count:8192, seed:1, busRoutes:graph.busRoutes, schedule:residentSchedule(graph)});
const sim = create();
const baseline = create();
const points = WELLINGTON_ROOM.samples.map(s => s.position);
const memoryLoaded = process.memoryUsage();
for (let i=0; i<60; i++) {
  sim.advance(1); baseline.advance(1);
  for (const p of points) sim.near(p.x,p.z,750,64);
}
assert.deepEqual(sim.save(), baseline.save(), 'observation must not change simulation');
const percentile = values => values.sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
const builds=[];
for(let i=0;i<40;i++){
  sim.advance(1);
  const start=performance.now();
  sim.near(points[0].x,points[0].z,750,48);
  builds.push(performance.now()-start);
}
const scenarios=[];
for (const rooms of [1,4,8]) for (const players of [1,2,4]) for (const placement of ['clustered','dispersed']) {
  const batches=[], queries=[], sizes=[];
  for (let round=0; round<20; round++) {
    const begin=performance.now(); let total=0;
    for (let room=0;room<rooms;room++) for(let player=0;player<players;player++) {
      const base=points[room%points.length];
      const p=placement==='clustered' ? {x:base.x+player*5,z:base.z} : {x:base.x+player*1500,z:base.z+player*800};
      const start=performance.now();
      const result=sim.near(p.x,p.z,750,48);
      queries.push(performance.now()-start);
      total+=Buffer.byteLength(JSON.stringify(result));
    }
    batches.push(performance.now()-begin); sizes.push(total);
  }
  scenarios.push({rooms,playersPerRoom:players,placement,p95QueryMs:percentile(queries),p95BatchMs:percentile(batches),bytesPerBatch:Math.round(sizes.reduce((a,b)=>a+b,0)/sizes.length)});
}
const dir=mkdtempSync(join(tmpdir(),'resident-load-'));
let snapshotBytes, snapshotMs;
try {
  const start=performance.now();
  const snapshot=JSON.stringify(sim.save());
  writeFileSync(join(dir,'state.json'),snapshot);
  snapshotMs=performance.now()-start; snapshotBytes=Buffer.byteLength(snapshot);
} finally { rmSync(dir,{recursive:true,force:true}); }
console.log(JSON.stringify({count:8192,p95FirstQueryMs:percentile(builds),observationDeterministic:true,memoryLoaded,memoryAfter:process.memoryUsage(),snapshotBytes,snapshotMs,scenarios},null,2));
