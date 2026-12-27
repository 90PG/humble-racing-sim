function playerGroundSurface(x,z,base,y,distance){
  if(game.track.nation==='nz'&&typeof nzppPavement==='function'&&nzppPavement(x,z))return 'tarmac';
  return game.track.park?.surface(x,z,base,y,distance)??base;
}

// 非有限状态恢复：四元数/转向/刚体任一分量 NaN 时，不能让 cityInside 的范围比较把 NaN 误判成出界。
// 保存最近一帧正常位姿，发散时原地回滚并清速度/转向助理，绝不把玩家扔回出生点。
function recoverVehicleNaN(car){
  const rb=car.rb,vals=[car.position.x,car.position.y,car.position.z,car.yaw,car.pitch??0,car.roll??0,car.yawRate,
    car.speed,car.lateral,car.steerAngle,car.steerReq||0,car.kbSelf||0,car.kbCounter||0,car.kbSlide||0];
  if(rb)vals.push(...rb.p,...rb.v,...rb.w,...rb.q);
  if(vals.every(Number.isFinite)){
    car.__lastGood={p:{x:car.position.x,y:car.position.y,z:car.position.z},yaw:car.yaw,pitch:car.pitch??0,roll:car.roll??0,refY:car.refY,trackIndex:car.trackIndex};
    return false;
  }
  const g=car.__lastGood;
  window.__nanRecoveries=(window.__nanRecoveries||0)+1;
  console.warn('[vehicle] 非有限状态，原地回滚到最近正常位姿',{yaw:car.yaw,speed:car.speed,steerAngle:car.steerAngle,steerReq:car.steerReq});
  car.rb=null;
  if(g){
    if(car.position.copy)car.position.copy(g.p);else car.position={...g.p};
    car.yaw=g.yaw??0;car.pitch=g.pitch??0;car.roll=g.roll??0;car.refY=g.refY;car.trackIndex=g.trackIndex;
  }
  if(car.velocity)car.velocity.set(0,0,0);
  for(const k of ['yawRate','speed','lateral','steerAngle','steerReq','kbSelf','kbCounter','kbSlide'])car[k]=0;
  car.kbLimit=null;
  return true;
}

function updateCar(dt){
  if(dt<=0)return;
  if(flying)return; // 飞行模式：汽车物理暂停（原地停放），玩家对象已在 frame visual 阶段由 updatePlane 步进
  const motion=preparePlayerMotion(dt);
  if(game.traffic&&game.traffic.track===game.track){
    motion.traffic=RallyRuntime.trafficContactCandidates([game.car],game.traffic.cars);
    motion.prepareTraffic=prepareTrafficMotion;
    if(game.worldReplay?.enabled)motion.onTrafficContact=event=>trafficReplaySnapshot('collision',[event]);
  }
  advanceMotion(motion,dt);
  finishPlayerMotion(motion,dt);
}

