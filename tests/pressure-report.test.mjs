import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summary,checkPressureSuite} from './fixtures/pressure-report.mjs';

function row(role,ids,tick=100,identityHistory){
  return {role,ids,tick,trafficTick:tick,people:4,air:0,detail:1,count:1,queue:0,heap:1e6,
    pending:{resident:4},contacts:[],crossings:0,waiting:0,peakSpeed:1,controls:0,
    waitCycle:{seconds:0},stop:{seconds:0},socket:1,stalled:false,base:1,slowDraws:[],
    ...(identityHistory?{identityHistory}:{})};
}
function run(ids=['trip-a']){
  const history=[[99,['trip-a']]];
  const rows=[row('host',['trip-a'],100,history),...Array.from({length:3},()=>row('guest',ids))];
  const perf=Array.from({length:4},()=>({step:{count:1,p95:1,overMs:0,pauses100:0},
    draw:{count:1,p95:1,overMs:0,pauses100:0},ack:{p95:1},up:{average:1,max:1,overSeconds:0},
    down:{average:1,max:1,overSeconds:0}}));
  return {group:'cluster',trace:[{elapsed:1200,rows}],final:rows,elapsed:1200,perf,
    transfers:[],budget:{rate:60},input:{seed:1,build:'test'},renderer:'test',drawEvery:1,fifth:'full'};
}

test('pressure report aligns each guest identity set to the host traffic tick',()=>{
  const result=summary(run());
  assert.deepEqual(result.each.slice(1).map(row=>row.matchedTrafficSamples),[2,2,2]);
});

test('an unfinished wait is distinct from both a cleared queue and an older recording',()=>{
  const fixture=run();
  assert.equal(summary(fixture).activeWaits,null);
  fixture.final=structuredClone(fixture.final);
  fixture.final[0].activeWaits=[];
  assert.deepEqual(summary(fixture).activeWaits,[]);
  const wait={ids:[24226,25950],tick:60,seconds:1};
  fixture.final[0].activeWaits=[wait];
  assert.deepEqual(summary(fixture).activeWaits,[wait]);
});

test('pressure report rejects an unknown trip at an aligned traffic tick',()=>{
  assert.throws(()=>summary(run(['trip-a','unknown'])),/unknown trip unknown at tick 99/);
});

test('a clean final pose cannot conceal an earlier overlap during entry',()=>{
  const fixture=run();
  fixture.final=structuredClone(fixture.final);
  fixture.trace[0].rows[0].entries={checked:21,overlaps:1,first:{tick:91,ids:[3875,404]}};
  fixture.final[0].entries={checked:22,overlaps:0};
  assert.throws(()=>summary(fixture),/overlap.*3875/);
});

test('pressure report rejects a guest tick older than captured host identity history',()=>{
  const fixture=run();
  fixture.trace[0].rows[1].trafficTick=98;
  assert.throws(()=>summary(fixture),/missing host identity history at tick 98/);
});

test('a clustered reader cannot omit a car mid-run and restore it for the final baseline',()=>{
  const fixture=run();
  fixture.final=structuredClone(fixture.final);
  fixture.trace[0].rows[2].ids=[];
  assert.throws(()=>summary(fixture),/missing trip/);
});

function spreadRun(){
  const fixture=run();
  fixture.group='spread';
  const [host,...guests]=fixture.final;
  host.ids=['trip-a','trip-b'];
  host.identityHistory=[[99,host.ids]];
  guests[1].ids=['trip-b'];
  host.seatHistory=guests.map((r,i)=>[99,i+2,r.ids]);
  return fixture;
}

