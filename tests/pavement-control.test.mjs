import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as RallyRuntime from '../src/js/application/runtime.mjs';
import {clamp,wrapA} from '../src/js/simulation/math.mjs';

const {pavementContact,GameContext}=RallyRuntime;
const sim=new GameContext().simulation;
const source=readFileSync(new URL('../src/js/application/driver/460-ai-drive.js',import.meta.url),'utf8');
const driver=new vm.Script(source+'\nroamDrive');

function setup(id,v,surface='tarmac'){
  const spec=sim.CAR_SPECS[id],car=sim.planCar(spec);
  car.speed=v;car.surface=surface;car.wheelOmega.fill(v/spec.wheelR);
  const wheels=sim.vehicleWheels(spec,()=>surface);
  const input={state:{steer:0,throttle:.35,brake:0}};
  const opts={manual:true,abs:true,tc:2,esc:2};
  function advance(dt,contact){
    sim.stepVehicleMotion(car,input.state,wheels,surface,dt,opts,1,null,contact);
    assert.ok(Number.isFinite(car.speed+car.position.y+car.roll+car.yaw));
  }
  return {car,input,advance,opts};
}

function runSurface(id,v,h,fps){
  const {car,advance}=setup(id,v);
  let air=0,vertical=0,pitch=0,roll=0;
  for(let i=0;i<fps*3;i++){
    const {x,z}=car.position,a=h(x,z);
    const nx=clamp((a-h(x+.6,z))/.6,-.6,.6),nz=clamp((a-h(x,z+.6))/.6,-.6,.6);
    const l=Math.hypot(nx,1,nz);
    const contact=pavementContact(car,(x,z)=>({h:h(x,z),nx:nx/l,ny:1/l,nz:nz/l}));
    advance(1/fps,contact);
    if(car.rb.travel.every(y=>y===0))air+=1/fps;
    vertical=Math.max(vertical,Math.abs(car.rb.v[1]));
    roll=Math.max(roll,Math.abs(car.roll));pitch=Math.max(pitch,Math.abs(car.pitch));
  }
  return {air,vertical,pitch,roll,y:car.position.y};
}

test('survey ripples, transverse seams and a one-wheel joint do not launch a fast vehicle',()=>{
  const roads=[
    (x,z)=>z<15?0:.08*Math.sin((z-15)*Math.PI/5),
    // Longer elevation oscillations from rural SH1/SH2 surveys.
    (x,z)=>z<30?0:.145*Math.sin((z-30)*Math.PI/10),
    (x,z)=>z>20&&z%10<.8?.115:0,
    (x,z)=>x>-.2&&z>=40&&z<40.65?.145:0,
    (x,z)=>z<18?0:.06*Math.sin((z-18)*Math.PI/1.26)+.02*Math.cos(2*x+z*3),
  ];
  for(const [id,v,fps] of [['c6z06',90,30],['broncoraptor',50,60],['gsxr750',65,120]]){
    for(const h of roads){
      const report=runSurface(id,v,h,fps);
      assert.equal(report.air,0,id+' '+JSON.stringify(report));
      assert.ok(report.vertical<.65&&report.pitch<.04&&report.roll<.04,id+' '+JSON.stringify(report));
    }
  }
});

test('a low-speed interchange joint does not kick both axles off the deck',()=>{
  const deck=(x,z)=>-.03*z+(z>=9&&z<10.3?.18:0);
  for(const fps of [30,60,120]){
    const report=runSurface('c6z06',8.5,deck,fps);
    assert.equal(report.air,0,JSON.stringify(report));
  }
});

test('a motorway merge releases the ramp heights sampled ahead on the previous section',()=>{
  const {car}=setup('c6z06',60);
  sim.ensureRb(car);
  car.trackIndex=0;
  const track={nation:'nz',roadOf:[0,1]};
  const ground=(x,z)=>({h:car.trackIndex===0&&z>9 ? .2 : 0,nx:0,ny:1,nz:0});
  pavementContact(car,ground,track);
  car.trackIndex=1;
  car.position.z=10;
  const contact=pavementContact(car,ground,track);
  for(const x of [-.8,.8])for(const z of [8.7,11.3]){
    assert.ok(Math.abs(contact(x,z).h)<1e-6);
  }
});

