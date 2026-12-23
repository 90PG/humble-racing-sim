// Usage: node tests/fixtures/pressure-report.mjs [--suite] <pressure output directories>
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const round=v=>Math.round(v*100)/100;
export function pressureBudget(rate,perf,drawEvery){
  const within=(n,limit)=>Number.isFinite(n)&&n>=0&&n<=limit;
  return {rate,step:within(perf[0].step.p95,12),
    drawing:drawEvery===1&&perf.every(p=>within(p.draw.p95,33)),
    up:within(perf[0].up.average,100000),down:perf.slice(1).every(p=>within(p.down.average,30000))};
}

// Count overlapping long draw intervals when all pages
// shared at least 100 ms without a new draw. Older logs have no times.
function commonPauses(trace,each){
  if(!trace[0].rows.every(row=>Array.isArray(row.slowDraws)))return null;
  const intervals=each.map((seat,i)=>{
    const gaps=trace.flatMap(t=>t.rows[i].slowDraws);
    assert.equal(gaps.length,seat.drawPauses);
    return gaps;
  });
  let count=0;
  const index=each.map(()=>0);
  while(intervals.every((list,i)=>index[i]<list.length)){
    const active=intervals.map((list,i)=>list[index[i]]);
    const end=Math.min(...active.map(r=>r[1]));
    if(end-Math.max(...active.map(r=>r[0]))>=100)count++;
    for(const [i,gap] of active.entries())if(gap[1]===end)index[i]++;
  }
  return count;
}

// Observers can deliver entries after the next read. Compare wall times
// on the same page, counting a gap once even if several tasks overlap it.
function pauseDetails(rows,last){
  if(!rows.every(r=>Array.isArray(r.longTasks)&&r.sampleSpan))return null;
  const gaps=rows.flatMap(r=>r.slowDraws);
  const tasks=rows.concat(last).flatMap(r=>r.longTasks||[]);
  const reads=rows.map(r=>r.sampleSpan);
  const count=spans=>gaps.filter(([a,b])=>spans.some(([c,d])=>c<b&&d>a)).length;
  const max=spans=>round(spans.reduce((n,[a,b])=>Math.max(n,b-a),0));
  return {withLongTask:count(tasks),withSample:count(reads),maxTaskMs:max(tasks),maxSampleMs:max(reads)};
}

// The publication tick and display clock can differ even on localhost.
// A history row applies until the next recorded change, inclusive of its start.
function upperBound(history,tick){
  let lo=0,hi=history.length;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(history[mid][0]<=tick)lo=mid+1;else hi=mid;
  }
  return lo;
}
function identitiesAt(history,tick,source){
  const n=upperBound(history,tick);
  assert.ok(n,'missing '+source+' identity history at tick '+tick);
  return history[n-1];
}

// A delayed read spans a different amount of wall time. Count application
// bytes once and charge over-budget time to the actual sampling interval.
function measuredTraffic(trace,elapsed,seat,key,limit){
  let bytes=0,last=0,max=0,overSeconds=0;
  for(const t of trace){
    const span=t.elapsed-last,n=t.rows[seat][key];
    assert.ok(span>0,'invalid traffic interval');
    assert.ok(Number.isSafeInteger(n)&&n>=0,'missing or invalid '+key+' bytes');
    const rate=n/span;
    bytes+=n;
    max=Math.max(max,rate);
    if(rate>limit)overSeconds+=span;
    last=t.elapsed;
  }
  assert.equal(last,elapsed,'traffic trace duration');
  return {average:bytes/elapsed,max,overSeconds};
}