function preparePlayerMotion(dt){
  if(dt<=0)return;
  if(demo.on)demoDrive(dt);
  // 分层接地的参考高度：车当前所站的地面高度（桥下的车不被桥面托起）
  const refY=game.car.refY!=null?game.car.refY:game.car.position.y,forward=new T.Vector3(Math.sin(game.car.yaw),0,Math.cos(game.car.yaw));
  const right=new T.Vector3(forward.z,0,-forward.x);
  const wheelNear=[];
  const px=game.car.position.x,pz=game.car.position.z;
  const wheels=vehicleWheels(game.car.spec,(x,z)=>{
    const wx=px+forward.x*z+right.x*x,wz=pz+forward.z*z+right.z*x;
    const nearest=game.track.nearest(wx,wz,game.car.trackIndex,refY);
    wheelNear.push(nearest);
    const base=game.track.surface(nearest.index,nearest.distance);
    return playerGroundSurface(wx,wz,base,refY,nearest.distance);
  });
  // 逐轮叠加"线抓地"（橡胶线增益 + 湿天干燥线）：以赛车线横向位置为中心的高斯；台架/headless 调用不经过这里
  if(wheelNear.length===wheels.length&&lineGripFactor)for(let wi=0;wi<wheels.length;wi++)wheels[wi].grip*=lineGripFactor(wheelNear[wi].index,wheelNear[wi].distance);
  const base=game.track.surface(game.car.trackIndex,game.car.distance),manual=!demo.on;
  const surface=playerGroundSurface(px,pz,base,refY,game.car.distance);
  if(game.car.spec.bicycle&&surface==='gravel'&&game.track.park){
    const patch=game.track.park.nearest(px,pz,1.4,refY)?.s.detail?.kind;
    const factor=patch==='gravel'?.84:patch==='roots'?.9:patch==='rocks'?.94:1;
    for(const wheel of wheels)wheel.grip*=factor;
  }
  // 车轮和底盘共用同一份接地查询。城市铺装路面按行驶方向滤去测绘接缝，保留纵坡和横坡。
  // 逐轮法线在路面/路肩边界会跨层差分出 ~30° 假坡向，轮子每跨一次路缘悬挂就被侧踢一脚（实测行车中突发歪斜）；
  // 车体级法线平滑，对力的方向而言地形跟随精度是二阶量，稳定性优先
  const cn=contactNormal(px,pz,game.car.trackIndex,refY,{h:0,nx:0,ny:1,nz:0});
  const raw=(x,z,layer=refY)=>({h:contactHeight(x,z,game.car.trackIndex,layer),nx:cn.nx,ny:cn.ny,nz:cn.nz});
  const groundAt=game.track.cityMap&&(surface==='tarmac'||surface==='wet')?
    RallyRuntime.pavementContact(game.car,raw,game.track):raw;
  const vehicleAssists=RallyRuntime.drivingAssists(settings,manual,game.car);
  if(manual)game.car.brakePedal=stepBrakePressure(game.car.brakePedal||0,game.input.state.brake,dt);
  const controls=manual?{...game.input.state,brake:game.car.brakePedal}:game.input.state;
  if(manual&&game.car.spec.bike&&!game.car.spec.bicycle)controls.motoAid=settings.motoAid===true;
  game.car.impactSpeed=0;
  const bounded=game.car.roadBoundary?RallyRuntime.boundaryControls(controls,game.car.roadBoundary,game.car.speed):controls;
  return {car:game.car,wind:net.environment||(!net.on&&game.track.nation==='nz'?weather:null),controls:bounded,wheels,surface,assists:vehicleAssists,power:Math.min(1,game.stageDef.power),groundAt,refY,manual};
}

let shownMotoTurnHint=false;
function finishPlayerMotion({refY,manual},dt){
  // 手动模式的翻车自愈（6-DOF 新增）：倒坐/侧翻（姿态超 55°）且挪不动 2.5 秒 → 自动走 R 复位流程（罚时 +3s）。
  // 平面物理时代车永远贴地不存在翻车；先提示一次，再自动回正——R 随时可手动触发
  if(manual&&game.race&&game.race.state==='racing'){
    const tipped=vehicleTipped(game.car.rb);
    if(!shownMotoTurnHint&&!tipped&&game.car.spec.bike&&!game.car.spec.bicycle&&game.race.messageT<=0){
      const keys=!game.input.usingPad&&!isTouch;
      game.race.message(t(keys?'motion.motoKeys':'motion.motoTurn'),4.5);
      shownMotoTurnHint=true;
    }
    game.car.tipT=tipped&&Math.abs(game.car.speed)<4?(game.car.tipT||0)+dt:0;
    if(!tipped){game.car.tipT=0;game.car.tipHinted=false}
    else if(game.car.tipT>.8&&Math.abs(game.car.speed)<4&&!game.car.tipHinted){game.car.tipHinted=true;game.race.message(t('motion.flipped'),2)}
    if(game.car.tipT>2.5){game.car.tipT=0;game.race.resetCar()}
  }
  recoverVehicleNaN(game.car);
  const near=game.track.nearest(game.car.position.x,game.car.position.z,game.car.trackIndex,refY);
  game.car.trackIndex=near.index;game.car.distance=near.distance;
  const base=game.track.surface(near.index,near.distance);
  game.car.surface=playerGroundSurface(game.car.position.x,game.car.position.z,base,refY,near.distance);
  game.car.offroad=game.car.surface==='grass';
  if(manual)updateLineGuide(dt);
  // 参考高度只缓降（8 m/s，快过最陡下坡上的车速）：从高处飞出后落到更高的路面上也接得住
  game.car.refY=Math.max(game.car.position.y,refY-8*dt);
  game.car.ax=game.car.loadAx;game.car.ay=game.car.loadAy;
  game.car.slip=Math.abs(game.car.lateral)+game.car.wheelspin*2.4;
  const newForward=new T.Vector3(Math.sin(game.car.yaw),0,Math.cos(game.car.yaw));
  const newRight=new T.Vector3(newForward.z,0,-newForward.x);
  game.particles.emit(game.car,newForward,newRight,game.car.surface,dt);
}
