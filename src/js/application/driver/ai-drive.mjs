// 漫游自动驾驶执行器（自 460-ai-drive.js 迁移）：纯跟踪转向 + 前视曲率限速 + 制动剖面 + 卡死脱困。
// 与电路自动驾驶同一台执行器约定（写 input.state，过同一台 490 转向机）；pilot 大脑直接 import 同层
// roam-pilot/roam-motion。页面态经 deps 注入：game、nav（060 的 let 全局，getter 传递）、settings、
// SURFACE_PARAMS、window（SOAK 浸泡测试钩子）；steeringRange 是模拟单例的逐实例函数，同样经 deps。
import {clamp,wrapA} from "../../simulation/math.mjs";
import {t} from "../../infrastructure/i18n/index.mjs";
import {pilotConditions,pilotPlan,startTurn,avoidTraffic,reverseForRoom} from "./roam-pilot.mjs";
import {rearObstructed} from "./roam-motion.mjs";

export function createRoamDrive(deps){
const {game,nav}=deps;
// ========== 漫游自动驾驶：导航跟线（2026-12-13） ==========
// 与电路自动驾驶同一台执行器（写 input.state，过同一台 490 转向机/同一份物理），换一颗大脑：
// 纯跟踪转向（几何前视 δ=atan(2·wb·sinα/Ld)）+ 前视曲率限速 + 制动剖面，路线就是 nav.route。
// 所有路线由 pilotPlan 按弯度和制动距离规划，避让真实车流。卡死先倒车 2.2s，倒两次还不行
// 就复位到路线前方样点并记事件，同一地点（120m 内）第 3 次直接跳过 600m——window.SOAK（060
// 浸泡测试）靠这些事件定位路网问题点。
const roamCtl={stuckT:0,lowT:0,revT:0,offT:0,offLineT:0,tries:0,resetN:0,rx:1e9,rz:1e9,px:1e9,pz:1e9,look:0,uT:0,uN:0,uprog:null,rt:null};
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
    // Distances and elapsed deviation time belong to the previous route.
    // Do not let a reroute immediately reset or skip the new first leg.
    roamCtl.rprog=cum[p0];roamCtl.offLineT=roamCtl.offT=roamCtl.resetN=0;
    roamCtl.uT=roamCtl.stuckT=roamCtl.revT=roamCtl.lowT=roamCtl.tries=0;
  }
  st.reverseRequest=false;
  const flow=game.roadWorld||game.traffic?.track===game.track?game.traffic:null;
  const conditions=game.simulation&&pilotConditions(game.car,game.simulation,
    game.weather,deps.settings?.abs!==false,deps.SURFACE_PARAMS?.tarmac.mu);
  const pilot=pilotPlan(nav,game.track,game.car,game.weather?.wet,conditions);
  if(v<=8||roamCtl.revT>0||game.car.roamAutoReverse||pilot.steering?.id!==sp.id)pilot.steering=null;
  const cars=flow?.cars||[];
  if(startTurn(pilot,nav,game.track,game.car,cars,st)){
    pilot.steering=null;game.car.roamTurning=true;return;
  }
  avoidTraffic(nav,game.track,pilot,game.car,cars,dt);
  if(reverseForRoom(pilot,nav,game.track,game.car,cars,st,dt)){
    pilot.steering=null;game.car.roamTurning=true;
    return;
  }
  const {blocked,look:Ld,aim:tp}=pilot;
  roamCtl.look=pilot.index;
  const alpha=wrapA(Math.atan2(tp.x-px,tp.z-pz)-game.car.yaw);
  const delta=Math.atan2(2*sp.wheelbase*Math.sin(alpha),Math.max(3,Ld));
  // —— 卡死脱困（写油门前先算：倒车分支直接 return）——
  const soak=deps.window?.SOAK&&deps.window.SOAK.on?deps.window.SOAK.log.bind(deps.window.SOAK):null;
  if(blocked)roamCtl.revT=0;
  // —— 脱线护栏：横偏超路宽余量持续 1.2s = 已不在车道上。水面/草地行驶位移"正常"，
  // 卡死检测（disp<0.7）永远不触发，纯跟踪会隔着海湾直线追瞄准点——先刹停再复位到
  // 路线前方样点，复用 stuck 的 reset 链路（routeStation 的 ±3 投影窗在离线后找不回来）。
  const ctAbs=Math.abs(pilot.crossTrack||0),twGuard=(sp.tw||1.6)*2+9;
  // 窗口最小点距：routeStation 重锚可能把参考点翻到近旁支腿上（ct 瞬时变小），水面/深脱线时
  // 窗口内所有路线点都远——两个口径任一持续超标即脱线
  let winMin=1e18;
  for(let i=Math.max(0,p0-160);i<Math.min(nav.points.length,p0+160);i+=4){
    const q=nav.points[i],dd=(q.x-px)**2+(q.z-pz)**2;if(dd<winMin)winMin=dd;
  }
  winMin=Math.sqrt(winMin);
  const offLine=ctAbs>twGuard&&winMin>twGuard;
  // 与门：站点横偏大=参考点远（水面/深脱线）；只看窗口距会误伤「ptr 落后但车就在某条支腿上」的
  // 正常重锚态（ct≈0 而 win 大）——两者都大才是重锚也救不回的真脱线
  const __preOff=roamCtl.offLineT||0;
  if(offLine&&roamCtl.revT<=0)roamCtl.offLineT=__preOff+dt;else roamCtl.offLineT=Math.max(0,__preOff-dt*1.5);
  if(deps.window?.__roamDbg)deps.window.__roamDbg({ct:+ctAbs.toFixed(1),win:+winMin.toFixed(1),pre:+__preOff.toFixed(2),post:+(roamCtl.offLineT||0).toFixed(2),revT:+(roamCtl.revT||0).toFixed(2),offLine});
  if(roamCtl.offLineT>1.2){
    roamCtl.offLineT=0;roamCtl.tries=0;
    const k=roamIdxAt(cum,p0,cum[p0]+25),pt=nav.points?.[k],yaw=nav.hd?.[k];
    if(pt&&yaw!=null){
      game.car.reset(route[k],{point:pt,yaw});
      nav.ptr=k;
      if(soak)soak('offroute');
      if(game.race)game.race.message(t('driveMode.routeReset'),2);
    }
    return;
  }
  const reverseSteer=Math.abs(alpha)>1.6?-Math.sign(alpha)*.85:0;
  const rearBlocked=(roamCtl.revT>0||v<2)&&flow?.cars.length&&
    rearObstructed(game.car,flow.cars,reverseSteer);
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
  // tries 只按「路线进度」复位：倒车抖动/贴线蹭动都有位移（disp>0.7 会清 tries），永远凑不满
  // 2 次走不到 reset——实测卡点 36 次 stuck 不恢复。沿路线真推进 ≥6m 才算一次有效尝试。
  const progNow=cum[p0]-(roamCtl.rprog==null?cum[p0]:roamCtl.rprog);
  if(progNow>6){roamCtl.rprog=cum[p0];roamCtl.tries=0}
  if(disp>.7||blocked||rearBlocked||pilot.gap<16&&v<1){roamCtl.stuckT=0;roamCtl.lowT=0}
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
  const lock=deps.steeringRange(sp,v,game.car.surface);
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

return {roamDrive,roamCtl};
}