test('repeated resets change only the requesting driver once and reach every peer',()=>{
  const fixture=spreadRun();
  fixture.group='reset';
  fixture.resets=[];
  const sample=(elapsed,count)=>({elapsed,rows:fixture.final.map(row=>({...row,
    cars:[1,2,3,4].map((id,i)=>[id,1+Math.floor((count+3-i)/4),0,0])}))});
  fixture.trace=[sample(0,0)];
  for(let i=0;i<80;i++){
    fixture.resets.push({seat:i%4+1,start:i*15+3,end:i*15+6});
    fixture.trace.push(sample(i*15+6,i+1));
  }
  fixture.final=sample(1200,80).rows;
  const before=structuredClone(fixture);
  assert.equal(summary(fixture).resets.count,80);
  for(const [observer,id,delta] of [[1,0,-1],[0,0,1],[3,2,1]]){
    const broken=structuredClone(before);
    broken.trace[1].rows[observer].cars[id][1]+=delta;
    assert.throws(()=>summary(broken),/reset/);
  }
  fixture.resets.pop();
  assert.throws(()=>summary(fixture),/reset/);
});

test('dispersed guests see exactly their own sets, including when a peer receives a valid but distant ID',()=>{
  const fixture=spreadRun();
  assert.equal(summary(fixture).each[1].matchedTrafficSamples,2);
  fixture.final[1].ids=['trip-a','trip-b'];
  assert.throws(()=>summary(fixture),/unexpected trip/);
});

test('missing per-seat evidence or an empty reader cannot pass the dispersed run',()=>{
  const fixture=spreadRun();
  fixture.final[1].ids=[];
  assert.throws(()=>summary(fixture),/missing trip/);
  fixture.final[0].seatHistory=[];
  assert.throws(()=>summary(fixture),/missing seat identity history/);
});

test('a measured traffic tick cannot be later than the final host clock',()=>{
  const fixture=run();
  fixture.final=structuredClone(fixture.final);
  fixture.trace[0].rows[1].trafficTick=101;
  assert.throws(()=>summary(fixture),/invalid traffic tick/);
});

test('a quiet seat can retain its tick-zero baseline only if both histories include that opening frame',()=>{
  const fixture=spreadRun();
  fixture.final=structuredClone(fixture.final);
  const [host,,,quiet]=fixture.trace[0].rows;
  quiet.trafficTick=0;
  quiet.ids=[];
  assert.throws(()=>summary(fixture),/missing host identity history at tick 0/);
  host.identityHistory.unshift([0,[]]);
  assert.throws(()=>summary(fixture),/missing seat identity history at tick 0/);
  host.seatHistory.unshift([0,4,[]]);
  assert.equal(summary(fixture).each[3].matchedTrafficSamples,2);
  host.identityHistory[0]=[0,['opening-bus']];
  host.seatHistory[0]=[0,4,['opening-bus']];
  assert.throws(()=>summary(fixture),/missing trip opening-bus/);
});

test('a dropped crossing cannot be masked by duplicating a later one for the same final count',()=>{
  const fixture=spreadRun();
  fixture.final=structuredClone(fixture.final);
  fixture.trace[0].rows[0].crossingTicks=[99];
  for(const row of fixture.trace[0].rows)row.crossings=1;
  for(const row of fixture.final)row.crossings=1;
  assert.equal(summary(fixture).each[1].crossings,1);
  fixture.trace[0].rows[1].crossings=0;
  assert.throws(()=>summary(fixture),/crossing.*tick 100/);
});

test('the other drivers must receive the same contact pairs in the same order',()=>{
  const fixture=spreadRun();
  fixture.final=structuredClone(fixture.final);
  for(const row of fixture.trace[0].rows)row.contacts=[[70,'drivers',1,2],[80,'drivers',1,3]];
  assert.equal(summary(fixture).each[1].contacts,2);
  fixture.trace[0].rows[2].contacts.reverse();
  assert.throws(()=>summary(fixture),/contact.*seat 3/);
});

