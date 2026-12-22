// Run against an actual local NZ stage. Walk every cell through a single
// browser worker, including returns to cells evicted from the bounded cache.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {nearby} from '../src/js/world/road-network/trip-stream.mjs';
import {roomPages,report} from './fixtures/room-pages.mjs';

const utc=Date.parse('2026-12-16T08:00:00+13:00'),seed=23;
assert.equal(process.env.ROOM_STAGE,'1','use the local release, including its worker and static server');
await roomPages(async({open})=>{
  const page=await open();
  const base=await page.evaluate(()=>window.NZ_TRIPS);
  assert.match(base,/^\/trips\/[a-f0-9]{16}$/);
  const dir=join(process.env.BASE,base);
  const list=JSON.parse(readFileSync(join(dir,'list.json')));
  const all=nearby(list.tiles.map(id=>JSON.parse(gunzipSync(readFileSync(join(dir,'tiles',id+'.gz'))))),
    null,utc,seed);
  const centres=list.tiles.map(key=>{
    const [a,b]=key.split(',').map(Number);
    return {x:a*1000+500,z:b*1000+500};
  });
  // Split the observers across distant areas. Return to the first four at the end.
  const groups=[],stride=Math.ceil(centres.length/4);
  for(let i=0;i<stride;i++)groups.push([0,1,2,3].map(j=>centres[i+j*stride]).filter(Boolean));
  groups.push(groups[0]);
  const requests=new Set();
  page.context().on('response',r=>{
    const path=new URL(r.url()).pathname;
    if(path.startsWith(base+'/')&&r.ok())requests.add(path.slice(base.length+1));
  });
  const scan=await page.evaluate(async({groups,utc,seed,anchors})=>{
    const worker=new Worker(window.NZ_TRIPS+'/worker.js');
    const samples=[],times=[];
    let peakCache=0,extensionsRead=0,counters;
    try{
      for(const [id,centres] of groups.entries()){
        const extensions=[];
        for(let i=id*12;i<Math.min(anchors,id*12+12);i++)
          extensions.push({id:i,tripId:0,after:-1,rid:i});
        const start=performance.now();
        const {rows,counters:c,extensions:ext}=await new Promise((res,rej)=>{
          const timer=setTimeout(()=>rej(Error('job timeout '+id)),30000);
          worker.onerror=e=>{clearTimeout(timer);rej(Error(e.message))};
          worker.onmessage=({data})=>{
            clearTimeout(timer);
            if(data.id!==id||data.error)rej(Error(data.error||'stale worker response'));
            else res(data.value);
          };
          worker.postMessage({id,centres,utc,seed,extensions});
        });
        times.push(performance.now()-start);
        if(ext.length!==extensions.length||ext.some((e,i)=>e.rid!==extensions[i].rid||!e.ahead.length))
          throw Error('missing route continuation '+id);
        extensionsRead+=ext.length;
        counters=c;
        peakCache=Math.max(peakCache,c.cacheBytes);
        samples.push(rows.map(r=>[r.id,r.tripId,r.edgeId,r.x,r.z]));
      }
      times.sort((a,b)=>a-b);
      return {samples,peakCache,extensionsRead,counters,medianMs:times[times.length>>1],
        p95Ms:times[Math.floor(times.length*.95)],maxMs:times.at(-1)};
    }finally{worker.terminate()}
  },{groups,utc,seed,anchors:list.anchors});
  const {samples,...stats}=scan;
  assert.equal(stats.extensionsRead,list.anchors);
  assert.ok(stats.peakCache<=16*1024**2);
  assert.equal(samples.length,groups.length);
  assert.deepEqual(samples[0],samples.at(-1));
  for(const key of Object.keys(list.files))assert.ok(requests.has(key),'unread '+key);
  let matches=0;
  for(const [i,group] of groups.entries()){
    const wanted=new Map();
    for(const q of group){
      const dist=r=>(q.x-r.x)**2+(q.z-r.z)**2;
      for(const r of all.filter(r=>dist(r)<=750**2).sort((a,b)=>dist(a)-dist(b)||a.id-b.id).slice(0,48))
        wanted.set(r.id,r);
    }
    const expected=[...wanted.values()].sort((a,b)=>a.id-b.id).map(r=>[r.id,r.tripId,r.edgeId,r.x,r.z]);
    assert.deepEqual(samples[i],expected,'worker result for four observers at query '+i);
    matches+=expected.length;
  }
  const summary={...stats,matches,utc,seed,base,groups:groups.length,cells:centres.length,files:requests.size};
  report('worker-scan',summary);
  console.log(JSON.stringify(summary));
},{road:true,solo:true});
