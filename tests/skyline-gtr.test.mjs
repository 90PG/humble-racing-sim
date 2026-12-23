import test from 'node:test';
import assert from 'node:assert/strict';
import {GameContext} from '../src/js/application/runtime.mjs';

const sim=new GameContext().simulation;
const input={throttle:1,brake:0,steer:0,handbrake:false};
const assists={manual:true,esc:true,tc:true,abs:true,optimalTyres:true};

function standingRun(spec,hz,gripScale=1){
  const car=sim.planCar(spec),wheels=sim.vehicleWheels(spec,()=>'tarmac');
  if(gripScale!==1)for(const wheel of wheels)wheel.grip*=gripScale;
  let zeroTo100,zeroTo60mph,zeroTo160,firstFoot,metres400;
  const mph=0.44704,quarterMile=402.336;
  for(let frame=0;frame<16*hz;frame++){
    const speed=car.speed,z=car.position.z;
    sim.stepVehicleMotion(car,input,wheels,'tarmac',1/hz,assists);
    if(firstFoot==null&&car.position.z>=.3048)firstFoot=(frame+(.3048-z)/(car.position.z-z))/hz;
    if(zeroTo60mph==null&&car.speed>=60*mph)zeroTo60mph=(frame+(60*mph-speed)/(car.speed-speed))/hz;
    if(zeroTo100==null&&car.speed>=100/3.6){
      zeroTo100=(frame+(100/3.6-speed)/(car.speed-speed))/hz;
      assert.equal(car.gear,2);
    }
    if(zeroTo160==null&&car.speed>=160/3.6)zeroTo160=(frame+(160/3.6-speed)/(car.speed-speed))/hz;
    if(metres400==null&&car.position.z>=400)metres400=(frame+(400-z)/(car.position.z-z))/hz;
    if(car.position.z>=quarterMile){
      const fraction=(quarterMile-z)/(car.position.z-z);
      const quarter=(frame+fraction)/hz;
      return {zeroTo100,metres400,zeroTo60mph,zeroTo160,quarter,quarterWithRollout:quarter-firstFoot,
        finishMph:(speed+(car.speed-speed)*fraction)/mph};
    }
  }
  assert.fail(spec.id+' did not finish the quarter mile');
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

// COBB tested the original JDM R35 in third. Compare mechanical hp, not metric PS.
test('r35 third-gear power matches the stock wheel-power estimate',()=>{
  const sp=sim.CAR_SPECS.r35,car=sim.planCar(sp);
  const speed=6400*Math.PI*sp.wheelR/(30*sim.totalGearRatio(sp,3));
  car.gear=3;
  car.pedal=car.boost=1;
  car.wheelOmega.fill(speed/sp.wheelR);
  const hp=sim.stepPowertrain(car,input,speed,1/240)*sp.mass*speed/745.7;
  assert.equal(car.gear,3);
  assert.ok(Math.abs(hp-419)<2,'r35 wheel power '+hp+' hp');
});

// Nissan quoted 3.6 s to 100 km/h. Edmunds reported 3.3 s to 60 mph and
// 11.6 s to the quarter with rollout. Subtracting cancels the timing offset.
test('r35 dry launch meets the JDM 0–100 target and holds pace to the quarter mile',()=>{
  const sp=sim.CAR_SPECS.r35;
  assert.equal(sp.launchRpm,4500);
  const reference=standingRun(sp,60);
  // Simulation regression for the intervening upshifts, not a published road time.
  const highSpeed=reference.zeroTo160-reference.zeroTo100;
  assert.ok(Math.abs(highSpeed-4.46)<.05,'r35 100–160 km/h '+highSpeed);
  for(const hz of [30,60,120]){
    const result=hz===60?reference:standingRun(sp,hz);
    const remaining=result.quarter-result.zeroTo60mph;
    assert.ok(Math.abs(result.zeroTo100-3.6)<.05,'r35 0–100 km/h '+result.zeroTo100);
    assert.ok(Math.abs(remaining-(11.6-3.3))<.1,'r35 60 mph to quarter '+remaining);
    assert.ok(Math.abs(result.finishMph-120.9)<1,'r35 finish speed '+result.finishMph+' mph');
    for(const key of Object.keys(reference))assert.ok(Math.abs(result[key]-reference[key])<.002,key+' at '+hz+' Hz');
  }
});

// Edmunds reported wheelspin on a slippery airstrip. The grip reduction
// is a sensitivity check, not a measured surface property or a car setting.
test('r35 lower-grip launch reproduces the slower JDM airstrip run',()=>{
  for(const hz of [30,60,120]){
    const result=standingRun(sim.CAR_SPECS.r35,hz,.85);
    assert.ok(Math.abs(result.zeroTo60mph-3.6)<.1,'r35 0–60 mph '+result.zeroTo60mph);
    assert.ok(Math.abs(result.quarterWithRollout-11.6)<.1,'r35 quarter mile '+result.quarterWithRollout);
    assert.ok(Math.abs(result.finishMph-120.9)<1,'r35 finish speed '+result.finishMph+' mph');
  }
});

for(const id of ['r32','sport95','r34','r35']){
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
