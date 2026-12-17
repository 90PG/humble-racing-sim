import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {GameContext} from '../src/js/application/runtime.mjs';
import {riderSteer} from '../src/js/simulation/vehicle-dynamics/motorcycles.mjs';
import {trackTrailer,trailers,tailReach} from '../src/js/simulation/vehicle-dynamics/articulation.mjs';
import {trafficBodyContacts} from '../src/js/simulation/collision-system/traffic-body.mjs';
import {rearObstructed} from '../src/js/application/driver/roam-motion.mjs';
import {collideCarPair,footprintContact} from '../src/js/simulation/collision-system/car-pair.mjs';
import {trafficModelFor,npcSpeedCaps} from '../src/js/world/road-network/traffic.mjs';
import {advanceTraffic} from '../src/js/world/road-network/traffic-control.mjs';
import {trafficPose} from '../src/js/world/road-network/traffic-route.mjs';

const sim=new GameContext().simulation;
const bikes=['sv650','gsxr750','vstrom650','mt03','monkey125','mc22','r1','cf450sr','zx820rr'];
const opts={manual:true,abs:true,tc:2,esc:2,optimalTyres:true};

function drive(id,speed=0,surface='tarmac'){
  const sp=sim.CAR_SPECS[id],car=sim.planCar(sp);
  car.speed=speed;
  car.wheelOmega.fill(speed/sp.wheelR);
  const wheels=sim.vehicleWheels(sp,()=>surface);
  function step(ticks,controls){
    for(let i=0;i<ticks;i++){
      sim.stepVehicleMotion(car,{throttle:0,brake:0,steer:0,reverseRequest:false,...controls},
        wheels,surface,sim.FIXED_DT,opts);
      assert.ok(Number.isFinite(car.speed+car.pitch+car.roll+car.yawRate),id);
    }
    return car;
  }
  return {car,step,wheels};
}

test('stock engines reach rated torque and power at the published speeds with the rider on board',()=>{
  for(const [id,kerb,gears,nm,torqueRpm,kw,powerRpm] of [
    ['mt03',166,6,30,9000,31,10750],
    ['monkey125',104,5,11,5500,6.9,6750],
    ['mc22',157,6,23.5,11500,32.8,14500],
    ['r1',201,6,113,11500,147,13500],
    ['cf450sr',170,6,40,7750,38,9500],
    ['zx820rr',193,6,80,9500,99,12000]
  ]){
    const sp=sim.CAR_SPECS[id];
    assert.equal(sp.mass,kerb+75,id);
    assert.equal(sp.gears.length,gears,id);
    assert.equal(sim.engineTorque(torqueRpm,sp),nm,id);
    let peak=0,at=0;
    for(let rpm=sp.idleRpm;rpm<=sp.redline;rpm+=5){
      const torque=sim.engineTorque(rpm,sp);
      assert.ok(torque<=nm&&torque>0,id);
      const power=torque*rpm*Math.PI/30000;
      if(power>peak){peak=power;at=rpm}
    }
    assert.equal(at,powerRpm,id);
    assert.ok(Math.abs(peak-kw)<.01,id);
    const {step}=drive(id);
    const bike=step(240*45,{throttle:1});
    assert.equal(bike.gear,gears,id);
    assert.ok(bike.speed>.87*sp.topSpeed&&bike.speed<1.05*sp.topSpeed,id+' '+bike.speed);
  }
});

test('single-track machines countersteer, bank into the turn and return upright',()=>{
  for(const id of bikes){
    const {step,wheels}=drive(id,18);
    assert.equal(wheels.length,2);
    assert.ok(wheels[0].front&&!wheels[1].front&&wheels.every(w=>w.x===0));
    const input={steer:.52,throttle:.24};
    assert.ok(step(12,input).steerAngle<0,id+' initial countersteer');
    const v=step(600,input);
    assert.ok(v.yawRate>0&&v.steerAngle>0&&v.roll<-.25,id);
    assert.ok(Math.abs(Math.tan(-v.roll)-v.speed*v.yawRate/9.81)<.12,id+' balanced lean');
    const dry=Math.abs(v.roll);
    assert.ok(Math.abs(step(510,{}).roll)<.035,id+' upright');
    const wet=drive(id,18,'wet').step(612,input);
    assert.ok(Math.abs(wet.roll)<dry-.035,id+' reduced bank on wet pavement');
    const mirror=drive(id,18).step(612,{...input,steer:-.52});
    assert.ok(Math.abs(mirror.roll-dry)<.002,id+' symmetric steering');
  }
});

