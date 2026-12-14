import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {pilotPlan,avoidTraffic} from '../src/js/application/driver/roam-pilot.mjs';
import {rearObstructed} from '../src/js/application/driver/roam-motion.mjs';
import {trafficRoute,trafficEdge,trafficPose,planTrip} from '../src/js/world/road-network/traffic-route.mjs';
import {bodyOverlap} from '../src/js/simulation/collision-system/car-pair.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {playerRoadCost} from '../src/js/world/road-network/player-route.mjs';
import {nzTrafficIndex} from '../src/js/world/streaming/nz-streets.mjs';

const lanePath=vm.runInNewContext(readFileSync(new URL('../src/js/world/road-network/060-roam-nav.js',
  import.meta.url),'utf8')+'\nroamLanePath',{window:{}});

function network(lanes=[]){
  const samples=[],roads=[],junctionBySample=new Map();
  const traffic=nzTrafficIndex({format:'NZTR1',limits:[],turns:[],stops:[],lanes});
  function road(id,n,x,z,dx,dz,count=2,oneway=true){
    const start=samples.length,w=count*3.4,length=Math.hypot(dx,dz);
    const t={x:dx/length,z:dz/length};
    for(let i=0;i<n;i++)samples.push({road:roads.length,w,lanes:count,t,p:{x:x+dx*i,y:0,z:z+dz*i}});
    roads.push({id,w,lanes:count,oneway,rank:4,_start:start,_end:samples.length-1});
    return start;
  }
  function join(...group){for(const i of group)junctionBySample.set(i,group)}
  return {samples,roads,road,join,junctionBySample,streets:{traffic},cityId:'nz',nation:'nz'};
}

test('NPCs use both lanes on ordinary one-way roads and keep their lane across a route extension',()=>{
  const t=network();t.road(1,190,0,0,0,5);
  for(const [choice,x] of [[.1,1.7],[.9,-1.7]]){
    const path=trafficRoute(t,0,1,lanePath,()=>choice);
    const car={at:405,ptr:0,speed:9,path};
    trafficPose(car);
    assert.ok(Math.abs(car.x-x)<.001);
    const edges=path.edges.filter(e=>e.end>=car.at-28);
    car.at-=edges[0].start;
    car.path=trafficRoute(t,null,null,lanePath,()=>1-choice,edges);car.ptr=0;
    trafficPose(car);
    assert.ok(Math.abs(car.x-x)<.001&&Math.abs(car.z-405)<.001);
    assert.ok(car.path.points.every(p=>Math.abs(p.x-x)<.001));
    assert.ok(t.samples.every(s=>s.p.x===0&&s.lane==null));
  }
});

test('Lambton Quay permissions put cars to the right and prepare for the turn before the stop line',()=>{
  const t=network([[1,1,0,7],[2,1,1,2,0],[5,1,0,0]]);
  t.road(1,21,0,0,0,5);
  const approach=t.road(2,9,0,100,0,5,3);
  const through=t.road(3,41,0,140,0,5),left=t.road(4,41,0,140,5,0);
  const closed=t.road(5,4,50,50,0,4);
  t.join(20,approach);t.join(approach+8,through,left);
  t.signalStops=new Map([[2,[{sx:0,sz:120,fx:0,fz:1}]]]);
  for(const choice of [.05,.99]){
    const path=trafficRoute(t,0,1,lanePath,()=>choice);
    assert.ok(path.points[5].x< -1.69);
    const edge=path.edges.find(e=>e.from===approach+4);
    assert.equal(edge.lane,choice>.9?0:1);
    assert.ok(Math.abs(path.points[edge.first].x-(choice>.9?3.4:0))<.3);
    assert.equal(path.edges.at(-1).road.id,choice>.9?4:3);
    for(let j=1;j<path.points.length;j++)assert.ok(path.points[j].at-path.points[j-1].at<4);
  }
  assert.equal(trafficEdge(t,closed,1),undefined);
  assert.throws(()=>network([[1,1,7,8]]),/permissions/);
});

