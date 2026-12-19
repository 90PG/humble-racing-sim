// ===== 飞行模式（调研报告 §6 阶段 B3/B4/C）：SK-172 从路面起降 =====
// 架构：与汽车物理并行的玩家对象——汽车原地停放（物理暂停），焦点对象切到飞机，
// 流式地形/阴影太阳/相机全部跟焦点（carFocus()）；AI/交通对飞机不可见（玩家专属，报告风险 1）。
// 物理 = simulation/flight/flight-motion.mjs 的 stepFlight：气动力由 weather.atmo 的 airAt(alt)
// 驱动（风剖面+Dryden 湍流+ISA 密度），起落架走 contactHeight/contactNormal 同款多层接地。
// 切换：J 键（路面静止任意时刻）；飞完切回 J 回到汽车原位。襟翼 C 键三档循环。
// 手感：flightAssist 姿态环默认开（杆量=目标姿态±25°/±45°，见 flight-motion）；油门是杆位（Shift/Ctrl）。
'use strict';
let flying=false;
const plane={spec:null,sim:null,rb:null,filt:null,position:new T.Vector3(),velocity:new T.Vector3(),
  speed:0,airspeed:0,alt:0,vspeed:0,aoa:0,stalled:false,onGround:true,pitch:0,roll:0,yaw:0,
  heading:0,throttle:0,flaps:0,brakeOn:false,trackIndex:0,root:null,prop:null,model:null,hud:null,hudT:0,nearT:0};

