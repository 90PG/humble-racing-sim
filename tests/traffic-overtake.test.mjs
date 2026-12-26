import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lanePath,nearby,player,roadFixture} from './fixtures/traffic-world.mjs';
import {createTraffic} from '../src/js/world/road-network/traffic.mjs';
import {queueSeconds} from '../src/js/world/road-network/traffic-overtake.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficRoute,trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

function driver(track,at=50,id=1,lane=0){
  const path=trafficRoute(track,0,1,lanePath,()=>lane?.99:0);
  const c={id,path,at,speed:0,still:0,pace:.95,halfLength:2.25,halfWidth:.93};
  trafficPose(c);
  return c;
}
const parked=(x,z,extra={})=>({id:-2,seat:1,x,y:0,z,speed:0,fx:0,fz:1,halfLength:2.25,halfWidth:.93,...extra});
function queue(lane=0,oneway=true){
  const track=roadFixture({oneway}),c=driver(track,50,1,lane);
  const blocker=parked(c.x,c.z+8.1);
  return {track,c,blocker,cars:[c],players:[blocker],ticks:0};
}
function tick(q,n=1){
  for(let i=0;i<n;i++){
    advanceTraffic(q.cars,q.players,q.track,q.ticks++*.05,.05);
    for(const other of [...q.cars,...q.players]){
      if(other!==q.c&&Math.abs(other.y-q.c.y)<2)assert.ok(!footprintContact(q.c,other,.035));
    }
  }
}

test('a stopped queue waits five simulation seconds, signals out and returns to its original lane',()=>{
  for(const lane of [0,1]){
    const q=queue(lane),{c,blocker}=q,x=c.x;
    for(let i=0;i<99;i++)tick(q);
    assert.equal(c.at,50);
    assert.ok(!c.overtake);
    for(let i=0;i<10&&!c.overtake;i++)tick(q);
    assert.ok(c.overtake);
    const indicators=new Set();
    let alongside=false;
    for(let i=0;i<240&&c.overtake;i++){
      indicators.add(c.indicator);
      const before={x:c.x,z:c.z};
      tick(q);
      assert.ok(Math.hypot(c.x-before.x,c.z-before.z)<.19);
      assert.ok(Math.abs(c.x)+Math.abs(c.fx)*c.halfLength+Math.abs(c.fz)*c.halfWidth<=3.5);
      if(Math.abs(c.z-blocker.z)<.1)alongside=Math.abs(c.x-blocker.x)>3;
    }
    assert.ok(alongside);
    assert.ok(indicators.has(-1)&&indicators.has(1));
    assert.ok(!c.overtake&&c.at>blocker.z+10);
    assert.equal(c.x,x);
    assert.equal(c.edge.lane,lane);
    assert.equal(c.blockedFor,0);
  }
});

test('a stationary NPC can be passed from normal following distance in either update order',()=>{
  for(const reverse of [false,true]){
    const q=queue(),leader=driver(q.track,56.05,2);
    leader.cap=0;
    q.cars=reverse?[leader,q.c]:[q.c,leader];q.players=[];
    tick(q,205);
    assert.ok(q.c.overtake);
    tick(q,205);
    assert.ok(!q.c.overtake&&q.c.at>leader.at+12);
    assert.equal(leader.at,56.05);
  }
});

test('unsafe gaps are retried without restarting the five-second queue timer',()=>{
  for(const obstacle of [
    parked(-1.75,52),parked(-1.75,5,{speed:20}),parked(-1.75,135,{speed:12,fz:-1}),
    parked(1.75,70),parked(-1.75,66)
  ]){
    const q=queue();
    q.players.push({...obstacle,id:-3,seat:2});
    tick(q,251);
    assert.ok(!q.c.overtake&&q.c.blockedFor>queueSeconds);
    q.players.pop();
    tick(q,12);
    assert.ok(q.c.overtake);
  }
  const q=queue();
  q.players.push(parked(-1.75,52,{id:-3,seat:2,y:8}));
  tick(q,201);
  assert.ok(q.c.overtake,'overpass');
});