test('a third lane is not available in both directions',()=>{
  const t=network([[1,-1,7,7]]);
  t.road(1,51,0,0,0,5,3,false);
  assert.ok(trafficRoute(t,0,1,lanePath,()=>.95).points[0].x>3);
  assert.ok(Math.abs(trafficRoute(t,50,-1,lanePath,()=>.95).points[0].x)<.01);
  const wide=network();wide.road(2,51,0,0,0,5,4,false);
  assert.ok(trafficRoute(wide,0,1,lanePath,()=>.95).points[0].x>1.6);
  assert.ok(trafficRoute(wide,50,-1,lanePath,()=>.95).points[0].x< -1.6);
});

test('inconsistent direction tags cannot allocate the same physical lane twice',()=>{
  const t=network([[1,1,7,7,7],[1,-1,7,7]]);
  t.road(1,51,0,0,0,5,4,false);
  const a=trafficRoute(t,0,1,lanePath,()=>.99);
  const b=trafficRoute(t,50,-1,lanePath,()=>.99);
  assert.ok(a.points[0].x-b.points[0].x>3);
  assert.equal(a.edges[0].lane,1);
  assert.equal(b.edges[0].lane,1);
  const one=network([[1,1,7,7,7]]);
  one.road(1,51,0,0,0,5,4,false);
  const forward=trafficRoute(one,0,1,lanePath,()=>.99);
  const reverse=trafficRoute(one,50,-1,lanePath,()=>.99);
  assert.equal(forward.edges[0].lane,2);
  assert.equal(reverse.edges[0].lane,0);
  assert.ok(forward.points[0].x-reverse.points[0].x>3);
});

test('a split carriageway rejoins the offset lane without crossing opposing traffic',()=>{
  const t=network();
  t.road(1,11,3.4,0,0,3,1);
  const join=t.road(2,20,0,30,0,3,3,false);
  t.join(10,join);
  const route=t.samples.map((_,i)=>i);
  for(const points of [lanePath(route,t.samples,t.roads,'nz'),trafficRoute(t,0,1,lanePath,()=>.1).points]){
    for(let k=1;k<points.length;k++){
      assert.ok(Math.abs(points[k].x-3.4)<.05,JSON.stringify(points[k].x));
      assert.ok(points[k].z>=points[k-1].z);
    }
  }
  assert.equal(t.samples[10].p.x,3.4);
  assert.equal(t.samples[join].p.x,0);
});

test('a journey ending exactly at an intersection stops on the approach',()=>{
  const t=network();
  t.road(1,21,0,0,0,5);
  t.join(20,t.road(2,16,0,100,5,0));
  const trip=planTrip(t,0,1,()=>.05,[],100);
  assert.ok(trip.length>=80&&trip.length<=88);
  assert.ok(!t.junctionBySample.has(trip.edges.at(-1).to));
  assert.equal(trip.length,trip.edges.reduce((n,e)=>n+e.length,0));
});

test('a wide rear corner outside the lane projection still stops a closing NPC',()=>{
  const t=network();
  t.road(1,50,0,0,0,5);
  const path=trafficRoute(t,0,1,lanePath,()=>.05);
  const c={id:7,path,ptr:0,at:35,speed:5,pace:1,still:0,halfLength:2.7,halfWidth:1.02};
  trafficPose(c);
  const p={...npc(50,c.x+2.07,0),halfWidth:1.08};
  for(let i=0;i<100;i++){
    advanceTraffic([c],p,t,i*.05,.05);
    assert.ok(!bodyOverlap(p.x-c.x,p.z-c.z,c.fx,c.fz,c.halfLength,c.halfWidth,
      p.fx,p.fz,p.halfLength,p.halfWidth));
  }
  assert.equal(c.leaderId,-1);
  assert.equal(c.speed,0);
  assert.ok(c.z<50-c.halfLength-p.halfLength);
  p.z=200;
  for(let i=0;i<100;i++)advanceTraffic([c],p,t,i*.05,.05);
  assert.ok(c.z>60);
});

