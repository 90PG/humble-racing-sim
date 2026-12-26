import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameContext} from '../src/js/application/runtime.mjs';
import {alignmentSlip,bushPreload,roadsterAssembly} from '../src/js/simulation/vehicle-dynamics/suspension-assembly.mjs';

const sim=new GameContext().simulation;
const regular=roadsterAssembly(false),precise=roadsterAssembly(true);
const ideal={...precise,toe:[0,0,0,0],camber:[0,0,0,0],caster:[0,0]};

// Same chassis, tyres, road, steering input and speed; vary only the assembly.
function drive(assembly,steer=0,kmh=40,base=sim.CAR_SPECS.nd12r){
  const sp={...base,assembly},car=sim.planCar(sp);
  const wheels=sim.vehicleWheels(sp,()=>'tarmac');
  car.speed=kmh/3.6;
  car.gear=2;
  car.wheelOmega.fill(car.speed/sp.wheelR);
  for(let i=0;i<60;i++){
    sim.stepVehicleMotion(car,{steer,throttle:0,brake:0,handbrake:false},
      wheels,'tarmac',1/60,{optimalTyres:true});
  }
  return {yaw:car.yawRate,speed:car.speed,loads:car.rb.cornerLoads,grip:wheels.map(w=>w.grip)};
}

test('fixed-body fixture reproduces Fig.7 preload, including sign and loss of contact',()=>{
  const fixture={...regular,twist:[3,-3,0,0]};
  for(const compression of [.05,.08,.11]){
    assert.equal(bushPreload(fixture,0,compression),100);
    assert.equal(bushPreload(fixture,1,compression),-100);
    assert.equal(bushPreload(precise,0,compression),0);
  }
  assert.equal(bushPreload(fixture,0,0),0);
});

test('1G re-tightening removes diagonal load bias without altering axle loads or total weight',()=>{
  const a=drive(regular,0,0).loads,b=drive({...regular,twist:precise.twist},0,0).loads;
  assert.ok(a[0]>a[1] && a[2]<a[3]);
  for(const i of [0,2]){
    assert.ok(Math.abs(a[i]+a[i+1]-b[i]-b[i+1])<1e-6);
    assert.ok(Math.abs(b[i]-b[i+1])<1e-6);
  }
  assert.ok(Math.abs(b.reduce((x,y)=>x+y)-1050*9.81)<1e-6);
});

test('final alignment corrects each residual in whole arcminutes without a grip multiplier',()=>{
  for(const key of ['toe','camber','caster']){
    precise[key].forEach((v,i)=>{
      assert.ok(Math.abs(v)<=.5/60);
      const correction=60*(regular[key][i]-v);
      assert.ok(Math.abs(correction-Math.round(correction))<1e-10);
    });
  }
  assert.equal(Math.abs(alignmentSlip(regular,0,.2,0)),0);
  assert.equal(alignmentSlip(regular,2,.2,10),alignmentSlip(regular,2,0,10));
  const a=drive(ideal,.115),b=drive(undefined,.115);
  assert.equal(a.speed,b.speed);
  assert.equal(a.yaw,b.yaw);
  assert.deepEqual(drive(regular).grip,drive(precise).grip);
  assert.deepEqual(drive(roadsterAssembly(true),.115),drive(precise,.115));
});

test('40 km/h mirrored turns isolate alignment from bushing preload',()=>{
  const mismatch=config=>Math.abs(drive(config,-.115).yaw+drive(config,.115).yaw);
  assert.ok(mismatch(precise)<mismatch({...regular,twist:precise.twist}));
  assert.ok(mismatch(precise)<mismatch({...precise,twist:regular.twist}));
  assert.ok(mismatch(ideal)<1e-10);
  for(const part of ['toe','camber','caster']){
    assert.notEqual(drive({...ideal,[part]:regular[part]},.115).yaw,drive(ideal,.115).yaw);
  }
});

test('every factory vehicle defaults to design alignment without assembly errors',()=>{
  for(const [id,sp] of Object.entries(sim.CAR_SPECS)){
    assert.equal(sp.assembly,undefined,id);
  }
});

test('opting into an assembly sample leaves the stock ND specifications untouched',()=>{
  for(const id of ['nd115','nd120','nd215','nd220','nd315','nd320','nd','nd12r']){
    const sp=sim.CAR_SPECS[id];
    const stock=drive(sp.assembly,.115,40,sp);
    const sample=drive(regular,.115,40,sp);
    assert.notEqual(stock.yaw,sample.yaw,id);
    assert.equal(stock.yaw,drive(ideal,.115,40,sp).yaw,id);
    assert.equal(sp.assembly,undefined,id);
  }
});

