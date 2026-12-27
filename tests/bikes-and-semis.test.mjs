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

test('front load rises under braking, wet stopping takes longer, bikes brake to rest and launch from rollback',()=>{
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
    const bike=drive(id);
    const held=bike.step(Math.floor(.5/sim.FIXED_DT),{brake:1,reverseRequest:true});
    assert.ok(Math.abs(held.speed)<.05&&!held.reverseGear&&held.gear===0,id);
    const walking=bike.step(840,{brake:1,reverseRequest:true});
    assert.ok(walking.speed<-.4&&walking.speed>=-1.45&&!walking.reverseGear&&walking.gear===0,id);
    assert.equal(bike.step(1,{throttle:1}).gear,1,id);
    const rollback=drive(id,-8/3.6);
    assert.equal(rollback.step(1,{}).gear,0,id);
    assert.equal(rollback.step(1,{throttle:1}).gear,1,id);
    assert.ok(rollback.step(280,{throttle:1}).speed>0,id+' rollback '+rollback.car.speed);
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

test('motorcycle aid caps lean, eases a slide and yields to manual weight shifts',()=>{
  const sample=(lateral,x=0)=>{
    const car={spec:{bike:{lean:55},wheelbase:1.4,maxSteer:.49,wdF:.53,cgHeight:.57,mass:276},
      rb:{bank:0,w:[0,0,0]},yawRate:0,steerAngle:0,motoAid:true,riderLean:{x}};
    riderSteer(car,1,25,lateral,1.2,true,1/240);
    return car.rb;
  };
  const clean=sample(0);
  assert.equal(clean.riderLeanX,.45);
  assert.ok(Math.abs(clean.targetRoll-.45*.24*75/(276*.57)+.87*Math.atan(1.2*.97))<1e-8);
  assert.ok(Math.abs(sample(6).targetRoll)<Math.abs(clean.targetRoll));
  assert.equal(sample(0,-.6).riderLeanX,-.6);
});

test('legacy rider levels cannot reduce lean or move the rider during a slide',()=>{
  for(const level of [undefined,0,1,2,3]){
    const car={spec:{bike:{lean:55},wheelbase:1.4,maxSteer:.49,wdF:.53,cgHeight:.57,mass:276},
      rb:{bank:0,w:[0,0,0]},yawRate:0,steerAngle:0,leanAssist:level};
    riderSteer(car,1,25,6,1.2,true,1/240);
    assert.equal(car.rb.riderLeanX,0);
    assert.ok(Math.abs(car.rb.targetRoll+Math.atan(1.2*.97))<1e-8);
  }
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

test('a 100 ms key tap changes the actual line promptly and settles after release',()=>{
  for(const id of bikes)for(const speed of [16.67,28]){
    const {step,car}=drive(id,speed);
    step(48,{});
    step(24,{steer:1,digitalSteer:true});
    const heading=()=>Math.atan2(car.rb.v[0],car.rb.v[2]);
    assert.ok(heading()>.001&&car.roll<0,id+' starts cornering while key is down');
    step(24,{digitalSteer:true});
    assert.ok(car.yaw>.002&&heading()>.003,id+' bars follow into the turn');
    step(144,{digitalSteer:true});
    assert.ok(car.yaw>0&&car.yaw<.09&&Math.abs(car.roll)<.02,id+' settled trim');
  }
});

test('trail braking preserves a modest steering request and limits deep lean under heavy braking',()=>{
  const bank=(steer,brake)=>{
    const {car,step}=drive('sv650',22);
    step(120,{steer,digitalSteer:false});
    step(1,{steer,brake,digitalSteer:false});
    return -car.rb.targetRoll;
  };
  assert.ok(Math.abs(bank(.45,.15)-bank(.45,0))<1e-6);
  assert.ok(bank(1,1)<bank(1,0)-.1);
  assert.ok(bank(1,1)>0);
});

test('manual bikes build lean progressively at speed, reverse with inertia and self-center sooner',()=>{
  function replay(id,kmh,reverse,side){
    const {car,step}=drive(id,kmh/3.6),dt=sim.FIXED_DT;
    let entry,transition,sign;
    for(let i=0;i<2.4/dt;i++){
      const t=i*dt;
      const steer=t<1?side:reverse?-side:0;
      step(1,{steer,throttle:.24,digitalSteer:true});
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

test('full-throttle motorcycle reversals keep tyre contact and follow both turns',()=>{
  for(const id of bikes)for(const motoAid of [false,true]){
    const {car,step}=drive(id,12);
    for(const steer of [1,-1,1,-1]){
      for(let i=0;i<180;i++){
        step(1,{throttle:1,steer,motoAid,digitalSteer:true,digitalThrottle:true});
        assert.ok(car.rb.frontLoad+car.rb.rearLoad>0,id+' airborne');
        assert.ok(Math.abs(car.roll)<Math.PI/3,id+' excessive bank');
      }
      assert.ok(car.yawRate*steer>0&&car.roll*steer<0,id+' follows steering');
    }
    step(300,{});
    assert.ok(Math.abs(car.roll)<.02,id+' settles upright');
  }
});

test('front braking stands a manual bike up progressively and the same input restores the lean',()=>{
  function bend(id,steer,brake){
    const {car,step}=drive(id,22);
    step(480,{steer,throttle:.24});
    const initial=car.roll;
    const heading=()=>Math.atan2(car.rb.v[0],car.rb.v[2]);
    step(60,{steer,brake});
    const start=heading();
    let distance=0;
    for(let i=0;i<60;i++){
      step(1,{steer,brake});
      distance+=Math.hypot(car.rb.v[0],car.rb.v[2])*sim.FIXED_DT;
    }
    const radius=distance/Math.abs(heading()-start);
    const bank=car.roll,offset=car.rb.forkOffset;
    assert.ok(car.yawRate*steer>0,id+' remains in the bend');
    step(360,{steer});
    assert.ok(Math.abs(car.rb.forkOffset)<1e-5,id+' fork settles');
    assert.ok(Math.abs(car.roll-initial)<.025,id+' resumes lean');
    return {bank,radius,offset};
  }
  for(const id of bikes){
    const light=bend(id,.65,.15),firm=bend(id,.65,.6),mirror=bend(id,-.65,.6);
    assert.ok(firm.bank>light.bank+.045&&firm.bank<-.2,id+' partial stand-up');
    assert.ok(firm.offset>light.offset&&mirror.offset<0,id+' bars turn inward');
    assert.ok(Math.abs(mirror.bank+firm.bank)<.002,id+' symmetric roll');
    assert.ok(Math.abs(mirror.radius-firm.radius)<.05,id+' symmetric path');
  }
  const coast=bend('sv650',.65,0),medium=bend('sv650',.65,.3),hard=bend('sv650',.65,1);
  assert.ok(coast.bank<medium.bank&&medium.bank<hard.bank);
  assert.ok(hard.radius>coast.radius*1.08,'hard braking widens the actual path despite slowing');
});

test('straight braking and rear-only braking do not excite front brake steer',()=>{
  for(const controls of [{brake:1,steer:0},{handbrake:true,steer:.55}]){
    const {car,step}=drive('sv650',18);
    step(300,{steer:controls.steer,throttle:.2});
    step(60,controls);
    assert.equal(car.rb.forkOffset,0);
    if(!controls.steer)assert.equal(car.roll,0);
  }
});

test('stock rake, trail and rotating assemblies differentiate manual turn-in at 72 km/h',()=>{
  const entry={};
  for(const [id,rake,trail] of [
    ['sv650',25,106],['gsxr750',23.5,97],['vstrom650',26,110],
    ['mt03',25,95],['monkey125',25,82],['mc22',24,89],
    ['r1',24,102],['cf450sr',24.5,95],['zx820rr',24.6,104.2]
  ]){
    const {car,step}=drive(id,20);
    const s=car.spec.bike.steering;
    assert.equal(s.rakeDeg,rake);
    assert.equal(s.trailMm,trail);
    assert.ok(Math.abs(s.normalTrail-trail*.001*Math.cos(rake*Math.PI/180))<1e-8);
    assert.ok(s.frontSpin>.2&&s.frontSpin<.8&&s.rearSpin>s.frontSpin,id+' wheel inertias');
    assert.ok(s.steerInertia>.2&&s.steerInertia<.6,id+' steering inertia');
    step(48,{});
    for(let i=1;i<=240;i++){
      step(1,{steer:1,digitalSteer:true,motoAid:false});
      if(-car.roll>Math.PI/9){entry[id]=i*sim.FIXED_DT;break}
    }
    assert.ok(entry[id]>0&&entry[id]<.45,id+' reaches 20 degrees');
  }
  const steering=id=>sim.CAR_SPECS[id].bike.steering;
  assert.ok(steering('r1').frontSpin<steering('zx820rr').frontSpin,'lighter rim at equal tyre size');
  assert.ok(steering('monkey125').steerInertia<steering('mt03').steerInertia);
  assert.ok(entry.mc22<entry.mt03&&entry.gsxr750<entry.sv650&&entry.sv650<entry.vstrom650);
});

test('manual wet brake release and reversal avoid a spin across road speeds',()=>{
  for(const id of bikes)for(const speed of [10,18,32,50]){
    const {car,step}=drive(id,speed,'wet');
    let pedal=0;
    for(let i=0;i<240;i++){
      pedal=sim.stepBrakePressure(pedal,i>=60&&i<96?1:0,1/60);
      step(4,{steer:i<60?1:-1,brake:pedal,throttle:i<60?.2:0,motoAid:false});
      assert.ok(Math.abs(car.roll)<1.05&&Math.abs(car.pitch)<.75&&car.speed>=-1,id+' '+speed);
    }
  }
});

test('the motorcycle rear pedal builds pressure, keeps rolling with ABS and releases independently',()=>{
  for(const id of bikes)for(const surface of ['tarmac','wet']){
    const {car,step}=drive(id,22,surface);
    const steer=.48,braking={steer,handbrake:true};
    step(240,{steer,throttle:.24});
    const start=car.speed,bank=car.roll;
    step(12,braking);
    assert.ok(car.rb.rearPedal>.25&&car.rb.rearPedal<.5,id);
    for(let i=0;i<200;i++){
      step(1,braking);
      assert.ok(car.wheelOmega[2]*car.spec.wheelR>car.speed*.55,id+' rolling');
    }
    assert.ok(car.rb.rearPedal>.98&&car.speed<start-1,id+' rear braking');
    assert.ok(Math.abs(car.roll-bank)<.06&&car.yawRate>0,id+' holds line');
    assert.equal(car.rb.forkOffset,0);
    step(96,{steer});
    assert.equal(car.rb.rearPedal,0);
  }
});

test('rider motion has inertia, follows aid and affects drag when tucked',()=>{
  const {car,step}=drive('sv650',20);
  step(12,{lean:{x:1,y:1}});
  assert.ok(car.rb.bodyX>0&&car.rb.bodyX<.6&&car.rb.bodyY>0&&car.rb.bodyY<.6);
  step(1,{lean:{x:-1,y:-1}});
  assert.ok(car.rb.bodyX>0&&car.rb.bodyY>0);
  step(300,{});
  assert.equal(car.rb.bodyX,0);
  assert.equal(car.rb.bodyY,0);
  step(240,{steer:.6,motoAid:true});
  assert.ok(Math.abs(car.rb.bodyX-.27)<.001);
  const coast=y=>drive('r1',45).step(360,{lean:{x:0,y}}).speed;
  assert.ok(coast(1)>coast(-1)+.2);
});

test('walking turns lean into the bend and analogue trim retains full travel',()=>{
  for(const id of bikes){
    const c=drive(id,3).step(72,{steer:.65,throttle:.12});
    assert.ok(c.steerAngle>0&&c.yawRate>0&&c.roll<0&&c.roll>-.26,id);
    const lean=(steer,digitalSteer)=>drive(id,20).step(300,{steer,digitalSteer,throttle:.2}).rb.targetRoll;
    assert.ok(Math.abs(lean(.3,false))<.9*Math.abs(lean(.3,true)),id);
    assert.ok(Math.abs(lean(1,false)-lean(1,true))<.001,id);
  }
});
