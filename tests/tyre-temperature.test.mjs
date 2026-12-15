import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameContext,clamp} from '../src/js/application/runtime.mjs';

function straight({weather,kmh=120,yaw=0,initial}={}){
  const game=new GameContext({getWeather:()=>weather}),sim=game.simulation;
  const spec=sim.CAR_SPECS.c6z06,car=sim.planCar(spec);
  car.surface='tarmac';
  // Include the extra drag applied by applySurfaceWetness on a soaked road.
  if(weather?.wet)game.SURFACE_PARAMS.tarmac.rollDrag+=.1*weather.wet;
  const wheels=sim.vehicleWheels(spec,()=>car.surface);
  const target=kmh/3.6,dt=1/60;
  car.speed=target;
  car.yaw=yaw;
  car.gear=spec.gears.length;
  car.wheelOmega.fill(target/spec.wheelR);
  if(initial!=null)car.tyreState.t.fill(initial);
  const controls={throttle:0,brake:0,steer:0,handbrake:false};
  const assists={manual:true,abs:true,tc:2,esc:2};
  let trim=.2;
  return seconds=>{
    for(let i=0;i<seconds*60;i++){
      const error=target-car.speed;
      trim=clamp(trim+.12*error*dt,0,1);
      controls.throttle=target?clamp(trim+.3*error,0,1):0;
      sim.stepVehicleMotion(car,controls,wheels,car.surface,dt,assists);
    }
    assert.ok(Math.abs(car.speed-target)<.2,'speed settled at '+car.speed);
    assert.ok(car.tyreState.t.every(Number.isFinite));
    return [...car.tyreState.t];
  };
}

test('motorway cruising warms cold tyres and cools hot tyres towards the same plateau',()=>{
  const cruise=straight(),five=cruise(300),ten=cruise(300);
  const hot=straight({initial:90})(300);
  const wet=straight({weather:{temp:18,wet:1}})(300);
  for(const [i,t] of ten.entries()){
    // C6 Z06 at 120 km/h in 18 °C air, well below sustained cornering temperatures.
    assert.ok(t>38&&t<53,'dry cruise '+t);
    assert.ok(Math.abs(t-five[i])<1&&Math.abs(t-hot[i])<1);
    assert.ok(wet[i]>18&&wet[i]<t-4,'wet cruise '+wet[i]);
  }
});

test('cooling follows wind relative to the car, including after a change of heading',()=>{
  const run=(windX,windZ,yaw=0)=>straight({weather:{temp:18,windX,windZ},yaw,initial:85})(20)[0];
  const head=run(0,-10),tail=run(0,10),calm=run(0,0),cross=run(10,0);
  assert.ok(head<cross&&cross<calm&&calm<tail);
  assert.ok(Math.abs(head-run(-10,0,Math.PI/2))<.01);
  assert.ok(Math.abs(tail-run(0,-10,Math.PI))<.01);
  assert.ok(Math.abs(cross-run(-10,0))<.01);
});

test('wind cools a parked hot tyre without taking it below ambient',()=>{
  const parked=weather=>straight({kmh:0,weather,initial:70})(60)[0];
  const still=parked({temp:18}),breeze=parked({temp:18,windX:8});
  assert.ok(18<breeze&&breeze<still&&still<70);
});
