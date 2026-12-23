import test from 'node:test';
import assert from 'node:assert/strict';
import {GameContext} from '../src/js/application/runtime.mjs';

const sim=new GameContext().simulation;
const input={throttle:1,brake:0,steer:0,handbrake:false};
const assists={manual:true,esc:true,tc:true,abs:true,optimalTyres:true};

function standingRun(spec,hz,gripScale=1){
  const car=sim.planCar(spec),wheels=sim.vehicleWheels(spec,()=>'tarmac');
  if(gripScale!==1)for(const wheel of wheels)wheel.grip*=gripScale;
  let zeroTo80,zeroTo100,zeroTo120,zeroTo60mph,zeroTo160,firstFoot,metres400,trapEntry;
  const mph=0.44704,quarterMile=402.336,trapStart=quarterMile-66*.3048;
  for(let frame=0;frame<16*hz;frame++){
    const speed=car.speed,z=car.position.z;
    sim.stepVehicleMotion(car,input,wheels,'tarmac',1/hz,assists);
    if(firstFoot==null&&car.position.z>=.3048)firstFoot=(frame+(.3048-z)/(car.position.z-z))/hz;
    if(zeroTo80==null&&car.speed>=80/3.6)zeroTo80=(frame+(80/3.6-speed)/(car.speed-speed))/hz;
    if(zeroTo60mph==null&&car.speed>=60*mph)zeroTo60mph=(frame+(60*mph-speed)/(car.speed-speed))/hz;
    if(zeroTo100==null&&car.speed>=100/3.6){
      zeroTo100=(frame+(100/3.6-speed)/(car.speed-speed))/hz;
      assert.equal(car.gear,2);
    }
    if(zeroTo120==null&&car.speed>=120/3.6)zeroTo120=(frame+(120/3.6-speed)/(car.speed-speed))/hz;
    if(zeroTo160==null&&car.speed>=160/3.6)zeroTo160=(frame+(160/3.6-speed)/(car.speed-speed))/hz;
    if(trapEntry==null&&car.position.z>=trapStart)trapEntry=(frame+(trapStart-z)/(car.position.z-z))/hz;
    if(metres400==null&&car.position.z>=400)metres400=(frame+(400-z)/(car.position.z-z))/hz;
    if(car.position.z>=quarterMile){
      const fraction=(quarterMile-z)/(car.position.z-z);
      const quarter=(frame+fraction)/hz;
      return {zeroTo100,metres400,zeroTo60mph,zeroTo160,quarter,quarterWithRollout:quarter-firstFoot,
        rolling:zeroTo120-zeroTo80,trapMph:(quarterMile-trapStart)/(quarter-trapEntry)/mph,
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

// The automatic driver would kick down in higher gears. Check the locked
// gear forces separately from the live second/third-gear runs above.
test('RB26 peak tractive force stays within the chart readings through top gear',()=>{
  for(const [id,targets] of [['sport95',[1415,850,574,452,339]],['r34',[null,962,686,538,419,323]]]){
    const sp=sim.CAR_SPECS[id];
    targets.forEach((target,index)=>{
      if(target==null)return;
      const kgf=sim.engineTorque(4400,sp)*sim.totalGearRatio(sp,index+1)*sp.driveEfficiency/(sp.wheelR*9.80665);
      assert.ok(Math.abs(kgf-target)<10,id+' gear '+(index+1)+' peak '+kgf+' kgf');
    });
  }
});

// Compare the two wheel forces at one road speed. Common driveline losses
// and wheel radius cancel. Do not extrapolate a shift beyond redline.
for(const id of ['r32','sport95','r34']){
  test(id+' shifts at each adjacent-gear force crossover or redline',()=>{
    const sp=sim.CAR_SPECS[id];
    assert.equal(sp.shiftUpByGear.length,sp.gears.length-1);
    for(let gear=1;gear<sp.gears.length;gear++){
      const from=sim.totalGearRatio(sp,gear),to=sim.totalGearRatio(sp,gear+1);
      const target=sp.shiftUpByGear[gear-1];
      const advantage=rpm=>sim.engineTorque(rpm,sp)*from-sim.engineTorque(rpm*to/from,sp)*to;
      assert.ok(target<=sp.redline&&advantage(target-1)>0,id+' early crossover in '+gear);
      assert.ok(target===sp.redline||advantage(target)<=0,id+' late crossover in '+gear);
      for(const offset of [-.5,.5]){
        const car=sim.planCar(sp);
        car.gear=gear;
        car.pedal=car.boost=1;
        const omega=(target+offset)*Math.PI/(30*from);
        car.wheelOmega.fill(omega);
        sim.stepPowertrain(car,input,omega*sp.wheelR,1/240);
        assert.equal(car.gear,offset<0?gear:gear+1,id+' gear '+gear+' at '+(target+offset));
      }
    }
  });
}

// The 0° low-drag reference is not a verified delivery setting.
// Compare one physics step with and without air drag to cancel other loads.
for(const [id,cd,area] of [['sport95',.35,1.98325],['r34',.36,2.07637]]){
  test(id+' matches the 0° wing drag at 100 and 200 km/h',()=>{
    const sp=sim.CAR_SPECS[id],dt=1/240;
    function coast(spec,speed){
      const car=sim.planCar(spec),wheels=sim.vehicleWheels(spec,()=>'tarmac');
      car.speed=speed;
      car.wheelOmega.fill(speed/spec.wheelR);
      sim.stepVehicleMotion(car,{...input,throttle:0},wheels,'tarmac',dt,assists);
      return car.speed;
    }
    for(const speed of [100/3.6,200/3.6]){
      const drag=(coast({...sp,aeroDrag:0},speed)-coast(sp,speed))*sp.mass/dt;
      const expected=.5*1.225*cd*area*speed**2;
      // Allow for rounding aeroDrag to six decimal places.
      assert.ok(Math.abs(drag-expected)<.002*expected,id+' drag '+drag+' N at '+speed+' m/s');
    }
  });
}

// Car Graphic measured 400 m. Motor Australia, MotorTrend and Autocar
// published standing quarters. Use the range of the two R32 reports and
// ±0.1 s around the R33 and R34 reference times (see gt-r-powertrains.md).
for(const [id,quarterMin,quarterMax,rolling,highSpeed,trap] of [
  ['r32',13.10,13.47,3.29,6.68,104.14],
  ['sport95',13.48,13.68,3.39,6.86,104.08],
  ['r34',13.10,13.30,3.32,7.04,103.96],
]){
  test(id+' stock acceleration through the standing quarter mile',()=>{
    const sp=sim.CAR_SPECS[id],result=standingRun(sp,60);
    if(id==='sport95'){
      assert.equal(sp.launchRpm,6000);
      const remaining=result.quarter-result.zeroTo60mph;
      assert.ok(Math.abs(remaining-(13.58-5.12))<.2,'R33 60 mph to finish '+remaining);
    }else{
      const target400=id==='r32'?13.2:13.1;
      assert.ok(Math.abs(result.zeroTo100-4.9)<.1,id+' 0–100 '+result.zeroTo100);
      assert.ok(Math.abs(result.metres400-target400)<.1,id+' 400 m '+result.metres400);
    }
    assert.ok(result.quarter>=quarterMin&&result.quarter<=quarterMax,id+' quarter '+result.quarter);
    assert.ok(result.quarter>result.metres400&&result.quarter-result.metres400<.06);
    // Simulation regression values, not instrumented results from those publications.
    assert.ok(Math.abs(result.rolling-rolling)<.05,id+' 80–120 '+result.rolling);
    assert.ok(Math.abs(result.zeroTo160-result.zeroTo100-highSpeed)<.05,id+' 100–160 '+(result.zeroTo160-result.zeroTo100));
    assert.ok(Math.abs(result.trapMph-trap)<.25,id+' last 66 ft '+result.trapMph);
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
