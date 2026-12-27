import test from 'node:test';
import assert from 'node:assert/strict';
import {CAR_SHAPES,createSimulation,footprintContact,SURFACE_DEFAULTS,trafficBodyContacts} from '../src/js/simulation/index.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose,trafficRoute} from '../src/js/world/road-network/traffic-route.mjs';
import {lanePath,roadFixture} from './fixtures/traffic-world.mjs';

const sim=createSimulation({settings:{setup:{},upgrades:{}},track:{},SURFACE_PARAMS:SURFACE_DEFAULTS});
const dt=1/60;
function prepare(car,sample){
  return {wheels:sample(car.spec,()=> 'tarmac'),surface:'tarmac',
    controls:{steer:0,throttle:0,brake:car.age>.35?.48:0,handbrake:false},assists:{manual:false,abs:true}};
}
function npc(path,id,at,type='golf7tsi'){
  const shape=CAR_SHAPES[type];
  const c={id,type,path,at,ptr:0,speed:0,still:0,pace:.95,
    halfWidth:Math.max(...shape.body.map(b=>b[1])),halfLength:Math.max(-shape.body[0][0],shape.body.at(-1)[0])};
  trafficPose(c);
  return c;
}
function spun(c,x,z,yaw){
  const car=c.body={position:{x,y:0,z},spec:sim.SPEC_BASE[c.type],yaw,pitch:0,roll:0,speed:0,
    lateral:0,yawRate:0,loadAx:0,loadAy:0,steerAngle:0,wheelspin:0,impactSpeed:0,reverseHold:0,age:1};
  sim.resetPowertrain(car);
  sim.ensureRb(car);
  Object.assign(c,{x,z,yaw,fx:Math.sin(yaw),fz:Math.cos(yaw),reason:'impact'});
  return c;
}
function straight(){
  const track=roadFixture({oneway:true,x:-1.75});
  return {track,path:trafficRoute(track,0,1,lanePath,()=>0)};
}

function tick(cars,players,track,time,onCrossing,frame=dt){
  advanceTraffic(cars,players,track,time,frame,onCrossing);
  const step=trafficBodyContacts([],cars,sim,prepare,e=>assert.fail('secondary impact '+JSON.stringify(e)));
  for(let sub=0;sub<Math.round(frame/sim.FIXED_DT);sub++){
    step();
    for(const [i,c] of cars.entries()){
      for(const b of [...cars.slice(0,i),...players]){
        if(Math.abs(c.y-b.y)<1.65)assert.ok(!footprintContact(c,b,.035),'lost clearance '+c.id+'/'+b.id);
      }
    }
  }
}

test('a rear-end impact retains the impulse on the next tyre step and the same driver rejoins',()=>{
  for(const offset of [0,1.3,-1.3]){
    const {track,path}=straight(),car=npc(path,1,90);
    const player={spec:sim.SPEC_BASE.taycan,position:{x:offset,y:0,z:85.5},speed:20,yaw:0};
    sim.ensureRb(player);
    trafficBodyContacts(player,[car],sim,prepare)();
    const {body}=car;
    assert.ok(body.rb.v[2]>5);
    assert.equal(body.speed,body.rb.v[2]);
    const initial=body.speed;
    trafficBodyContacts([],[car],sim,prepare)();
    assert.ok(body.speed>initial*.95);
    let offsetSeen=0;
    for(let i=1;i<=1200;i++){
      const {x,z}=car;
      tick([car],[],track,i*dt);
      assert.ok(Math.hypot(car.x-x,car.z-z)<.4,'no position reset');
      if(i<55)assert.equal(car.body,body,'keep physical impact motion');
      offsetSeen=Math.max(offsetSeen,Math.abs(car.x));
    }
    if(offset)assert.ok(offsetSeen>1.5);
    assert.equal(car.path,path);
    assert.ok(!car.body&&car.z>140&&Math.abs(car.x)<.01,'cleared the crash site');
  }
});

