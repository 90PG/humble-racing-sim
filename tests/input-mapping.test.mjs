import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createKeyboardInput} from '../src/js/application/input/keyboard-input.mjs';
import {CONTROL_ACTION,DEFAULT_PAD_BINDINGS,normalizePadBindings,reassignPadBinding,
  keyboardBindingLabel,gamepadBindingLabel,padButtonName,detectPadFamily,detectPadModel} from '../src/js/application/input/control-actions.mjs';

function makePad(index=0){
  return {index,id:'Test pad '+index,mapping:'standard',connected:true,axes:[0,0,0,0],
    buttons:Array.from({length:16},()=>({value:0,pressed:false}))};
}
function press(pad,index,value=1){
  pad.buttons[index].value=value;pad.buttons[index].pressed=value>.5;
}
function rig({ui=false,pads=[makePad()]}={}){
  const events={},settings={padBindings:normalizePadBindings()},game={car:{spec:{}},race:{state:'racing'}};
  const env={settings,game,navigator:{getGamepads:()=>pads},uiActive:()=>ui,
    document:{querySelectorAll:()=>[]},$:()=>null,addEventListener:(name,fn)=>events[name]=fn};
  return {input:createKeyboardInput(env),settings,events,pads,pad:pads[0],setUI(value){ui=value}};
}

test('default gamepad mapping preserves analog driving and one-shot shortcuts',()=>{
  const {input,pad}=rig();
  pad.axes[0]=.57;press(pad,7,.5);press(pad,6,.25);press(pad,0);press(pad,13);
  const state=input.update(1/60);
  assert.ok(Math.abs(state.steer+.5)<1e-6);
  assert.equal(state.throttle,.5);assert.equal(state.brake,.25);assert.equal(state.handbrake,true);
  assert.equal(input.consume('KeyR'),false);
  input.end();input.update(.5);assert.equal(input.consume('KeyR'),false);input.update(.05)
  assert.equal(input.consume('KeyR'),true);assert.equal(input.consume('KeyR'),false);
  input.end();input.update(1/60);assert.equal(input.consume('KeyR'),false);
});

test('connected gamepads outside slot zero and custom bindings use the shared action catalogue',()=>{
  const pad=makePad(2),{input,settings}=rig({pads:[null,pad]});
  settings.padBindings.camera={type:'button',index:2};
  settings.padBindings.throttle={type:'button',index:5};
  press(pad,2);press(pad,5,.6);
  const state=input.update(1/60);
  assert.equal(input.gamepad.index,2);assert.equal(state.throttle,.6);assert.equal(input.consume('KeyC'),true);
});

test('binding conflicts swap compatible actions and reject incompatible axis swaps',()=>{
  const defaults=normalizePadBindings();
  const swapped=reassignPadBinding(defaults,'reset',{type:'button',index:0});
  assert.equal(swapped.ok,true);assert.equal(swapped.swapped,'handbrake');
  assert.deepEqual(swapped.bindings.reset,{type:'button',index:0});
  assert.deepEqual(swapped.bindings.handbrake,{type:'button',index:13});
  const rejected=reassignPadBinding(defaults,'throttle',{type:'axis',index:2,sign:1});
  assert.equal(rejected.ok,false);assert.equal(rejected.conflict,'leanX');
  assert.deepEqual(defaults.throttle,DEFAULT_PAD_BINDINGS.throttle);
  const cleared=reassignPadBinding(defaults,'camera',null);
  assert.equal(cleared.ok,true);assert.equal(cleared.bindings.camera,null);
});

test('invalid persisted bindings fall back safely while explicit unassignment survives',()=>{
  const bindings=normalizePadBindings({steer:null,throttle:{type:'button',index:-4},camera:{type:'button',index:2},unknown:{type:'button',index:1}});
  assert.equal(bindings.steer,null);assert.deepEqual(bindings.throttle,DEFAULT_PAD_BINDINGS.throttle);
  assert.deepEqual(bindings.camera,{type:'button',index:2});assert.equal('unknown' in bindings,false);
  assert.equal(keyboardBindingLabel(CONTROL_ACTION.pause),'Esc / P / Tab');
  assert.match(gamepadBindingLabel({type:'button',index:0}),/^A /);
});

test('capture waits for neutral, reports one binding and cannot drive while listening',()=>{
  const {input,settings,pad}=rig();press(pad,0);press(pad,7);
  const results=[];input.captureBinding('camera',result=>results.push(result));
  input.update(1/60);assert.equal(results.length,0);assert.equal(input.state.throttle,0);
  press(pad,0,0);press(pad,7,0);input.update(1/60);
  press(pad,2);input.update(1/60);
  assert.deepEqual(results,[{action:'camera',binding:{type:'button',index:2}}]);
  assert.equal(input.capturing,null);assert.equal(input.state.throttle,0);
  settings.padBindings.camera=results[0].binding;
  press(pad,2,0);input.update(1/60);press(pad,2);input.update(1/60);
  assert.equal(input.consume('KeyC'),true);
});

