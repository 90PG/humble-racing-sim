import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summary} from './fixtures/pressure-report.mjs';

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

test('pressure report rejects an unknown trip at an aligned traffic tick',()=>{
  assert.throws(()=>summary(run(['trip-a','unknown'])),/unknown trip unknown at tick 99/);
});

test('pressure report rejects a guest tick older than captured host identity history',()=>{
  const fixture=run();
  fixture.trace[0].rows[1].trafficTick=98;
  assert.throws(()=>summary(fixture),/missing host identity history at tick 98/);
});