test('after a chain collision the front car can pull forward when the reverse arc is occupied',()=>{
  const {track,path}=straight();
  const first=npc(path,1,90),front=npc(path,2,97,'crv'),queue=npc(path,3,75,'fit08');
  const cars=[first,queue,front],events=[];
  const player={spec:sim.SPEC_BASE.taycan,position:{x:-1.5,y:0,z:85.5},speed:35,yaw:0};
  sim.ensureRb(player);
  trafficBodyContacts(player,cars,sim,prepare,e=>events.push(e))();
  for(let i=1;i<=120;i++){
    advanceTraffic(cars,[],track,i*dt,dt);
    const step=trafficBodyContacts([],cars,sim,prepare,e=>events.push(e));
    for(let j=0;j<4;j++)step();
  }
  assert.deepEqual(events.map(e=>e.otherKind),['player','traffic']);
  assert.ok(first.body&&front.body&&Math.abs(front.yaw)>.6);
  for(let i=121;i<=2400&&cars.some(c=>c.z<135);i++)tick(cars,[],track,i*dt);
  assert.ok(cars.every(c=>!c.body&&c.z>=135));
});

test('a waiting driver leaves space for a protruding bumper even if the lane misses the centre',()=>{
  for(const [x,angle] of [[2,Math.PI/12],[-2,-Math.PI/12],[4,Math.PI/2]]){
    const {track,path}=straight();
    const car=spun(npc(path,1,90),x,90,angle),queue=npc(path,2,84,'fit08');
    for(let i=1;i<=500&&queue.z<110;i++)tick([car,queue],[],track,i/20,null,1/20);
    assert.ok(!car.body&&car.z>queue.z&&queue.z>=110,'both drivers cleared the obstruction');
  }
});

// Plan view of the right lane and the northbound split at Molesworth Street.
// The lane points are relative to x 165469, z -23270. Collision poses are
// reconstructed from the screenshot, with the player parked by the wall.
function molesworth(){
  const coords=[[-5.59,32.14],[-4.32,10.82],[-3.97,4.86],[-3.65,-.73],[-3.32,-6.31],
    [-2.99,-11.90],[-2.76,-15.62],[-2.64,-17.48],[-2.42,-19.31],[-2.19,-21.25],
    [-1.72,-25.14],[-1.70,-28.42],[-1.38,-31.74],[1,-120]];
  const road={id:165805411,w:6.8,rank:3,oneway:1,lanes:2};
  const exit={...road,id:77078545,w:3.6,lanes:1};
  const edges=[],points=[];
  let length=0;
  for(const [i,[x,z]] of coords.entries()){
    const p={x,y:0,z,at:length,cap:9};
    if(i+1<coords.length){
      const dx=coords[i+1][0]-x,dz=coords[i+1][1]-z,d=Math.hypot(dx,dz);
      edges.push({road:i<7?road:exit,index:i,dir:1,lane:i<7?1:0,limit:50,from:i,to:i+1,origin:{x,y:0,z},
        fx:dx/d,fz:dz/d,length:d,start:length,end:length+d});
      length+=d;
    }
    p.edge=edges.at(-1);
    points.push(p);
  }
  const node={id:1,at:points[7].at,point:{x:-4.38,y:0,z:-17.59},edge:edges[6],width:3.4,turn:0,rank:3,fx:.058,fz:-.998};
  const path={points,edges,length,nodes:[node],changes:[],signs:[]};
  const yaw=Math.PI-.058;
  const red=spun(npc(path,41,38.8),-1.2,-6.6,yaw-1.09);
  const black=spun(npc(path,42,47.7,'golf7r'),-4,-15.5,yaw+.97);
  const white=npc(path,43,32.5,'fit08');
  const player={id:-1,seat:0,x:0,y:0,z:0,speed:0,fx:Math.sin(-2.99),fz:Math.cos(-2.99),halfLength:2.5,halfWidth:1};
  return {track:{roads:[road,exit]},cars:[red,black,white],player};
}
test('Molesworth Street clears two angled crash bodies and their queue without moving the player',()=>{
  for(const reverse of [false,true]){
    const {track,cars,player}=molesworth();
    const order=reverse?cars.slice().reverse():cars,events=[];
    let backed=false;
    for(let i=1;i<=1800;i++){
      const before=cars.map(c=>[c.x,c.z]);
      tick(order,[player],track,i*dt,e=>events.push(e.id));
      for(const [j,c] of cars.entries()){
        assert.ok(Math.hypot(c.x-before[j][0],c.z-before[j][1])<.25);
        if(c.body?.speed<-.2)backed=true;
      }
      if(cars.every(c=>c.z< -40))break;
    }
    assert.ok(backed);
    assert.ok(cars.every(c=>!c.body&&c.z< -40),JSON.stringify(cars.map(c=>[c.x,c.z,c.reason,c.leaderId])));
    assert.deepEqual(events,[42,41,43]);
  }
});