function weakPair(){
  const fixture=run();
  fixture.group='weak';
  fixture.seats=2;
  fixture.dropped=60;
  fixture.recovered=9000;
  fixture.perf.length=2;
  fixture.final.length=2;
  const sample=(elapsed,tick,guestTick,base,counts,crossingTicks)=>{
    const rows=structuredClone(fixture.final);
    const [host,guest]=rows;
    Object.assign(host,{tick,trafficTick:tick,people:2,crossings:counts[0],crossingTicks,
      identityHistory:elapsed===60?[[0,host.ids]]:[],seatHistory:elapsed===60?[[0,2,guest.ids]]:[]});
    Object.assign(guest,{tick:guestTick,trafficTick:guestTick,people:2,base,crossings:counts[1]});
    return {elapsed,rows};
  };
  fixture.trace=[sample(60,3600,3590,1,[1,1],[3330]),sample(69,4140,4130,2,[3,1],[3650,4139]),
    sample(72,4320,4310,2,[4,2],[4319]),sample(1200,72000,71990,2,[5,3],[71998])];
  fixture.final=sample(1200,72000,72000,3,[5,4],[]).rows;
  return fixture;
}

test('two-seat weak link compares crossings at publication ticks even when the returning reader also has 250 ms RTT',()=>{
  const fixture=weakPair();
  const result=summary(fixture);
  assert.equal(result.seats,2);
  assert.equal(result.reconnect.missedCrossings,1);
  assert.equal(result.reconnect.alignedSamples,2);
  fixture.trace[2].rows[1].crossings++;
  assert.throws(()=>summary(fixture),/crossing difference changed/);
});

test('two-seat evidence cannot be counted as a four-seat run',()=>{
  const fixture=weakPair();
  delete fixture.seats;
  assert.throws(()=>summary(fixture),/full pressure run/);
});

function measuredPair(){
  const r=weakPair();
  for(const [i,t] of r.trace.entries())for(const [j,row] of t.rows.entries()){
    row.up=(j?1:2)*(i+1)*1200;
    row.down=(j?2:1)*(i+1)*1200;
  }
  r.perf[0].step.count=72000;
  return r;
}

test('WebSocket payload rates and the first restored sample are derived from measured byte counts',()=>{
  const r=measuredPair();
  r.perf[0].up.average=1e6;
  r.perf[1].down.average=1e6;
  const s=summary(r);
  assert.equal(s.budget.up,true);
  assert.equal(s.budget.down,true);
  assert.equal(s.each[0].upKB,.02);
  assert.equal(s.each[1].downKB,.02);
  assert.equal(s.each[0].peakUpKB,2.4);
  assert.equal(s.each[1].peakDownKB,2.4);
  assert.deepEqual(s.reconnect.interval,{seconds:9,hostUpBytes:4800,guestDownBytes:4800});
  r.trace[1].rows[0].up=120000000;
  r.trace[2].rows[1].down=36000000;
  const over=summary(r);
  assert.equal(over.budget.up,false);
  assert.equal(over.budget.down,false);
  assert.equal(over.each[0].upOverSeconds,9);
  assert.equal(over.each[1].downOverSeconds,3);
});

test('standby bytes are reported separately and still count toward downstream traffic',()=>{
  const r=measuredPair();
  for(const [i,{rows}] of r.trace.entries())
    rows[1].standby={frames:i+1,bytes:1200*(i+1),largest:1200,acknowledged:i+1,shared:i};
  const result=summary(r).each[1];
  assert.equal(result.standby.bytesPerSecond,r.trace.length);
  assert.equal(result.standby.shared,r.trace.length-1);
  assert.equal(result.downKB,.02);
  r.trace[1].rows[1].standby.bytes=1;
  assert.throws(()=>summary(r),/standby bytes/);
  r.trace[1].rows[1].standby.bytes=120000;
  assert.throws(()=>summary(r),/standby bytes/);
});

test('a pressure sample cannot lose bytes, repeat time or substitute the terminal baseline for measured steps',()=>{
  for(const damage of [
    r=>{r.duration=1200;for(const t of r.trace)for(const row of t.rows){delete row.up;delete row.down}},
    r=>delete r.trace[2].rows[0].down,
    r=>r.trace[1].rows[1].up=-1,
    r=>r.trace[2].elapsed=r.trace[1].elapsed,
    r=>r.trace.at(-1).elapsed--,
    r=>r.perf[0].step.count++
  ]){
    const r=measuredPair();
    damage(r);
    assert.throws(()=>summary(r),/bytes|interval|duration|steps/);
  }
});

