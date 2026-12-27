import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GameContext,clamp,stepDigitalDriving} from '../src/js/application/runtime.mjs';
import {createKeyboardInput} from '../src/js/application/input/keyboard-input.mjs';
function driver({id='c6z06',kmh=0,surface='wet',front=surface,hz=60,esc=2,tc=2}={}){
  const game=new GameContext(),sim=game.simulation,sp=sim.CAR_SPECS[id];
  const car=sim.planCar(sp),wheels=sim.vehicleWheels(sp,(x,z)=>z>0?front:surface);
  car.speed=kmh/3.6;car.wheelOmega.fill(car.speed/sp.wheelR);
  const events={},settings=game.settings,assists={manual:true,abs:true,esc,tc};
  const input=createKeyboardInput({
    settings,game,navigator:{},document:{querySelectorAll:()=>[]},
    $:()=>null,addEventListener:(name,fn)=>events[name]=fn
  });
  function key(code,down=true){
    events[down?'keydown':'keyup']({code,target:{},preventDefault(){}});
  }
  function frame(){
    const controls=input.update(1/hz);
    sim.stepVehicleMotion(car,controls,wheels,surface,1/hz,assists);
    input.end();
    return car;
  }
  return {car,sim,key,input,frame,assists};
}

test('a short throttle press can meter power, brake cancels stored throttle and steering crosses centre promptly',()=>{
  for(const hz of [30,60,120,240]){
    const {key,input}=driver({hz});
    const advance=n=>{for(let i=0;i<n;i++)input.update(1/hz);return input.state};
    key('KeyA');key('ArrowUp');
    const state=advance(hz/10);
    assert.ok(state.throttle>.4&&state.throttle<.55);
    assert.equal(state.throttleTarget,1);
    assert.ok(state.steer>.3&&state.steer<.45);
    advance(hz/2);
    assert.equal(state.throttle,1);assert.equal(state.steer,1);
    key('KeyA',false);key('ArrowRight');key('KeyS');
    advance(1);
    assert.equal(state.throttle,0);
    key('KeyS',false);
    advance(hz/15-1);
    assert.ok(state.throttle<.4);
    assert.ok(state.steer<0&&state.steer>-.05);
  }
});

test('a 100 ms motorway correction is small, symmetric and repeatable at 30 through 240 Hz',()=>{
  const offsets=[];
  for(const hz of [30,60,120,240])for(const dir of [-1,1]){
    const {key,frame,car}=driver({id:'e90',kmh:120,hz});
    const code=dir===1?'KeyA':'KeyD';
    key(code);
    for(let i=0;i<hz/10;i++)frame();
    assert.ok(dir*car.steerAngle>.02&&dir*car.steerAngle<.05);
    assert.ok(dir*car.yawRate>.03);
    key(code,false);
    for(let i=hz/10;i<hz;i++){
      frame();
      assert.ok(car.escAct<.01);
    }
    assert.ok(Math.abs(car.steerAngle)<.005);
    offsets.push(dir*car.position.x);
  }
  assert.ok(Math.min(...offsets)>.15&&Math.max(...offsets)<.4);
  assert.ok(Math.max(...offsets)-Math.min(...offsets)<.04);
});

test('TC levels progressively limit wheel slip on wet launches across driven axles and differentials',()=>{
  for(const id of ['c6z06','e90','ek9','a3rally','taycan']){
    const peak=[];
    for(const tc of [0,1,2,3]){
      const {key,car,frame,assists}=driver({id,tc,hz:240});
      key('KeyW');
      let slip=0,cut=0;
      for(let i=0;i<480;i++){
        frame();
        slip=Math.max(slip,car.kappaDrive);
        cut=Math.max(cut,car.tcCut);
        assert.equal(car.escCut,0);
      }
      assert.equal(cut>0,tc>0);
      assert.ok(car.speed>3);
      peak.push(slip);
      assists.tc=0;frame();
      assert.equal(car.tcCut,0);
      assert.deepEqual(car.rb.tcRelease,[1,1,1,1]);
    }
    assert.ok(peak[0]>peak[1]&&peak[1]>peak[2]&&peak[2]>peak[3]&&peak[2]<.2,id);
  }
});

test('traction control brakes an unloaded drive wheel and respects brake fade',()=>{
  function launch(side,tc,temp){
    const {sim,car,assists}=driver({surface:'tarmac',esc:0,tc});
    const wheels=sim.vehicleWheels(car.spec,()=>'tarmac');
    car.brakeT=[25,temp];
    const controls={steer:0,throttle:.56,brake:0,handbrake:false};
    const ground=(x,z)=>({nx:0,ny:1,nz:0,h:z<0&&x*side>0?-.3:0});
    for(let i=0;i<35;i++)sim.stepVehicleMotion(car,controls,wheels,'tarmac',1/240,assists,1,null,ground);
    const i=side>0?3:2;
    assert.equal(car.rb.travel[i],0);
    assert.ok(car.rb.travel[i^1]>0&&car.speed>.1);
    return {spin:car.wheelOmega[i],temp:car.brakeT[1]};
  }
  for(const side of [-1,1]){
    const off=launch(side,0,25),on=launch(side,2,25),hot=launch(side,2,1000);
    assert.ok(off.temp<=25&&on.temp>25);
    assert.ok(on.spin<off.spin*.5&&hot.spin>on.spin);
  }
});