test('two drivers merging from different lanes reserve the same destination once',()=>{
  const t=network();
  t.road(1,60,0,0,0,5,4);
  for(const initial of [[6.8,3.4],[3.4,-3.4]]){
    for(const order of [false,true]){
      const cars=initial.map((x,id)=>{
        const path=trafficRoute(t,0,1,lanePath,()=>.05);
        for(const p of path.points){
          const f=Math.max(0,Math.min(1,(p.z-60)/25));
          p.x=x*(1-f*f*(3-2*f))-1.7;
        }
        const to=path.points.findIndex(p=>p.at>=85);
        path.changes=[{start:60,end:85,turn:-Math.sign(x),to,steps:Math.abs(x)/3.4}];
        const c={id,path,at:48,ptr:0,speed:5,pace:.95,still:0,halfLength:2.2,halfWidth:.93};
        trafficPose(c);
        return c;
      });
      if(order)cars.reverse();
      const outside=npc(1500);
      for(let i=0;i<420;i++){
        advanceTraffic(cars,outside,t,i*.05,.05);
        assert.ok(cars.every(c=>!c.impact));
        const [a,b]=cars;
        assert.ok(!bodyOverlap(b.x-a.x,b.z-a.z,a.fx,a.fz,a.halfLength,a.halfWidth,
          b.fx,b.fz,b.halfLength,b.halfWidth));
      }
      assert.ok(cars.every(c=>c.at>100));
      const first=initial[0]===6.8?1:0;
      assert.ok(cars.find(c=>c.id===first).at>cars.find(c=>c.id!==first).at+5);
    }
  }
});

test('simultaneous lane swaps take turns without contact or starvation',()=>{
  const t=network();
  t.road(1,60,0,0,0,5,2);
  const cars=[-1,1].map((side,id)=>{
    const path=trafficRoute(t,0,1,lanePath,()=>.05);
    for(const p of path.points){
      const f=Math.max(0,Math.min(1,(p.z-60)/25));
      p.x=side*(1.7-3.4*f*f*(3-2*f));
    }
    path.changes=[{start:60,end:85,turn:-side}];
    const c={id,path,at:48,ptr:0,speed:5,pace:.95,still:0,halfLength:2.2,halfWidth:.93};
    trafficPose(c);
    return c;
  });
  const outside=npc(1500);
  for(let i=0;i<420;i++){
    advanceTraffic(cars,outside,t,i*.05,.05);
    assert.ok(cars.every(c=>!c.impact));
    assert.ok(Math.hypot(cars[0].x-cars[1].x,cars[0].z-cars[1].z)>2);
  }
  assert.ok(cars.every(c=>c.at>100));
});

test('a left-turning NPC gives the occupied lane priority before crossing into it',()=>{
  const t=network([[1,1,0,7],[2,1,1,2,0]]);
  t.road(1,21,0,0,0,5);
  const approach=t.road(2,9,0,100,0,5,3);
  const through=t.road(3,41,0,140,0,5),left=t.road(4,41,0,140,5,0);
  t.join(20,approach);t.join(approach+8,through,left);
  const path=trafficRoute(t,0,1,lanePath,()=>.99);
  const c={id:0,path,at:86,ptr:0,speed:6,pace:1,still:0,halfLength:2.35,halfWidth:.94};
  trafficPose(c);
  const player={...npc(99,2.5,0),turning:false};
  const tick=()=>advanceTraffic([c],player,t,10,.05);
  for(let i=0;i<100;i++)tick();
  assert.equal(c.indicator,1);
  assert.equal(c.reason,'yield');
  assert.equal(c.speed,0);
  assert.ok(c.at+c.halfLength<path.changes[0].start);
  player.z=155;
  for(let i=0;i<140;i++)tick();
  assert.ok(c.at>path.changes[0].end);
  assert.ok(c.x>3);
});