test('no passing against the traffic, through controls, a closure, a lane taper or a planned lane change',()=>{
  const checks=[
    q=>{q.c.path.signs.push({at:72,h:{stop:1}})},
    q=>{q.track.signalStops=new Map([[1,[{sx:0,sz:73,fx:0,fz:1,phase:0,controller:0,axes:2}]]])},
    q=>{q.track.reports={segments:new Map([[7,{closed:true}]])}},
    q=>{q.c.path.changes.push({start:71,end:90,turn:-1})},
    q=>{q.track.samples[6].w=4.5},
    q=>{q.c.edge.road.roundabout=true},
    q=>{for(const e of q.c.path.edges)e.lanes=[7,1]},
    q=>{q.c.busLine='scheduled'},
    q=>{q.blocker.turning=true}
  ];
  for(const check of checks){
    const q=queue();check(q);tick(q,250);
    assert.ok(!q.c.overtake&&q.c.at<53,String(check));
  }
  // 双向路对向车道借道已按现实驾驶放开：空闲则超（见两车道借道用例），被占则
  // 继续等待（见对向占用用例）；此处其余禁止情形不因放开而失效。
});

test('an obstacle entering the return lane stops a pass, then the same manoeuvre finishes',()=>{
  const q=queue();
  for(let i=0;i<300&&!q.c.overtake;i++)tick(q);
  const pass=q.c.overtake;
  assert.ok(pass);
  q.players.push(parked(1.75,71,{seat:2,id:-3}));
  tick(q,180);
  assert.equal(q.c.overtake,pass);
  // 障碍出现在并回车道：绕行保持但车被压到爬行速度（出现时机的残速不归零）
  assert.ok(q.c.speed<.5,'obstacle must hold the pass to a crawl');
  q.players.pop();
  tick(q,220);
  assert.ok(!q.c.overtake&&q.c.at>75);
});

test('a window rebind and replacement host preserve a pass, including its direction and progress',()=>{
  const road=prefix=>roadFixture({oneway:true,prefix});
  const host=prefix=>createTraffic({role:'host',resident:true,track:road(prefix),random:()=>.5,
    nearby,lanePath,ready:()=>true,massOf:()=>1250});
  const step=(flow,p,i)=>flow.tickPlayers(1/60,i/60,[p],'busy',{hour:8,serviceHour:8,serviceEpoch:1});
  const a=host(0),b=host(30);
  a.receiveResidents([{id:2,tripId:52,type:'fit08',x:0,z:302,way:1,layer:0,yaw:0,speed:0}],.1);
  step(a,player(1,0,0),0);
  const c=a.cars[0],x=c.x,p=player(1,x,c.z+c.halfLength+2.3+3.6);
  let i=1;
  for(;i<=850&&!(c.overtake&&c.x<0);i++)step(a,p,i);
  assert.ok(c.overtake&&c.x<0);
  const state=JSON.parse(JSON.stringify(a.saveHandover()));
  a.rebind(road(50));
  assert.equal(b.restoreHandover(state,i/60),1);
  const copy=b.cars[0];
  assert.ok(c.overtake);
  assert.deepEqual(copy.overtake,c.overtake);
  for(const last=i+760;i<=last;i++){
    const before=copy.x;
    step(a,p,i);step(b,p,i);
    assert.ok(Math.abs(copy.x-before)<.1&&Math.hypot(copy.x-c.x,copy.z-c.z)<.01);
  }
  assert.ok(!copy.overtake&&copy.x===x);
  assert.ok(copy.speed*3.6>50&&copy.speed*3.6<=55.001);
  for(const invalid of [{shift:7},{progress:-1},{lane:5},{end:200},{dir:-1},{out:0}]){
    const bad=host(30),row=state.cars[0];
    bad.restoreHandover({...state,cars:[{...row,overtake:{...row.overtake,...invalid}}]},850/60);
    assert.ok(!bad.cars[0]?.overtake);
  }
});

