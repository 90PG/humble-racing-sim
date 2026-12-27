import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makaraTrails} from '../src/js/world/terrain/makara-trails.mjs';
import {GameContext} from '../src/js/application/runtime.mjs';

const sim=new GameContext().simulation,sp=sim.CAR_SPECS.mtb;
const still={throttle:0,brake:0,steer:0},pedal={throttle:1};
function ride(surface='gravel',groundAt=null,hz=60,sp=sim.CAR_SPECS.mtb){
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

test('a 100 ms key tap trims the line consistently at different render rates',()=>{
  for(const speed of [5,8]){
    const degrees=[30,60,120].map(hz=>{
      const {car,run}=ride('tarmac',null,hz);
      car.speed=speed;
      run(.1,{steer:1,digitalSteer:true});
      assert.ok(car.yaw>.01&&car.roll<0);
      run(.5,{digitalSteer:true});
      assert.ok(Math.abs(car.yawRate)<.001);
      return car.yaw*180/Math.PI;
    });
    assert.ok(degrees.every(d=>d>1.4&&d<2.5));
    assert.ok(Math.max(...degrees)-Math.min(...degrees)<1e-6);
  }
});

test('held steering builds to a stable corner and opposite input crosses centre promptly',()=>{
  const {car,run}=ride('tarmac');
  car.speed=8;
  const right={steer:1,digitalSteer:true};
  run(.1,right);
  const initial=car.yawRate;
  run(.4,right);
  assert.ok(car.yawRate>2*initial&&car.roll<-.5);
  run(.1,{steer:-1,digitalSteer:true});
  assert.ok(car.yawRate<-.2);
  run(.2,{steer:-1,digitalSteer:true});
  assert.ok(car.roll>.3);
});

test('analog steering is progressive and braking in a wet corner shares grip with turning',()=>{
  function corner(steer){
    const {car,run}=ride('wet');
    car.speed=8;
    run(.5,{steer,digitalSteer:false});
    const lateral=car.yawRate*car.speed,speed=car.speed;
    run(.3,{steer,digitalSteer:false,brake:1});
    return {lateral,braked:car.yawRate*car.speed,decel:(speed-car.speed)/.3};
  }
  const straight=corner(0),half=corner(.5),full=corner(1);
  assert.ok(half.lateral>.3*full.lateral&&half.lateral<.5*full.lateral);
  assert.ok(full.decel>3&&full.decel<half.decel&&half.decel<straight.decel);
  assert.ok(full.braked>.6*full.lateral&&full.braked<.85*full.lateral);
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

test('manual steering ignores legacy trail guidance and returns to centre',()=>{
  const {car,run}=ride();
  run(2,{throttle:1,trailGuide:{weight:1,angle:.5}});
  assert.equal(car.yaw,0);
  run(.3,{steer:-.4,trailGuide:{weight:1,angle:.5}});
  assert.ok(car.yaw<-.05);
  run(.5);
  assert.ok(Math.abs(car.steerAngle)<.001);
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

test('Polygon M frames use distinct wheel sizes and a rigid Xtrada rear end',()=>{
  const hardtail=sim.CAR_SPECS.xtrada7;
  assert.deepEqual([sp.wheelbase,sp.wheelR,sp.travel,sp.rearTravel],[1.1991,.358,.15,.14]);
  assert.deepEqual([hardtail.wheelbase,hardtail.wheelR,hardtail.travel,hardtail.rearTravel],[1.147,.368,.12,0]);
  const {run}=ride('gravel',null,60,hardtail);
  const car=run(6,pedal);
  assert.ok(car.speed>4&&car.rb.travel[0]>0&&car.rb.travel[2]===0);
  run(.1,{handbrake:true});
  assert.ok(car.position.y>.1);
  run(1);
  assert.ok(Math.abs(car.position.y)<.01&&car.rb.rearLoad>0&&car.rb.travel[2]===0);
});

test('an inward trail normal supports more cornering than an adverse slope',()=>{
  const turn=nx=>{
    const {car,run}=ride('gravel',()=>({h:0,nx,ny:Math.sqrt(1-nx*nx),nz:0}));
    car.speed=9;
    run(.46,{steer:1});
    return car.yaw;
  };
  assert.ok(turn(.2)>turn(0)&&turn(0)>turn(-.2));
});

test('Peak Flow takeoff unloads both wheels and the landing restores contact without a hop',()=>{
  const trail=park.trails.find(t=>t.id==='985.0');
  const jump=trail.features.find((f,i)=>trail.features[i+1]?.start-f.start===19);
  // Follow the measured centreline by chainage to isolate suspension from steering.
  function height(z){
    const d=jump.start-6+z,i=trail.metres.findIndex(m=>m>=d);
    const u=(d-trail.metres[i-1])/(trail.metres[i]-trail.metres[i-1]);
    const at=k=>trail.p[i*3+k-3]*(1-u)+trail.p[i*3+k]*u;
    return park.height(at(0),at(2),-999);
  }
  const base=height(0),{car,run}=ride('gravel',(_,z)=>({h:height(z)-base}),120);
  car.speed=9;
  let airborne=0,landed=false;
  run(2.4,still,c=>{
    const d=c.position.z-6;
    if(d>3&&d<10&&!c.rb.frontLoad&&!c.rb.rearLoad)airborne++;
    if(airborne&&d>7&&c.rb.frontLoad>0&&c.rb.rearLoad>0)landed=true;
  });
  assert.ok(airborne>2&&landed,'airborne frames '+airborne+', landed '+landed);
});