function player(oneway=true){
  const t=network();
  t.road(1,101,0,0,0,5,2,oneway);
  const route=t.samples.map((_,i)=>i),points=lanePath(route,t.samples,t.roads,t.cityId);
  const nav={ptr:10,points,route,cum:points.map(p=>p.z),hd:points.map(()=>0)};
  const car={position:{...points[10]},yaw:0,speed:12,
    spec:{bodyLength:4.7,tw:1.6,topSpeed:60,brakeForce:12000,mass:1300}};
  const run=(cars,dt=0)=>avoidTraffic(nav,t,pilotPlan(nav,t,car,0),car,cars,dt);
  return {nav,car,t,run};
}
function npc(z,x=1.7,speed=7,fz=1){return {x,y:0,z,speed,fx:0,fz,halfLength:2.25,halfWidth:.95}}

test('reverse sweeps the turning rear corner and respects vertical separation',()=>{
  const {car}=player();
  car.speed=0;
  for(const dir of [-1,1]){
    const other=npc(44,car.position.x+dir*3,0);
    assert.equal(rearObstructed(car,[other],0),false);
    assert.equal(rearObstructed(car,[other],dir),true);
    assert.equal(rearObstructed(car,[other],-dir),false);
    assert.equal(rearObstructed(car,[{...other,y:5}],dir),false);
  }
  assert.equal(rearObstructed(car,[npc(38,car.position.x,6)]),true);
});