test('a two-way single carriageway borrows the clear opposing lane to pass',()=>{
  const q=queue(0,false),{c,blocker}=q;
  for(let i=0;i<700&&!c.overtake;i++)tick(q);
  assert.ok(c.overtake,'two-way pass must commit on a clear opposing lane');
  const indicators=new Set();
  let alongside=false;
  for(let i=0;i<240&&c.overtake;i++){
    indicators.add(c.indicator);
    const before={x:c.x,z:c.z};
    tick(q);
    assert.ok(Math.hypot(c.x-before.x,c.z-before.z)<.19);
    if(Math.abs(c.z-blocker.z)<.1)alongside=Math.abs(c.x-blocker.x)>3;
  }
  assert.ok(alongside);
  assert.ok(indicators.has(-1)&&indicators.has(1));
  assert.ok(!c.overtake&&c.at>blocker.z+10);
  assert.equal(c.edge.lane,0);
  assert.equal(c.blockedFor,0);
});

test('an occupied opposing lane holds the two-way pass',()=>{
  const q=queue(0,false),{c,blocker}=q;
  q.players.push(parked(blocker.x+3.5,blocker.z));
  q.players.push(parked(blocker.x-3.5,blocker.z));
  for(let i=0;i<700;i++){
    tick(q);
    assert.ok(!c.overtake,'occupied opposing lane must not release the pass');
  }
  assert.ok(c.at<53,'the follower stays behind the obstruction');
});

test('a takeover before the first pass checkpoint resumes the saved wait and rechecks the gap',()=>{
  const host=prefix=>createTraffic({role:'host',resident:true,track:roadFixture({oneway:true,prefix}),
    random:()=>.5,nearby,lanePath,ready:()=>true,massOf:()=>1250});
  const tick=(flow,i,players)=>flow.tickPlayers(1/60,i/60,players,'busy',{hour:8,serviceHour:8,serviceEpoch:1});
  const original=host(0);
  original.receiveResidents([{id:2,tripId:52,type:'fit08',x:0,z:302,way:1,layer:0,yaw:0,speed:0}],.1);
  tick(original,0,[player(1,0,0)]);
  const c=original.cars[0],lane=c.x;
  const parked=player(1,lane,c.z+c.halfLength+2.3+3.6);
  // Capture actual pre-pass states at different phases of the 1 Hz save cadence.
  const thresholds=[.9,.5,.05].map(lead=>queueSeconds-lead),snapshots=[];
  let frame=0;
  for(;frame<850&&!c.overtake;){
    tick(original,++frame,[parked]);
    if(snapshots.length<thresholds.length&&c.blockedFor>=thresholds[snapshots.length])
      snapshots.push(JSON.parse(JSON.stringify(original.saveHandover())));
  }
  assert.ok(c.overtake);
  assert.equal(snapshots.length,thresholds.length);
  for(const saved of snapshots)for(const occupied of [false,true]){
    const replacement=host(30),row=saved.cars[0];
    assert.equal(row.overtake,undefined);
    assert.equal(replacement.restoreHandover(saved,frame/60),1);
    const restored=replacement.cars[0];
    assert.equal(restored.tripId,c.tripId);
    assert.equal(restored.blockedFor,row.blockedFor);
    assert.ok(!restored.overtake);
    const other=player(2,-lane,parked.position.z);
    const remaining=Math.ceil((queueSeconds-row.blockedFor)*60-1e-6);
    let started=0;
    for(let step=1;step<=900;step++){
      const obstructed=occupied&&step<=90;
      const before={x:restored.x,z:restored.z};
      tick(replacement,frame+step,obstructed?[parked,other]:[parked]);
      assert.ok(Math.hypot(restored.x-before.x,restored.z-before.z)<.4);
      assert.ok(!footprintContact(restored,{...parked.position,fx:0,fz:1,halfLength:2.3,halfWidth:.95},.035));
      if(obstructed||step<remaining)assert.ok(!restored.overtake);
      if(!started&&restored.overtake)started=step;
      if(started&&!restored.overtake)break;
    }
    assert.ok(started>0&&started<=(occupied?122:remaining+2),'no extra queue interval');
    assert.equal(replacement.population.length,1);
    assert.equal(replacement.cars[0],restored);
    assert.ok(!restored.overtake&&restored.z>parked.position.z+5);
    assert.equal(restored.x,lane);
  }
});