test('overlapping NZ motorway levels blend through the merge and release for a real drop',()=>{
  function profile(height,structure=0){
    const {car}=setup('c6z06',60);
    sim.ensureRb(car);
    const roads=[{rank:0,structure:0},{rank:0,structure}];
    const track={nation:'nz',roadOf:[0,1],roads};
    const samples=[];
    for(let i=0;i<=32;i++){
      car.position.z=i;
      car.trackIndex=i===0?0:1;
      const ground=()=>({h:i===0?0:height,nx:0,ny:1,nz:0});
      samples.push(pavementContact(car,ground,track)(0,i).h);
    }
    return samples;
  }
  for(const sign of [-1,1]){
    const y=profile(sign*.26);
    assert.ok(y.every((h,i)=>!i||Math.abs(h-y[i-1])<.02));
    assert.ok(Math.abs(y.at(-1)-sign*.26)<1e-6);
  }
  assert.ok(Math.abs(profile(-3)[1]+3)<1e-6);
  assert.ok(Math.abs(profile(.26,1)[1]-.26)<1e-6);
});

test('steep bridge follows its deck, retains crossfall and releases at a true drop',()=>{
  const {car}=setup('c6z06',46);
  car.position.y=15;
  sim.ensureRb(car);
  const deck=(x,z)=>15+.11*z-.025*x;
  const ground=(x,z,ref=car.position.y)=>({
    h:deck(x,z)<=ref+.5?deck(x,z):3,nx:0,ny:1,nz:0
  });
  for(let z=0;z<65;z+=.75){
    car.position.z=z;car.position.y=deck(0,z);
    const contact=pavementContact(car,ground),sample=contact(.75,z+1);
    assert.ok(Math.abs(sample.h-deck(.75,z+1))<1e-6);
    assert.ok(Math.abs(sample.nz/sample.ny+.11)<1e-6);
    assert.ok(Math.abs(sample.nx/sample.ny-.025)<1e-6);
  }
  const jump=runSurface('c6z06',60,(x,z)=>z<40?0:-3,60);
  assert.ok(jump.air>.55&&jump.vertical>6&&Math.abs(jump.y+3)<.06,JSON.stringify(jump));
});

function control(id,v,fps,offset,surface){
  const {car,input,advance,opts}=setup(id,v,surface);
  opts.manual=false;
  const points=Array.from({length:401},(_,i)=>({x:0,y:0,z:i*5}));
  const nav={active:true,points,ptr:5,route:points.map((_,i)=>i),hd:points.map(()=>0),cum:points.map(p=>p.z)};
  const road={w:7.4,rank:1,oneway:true};
  const track={roads:[road],nation:'nz',junctionBySample:new Map(),samples:points.map(p=>({p,w:7.4,road:0}))};
  const game={track,car,input};
  const drive=driver.runInNewContext({game,nav,window:{},RallyRuntime,wrapA,clamp,
    tireGrip:sim.tireGrip,steeringRange:sim.steeringRange});
  car.position={...points[5],x:offset};
  let overshoot=0,last=0,peak=0;
  for(let i=0;i<6*fps;i++){
    nav.ptr=Math.round(car.position.z/5);
    drive(1/fps);advance(1/fps);
    const x=car.position.x;
    overshoot=Math.max(overshoot,-Math.sign(offset)*x);
    peak=Math.max(peak,Math.abs(x));
    if(Math.abs(x)>.25)last=i/fps;
  }
  return {overshoot,last,peak,end:car.position.x};
}

test('closed-loop line recovery from either side damps overshoot at 30 and 120 Hz',()=>{
  for(const [id,v] of [['c6z06',80],['e90',35],['broncoraptor',50],['gsxr750',55],['fv2653',21]]){
    const a=control(id,v,30,2),b=control(id,v,120,-2);
    for(const result of [a,b]){
      assert.ok(result.peak<=2.01&&result.overshoot<.23&&result.last<3&&Math.abs(result.end)<.12,
        id+' '+JSON.stringify(result));
    }
    assert.ok(Math.abs(a.overshoot-b.overshoot)<.04&&Math.abs(a.last-b.last)<.2,id);
  }
  const wet=control('c6z06',55,60,2,'wet');
  assert.ok(wet.overshoot<.38&&Math.abs(wet.end)<.1,JSON.stringify(wet));
});
