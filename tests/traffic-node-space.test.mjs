import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';
import {footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';

// Captured W20 routes. Bowen has a straight log truck and a turning Swift.
// The Terrace has a straight tractor and a van already leaving its turn.
const scenes=JSON.parse(fs.readFileSync(new URL('./fixtures/shared-node-queues.json',import.meta.url)));
scenes.parallel=JSON.parse(fs.readFileSync(new URL('./fixtures/parallel-turn-queue.json',import.meta.url)));
function sharedNodeQueue(name){
 const roads=new Map();
 return structuredClone(scenes[name]).map(c=>{
  const edges=[],points=[];
  for(const [x,y,z,at,id,from,to,lane=0,cap=7] of c.points){
   if(!roads.has(id))roads.set(id,{id,rank:3});
   let edge=edges.at(-1);
   if(!edge||edge.from!==from||edge.to!==to){edge={from,to,road:roads.get(id),index:edges.length,dir:Math.sign(to-from),limit:50,lane,start:at,end:at};edges.push(edge)}
   edge.end=at;points.push({x,y,z,at,edge,cap});
  }
  for(const edge of edges){
    const run=points.filter(p=>p.edge===edge),a=run[0],b=run.at(-1);
    edge.origin={x:a.x,z:a.z};edge.length=Math.hypot(b.x-a.x,b.z-a.z)||1;
    edge.fx=(b.x-a.x)/edge.length;edge.fz=(b.z-a.z)/edge.length;
  }
  const nodes=c.nodes.map(n=>{const edge=edges.find(e=>Math.abs(e.end-n.at)<.02&&e.road.id===n.way)||edges[0];edge.dir=n.dir;edge.lane=n.lane;return {...n,edge,rank:3,point:{x:n.point[0],y:c.points[0][1],z:n.point[1]}}});
  c.path={points,edges,nodes,changes:[],signs:[],length:points.at(-1).at};Object.assign(c,{ptr:0,pace:1,waited:5,controlGap:Infinity});trafficPose(c);return c;
 });
}

function step(pair,tick,track={},players=[]){
  advanceTraffic(pair,players,track,tick/60,1/60);
  assert.ok(!footprintContact(...pair,.035),'body clearance at '+tick);
  for(const car of pair)for(const player of players)assert.ok(!footprintContact(car,player));
}

function active(name,phase){
  const pair=sharedNodeQueue(name),driver=pair[0];
  for(let tick=0;tick<1200;tick++){
    step(pair,tick);
    if(driver.nodeSpace?.phase===phase)return {pair,driver,car:pair[1],tick:tick+1};
  }
  assert.fail('missing '+name+' '+phase);
}

function redAt(car){
  // A local signal line just beyond the nose, red throughout this test.
  const {x,z,fx,fz,at}=car,d=car.halfLength+.65;
  const edge={road:car.edge.road,from:car.edge.from,to:car.edge.to,start:at-1,end:at+10,
    length:11,origin:{x:x-fx,z:z-fz},fx,fz,limit:50};
  const h={controller:0,axes:2,phase:1,fx,fz,sx:x+fx*d,sz:z+fz*d};
  car.path.edges=[edge];
  return {signalStops:new Map([[edge.road.id,[h]]])};
}

for(const name of ['bowen','terrace']){
  test(name+' shared node clears with a verified small manoeuvre in either update order',()=>{
    const results=[];
    for(const reverse of [false,true]){
      const pair=sharedNodeQueue(name),[driver,car]=pair,start=pair.map(c=>c.at),events=[];
      assert.equal(driver.path.nodes.find(n=>n.id===(name==='bowen'?43922:35579)).turn,0);
      assert.ok(car.path.nodes.some(n=>n.turn));
      const order=reverse?[...pair].reverse():pair;
      let backwards=0,previous=car.at;
      for(let tick=0;tick<2400;tick++){
        advanceTraffic(order,[],{},tick/60,1/60,e=>events.push(e.id+'/'+e.node));
        assert.ok(!footprintContact(...pair,.035),'clearance at '+tick);
        backwards+=Math.max(0,previous-car.at);previous=car.at;
        if(pair.every((c,i)=>c.at-start[i]>12))break;
      }
      assert.ok(pair.every((c,i)=>c.at-start[i]>12),JSON.stringify(pair.map(c=>[c.id,c.at,c.reason])));
      assert.equal(events.length,new Set(events).size);
      assert.ok(name==='bowen'?backwards>.9&&backwards<=1.001:backwards===0);
      results.push(pair.map(c=>c.at));
    }
    assert.deepEqual(...results);
  });

  test(name+' legal upstream approaches clear at different positions and speeds',()=>{
    let checked=0;
    const driverOffsets=name==='bowen'?[12,12.5,13]:[14,18,22];
    for(const driverBack of driverOffsets)for(const carBack of [14,18,22])for(const driverSpeed of [0,2,5])for(const carSpeed of [0,2,5])for(const reverse of [false,true]){
      const pair=sharedNodeQueue(name);
      pair.forEach((c,i)=>{
        c.at-=i?carBack:driverBack;c.speed=i?carSpeed:driverSpeed;c.still=c.waited=0;trafficPose(c);
      });
      assert.ok(!footprintContact(...pair,.035));
      for(const c of pair)assert.ok(c.path.nodes.every(n=>Math.abs(n.at-c.at)>n.width+(c.rearLength||c.halfLength)+3));
      const order=reverse?[...pair].reverse():pair;
      const cleared=c=>c.at>40+(c.rearLength||c.halfLength)+3;
      for(let tick=0;tick<3600;tick++){
        step(order,tick);
        if(pair.every(cleared))break;
      }
      assert.ok(pair.every(cleared),JSON.stringify({driverBack,carBack,driverSpeed,carSpeed,reverse,
        rows:pair.map(c=>[c.id,c.at,c.reason,c.leaderId])}));
      checked++;
    }
    assert.equal(checked,162);
  });

  test(name+' clearing obeys a new red light, closure and bus dwell on every step',()=>{
    for(const phase of [name==='bowen'?'reverse':'forward','pass'])for(const control of ['signal','closure','dwell']){
      const {pair,driver,car,tick}=active(name,phase);
      const moving=phase==='pass'?driver:car;
      moving.speed=0;
      let track={};
      if(control==='signal')track=redAt(moving);
      if(control==='closure')track={reports:{segments:new Map([[Math.min(moving.edge.from,moving.edge.to),{closed:true}]])}};
      if(control==='dwell'){moving.haltAt=[moving.at];moving.haltUntil=100}
      const before=moving.at;
      for(let i=0;i<120;i++)step(pair,tick+i,track);
      assert.ok(Math.abs(moving.at-before)<1e-8,phase+' '+control);
    }
  });

  test(name+' clears stale permissions after a changed route, removed partner or impact',()=>{
    for(const change of ['driver-route','car-route','removed','impact']){
      const {pair,driver,car,tick}=active(name,name==='bowen'?'reverse':'forward');
      if(change==='driver-route')driver.path={...driver.path};
      if(change==='car-route')car.path={...car.path};
      if(change==='impact')car.impact={x:0,z:0,vx:0,vz:0};
      if(change==='removed')pair.pop();
      // Prevent a fresh reservation from hiding whether the old one expired.
      driver.nodeCheckAt=100;
      advanceTraffic(pair,[],{},tick/60,1/60);
      assert.equal(driver.nodeSpace,null,change);
    }
  });

  test(name+' rechecks an arriving player before continuing the manoeuvre',()=>{
    const {pair,driver,car,tick}=active(name,name==='bowen'?'reverse':'forward');
    const sign=name==='bowen'?-1:1;
    const player={...car,id:-1,seat:0,at:car.at+sign*(2*car.halfLength+.55),speed:0};
    trafficPose(player);
    assert.ok(!footprintContact(car,player));
    const before=car.at;
    for(let i=0;i<120;i++)step(pair,tick+i,{},[player]);
    assert.equal(car.at,before);
    assert.equal(driver.nodeSpace,null);
  });

  test(name+' keeps the body guard when a waiting driver starts moving',()=>{
    const {pair,driver,car,tick}=active(name,'pass');
    car.speed=1;driver.nodeCheckAt=100;
    step(pair,tick);
    assert.equal(driver.nodeSpace,null);
  });

  test(name+' retains collision protection when a player enters the reserved exit',()=>{
    const {pair,driver,tick}=active(name,'pass');
    const player={...driver,id:-1,seat:0,halfLength:2,halfWidth:.9,trailer:null,type:'zc31s',
      at:driver.at+driver.halfLength+2+.6,speed:0};
    trafficPose(player);
    const before=driver.at;
    for(let i=0;i<240;i++)step(pair,tick+i,{},[player]);
    assert.ok(driver.at-before<.7);
  });
}

// W20 weak4-light, ticks 67020 and 70320. Same lanes as the log truck
// fixture, with the original tractor, articulated heading and give-way sign.
function bowenGiveWay(){
  const pair=sharedNodeQueue('bowen'),[truck,car]=pair;
  Object.assign(truck,{type:'fv2653',at:40-8.63430841747,halfLength:3.415,rearLength:13.94});
  Object.assign(car,{at:40-11.81105357961});
  const sign={at:40-13.65150454411,h:{dir:1,stop:0}};
  car.path.signs.push(sign);
  car.path.nodes[0].sign=sign;
  trafficPose(car);trafficPose(truck);
  truck.trailer.yaw=-1.81047670531;
  trafficPose(truck);
  return pair;
}

test('Bowen tractor clears a turning car still astride its give-way line',()=>{
  const results=[];
  for(const reverse of [false,true]){
    const pair=bowenGiveWay(),[truck,car]=pair,order=reverse?pair.slice().reverse():pair;
    const sign=car.path.signs[0],events=[];
    let back=0;
    for(let i=0;i<2400;i++){
      const before=car.at;
      advanceTraffic(order,[],{},i/60,1/60,e=>events.push(e.id+'/'+e.node));
      assert.ok(!footprintContact(...pair,.035),'clearance at '+i);
      assert.ok(car.at>sign.at,'centre must not reverse across the sign');
      assert.ok(before-car.at<=.45/60+1e-8);
      back+=Math.max(0,before-car.at);
      if(car.at>45&&truck.at>40+truck.rearLength+3)break;
    }
    assert.ok(car.at>45&&truck.at>40+truck.rearLength+3,JSON.stringify(pair.map(c=>[c.at,c.reason])));
    assert.ok(back>0&&back<=.501);
    assert.deepEqual(events,[truck.id+'/43922',car.id+'/43922']);
    results.push(pair.map(c=>c.at));
  }
  assert.deepEqual(...results);
});

test('Bowen cannot reverse past a stop, second sign, following car or a closed lane',()=>{
  for(const kind of ['stop','second','behind','closure','centre','different exit','red','dwell']){
    const pair=bowenGiveWay(),[truck,car]=pair,sign=car.path.signs[0];
    const start=car.at,players=[];
    let track={};
    if(kind==='stop')sign.h.stop=1;
    if(kind==='second')car.path.signs.push({at:car.at-1,h:{stop:0}});
    if(kind==='centre')sign.at=car.at-.1;
    if(kind==='different exit')for(const e of car.path.edges)if(e.start>=40)e.lane=1;
    if(kind==='behind'){
      const player={...car,id:-1,seat:0,at:car.at-2*car.halfLength-.55};
      trafficPose(player);players.push(player);
    }
    if(kind==='closure')track={reports:{segments:new Map([[Math.min(car.edge.from,car.edge.to),{closed:true}]])}};
    if(kind==='red')track=redAt(car);
    if(kind==='dwell'){car.haltAt=[car.at];car.haltUntil=300}
    for(let i=0;i<120;i++)step(pair,i,track,players);
    assert.equal(car.at,start,kind);
    assert.ok(!truck.nodeSpace,kind);
  }
});

test('Bowen keeps the signed approach upstream of the taper when a player blocks the exit',()=>{
  for(const reverse of [false,true]){
    const pair=bowenGiveWay(),[truck,car]=pair,order=reverse?pair.slice().reverse():pair;
    const player={...car,id:-2,seat:0,at:41,halfLength:2,halfWidth:.9};
    trafficPose(player);delete player.path;
    Object.assign(truck,{at:16,speed:8,trailer:null});
    car.at=21;
    for(const c of pair){
      c.waited=c.still=0;c.reason='';c.leaderId=null;trafficPose(c);
    }
    const sign=car.path.signs[0];
    for(let i=0;i<2400;i++){
      const before=car.at;
      step(order,i,{},i<480?[player]:[]);
      if(i<480)assert.ok(car.at+car.halfLength<=sign.at,'front crossed the give-way line at '+i);
      assert.ok(car.at>=before,'should not need to reverse');
      if(car.at>45&&truck.at>40+truck.rearLength+3)break;
    }
    assert.ok(car.at>45&&truck.at>40+truck.rearLength+3);
  }
});

test('Bowen cancels a give-way manoeuvre if the marking or rear gap changes mid-step',()=>{
  for(const kind of ['stop','player']){
    const pair=bowenGiveWay(),[truck,car]=pair;
    for(let i=0;i<8;i++)step(pair,i);
    assert.equal(truck.nodeSpace.phase,'reverse');
    const before=car.at,players=[];
    if(kind==='stop')car.path.signs[0].h.stop=1;
    else{
      const player={...car,id:-1,seat:0,at:car.at-2*car.halfLength-.55};
      trafficPose(player);players.push(player);
    }
    for(let i=8;i<128;i++)step(pair,i,{},players);
    assert.equal(car.at,before,kind);
    assert.equal(truck.nodeSpace,null,kind);
  }
});

// W20 cluster, 14100. Both vehicles turn from different lanes of the
// same way to lane zero. The Prado has already crossed the mapped node.
test('parallel turns from Bowen Street into one lane clear without a repeated crossing',()=>{
  for(const reverse of [false,true]){
    const pair=sharedNodeQueue('parallel'),[front,back]=pair,order=reverse?pair.slice().reverse():pair;
    const events=[];let retreat=0;
    for(let i=0;i<1800;i++){
      const before=back.at;
      advanceTraffic(order,[],{},i/60,1/60,e=>events.push([e.id,e.node]));
      assert.ok(!footprintContact(...pair,.035));
      retreat+=Math.max(0,before-back.at);
      if(pair.every(c=>c.at>75))break;
    }
    assert.ok(pair.every(c=>c.at>75),JSON.stringify(pair.map(c=>[c.id,c.at,c.reason,c.leaderId])));
    assert.ok(retreat>0&&retreat<=.501);
    assert.deepEqual(events.filter(([,node])=>node===52114),[[back.id,52114]]);
    assert.equal(events.length,new Set(events.map(e=>e.join('/'))).size);
    assert.ok(front.at>back.at);
  }
});

test('parallel turning lanes take turns before the paths overlap, including a blocked exit',()=>{
  for(const reverse of [false,true])for(const a of [14.1,15,18])for(const b of [14.1,15,18])
  for(const [u,v] of [[0,3],[3,0],[0,0],[6,6]])for(const block of [false,true]){
    const pair=sharedNodeQueue('parallel'),order=reverse?pair.slice().reverse():pair;
    pair.forEach((c,i)=>{
      c.at=60-(i?b:a);c.speed=i?v:u;c.reason='';c.leaderId=null;c.still=c.waited=0;trafficPose(c);
    });
    const player={...pair[0],id:-1,seat:0,speed:0,at:65};trafficPose(player);delete player.path;
    const events=[];
    for(let tick=0;tick<2400;tick++){
      const players=block&&tick<480?[player]:[],before=pair.map(c=>c.at);
      advanceTraffic(order,players,{},tick/60,1/60,e=>{if(e.node===52114)events.push(e.id)});
      assert.ok(!footprintContact(...pair,.035));
      assert.ok(pair.every((c,i)=>c.at>=before[i]&&players.every(p=>!footprintContact(c,p,.035))));
      if(pair.every(c=>c.at>75))break;
    }
    assert.ok(pair.every(c=>c.at>75),JSON.stringify({a,b,u,v,block,reverse}));
    assert.deepEqual(events.sort(),[1917,2374]);
  }
});

test('parallel turn recovery stays in its lane and never overrides a new control or obstacle',()=>{
  for(const change of ['stop','closure','player','lane','exit','signal','dwell']){
    const pair=sharedNodeQueue('parallel'),[front,back]=pair;
    const before=back.at,players=[];
    let track={};
    if(change==='stop')back.path.signs.push({at:back.at-.2,h:{stop:1}});
    if(change==='closure')track={reports:{segments:new Map([[Math.min(back.edge.from,back.edge.to),{closed:true}]])}};
    if(change==='player'){
      const player={...back,id:-1,seat:0,speed:0,at:back.at-4.8};
      trafficPose(player);delete player.path;players.push(player);
    }
    if(change==='lane')back.path.changes=[{start:back.at-.4,end:back.at-.1}];
    if(change==='exit')for(const edge of back.path.edges)if(edge.start>=60)edge.lane=1;
    if(change==='signal')track=redAt(back);
    if(change==='dwell'){back.haltAt=[back.at];back.haltUntil=20}
    for(let i=0;i<120;i++)step(pair,i,track,players);
    assert.equal(back.at,before,change);
    assert.ok(!front.nodeSpace,change);
  }
});