test('Holding B and pressing Escape cancel capture without emitting a menu action',()=>{
  for(const cancel of ['button','key']){
    const {input,pad,events}=rig();const results=[];
    input.captureBinding('camera',result=>results.push(result));input.update(1/60);
    if(cancel==='button'){press(pad,1);for(let n=0;n<34;n++)input.update(1/60)}
    else events.keydown({code:'Escape',target:{},preventDefault(){}});
    input.update(1/60);
    assert.equal(results.length,1);assert.equal(results[0].cancelled,true);
    assert.equal(input.consumeUI('back'),false);assert.equal(input.state.throttle,0);
  }
});

test('menu context neutralizes driving and repeats directions without repeated confirm',()=>{
  const {input,pad}=rig({ui:true});press(pad,7);press(pad,13);
  let state=input.update(1/60);
  assert.equal(state.throttle,0);assert.equal(input.consumeUI('down'),true);assert.equal(input.consumeUI('down'),false);
  input.end();input.update(.34);assert.equal(input.consumeUI('down'),true);
  input.end();input.update(.12);assert.equal(input.consumeUI('down'),true);
  press(pad,0);input.end();input.update(1/60);
  assert.equal(input.consumeUI('confirm'),true);assert.equal(input.consumeUI('confirm'),false);
  press(pad,9);input.end();input.update(1/60);assert.equal(input.consumeUI('back'),true);
  assert.equal(input.consume('Escape'),false);
});

test('disconnect and blur require a released pad before analog input can resume',()=>{
  const {input,pad,events}=rig();press(pad,7);assert.equal(input.update(1/60).throttle,1);
  pad.connected=false;assert.equal(input.update(1/60).throttle,0);assert.equal(input.gamepad.connected,false);
  pad.connected=true;assert.equal(input.update(1/60).throttle,0);
  press(pad,7,0);input.update(1/60);press(pad,7);assert.equal(input.update(1/60).throttle,1);
  events.blur();assert.equal(input.update(1/60).throttle,0);
  press(pad,7,0);input.update(1/60);press(pad,7);assert.equal(input.update(1/60).throttle,1);
});

test('pad family detection recognizes Xbox, PlayStation, Nintendo and generic ids',()=>{
  assert.equal(detectPadFamily('Xbox 360 Controller (XInput STANDARD GAMEPAD Vendor: 045e Product: 028e)'),'xbox');
  assert.equal(detectPadFamily('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)'),'xbox');
  assert.equal(detectPadFamily('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'),'playstation');
  assert.equal(detectPadFamily('Sony Computer Entertainment Wireless Controller'),'playstation');
  assert.equal(detectPadFamily('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 05c4)'),'playstation');
  assert.equal(detectPadFamily('Wireless Controller'),'playstation'); // DS4 蓝牙裸名（部分 Chrome 不带 Vendor 后缀）
  assert.equal(detectPadFamily('PLAYSTATION(R)3 Controller'),'playstation');
  assert.equal(detectPadFamily('Nintendo Switch Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'),'nintendo');
  assert.equal(detectPadFamily('Joy-Con (L) (Vendor: 057e Product: 2006)'),'nintendo');
  assert.equal(detectPadFamily('Afterburner generic gamepad'),'generic');
  assert.equal(detectPadFamily(''),'generic');
  assert.equal(padButtonName(0),'A');assert.equal(padButtonName(9,'xbox'),'Menu');
  assert.equal(padButtonName(0,'playstation'),'×');assert.equal(padButtonName(3,'playstation'),'△');
  assert.equal(padButtonName(1,'nintendo'),'A');assert.equal(padButtonName(7,'nintendo'),'ZR');
  assert.equal(padButtonName(2,'generic'),'B2');assert.equal(padButtonName(99,'xbox'),null);
  assert.match(gamepadBindingLabel({type:'button',index:0},undefined,'playstation'),/^× /);
  assert.match(gamepadBindingLabel({type:'button',index:6},undefined,'nintendo'),/^ZL /);
  assert.match(gamepadBindingLabel({type:'button',index:2},undefined,'generic'),/^B2 /);
});

test('exact pad diagrams distinguish models with similar browser names',()=>{
  assert.equal(detectPadModel('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'),'xbox');
  assert.equal(detectPadModel('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)'),'xbox-one');
  assert.equal(detectPadModel('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'),'dualsense');
  assert.equal(detectPadModel('054c-0ce6-Wireless Controller'),'dualsense');
  assert.equal(detectPadModel('DualSense Wireless Controller'),'dualsense');
  assert.equal(detectPadModel('PS5 DualSense Wireless Controller'),'dualsense');
  assert.equal(detectPadModel('057e-2009-Pro Controller'),'switch-pro');
  assert.equal(detectPadModel('Nintendo Switch Pro Controller'),'switch-pro');
  for(const id of [
    'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 05c4)',
    'DualSense Edge Wireless Controller',
    'Joy-Con (L) (Vendor: 057e Product: 2006)',
    'Xbox 360 Controller (Vendor: 045e Product: 028e)',
    'Arcade Stick XInput',
  ])assert.equal(detectPadModel(id),'generic');
});

