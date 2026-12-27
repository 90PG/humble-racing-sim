import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {GameContext} from '../src/js/application/runtime.mjs';
import {steeringRecords} from '../src/js/simulation/vehicle-dynamics/steering-records.mjs';
import {steeringRack,rackTravel,rackSlip,aligningMoment,freeRack,currentSteering} from '../src/js/simulation/vehicle-dynamics/car-steering.mjs';

test('steering records preserve provenance and load independently for every car and variant',()=>{
  const root=new URL('../reference/blueprints/',import.meta.url);
  const seen=new Set();
  for(const folder of readdirSync(root,{withFileTypes:true})){
    if(!folder.isDirectory())continue;
    const dir=new URL(folder.name+'/',root);
    for(const file of readdirSync(dir)){
      if(!/^steering(-[a-z0-9]+)?\.json$/.test(file))continue;
      const data=JSON.parse(readFileSync(new URL(file,dir))),{id,sources,estimated}=data;
      assert.ok(!seen.has(id),id);
      seen.add(id);
      assert.deepEqual(data,steeringRecords[id],id);
      assert.ok(sources.length>0,id);
      const keys=new Set(Object.keys(estimated));
      for(const {url,scope,...values} of sources){
        assert.ok(/^https?:$/.test(new URL(url).protocol)&&scope.length>0,id);
        assert.ok(Object.keys(values).length>0,id);
        for(const key of Object.keys(values)){
          assert.ok(!keys.has(key),id+' conflicting '+key);
          keys.add(key);
        }
      }
      for(const [key,grade] of Object.entries(data.evidence??{})){
        assert.ok(['exact','related'].includes(grade),id+' invalid evidence grade');
        assert.ok(sources.some(source=>Object.hasOwn(source,key)),id+' evidence without a source '+key);
      }
      const rack=steeringRack(data);
      for(const key of ['casterDeg','toeFrontDeg','toeRearDeg','camberFrontDeg','camberRearDeg'])
        assert.ok(Number.isFinite(rack[key]),id+' '+key);
      for(const key of ['mechanicalTrailMm','pneumaticTrailMm','turns','ratio','yawKgM2',
        'frontNPerRad','rearNPerRad','shaftDampingNms','lockDeg'])
        assert.ok(Number.isFinite(rack[key])&&rack[key]>0,id+' '+key);
      assert.ok(['EPS','HPS','EHPS','hydrostatic','manual'].includes(rack.assist),id);
      assert.equal(Boolean(rack.edgeRatio),Boolean(rack.variable),id);
    }
  }
  assert.deepEqual([...seen].sort(),Object.keys(steeringRecords).sort());
  const sim=new GameContext().simulation;
  for(const car of Object.values(sim.CAR_SPECS)){
    if(car.bike)continue;
    const rack=steeringRack(steeringRecords[car.id]);
    assert.deepEqual(car.steering,rack,car.id);
    assert.equal(car.maxSteer,rack.lockRad);
    // The catalogue specifies the outside wheel's path, not the rear axle centre.
    if(rack.diameterM&&!rack.innerDeg){
      const outer=car.wheelbase/Math.tan(car.maxSteer)+(car.axleTracks?.[0]??car.tw)/2;
      assert.ok(Math.abs(2*Math.hypot(outer,car.wheelbase)-rack.diameterM)<.001,car.id);
    }
    const expected=car.mass*(.85*.15*(car.wheelbase**2+car.tw**2)+.15*(car.bodyLength**2+(car.tw+.2)**2)/12);
    // Some vehicle records round the estimate to whole kg·m².
    const tolerance=Number.isInteger(rack.yawKgM2)?.501:.051;
    assert.ok(Math.abs(expected-rack.yawKgM2)<tolerance,car.id);
  }
});