function checkResets({resets,trace,final,seats=4}){
  assert.equal(resets?.length,80,'missing reset requests');
  const expected=Array(seats).fill(1);
  function check(rows){
    for(const r of rows)assert.deepEqual(r.cars.map(([id,revision])=>[id,revision]),
      expected.map((revision,i)=>[i+1,revision]),'unexpected reset or missing acknowledgement');
  }
  check(trace[0].rows);
  let previous=0;
  for(const [i,{seat,start,end}] of resets.entries()){
    assert.equal(seat,i%seats+1,'wrong reset order');
    assert.ok(start>previous&&end>start&&end<=trace.at(-1).elapsed,'invalid reset interval');
    const confirmed=trace.find(t=>t.elapsed===end);
    assert.ok(confirmed,'missing reset confirmation sample');
    expected[seat-1]++;
    check(confirmed.rows);
    previous=end;
  }
  check(final);
  return {count:resets.length,perSeat:expected.map(n=>n-1),
    maxConfirmationSeconds:round(Math.max(...resets.map(r=>r.end-r.start)))};
}

export function summary(run){
  const {group,trace,final,elapsed,transfers,budget,seats=4}=run;
  assert.ok(final&&budget,'The run is still in progress');
  assert.ok(elapsed>=1200&&final.length===seats&&(seats===4||seats===2&&['weak','cluster'].includes(group)),
    'A smoke test is not a full pressure run');
  assert.ok(trace.length&&trace.every(t=>t.rows.length===seats),'incomplete pressure samples');
  const host=trace.map(t=>t.rows[0]),record=host.concat(final[0]);
  const measured=run.duration!=null||trace.some(t=>t.rows.some(r=>'up' in r||'down' in r));
  const perf=measured?run.perf.map((p,i)=>({...p,
    up:measuredTraffic(trace,elapsed,i,'up',i?30000:100000),
    down:measuredTraffic(trace,elapsed,i,'down',30000)})):run.perf;
  if(measured)assert.equal(perf[0].step.count,host.at(-1).tick,'incorrect number of measured host steps');
  for(const {entries} of record)if(entries){
    assert.equal(entries.overlaps,0,'entry overlap '+JSON.stringify(entries.first));
    if(entries.rebuilt!=null)assert.equal(entries.rebuildOverlaps,0,'lane rebuild overlap '+JSON.stringify(entries.firstRebuild));
  }
  if(record.some(r=>r.entries))assert.ok(final[0].entries?.checked>0,'missing final entry count');
  const history=record.flatMap(r=>r.identityHistory||[]);
  const directed=record.flatMap(r=>r.seatHistory||[]);
  const crossings=record.flatMap(r=>r.crossingTicks||[]).map(t=>[t]);
  const hostContacts=record.flatMap(r=>r.contacts);
  const dropped=group==='weak'?Math.min(2,seats-1):-1;
  const timed=record.some(r=>Array.isArray(r.crossingTicks));
  if(timed||group==='weak'){
    assert.equal(crossings.length,final[0].crossings,'missing host crossing history');
    assert.ok(crossings.every(([tick],i)=>Number.isInteger(tick)&&tick>=0&&
      tick<=final[0].tick&&(!i||tick>=crossings[i-1][0])),'unordered crossing history');
  }
  const each=final.map((last,i)=>{
    const rows=trace.map(t=>t.rows[i]),stats=perf[i];
    const heap=rows.map(r=>r.heap/1e6).filter(Number.isFinite);
    const contacts=rows.concat(last).flatMap(r=>r.contacts);
    const peak=k=>Math.max(...rows.map(s=>s[k]));
    assert.equal(new Set(contacts.map(JSON.stringify)).size,contacts.length,'repeated contact at one tick');
    for(const row of [...rows,last]){
      assert.equal(row.people,seats);
      assert.equal(row.air,0,'ground error at tick '+row.tick);
      assert.ok(row.detail<=64);
      assert.equal(new Set(row.ids).size,row.ids.length);
    }
    let matched=0;
    if(i){
      // These scenarios create the seats in order and resume the original seat.
      const seat=directed.filter(([,id])=>id===i+1).map(([tick,,ids])=>[tick,ids]);
      if(i!==dropped){
        assert.deepEqual(contacts,hostContacts,'different contact sequence for seat '+(i+1));
        assert.equal(last.crossings,final[0].crossings,'wrong crossing count for seat '+(i+1));
      }
      for(const r of rows.concat(last)){
        const tick=r.trafficTick;
        assert.ok(Number.isInteger(tick)&&tick>=0&&tick<=final[0].tick,'invalid traffic tick '+tick);
        const [ownerTick,ids]=identitiesAt(history,tick,'host');
        const all=new Set(ids);
        for(const id of r.ids)assert.ok(all.has(id),'unknown trip '+id+' at tick '+ownerTick);
        // All cars should be in range in the single-intersection cluster.
        const expected=group==='cluster'?ids:identitiesAt(seat,tick,'seat')[1];
        const got=new Set(r.ids);
        for(const id of expected)assert.ok(got.has(id),'missing trip '+id+' at tick '+tick+' for seat '+(i+1));
        assert.equal(got.size,expected.length,'unexpected trip at tick '+tick+' for seat '+(i+1));
        if(timed&&i!==dropped)assert.equal(r.crossings,upperBound(crossings,tick),
          'crossing count changed for seat '+(i+1)+' at tick '+tick);
        matched++;
      }
      assert.equal(last.trafficTick,final[0].tick);
    }
    const lag=rows.map((r,j)=>host[j].tick-r.tick);
    const delays=rows.filter(r=>!r.stalled&&r.socket===1);
    const samples=Math.ceil(heap.length/4);
    // Standby bytes are a subset of the measured downloads. Never subtract
    // them from the budget or include packets from the final drain.
    let standby;
    if(rows.at(-1).standby){
      let previous={};
      for(const row of rows){
        const s=row.standby;
        for(const key of ['frames','bytes','largest','acknowledged','shared'])
          assert.ok(Number.isSafeInteger(s?.[key])&&s[key]>=(previous[key]||0),'invalid standby '+key);
        assert.ok(s.bytes-(previous.bytes||0)<=row.down&&s.largest<=160*1024,'invalid standby bytes');
        assert.ok(s.shared<=s.acknowledged,'invalid standby confirmations');
        previous=s;
      }
      standby={...previous,bytesPerSecond:round(previous.bytes/elapsed)};
    }
    return {
      ...(standby?{standby}:{}),
      role:last.role,matchedTrafficSamples:i?matched:null,steps:stats.step.count,peakDetail:peak('detail'),peakPopulation:peak('count'),
      finalTick:last.tick,peakWindows:Math.max(...rows.map(r=>r.pending.resident)),
      finalWindows:last.pending.resident,groundErrors:last.air,waiting:last.waiting,
      peakSpeed:round(last.peakSpeed),controls:last.controls,contacts:contacts.length,crossings:last.crossings,
      maxQueueBytes:peak('queue'),lagTicks:Math.max(...lag),
      stalledOrOfflineSamples:rows.length-delays.length,
      heapMB:heap.length?{first:round(heap[0]),peak:round(Math.max(...heap)),last:round(heap.at(-1)),
        earlyMin:round(Math.min(...heap.slice(0,samples))),lateMin:round(Math.min(...heap.slice(-samples)))}:null,
      stepMs:round(stats.step.p95),stepOverSeconds:round(stats.step.overMs/1000),
      stepPauses:stats.step.pauses100,drawMs:round(stats.draw.p95),drawOverSeconds:round(stats.draw.overMs/1000),
      drawPauses:stats.draw.pauses100,pauses:pauseDetails(rows,last),ackMs:stats.ack?round(stats.ack.p95):null,
      upKB:round(stats.up.average/1000),downKB:round(stats.down.average/1000),
      peakUpKB:round(stats.up.max/1000),peakDownKB:round(stats.down.max/1000),
      upOverSeconds:round(stats.up.overSeconds),downOverSeconds:round(stats.down.overSeconds)
    };
  });
  assert.ok(each.every(s=>s.finalTick===each[0].finalTick));
  assert.ok(Number.isFinite(final[0].stop?.seconds),'missing physical stop measurements');
  const waitCycle=record.reduce((peak,row)=>row.waitCycle.seconds>peak.seconds?row.waitCycle:peak,final[0].waitCycle);
  assert.ok(waitCycle.seconds<60,JSON.stringify(waitCycle));
  if(group==='cluster'){
    for(const row of final.slice(1))assert.deepEqual(row.ids,final[0].ids);
  }
  if(group==='reunion'){
    assert.equal(transfers.length,20);
    assert.ok(transfers.every((t,i)=>t.end>=t.start&&t.resident===(i%2===0?1:4)));
    for(const {end,resident} of transfers){
      const sample=trace.find(t=>t.elapsed===end);
      assert.ok(sample,'missing transfer completion sample');
      for(const [i,r] of sample.rows.entries()){
        const expected=i?[1]:resident===1?[4]:[1,1,1,1];
        assert.ok(!r.transferring&&!r.pending.pending,'unfinished window transfer');
        assert.equal(r.pending.resident,expected.length,'stale resident window after transfer');
        assert.deepEqual(r.pending.references,expected,'unexpected window references after transfer');
      }
    }
    assert.equal(final[0].pending.resident,4,'unexpected resident windows after the last separation');
  }
  let reconnect;
  if(group==='weak'){
    assert.ok(run.recovered>=5000&&run.recovered<15000);
    const before=trace.find(t=>t.elapsed>=run.dropped).rows[dropped];
    const resume=trace.find(t=>t.elapsed>=run.dropped+5&&t.rows[dropped].socket===1&&
      !t.rows[dropped].stalled&&t.rows[dropped].base>before.base);
    assert.ok(resume,'resumed reader must receive a new base');
    const restored=resume.rows[dropped];
    // The disconnected seat can miss part of the stream between its
    // last known publication and its first sample on the new baseline.
    // It cannot invent contacts, reorder them or lose one outside that gap.
    const received=trace.map(t=>t.rows[dropped]).concat(final[dropped]).flatMap(r=>r.contacts);
    let cursor=0;
    for(const pair of hostContacts){
      if(JSON.stringify(pair)===JSON.stringify(received[cursor]))cursor++;
      else assert.ok(pair[0]>before.trafficTick&&pair[0]<=restored.trafficTick,
        'missing contact outside reconnect at tick '+pair[0]);
    }
    assert.equal(cursor,received.length,'unexpected contact on a reconnected seat');
    // Count only crossings the reader could have received, including for a
    // two-seat run where the returning driver is also the delayed driver.
    const aligned=trace.filter(t=>t.elapsed>resume.elapsed).map(t=>t.rows[dropped]);
    assert.ok(aligned.length,'no aligned crossing samples after recovery');
    const missed=final[0].crossings-final[dropped].crossings;
    assert.ok(missed>=0);
    for(const t of trace){
      if(t.elapsed>run.dropped)break;
      const r=t.rows[dropped];
      assert.equal(r.crossings,upperBound(crossings,r.trafficTick),'wrong crossing count before outage');
    }
    for(const r of [restored,...aligned])assert.equal(upperBound(crossings,r.trafficTick)-r.crossings,missed,
      'crossing difference changed after recovery at tick '+r.trafficTick);
    reconnect={confirmedMs:round(run.recovered),oldBase:before.base,newBase:resume.rows[dropped].base,
      firstSampleTick:restored.tick,missedContacts:hostContacts.length-received.length,
      missedCrossings:missed,alignedSamples:aligned.length};
    if(measured)reconnect.interval={seconds:Math.round(1000*(resume.elapsed-trace[trace.indexOf(resume)-1].elapsed))/1000,
      hostUpBytes:resume.rows[0].up,guestDownBytes:restored.down};
  }
  assert.equal(run.fifth,'full');
  // The host may advance again between the last measured interval and
  // the full baseline sent for comparison. Exclude that drain time in old logs too.
  const rate=host.at(-1).tick/elapsed;
  return {group,seats,traffic:run.input.climate?.traffic,elapsed,seed:run.input.seed,build:run.input.build,renderer:run.renderer,drawEvery:run.drawEvery,
    ids:run.ids,browser:run.browser,stage:run.input.stage,weather:run.input.climate?.weather,time:run.input.climate?.time,
    stepDeficit:round(elapsed*60-host.at(-1).tick),
    rate:round(rate),budget:pressureBudget(rate,perf,run.drawEvery),waitCycle,unobserved:final[0].unobserved,
    // Older runs captured only the all-time peak, which can hide a
    // shorter wait still in progress at the final one-second sample.
    activeWaits:final[0].activeWaits??null,
    longestStop:final[0].stop,detail:final[0].detailStats,entries:final[0].entries,each,
    commonPauses100:commonPauses(trace,each),
    ...(group==='reset'?{resets:checkResets(run)}:{}),
    ...(transfers.length?{transferSeconds:transfers.map(t=>round(t.end-t.start))}:{}),
    ...(reconnect?{recoveryMs:reconnect.confirmedMs,reconnect}:{})};
}