test('losing ground contact, tipping, spinning or leaving the road layer cancels recovery',()=>{
  const {track,path}=straight();
  for(const change of [c=>c.body.rb.travel.fill(0),c=>c.body.rb.q=[1,0,0,0],c=>c.body.yawRate=1,c=>c.y=6]){
    const car=spun(npc(path,1,90),2,90,1.1);
    car.body.age=3;
    advanceTraffic([car],[],track,0,dt);
    assert.ok(car.body.recovery);
    change(car);
    advanceTraffic([car],[],track,dt,dt);
    assert.ok(car.body&&!car.body.recovery);
  }
});

test('recovery checks the swept reverse arc, road layer and controls again before moving',()=>{
  for(const lock of ['player','closure','signal','stop','bridge']){
    const {track,path}=straight();
    const car=spun(npc(path,1,90),2,90,1.1);
    const players=[];
    if(lock==='player'||lock==='bridge')players.push({id:-1,seat:0,x:-2.1,y:lock==='bridge'?6:0,z:89,
      fx:0,fz:1,halfLength:2.2,halfWidth:.95,speed:0});
    if(lock==='closure')track.reports={segments:new Map([[8,{closed:true}]])};
    if(lock==='signal')track.signalStops=new Map([[1,[{sx:0,sz:92.4,fx:0,fz:1,controller:0,axes:2,phase:1}]]]);
    if(lock==='stop')path.signs.push({at:89.8,h:{stop:1}});
    for(let i=1;i<=360;i++)tick([car],players,track,i*dt);
    if(lock==='bridge')assert.ok(Math.abs(car.x-2)>.5);
    else{
      assert.ok(Math.hypot(car.x-2,car.z-90)<.02,lock);
      assert.ok(car.body);
    }
    players.length=0;
    path.signs.length=0;
    track.reports=null;
    for(let i=1;i<=1200;i++)tick([car],players,track,23+i*dt);
    assert.ok(!car.body&&car.z>125,lock);
  }
});

test('a player approaching during a reverse manoeuvre cancels the input until clear',()=>{
  for(const direction of [1,-1]){
    const {track,path}=straight();
    const car=spun(npc(path,1,90),2,90,1.1);
    let i=0;
    while(i<180&&car.body.speed>-.5)tick([car],[],track,++i*dt);
    assert.ok(car.body.recovery?.reverseRequest&&car.body.speed<-.4);
    const player={id:-1,seat:0,x:-1,y:0,z:78,speed:direction*10,fx:0,fz:direction,halfLength:2.3,halfWidth:1};
    const {x,z}=car;
    for(let j=0;j<60;j++){
      tick([car],[player],track,++i*dt);
      assert.ok(!car.body.recovery);
    }
    assert.ok(Math.hypot(car.x-x,car.z-z)<.25&&car.speed<.05);
    for(let j=0;j<1200&&car.body;j++)tick([car],[],track,++i*dt);
    assert.ok(!car.body);
  }
});
