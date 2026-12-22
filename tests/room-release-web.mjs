// Local stage by default. --nz checks only our own two test seats on the NZ site.
// Never print invitation codes, tickets, request payloads or saved checkpoints.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {launchRoadBrowser} from './fixtures/road-page.mjs';
import {create,joinRoom,configure,readyAll,action,report} from './fixtures/room-pages.mjs';

const [expected,flag,...extra]=process.argv.slice(2),remote=flag==='--nz';
assert.ok(/^[a-f0-9]{7,40}$/.test(expected||'')&&(!flag||remote)&&!extra.length,
  'node tests/room-release-web.mjs <expected BUILD hash> [--nz]');
const evidence={expected,remote,started:new Date().toISOString(),snapshots:[],connections:[],handovers:[]};
const pages=[],sockets=[],reads=[],errors=[];
let site='https://nz-satellite-59uw.zai.site',child,browser,code;
async function open(index){
  const page=await browser.newPage({viewport:{width:980,height:660}});
  pages[index]=page;
  const events=sockets[index]=[];
  const io=reads[index]={trips:0,errors:0,central:0};
  page.on('pageerror',e=>errors.push(e.name));
  page.context().on('response',r=>{
    if(new URL(r.url()).pathname.startsWith('/trips/')){
      io.trips++;
      if(!r.ok())io.errors++;
    }
  });
  page.on('websocket',ws=>{
    const record=type=>events.push({type,time:Date.now()});
    if(ws.url()!==site.replace(/^http/,'ws')+'/ws')errors.push('unexpected socket');
    record('open');
    ws.on('close',()=>record('closed'));
    for(const action of ['framesent','framereceived'])ws.on(action,event=>{
      if(typeof event.payload!=='string')return;
      const {t}=JSON.parse(event.payload);
      if(t==='residentNear'||t==='residentRows')io.central++;
      if(['resume','resumed','resumeDenied'].includes(t))record(t);
    });
  });
  await page.goto(site+'/?stage=nz-wellington&imagery=0&q=low&fast=1',
    {timeout:120000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__RALLY&&document.querySelector('#boot.hidden'),null,{timeout:150000});
  assert.equal(await page.evaluate(()=>window.BUILD.hash),expected);
  assert.ok(await page.evaluate(()=>!!window.NZ_TRIPS));
  return page;
}
async function driving(page){
  await page.waitForFunction(()=>game.roadWorld&&net.fleetReady&&net.members.find(p=>p.id===net.id)?.loaded&&
    game.traffic?.cars.some(c=>c.tripId?.startsWith('region/')),null,{timeout:180000});
}
async function snapshot(group,label){
  const rows=await Promise.all(group.map(p=>p.evaluate(code=>{
    const w=game.roadWorld;
    return {same:net.code===code,role:net.role,seat:net.id,state:net.state,err:!!net.err,round:w?.clock.round,
      recovering:net.recovering,away:net.hostAway,offset:w?.signalOffset,term:net.roomV2?.hostTerm,
      tick:w?.clock.tick,weather:net.config?.weather,traffic:net.config?.traffic,standby:!!w?.standby,
      source:game.traffic?.tripFeed?.stats.accepted,adopted:w?.adopted,
      seq:w?.standby?.data.seq,base:w?.standby?.data.base,
      ids:game.traffic?.cars.map(c=>c.tripId).filter(s=>s?.startsWith('region/'))??[]};
  },code)));
  const shared=rows[0].ids.filter(id=>rows.every(r=>r.ids.includes(id))).length;
  const summary={label,utc:new Date().toISOString(),shared,rows:rows.map(r=>({...r,ids:r.ids.length}))};
  evidence.snapshots.push(summary);
  console.log(label,shared,rows.map(r=>[r.seat,r.role,r.tick,r.term,r.source,r.adopted]));
  for(const row of rows){
    assert.equal(row.ids.length,new Set(row.ids).size);
    assert.ok(!row.err&&row.same);
  }
  return {rows,shared};
}
async function transfer(owner,next,term,abrupt){
  await next.waitForFunction(()=>game.roadWorld?.standby?.data.traffic?.cars?.length>0,null,{timeout:60000});
  // The standby may have a valid-looking snapshot from before a simultaneous
  // proxy reconnect. Verify a new path reference on the current sockets.
  const sent=await owner.evaluate(()=>game.roadWorld.standbySeq);
  if(sent!=null)await next.waitForFunction(seq=>{
    const d=game.roadWorld?.standby?.data;
    return d?.seq>seq&&d.base>=seq&&d.traffic?.cars?.length>0&&d.traffic.cars.every(c=>Array.isArray(c.path));
  },sent,{timeout:60000});
  const before=await snapshot([owner,next],'before term '+term);
  assert.ok(before.rows[1].standby&&before.rows[1].source==null);
  const start=Date.now();
  if(abrupt){
    // Suppress only our old page's auto-resume to exercise the real grace timer.
    await owner.evaluate(()=>{netConnect=()=>{};net.ws.close(4001)});
    await next.waitForFunction(()=>net.hostAway);
  }else await owner.evaluate(()=>netLeave());
  await next.waitForFunction(term=>net.role==='host'&&game.roadWorld?.host&&!game.roadWorld.promoting&&
    net.roomV2?.hostTerm===term,term,{timeout:60000});
  const ms=Date.now()-start;
  if(abrupt)assert.ok(ms>=14900);
  await owner.close();
  await next.waitForFunction(()=>game.traffic?.tripFeed?.stats.accepted>0,null,{timeout:60000});
  await driving(next);
  const after=await snapshot([next],'new host '+term),row=after.rows[0];
  assert.equal(row.seat,before.rows[1].seat);
  for(const key of ['round','weather','traffic','offset'])assert.equal(row[key],before.rows[0][key]);
  assert.ok(row.adopted>0&&row.tick>=before.rows[1].tick);
  const continuous=before.rows[0].ids.filter(id=>row.ids.includes(id)).length;
  assert.ok(continuous>0);
  evidence.handovers.push({term,ms,abrupt,continuous,adopted:row.adopted,
    received:before.rows[1].seq,previous:before.rows[1].base});
  await next.waitForFunction(tick=>game.roadWorld.clock.tick>=tick+120,row.tick);
}
try{
  if(!remote){
    assert.ok(process.env.BASE,'BASE must point to an NZ deployment directory');
    child=spawn(resolve(process.env.BASE,'start.sh'),[],{env:{...process.env,PORT:'0',RELAY_HOST:'127.0.0.1'}});
    child.stderr.pipe(process.stderr);
    const [line]=await once(child.stdout,'data',{signal:AbortSignal.timeout(30000)});
    site='http://127.0.0.1:'+String(line).match(/ready on :(\d+)/)[1];
  }
  browser=await launchRoadBrowser();
  const [a,b]=await Promise.all([open(0),open(1)]);
  code=await create(a,'nz-wellington');
  await configure(a,{time:'morning',traffic:'busy',weather:'rain'});
  await joinRoom(b,code);
  await readyAll([a,b]);await action(a,'start');
  await Promise.all([a,b].map(driving));
  await b.waitForFunction(()=>!!game.roadWorld.standby);
  const first=await snapshot([a,b],'initial');
  assert.ok(first.rows[0].source>0&&first.rows[1].source==null);
  if(!remote)await Promise.all([a,b].map(p=>p.evaluate(()=>net.ws.close(4001))));
  const deadline=sockets[1][0].time+(remote?350000:150000);
  while(Date.now()<deadline){
    await delay(remote?10000:1000);
    const sample=await snapshot([a,b],'driving');
    if(sockets.every(log=>log.some(r=>r.type==='resumed'))&&sample.shared>0&&
      sample.rows.every(r=>!r.away&&!r.recovering&&r.state==='racing'))break;
  }
  const last=await snapshot([a,b],'recovered');
  for(const [i,log] of sockets.entries()){
    const begin=log.find(r=>r.type==='open'),dis=log.find(r=>r.type==='closed'),ok=log.find(r=>r.type==='resumed');
    assert.ok(dis&&ok,'both seats must resume');
    const stat={connectedMs:dis.time-begin.time,resumedAfterMs:ok.time-dis.time};
    if(remote)assert.ok(stat.connectedMs>=295000,'socket closed before proxy interval');
    evidence.connections.push(stat);
    const x=first.rows[i],y=last.rows[i];
    for(const key of ['same','role','term','seat','round','weather','traffic','offset','state'])assert.equal(x[key],y[key]);
    assert.ok(!y.away&&!y.recovering&&y.tick>x.tick);
  }
  assert.ok(last.shared>0&&last.rows[0].offset===last.rows[1].offset);
  assert.ok(reads[0].trips>0&&reads[1].trips===0);
  await transfer(a,b,2,false);
  await b.evaluate(()=>game.race.pause());
  await b.selectOption('[data-road-field="weather"]','dry');
  await b.waitForFunction(()=>net.config.weather==='dry');
  await b.evaluate(()=>game.race.resume());
  const c=await open(2);
  await joinRoom(c,code);await driving(c);
  await transfer(b,c,3,true);
  assert.ok(reads.every(r=>r.trips>0&&!r.errors&&!r.central));
  assert.deepEqual(errors,[]);
  evidence.passed=true;
  console.log('Release verified',evidence.connections,evidence.handovers,reads);
}finally{
  for(const p of [...pages].reverse())if(p&&!p.isClosed())await p.evaluate(()=>{
    if(typeof net!=='undefined'&&net.ws?.readyState===1)netLeave();
  }).catch(()=>{});
  await browser?.close();
  child?.kill('SIGTERM');
  report('release',{...evidence,reads,errors});
}
