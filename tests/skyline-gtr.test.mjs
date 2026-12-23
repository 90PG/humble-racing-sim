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

// Approximate readings from the stock traces in reference/gt-r-powertrains.md.
// Check the low end and high-rpm taper independently of the advertised peaks.
test('stock GT-R torque follows the road-car charts between rated points',()=>{
  const traces={
    r32:[[1600,201],[2400,254],[3200,314],[4000,349],[5200,346],[6000,322],[7200,273]],
    sport95:[[1600,208],[2400,264],[3200,319],[4000,357],[5200,347],[6000,321],[7200,270]],
    r34:[[1600,206],[2400,267],[3200,333],[4000,387],[5200,361],[6000,324],[7200,271]],
    r35:[[1200,312],[1600,365],[2000,483],[2400,534],[2800,574],[5600,581],[6000,557],[7000,478]],
  };
  for(const [id,points] of Object.entries(traces)){
    for(const [rpm,nm] of points){
      const torque=sim.engineTorque(rpm,sim.CAR_SPECS[id]);
      assert.ok(Math.abs(torque-nm)<=5,id+' at '+rpm+' rpm: '+torque+' Nm');
    }
  }
});

// Nissan's running-performance charts plot tractive force in kgf, before road load.
// Use second and third to avoid ambiguity between first and reverse on the R34 scan.
for(const [id,second,third] of [['sport95',850,574],['r34',962,686]]){
  test(id+' stock tractive force at 4400 rpm matches the catalogue',()=>{
    const sp=sim.CAR_SPECS[id];
    for(const [gear,target] of [[2,second],[3,third]]){
      const car=sim.planCar(sp);
      const speed=4400*Math.PI*sp.wheelR/(30*sim.totalGearRatio(sp,gear));
      car.gear=gear;
      car.pedal=car.boost=1;
      car.wheelOmega.fill(speed/sp.wheelR);
      const kgf=sim.stepPowertrain(car,input,speed,1/240)*sp.mass/9.80665;
      assert.equal(car.gear,gear);
      assert.ok(Math.abs(kgf-target)<10,id+' gear '+gear+' delivered '+kgf+' kgf');
    }
  });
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
}

for(const id of ['r32','sport95','r34']){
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
