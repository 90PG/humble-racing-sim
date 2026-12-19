function demoDrive(dt){
  // 漫游走导航跟线控制器（roamDrive）：电路的赛车线/标定计划在漫游里不存在，两颗大脑共用同一台执行器
  if(game.track&&game.track.roam){roamDrive(dt);return}
  // 脱困自愈（兜底，不该被触发）：陷进泥泞/卡上障碍物导致长时间挪不动时，退回起跑助跑点重新加速冲过（罚时 +3 秒），
  // 同一位置反复脱困则逐级加大助跑距离，用动量碾过深泥滩——后驱车在坡上泥地里会被载荷转移夺走驱动力。
  const sk=demo.stuck||(demo.stuck={t:0,s:0,x:0,z:0,i:-9999,n:0,cool:0,tip:0});
  if(sk.cool>0)sk.cool-=dt;
  const skdx=game.car.position.x-sk.x,skdz=game.car.position.z-sk.z;
  // 翻覆自愈（6-DOF 新增，独立计时器）：腾空落地失败倒坐/侧翻时（俯仰/侧倾超 55°）累计 1.5 秒走复位流程。
  // 不用位置增量门控——翻覆的车往往还在滑，位置一变 sk.t 就清零会导致永远触发不了；平面物理时代不存在这个状态
  const tipped=vehicleTipped(game.car.rb);
  sk.tip=tipped?sk.tip+dt:0;
  if(game.race.state==='racing'&&sk.tip>1.5&&sk.cool<=0){
    const i=game.car.trackIndex;
    sk.i=i;sk.t=0;sk.tip=0;sk.cool=1.5;sk.x=game.car.position.x;sk.z=game.car.position.z;
    game.car.reset(Math.max(0,i-160));
    game.race.lapInvalid=true;game.race.resets++;game.race.penalty+=3;game.race.cpGuard=45;
    game.race.message(t('driveMode.rolledOver'),1.8);game.audio.beep(320,.12);
  }
  if(skdx*skdx+skdz*skdz>.09){sk.t=0;sk.x=game.car.position.x;sk.z=game.car.position.z}
  else if(game.race.state==='racing'&&Math.abs(game.car.speed)<2)sk.t+=dt;
  // 低速爬行也算受阻（独立计时）：陷在草坡/深泥上贴着油门每小时挪一米，位置增量一直把 sk.t 清零，
  // 滑出后要干磨 20 多秒才触发脱困（实测 SS02 草坡 25 s）。8 秒速度上不了 3 m/s 就按受阻处理——
  // 计划要车速而车给不出来，正是"助跑用动量碾过去"该接管的场景
  if(game.race.state==='racing'&&Math.abs(game.car.speed)<3)sk.s+=dt;else sk.s=0;
  if((sk.t>3||sk.s>8)&&sk.cool<=0&&game.race.state==='racing'){
    const i=game.car.trackIndex;
    sk.n=Math.abs(i-sk.i)<40?sk.n+1:1;sk.i=i;sk.t=0;sk.s=0;sk.cool=1.5;
    let tgt=0,pen=3;
    if(sk.n===1)tgt=Math.max(0,i-240);
    else{
      // 助跑也无法通过（低附着坡道+弯道的物理死结）：整段跳过受阻路面，并把检查点游标同步到绕行落点之后
      const n=game.track.count,bad=game.track.surface(i,0);
      let f=(i+1)%n,adv=0;
      while(adv<520){f=(f+1)%n;adv++;if(game.track.surface(f,0)!==bad)break}
      tgt=game.track.loop?(f+15)%n:Math.min(n-2,f+15);pen=6;
      game.race.nextCp=1;
      for(let c=1;c<game.track.checkpoints.length-1;c++)if(game.track.checkpoints[c].index<=tgt)game.race.nextCp=c+1;
      game.race.splits=[];
      if(!game.track.loop)game.race.lapStart=game.race.time;
    }
    game.car.reset(tgt);
    game.race.lapInvalid=true;game.race.resets++;game.race.penalty+=pen;game.race.cpGuard=45;
    game.race.message(sk.n===1?t('driveMode.stuckBack'):t('driveMode.stuckDetour'),1.8);game.audio.beep(320,.12);
  }
  const sp=game.car.spec;
  demoLine();
  // 只有一条路径：赛车线是地图的，驾驶计划是“这辆车在这条线上怎么开”——开赛前按本车参数算好，行驶中只管贴着线、照着剖面开。
  // 路线是点对点还是环线、弯多弯急、什么路面，全都体现在赛车线与计划里，不在这里分支
  if(demo.plan?.key!==planKey(sp.id)){demo.plan=buildDrivePlan(sp);planLapState(demo.plan);lineGuideTint()}
  planDrive(dt);
}