// 焦点对象：流式地形（230）、阴影太阳（100）、相机（500）跟着它走。飞行时是飞机，否则是汽车
function carFocus(){return flying?plane:game.car}
function planeSpawn(){
  const c=game.car;
  const stand=game.track.nation==='nz'&&typeof NZPP!=='undefined'&&
    Math.hypot(c.position.x-NZPP.x-NZPP.stand.x,c.position.z-NZPP.z-NZPP.stand.z)<23;
  plane.fromNZPP=!!stand;
  const x=stand?NZPP.x+NZPP.stand.x:c.position.x,z=stand?NZPP.z+NZPP.stand.z:c.position.z;
  const yaw=stand?NZPP.stand.yaw:c.yaw;
  const y=contactHeight(x,z,c.trackIndex,c.position.y);
  if(stand){
    const parked=NATIONS.nz.landmarkRoot?.getObjectByName('Cessna 172');
    if(parked)parked.visible=false;
  }
  plane.spec=RallyRuntime.AIR_SPECS[settings.plane]||RallyRuntime.AIR_SPECS[RallyRuntime.AIR_DEFAULT];
  plane.sim??=RallyRuntime.createFlight();
  plane.rb={p:[x,y+plane.spec.cgHeight,z],v:[0,0,0],w:[0,0,0],
    q:[0,Math.sin(yaw*.5),0,Math.cos(yaw*.5)],I:plane.spec.inertia};
  plane.filt=null; // 滤波器/积压清零（新起点新序列）
  plane.trackIndex=c.trackIndex;
  plane.throttle=0;plane.flaps=0;
  updatePlaneContract();
  plane.root.position.copy(plane.position);
  plane.root.quaternion.set(plane.rb.q[0],plane.rb.q[1],plane.rb.q[2],plane.rb.q[3]);
}
function planeToggle(){
  flying=!flying;
  if(flying&&plane.root?.parent!==game.stageGroup){
    plane.model=makePlaneMesh();
    plane.root=plane.model.root;
    plane.prop=plane.model.prop;
    game.stageGroup.add(plane.root);
  }
  plane.root.visible=flying;
  if(flying){
    planeSpawn();
    plane.model.reset();
    setFlightView(true);
    if(!plane.hud){
      plane.hud=document.createElement('div');
      plane.hud.id='flight-hud';
      plane.hud.style.cssText='position:fixed;right:14px;top:74px;background:#122432db;padding:8px;z-index:30;pointer-events:none;font:600 13px/1.5 ui-monospace,monospace;color:#dfe7f2;text-shadow:0 1px 3px rgba(0,0,0,.7);white-space:pre;letter-spacing:.04em';
      document.body.appendChild(plane.hud);
    }
    plane.hud.style.display='block';
  }else{
    if(plane.fromNZPP){
      const parked=NATIONS.nz.landmarkRoot?.getObjectByName('Cessna 172');
      if(parked)parked.visible=true;
      plane.fromNZPP=false;
    }
    setFlightView(false);
    plane.hud.style.display='none';
    cameraSnap=true;
  }
  game.race?.message(flying?
    (getLang()==='zh'?'飞行模式 · J 返回汽车 · Shift/Ctrl 油门 · S/W 俯仰 · A/D 横滚 · Q/E 方向舵 · C 襟翼':
     'Flight mode · J back to car · Shift/Ctrl throttle · S/W pitch · A/D roll · Q/E rudder · C flaps'):('Drive mode'),3);
}
// env：物理层的空气与地面查询（weather.atmosphere.mjs 的 airAt + contactHeight 多层接地）
function planeEnv(){
  return {
    airAt:alt=>weather.atmo.airAt(alt),
    groundAt:(x,z,ref)=>{
      const h=contactHeight(x,z,plane.trackIndex,ref),n=contactNormal(x,z,plane.trackIndex,ref,{h,nx:0,ny:1,nz:0});
      return n;
    }
  };
}
function updatePlaneContract(){
  const rb=plane.rb;
  plane.position.set(rb.p[0],rb.p[1]-plane.spec.cgHeight,rb.p[2]);
  plane.velocity.set(rb.v[0],rb.v[1],rb.v[2]);
}
function updatePlane(dt){
  if(dt<=0)return;
  const input=game.input.state,fly=input.fly;
  // 襟翼 0°、10°、20°、30° 循环（C 键短按）
  if(game.input.consume&&game.input.consume('KeyC'))plane.flaps=(plane.flaps+1)%4;
  const flapsVal=plane.flaps/3;
  const controls={pitch:fly.pitch,roll:input.steer,yaw:fly.yaw,
    throttle:fly.throttle,flaps:flapsVal,brake:plane.onGround&&Math.abs(plane.speed)<1?input.brake:0,assist:true};
  plane.brakeOn=controls.brake>0;
  plane.sim.stepFlight(plane,controls,planeEnv(),dt);
  // 路网 hint 低频刷新（contactHeight 的路面搜索起点；越野飞行时 fallback 地形兜底）
  plane.nearT-=dt;
  if(plane.nearT<=0){
    plane.nearT=.5;
    plane.trackIndex=game.track.nearest(plane.position.x,plane.position.z,plane.trackIndex,plane.position.y).index;
  }
  // 视觉：root 位姿=物理刚体解（320 车体同款），螺旋桨转速随油门
  plane.root.position.copy(plane.position);
  plane.root.quaternion.set(plane.rb.q[0],plane.rb.q[1],plane.rb.q[2],plane.rb.q[3]);
  plane.model.update(dt,plane,controls);
  // 飞行仪表（0.1s 节流）
  plane.hudT-=dt;
  if(plane.hudT<=0&&plane.hud){
    plane.hudT=.1;
    const hdg=((plane.heading*180/Math.PI)%360+360)%360;
    const stall=plane.stalled&&!plane.onGround;
    plane.hud.textContent=
      `IAS ${Math.round(plane.airspeed*3.6)} km/h   ALT ${Math.round(plane.alt)} m   HDG ${Math.round(hdg)}°\n`+
      `VS ${plane.vspeed>=0?'+':''}${plane.vspeed.toFixed(1)} m/s   THR ${Math.round(plane.throttle*100)}%   FLAPS ${plane.flaps*10}°`+
      (stall?'\nSTALL':plane.onGround?'\nGROUND':'');
    plane.hud.style.color=stall?'#ff5a4d':'#dfe7f2';
  }
}
function updatePlaneCamera(dt){
  const rb=plane.rb,fw=new T.Vector3(0,0,1).applyQuaternion(new T.Quaternion(rb.q[0],rb.q[1],rb.q[2],rb.q[3]));
  const desired=new T.Vector3(plane.position.x,plane.position.y,plane.position.z)
    .addScaledVector(fw,-15).add(new T.Vector3(0,4.5,0));
  if(cameraSnap){
    cameraSnap=false;
    game.camera.position.copy(desired);
  }else game.camera.position.lerp(desired,1-Math.exp(-4.5*dt));
  const look=new T.Vector3(plane.position.x,plane.position.y,plane.position.z).addScaledVector(fw,22);
  game.camera.lookAt(look);
  // The NZ streaming window also adjusts camera.far. A depthless sky
  // follows the camera and must stay within the current clipping range.
  if(skyMesh){
    skyMesh.position.copy(game.camera.position);
    skyMesh.scale.setScalar(Math.min(17,game.camera.far/600));
  }
}
// J 切换飞行，F 保留摄影。（handleShortcuts 之外的独立监听；标题/比赛画面下不响应）
document.addEventListener('keydown',e=>{
  if(e.code!=='KeyJ'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  const editor=e.target.closest?.('input,textarea,select,[contenteditable="true"]');
  if(editor)return;
  if(!game.race||['title','finished','paused'].includes(game.race.state))return;
  e.stopPropagation();
  planeToggle();
});
