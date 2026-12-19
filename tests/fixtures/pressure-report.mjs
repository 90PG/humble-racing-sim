// Usage: node tests/fixtures/pressure-report.mjs <one or more pressure output directories>
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const round=v=>Math.round(v*100)/100;
// Count overlapping long draw intervals when all four pages
// shared at least 100 ms without a new draw. Older logs have no times.
function commonPauses(trace,each){
  if(!trace[0].rows.every(row=>Array.isArray(row.slowDraws)))return null;
  const intervals=each.map((seat,i)=>{
    const gaps=trace.flatMap(t=>t.rows[i].slowDraws);
    assert.equal(gaps.length,seat.drawPauses);
    return gaps;
  });
  let count=0;
  const index=[0,0,0,0];
  while(intervals.every((list,i)=>index[i]<list.length)){
    const active=intervals.map((list,i)=>list[index[i]]);
    const end=Math.min(...active.map(r=>r[1]));
    if(end-Math.max(...active.map(r=>r[0]))>=100)count++;
    for(const [i,gap] of active.entries())if(gap[1]===end)index[i]++;
  }
  return count;
}

export function summary(run){
  const {group,trace,final,elapsed,perf,transfers,budget}=run;
  assert.ok(final&&budget,'The run is still in progress');
  assert.ok(elapsed>=1200&&final.length===4,'A smoke test is not a full pressure run');
  const each=final.map((last,i)=>{
    const rows=trace.map(t=>t.rows[i]),stats=perf[i];
    const heap=rows.map(r=>r.heap/1e6).filter(Number.isFinite);
    const contacts=rows.concat(last).flatMap(r=>r.contacts);
    const peak=k=>Math.max(...rows.map(s=>s[k]));
    assert.equal(new Set(contacts.map(JSON.stringify)).size,contacts.length,'repeated contact at one tick');
    for(const row of [...rows,last]){
      assert.equal(row.people,4);
      assert.equal(row.air,0,'ground error at tick '+row.tick);
      assert.ok(row.detail<=64);
      assert.equal(new Set(row.ids).size,row.ids.length);
    }
    const host=trace.map(t=>t.rows[0]);
    // A driver's 20 Hz clock can be newer than its 12 Hz traffic sample.
    // Compare live identities only at the traffic publication tick. The
    // final baseline has been received by every seat, even in older logs.
    let matched=0;
    if(i){
      const subset=(r,owner)=>{
        const trips=new Set(owner.ids);
        for(const id of r.ids)assert.ok(trips.has(id),'unknown trip '+id+' at tick '+owner.tick);
      };
      const history=trace.flatMap(t=>t.rows[0].identityHistory||[])
        .concat(final[0].identityHistory||[]).sort((a,b)=>a[0]-b[0]);
      assert.ok(history.length,'missing host identity history');
      const ownerAt=tick=>{
        let lo=0,hi=history.length;
        while(lo<hi){const mid=(lo+hi)>>1;if(history[mid][0]<=tick)lo=mid+1;else hi=mid}
        assert.ok(lo>0,'missing host identity history at tick '+tick);
        const [ownerTick,ids]=history[lo-1];
        return {tick:ownerTick,ids};
      };
      for(const r of rows){
        if(r.trafficTick==null)continue;
        subset(r,ownerAt(r.trafficTick));
        matched++;
      }
      if(last.trafficTick!=null){
        assert.equal(last.trafficTick,final[0].tick);
        subset(last,ownerAt(last.trafficTick));
        matched++;
      }
      assert.equal(matched,rows.length+1,'every guest sample must match the authoritative identity set');
    }
    const lag=rows.map((r,j)=>host[j].tick-r.tick);
    const delays=rows.filter(r=>!r.stalled&&r.socket===1);
    const samples=Math.ceil(heap.length/4);
    return {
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
      drawPauses:stats.draw.pauses100,ackMs:stats.ack?round(stats.ack.p95):null,
      upKB:round(stats.up.average/1000),downKB:round(stats.down.average/1000),
      peakUpKB:round(stats.up.max/1000),peakDownKB:round(stats.down.max/1000),
      upOverSeconds:round(stats.up.overSeconds),downOverSeconds:round(stats.down.overSeconds)
    };
  });
  assert.ok(each.every(s=>s.finalTick===each[0].finalTick));
  assert.ok(Number.isFinite(final[0].stop?.seconds),'missing physical stop measurements');
  assert.ok(final[0].waitCycle.seconds<60,JSON.stringify(final[0].waitCycle));
  if(group==='cluster'){
    for(const row of final.slice(1))assert.deepEqual(row.ids,final[0].ids);
  }
  if(group==='reunion'){
    assert.equal(transfers.length,20);
    assert.ok(transfers.every((t,i)=>t.end>=t.start&&t.resident===(i%2===0?1:4)));
  }
  let reconnect;
  if(group==='weak'){
    assert.ok(run.recovered>=5000&&run.recovered<15000);
    const before=trace.find(t=>t.elapsed>=run.dropped);
    const resume=trace.find(t=>t.elapsed>=run.dropped+5&&t.rows[2].socket===1&&
      !t.rows[2].stalled&&t.rows[2].base>before.rows[2].base);
    assert.ok(resume,'resumed reader must receive a new base');
    // Ignore events before the replacement base. They must not be
    // played as present-time effects. Compare subsequent crossings only
    // when the host and returning reader were sampled at the same tick.
    const aligned=trace.filter(t=>t.elapsed>resume.elapsed&&t.rows[0].tick===t.rows[2].tick);
    assert.ok(aligned.length,'no aligned crossing samples after recovery');
    const missed=final[0].crossings-final[2].crossings;
    assert.ok(missed>=0);
    for(const t of aligned)assert.equal(t.rows[0].crossings-t.rows[2].crossings,missed,
      'crossing difference changed after recovery at tick '+t.rows[0].tick);
    for(const i of [1,3])assert.equal(final[i].crossings,final[0].crossings);
    reconnect={confirmedMs:round(run.recovered),oldBase:before.rows[2].base,newBase:resume.rows[2].base,
      firstSampleTick:resume.rows[2].tick,missedCrossings:missed,alignedSamples:aligned.length};
  }
  assert.equal(run.fifth,'full');
  return {group,elapsed,seed:run.input.seed,build:run.input.build,renderer:run.renderer,drawEvery:run.drawEvery,
    rate:round(budget.rate),budget,waitCycle:final[0].waitCycle,longestStop:final[0].stop,detail:final[0].detailStats,each,
    commonPauses100:commonPauses(trace,each),
    ...(transfers.length?{transferSeconds:transfers.map(t=>round(t.end-t.start))}:{}),
    ...(reconnect?{recoveryMs:reconnect.confirmedMs,reconnect}:{})};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  for(const dir of process.argv.slice(2)){
    const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
    const browser=read('browser');
    assert.equal(browser.diagnostics.length,4);
    for(const p of browser.diagnostics){
      assert.deepEqual(p.errors,[]);
      assert.ok(p.sockets.length&&p.sockets.every(url=>new URL(url).hostname==='127.0.0.1'));
    }
    const data=summary(read('pressure'));
    writeFileSync(join(dir,'summary.json'),JSON.stringify(data,null,2));
    console.log(data.group,data.rate,'Hz',data.budget);
    console.table(data.each.map(({role,stepMs,drawMs,drawPauses,upKB,downKB,ackMs,contacts,crossings})=>
      ({role,stepMs,drawMs,drawPauses,upKB,downKB,ackMs,contacts,crossings})));
  }
}
