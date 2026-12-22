import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {nearby,needed} from '../src/js/world/road-network/trip-stream.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';

const dir=process.argv[2];
if(!dir) throw Error('Usage: node tests/trip-day.mjs <trip directory>');
const bank=new Map();
for(const name of readdirSync(join(dir,'tiles')).filter(name=>name.endsWith('.gz')).sort())
  bank.set(name.slice(0,-3),JSON.parse(gunzipSync(readFileSync(join(dir,'tiles',name)))));
const tiles=[...bank.values()], samples=WELLINGTON_ROOM.samples.slice(0,8);
const sampleTiles=samples.map(s=>needed([s.position]).map(k=>bank.get(k)).filter(Boolean));
const kinds=['ordinary','commute','bus','freight'];
const dates=[['weekday','2026-12-16T00:00:00+13:00',24],['weekend','2026-12-19T00:00:00+13:00',24],['dst-end','2026-04-05T00:00:00+13:00',25],['dst-start','2026-09-27T00:00:00+12:00',23]];
const result={seed:23,intervalMinutes:5,tiles:tiles.length,days:{}};
for(const [label,start,hours] of dates){
 const bins=Array.from({length:hours},(_,hour)=>({hour,counts:Object.fromEntries(kinds.map(k=>[k,0])),locations:Object.fromEntries(samples.map(s=>[s.id,0]))}));
 let checks=0;
 for(let i=0;i<hours*12;i++){
  const ms=Date.parse(start)+i*300000, rows=nearby(tiles,null,ms,23), bin=bins[Math.floor(i/12)];
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length,`${label} duplicate at ${i}`);
  for(const r of rows){
   assert.ok(kinds.includes(r.kind),`unknown kind ${r.kind}`);
   assert.ok([r.id,r.x,r.z,r.yaw,r.speed].every(Number.isFinite),`${label} invalid at ${i}`);
   assert.ok(r.speed>=0,`${label} negative speed`);bin.counts[r.kind]++;
  }
  for(let n=0;n<samples.length;n++){
   const q=samples[n].position, local=nearby(sampleTiles[n],[q],ms,23);
   const expected=rows.filter(r=>(r.x-q.x)**2+(r.z-q.z)**2<=750**2);
   assert.deepEqual(local,expected,`${label} ${samples[n].id} mismatch at ${i}`);
   bin.locations[samples[n].id]+=local.length;checks++;
  }
 }
 for(const b of bins){for(const k of kinds)b.counts[k]/=12;for(const s of samples)b.locations[s.id]/=12;}
 result.days[label]={start,hours,samples:hours*12,localChecks:checks,hourly:bins};
}
console.log(JSON.stringify(result));