test('front load rises under braking, wet stopping takes longer, bikes can only walk backwards',()=>{
  for(const id of bikes){
    function stop(surface){
      const {step,car}=drive(id,24,surface);
      step(96,{brake:1});
      assert.ok(car.rb.frontLoad>car.rb.rearLoad&&car.pitch>0,id);
      step(1450,{brake:1});
      assert.ok(Math.abs(car.speed)<.05&&Math.abs(car.pitch)<.04,id);
      return car.position.z;
    }
    const dry=stop('tarmac'),wet=stop('wet');
    assert.ok(dry>19&&dry<40&&wet>dry*1.08,id+' dry '+dry+' wet '+wet);
    const launch=drive(id).step(280,{throttle:1});
    assert.ok(launch.speed>(id==='monkey125'?2:4)&&launch.rb.frontLoad<launch.rb.rearLoad,id);
    const pushed=drive(id).step(840,{brake:1,reverseRequest:true});
    assert.ok(pushed.speed<-.4&&pushed.speed>=-1.45,id+' backing '+pushed.speed);
  }
});

test('kingpin stays attached, bogie cuts inside, reversing increases the fold and teleport straightens it',()=>{
  for(const rig of Object.values(trailers)){
    const turn=theta=>[22*(1-Math.cos(theta)),22*Math.sin(theta),theta];
    let t=trackTrailer(null,rig,0,0,0);
    for(let i=1;i<=150;i++)t=trackTrailer(t,rig,...turn(i/100));
    assert.ok(t.yaw>0&&t.yaw<1.3);
    assert.ok(Math.hypot(t.px-t.fx*rig.bogie-22,t.pz-t.fz*rig.bogie)<21);
    const [x,z,yaw]=turn(1.5),vx=Math.sin(yaw),vz=Math.cos(yaw);
    assert.ok(Math.hypot(t.px-x-vx*rig.hitch,t.pz-z-vz*rig.hitch)<1e-6);
    const reversed=trackTrailer(t,rig,x-2*vx,z-2*vz,yaw);
    assert.ok(reversed.travel<t.travel&&reversed.yaw<t.yaw);
    const forward=trackTrailer(t,rig,x+2*vx,z+2*vz,yaw);
    assert.ok(forward.yaw>t.yaw);
    assert.ok(Math.abs(trackTrailer(t,rig,300,400,-.25).yaw+.25)<1e-6);
  }
});

test('the player can turn and reverse a combination, then reset without the previous trailer yaw',()=>{
  for(const id of Object.keys(trailers)){
    const {car,step}=drive(id,5);
    step(268,{steer:.7,throttle:.26});
    assert.ok(car.yaw>car.trailer.yaw+.1);
    const traveled=car.trailer.travel;
    step(1320,{brake:.6,reverseRequest:true});
    assert.ok(car.speed<0&&car.trailer.travel<traveled);
    sim.resetPowertrain(car);
    assert.equal(car.trailer,null);
    step(1,{});
    assert.ok(Math.abs(car.yaw-car.trailer.yaw)<1e-6);
  }
});

test('a rear-end hit on the trailer activates the truck body well beyond cab range',()=>{
  for(const [type,rig] of Object.entries(trailers)){
    const truck={type,x:0,y:0,z:0,fx:0,fz:1,yaw:0,pitch:0,speed:0,edge:{from:0},
      rearLength:tailReach(rig),halfLength:3.3,halfWidth:1.25,trailer:trackTrailer(null,rig,0,0,0)};
    const {car}=drive('e90',12);
    car.position.z=-truck.rearLength-1.72;
    car.position.y=0;car.impactSpeed=0;
    sim.ensureRb(car);
    assert.ok(footprintContact(truck,{x:0,z:car.position.z,fx:0,fz:1,halfLength:2,halfWidth:1}));
    const tick=trafficBodyContacts(car,[truck],sim,()=>{throw Error('unexpected second tick')});
    tick();
    assert.ok(truck.body&&truck.body.spec===sim.SPEC_BASE[type]);
    assert.ok(car.impactSpeed>8&&car.rb.v[2]<10,type);
  }
});

test('a bent trailer occupies its own lane footprint, leaving the extension of the cab clear',()=>{
  const rig=trailers.fv2653,t=trackTrailer(null,rig,0,0,0);
  const tractor={x:0,z:0,fx:0,fz:1,halfLength:3.3,halfWidth:1.25,rearLength:tailReach(rig),
    trailer:trackTrailer({...t,yaw:1.16},rig,0,0,0)};
  const other={x:0,z:-10,fx:0,fz:1,halfLength:1.9,halfWidth:.91};
  assert.ok(!footprintContact(tractor,other));
  assert.ok(footprintContact(tractor,{...other,x:-8,z:-5}));
});

