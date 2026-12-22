// Default to a quick four-day sample. Optional label and interval support a
// full one-second replay, including the 23/25 hour NZ daylight-saving days.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {nearby,needed,local} from '../src/js/world/road-network/trip-stream.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';

const [dir,day='all',step='300']=process.argv.slice(2);
const intervalSeconds=Number(step),perHour=3600/intervalSeconds;
const dates=[
  ['weekday','2026-12-16T00:00:00+13:00',24],
  ['weekend','2026-12-19T00:00:00+13:00',24],
  ['dst-end','2026-04-05T00:00:00+13:00',25],
  ['dst-start','2026-09-27T00:00:00+12:00',23]
];
if(!dir||!Number.isInteger(perHour)||!Number.isInteger(intervalSeconds)||intervalSeconds<1||
    day!=='all'&&!dates.some(([label])=>label===day))
  throw Error('Usage: node tests/trip-day.mjs <trip directory> [all|weekday|weekend|dst-end|dst-start] [seconds dividing 3600]');
const manifest=JSON.parse(readFileSync(join(dir,'list.json')));
const bank=new Map();
for(const id of manifest.tiles){
  if(!/^-?\d+,-?\d+$/.test(id))throw Error('Bad tile key');
  const tile=JSON.parse(gunzipSync(readFileSync(join(dir,'tiles',id+'.gz'))));
  assert.equal(tile.id,id);
  bank.set(id,tile);
}
assert.equal(bank.size,manifest.tiles.length);
const tiles=[...bank.values()],samples=WELLINGTON_ROOM.samples.slice(0,8);
const sampleTiles=samples.map(s=>needed([s.position]).map(k=>bank.get(k)).filter(Boolean));
const kinds=['ordinary','commute','bus','freight'];
const result={seed:23,intervalSeconds,tiles:tiles.length,graphSha256:manifest.graphSha256,days:{}};
for(const [label,start,hours] of dates){
  if(day!=='all'&&day!==label)continue;
  const begin=Date.parse(start);
  const hourly=Array.from({length:hours},(_,elapsedHour)=>{
    const ms=begin+elapsedHour*3600000;
    return {elapsedHour,hour:local(ms).hour,utc:new Date(ms).toISOString(),
      counts:Object.fromEntries(kinds.map(k=>[k,0])),locations:Object.fromEntries(samples.map(s=>[s.id,0]))};
  });
  let localChecks=0,continuity=0,maxJump=0,totalRows=0;
  const previous=new Array(8192);
  for(let i=0;i<hours*perHour;i++){
    const ms=begin+i*intervalSeconds*1000,rows=nearby(tiles,null,ms,result.seed),bin=hourly[Math.floor(i/perHour)];
    let last=-1;
    for(const r of rows){
      assert.ok(Number.isInteger(r.id)&&r.id>last&&r.id<8192,'duplicate or invalid id at '+ms);
      last=r.id;
      assert.ok(kinds.includes(r.kind),'unknown kind '+r.kind);
      assert.ok([r.tripId,r.x,r.z,r.yaw,r.speed].every(Number.isFinite),'invalid trajectory at '+ms);
      assert.ok(r.speed>=0,'negative speed');
      bin.counts[r.kind]++;
      const prev=previous[r.id];
      if(prev&&prev.tripId===r.tripId){
        assert.equal(prev.step,i-1,'gap inside active trip '+r.id+' at '+ms);
        const distance=Math.hypot(r.x-prev.x,r.z-prev.z);
        assert.ok(distance<=intervalSeconds*36,'discontinuity '+distance+' m for '+r.id+' at '+ms);
        maxJump=Math.max(maxJump,distance);
        continuity++;
      }
      previous[r.id]={x:r.x,z:r.z,tripId:r.tripId,step:i};
    }
    totalRows+=rows.length;
    for(let n=0;n<samples.length;n++){
      const q=samples[n].position,visible=nearby(sampleTiles[n],[q],ms,result.seed);
      const expected=rows.filter(r=>(r.x-q.x)**2+(r.z-q.z)**2<=750**2);
      assert.deepEqual(visible,expected,label+' '+samples[n].id+' mismatch at '+ms);
      bin.locations[samples[n].id]+=visible.length;
      localChecks++;
    }
    if(intervalSeconds<30&&(i+1)%perHour===0)
      console.error(label,bin.utc,'complete',totalRows,'rows',localChecks,'local comparisons',maxJump,'m');
  }
  for(const bin of hourly){
    for(const k of kinds)bin.counts[k]/=perHour;
    for(const s of samples)bin.locations[s.id]/=perHour;
  }
  result.days[label]={start,hours,samples:hours*perHour,localChecks,totalRows,continuity,maxJump,hourly};
}
console.log(JSON.stringify(result));
