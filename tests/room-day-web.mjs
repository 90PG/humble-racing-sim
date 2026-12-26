// Local staged game, two real clients, 60 Hz fixed steps. Only every 120th
// render runs. This is an endurance test of the simulation and handover,
// not a rendering benchmark or a public load test.
import assert from 'node:assert/strict';
import {appendFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {roomPages,report,output} from './fixtures/room-pages.mjs';
import {onAll,openDriver,roadStart,drive} from './fixtures/road-room.mjs';
import {observeQueues} from './fixtures/queue-monitor.mjs';

const seconds=Number(process.argv[2]),cadence=Number(process.argv[3]);
const disconnect=process.argv[4]==='--disconnect';
assert.ok(process.env.ROOM_STAGE==='1'&&process.env.OUT&&Number.isInteger(seconds)&&seconds>=60&&seconds<=86400&&
  Number.isInteger(cadence)&&cadence>=200&&cadence<=1000&&process.argv.length===(disconnect?5:4),
  'Set BASE, ROOM_STAGE=1 and OUT, then run node tests/room-day-web.mjs <60..86400 seconds> <200..1000 wall ms per simulated second> [--disconnect]');
// 开局时刻可传参（EPOCH env）：默认 NZ 午夜；设 22:00 开局跑 3 小时即覆盖
// 班次表翻日与 feed UTC 日切换——常规验收不需要连续 24 小时（无人会玩这么长）。
const epoch=Date.parse(process.env.EPOCH||'2026-12-16T00:00:00+13:00'),seed=23;
mkdirSync(output,{recursive:true});
const log=join(output,'room-day.ndjson');
writeFileSync(log,'',{flag:'wx'});

function observe(){
  const m=window.roomDay={events:{},batch:[],ticks:0,peak:0,maxLag:0,checks:0,accepted:0,shared:0};
  const seen=new WeakSet(),w=game.roadWorld;
  // A forced baseline uses binary32 world coordinates and hundredths of m/s.
  window.dayPoses=cars=>cars.map(c=>[c.id,c.tripId,Math.fround(c.x),Math.fround(c.y),Math.fround(c.z),
    Math.round(Math.max(-320,Math.min(320,c.speed))*100)]).sort((a,b)=>a[0]-b[0]);
  if(!w.host){
    const send=netSend;
    netSend=message=>{
      if(message.t==='hostSaved'){
        m.accepted++;
        if(w.standby.data.base!=null)m.shared++;
        if(w.standby.data.traffic?.cars?.some(c=>!Array.isArray(c.path)))throw Error('unresolved journey');
      }
      return send(message);
    };
  }
  window.observeDay=()=>{
    if(w.events.length===512&&!seen.has(w.events[0]))throw Error('event history overrun at '+w.clock.tick);
    for(const e of w.events){
      if(seen.has(e))continue;
      seen.add(e);
      m.batch.push([e.tick,e.type,e.eventId??null,e.id??null,e.tripId??null]);
      m.events[e.type]=(m.events[e.type]||0)+1;
    }
    if(!w.host||m.observed===w.clock.tick)return;
    m.observed=w.clock.tick;
    const flow=game.traffic;
    if(flow.cars.length>64||new Set(flow.population.map(c=>c.tripId)).size!==flow.population.length||
        flow.population.some(c=>![c.x,c.y,c.z,c.speed].every(Number.isFinite)))throw Error('invalid population at '+w.clock.tick);
    m.checks++;
    m.peak=Math.max(m.peak,flow.cars.length);
    m.queue=observeQueue(w.clock.tick,flow.cars);
  };
}

async function step({span,cadence}){
  const m=window.roomDay,w=game.roadWorld;
  const start=performance.now();
  const input=game.input.state;
  for(let i=0;i<span*5;i++){
    if(w!==game.roadWorld||net.recovering||net.ws?.readyState!==1||net.state!=='racing')throw Error('lost room');
    Object.assign(input,{throttle:0,steer:0,brake:1,handbrake:true,reverseRequest:false});
    for(let j=0;j<12;j++){
      runRoadStep(1/60);
      m.ticks++;
      if(w.host){
        if(w.clock.tick!==m.ticks)throw Error('missed host step '+m.ticks);
        m.entries=observeEntries(w.clock.tick,game.traffic.cars,RallyRuntime.footprintContact);
      }
    }
    if((i+1)%5===0)window.observeDay();
    const wait=start+(i+1)*cadence/5-performance.now();
    m.maxLag=Math.max(m.maxLag,-wait);
    // Yield to the real Worker, relay and renderer even on an overdue step.
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,wait)));
  }
}