test('ESC helps a sustained front-axle slide in either direction, then releases for the handbrake',()=>{
  for(const dir of [-1,1]){
    const yaw=[];
    for(const esc of [0,1,2,3]){
      const {key,car,frame}=driver({id:'ek9',kmh:55,surface:'tarmac',front:'ice',esc});
      key('KeyW');key(dir>0?'KeyA':'KeyD');
      for(let i=0;i<90;i++)frame();
      yaw.push(dir*car.yaw);
      assert.equal(car.escAct>.05,esc>0);
      key('Space');frame();
      assert.equal(car.escAct,0);assert.equal(car.escCut,0);
    }
    assert.ok(yaw[3]>yaw[2]&&yaw[2]>yaw[1]&&yaw[1]>yaw[0]);
  }
});

test('ESC braking on lift is distinct from removing drive torque, with no state left at reset',()=>{
  const {sim,car,frame,assists}=driver({kmh:70,esc:3});
  car.lateral=-3.5;sim.ensureRb(car).w[1]=car.yawRate=.95;
  frame();
  assert.ok(car.escAct>.1);
  assert.equal(car.escCut,0);assert.equal(car.tcCut,0);
  assists.esc=0;frame();
  assert.equal(car.escAct,0);
  assists.esc=3;frame();
  assert.ok(car.escAct>.1);
  sim.resetPowertrain(car);
  assert.equal(car.escAct,0);assert.equal(car.rb,null);
});

test('higher ESC settings arrest a wet rear slide sooner in both directions',()=>{
  for(const dir of [-1,1]){
    let previous=Infinity;
    for(const esc of [0,1,2,3]){
      const {car,sim,frame}=driver({kmh:97.2,esc,tc:0,hz:240});
      car.lateral=-dir*2;
      sim.ensureRb(car).w[1]=car.yawRate=dir*1.25;
      let peak=0;
      for(let i=0;i<3*240;i++){
        frame();
        peak=Math.max(peak,Math.abs(Math.atan2(car.lateral,car.speed)));
      }
      assert.ok(peak<previous,'ESC '+esc+' peak sideslip '+peak);
      previous=peak;
      if(esc===3)assert.ok(peak<.41&&Math.abs(car.lateral)<.1&&Math.abs(car.yawRate)<.02&&car.escAct<.01);
    }
  }
});

test('traction control releases for the handbrake and never opposes engine braking or reversing',()=>{
  for(const controls of [{throttle:1,handbrake:true},{throttle:0},{throttle:0,brake:1,reverseRequest:true}]){
    const run=tc=>{
      const {car,sim,assists}=driver({kmh:controls.reverseRequest?0:34,esc:0,tc});
      const wheels=sim.vehicleWheels(car.spec,()=> 'ice');
      for(let i=0;i<240;i++){
        sim.stepVehicleMotion(car,{steer:0,brake:0,...controls},wheels,'ice',1/240,assists);
        assert.equal(car.tcCut,0);
      }
      return [car.speed,...car.wheelOmega];
    };
    assert.deepEqual(run(3),run(0));
  }
});

test('reverse engages from a stop, keeps R through the creep band and W returns forward drive',()=>{
  const {key,frame,car}=driver({kmh:0});
  key('KeyS');
  let reversing=false,creepR=false;
  for(let i=0;i<60*2;i++){
    frame();
    if(car.speed<=-.05)reversing=true;
    // 蠕行带（|speed|<0.4）不得落进空挡判据：旧口径在倒挡起步的头几帧把 R 显示成 N
    if(reversing&&car.speed<-.05&&car.speed>-.4)creepR=creepR||car.gear===-1;
    if(car.speed<-.8)break;
  }
  assert.ok(reversing,'reverse engaged');
  assert.ok(creepR,'gear stays R through the creep band');
  // 倒挡扭矩有附着上限后 rpm 不再挂红线，松 S 给 W 要能立刻回到前进驱动
  assert.ok(car.rpmVal<car.spec.redline,'rpm below redline while reversing');
  key('KeyS',false);key('KeyW');
  let cameBack=false;
  for(let i=0;i<60*3;i++){
    frame();
    if(car.speed>.5){cameBack=true;break}
  }
  assert.ok(cameBack,'W exits reverse, speed='+car.speed.toFixed(2));
});

test('full digital steering stays controllable on ice at speed',()=>{
  for(const id of ['ek9','c6z06','a3rally']){
    const {key,car,frame}=driver({id,kmh:120,surface:'ice'});
    key('KeyW');key('KeyA');
    for(let i=0;i<120;i++){
      if(i===90)key('KeyA',false);
      frame();
      assert.ok(Math.abs(Math.atan2(car.lateral,car.speed))<.32,id);
    }
    assert.ok(car.yaw>.12&&car.speed>22,id);
  }
});