test('heavy freight uses arterials, and a lane driver stops behind the trailer',()=>{
  const highway=new Set();
  for(let i=0;i<5000;i++){
    const u=(i+.5)/5000;
    highway.add(trafficModelFor(u,{rank:2},3).type);
    assert.ok(!trailers[trafficModelFor(u,{rank:7},4).type]);
  }
  for(const type of [...bikes,...Object.keys(trailers)])assert.ok(highway.has(type));
  for(const type of Object.keys(trailers))assert.equal(npcSpeedCaps[type],90);
  const edge={from:0,to:1,limit:90,road:{rank:2},start:0,end:120};
  const path={points:[0,60,120].map(at=>({x:0,y:0,z:at,at,edge,cap:25})),length:120,
    edges:[edge],nodes:[],changes:[],signals:[],signs:[]};
  const follower={type:'e90',id:1,path,at:10,ptr:0,pace:1,speed:10,still:0,halfLength:2.26,halfWidth:.91};
  trafficPose(follower);
  const rig=trailers.fv2653;
  const player={x:0,y:0,z:57,fx:0,fz:1,halfLength:3.3,halfWidth:1.25,speed:0,
    rearLength:tailReach(rig),trailer:trackTrailer(null,rig,0,57,0)};
  for(let i=0;i<240;i++)advanceTraffic([follower],player,{},i*.05,.05);
  const gap=player.z-player.rearLength-follower.z-follower.halfLength;
  assert.ok(gap>1&&gap<3&&follower.speed<.1,'rear clearance '+gap);
});

test('reversing clearance and race impacts include the far end of the semitrailer',()=>{
  for(const [id,rig] of Object.entries(trailers)){
    const truck=drive(id).step(1,{}),z=-tailReach(rig);
    const npc={x:0,z:z-4,y:0,fx:0,fz:1,speed:0,halfLength:2,halfWidth:.9};
    assert.equal(rearObstructed(truck,[npc]),true);
    assert.equal(rearObstructed(truck,[{...npc,x:4}]),false);
    assert.equal(rearObstructed(truck,[{...npc,y:5}]),false);
    const {car}=drive('e90',12);
    car.position.z=z-1.7;
    sim.ensureRb(car);
    collideCarPair(car,truck,sim.bodyContactPoints);
    assert.ok(car.impactSpeed>8&&car.rb.v[2]<10,id);
  }
});

test('unloaded bus termini cannot starve ordinary vehicle trips and can register later',()=>{
  const src=readFileSync(new URL('../src/js/application/driver/461-traffic.js',import.meta.url),'utf8');
  const feed=vm.runInNewContext(src+'\ntrafficAddresses',{
    RallyRuntime:{BUS_LINES:[{ends:['Depot','Harbour']}]},
    nationReadAddrStreet:(_,entry)=>entry[1]
  });
  const pack={streets:[['Depot',[],0,10],['Main Road',[{x:4,z:9},{x:3,z:8}],0,7]]};
  const read=feed({resident:[1],addrPacks:new Map([[1,pack]])});
  const visits=[];
  read(5,p=>{visits.push(p.street);return p.street!=='Depot'});
  assert.deepEqual(visits,['Depot','Main Road','Main Road']);
  let registered=0;
  for(let i=0;i<3;i++)read(4,p=>{if(p.street==='Depot')registered++;return true});
  assert.equal(registered,1);
});

test('hanging off stands the bike up, hanging out leans it further, cornering direction unchanged',()=>{
  const base=drive('r1',18),hang=drive('r1',18),out=drive('r1',18);
  const input={steer:.52,throttle:.24};
  const plain=base.step(612,input);
  const rider=hang.step(612,{...input,lean:{x:.9,y:0}});
  const wide=out.step(612,{...input,lean:{x:-.9,y:0}});
  // 同一转向输入：挂内=车体更直立（组合质心内移抬高平衡），挂外=压得更低，方向不可颠倒。
  assert.ok(Math.abs(rider.roll)<Math.abs(plain.roll)-.03,'hang off stands the bike up');
  assert.ok(Math.abs(wide.roll)>Math.abs(plain.roll)+.03,'hanging out leans the bike further');
  // 三种姿态都还在同向过弯（左弯 roll<0、yaw>0），挂出不是翻转也不是丢线失控。
  for(const c of [plain,rider,wide])assert.ok(c.roll<-.2&&c.yawRate>.15,'still cornering');
  // 未配重的倾角平衡不受影响（回归保护）。
  assert.ok(Math.abs(Math.tan(-plain.roll)-plain.speed*plain.yawRate/9.81)<.12,'stock balance unchanged');
});

