import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clamp,lerp} from '../src/js/simulation/math.mjs';
import {createKeyboardInput} from '../src/js/application/input/keyboard-input.mjs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const mount=new Function('T','game','clamp','lerp',`
  const CITY_TUNNEL_CLEARANCE=4,stream=null,groundHeight=()=>0,contactHeight=()=>0;
  ${read('js/presentation/camera/500-camera.js')}
  return {updateCamera,orbit};
`);

test('two-wheel keys bypass car smoothing while sticks, cars and aircraft retain their own response',()=>{
  const events={},pad={axes:[0],buttons:[]},game={car:{spec:{bike:{}}},race:{state:'racing'}};
  const env={game,navigator:{getGamepads:()=>[pad]},document:{querySelectorAll:()=>[]},
    $:()=>null,addEventListener:(name,fn)=>events[name]=fn};
  const input=createKeyboardInput(env);
  const press=()=>events.keydown({code:'KeyA',target:{}});
  press();
  assert.equal(input.update(1/60).steer,1);
  events.keyup({code:'KeyA'});
  assert.ok(!input.update(1/60).steer);
  pad.axes[0]=.57;
  assert.ok(Math.abs(input.update(1/60).steer+.5)<1e-6);
  assert.equal(input.state.digitalSteer,false);
  pad.axes[0]=0;
  for(const flying of [true,false]){
    env.flying=flying;
    if(!flying)game.car.spec={};
    input.release();press();
    const value=input.update(1/60).steer;
    assert.ok(value>0&&value<.1);
  }
});

for(const bicycle of [true,false])for(const cameraMode of [0,1]){
  test(`${bicycle?'MTB':'motorcycle'} camera ${cameraMode} handles lean, landing and orbit`,()=>{
    const camera=new T.PerspectiveCamera(65,1.6,.1,1000);
    const car={spec:{bike:{},bicycle},position:new T.Vector3(),yaw:0,roll:-.7,pitch:0,
      yawRate:.85,speed:10,rb:{travel:[.1,.1],targetRoll:-.65,v:[0,0,10]},
      hoodCamera:new T.Vector3(0,1.4,0),root:new T.Object3D()};
    const game={camera,car,race:{cameraMode},track:{gates:[]},sun:new T.DirectionalLight()};
    const {updateCamera,orbit}=mount(T,game,clamp,lerp);
    const view=()=>camera.getWorldDirection(new T.Vector3());
    const advance=n=>{for(let i=0;i<n;i++)updateCamera(1/60)};
    advance(60);
    assert.ok(bicycle?view().x>.07&&view().x<.28:Math.abs(view().x)<1e-6);
    const level=camera.position.y;
    const bank=()=>new T.Vector3(1,0,0).applyQuaternion(camera.quaternion).y;
    if(bicycle)assert.ok(Math.abs(bank())>.03&&Math.abs(bank())<.16);
    else for(let i=0;i<60;i++){
      const sign=i%2?1:-1;
      car.roll=car.rb.targetRoll=sign*.7;
      car.root.rotation.z=car.roll;
      car.yawRate=-sign;
      car.lateral=sign*2;
      car.rb.bodyX=sign;
      advance(1);
      assert.ok(Math.abs(bank())<1e-6&&Math.abs(view().x)<1e-6&&Math.abs(camera.position.x)<1e-6);
    }
    car.rb.travel.fill(0);car.rb.v[1]=-7;
    advance(60);
    assert.ok(Math.abs(view().x)<.003&&Math.abs(bank())<.002);
    car.rb.travel.fill(.1);
    advance(1);
    assert.ok(camera.position.y<level&&camera.position.y>level-.15);
    advance(60);
    assert.ok(Math.abs(camera.position.y-level)<.001);
    orbit.active=true;orbit.yaw=-Math.PI/2;
    advance(90);
    assert.ok(view().x<-.85&&Math.abs(bank())<.002);
  });
}

import {GameContext} from '../src/js/application/runtime.mjs';
test('real keyboard and chase camera follow consecutive opposite bends across the yaw seam',()=>{
  const sim=new GameContext().simulation;
  for(const [id,speed] of [['mtb',8],['sv650',18]]){
    const sp=sim.CAR_SPECS[id],car=sim.planCar(sp),wheels=sim.vehicleWheels(sp,()=>'tarmac');
    car.position=new T.Vector3();car.speed=speed;car.yaw=Math.PI-.08;
    car.wheelOmega.fill(speed/sp.wheelR);
    const camera=new T.PerspectiveCamera(65,1.6,.1,1000);
    const game={camera,car,race:{cameraMode:0,state:'racing'},track:{gates:[]},sun:new T.DirectionalLight()};
    const {updateCamera}=mount(T,game,clamp,lerp);
    const events={},input=createKeyboardInput({game,navigator:{},document:{querySelectorAll:()=>[]},
      $:()=>null,addEventListener:(name,fn)=>events[name]=fn});
    let previous;
    for(let i=0;i<120;i++){
      if(i===12)events.keydown({code:'KeyA',target:{}});
      if(i===48){events.keyup({code:'KeyA'});events.keydown({code:'KeyD',target:{}})}
      if(i===96)events.keyup({code:'KeyD'});
      sim.stepVehicleMotion(car,input.update(1/60),wheels,'tarmac',1/60,{manual:true,abs:true,optimalTyres:true});
      updateCamera(1/60);
      const dir=camera.getWorldDirection(new T.Vector3());
      if(previous)assert.ok(previous.angleTo(dir)<.09,id+' continuous view');
      previous=dir;
      const look=dir.x*Math.cos(car.yaw)-dir.z*Math.sin(car.yaw);
      if(id==='mtb'&&i===47)assert.ok(look>0,id+' sees left bend');
      if(id==='mtb'&&i===95)assert.ok(look<0,id+' sees right bend');
    }
  }
});

function manualBikeKeys(sim,car,wheels,surface){
  const {spec:sp}=car;
  const events={},input=createKeyboardInput({game:{car,race:{state:'racing'}},navigator:{},
    document:{querySelectorAll:()=>[]},$:()=>null,addEventListener:(name,fn)=>events[name]=fn});
  const press=code=>events.keydown({code,target:{},preventDefault(){}});
  const ride=frames=>{
    for(let i=0;i<frames;i++){
      const state=input.update(1/60);
      car.brakePedal=sim.stepBrakePressure(car.brakePedal||0,state.brake,1/60);
      sim.stepVehicleMotion(car,{...state,brake:car.brakePedal,motoAid:false},wheels,surface,1/60,
        {manual:true,abs:true,tc:2});
      assert.equal(car.motoAid,false);
      assert.ok(Math.abs(car.roll)<Math.PI/3&&Math.abs(car.pitch)<.5,sp.id+' '+surface);
    }
  };
  return {press,ride,release:code=>events.keyup({code})};
}

test('manual W + alternating A/D keeps all motorcycles upright without rider aid',()=>{
  const sim=new GameContext().simulation;
  for(const sp of Object.values(sim.CAR_SPECS).filter(s=>s.bike&&!s.bicycle)){
    for(const surface of ['tarmac','wet']){
      const car=sim.planCar(sp),wheels=sim.vehicleWheels(sp,()=>surface);
      const {press,release,ride}=manualBikeKeys(sim,car,wheels,surface);
      press('KeyW');
      ride(120);
      for(const code of ['KeyA','KeyD','KeyA','KeyD']){
        press(code);
        ride(45);
        assert.ok(car.yawRate*(code==='KeyA'?1:-1)>0,sp.id+' '+surface+' '+code);
        release(code);
      }
      ride(90);
      assert.ok(Math.abs(car.roll)<.02,sp.id+' returns upright');
    }
  }
});

test('manual A/S to D correction under braking stays controllable without rider aid',()=>{
  const sim=new GameContext().simulation;
  for(const sp of Object.values(sim.CAR_SPECS).filter(s=>s.bike&&!s.bicycle)){
    for(const surface of ['tarmac','wet']){
      const car=sim.planCar(sp),wheels=sim.vehicleWheels(sp,()=>surface);
      car.speed=18;
      car.wheelOmega.fill(car.speed/sp.wheelR);
      const {press,release,ride}=manualBikeKeys(sim,car,wheels,surface);
      press('KeyA');ride(60);
      const bank=car.roll;
      press('KeyS');ride(24);
      assert.ok(car.roll>bank+.04&&car.yawRate>0,sp.id+' '+surface+' rises while cornering');
      release('KeyA');press('KeyD');ride(12);
      release('KeyS');ride(48);
      assert.ok(car.yawRate<0&&car.roll>.15,sp.id+' '+surface+' changes direction');
      release('KeyD');ride(90);
      assert.ok(Math.abs(car.roll)<.025,sp.id+' '+surface+' settles');
    }
  }
});

import {bindThree} from '../src/js/presentation/three-renderer/three-context.mjs';
import {buildDriver} from '../src/js/presentation/three-renderer/car-driver.mjs';

test('motorcycle camera follows rider tuck while staying centered',()=>{
  bindThree(T);
  const spec=new GameContext().simulation.CAR_SPECS.r1;
  const driver=buildDriver(new T.Group(),{},spec,new T.MeshStandardMaterial());
  const car={spec,position:new T.Vector3(),yaw:0,roll:0,pitch:0,yawRate:0,speed:20,
    rb:{travel:[.04,.04],bodyX:0,bodyY:0},riderLean:{x:-1,y:-1},
    hoodCamera:new T.Vector3(0,1.4,.3),root:new T.Object3D()};
  const camera=new T.PerspectiveCamera(65,1.6,.1,1000);
  const game={car,camera,race:{state:'racing',cameraMode:1},track:{gates:[]},sun:new T.DirectionalLight()};
  const {updateCamera}=mount(T,game,clamp,lerp);
  const frame=()=>{driver.update(car);updateCamera(1/60)};
  frame();
  const start=camera.position.clone(),head=driver.joints.head.clone();
  car.rb.bodyX=.75;car.rb.bodyY=.8;
  frame();
  const delta=camera.position.clone().sub(start);
  assert.ok(Math.abs(delta.x)<1e-6&&delta.y<-.05&&delta.z>.05);
  const movement=driver.joints.head.clone().sub(head);
  assert.ok(movement.x>.1);
  assert.ok(movement.setX(0).distanceTo(delta)<1e-6);
  car.rb.bodyX=car.rb.bodyY=0;
  frame();
  assert.ok(driver.joints.head.distanceTo(head)<1e-6);
});

test('Space requests progressive rear braking without reverse or a front brake request',()=>{
  const sim=new GameContext().simulation,sp=sim.CAR_SPECS.sv650,car=sim.planCar(sp);
  const wheels=sim.vehicleWheels(sp,()=>'tarmac');
  car.speed=12;car.wheelOmega.fill(12/sp.wheelR);
  const {press,ride,release}=manualBikeKeys(sim,car,wheels,'tarmac');
  press('Space');ride(4);
  assert.ok(car.rb.rearPedal>.3&&car.rb.rearPedal<.6);
  ride(24);
  assert.equal(car.brakePedal,0);
  assert.equal(car.reverseGear,false);
  release('Space');ride(30);
  assert.equal(car.rb.rearPedal,0);
});

test('holding S on a motorcycle stops it and W launches without a reverse shift',()=>{
  const sim=new GameContext().simulation,sp=sim.CAR_SPECS.sv650,car=sim.planCar(sp);
  const wheels=sim.vehicleWheels(sp,()=>'tarmac');
  const {press,release,ride}=manualBikeKeys(sim,car,wheels,'tarmac');
  press('KeyS');ride(30);
  assert.ok(Math.abs(car.speed)<.05);
  ride(90);
  assert.ok(car.speed<-.4&&!car.reverseGear);
  assert.equal(car.gear,0);
  release('KeyS');press('KeyW');ride(60);
  assert.ok(car.speed>1&&car.gear===1);
});

test('walking back alternates planted boots, flexes knees and restores both pegs',()=>{
  bindThree(T);
  const sim=new GameContext().simulation;
  for(const id of ['monkey125','r1','vstrom650']){
    const spec=sim.CAR_SPECS[id],driver=buildDriver(new T.Group(),{},spec,new T.MeshStandardMaterial());
    const [left,right]=driver.joints.limbs;
    const pegs=[left.foot.clone(),right.foot.clone()];
    const floor=x=>x*.05;
    const lift=limb=>limb.foot.y-floor(limb.foot.x)-.06;
    driver.update({},1,floor,.25);
    assert.ok(Math.abs(lift(left))<1e-6&&lift(right)>.08);
    const knee=left.knee.clone(),z=left.foot.z;
    driver.update({},1,floor,.35);
    assert.ok(Math.abs(left.foot.z-z-.08)<1e-6);
    driver.update({},1,floor,.75);
    assert.ok(Math.abs(lift(right))<1e-6&&lift(left)>.08);
    assert.ok(knee.distanceTo(left.knee)>.03);
    driver.update({});
    assert.ok(left.foot.equals(pegs[0])&&right.foot.equals(pegs[1]));
  }
});

test('releasing S stops a walking motorcycle on level ground',()=>{
  const sim=new GameContext().simulation,sp=sim.CAR_SPECS.sv650,car=sim.planCar(sp);
  const {press,release,ride}=manualBikeKeys(sim,car,sim.vehicleWheels(sp,()=>'tarmac'),'tarmac');
  press('KeyS');ride(150);
  assert.ok(car.speed<-.8);
  release('KeyS');ride(60);
  assert.ok(Math.abs(car.speed)<.05,String(car.speed));
});
