import test from 'node:test';
import assert from 'node:assert/strict';
import {GameContext} from '../src/js/application/runtime.mjs';

const sim=new GameContext().simulation;
const input={throttle:1,brake:0,steer:0,handbrake:false};
const assists={manual:true,esc:true,tc:true,abs:true,optimalTyres:true};

function standingRun(spec,hz){
  const car=sim.planCar(spec),wheels=sim.vehicleWheels(spec,()=>'tarmac');
  let zeroTo100;
  for(let frame=0;frame<16*hz;frame++){
    const speed=car.speed,z=car.position.z;
    sim.stepVehicleMotion(car,input,wheels,'tarmac',1/hz,assists);
    if(zeroTo100==null&&car.speed>=100/3.6){
      zeroTo100=(frame+(100/3.6-speed)/(car.speed-speed))/hz;
      assert.equal(car.gear,2);
    }
    if(car.position.z>=400)return {zeroTo100,metres400:(frame+(400-z)/(car.position.z-z))/hz};
  }
  assert.fail(spec.id+' did not finish the standing 400 m');
}

// Car Graphic road tests (see each model's README). Measure from rest, without rollout.
for(const [id,target400] of [['r32',13.2],['r34',13.1]]){
  test(id+' stock acceleration matches both road test intervals',()=>{
    const sp=sim.CAR_SPECS[id],result=standingRun(sp,60);
    assert.ok(Math.abs(result.zeroTo100-4.9)<.1,id+' 0–100 '+result.zeroTo100);
    assert.ok(Math.abs(result.metres400-target400)<.1,id+' 400 m '+result.metres400);
    for(const hz of [30,120]){
      const repeat=standingRun(sp,hz);
      for(const key of Object.keys(result))assert.ok(Math.abs(result[key]-repeat[key])<.002,key+' at '+hz+' Hz');
    }
  });

  test(id+' reflects engine inertia only through an engaged gear',()=>{
    const sp=sim.CAR_SPECS[id],car=sim.planCar(sp);
    car.pedal=1;
    for(const gear of [1,2,3]){
      const ratio=sim.totalGearRatio(sp,gear),speed=6000*Math.PI*sp.wheelR/(30*ratio);
      car.gear=gear;
      car.wheelOmega.fill(speed/sp.wheelR);
      sim.stepPowertrain(car,input,speed,1/240);
      assert.equal(car.gear,gear);
      assert.ok(Math.abs(car.reflectedInertia-sp.engineInertia*ratio**2/4)<1e-12);
    }
    car.shiftT=sp.shiftTime;
    sim.stepPowertrain(car,input,car.wheelOmega[0]*sp.wheelR,1/240);
    assert.equal(car.reflectedInertia,0);
    car.shiftT=0;
    car.gear=1;
    car.wheelOmega.fill(0);
    sim.stepPowertrain(car,input,0,1/240);
    assert.equal(car.reflectedInertia,0);
  });
}