function suite(){
  return [['cluster',4,'auto','AAAA'],['spread',4,'busy','ADGH'],['reunion',4,'auto','ADGE'],
    ['weak',4,'auto','AAAA'],['weak',4,'light','AAAA'],['weak',2,'light','AA'],['weak',2,'auto','AA'],['reset',4,'auto','ADGE']]
    .map(([group,seats,traffic,ids])=>({group,seats,traffic,ids:[...ids],seed:42,
      build:'abcdef.00112233',browser:'test browser',stage:'nz-wellington',renderer:'test GPU',
      drawEvery:1,time:group==='spread'?'night':'morning',weather:group==='spread'?'rain':'dry'}));
}

test('the eight pressure cases have to use one version and comparable weak-link controls',()=>{
  assert.doesNotThrow(()=>checkPressureSuite(suite().reverse()));
  for(const damage of [
    rows=>rows.pop(),rows=>rows[3]=rows[6],rows=>rows[4].seed++,
    rows=>rows[1].build='old',rows=>rows[3].renderer='other GPU',
    rows=>rows[5].drawEvery=2,rows=>rows[4].browser='other browser',
    rows=>rows[1].weather='dry',rows=>rows[1].time='morning',
    rows=>rows[1].ids[3]='E',rows=>rows[2].stage='nz-auckland',
    rows=>rows[6].traffic='busy',rows=>rows[7].build='old',rows=>rows[7].ids[3]='H'
  ]){
    const rows=suite();
    damage(rows);
    assert.throws(()=>checkPressureSuite(rows),assert.AssertionError);
  }
});

test('a reconnect can only skip host contacts while the reader was disconnected',()=>{
  const fixture=weakPair();
  const [before,resumed,online]=fixture.trace;
  before.rows[0].contacts=before.rows[1].contacts=[[3300,'drivers',1,2]];
  resumed.rows[0].contacts=[[3680,'player',2,11],[4120,'player',2,18]];
  resumed.rows[1].contacts=[[4120,'player',2,18]];
  online.rows[0].contacts=online.rows[1].contacts=[[4250,'player',1,40]];
  assert.equal(summary(fixture).each[1].contacts,3);
  for(const [sample,contacts] of [[before,[]],[resumed,[[4110,'player',2,18]]],[online,[]]]){
    const saved=sample.rows[1].contacts;
    sample.rows[1].contacts=contacts;
    assert.throws(()=>summary(fixture),/contact/);
    sample.rows[1].contacts=saved;
  }
});

test('a reader must account for crossings before the outage and at its first restored sample',()=>{
  for(const i of [0,1]){
    const fixture=weakPair();
    fixture.trace[i].rows[1].crossings=0;
    assert.throws(()=>summary(fixture),/crossing/);
  }
});

test('simulation rate excludes the extra ticks before the final baseline is sent',()=>{
  const fixture=run();
  for(const r of fixture.trace[0].rows)r.tick=r.trafficTick=71940;
  fixture.final=structuredClone(fixture.final);
  for(const r of fixture.final)r.tick=r.trafficTick=71955;
  fixture.perf[0].step.count=71940;
  fixture.budget.rate=71955/1200;
  const result=summary(fixture);
  assert.equal(result.rate,59.95);
  assert.equal(result.budget.rate,59.95);
  assert.equal(result.stepDeficit,60);
  assert.equal(result.each[0].finalTick,71955);
});

test('budget checks use unrounded measurements even when a stored verdict is stale',()=>{
  const fixture=run();
  const result=ok=>({rate:100/1200,step:ok,drawing:ok,up:ok,down:ok});
  Object.assign(fixture.budget,result(true));
  const [host,a,b]=fixture.perf;
  host.step.p95=12.001;
  b.draw.p95=33.001;
  host.up.average=100001;
  a.down.average=30001;
  assert.deepEqual(summary(fixture).budget,result(false));
  host.step.p95=12;
  b.draw.p95=33;
  host.up.average=100000;
  a.down.average=30000;
  assert.deepEqual(summary(fixture).budget,result(true));
  fixture.drawEvery=2;
  assert.equal(summary(fixture).budget.drawing,false);
});