test('only the oncoming arm of an inside hairpin waits until the player exits',()=>{
  const t=network();
  t.road(1,11,0,-50,0,5,2,false);
  const exit=t.road(2,23,0,0,3,-4,2,false);
  const through=t.road(3,20,0,0,0,5,2,false);
  t.join(10,exit,through);
  const route=Array.from({length:34},(_,i)=>i),points=lanePath(route,t.samples,t.roads,'nz',true);
  const cum=[0];
  for(let i=1;i<points.length;i++)cum.push(cum[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
  const nav={points,cum,route,ptr:9};
  const car={position:points[9],speed:3,spec:{topSpeed:48,brakeForce:15000,mass:1350}};
  const plan=pilotPlan(nav,t,car,0);
  assert.equal(plan.hairpins.length,1);
  assert.equal(plan.crossing.id,10);
  assert.equal(plan.crossing.exit,1);
  const path=trafficRoute(t,exit+22,-1,lanePath,()=>.1);
  const c={id:1,path,ptr:0,at:75,pace:1,speed:6,still:0,halfLength:2.35,halfWidth:.94};
  trafficPose(c);
  const driver={...npc(-6,0,3),crossing:plan.crossing};
  const advance=n=>{for(let i=0;i<n;i++)advanceTraffic([c],driver,t,i*.05,.05)};
  advance(120);
  assert.equal(c.reason,'yield');
  assert.equal(c.speed,0);
  assert.ok(path.nodes[0].at-c.at>=22);
  const held=c.at;
  nav.ptr=16;car.position=points[16];
  assert.equal(pilotPlan(nav,t,car,0).crossing,undefined);
  driver.crossing=null;
  advance(50);
  assert.ok(c.at>held+3);
});

test('a pass needs room for its return before a junction or the end of the route',()=>{
  const a=npc(66),open=player();
  const end=open.run([a]).returnAt;
  for(const [margin,allowed] of [[-7,false],[10,true]]){
    const {t,nav,run}=player();
    const at=Math.ceil((end+margin)/5);
    t.join(at,t.road(2,8,0,nav.cum[at],5,0));
    assert.equal(!!run([a]).pass,allowed);
  }
  const {nav,run}=player();
  const n=Math.floor(end/5);
  for(const key of ['points','route','cum','hd'])nav[key].length=n;
  assert.equal(run([a]).pass,undefined);
});

test('pass the whole queue in one movement and return only after the last car clears',()=>{
  const {nav,car,run}=player(),a=npc(66),b=npc(79);
  const plan=run([a,b]);
  assert.equal(plan.pass,a);
  assert.deepEqual(plan.passing.targets,[a,b]);
  assert.ok(plan.aim.x< -1);
  car.position.x=-1.4;
  for(const z of [65,73,79,84]){
    car.position.z=z;nav.ptr=Math.round(z/5);
    assert.ok(run([a,b],.05).aim.x< -1);
  }
  car.position.z=89;nav.ptr=18;
  assert.equal(run([a,b],.05).pass,null);
  assert.ok(plan.aim.x>1);
});

test('reject an occupied lane, a faster car coming from behind and an unsafe return',()=>{
  const a=npc(66);
  for(const b of [npc(72,-1.7),npc(32,-1.7,25),npc(67,-1.7,0),npc(93,-1.7,15,-1)]){
    assert.equal(player().run([a,b]).pass,undefined);
  }
  assert.equal(player(false).run([a,npc(79)]).pass,undefined);
  assert.equal(player().run([a,{...npc(82,-1.7),y:6}]).pass,a);
  assert.equal(player().run([a,npc(72,-10)]).pass,a);
  assert.equal(player().run([{...a,indicator:1}]).pass,undefined);
  const {t,run}=player();
  t.samples[19].w=4.4;
  assert.equal(run([a]).pass,undefined);
});

test('an oncoming vehicle cancels early but cannot force a merge through the other car',()=>{
  const {nav,car,run}=player(false),a=npc(66),incoming=npc(132,-1.7,14,-1);
  assert.equal(run([a]).pass,a);
  assert.equal(run([a,incoming]).pass,null);
  nav.pilot=null;
  assert.equal(run([a]).pass,a);
  car.position={x:-1.4,y:0,z:65};nav.ptr=13;
  assert.ok(run([a,incoming]).aim.x< -1);
  assert.equal(run([]).pass,null);
});

test('a tight single-lane roundabout includes the cost of meeting traffic only while traffic is active',()=>{
  const t=network();t.road(1,10,0,0,0,2,1,true);
  t.roads[0].roundabout=true;
  t.positions=t.samples.flatMap(s=>[s.p.x,s.p.y,s.p.z,s.p.z]);
  const cost=traffic=>playerRoadCost(t,{topSpeed:60},traffic).segment;
  const r=t.roads[0];
  assert.equal(cost(false)(r,0,9),cost(false)(r,9,0));
  assert.ok(cost(true)(r,9,0)>cost(true)(r,0,9)+400);
});

test('a destination just after a short turn leaves the whole exit clear',()=>{
  const t=network();
  t.road(1,21,0,0,0,5);
  const turn=t.road(2,21,0,100,5,0),other=t.road(3,21,0,100,-5,0);
  t.join(20,turn,other);
  const short=planTrip(t,0,1,()=>.1,[],105);
  assert.ok(short.length<=89&&short.length>80);
  assert.ok(short.edges.every(e=>!e.node));
  const long=planTrip(t,0,1,()=>.1,[],120);
  assert.equal(long.edges.at(-1).road.id,2);
  assert.equal(long.length,120);
});

test('select the legal approach in advance, even across a short road after a turn',()=>{
  const t=network([[3,1,0,2]]);
  t.road(1,21,0,0,0,5,1);
  const exit=t.road(2,5,0,100,5,0),other=t.road(4,21,0,100,-5,0);
  t.join(20,exit,other);
  const only=t.road(3,21,20,100,5,0);
  t.join(exit+4,only);
  const path=trafficRoute(t,0,1,lanePath,()=>.05);
  assert.equal(path.edges.at(-1).road.id,3);
  assert.ok(path.edges.filter(e=>e.road.id===2||e.road.id===3).every(e=>e.lane===1));
  assert.equal(path.changes.length,0);
});

test('a wide inside turn follows the tangent without folding across the adjacent junction',()=>{
  const t=network();
  t.road(1,41,0,0,0,2.5,5);
  const exit=t.road(2,41,0,100,2.5,0,5),other=t.road(3,21,0,100,-5,0);
  const side=t.road(4,21,10,100,0,5);
  t.join(40,exit,other);
  t.join(exit+4,side);
  const straight=trafficRoute(t,0,1,lanePath,()=>.02);
  const [a,b]=straight.nodes;
  assert.equal(a.turn,1);
  assert.equal(b.turn,0);
  const pts=straight.points.filter(p=>p.at>=a.at-12&&p.at<=b.at);
  for(let i=1;i<pts.length;i++){
    const p=pts[i-1],q=pts[i];
    assert.ok(q.x+q.z>=p.x+p.z-.001);
  }
  const raw=lanePath(t.samples.map((_,i)=>i).slice(exit,exit+41),t.samples,t.roads,'nz');
  const anchor=straight.points[b.edge.last];
  assert.ok(Math.hypot(anchor.x-raw[4].x,anchor.z-raw[4].z)<.01);
});

function approach(t,start,id,at,speed,waited){
  const path=trafficRoute(t,start,1,lanePath,()=>.05);
  const car={id,at,ptr:0,speed,pace:1,still:waited,waitAt:at,waited,path,halfLength:2.25,halfWidth:.92};
  trafficPose(car);
  return car;
}

test('a stopped upstream ring queue does not reserve a distant entrance, moving traffic still has priority',()=>{
  const t=network();
  const start=t.road(1,11,0,0,0,5,1);
  const ring=t.road(2,31,-50,50,5,0,1);
  t.roads[1].roundabout=true;
  t.join(start+10,ring+10);
  for(const [speed,waited,gap,canGo] of [[0,12,13,true],[4,0,13,false],[0,12,5,false]]){
    const entry=approach(t,start,1,40,1,0),other=approach(t,ring,2,50-gap,speed,waited);
    assert.ok(entry.path.nodes[0].entering&&other.path.nodes[0].circulating);
    advanceTraffic([entry,other],npc(1500),t,0,.05);
    assert.equal(entry.reason==='yield',!canGo);
  }
});

test('a standing side queue may take a safe gap but never forces a moving driver to brake late',()=>{
  const t=network([[1,1,2],[2,1,2]]);
  const side=t.road(1,31,0,0,0,5,1);
  const main=t.road(2,31,-50,50,5,0,1);
  t.roads[1].rank=2;
  t.join(side+10,main+10);
  for(const [waited,speed,gap,canGo] of [[16,3,14,true],[4,3,14,false],[20,8,12,false]]){
    const a=approach(t,side,1,45.05,0,waited),b=approach(t,main,2,50-gap,speed,0);
    assert.ok(a.path.nodes[0].turn===0&&b.path.nodes[0].turn===0);
    advanceTraffic([b,a],npc(1500),t,0,.05);
    assert.equal(a.reason==='yield',!canGo);
    assert.equal(b.reason==='yield',canGo);
    if(canGo){
      for(let i=1;i<=170;i++){
        advanceTraffic([a,b],npc(1500),t,i*.05,.05);
        if(a.at<=50)assert.ok(b.at<=45.06);
        if(i===60)assert.ok(a.at>50&&b.at<50);
        assert.ok(!bodyOverlap(b.x-a.x,b.z-a.z,a.fx,a.fz,a.halfLength,a.halfWidth,
          b.fx,b.fz,b.halfLength,b.halfWidth));
      }
      assert.ok(a.at>60&&b.at>60);
    }
  }
});

test('a skew side road keeps the nose outside the outgoing lane at a width change',()=>{
  const t=network();
  const main=t.road(1,21,60,-80,-3,4,2,false);
  const wide=t.road(2,21,0,0,-3,4,3,false);
  const side=t.road(3,21,0,0,5,0,2,false);
  t.join(main+20,wide,side);
  const queued=approach(t,main,1,73,6,0);
  const node=queued.path.nodes[0];
  assert.equal(node.turn,0);
  assert.ok(node.skew>1);
  for(let k=0;k<120;k++)advanceTraffic([queued],npc(0,0,0),t,k*.05,.05);
  assert.ok(node.at-queued.at>node.width+queued.halfLength+2);
  assert.equal(queued.speed,0);
});