// Check the complete local comparison separately from individual replays.
// A successful two-seat case must not fill a missing four-seat slot.
export function checkPressureSuite(rows){
  const expected=new Set(['cluster4-auto','spread4-busy','reunion4-auto',
    'weak4-auto','weak4-light','weak2-light','weak2-auto','reset4-auto']);
  const weak=rows.find(r=>r.group==='weak');
  for(const r of rows){
    const name=r.group+r.seats+'-'+r.traffic;
    assert.ok(expected.delete(name),'unexpected or repeated case '+name);
    for(const key of ['build','browser','renderer']){
      assert.ok(r[key]&&r[key]===rows[0][key],name+' uses a different '+key);
    }
    assert.equal(r.stage,'nz-wellington');
    assert.equal(r.drawEvery,1);
    const spread=r.group==='spread';
    assert.equal(r.time,spread?'night':'morning');
    assert.equal(r.weather,spread?'rain':'dry');
    const points=spread?'ADGH':['reunion','reset'].includes(r.group)?'ADGE':'A'.repeat(r.seats);
    assert.deepEqual(r.ids,[...points],name+' driver locations');
    if(r.group==='weak')assert.ok(Number.isInteger(r.seed)&&r.seed===weak.seed,'weak-link seeds differ');
  }
  assert.equal(expected.size,0,'missing cases '+[...expected].join(', '));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const suite=process.argv[2]==='--suite',rows=[];
  for(const dir of process.argv.slice(suite?3:2)){
    const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
    const browser=read('browser');
    const run=read('pressure');
    if(suite)assert.equal(browser.version,run.browser);
    assert.equal(browser.diagnostics.length,run.seats??4);
    for(const p of browser.diagnostics){
      assert.deepEqual(p.errors,[]);
      assert.ok(p.sockets.length&&p.sockets.every(url=>new URL(url).hostname==='127.0.0.1'));
    }
    const data=summary(run);
    rows.push(data);
    writeFileSync(join(dir,'summary.json'),JSON.stringify(data,null,2));
    if(suite)continue;
    console.log(data.group,data.rate,'Hz',data.budget);
    console.table(data.each.map(({role,stepMs,drawMs,drawPauses,upKB,downKB,ackMs,contacts,crossings})=>
      ({role,stepMs,drawMs,drawPauses,upKB,downKB,ackMs,contacts,crossings})));
  }
  if(suite){
    checkPressureSuite(rows);
    console.log(rows[0].build,rows[0].browser,rows[0].renderer);
    console.table(rows.map(({group,seats,traffic,elapsed,stepDeficit,budget,each,waitCycle,unobserved,activeWaits})=>({
      group,seats,traffic,elapsed,hz:budget.rate.toFixed(4),stepDeficit,stepMs:each[0].stepMs,
      drawMs:Math.max(...each.map(p=>p.drawMs)),upKB:each[0].upKB,downKB:Math.max(...each.slice(1).map(p=>p.downKB)),
      exceeded:Object.keys(budget).filter(k=>budget[k]===false).join(', '),
      wait:waitCycle.seconds,lost:unobserved?.seconds??null,active:activeWaits?.length??null})));
  }
}