test('a late main-thread entry can overlap a draw gap from the preceding sample without implicating another page',()=>{
  const fixture=weakPair();
  const [first,resume]=fixture.trace;
  first.rows[0].slowDraws=[[100,400],[500,620]];
  first.rows[1].slowDraws=[[120,280]];
  fixture.perf[0].draw.pauses100=2;
  fixture.perf[1].draw.pauses100=1;
  for(const t of fixture.trace)for(const r of t.rows){
    r.longTasks=[];
    r.sampleSpan=[420,421];
  }
  resume.rows[0].longTasks=[[90,390],[390,441],[620,750]];
  resume.rows[0].sampleSpan=[510,513.5];
  const result=summary(fixture);
  assert.deepEqual(result.each[0].pauses,{withLongTask:1,withSample:1,maxTaskMs:300,maxSampleMs:3.5});
  assert.deepEqual(result.each[1].pauses,{withLongTask:0,withSample:0,maxTaskMs:0,maxSampleMs:1});
  assert.equal(summary(run()).each[0].pauses,null);
});

test('a cleared final queue cannot hide a full minute of reciprocal waiting',()=>{
  const fixture=run();
  fixture.final=structuredClone(fixture.final);
  fixture.trace[0].rows[0].waitCycle={ids:[2131,2638],seconds:60};
  assert.throws(()=>summary(fixture),/2131.*2638/);
});

test('a reunion cannot pass with stale window counts or more transfers than scheduled',()=>{
  const fixture=spreadRun();
  fixture.group='reunion';
  fixture.transfers=Array.from({length:20},(_,i)=>({start:50*i,end:50*i+10,resident:i%2?4:1}));
  fixture.final=structuredClone(fixture.final);
  fixture.trace=fixture.transfers.map(({end,resident})=>{
    const rows=structuredClone(fixture.final);
    for(const [i,r] of rows.entries()){
      r.pending={references:i?[1]:resident===1?[4]:[1,1,1,1],resident:i?1:resident,pending:false};
    }
    return {elapsed:end,rows};
  });
  assert.equal(summary(fixture).transferSeconds.length,20);
  fixture.trace[8].rows[0].pending.references=[5];
  assert.throws(()=>summary(fixture),/window references/);
  fixture.trace[8].rows[0].pending.references=[4];
  fixture.trace[11].rows[2].pending.resident=2;
  assert.throws(()=>summary(fixture),/resident/);
  fixture.trace[11].rows[2].pending.resident=1;
  fixture.final[0].pending.resident=5;
  assert.throws(()=>summary(fixture),/resident/);
  fixture.final[0].pending.resident=4;
  fixture.transfers.push({start:1070,end:1080,resident:1});
  assert.throws(()=>summary(fixture));
});

test('two-seat cluster controls stay separate from the four-seat suite and check every event',()=>{
  const fixture=run();
  fixture.seats=2;
  fixture.perf.length=2;
  fixture.final.length=2;
  for(const r of fixture.final)r.people=2;
  fixture.final=structuredClone(fixture.final);
  const short=summary(fixture);
  assert.equal(short.seats,2);
  const rows=suite();
  rows[0].seats=2;
  rows[0].ids=['A','A'];
  assert.throws(()=>checkPressureSuite(rows),/unexpected/);
  fixture.final[1].ids=[];
  assert.throws(()=>summary(fixture),/missing trip/);
  fixture.final[1].ids=['trip-a'];
  fixture.final[1].contacts=[[100,'drivers',1,2]];
  assert.throws(()=>summary(fixture),/different contact/);
  fixture.group='spread';
  assert.throws(()=>summary(fixture),/full pressure run/);
});