test('rider aid levels cap the target lean and compress it when the rear slides',()=>{
  // 全部挂上满幅配重（leanX=1）：目标倾角=−期望值+riderLeanX·hang，量测里剥掉配重偏移
  // （|targetRoll|+hang）即纯软上限/护栏口径，街机自动骑手不参与。
  const mk=level=>({spec:{bike:{lean:55},wheelbase:1.4,maxSteer:.49,wdF:.53,cgHeight:.57,mass:276},
    rb:{bank:0,w:[0,0,0],targetRoll:0},yawRate:0,steerAngle:0,leanAssist:level,riderLean:{x:1,y:0}});
  const hang=.24*75/(276*.57),caps=[0,1,2,3].map(mk);
  for(const car of caps)riderSteer(car,1,25,0,1.2,true,1/240);
  const limits=caps.map(car=>Math.abs(car.rb.targetRoll)+hang);
  assert.ok(Math.abs(limits[3]/limits[0]-.87)<.02,'arcade soft cap at 87%');
  assert.ok(limits[2]<limits[0]&&limits[1]<limits[0],'standard/low stay under the real limit');
  // 后轮侧偏 13°（speed 25 · lateral 6）：真实档不干预，标准档把目标倾角压向直立（滑移护栏）。
  const clean=[0,1,2,3].map(mk),slid=[0,1,2,3].map(mk);
  for(const car of clean)riderSteer(car,.9,25,0,1.2,true,1/240);
  for(const car of slid)riderSteer(car,.9,25,6,1.2,true,1/240);
  const base=clean.map(car=>Math.abs(car.rb.targetRoll)+hang),guard=slid.map(car=>Math.abs(car.rb.targetRoll)+hang);
  assert.ok(Math.abs(guard[0]-base[0])<.01,'real level never intervenes');
  assert.ok(guard[2]<base[2]*.9,'standard guard compresses the target lean');
  assert.ok(guard[3]<guard[2],'arcade guard is stronger');
});

test('rider movement preserves the line, shifts axle load and clears when input stops',()=>{
  for(const id of bikes){
    const straight=drive(id,18);
    const v=straight.step(612,{throttle:.24,lean:{x:1,y:0}});
    assert.ok(Math.abs(v.yawRate)<.01,id+' no persistent opposite turn');
    straight.step(1,{});
    assert.equal(v.rb.riderLeanX,0,id+' no stale lateral input');
    const loads=[-1,0,1].map(y=>{
      const {rb}=drive(id,18).step(240,{lean:{x:0,y}});
      return rb.frontLoad/(rb.frontLoad+rb.rearLoad);
    });
    assert.ok(loads[0]<loads[1]&&loads[1]<loads[2],id+' forward shift loads front');
    for(const surface of ['tarmac','wet']){
      const [outside,neutral,inside]=[-1,0,1].map(x=>
        drive(id,18,surface).step(612,{steer:.52,throttle:.24,lean:{x,y:0}}));
      assert.ok(outside.roll<neutral.roll&&neutral.roll<inside.roll,id+' '+surface);
      for(const rider of [outside,inside]){
        assert.ok(Math.abs(rider.yawRate-neutral.yawRate)<.02,id+' '+surface+' holds turn');
      }
    }
  }
  const accel=y=>drive('r1',18).step(612,{throttle:1,lean:{x:0,y}}).speed;
  assert.ok(accel(1)>accel(-1),'forward shift allows more drive before wheelie control');
});

import {stepDigitalDriving} from '../src/js/simulation/math.mjs';

test('manual bikes build lean progressively at speed, reverse with inertia and self-center sooner',()=>{
  function replay(id,kmh,reverse,side){
    const {car,step}=drive(id,kmh/3.6),dt=sim.FIXED_DT,key={steer:0,throttle:0};
    let entry,transition,sign;
    for(let i=0;i<2.4/dt;i++){
      const t=i*dt;
      stepDigitalDriving(key,t<1?side:reverse?-side:0,0,dt,true);
      step(1,{steer:key.steer,throttle:.24,digitalSteer:true});
      const angle=car.roll*180/Math.PI;
      if(t<1&&Math.abs(angle)>20){
        entry??=t+dt;
        sign??=Math.sign(angle);
      }
      if(t>=1&&(reverse?angle*sign < -20:Math.abs(angle)<3))transition??=t+dt-1;
    }
    assert.ok(entry&&transition&&transition<1.3,id);
    if(!reverse)assert.ok(Math.abs(car.roll)<.01,id);
    return {entry,transition,sign};
  }
  for(const id of ['r1','sv650']){
    const slow=replay(id,40,false,1),fast=replay(id,120,false,1);
    assert.ok(fast.entry>slow.entry+.03&&fast.transition<slow.transition-.03,id);
    const left=replay(id,120,true,1),right=replay(id,120,true,-1);
    assert.equal(left.sign,-right.sign);
    assert.ok(Math.abs(left.transition-right.transition)<.02);
    assert.ok(left.transition>replay(id,40,true,1).transition+.04,id);
  }
});
