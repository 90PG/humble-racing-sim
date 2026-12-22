import test from 'node:test';
import assert from 'node:assert/strict';
import {GameContext, drivingAssists} from '../src/js/application/runtime.mjs';

const sim=new GameContext().simulation, sp=sim.CAR_SPECS.focusrs;

test('Focus RS Drift temporarily overrides ESC and TC only for the manual RS',()=>{
  const settings=Object.freeze({esc:3,tc:2,abs:false});
  const car=sim.planCar(sp), normal={manual:true,esc:3,tc:2,abs:false};
  assert.deepEqual(drivingAssists(settings,true,car),normal);
  car.rsDrift=true;
  assert.deepEqual(drivingAssists(settings,true,car),{manual:true,rsDrift:true,esc:1,tc:0,abs:false});
  assert.deepEqual(drivingAssists(settings,false,car),drivingAssists(settings,false));
  assert.deepEqual(drivingAssists(settings,true,{rsDrift:true,spec:{id:'gr86'}}),normal);
  car.rsDrift=false;
  assert.deepEqual(drivingAssists(settings,true,car),normal);
});

// Start in second at 60 km/h. No handbrake or artificial yaw input.
function corner(surface,direction,drift,recover=false){
  const car=sim.planCar(sp), wheels=sim.vehicleWheels(sp,()=>surface);
  car.speed=60/3.6;
  car.wheelOmega.fill(car.speed/sp.wheelR);
  car.gear=2;
  car.rsDrift=drift;
  const opts={...drivingAssists({esc:2,tc:2,abs:true},true,car),optimalTyres:true};
  let peak=0,slip=0,tc=0,esc=0;
  for(let i=0;i<120;i++){
    const counter=recover&&i>=36;
    const input={throttle:counter?.25:1,steer:direction*(counter?-.25:.8),brake:0,handbrake:false,digitalSteer:false};
    sim.stepVehicleMotion(car,input,wheels,surface,1/60,opts);
    slip=Math.atan2(car.lateral-car.yawRate*sp.wheelbase*sp.wdF,car.speed)*180/Math.PI;
    peak=Math.max(peak,-direction*slip);
    tc=Math.max(tc,car.tcCut);
    esc=Math.max(esc,car.escCut);
  }
  return {peak,slip,tc,esc};
}

for(const direction of [-1,1]){
  test('RS Drift increases power oversteer and retains late ESC, steer '+direction,()=>{
    const normal=corner('tarmac',direction,false), drift=corner('tarmac',direction,true);
    assert.ok(drift.peak>15&&drift.peak<35&&drift.peak>2*normal.peak);
    assert.ok(normal.tc>0&&drift.tc===0);
    assert.ok(drift.esc>0);
  });
  for(const surface of ['tarmac','wet']){
    test('RS Drift can recover with countersteer on '+surface+', steer '+direction,()=>{
      const {peak,slip}=corner(surface,direction,true,true);
      assert.ok(peak>10&&Math.abs(slip)<5);
    });
  }
}