test('progressive racks accelerate off centre and preserve both stops',()=>{
  const rack=steeringRack(steeringRecords.fl5);
  assert.equal(rack.ratio,14.9);
  assert.equal(rack.edgeRatio,11.6);
  assert.ok(rackTravel(rack,.5)<.5);
  for(const direction of [-1,1]){
    assert.equal(rackTravel(rack,direction),direction);
    assert.equal(rackTravel(rack,.5*direction),direction*rackTravel(rack,.5));
  }
  assert.equal(rackTravel(steeringRack(steeringRecords.gr86),.5),.5);
});

test('changes to mass and tyre width update estimates while preserving sourced geometry',()=>{
  const sim=new GameContext().simulation,sp=sim.CAR_SPECS.e90;
  const [front,rear]=sp.tyreW,stock=currentSteering(sp,front,rear);
  const light=currentSteering({...sp,mass:sp.mass*.9},front,rear);
  assert.ok(light.yawKgM2<stock.yawKgM2);
  assert.ok(light.frontNPerRad<stock.frontNPerRad);
  assert.equal(light.mechanicalTrailMm,stock.mechanicalTrailMm);
  const wider=currentSteering(sp,front+20,rear);
  assert.ok(wider.frontNPerRad>stock.frontNPerRad);
  assert.equal(wider.rearNPerRad,stock.rearNPerRad);
  assert.equal(currentSteering(sp,front,rear),stock);
});

test('self-aligning moment depends on contact, combined slip, caster trail and damping',()=>{
  const rack=steeringRack(steeringRecords.e90);
  const torque=aligningMoment(rack,3500,.2);
  assert.ok(torque<0);
  assert.equal(Math.abs(aligningMoment(rack,0,0)),0);
  assert.equal(aligningMoment(rack,-3500,.2),-torque);
  assert.ok(Math.abs(aligningMoment(rack,3500,1.5))<Math.abs(torque));
  assert.ok(aligningMoment({...rack,mechanicalTrailMm:0},3500,.2)>torque);
  const unwind=(r,speed,m)=>freeRack(r,.14,0,speed,m,1/240);
  const moving=unwind(rack,25,torque);
  assert.ok(moving>0&&moving<unwind(rack,25,0));
  assert.equal(unwind(rack,0,torque),unwind(rack,0,0));
  assert.ok(moving<unwind(rack,5,torque));
  assert.ok(moving<unwind({...rack,shaftDampingNms:2*rack.shaftDampingNms},25,torque));
  assert.equal(freeRack(rack,-.14,0,25,-torque,1/240),-moving);
});

test('cornering stiffness changes the near-centre slope without moving peak slip',()=>{
  const stiffness=80000,load=6000,peak=.21;
  const slip=x=>rackSlip(x,peak,stiffness,load);
  assert.ok(Math.abs(slip(1e-8)/1e-8*load*1.35*1.4/.13-stiffness)<.01);
  for(const x of [-.3,-peak,0,peak,.3])assert.equal(slip(x),x);
});

test('the two front contact forces feed the next free-return step at 240 Hz',()=>{
  const sim=new GameContext().simulation,sp=sim.CAR_SPECS.e90;
  const wheels=sim.vehicleWheels(sp,()=> 'tarmac');
  function sample(frontAirborne,trail){
    const car=sim.planCar(sp);
    car.spec={...sp,steering:{...sp.steering,mechanicalTrailMm:trail,pneumaticTrailMm:0}};
    car.speed=20;
    car.wheelOmega.fill(car.speed/sp.wheelR);
    car.steerAngle=.14;
    const road=(x,z)=>({nx:0,ny:1,nz:0,h:frontAirborne&&z>0?-.5:0});
    sim.stepVehicleMotion(car,{steer:0,brake:0,throttle:0},wheels,'tarmac',1/240,{manual:true},1,null,road);
    assert.equal(car.rb.I[1],sp.steering.yawKgM2);
    return car.steerAngle;
  }
  assert.ok(sample(false,25)<sample(false,0));
  assert.equal(sample(true,25),sample(true,0));
});