// 自动驾驶：发车倒计时开始时就把本车的驾驶计划算好（冷启动含各路面的能力标定），
// 发车第一帧直接照计划开；行驶中换车 / 切到自动驾驶时也先算好再接管（没有计划时 demoDrive 里仍会按需现算，不会开不了车）
function demoPlanWarm(sp){
  // 手动驾驶也要热身：地面行车线的刹车段配色按本车计划算（455 lineGuideRed）。planLapState 只是按车的位置
  // 设飞驰圈标志（跟踪控制器才读它），手动模式下无害
  if(!game.track||!demo.line||demo.line.n!==game.track.count)return;
  demo.plan=buildDrivePlan(sp||game.car.spec);planLapState(demo.plan);lineGuideTint();
}

// ========== 漫游自动驾驶：导航跟线（2026-12-13） ==========
// 与电路自动驾驶同一台执行器（写 input.state，过同一台 490 转向机/同一份物理），换一颗大脑：
// 纯跟踪转向（几何前视 δ=atan(2·wb·sinα/Ld)）+ 前视曲率限速 + 制动剖面，路线就是 nav.route。
// 所有路线由 pilotPlan 按弯度和制动距离规划，避让真实车流。卡死先倒车 2.2s，倒两次还不行
// 就复位到路线前方样点并记事件，同一地点（120m 内）第 3 次直接跳过 600m——window.SOAK（060
// 浸泡测试）靠这些事件定位路网问题点。
const roamCtl={stuckT:0,lowT:0,revT:0,offT:0,tries:0,resetN:0,rx:1e9,rz:1e9,px:1e9,pz:1e9,look:0,uT:0,uN:0,uprog:null,rt:null};
function roamIdxAt(cum,from,c){let i=from;while(i<cum.length-1&&cum[i]<c)i++;return i}
function roamDrive(dt){
  const sp=game.car.spec,st=game.input.state;
  st.handbrake=false;game.car.roamTurning=false;
  if(!nav.active||!nav.route||!nav.cum||!nav.hd){ // 没目的地：驻车等待
    st.steer=0;st.throttle=0;st.brake=.45;st.reverseRequest=false;game.car.roamAutoReverse=false;return}
  const v=Math.max(0,game.car.speed),px=game.car.position.x,pz=game.car.position.z;
  const route=nav.route,cum=nav.cum,p0=nav.ptr||0;
  if(route!==roamCtl.rt){
    nav.pilot=null;
    roamCtl.rt=route;roamCtl.uN=0;roamCtl.uprog=cum[p0];roamCtl.upT=0;
    roamCtl.uT=roamCtl.stuckT=roamCtl.revT=roamCtl.lowT=roamCtl.tries=0;
  }
  st.reverseRequest=false;
  const flow=game.roadWorld||game.traffic?.track===game.track?game.traffic:null;
  const conditions=game.simulation&&RallyRuntime.pilotConditions(game.car,game.simulation,
    game.weather,settings.abs!==false,SURFACE_PARAMS.tarmac.mu);
  const pilot=RallyRuntime.pilotPlan(nav,game.track,game.car,game.weather?.wet,conditions);
  if(v<=8||roamCtl.revT>0||game.car.roamAutoReverse||pilot.steering?.id!==sp.id)pilot.steering=null;
  const cars=flow?.cars||[];
  if(RallyRuntime.startTurn(pilot,nav,game.track,game.car,cars,st)){
    pilot.steering=null;game.car.roamTurning=true;return;
  }
  RallyRuntime.avoidTraffic(nav,game.track,pilot,game.car,cars,dt);
  if(RallyRuntime.reverseForRoom(pilot,nav,game.track,game.car,cars,st,dt)){
    pilot.steering=null;game.car.roamTurning=true;
    return;
  }
  const {blocked,look:Ld,aim:tp}=pilot;
  roamCtl.look=pilot.index;
  const alpha=wrapA(Math.atan2(tp.x-px,tp.z-pz)-game.car.yaw);
  const delta=Math.atan2(2*sp.wheelbase*Math.sin(alpha),Math.max(3,Ld));
  // —— 卡死脱困（写油门前先算：倒车分支直接 return）——
  const soak=window.SOAK&&window.SOAK.on?window.SOAK.log.bind(window.SOAK):null;
  if(blocked)roamCtl.revT=0;
  const reverseSteer=Math.abs(alpha)>1.6?-Math.sign(alpha)*.85:0;
  const rearBlocked=(roamCtl.revT>0||v<2)&&flow?.cars.length&&
    RallyRuntime.rearObstructed(game.car,flow.cars,reverseSteer);
  if(rearBlocked&&roamCtl.revT>0){
    roamCtl.tries=0;roamCtl.revT=0;game.car.roamAutoReverse=false;
    st.brake=1;st.throttle=0;st.steer=0;return;
  }
  if(roamCtl.revT>0){ // 倒车脱困中：brake@standstill 走 490 的 wantsReverse（roamAutoReverse 放行 auto 挡）
    roamCtl.revT-=dt;
    st.throttle=0;st.brake=game.car.speed> -1.8?.45:0;st.reverseRequest=true;game.car.roamAutoReverse=true;
    // 目标在侧后方=掉头工况：倒车带反向舵——转向背向目标，倒车把车头甩向目标侧（K 掉头第二把）。
    // 舵量取 alpha 符号而非 delta：alpha≈π 时 sinα≈0，delta 同样给不出方向；直线倒车只适合
    // 顶墙后退（目标在正前方），对掉头只会原路退回去原地再撞一次
    st.steer=reverseSteer;
    if(roamCtl.revT<=0){game.car.roamAutoReverse=false;st.reverseRequest=false;st.steer=0}
    return;
  }
  game.car.roamAutoReverse=false;
  // —— 卡死判定用位置位移而非速度积分（夜跑実測：顶墙时速度帧间抖动 >0.8 会把 stuckT 反复清零，
  // 自愈永不触发——车以满油门原地卡死 20 分钟）。挪不动=位移/秒 <0.7 m/s 即累计，>0.7 清零
  const disp=dt>0?Math.hypot(px-roamCtl.px,pz-roamCtl.pz)/dt:99;
  roamCtl.px=px;roamCtl.pz=pz;
  if(disp>.7||blocked||rearBlocked||pilot.gap<16&&v<1){roamCtl.stuckT=0;roamCtl.lowT=0;roamCtl.tries=0}
  else{
    roamCtl.stuckT+=dt;
    if(disp<2.2&&(st.throttle>.3||st.brake>0))roamCtl.lowT+=dt;else roamCtl.lowT=0;
  }
  // 掉头预判（独立于卡死）：目标在侧后方（|alpha|>2）——按「路线进度停滞 2s 或车速贴零」判入，
  // 不用 v<2.5 短窗（目标在正后方时车会先加速逃逸，2.5m/s 窗口等不到）；贴线过发卡弯时 alpha
  // 也会瞬时过 2，但 ptr 前进、路线进度持续增长，不会误触发
  const prog=cum[p0]-(roamCtl.uprog==null?cum[p0]:roamCtl.uprog);
  if(prog<.5)roamCtl.upT=(roamCtl.upT||0)+dt;
  else{roamCtl.uprog=cum[p0];roamCtl.upT=0}
  if(!blocked&&!rearBlocked&&Math.abs(alpha)>2&&(roamCtl.upT>2||v<1.2))roamCtl.uT+=dt;else roamCtl.uT=0;
  if(roamCtl.stuckT>3.5||roamCtl.lowT>10||roamCtl.uT>1.4){
    roamCtl.stuckT=0;roamCtl.lowT=0;roamCtl.uT=0;
    const uturn=Math.abs(alpha)>1.6;
    if(uturn){ // 掉头按路线进度独立计次：转身动作本身有位移，disp 口径会反复清 tries → 无限倒车循环
      if(roamCtl.uprog==null||cum[p0]-roamCtl.uprog>25){roamCtl.uprog=cum[p0];roamCtl.uN=0}
      roamCtl.uN++;
      if(roamCtl.uN<3){roamCtl.revT=2.8;if(soak)soak('uturn');return}
      roamCtl.uN=0;
    }else{
      roamCtl.tries++;
      if(roamCtl.tries<2){roamCtl.revT=2.2;if(soak)soak('stuck');return}
      roamCtl.tries=0;
    }
    const dLast=Math.hypot(px-roamCtl.rx,pz-roamCtl.rz);
    roamCtl.resetN=dLast<120?roamCtl.resetN+1:1;roamCtl.rx=px;roamCtl.rz=pz;
    if(game.roadWorld){
      // Local pilot recovery cannot teleport a room vehicle up the route.
      game.race.resetCar();
      return;
    }
    const ahead=roamCtl.resetN>=3?600:150;
    const k=roamIdxAt(cum,p0,cum[p0]+ahead);
    game.car.reset(route[k],{point:nav.points[k],yaw:nav.hd[k]});
    nav.ptr=k;
    if(soak)soak(roamCtl.resetN>=3?'skip':'reset');
    if(game.race)game.race.message(roamCtl.resetN>=3?t('driveMode.routeSkip'):t('driveMode.routeReset'),2);
    return;
  }
  let vTarget=pilot.speedGoal;
  if(Math.abs(alpha)>2.2)vTarget=Math.min(vTarget,3);
  else if(Math.abs(alpha)>.65)vTarget=Math.min(vTarget,Math.max(3,7/Math.abs(alpha)));
  if(vTarget<.6||v>=1.8)pilot.launch=null;
  if(vTarget<.6){
    pilot.steering=null;
    st.throttle=0;st.brake=v>1?.98:.65;st.steer=0;
    return;
  }
  // —— 油门/刹车/转向 ——
  // On long descents the local prediction may still be below the speed
  // limit while the latest authoritative sample already calls for braking.
  const remote=game.roadWorld?.me?.correction;
  const dv=vTarget-(remote?.age<.25?Math.max(v,remote.speed):v);
  if(v<1.8&&pilot.grade[p0]>.035&&dv>.6){
    // Release spinning tyres before feeding power back on a steep launch.
    const slip=Math.abs(game.car.wheelspin||0);
    const launch=pilot.launch??={pedal:.14,cut:0};
    if(slip>.78&&!launch.cut)launch.cut=.14;
    launch.cut=Math.max(0,launch.cut-dt);
    launch.pedal=launch.cut?.11:clamp(launch.pedal+dt*(.53-1.24*slip),.1,.52);
    const hold=launch.cut>0||game.car.speed<-.32;
    st.throttle=hold?0:launch.pedal;
    st.brake=hold?.5:0;
  }else if(vTarget===sp.topSpeed&&dv>=0){st.throttle=1;st.brake=0}
  else if(dv>1.2){st.throttle=clamp(.3+dv*.22,0,1);st.brake=0}
  else if(dv<-(pilot.gap<12 ? .25 : .75)){
    st.throttle=0;st.brake=clamp(-dv*.23,.3,1);
  }
  else{st.throttle=dv>0?.35:0;st.brake=0}
  const lock=steeringRange(sp,v,game.car.surface);
  let steer=delta/lock-game.car.yawRate*.012;
  if(v>8){
    // Use the pursuit chord for curvature and position error. Dampen the
    // return with the heading relative to a centred road tangent. Full slip
    // compensation on cars delays countersteering until after crossing.
    const slip=Math.atan2(game.car.lateral||0,v);
    const horizon=Math.max(.45,Ld/v);
    const err=pilot.crossTrack||0;
    const state=pilot.steering??={id:sp.id,bias:0,accel:0};
    const step=Math.min(.05,dt);
    const lineAngle=wrapA(pilot.heading-game.car.yaw);
    const returning=!pilot.pass&&!pilot.creep&&Math.abs(lineAngle)<.32;
    // In a sustained bend the body points inside the velocity vector.
    // Follow the measured course while both axles grip. Fade the sideslip
    // term once the rear breaks loose, so countersteer can arrest a spin.
    const steady=clamp((.078-Math.abs(slip))/.038,0,1)*clamp((v-22)/16,0,1);
    const course=sp.bike?0:steady*slip;
    const rate=returning?v*Math.sin(lineAngle-course):0;
    const damping=(sp.bike?.54:1.32)+.9*(1-pilot.traction);
    const aim=(2*v*Math.sin(alpha-(sp.bike?1:.22)*slip-.58*course)+damping*rate)/horizon;
    const grip=(sp.rig?4.6:sp.bike?9.2:10)*pilot.traction;
    // Only trim persistent small errors under grip. Release on a lane
    // change, in the air or at saturation to avoid overshooting on landing.
    const active=returning&&Math.abs(err)<1.1&&Math.abs(rate)<1&&Math.abs(aim)<grip&&
      !game.car.rb?.travel?.every(y=>y<=0);
    state.bias=active?clamp(state.bias+err*step,-1.6,1.6):state.bias*Math.exp(-4*step);
    const requested=clamp(aim+.34*state.bias-(conditions?.crosswind||0),-grip,grip);
    const slew=step*(sp.bike?25:120);
    state.accel+=clamp(requested-state.accel,-slew,slew);
    const yawError=state.accel/v-game.car.yawRate;
    if(sp.bike&&st.brake>0){
      const corner=Math.max(Math.abs(state.accel),Math.abs(game.car.loadAy||0));
      const share=clamp(corner/(9.81*pilot.traction),0,1);
      st.brake=Math.min(st.brake,(7.5-4.5*share)*pilot.traction*sp.mass/sp.brakeForce);
    }
    // Reserve lateral grip while the rear is moving out. Applying full
    // brakes in response to sideslip alone unloads the rear even further.
    const rear=Math.abs(Math.atan2((game.car.lateral||0)-game.car.yawRate*sp.wheelbase*(sp.wdF??.5),v));
    const instability=clamp((rear-.052)/.084,0,1);
    if(instability>0){
      st.throttle*=1-instability;
      if(!blocked&&pilot.gap>v*1.25)st.brake=Math.min(st.brake,1-.84*instability);
      state.bias=0;
    }
    const ack=Math.atan(sp.wheelbase*state.accel/(v*v));
    // Observe how much more lock than the kinematic steering angle the
    // tyres actually need. In a long wet bend yaw feedback alone leaves a
    // persistent shortfall, even with the pursuit command at its limit.
    const yaw=game.car.yawRate;
    const loaded=!sp.bike&&returning&&pilot.curve[p0]>.0002&&Math.abs(yaw)>.012&&yaw*state.accel>0&&rear<.064&&
      !game.car.rb?.travel?.every(y=>y<=0);
    const extra=loaded?game.car.steerAngle-Math.atan(sp.wheelbase*yaw/v):0;
    const trim=state.trim||0;
    state.trim=trim+(clamp(extra||0,-.032,.032)-trim)*(1-Math.exp(-step*(loaded?3.2:12)));
    const correction=sp.bike?0:state.trim+.2*yawError+.6*(slip-clamp(slip,-.05,.05));
    const blend=clamp((v-8)/9,0,1);
    steer+=blend*((ack+correction)/lock-steer);
  }
  st.steer=clamp(steer,-1,1);
  if(game.car.offroad){roamCtl.offT+=dt;if(roamCtl.offT>8){roamCtl.offT=0;if(soak)soak('offroad')}}
  else roamCtl.offT=0;
}