test('connected pads expose live values for the diagram and list inactive ones',()=>{
  const a=makePad(0),b=makePad(1),{input}=rig({pads:[a,b]});
  press(b,7,.8);b.axes[0]=.5;
  input.update(1/60);
  assert.equal(input.gamepad.index,1);
  assert.deepEqual(input.pads.map(p=>p.active),[false,true]);
  assert.equal(input.gamepad.buttons[7],.8);assert.equal(input.gamepad.axes[0],.5);
  press(b,7,0);press(a,0);input.update(1/60);
  assert.equal(input.gamepad.index,0);
  assert.deepEqual(input.pads.map(p=>p.active),[true,false]);
});

test('left stick follows screen axes, suppresses diagonal repeats and releases on center',()=>{
  const {input,pad}=rig({ui:true});
  for(const [x,y,dir] of [[1,0,'right'],[-1,0,'left'],[0,-1,'up'],[.7,.95,'down']]){
    pad.axes=[x,y];input.update(.016);
    assert.deepEqual(['up','down','left','right'].filter(d=>input.consumeUI(d)),[dir]);
    pad.axes=[0,0];input.end();input.update(.016);
  }
});

test('unassigned defaults stay cleared, Back is bindable and capture cannot leak to menus',()=>{
  const {input,pad,settings}=rig();
  settings.padBindings.handbrake=null;
  press(pad,0);assert.equal(input.update(.01).handbrake,false);press(pad,0,0);
  let result;
  input.captureBinding('horn',v=>result=v);input.update(.02);
  press(pad,1);input.update(.1);press(pad,1,0);input.update(.02);
  assert.deepEqual(result.binding,{type:'button',index:1});
  assert.equal(input.consumeUI('back'),false);
});

test('opening pause cannot immediately close it and resuming does not engage the handbrake',()=>{
  const {input,pad,setUI}=rig();
  press(pad,9);input.update(.016);assert.ok(input.consume('Escape'));
  setUI(true);input.update(.016);assert.equal(input.consumeUI('back'),false);
  press(pad,9,0);input.update(.016);press(pad,0);input.update(.016);assert.ok(input.consumeUI('confirm'));
  setUI(false);assert.equal(input.update(.016).handbrake,false);
  press(pad,0,0);input.update(.016);press(pad,0);assert.ok(input.update(.016).handbrake);
});

test('flight pitch, yaw and analogue curves use current bindings',()=>{
  const {input,pad,settings}=rig();
  settings.padBindings.pitch={type:'axis',index:1,sign:1};
  settings.padBindings.yaw={type:'axis',index:2,sign:1};
  settings.padDeadzone=.2;settings.padCurve=2;settings.padTrigger=2;
  pad.axes=[.6,1,-1,0];press(pad,7,.5);
  const state=input.update(.05);
  assert.ok(state.fly.pitch>0&&state.fly.yaw<0);
  assert.ok(Math.abs(state.steer+.25)<1e-6);assert.equal(state.throttle,.25);
});

test('manual transmission shifts once per request and rejects a downshift past redline',async()=>{
  const {GameContext}=await import('../src/js/application/runtime.mjs');
  const {CAR_SPECS,resetPowertrain,stepPowertrain}=new GameContext().simulation;
  const car={spec:CAR_SPECS.e90,manualTransmission:true};
  resetPowertrain(car);car.gear=1;car.shiftRequest=1;
  const tick=speed=>stepPowertrain(car,{throttle:.4,brake:0},speed,1/120);
  tick(10);assert.equal(car.gear,2);
  for(let i=0;i<120;i++)tick(10);
  assert.equal(car.gear,2);
  car.shiftRequest=-1;tick(70);assert.equal(car.gear,2);
  car.shiftRequest=-1;tick(10);assert.equal(car.gear,1);
});

test('native dialog handles Escape once without closing the menu underneath',()=>{
  const {input,events}=rig({ui:true});
  events.keydown({code:'Escape',target:{closest:selector=>selector==='dialog[open]'}});
  input.update(1/60);
  assert.equal(input.consume('Escape'),false);
  events.keyup({code:'Escape'});
  events.keydown({code:'Escape',target:{}});
  assert.equal(input.consume('Escape'),true);
});

test('takeover cancels capture and waits for release before accepting the new layout',()=>{
  const a=makePad(0),b=makePad(1);
  a.id='DualSense';b.id='Nintendo Switch Pro Controller';
  const {input}=rig({pads:[a,b],ui:true});
  input.update(.02);
  let result;
  input.captureBinding('horn',v=>result=v);input.update(.02);
  press(a,1);input.update(.25);
  press(b,1);input.update(.1);
  assert.equal(result.cancelled,true);
  assert.equal(input.ready,false);
  assert.equal(input.consumeUI('confirm'),false);
  press(a,1,0);press(b,1,0);input.update(.02);
  press(b,1);input.update(.02);
  assert.equal(input.consumeUI('confirm'),true);
  assert.equal(input.consumeUI('back'),false);
  b.id='DualSense';input.update(.02);
  assert.equal(input.ready,false);
  press(b,1,0);input.update(.02);
  press(b,1);input.update(.02);
  assert.equal(input.consumeUI('back'),true);
});
