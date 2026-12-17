import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makaraTrails} from '../src/js/world/terrain/makara-trails.mjs';
import {trailGuidance} from '../src/js/simulation/vehicle-dynamics/mountain-bike-motion.mjs';
import {GameContext} from '../src/js/application/runtime.mjs';

const sim=new GameContext().simulation,sp=sim.CAR_SPECS.mtb;
const still={throttle:0,brake:0,steer:0},pedal={throttle:1};
function ride(surface='gravel',groundAt=null,hz=60){
  const car=sim.planCar(sp),wheels=sim.vehicleWheels(sp,()=>surface);
  function run(seconds,input=still,observe){
    for(let n=0;n<Math.round(seconds*hz);n++){
      sim.stepVehicleMotion(car,{...still,...input},wheels,surface,1/hz,{manual:true},1,null,groundAt);
      assert.ok(Number.isFinite(car.speed+car.yaw+car.cadence+car.crank+car.watts+car.position.y));
      observe?.(car);
    }
    return car;
  }
  return {car,run};
}

test('pedalling is human powered, shifts through the cassette, and is independent of render rate',()=>{
  const distances=[30,60,120,144].map(hz=>{
    const {run}=ride('gravel',null,hz),gears=new Set();
    const car=run(10,pedal,c=>{
      assert.ok(c.watts<=400.001&&c.watts>=0);
      gears.add(c.gear);
    });
    assert.ok(gears.size>=6);
    assert.ok(car.speed>6.5&&car.speed<9);
    assert.ok(car.cadence>70&&car.cadence<103);
    assert.ok(car.watts>395);
    return car.position.z;
  });
  assert.ok(Math.max(...distances)-Math.min(...distances)<1e-7);
});

test('the freehub lets the rider coast, gravity accelerates downhill, and S holds without reversing',()=>{
  const {run}=ride('gravel',(x,z)=>({h:-.12*z}));
  const car=run(2,pedal),v=car.speed;
  run(1);
  const angle=car.crank;
  run(2);
  assert.ok(car.speed>v+1&&car.watts<.01&&Math.abs(car.crank-angle)<.001);
  run(4,{brake:1});
  assert.equal(car.speed,0);
  const z=car.position.z;
  run(1,{brake:1});
  assert.equal(car.position.z,z);
  sim.resetPowertrain(car);
  assert.equal(car.crank+car.cadence+car.watts,0);
  assert.equal(car.rb,null);
});

test('climbing works from rest and the fork and rear shock respond independently',()=>{
  const {run}=ride('gravel',(x,z)=>({h:.2*z}));
  const car=run(8,pedal);
  assert.ok(car.position.y>2&&car.speed>1.7&&car.pitch<-.17);
  assert.ok(car.rb.travel[2]>car.rb.travel[0]+.01);
  run(.16,{brake:1});
  assert.ok(car.rb.travel[0]>car.rb.travel[2]);
});

test('slow turns lean inward and a held hop clears both tyres once before settling',()=>{
  const {run}=ride();
  const car=run(1.3,pedal);
  run(.45,{steer:.8,throttle:1});
  assert.ok(car.yaw>.35&&car.roll<-.12);
  run(1,{brake:1});
  let airborne=false,takeoffs=0,peak=0;
  run(2,{handbrake:true},c=>{
    const air=c.rb.travel.every(t=>!t);
    if(!airborne&&air)takeoffs++;
    airborne=air;peak=Math.max(peak,c.position.y);
    assert.ok(c.rb.travel[0]<=sp.travel&&c.rb.travel[2]<=sp.rearTravel);
  });
  assert.equal(takeoffs,1);
  assert.ok(peak>.14&&peak<.42);
  assert.ok(!airborne&&Math.abs(car.position.y)<.001);
});

const park=makaraTrails(vm.runInNewContext(fs.readFileSync('src/data/nz-makara.js','utf8')+';NZ_MAKARA'));

test('trail guidance follows the Peak Flow switchbacks with no position snapping and yields to the bars',()=>{
  const entry=park.entries.find(e=>e.trail==='985.0');
  const start=park.nearest(entry.x,entry.z,5,null,entry.trail);
  const ground=(x,z)=>({h:park.height(x,z,park.dem.height(x,z,0),car.position.y)});
  const {car,run}=ride('gravel',ground);
  car.position=park.pose(start).point;
  car.yaw=start.yaw;
  assert.equal(trailGuidance(park,car,still,0),null);
  assert.equal(trailGuidance(park,car,{steer:1},3),null);
  const hit=()=>park.nearest(car.position.x,car.position.z,3,car.position.y,entry.trail);
  let max=0;
  for(let n=0;n<600;n++){
    const guide=trailGuidance(park,car,still,2);
    run(1/60,{throttle:car.speed<3.8?1:0,brake:car.speed>4.1?.4:0,trailGuide:guide});
    const near=hit();
    assert.ok(near);
    max=Math.max(max,near.distance);
  }
  assert.ok(hit().metres-start.metres>32);
  assert.ok(max<start.trail.width*.5);
});

test('Wild at Heart deck carries both wheels over the gorge',()=>{
  const t=park.trails.find(t=>t.id==='1161.0');
  const deck=park.bridges.find(b=>b.way===484163269);
  assert.ok(deck);
  const ground=(x,z)=>({h:park.height(x,z,park.dem.height(x,z,0),car.position.y)});
  const {car,run}=ride('gravel',ground);
  const i=3*((deck.from+deck.to)>>1);
  const start=park.nearest(t.p[i],t.p[i+2],2,t.p[i+1],t.id);
  car.position=park.pose(start).point;
  car.yaw=start.yaw;
  run(4,pedal,c=>{
    const {x,y,z}=c.position,h=park.nearest(x,z,3,y,t.id);
    assert.ok(h?.s.deck&&Math.abs(y-h.y)<.18);
  });
  assert.ok(Math.hypot(car.position.x-start.x,car.position.z-start.z)>9);
});

test('the Wellington attraction has a surveyed trailhead, a road arrival and a Koru bicycle start',()=>{
  const read=p=>fs.readFileSync('src/js/'+p+'.js','utf8');
  const sites=vm.runInNewContext(read('world/062-nz-landmarks')+';NZ_EXTRA_LANDMARKS').filter(m=>m.model==='makarapeak');
  assert.equal(sites.length,1);
  const [site]=sites;
  assert.equal(site.kind,'attraction');
  assert.equal(site.region,'wellington');
  assert.ok(park.dem.weight(site.x,site.z)>.99);
  const driver=vm.runInNewContext(read('presentation/hud/532-nz-picker')+';nzDepartureStage',
    {CAR_SPECS:sim.CAR_SPECS,NATIONS:{nz:{park}}});
  const road=driver({nat:{}},site,'c6z06'),bike=driver({nat:{}},site,'mtb');
  assert.deepEqual([...road.nat.start],[site.driveX,site.driveZ]);
  assert.equal(road.trailEntry,undefined);
  const [x,z]=bike.nat.start;
  const route=park.nearest(x,z,1,null,bike.trailEntry);
  assert.equal(route.name,'Koru');
  assert.ok(Math.hypot(x-site.driveX,z-site.driveZ)<20);
});