test('driving taps between frames survive once, without a stale reverse request or stuck keys',()=>{
  const events={},pointer={},button={dataset:{control:'left'},classList:{toggle(){},remove(){}},
    addEventListener:(name,fn)=>pointer[name]=fn};
  const input=createKeyboardInput({
    game:{race:{state:'racing'}},navigator:{},document:{querySelectorAll:()=>[button]},
    $:()=>null,addEventListener:(name,fn)=>events[name]=fn
  });
  function tap(code){
    events.keydown({target:{},code,preventDefault(){}});
    events.keyup({code});
  }
  tap('KeyW');tap('ArrowRight');
  let s=input.update(.05);
  assert.equal(s.throttleTarget,1);
  assert.ok(s.steer<0);
  s=input.update(.05);
  assert.equal(s.throttleTarget,0);
  assert.equal(Math.abs(s.steer),0);
  tap('ArrowDown');
  s=input.update(.05);
  assert.equal(s.brake,1);
  assert.equal(s.reverseRequest,false);
  assert.equal(input.update(.05).brake,0);
  pointer.pointerdown({preventDefault(){}});
  pointer.pointerup();
  pointer.lostpointercapture();
  assert.ok(input.update(.05).steer>0);
  pointer.pointerdown({preventDefault(){}});
  pointer.pointercancel();
  assert.equal(Math.abs(input.update(.05).steer),0);
  tap('Space');events.blur();
  assert.equal(input.update(.05).handbrake,false);
});

test('each car has a steering profile and unwinds smoothly on dry and wet roads',()=>{
  const sim=new GameContext().simulation,dt=1/60;
  const assists={manual:true,abs:true,tc:2,esc:2};
  for(const sp of Object.values(sim.CAR_SPECS)){
    if(sp.bike)continue;
    const rack=sp.steering;
    assert.ok(rack?.turnInRate>0&&rack.shaftDampingNms>0&&rack.peakSlipRatio>0&&rack.peakSlipRatio<=1,sp.id);
    for(const digitalSteer of [true,false])for(const surface of ['tarmac','wet']){
      const label=[sp.id,surface,digitalSteer?'keys':'stick'].join(' ');
      const car=sim.planCar(sp),wheels=sim.vehicleWheels(sp,()=>surface);
      car.speed=Math.min(sp.topSpeed,80/3.6);
      car.wheelOmega.fill(car.speed/sp.wheelR);
      const controls={steer:0,throttle:0,brake:0,digitalSteer};
      function frame(raw){
        if(digitalSteer)stepDigitalDriving(controls,raw,0,dt,true);
        else controls.steer=raw;
        sim.stepVehicleMotion(car,controls,wheels,surface,dt,assists);
      }
      for(let i=0;i<48;i++)frame(1);
      const angle=car.steerAngle;
      assert.ok(angle>0,label);
      let half=Infinity;
      for(let i=1;i<=90;i++){
        frame(0);
        if(car.steerAngle<angle/2)half=Math.min(half,i*dt);
        assert.ok(car.steerAngle>-.22*angle,label+' excessive countersteer');
      }
      assert.ok(half>.09&&half<.6,label+' half time '+half);
      assert.ok(Math.abs(car.steerAngle)<.02&&Number.isFinite(car.yawRate),label);
    }
  }
});

test('release varies by model while a deliberate reversal crosses centre promptly',()=>{
  function elapsed(id,reverse=false){
    const {key,frame,car}=driver({id,kmh:80,hz:120,surface:'tarmac'});
    key('KeyA');
    for(let i=0;i<96;i++)frame();
    key('KeyA',false);
    if(reverse)key('KeyD');
    const threshold=reverse?0:car.steerAngle/2;
    for(let i=1;i<=60;i++)if(frame().steerAngle<threshold)return i/120;
    assert.fail(id+' did not unwind');
  }
  const sedan=elapsed('e90');
  assert.ok(elapsed('nd')<sedan&&sedan<elapsed('prado14'));
  assert.ok(elapsed('e90',true)<.18);
});

test('holding full steering avoids scrubbing the front tyres while retaining yaw response',()=>{
  for(const id of ['gti7','dc5','e90']){
    const {key,frame,car}=driver({id,kmh:80,hz:120,surface:'tarmac'});
    const frontArm=car.spec.wheelbase*(1-car.spec.wdF);
    key('KeyA');
    for(let i=0;i<60;i++)frame();
    let slip=0,yaw=0;
    for(let i=0;i<60;i++){
      frame();
      slip+=car.steerAngle-Math.atan2(car.lateral+frontArm*car.yawRate,car.speed);
      yaw+=car.yawRate;
    }
    assert.ok(slip/60*180/Math.PI<12.7&&yaw/60>.44,id);
  }
});