await roomPages(async({open,browser})=>{
  const host=await openDriver(open,'A',{car:'c6z06'},120);
  const guest=await openDriver(open,'D',{car:'c6z06'},120);
  const pair=[host,guest];
  await onAll(pair,({epoch,seed})=>{
    const start=openRoadWorld;
    openRoadWorld=message=>{
      net.environment=RallyRuntime.fixedEnvironment(message.config,epoch,net.environment,net.environment.version);
      return start({...message,seed,room:{...message.room,epoch}});
    };
  },{epoch,seed});
  const code=await roadStart(pair,['A','D'],{weather:'dry',time:'live',traffic:'auto'});
  await host.evaluate(observeQueues);
  await onAll(pair,observe);
  const start=Date.now();
  const summary={build:await host.evaluate(()=>net.roomV2.build),browser:browser.version(),seconds,cadence,epoch,seed,disconnect,
    start:new Date(start).toISOString(),comparisons:0,matched:0,eventsCompared:0,maxSnapshotAge:0,maxFeedAgeMs:0};
  for(let done=0;done<seconds;){
    const span=Math.min(300,seconds-done);
    await onAll(pair,step,{span,cadence});
    done+=span;
    const expected=await host.evaluate(()=>{
      const w=game.roadWorld,flow=game.traffic;
      const important=new Set(w.pendingEvents.map(e=>e.id));
      publishRoadTraffic(w,true);
      const peer=w.players.find(p=>!p.local),{x,z}=peer.car.position;
      const cars=flow.cars.filter(c=>important.has(c.id)||c.body||c.busLine||Math.hypot(c.x-x,c.z-z)<=600);
      return {tick:w.clock.tick,base:w.streams.base(peer.id),ids:cars.map(c=>c.tripId).sort(),
        poses:dayPoses(cars),utc:net.environment.serviceUtc,feed:flow.tripFeed?.stats};
    });
    await guest.waitForFunction(({tick,base})=>{
      const reader=game.roadWorld.reader;
      return reader.base===base&&reader.tick===tick;
    },{tick:expected.tick,base:expected.base},{timeout:15000});
    const [owner,standby]=await onAll(pair,()=>{
      window.observeDay();
      const w=game.roadWorld,cars=w.reader?.sample(),d=w.standby?.data;
      return {...window.roomDay,batch:window.roomDay.batch.splice(0),heap:performance.memory?.usedJSHeapSize,
        seq:d?.seq,savedTick:d?.tick,poses:cars&&dayPoses(cars),ids:cars?.map(c=>c.tripId).sort()};
    });
    const snapshotAge=expected.tick-standby.savedTick,feedAgeMs=expected.utc-expected.feed?.utc;
    const row={done,elapsedMs:Date.now()-start,expected,owner,standby,snapshotAge,feedAgeMs};
    appendFileSync(log,JSON.stringify(row)+'\n');
    assert.equal(expected.tick,done*60);
    assert.equal(expected.utc,epoch+done*1000);
    assert.ok(expected.feed?.accepted>0&&expected.feed.failed===0);
    // A healthy first minute must not conceal a frozen feed or stale standby later.
    if(span>=60){
      assert.ok(expected.feed.accepted>(summary.last?.expected.feed.accepted??0),'no new local traffic results');
      assert.ok(standby.accepted>(summary.last?.standby.accepted??0),'no new standby confirmations');
      assert.ok(standby.seq>(summary.last?.standby.seq??0),'standby sequence did not advance');
    }
    assert.ok(feedAgeMs>=0&&feedAgeMs<5000,'no recent trip results at '+done);
    // Saves run on wall time. At very high playback rates one ordinary
    // interval can exceed the game's 180-tick takeover window. Record the
    // real age here and enforce the unscaled limit on the actual promotion.
    const maxAge=Math.max(180,Math.ceil(1500*60/cadence));
    assert.ok(snapshotAge>=0&&snapshotAge<=maxAge,'old checkpoint at '+done);
    assert.deepEqual(standby.ids,expected.ids);
    assert.deepEqual(standby.poses,expected.poses);
    assert.deepEqual(standby.batch,owner.batch);
    assert.deepEqual(standby.events,owner.events);
    assert.equal(owner.entries.overlaps,0,JSON.stringify(owner.entries.first));
    assert.equal(owner.entries.rebuildOverlaps,0,JSON.stringify(owner.entries.firstRebuild));
    assert.ok(owner.queue.peak.seconds<60,JSON.stringify(owner.queue.peak));
    summary.comparisons++;
    summary.matched+=expected.ids.length;
    summary.eventsCompared+=owner.batch.length;
    summary.maxFeedAgeMs=Math.max(summary.maxFeedAgeMs,feedAgeMs);
    summary.maxSnapshotAge=Math.max(summary.maxSnapshotAge,snapshotAge);
    delete owner.batch;
    delete standby.batch;
    summary.last=row;
    console.log(new Date().toISOString(),done,'simulated seconds',owner.peak,'peak',owner.entries.checked,'entries',
      standby.accepted,'confirmed',standby.shared,'shared',expected.feed.accepted,'queries');
  }
  assert.ok(summary.last.standby.accepted>0&&summary.last.standby.shared>0);
  const departure=Date.now();
  if(disconnect){
    // Read the exact periodic checkpoint chosen by the real promotion path.
    // No voluntary leave, final save or artificial advance of the grace timer.
    await guest.evaluate(()=>{
      const promote=promoteRoadHost;
      promoteRoadHost=(w,data,term)=>{
        window.dayTransfer={tick:data?.tick,seq:data?.seq,
          ids:data?.traffic?.cars?.map(c=>'region/'+c.residentId+'/'+c.sourceTrip)};
        return promote(w,data,term);
      };
    });
    await host.evaluate(()=>{netConnect=()=>{};net.ws.close(4001)});
    await guest.waitForFunction(()=>net.hostAway,null,{timeout:10000});
  }else await host.evaluate(()=>netLeave());
  await guest.waitForFunction(()=>net.role==='host'&&game.roadWorld.host&&!game.roadWorld.promoting&&net.roomV2?.hostTerm===2,
    null,{timeout:60000});
  const promotion=await guest.evaluate(code=>{
    const w=game.roadWorld;
    return {same:net.code===code,tick:w.clock.tick,drivers:w.players.length,adopted:w.adopted,
      mode:net.environment.mode,utc:net.environment.serviceUtc,saved:window.dayTransfer,
      ids:game.traffic.population.map(c=>c.tripId)};
  },code);
  promotion.elapsedMs=Date.now()-departure;
  if(disconnect){
    assert.ok(promotion.elapsedMs>=14900);
    assert.ok(promotion.saved?.seq>=summary.last.standby.seq);
    assert.ok(promotion.saved.tick<=promotion.tick&&promotion.tick-promotion.saved.tick<=180);
    assert.equal(promotion.ids.length,promotion.adopted);
    assert.ok(promotion.adopted>0||promotion.saved.ids.length===0);
    assert.ok(promotion.ids.every(id=>promotion.saved.ids.includes(id)));
  }
  assert.ok(promotion.same&&promotion.drivers===1&&promotion.mode==='dry');
  assert.equal(promotion.tick,seconds*60);
  assert.equal(promotion.utc,epoch+seconds*1000);
  const motion=await guest.evaluate(drive,{steps:300,input:{throttle:.35}});
  assert.equal(motion.tick,promotion.tick+300);
  assert.ok(motion.players[0].speed>0);
  report('room-day',{...summary,promotion,motion});
  await guest.evaluate(()=>netLeave());
},{road:true,env:{RELAY_RESUME_MS:'15000'}});
