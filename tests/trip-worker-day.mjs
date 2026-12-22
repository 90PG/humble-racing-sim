// Local-only endurance test for the deployed worker, including its actual
// fetches and cache. No relay clients, rendering or simulated driver physics.
// A query every 2 simulated seconds covers one day. Supply the real cadence
// (milliseconds) explicitly, e.g. 2000 for real time, 0 for an unpaced run.
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {appendFileSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {launchRoadBrowser} from './fixtures/road-page.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';
import {nearby} from '../src/js/world/road-network/trip-stream.mjs';

const [interval,instant='2026-12-23T09:00:00+13:00',count='43200']=process.argv.slice(2);
const cadence=Number(interval),start=Date.parse(instant),steps=Number(count);
assert.ok(process.env.BASE&&process.env.OUT&&Number.isSafeInteger(cadence)&&cadence>=0&&cadence<=2000&&
  Number.isSafeInteger(start)&&Number.isSafeInteger(steps)&&steps>0&&steps<=43200,
  'Set BASE and OUT. Usage: node tests/trip-worker-day.mjs <0..2000 ms> [ISO time] [1..43200 intervals]');
const stage=resolve(process.env.BASE),dest=resolve(process.env.OUT);
assert.ok(!dest.startsWith(stage+'/')&&dest!==stage,'keep the report outside the release');
const revisions=readdirSync(join(stage,'trips')).filter(f=>/^[a-f0-9]{16}$/.test(f));
assert.equal(revisions.length,1);
const dir=join(stage,'trips',revisions[0]);
const list=JSON.parse(readFileSync(join(dir,'list.json')));
const tiles=list.tiles.map(id=>JSON.parse(gunzipSync(readFileSync(join(dir,'tiles',id+'.gz')))));
const centres=WELLINGTON_ROOM.samples.slice(0,8).map(p=>p.position);
const log=join(dest,'progress.ndjson');
mkdirSync(dest,{recursive:true});
writeFileSync(log,'',{flag:'wx'});
const seed=23,stats={revision:revisions[0],graph:list.graphSha256,cadence,steps,instant,seed,
  checks:0,matches:0,rows:0,peakCache:0,maxDuration:0,maxDelay:0,late:0,empty:0,peakRows:0};
const server=spawn(join(stage,'start.sh'),[],{env:{...process.env,PORT:'0',RELAY_HOST:'127.0.0.1'}});
server.stderr.pipe(process.stderr);
let browser;
try{
  const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(30000)});
  const port=String(line).match(/ready on :(\d+)/)[1];
  browser=await launchRoadBrowser();
  const page=await browser.newPage();
  // An inert same-origin document avoids starting the renderer for this test.
  const url='http://127.0.0.1:'+port+'/trips/'+revisions[0]+'/worker.js';
  const res=await page.goto(url);
  assert.equal(res.status(),200);
  await page.evaluate(url=>{window.tripWorker=new Worker(url)},url);
  const started=Date.now(),times=[];
  stats.started=new Date(started).toISOString();
  for(let i=0;i<=steps;i++){
    const target=started+i*cadence;
    if(cadence&&target>Date.now())await delay(Math.max(0,target-Date.now()));
    const tick=Date.now(),utc=start+i*2000;
    const lag=cadence?Math.max(0,tick-target):0;
    if(lag>=cadence&&cadence>0)stats.late++;
    stats.maxDelay=Math.max(lag,stats.maxDelay);
    // Rotate the four observers over A-H every ten simulated minutes. Each
    // query must return the same nearest 48 per observer as the full graph.
    const q=Array.from({length:4},(_,seat)=>centres[(Math.floor(i/300)+seat*2)%centres.length]);
    const {rows,counters}=await page.evaluate(msg=>new Promise((ok,fail)=>{
      const timer=setTimeout(()=>fail(Error('timeout '+msg.id)),30000);
      const worker=window.tripWorker;
      worker.onerror=e=>{clearTimeout(timer);fail(Error(e.message))};
      worker.onmessage=({data})=>{
        clearTimeout(timer);
        if(data.id!==msg.id||data.error)return fail(Error(data.error||'stale reply'));
        const {rows,counters}=data.value;
        ok({rows:rows.map(r=>[r.id,r.tripId,r.edgeId,r.x,r.z,r.speed]),counters});
      };
      worker.postMessage(msg);
    }),{id:i,centres:q,utc,seed});
    const ms=Date.now()-tick;
    times.push(ms);
    stats.maxDuration=Math.max(stats.maxDuration,ms);
    stats.peakCache=Math.max(stats.peakCache,counters.cacheBytes);
    stats.peakRows=Math.max(stats.peakRows,rows.length);
    stats.rows+=rows.length;
    if(!rows.length)stats.empty++;
    assert.ok(counters.cacheBytes<=16*1024**2&&rows.length<=192);
    let previous=-1;
    for(const r of rows){
      assert.ok(r[0]>previous&&r[0]<8192&&r.every(Number.isFinite)&&r[5]>=0,'invalid or duplicate at '+utc);
      previous=r[0];
    }
    if(i%300===0||i===steps){
      const all=nearby(tiles,null,utc,seed),expected=new Map();
      for(const centre of q){
        const d=r=>(centre.x-r.x)**2+(centre.z-r.z)**2;
        for(const r of all.filter(r=>d(r)<=750**2).sort((a,b)=>d(a)-d(b)||a.id-b.id).slice(0,48))
          expected.set(r.id,[r.id,r.tripId,r.edgeId,r.x,r.z,r.speed]);
      }
      assert.deepEqual(rows,[...expected.values()].sort((a,b)=>a[0]-b[0]),'worker drift at '+utc);
      stats.checks++;stats.matches+=rows.length;
      const update={i,utc:new Date(utc).toISOString(),wall:new Date().toISOString(),rows:rows.length,
        ms,counters,checks:stats.checks,peakCache:stats.peakCache,maxDelay:stats.maxDelay};
      appendFileSync(log,JSON.stringify(update)+'\n');
      if(i%1800===0||i===steps)console.log(update.wall,'sample',i,update.utc,'queries',i+1,'rows',stats.rows);
    }
    stats.counters=counters;
  }
  stats.elapsedMs=Date.now()-started;
  stats.queries=times.length;
  stats.simulatedSeconds=steps*2;
  times.sort((a,b)=>a-b);
  stats.medianMs=times[times.length>>1];
  stats.p95Ms=times[Math.floor(times.length*.95)];
  writeFileSync(join(dest,'report.json'),JSON.stringify(stats,null,2));
  console.log(JSON.stringify(stats));
}finally{
  await browser?.close();
  server.kill('SIGTERM');
}