test('mirroring ND assembly errors reverses brake pull without changing stopping distance',()=>{
  const base=sim.CAR_SPECS.nd320;
  function stop(assembly){
    const sp={...base,assembly},car=sim.planCar(sp);
    const wheels=sim.vehicleWheels(sp,()=>'tarmac');
    car.speed=100/3.6;
    car.gear=4;
    car.wheelOmega.fill(car.speed/sp.wheelR);
    for(let i=0;i<2400 && car.speed>.05;i++){
      sim.stepVehicleMotion(car,{steer:0,throttle:0,brake:1,handbrake:false},
        wheels,'tarmac',1/240,{optimalTyres:true,esc:false,tc:false,abs:true});
    }
    assert.ok(car.speed<=.05);
    return car.position;
  }
  const a=regular,swap=values=>values.map((_,i)=>values[i^1]);
  const left=stop(a),right=stop({...a,twist:swap(a.twist),caster:swap(a.caster),
    toe:swap(a.toe),camber:swap(a.camber)});
  assert.ok(left.x*right.x<0);
  assert.ok(Math.abs(left.x+right.x)<1e-6);
  assert.ok(Math.abs(left.z-right.z)<1e-6);
});

test('alignment setup is an offset from each immutable factory value',()=>{
  const game=new GameContext(),{CAR_SPECS,SPEC_BASE,applySpec}=game.simulation;
  for(const [id,sp] of Object.entries(SPEC_BASE)){
    for(const key of ['toeF','toeR','camF','camR','casterF','camGainF','camGainR']){
      assert.ok(Number.isFinite(sp[key]),id+' '+key);
    }
  }
  const id='nd115',sp=CAR_SPECS[id],base=SPEC_BASE[id],setup=game.settings.setup[id];
  const stock={toeF:.05,toeR:.12,camF:-.75,camR:-1.1,casterF:6,camGainF:-15,camGainR:-18};
  Object.assign(base,stock);
  Object.assign(sp,stock);
  const adjustments={toeF:.1,toeR:-.1,camF:.2,camR:-.2};
  Object.assign(setup,adjustments);
  applySpec(id);
  applySpec(id);
  for(const [key,value] of Object.entries(stock)){
    assert.equal(sp[key],value+(adjustments[key]??0));
    assert.equal(base[key],value);
  }
  for(const key of Object.keys(adjustments))setup[key]=0;
  applySpec(id);
  for(const [key,value] of Object.entries(stock))assert.equal(sp[key],value);
});

test('signed camber, caster and bump gain affect mirrored turns with assembly off',()=>{
  const base={...sim.CAR_SPECS.nd,camF:0,camR:0,toeF:0,toeR:0,casterF:0,camGainF:0,camGainR:0};
  const yaw=(angles,steer=.115)=>drive(undefined,steer,40,{...base,...angles}).yaw;
  const neutral=yaw({});
  for(const key of ['camF','camR','camGainF','camGainR','casterF']){
    const value=key.startsWith('camGain')?20:1;
    const neg=yaw({[key]:-value}),pos=yaw({[key]:value});
    assert.ok((neg-neutral)*(pos-neutral)<0,key);
    assert.ok(Math.abs(neg+yaw({[key]:-value},-.115))<1e-9,key);
    assert.ok(Math.abs(yaw({[key]:value},0))<1e-9,key);
  }
  assert.ok(yaw({camF:-1})>neutral && yaw({camR:-1})<neutral);
  assert.ok(yaw({casterF:6})>neutral);
});

test('facelift DC5s have extra rear bump travel, with separate Type S settings',()=>{
  const travel=id=>{
    const sp=sim.CAR_SPECS[id],car=sim.planCar(sp);
    const inputs={steer:0,throttle:0,brake:0,handbrake:false};
    const wheels=sim.vehicleWheels(sp,()=>'tarmac');
    const raised=()=>({nx:0,ny:1,nz:0,h:.24});
    sim.stepVehicleMotion(car,inputs,wheels,'tarmac',1/240,{optimalTyres:true},1,null,raised);
    return car.rb.travel;
  };
  assert.deepEqual(travel('dc5'),[.117,.117,.117,.117]);
  assert.deepEqual(travel('dc5raunz'),[.121,.121,.121,.121]);
  assert.deepEqual(travel('dc5fl'),[.117,.117,.125,.125]);
  assert.deepEqual(travel('dc5is'),[.129,.129,.129,.129]);
  assert.deepEqual(travel('dc5s'),[.129,.129,.137,.137]);
  assert.deepEqual(travel('dc5saunz'),[.123,.123,.131,.131]);
});
