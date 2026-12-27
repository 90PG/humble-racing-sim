// 键盘/触屏/手柄输入装配（自 472-input.js 迁移）。
// 动作目录同时供设置 UI 和运行输入使用；DOM/页面态经 env 注入，便于沙箱测试。
import {clamp,stepDigitalDriving} from "../../simulation/math.mjs";
import {BINDABLE_ACTIONS,CONTROL_ACTION,DEFAULT_PAD_BINDINGS,menuPadButtons,detectPadFamily} from "./control-actions.mjs";

const DEADZONE=.14;
const DRIVING_KEYS=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'Space','KeyQ','KeyE','ShiftLeft','ShiftRight','ControlLeft','ControlRight']);
const UI_DIRECTIONS={up:[12,1,-1],down:[13,1,1],left:[14,0,-1],right:[15,0,1]};
const buttonValue=button=>button?(Number.isFinite(button.value)?button.value:button.pressed?1:0):0;
const axisValue=(pad,index)=>Number.isFinite(pad?.axes?.[index])?pad.axes[index]:0;
function shaped(value,settings){
  const dz=settings?.padDeadzone??DEADZONE;
  return Math.sign(value)*clamp((Math.abs(value)-dz)/(1-dz),0,1)**(settings?.padCurve??1);
}

export function createKeyboardInput(env){
function makeInput(){
  const keys=new Set(),pressed=new Set(),uiPressed=new Set();
  // A press and release can both be dispatched between two simulation samples.
  const taps=new Set();
  const held=code=>keys.has(code)||taps.has(code);
  const touch={left:false,right:false,gas:false,brake:false,hand:false};
  const digital={steer:0,throttle:0};
  const lean={x:0,y:0};
  const fly={pitch:0,yaw:0,throttle:0};
  const state={steer:0,throttle:0,brake:0,handbrake:false,digitalSteer:false,digitalThrottle:false,reverseRequest:false,
    lean,fly};
  const touchButtons=env.document.querySelectorAll('[data-control]');
  let capture=null,activeIndex=-1,seenPad=false,currentPad=null,currentPadIndex=-1,requirePadNeutral=false;
  let padActionHeld=Object.create(null),menuHeld=Object.create(null),menuRepeat=Object.create(null);
  let connectedPads=[],seenPadKey='',currentId='';
  const activity=new Map();
  let resetTime=0,wasUI=null,wasNeutral=true,lastDt=0,activeDevice=false;
  function usePad(on,changed=false){
    if(!changed&&on===activeDevice)return;
    activeDevice=on;env.deviceChanged?.(on);
  }
  env.addEventListener('pointerdown',()=>usePad(false));

  function clearDriving(clearKeys=true){
    Object.assign(state,{steer:0,throttle:0,throttleTarget:0,brake:0,reverseRequest:false,
      digitalSteer:false,digitalThrottle:false,handbrake:false});
    taps.clear();digital.steer=digital.throttle=0;
    lean.x=lean.y=0;fly.pitch=fly.yaw=0;if(!env.flying)fly.throttle=0;
    if(clearKeys)keys.clear();
    for(const b of touchButtons){touch[b.dataset.control]=false;b.classList.remove('active')}
  }
  function finishCapture(result){
    const pending=capture;capture=null;requirePadNeutral=true;
    uiPressed.clear();padActionHeld=Object.create(null);menuHeld=Object.create(null);
    pending?.callback?.(result);
  }
  function cancelCapture(reason='cancel'){
    if(capture)finishCapture({action:capture.action,cancelled:true,reason});
  }
  function release(){
    resetTime=0;clearDriving();pressed.clear();uiPressed.clear();
    padActionHeld=Object.create(null);menuHeld=Object.create(null);menuRepeat=Object.create(null);
    requirePadNeutral=true;
    cancelCapture('blur');
  }
  env.addEventListener('keydown',e=>{
    usePad(false);
    if(capture){
      if(e.code==='Escape'){e.preventDefault();cancelCapture('keyboard')}
      return;
    }
    // 原生模态弹窗已由浏览器处理 Esc，不能在下一帧再次退出父菜单。
    if(e.code==='Escape'&&e.target.closest?.('dialog[open]'))return;
    const editor=e.target.closest?.('input,textarea,select,[contenteditable="true"]');
    if(editor&&!['Escape','Enter','NumpadEnter'].includes(e.code))return;
    if(e.target.closest?.('button,a[href],summary,[role="button"]')&&['Enter','NumpadEnter','Space'].includes(e.code))return;
    if(e.code==='Tab'&&e.target.closest?.('#quick-nav,#bigmap-tp,#bigmap-coord,#bigmap-results'))return;
    if(e.code==='Tab'&&['title','finished'].includes(env.game.race?.state))return;
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab'].includes(e.code))e.preventDefault();
    // 浮层方向键/驾驶键不再进入车辆通道；overlayNav 仍会收到同一个 DOM 事件。
    if(env.uiActive?.()&&DRIVING_KEYS.has(e.code))return;
    if(!keys.has(e.code)){
      pressed.add(e.code);
      if(!e.repeat&&env.game.race?.state==='racing')taps.add(e.code);
    }
    keys.add(e.code);
  });
  env.addEventListener('keyup',e=>keys.delete(e.code));
  env.addEventListener('blur',release);
  env.document.addEventListener?.('visibilitychange',()=>{if(env.document.hidden)release()});
  for(const b of touchButtons){
    const set=value=>{
      const control=b.dataset.control;
      if(value&&env.game.race?.state==='racing'&&!env.uiActive?.())taps.add(control);
      touch[control]=value&&!env.uiActive?.();
      b.classList.toggle('active',touch[control]);
    };
    b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}set(true)});
    b.addEventListener('pointerup',()=>set(false));
    b.addEventListener('pointercancel',()=>{taps.delete(b.dataset.control);set(false)});
    b.addEventListener('lostpointercapture',()=>set(false));
  }
  env.$('touch')?.addEventListener('contextmenu',e=>e.preventDefault());

  function readPads(){
    let pads=[];
    try{pads=[...(env.navigator.getGamepads?.()||[])]}catch{}
    const connected=[];
    for(let slot=0;slot<pads.length;slot++){
      const pad=pads[slot];if(!pad||pad.connected===false)continue;
      const index=Number.isInteger(pad.index)?pad.index:slot;
      const active=Array.from({length:pad.buttons?.length||0},(_,i)=>buttonValue(pad.buttons[i])>.5).some(Boolean)
        ||Array.from({length:pad.axes?.length||0},(_,i)=>Math.abs(axisValue(pad,i))>.55).some(Boolean);
      const was=activity.get(index)||false;
      if(active&&!was&&index!==activeIndex){activeIndex=index;requirePadNeutral=seenPad}
      activity.set(index,active);connected.push({pad,index});
    }
    for(const index of activity.keys())if(!connected.some(item=>item.index===index))activity.delete(index);
    connectedPads=connected.map(item=>({id:item.pad.id||'Gamepad',index:item.index}));
    let selected=connected.find(item=>item.index===activeIndex);
    if(!selected){selected=connected[0]||null;activeIndex=selected?.index??-1}
    if(selected&&!seenPad){seenPad=true;requirePadNeutral=false;padActionHeld=Object.create(null)}
    // 测试桩/提前接管的手柄不会走浏览器 gamepadconnected 事件：集合或 id 变了就补发一条，
    // 让按键提示（确认/返回键随家族换名）与控件面板同步。须在 currentPad 落定后补发。
    const padKey=connected.map(item=>item.index+':'+item.pad.id).join('|');
    const emitPadEvents=()=>{
      if(padKey===seenPadKey)return;
      seenPadKey=padKey;
      try{env.dispatchEvent?.(new Event(padKey?'gamepadconnected':'gamepaddisconnected'))}catch{}
    };
    if(currentPad&&!connected.some(item=>item.index===currentPadIndex)){
      requirePadNeutral=true;cancelCapture('disconnect');usePad(false);env.disconnected?.();
    }
    if(!selected){resetTime=0;currentPad=null;currentPadIndex=-1;padActionHeld=Object.create(null);menuHeld=Object.create(null);emitPadEvents();return}
    // 设备列表不变也可能换人操作，同一插槽也可能换手柄。
    const changed=currentPad&&(currentPadIndex!==activeIndex||currentId!==selected.pad.id);
    if(changed){
      requirePadNeutral=true;cancelCapture('disconnect');resetTime=0;uiPressed.clear();
      padActionHeld=Object.create(null);menuHeld=Object.create(null);menuRepeat=Object.create(null);
    }
    currentPad=selected.pad;currentPadIndex=activeIndex;currentId=currentPad.id;
    if(changed||activity.get(activeIndex)||seenPadKey!==padKey)usePad(true,changed);
    emitPadEvents();
  }
  function rawBinding(pad,binding){
    if(!pad||!binding)return 0;
    if(binding.type==='button')return buttonValue(pad.buttons?.[binding.index]);
    return axisValue(pad,binding.index)*(binding.sign<0?-1:1);
  }
  function neutralPad(pad){
    if(!pad)return true;
    for(let i=0;i<(pad.buttons?.length||0);i++)if(buttonValue(pad.buttons[i])>.2)return false;
    for(let i=0;i<(pad.axes?.length||0);i++)if(Math.abs(axisValue(pad,i))>Math.max(.2,env.settings?.padDeadzone||0))return false;
    return true;
  }
  function captureInput(pad,dt){
    if(!capture||!pad)return;
    const action=CONTROL_ACTION[capture.action];
    if(!capture.ready){if(neutralPad(pad))capture.ready=true;return}
    const {back}=menuPadButtons(detectPadFamily(pad.id));
    if(buttonValue(pad.buttons?.[back])>.5){
      capture.hold=(capture.hold||0)+dt;
      if(capture.hold>=.55)cancelCapture('gamepad');
      return;
    }
    if(capture.hold){
      capture.hold=0;
      if(action.kind!=='axis')finishCapture({action:action.id,binding:{type:'button',index:back}});
      return;
    }
    let binding=null;
    if(action.kind!=='axis'){
      for(let i=0;i<(pad.buttons?.length||0);i++)if(buttonValue(pad.buttons[i])>.65){binding={type:'button',index:i};break}
    }
    if(!binding&&action.kind!=='button'){
      for(let i=0;i<(pad.axes?.length||0);i++){
        const value=axisValue(pad,i);
        if(Math.abs(value)>.65){binding={type:'axis',index:i,sign:action.kind==='analog'&&value<0?-1:1};break}
      }
    }
    if(binding)finishCapture({action:action.id,binding});
  }
  function menuInput(pad,dt){
    if(!pad)return;
    // 任天堂惯例：东侧 A（标准位 1）确认、底部 B（标准位 0）返回；其余家族 0 确认 1 返回。
    // 只影响菜单导航（uiActive 时才走这里），驾驶键位照走 settings.padBindings。
    const {confirm,back}=menuPadButtons(detectPadFamily(pad.id));
    const dominant=Math.abs(axisValue(pad,0))>=Math.abs(axisValue(pad,1))?0:1;
    for(const [direction,[button,axis,sign]] of Object.entries(UI_DIRECTIONS)){
      const down=buttonValue(pad.buttons?.[button])>.5||(axis===dominant&&axisValue(pad,axis)*sign>(menuHeld[direction] ? .4 : .55));
      if(down&&!menuHeld[direction]){uiPressed.add(direction);menuRepeat[direction]=.34;menuHeld[direction+'Time']=0}
      else if(down){
        menuHeld[direction+'Time']+=dt;menuRepeat[direction]-=dt;
        if(menuRepeat[direction]<=0){uiPressed.add(direction);menuRepeat[direction]+=menuHeld[direction+'Time']>1?.065:.11}
      }
      menuHeld[direction]=down;
    }
    for(const [action,index] of [['confirm',confirm],['back',back],['menu',9],['back',9],['view',8],['ls',10],['rs',11],['lt',6],['rt',7],['previousTab',4],['nextTab',5],['customize',3],['spec',2]]){
      const down=buttonValue(pad.buttons?.[index])>.5,key=action+index;
      if(down&&!menuHeld[key])uiPressed.add(action);
      menuHeld[key]=down;
    }
  }
  function actionInputs(pad,dt){
    const analog={gas:0,brake:0,steer:0,leanX:0,leanY:0,handbrake:0};
    if(!pad)return analog;
    const settings=env.settings,bindings=env.bindings?.()||settings?.padBindings||DEFAULT_PAD_BINDINGS;
    for(const action of BINDABLE_ACTIONS){
      const raw=rawBinding(pad,Object.hasOwn(bindings,action.id)?bindings[action.id]:DEFAULT_PAD_BINDINGS[action.id]);
      if(action.id==='throttle')analog.gas=clamp(raw,0,1)**(settings?.padTrigger??1);
      else if(action.id==='brake')analog.brake=clamp(raw,0,1)**(settings?.padTrigger??1);
      else if(action.kind==='axis')analog[action.id]=shaped(raw,settings);
      else if(action.id==='handbrake')analog.handbrake=raw>.5?1:0;
      else{
        let down=raw>.5;
        if(action.id==='reset'){
          resetTime=down?resetTime+dt:0;
          down=resetTime>=.55;
        }
        if(down&&!padActionHeld[action.id])pressed.add(action.code);
        padActionHeld[action.id]=down;
      }
    }
    return analog;
  }

  return {state,release,
    get usingPad(){return activeDevice},
    get dt(){return lastDt},
    get resetProgress(){return resetTime/.55},
    heldAction:id=>!!padActionHeld[id],
    get ready(){return !requirePadNeutral&&!capture},
    get capturing(){return capture?.action||null},
    get pads(){return connectedPads.map(pad=>({...pad,active:pad.index===activeIndex}))},
    get gamepad(){return currentPad?{connected:true,id:currentPad.id||'Gamepad',index:activeIndex,mapping:currentPad.mapping||'',
      buttons:Array.from(currentPad.buttons||[],buttonValue),
      axes:Array.from(currentPad.axes||[],value=>Number.isFinite(value)?value:0)}
      :{connected:false,id:'',index:-1,mapping:'',buttons:[],axes:[]}},
    captureBinding(action,callback){
      if(!CONTROL_ACTION[action]?.kind)throw new Error('Unknown bindable action: '+action);
      capture={action,callback,ready:false};clearDriving();pressed.clear();uiPressed.clear();
      requirePadNeutral=false;menuHeld=Object.create(null);
    },
    cancelCapture,
    consumeUI(action){return uiPressed.delete(action)},
    update(dt){
      lastDt=dt;readPads();
      if(capture){captureInput(currentPad,dt);clearDriving();return state}
      if(requirePadNeutral&&currentPad){
        clearDriving(false);
        if(neutralPad(currentPad)){requirePadNeutral=false;padActionHeld=Object.create(null);menuHeld=Object.create(null)}
        else return state;
      }
      const ui=!!env.uiActive?.(),heldAcrossTransition=!wasNeutral;
      wasNeutral=neutralPad(currentPad);
      if(wasUI===null)wasUI=ui;
      if(wasUI!==ui){
        resetTime=0;wasUI=ui;padActionHeld=Object.create(null);
        if(heldAcrossTransition&&!wasNeutral){
          requirePadNeutral=true;clearDriving();return state;
        }
      }
      if(ui){
        menuInput(currentPad,dt);clearDriving();return state;
      }
      menuHeld=Object.create(null);menuRepeat=Object.create(null);
      const analog=actionInputs(currentPad,dt);
      const steer=Number(held('KeyD')||held('ArrowRight')||touch.right||taps.has('right'))
        -Number(held('KeyA')||held('ArrowLeft')||touch.left||taps.has('left'));
      const gas=held('KeyW')||held('ArrowUp')||touch.gas||taps.has('gas');
      const braking=keys.has('KeyS')||keys.has('ArrowDown')||touch.brake;
      const brake=braking||taps.has('KeyS')||taps.has('ArrowDown')||taps.has('brake');
      const handbrake=held('Space')||touch.hand||taps.has('hand')||!!analog.handbrake;
      taps.clear();
      // 右摇杆 X/Y 是骑手重心模拟量；Q/E 仍走原有数字斜坡。
      const leanKey=Number(keys.has('KeyQ'))-Number(keys.has('KeyE'));
      const leanTarget=-analog.leanX||leanKey;
      lean.x+=clamp(leanTarget-lean.x,-(leanTarget?3.5:6)*dt,(leanTarget?3.5:6)*dt);
      lean.y=-analog.leanY;
      // 飞行轴与汽车共用方向/油刹绑定。
      const pitchKey=analog.pitch||(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
      fly.pitch+=clamp(pitchKey-fly.pitch,-(pitchKey?2.2:3.2)*dt,(pitchKey?2.2:3.2)*dt);
      const yawKey=analog.yaw||Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
      fly.yaw+=clamp(yawKey-fly.yaw,-(yawKey?2.5:4)*dt,(yawKey?2.5:4)*dt);
      const thrKey=Number(keys.has('ShiftLeft')||keys.has('ShiftRight'))-Number(keys.has('ControlLeft')||keys.has('ControlRight'));
      if(!env.flying)fly.throttle=0;
      else if(thrKey)fly.throttle=clamp(fly.throttle+thrKey*.55*dt,0,1);
      if(env.flying&&analog.gas>.05)fly.throttle=clamp(fly.throttle+analog.gas*.6*dt,0,1);
      if(env.flying&&analog.brake>.05)fly.throttle=clamp(fly.throttle-analog.brake*.6*dt,0,1);
      const gasTarget=Number(gas&&!brake);
      stepDigitalDriving(digital,steer,gasTarget,dt,true);
      if(brake)digital.throttle=0;
      const riding=env.game.car?.spec?.bike&&!env.flying;
      state.steer=-(analog.steer||(riding?steer:digital.steer));
      state.digitalSteer=!analog.steer;
      const keyGas=digital.throttle*(.68+.32*digital.throttle);
      state.throttle=Math.max(keyGas,analog.gas);
      state.throttleTarget=Math.max(brake?0:gasTarget,analog.gas);
      state.digitalThrottle=keyGas>analog.gas;
      state.brake=brake?1:analog.brake;
      state.handbrake=handbrake;
      state.reverseRequest=!riding&&(braking||analog.brake>.05)&&!gas&&analog.gas<.02;
      return state;
    },
    consume(code){return pressed.delete(code)},
    end(){pressed.clear();uiPressed.clear()}
  };
}

return makeInput();
}
