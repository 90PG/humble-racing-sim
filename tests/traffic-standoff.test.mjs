import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,roadFixture} from './fixtures/traffic-world.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficRoute,trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

// 段中会车僵局：单车道双向路（车道数 1）上两辆对向车在中途错身互卡——远离任何
// 节点，车身间隙够不到贴身解算器的触发距离，此前双方互为 gap-0 前车直到永远
// （63.60 秒一类长停车与整片路网连环堵死的根因之一）。修复后：双停超过逃跑阈值
// （60 秒，远超一切路口解算器的窗口）时其中一辆倒车让出，另一辆通过其走廊。
// 对向全程路线无法一次互相通过（通过后仍对面），解算按周期交替倒车推进——
// 真实路网里某车的路由会先到头换道离开；验收口径：全程零接触、不出现无解算
// 在身的深静止互卡、倒车与走廊通过确实发生。
function nearestAt(path,z){
  let best=0,bestD=Infinity;
  for(const p of path.points){const d=Math.abs(p.z-z);if(d<bestD){bestD=d;best=p.at}}
  return best;
}
function pair(){
  // 路由目标长度默认 550 m：路长必须压过它（600 m），否则 planTrip 给 deadEnd
  // 路由，'end' 停车约束会全程压制 follow 投影（真实路网的路由永不是 deadEnd）。
  const track=roadFixture({way:7,n:8,step:1,more:[[1,0,600,600,{lanes:1,w:5,oneway:false}]]});
  const start=track.roads[1]._start,end=track.roads[1]._end;
  const a={id:1,path:trafficRoute(track,start,1,lanePath,()=>.5),at:0,speed:0,still:0,pace:.95,
    halfLength:2.25,halfWidth:.93};
  const b={id:2,path:trafficRoute(track,end,-1,lanePath,()=>.5),at:0,speed:0,still:0,pace:.95,
    halfLength:2.25,halfWidth:.93};
  a.at=nearestAt(a.path,900);trafficPose(a);
  // b 落在 a 前方 5.9 m（鼻尖间距 1.4 m）：车身间隙小于跟车投影容差、大于贴身
  // 解算的触发距离——与野外错身僵局同一几何。两条 360 m 路由的重叠区在
  // z 839–960，会车点取其中段。
  b.at=nearestAt(b.path,a.z+5.9);trafficPose(b);
  return {track,a,b};
}
function run(order,rearOf){
  const {track,a,b}=pair(),cars=order==='ab'?[a,b]:[b,a];
  const low={1:a.at,2:b.at},high={1:a.at,2:b.at},contacts=[];let stuck=0;
  if(rearOf==='b'){
    const f={id:3,path:b.path,at:b.at-6,speed:0,still:0,pace:.95,halfLength:2.25,halfWidth:.93};
    trafficPose(f);cars.push(f);
  }
  let ticks=0;
  const tick=n=>{
    for(let i=0;i<n;i++){
      advanceTraffic(cars,[],track,ticks++*.05,.05);
      low[1]=Math.min(low[1],a.at);low[2]=Math.min(low[2],b.at);
      high[1]=Math.max(high[1],a.at);high[2]=Math.max(high[2],b.at);
      // 无解算在身、静止超过逃跑阈值的互卡才算是死结；nodeSpace 在身说明
      // 正处在倒车让出中。
      if(a.leaderId===2&&b.leaderId===1&&a.speed===0&&b.speed===0&&a.still>70&&b.still>70&&
        !a.nodeSpace&&!b.nodeSpace)stuck++;
      if(Math.abs(a.y-b.y)<2&&footprintContact(a,b,.035))contacts.push(ticks);
      for(const f of cars)if(f!==a&&f!==b&&Math.abs(f.y-b.y)<2&&footprintContact(f,b,.035))contacts.push(ticks);
    }
  };
  return {track,a,b,cars,low,high,contacts,stuck,tick};
}

test('opposing cars meeting mid-segment back out and march apart instead of deadlocking',()=>{
  for(const order of ['ab','ba']){
    const q=run(order),{a,b}=q;
    q.tick(101);
    const a0=a.at,b0=b.at;
    // 逃跑阈值之前：僵局成形——互为 gap-0 前车、双双静止。
    assert.equal(a.leaderId,2,order+': a does not follow b');
    assert.equal(b.leaderId,1,order+': b does not follow a');
    assert.equal(a.speed,0,order+': a is moving at the standoff');
    assert.equal(b.speed,0,order+': b is moving at the standoff');
    // 之后 295 秒：阈值一到倒车让出，交替推进。验收口径：有人完成了整段倒车
    // 与走廊通过，不存在无解算在身的深静止互卡，全程零接触。
    q.tick(5900);
    assert.ok(Math.min(q.low[1]-a0,q.low[2]-b0)<-2,order+': nobody ever reversed');
    const excursion=Math.max(q.high[1]-q.low[1],q.high[2]-q.low[2]);
    assert.ok(excursion>=10,order+': nobody completed the pass corridor ('+excursion.toFixed(1)+'m)');
    assert.ok(q.stuck<200,order+': deep motionless standoff survived '+q.stuck+' ticks');
    assert.deepEqual(q.contacts,[],order+': contact during the resolution');
  }
});

test('with a queue right behind one of them, the other side backs out instead',()=>{
  // b 身后 6 m 跟着一辆同向车：b 的倒车被 canBackTo 拒绝后，解算换 a 倒车让 b 先行。
  const q=run('ab','b'),{a,b}=q;
  q.tick(101);
  const a0=a.at,b0=b.at;
  assert.equal(a.leaderId,2,'a does not follow b');
  q.tick(5900);
  assert.ok(Math.min(q.low[1]-a0,q.low[2]-b0)<-2,'nobody reversed');
  const excursion=Math.max(q.high[1]-q.low[1],q.high[2]-q.low[2]);
  assert.ok(excursion>=10,'nobody completed the pass corridor ('+excursion.toFixed(1)+'m)');
  assert.ok(q.stuck<200,'deep motionless standoff survived '+q.stuck+' ticks');
  assert.deepEqual(q.contacts,[],'contact during the crowded resolution');
});
