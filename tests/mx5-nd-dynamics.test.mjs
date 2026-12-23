import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameContext} from '../src/js/application/runtime.mjs';
const sim=new GameContext().simulation;
function run(id,steer=.065,patch={}){
 const sp={...sim.CAR_SPECS[id],...patch},car=sim.planCar(sp),w=sim.vehicleWheels(sp,()=>'tarmac');
 car.speed=20;car.gear=3;car.wheelOmega.fill(20/sp.wheelR);
 const trace=[];
 for(let i=0;i<120;i++){
  sim.stepVehicleMotion(car,{steer:i<60?steer:0,throttle:i<18?.45:0,brake:0,handbrake:false},w,'tarmac',1/60,{optimalTyres:true});
  trace.push({pedal:car.pedal,steer:car.steerAngle,roll:car.roll,ay:car.loadAy,speed:car.speed});
 }
 return trace;
}

// 72 km/h，三挡，固定转向一秒。前 300 ms 给 45% 油门，随后收油。
for(const [early,late] of [['nd215','nd315'],['nd220','nd320'],['nd220','nd']]){
 test(late+' responds earlier to throttle, lift and steering',()=>{
  const a=run(early),b=run(late);
  assert.ok(b[4].pedal>a[4].pedal && b[20].pedal<a[20].pedal);
  assert.ok(b[4].steer>a[4].steer && b[64].steer<a[64].steer);
  assert.ok(Math.abs(b[55].steer-a[55].steer)<1e-9);
 });
 test(late+' KPC reduces roll per lateral acceleration on both sides',()=>{
  for(const input of [-.065,.065]){
   const on=run(late,input)[55],off=run(late,input,{kpcMaxN:0})[55];
   assert.ok(on.speed<off.speed && Math.abs(on.ay)>5);
   assert.ok(Math.abs(on.roll/on.ay)<Math.abs(off.roll/off.ay));
  }
  assert.deepEqual(run(late,0),run(late,0,{kpcMaxN:0}));
 });
}
function bump(patch){
 const sp={...sim.CAR_SPECS.nd,...patch},car=sim.planCar(sp),w=sim.vehicleWheels(sp,()=>'tarmac');
 car.speed=20;car.gear=3;car.wheelOmega.fill(20/sp.wheelR);
 let peak=0;
 const ground=(x,z)=>({h:z>4&&z<6?.025*Math.sin((z-4)*Math.PI/2)**2:0,nx:0,ny:1,nz:0});
 for(let i=0;i<144;i++){
  sim.stepVehicleMotion(car,{steer:0,throttle:0,brake:0,handbrake:false},w,'tarmac',1/240,{optimalTyres:true},1,null,ground);
  peak=Math.max(peak,Math.abs(car.rb.v[1]));
 }
 return peak;
}

test('MSR controls body roll while softening sharp bump response and resisting hot brake fade',()=>{
 const peak=id=>Math.max(...run(id).map(t=>Math.abs(t.roll)));
 assert.ok(peak('nd')<.9*peak('nd220'));
 assert.ok(bump({})<.9*bump({damperKnee:0}));
 const hot=id=>sim.brakeFadeNow({spec:sim.CAR_SPECS[id],brakeT:[600,380]});
 assert.ok(hot('nd')>hot('nd220'));
});

test('ND suspension kits replace and restore stock components',()=>{
 const g=new GameContext(),s=g.simulation;
 for(const id of ['nd215','nd315','nd']){
  const sp=s.CAR_SPECS[id];
  for(const level of [0,3,0]){
   g.settings.upgrades[id]={s:level};
   s.applySetup(id);
   if(id==='nd')assert.equal(!!sp.damperKnee,!level);
   else assert.equal(sp.arbR>0,!!level);
  }
 }
});

test('JDM 1.5 curves retain the Dynapack shoulders and both factory crank ratings',()=>{
 for(const [id,ps] of [['nd215',132],['nd315',136]]){
  const sp=sim.CAR_SPECS[id],nm=rpm=>sim.engineTorque(rpm,sp);
  const power=rpm=>nm(rpm)*rpm*Math.PI/30/735.49875;
  assert.equal(nm(4500),152);
  assert.ok(Math.abs(power(7000)-ps)<.01);
  // Below the torque peak the ratios are independent of the hub-to-crank scale.
  for(const [rpm,hub] of [[3000,57.4],[3250,61.3],[3750,75.4],[4000,79.3]]){
   assert.ok(Math.abs(power(rpm)/power(4500)-hub/90.8)<.001);
  }
  for(let rpm=750;rpm<=7500;rpm+=10){
   assert.ok(nm(rpm)<=152 && power(rpm)<ps+.01);
  }
 }
});

test('ND 2.0 follows Mazda Fig. 2 and holds MSR power near redline without raising its peak',()=>{
 const nm=(id,rpm)=>sim.engineTorque(rpm,sim.CAR_SPECS[id]);
 const kw=(id,rpm)=>nm(id,rpm)*rpm*Math.PI/30000;
 for(const id of ['nd220','nd320','nd']){
  assert.equal(nm(id,4000),205);
  assert.ok(Math.abs(kw(id,7000)-135)<1e-6);
  for(const [rpm,t] of [[1500,176],[2000,186],[3000,195],[5000,204],[6000,197],[6500,193]]){
   assert.ok(Math.abs(nm(id,rpm)-t)<.6);
  }
  for(let rpm=750;rpm<=7600;rpm+=5){
   assert.ok(nm(id,rpm)<=205 && kw(id,rpm)<=135.00001);
  }
 }
 assert.ok(Math.abs(kw('nd220',7200)-132)<.5);
 assert.ok(kw('nd',7500)>kw('nd220',7500));
});

test('NZ SP keeps standard 2.0 output and suspension with ND3 cornering aids',()=>{
 const {nd320:sp,nd220:limited,nd:msr}=sim.CAR_SPECS;
 assert.deepEqual(sp.torqueCurve,limited.torqueCurve);
 assert.notDeepEqual(sp.torqueCurve,msr.torqueCurve);
 assert.deepEqual(sp.diff,msr.diff);
 assert.notEqual(sp.diff.rear,msr.diff.rear);
 assert.equal(sp.suspK,limited.suspK);
 assert.equal(sp.suspD,limited.suspD);
 assert.ok(!sp.damperKnee && !sp.brakeFade && sp.caliperColor!==msr.caliperColor);
 const peak=id=>Math.max(...run(id).map(t=>Math.abs(t.roll)));
 assert.ok(peak('nd')<.9*peak('nd320'));
});

test('12R follows Mazda WOT Fig. 3 and keeps the shared Spirit Racing chassis',()=>{
 const {nd:msr,nd12r:r}=sim.CAR_SPECS;
 const nm=rpm=>sim.engineTorque(rpm,r);
 assert.ok(nm(3500)<nm(3000) && nm(3500)<sim.engineTorque(3500,msr));
 assert.equal(nm(4700),215);
 assert.ok(Math.abs(nm(7200)*7200*Math.PI/30000-147)<1e-6);
 for(let rpm=750;rpm<=7600;rpm+=5){
  assert.ok(nm(rpm)<=215 && nm(rpm)*rpm*Math.PI/30000<=147.0001);
 }
 assert.ok(run('nd12r')[4].pedal>run('nd')[4].pedal);
 for(const k of ['tyreProfile','suspK','suspD','damperKnee','diff','brakeFade','kpcMaxN','gears','final']){
  assert.deepEqual(r[k],msr[k],k);
 }
 assert.notEqual(r.diff.rear,msr.diff.rear);
});
