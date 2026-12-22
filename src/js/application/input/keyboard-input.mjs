// 键盘/触屏/手柄输入装配（自 472-input.js 迁移）。
// DOM/页面态经 env 注入：settings、game、demo、navigator、document、\$(选择器)、addEventListener。
// 数字斜坡与钳制来自 simulation 层同一单例（math.mjs），沙箱测试直接传桩 env。
import {clamp,stepDigitalDriving} from "../../simulation/math.mjs";

export function createKeyboardInput(env){
function makeInput(){
  const keys=new Set(),pressed=new Set();
  // A press and release can both be dispatched between two simulation
  // samples. Keep one edge until update, independently of shortcut events.
  const taps=new Set();
  const held=code=>keys.has(code)||taps.has(code);
  const touch={left:false,right:false,gas:false,brake:false,hand:false};
  const digital={steer:0,throttle:0};
  // 骑手重心斜坡状态（键盘 Q·E 的数字整形；模拟量摇杆直接写入 state.lean）。
  const lean={x:0,y:0};
  // 飞行轴（477-flight 消费；不飞行时空转，不触碰任何汽车路径）：
  // 俯仰 S/↓ 拉杆抬头(+1)、W/↑ 推杆低头(−1)（真实杆系"拉杆抬头"手感，数字斜坡整形）；
  // 横滚与汽车转向同键同摇杆（state.steer 直用，右压杆=+1 同号）；方向舵 Q 左舵(−1)/E 右舵(+1)；
  // 油门是杆位（增量保持，非踏板）：Shift/RT 加、Ctrl/LT 减。襟翼 C 键由 477 消费 pressed
  const fly={pitch:0,yaw:0,throttle:0};
  const state={steer:0,throttle:0,brake:0,handbrake:false,digitalSteer:false,digitalThrottle:false,reverseRequest:false,
    lean,fly};
  env.addEventListener('keydown',e=>{
    const editor=e.target.closest?.('input,textarea,select,[contenteditable="true"]');
    if(editor&&!['Escape','Enter','NumpadEnter'].includes(e.code))return;
    if(e.target.closest?.('button')&&['Enter','NumpadEnter','Space'].includes(e.code))return;
    if(e.code==='Tab'&&e.target.closest?.('#quick-nav,#bigmap-tp,#bigmap-coord,#bigmap-results'))return; // 坐标与搜索输入框里 Tab 留给原生焦点（不关大地图）
    if(e.code==='Tab'&&['title','finished'].includes(env.game.race?.state))return;
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab'].includes(e.code))e.preventDefault();
    if(!keys.has(e.code)){
      pressed.add(e.code);
      if(!e.repeat&&env.game.race?.state==='racing')taps.add(e.code);
    }
    keys.add(e.code);
  });
  env.addEventListener('keyup',e=>keys.delete(e.code));
  const touchButtons=env.document.querySelectorAll('[data-control]');
  function release(){
    Object.assign(state,{steer:0,throttle:0,throttleTarget:0,brake:0,reverseRequest:false,
      digitalSteer:false,digitalThrottle:false,handbrake:false});
    keys.clear();pressed.clear();taps.clear();
    digital.steer=digital.throttle=0;
    lean.x=lean.y=0;
    for(const b of touchButtons){touch[b.dataset.control]=false;b.classList.remove('active')}
  }
  env.addEventListener('blur',release);
  for(const b of touchButtons){
    const set=value=>{
      const control=b.dataset.control;
      if(value&&env.game.race?.state==='racing')taps.add(control);
      touch[control]=value;
      b.classList.toggle('active',value);
    };
    b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}set(true)});
    b.addEventListener('pointerup',()=>set(false));
    b.addEventListener('pointercancel',()=>{taps.delete(b.dataset.control);set(false)});
    b.addEventListener('lostpointercapture',()=>set(false));
  }
  // 触屏转向为左右按钮（[data-control="left"/"right"]）：按住即该侧满舵，与键盘 A/D 走同一条数字斜坡，
  // 松手回正——按钮的按下/松开由上面的 [data-control] 通道写入 touch.left/right，update 里直接参与转向计算。
  env.$('touch')?.addEventListener('contextmenu',e=>e.preventDefault()); // 长按不弹系统菜单

  return {state,release,
    update(dt){
      const steer=Number(held('KeyD')||held('ArrowRight')||touch.right||taps.has('right'))
        -Number(held('KeyA')||held('ArrowLeft')||touch.left||taps.has('left'));
      const gas=held('KeyW')||held('ArrowUp')||touch.gas||taps.has('gas');
      const braking=keys.has('KeyS')||keys.has('ArrowDown')||touch.brake;
      const brake=braking||taps.has('KeyS')||taps.has('ArrowDown')||taps.has('brake');
      const gp=env.navigator.getGamepads?.()[0],axis=gp?.axes[0]||0;
      const stick=Math.sign(axis)*clamp((Math.abs(axis)-.14)/.86,0,1);
      const analogGas=gp?.buttons[7]?.value||0,analogBrake=gp?.buttons[6]?.value||0;
      const handbrake=held('Space')||touch.hand||taps.has('hand')||!!gp?.buttons[0]?.pressed;
      taps.clear();
      // 骑手重心轴（摩托 Direct Lean 之上的人车分离层）：手柄右摇杆 X/Y 模拟量（同 14% 死区），
      // 键盘 Q（左挂）/ E（右挂）走数字斜坡（3.5/s 打入、6/s 回中——重心移动不该瞬移）。
      // 符号与转向同约定：x 正=挂向内侧（与 state.steer 左正一致，设备向右为正故取负）；
      // y 正=前倾俯身（压翘头），负=出弯后仰（翘头技术）。消费端在 490 的 riderSteer/balanceRider。
      const rStickX=gp?.axes[2]||0,rStickY=gp?.axes[3]||0;
      const leanStickX=Math.abs(rStickX)>.14?-Math.sign(rStickX)*clamp((Math.abs(rStickX)-.14)/.86,0,1):0;
      const leanStickY=Math.abs(rStickY)>.14?-Math.sign(rStickY)*clamp((Math.abs(rStickY)-.14)/.86,0,1):0;
      const leanKey=Number(keys.has('KeyQ'))-Number(keys.has('KeyE'));
      const leanTarget=leanStickX||leanKey;
      lean.x+=clamp(leanTarget-lean.x,-(leanTarget?3.5:6)*dt,(leanTarget?3.5:6)*dt);
      lean.y=leanStickY;
      // 飞行轴整形（见 state.fly 注释）。俯仰"拉杆抬头"：S/↓=+1；回中斜坡比打入快（姿态不该漂）
      const pitchKey=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);
      fly.pitch+=clamp(pitchKey-fly.pitch,-(pitchKey?2.2:3.2)*dt,(pitchKey?2.2:3.2)*dt);
      const yawKey=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
      fly.yaw+=clamp(yawKey-fly.yaw,-(yawKey?2.5:4)*dt,(yawKey?2.5:4)*dt);
      const thrKey=Number(keys.has('ShiftLeft')||keys.has('ShiftRight'))-Number(keys.has('ControlLeft')||keys.has('ControlRight'));
      if(thrKey)fly.throttle=clamp(fly.throttle+thrKey*.55*dt,0,1);
      if(analogGas>.05)fly.throttle=clamp(fly.throttle+analogGas*.6*dt,0,1);
      if(analogBrake>.05)fly.throttle=clamp(fly.throttle-analogBrake*.6*dt,0,1);
      const gasTarget=Number(gas&&!brake);
      // 数字斜坡只做"键→满锁请求"的输入整形；速度敏感、防搓磨、松手自回正与滑移接管由 490 的
      // 转向助理闭环负责（kbSteerCommand：满键=前轴目标滑移角，随车况连续收放）。AI 直通不经过助理。
      stepDigitalDriving(digital,steer,gasTarget,dt,true);
      if(brake)digital.throttle=0;

      // 输入设备向右为正，车身朝 +Z 时正偏航转向镜头左侧。
      // 两轮车由固定物理子步处理点按和换向，避免先经过汽车斜坡。
      const riding=env.game.car?.spec?.bike&&!env.flying;
      state.steer=-(stick||(riding?steer:digital.steer));
      state.digitalSteer=!stick;
      // 短按保留细小行程，按到底仍有完整扭矩。只整形数字输入。
      const keyGas=digital.throttle*(.68+.32*digital.throttle);
      state.throttle=Math.max(keyGas,analogGas);
      // 原始油门意图（不经过数字斜坡）：音频负荷直接跟随，按键即有声浪响应；
      // 车辆物理仍用上面的 state.throttle 斜坡，兼顾键盘可控性。
      state.throttleTarget=Math.max(brake?0:gasTarget,analogGas);
      state.digitalThrottle=keyGas>analogGas;
      // 按键直接请求全刹，液压建压统一在车辆物理里处理。
      state.brake=brake?1:analogBrake;
      state.handbrake=handbrake;
      // 倒挡只读取物理刹键：按住刹车且几乎静止即倒。
      state.reverseRequest=(braking||analogBrake>.05)&&!gas&&analogGas<.02;
      const gpPause=!!gp?.buttons[9]?.pressed,gpReset=!!gp?.buttons[3]?.pressed;
      if(gpPause&&!this.gpPause)pressed.add('Escape');
      if(gpReset&&!this.gpReset)pressed.add('KeyR');
      this.gpPause=gpPause;this.gpReset=gpReset;
      return state;
    },
    consume(code){return pressed.delete(code)},
    end(){pressed.clear()}
  };
}

return makeInput();
}
