import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {needed,nearby,local} from '../src/js/world/road-network/trip-stream.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';

const dir=process.argv[2], seed=Number(process.argv[3] ?? 23);
if(!dir || !Number.isInteger(seed)) throw Error('Usage: node tests/trip-coverage.mjs <tiles directory> [seed]');
const bank=new Map(); let packed=0,raw=0;
for(const f of readdirSync(join(dir,'tiles')).filter(f=>f.endsWith('.gz')).sort()){
 const data=readFileSync(join(dir,'tiles',f)), body=gunzipSync(data);
 packed+=data.length;raw+=body.length;bank.set(f.slice(0,-3),JSON.parse(body));
}
const tiles=[...bank.values()], choose=qs=>needed(qs).map(k=>bank.get(k)).filter(Boolean);
const samples=WELLINGTON_ROOM.samples.slice(0,8), profiles=[], counts={};
let checks=0,continuity=0,maxJump=0;
const stamps=['2026-12-16T08:07:00+13:00','2026-12-16T00:00:01+13:00','2026-12-16T17:26:45+13:00','2026-12-19T08:07:00+13:00','2026-04-05T02:59:59+13:00','2026-04-05T02:00:00+12:00','2026-09-27T01:59:59+12:00','2026-09-27T03:00:00+13:00'];
for(const stamp of stamps){
 const ms=Date.parse(stamp), all=nearby(tiles,null,ms,seed);
 assert.deepEqual(nearby(tiles,null,ms,seed),all);
 assert.equal(new Set(all.map(c=>c.id)).size,all.length);
 assert.equal(Math.floor(local(ms).hour),Number(stamp.slice(11,13)));
 for(const car of all) assert.ok([car.x,car.z,car.speed,car.yaw].every(Number.isFinite));
 for(let i=0;i<samples.length;i++){
  const q=samples[i].position, qs=[q,{x:q.x+330,z:q.z+270},samples[(i+1)%samples.length].position];
  const expected=all.filter(c=>qs.some(p=>(c.x-p.x)**2+(c.z-p.z)**2<=750**2));
  const joint=nearby(choose(qs),qs,ms,seed);
  assert.deepEqual(joint,expected);
  assert.deepEqual(nearby(choose(qs).reverse(),[...qs].reverse(),ms,seed),joint);
  assert.deepEqual(nearby(choose([q]),[q],ms,seed),all.filter(c=>(c.x-q.x)**2+(c.z-q.z)**2<=750**2));
  checks+=3;
 }
 profiles.push({stamp,active:all.length});
}
for(const stamp of ['2026-04-05T02:59:59+13:00','2026-09-27T01:59:59+12:00','2026-12-16T23:59:59+13:00','2026-12-16T08:59:59+13:00']){
 const ms=Date.parse(stamp),before=new Map(nearby(tiles,null,ms,seed).map(c=>[c.id,c]));
 for(const c of nearby(tiles,null,ms+1000,seed)){
  const p=before.get(c.id);if(!p||p.tripId!==c.tripId)continue;
  const d=Math.hypot(c.x-p.x,c.z-p.z);assert.ok(d<=36,`jump ${d}`);maxJump=Math.max(maxJump,d);continuity++;
 }
}
for(const {id,position} of samples){
 const chosen=choose([position]); counts[id]=[];
 for(const date of ['2026-12-16','2026-12-19']) for(const hour of [2,8,12,17,22]){
  const start=Date.parse(`${date}T00:00:00+13:00`)+hour*3600000;
  let total=0,empty=0,min=Infinity,max=0;const seen=new Set();
  for(let i=0;i<120;i++){
   const rows=nearby(chosen,[position],start+i*30000,seed);total+=rows.length;
   if(!rows.length)empty++;min=Math.min(min,rows.length);max=Math.max(max,rows.length);
   for(const row of rows)seen.add(row.id);
  }
  counts[id].push({date,hour,mean:total/120,empty,min,max,unique:seen.size});
 }
}
console.log(JSON.stringify({seed,tiles:tiles.length,packed,raw,checks,continuity,maxJump,profiles,counts}));
