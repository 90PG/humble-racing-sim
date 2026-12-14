import { lerp, clamp } from '../math.mjs';
import { assistLevel } from '../vehicle-dynamics/config.mjs';

export function createCalibration(context, { resetPowertrain, vehicleWheels, tyreSuspFac, stepVehicleMotion, tireGrip, totalGearRatio, steeringRange, upgradeSig, setupSig, SPEC_BASE, REF_MASS }){
  const { settings, SURFACE_PARAMS } = context;
  // ===== 车辆能力标定（本车在本赛段各种路面上到底能做什么；点对点与环线同一套）=====
  // 驾驶计划要知道的是“这辆车、在这条路面上”的真实能力，而不是车型参数表上的名义值。这里用车辆物理直接量，按 (车型, 赛段动力, 路面) 缓存：
  //   加速 = 平地满油门直线起步的 a(v)，制动 = ABS 全刹的 b(v)，各 1 m/s 一档；
  //   稳态过弯 = 定圆上各横向加速度下的稳态转向角（不足转向）与车身侧偏角，以及这辆车在这条路面上稳得住的最高横向占用 umax。
  // 另给摩擦圆口径下“横向已经占到 aLat 时，纵向还能用多少”（planLong）：驾驶计划（445）和跟踪控制器（450）调的是同一个函数——
  // 计划里的刹车和油门，都是控制器真能给得出来的。
  const PLAN_STEADY_R=40,PLAN_BIG_R=100,PLAN_MID_R=32,PLAN_TIGHT_R=20,PLAN_MINI_R=13,PLAN_TIGHT_K=1/45,PLAN_TIGHT_MARG=.98,PLAN_TIGHT_MIN=.55,PLAN_U0=.25,PLAN_USTEP=.05,PLAN_UMAX=1.06,PLAN_UTOL=.02,PLAN_TSS=14,PLAN_TSE=4; // 稳态过弯标定：常规弯 / 大半径弯 / 中弯 / 紧凑弯 / 小弯的定圆半径（m）；紧凑弯门槛曲率（R<45 进半径自适应占用）；紧凑占用插值的跟踪余量与外推下限；横向占用向上扫描的起点 / 步长 / 上限 / 二分细化容差；每档仿真时长与末段统计时长（s）。MARG .98：450 前馈已按弯道实际半径插值（R40/R32/R20/R13 表），跟踪余量收窄一档
  const PLAN_SKP=1.0,PLAN_SKD=.6,PLAN_SKI=1.2; // 标定台架的车速伺服：比例 / 加速度阻尼 / 积分
  // 摩擦圆口径：纵向可用 = √((PLAN_COMB·G)² − (PLAN_LATINFL·横向占用)²)。
  //   PLAN_COMB 摩擦圆取多大（1 = 不打折，余量全放在下面三项里）；
  //   PLAN_LATINFL 横向占用再放大多少留余量——控制器量到的横向力有一阶滤波的滞后，载荷再分配也会损失一点总抓地；
  //   PLAN_DMARG / PLAN_EVBM 弯中驱动 / 电动车制动时，后轴（两轴）要留住的横向力倍数。
  // 这几个余量原先按“横向只用稳态极限九成”标定；445 现在把干燥路面的横向占用提到 100%，
  // 余量必须同步收窄，否则摩擦圆会把纵向能力砍掉两遍：横向占用一高纵向就归零，弯中刹不了车、出不了弯。
  // 保留 2% 给量测滞后与载荷再分配，驱动侧 1.0（后轴侧向容量约束本身已含余量）
  const PLAN_COMB=1,PLAN_LATINFL=1.02,PLAN_DMARG=1.0,PLAN_EVBM=1.02;
  // optimalTyres：标定按"最优温度"口径（485 轮胎模型跳过温度积分、因子恒 1）——
  // 与抓地基线（SURFACE_PARAMS）同为干燥基准，能力表才与"实时状态缩放"架构自洽。
  // 其余辅助开关与执行侧（490 updateCar 的 vehicleAssists）同口径：用户关掉 ABS/TC/ESC，标定量到的就是
  // 打折后的真实能力（无 ABS 的抱死制动均值、无 TC 的低附牵引），计划不会命令关掉辅助后给不出来的东西。
  // 悬挂调校（suspK/suspD，545 写回 spec）在此生效的路径有两条：平整路面的稳态/加减速由物理直测（悬挂决定
  // 载荷转移与俯仰/侧倾），颠簸路面（碎石/雪/泥/草）另乘 tyreSuspFac 接地折减（485）——稳态标定看不出颠簸损失，
  // 那是接地载荷波动，工程口径是"平地标定 × 颠簸折减"。软悬挂碎石路上的定圆 umax 与牵引都更高
  function planAssistOf(){
    return{manual:false,esc:assistLevel(settings.esc),tc:assistLevel(settings.tc),abs:settings.abs!==false,optimalTyres:true,slopeF:0,slopeS:0};
  }
  let planCtl={steer:0,throttle:0,brake:0,handbrake:false};
  function planAt(tbl,x){const b=Math.floor(x);return b>=0&&b<tbl.length?tbl[b]:0}
  function planPick(tab,key,x){const U=tab.u;let i=1;while(i<U.length&&U[i]<x)i++;return i>=U.length?tab[key][U.length-1]:lerp(tab[key][i-1],tab[key][i],clamp((x-U[i-1])/Math.max(1e-9,U[i]-U[i-1]),0,1))}
  // 只含物理状态的车（标定用，不进场景）
  function planCar(sp){const c={spec:sp,speed:0,lateral:0,yawRate:0,yaw:0,steerAngle:0,position:{x:0,y:0,z:0},reverseHold:0,reversePedal:0,loadAx:0,loadAy:0,wheelspin:0};resetPowertrain(c);return c}
  // 标定一段：直线满油门（或 ABS 全刹）跑一遍，逐 1 m/s 档取平均加（减）速度；seen = 该档是否真的测到
  // A worker consumes a job immediately. The browser fallback can pause the
  // exact same calculation between short runs of fixed physics steps.
  function finishSteps(steps){
    let next;
    do{next=steps.next()}while(!next.done);
    return next.value;
  }
  function planMeasure(...args){return finishSteps(measureSteps(...args))}
  function* measureSteps(sp,sf,power,brake,v0,tMax){
    const top=Math.max(2,Math.ceil(sp.topSpeed)),c=planCar(sp),w=vehicleWheels(sp,()=>sf),sum=new Float64Array(top+2),cnt=new Int32Array(top+2);
    for(const wl of w)wl.grip*=tyreSuspFac(sp,sf); // 颠簸路面的悬挂接地折减（485）：软悬挂碎石路上标定值更高
    planCtl.steer=0;planCtl.throttle=brake?0:1;planCtl.brake=brake?1:0;
    if(brake){c.speed=v0;for(let k=0;k<4;k++)c.wheelOmega[k]=v0/(sp.wheelFit?.axles[k>>1].rolling??sp.wheelR)}
    // 加速段的“已经到顶”判据必须跨过换挡：原来按瞬时加速度 <.08 判停，正好在 10 s 节点赶上一次 0.25 s 的升挡
    // （动力被切断、瞬时加速度为负）就误以为到了极速——实测 S2000 的加速表在 41 m/s 处被一挡 3→4 截断，
    // 计划因此认为它上不了 40 m/s，筑波 437 m 主直道全程按 38.6 m/s 开。改为持续 0.8 s 才判停，换挡帧不计入该档均值
    let slowT=0;
    for(let k=0;k<tMax*60;k++){
      if(k&&k%32===0)yield;
      const va=c.speed;stepVehicleMotion(c,planCtl,w,sf,1/60,planAssistOf(),power,null);
      const vb=c.speed,b=Math.floor((va+vb)*.5),shift=c.shiftT>0,acc=(brake?va-vb:vb-va)*60;
      if(!shift&&b>=0&&b<=top+1){sum[b]+=acc;cnt[b]++}
      if(brake?vb<.3:vb>=sp.topSpeed-.6)break;
      if(!brake&&k>600&&!shift&&acc<.08){slowT+=1/60;if(slowT>.8)break}else if(!brake)slowT=0;
    }
    const a=new Float64Array(top+2),seen=new Uint8Array(top+2);
    for(let b=0;b<=top+1;b++)if(cnt[b]){a[b]=sum[b]/cnt[b];seen[b]=1}
    return{a:a,seen:seen};
  }
  // 稳态过弯标定：半径 R 的定圆、横向加速度 = u·μg 的车速；转向角用 PI 保持半径，油门伺服保持车速。
  // 油门 = 积分 + 比例 + 加速度阻尼：纯积分在低附着路面上会极限环（泥地上车速 ±10% 来回摆），读数是振荡相位而不是车；
  // 每档仿真 PLAN_TSS 秒、统计末段 PLAN_TSE 秒——低附着路面上后驱车加速到目标车速要好几秒，仿真太短会把“还没加速到”读成“稳不住”。
  // 读稳态转向角 δ 与车身侧偏角 β。稳不住（目标横摆跟不上 / 车速到不了或还在掉）就说明超出了这辆车在这条路面上的极限。
  // R 由调用方给：40 m 定圆量常规弯，20 m 定圆量紧凑弯——同一个轮胎在 R=16 的发卡上能承受的横向 g 明显低于 40 m 定圆
  // （转角大、前轮侧偏角更接近峰值），只按 40 m 标定会把发卡目标速度定高 10% 以上，车进弯推头冲出去
  function planSteady(...args){return finishSteps(steadySteps(...args))}
  function* steadySteps(sp,sf,power,u,R=PLAN_STEADY_R){
    const vT=Math.sqrt(u*tireGrip(sp,sf)*9.81*R),yT=vT/R,dK=Math.atan(sp.wheelbase/R),c=planCar(sp),w=vehicleWheels(sp,()=>sf),ds=[],bs=[],ys=[],vs=[],h=1/60;
    for(const wl of w)wl.grip*=tyreSuspFac(sp,sf);
    // 滚动起步：稳态标定直接以目标车速/横摆/轮速入圆，而不是从静止全油冲进去。旧实现把"起步"也算进判据——
    // 大功率后驱在 R=40 的高目标速度上先打滑甩尾就判失败，而 R=20 目标速度低反而能起来，量出
    // GT R40 umax .66 < R20 .86 的反转。稳态极限不该由起步能力决定；起步瞬态也挤占了 14 s 窗口里
    // 本就不多的稳态段。轮速同步后第一帧没有巨大滑移，PI 只需维持速度。
    c.speed=vT;c.yawRate=yT;
    for(let k=0;k<4;k++)c.wheelOmega[k]=vT/(sp.wheelFit?.axles[k>>1].rolling??sp.wheelR);
    // 初始挡位取"该车速下转速不超过升挡点 85%"的最高挡；随后由换挡逻辑和油门伺服自行调整。
    // 不取到升挡点：低速定圆（u=.25 时 GT 只有 12 m/s）挂 7 挡只有 1000 rpm，要连降四挡才能出弯，
    // 14 s 窗口里前几秒都在换挡，会把低速档的稳态转向表量歪
    for(let g=1;g<=sp.gears.length;g++){
      const rpm=vT/(2*Math.PI*sp.wheelR)*60*totalGearRatio(sp,g);
      if(rpm<=sp.shiftUp*.85)c.gear=g;else break;
    }
    let di=0,ti=.5,aS=0,vp=vT;
    for(let k=0;k<60*PLAN_TSS;k++){
      if(k&&k%32===0)yield;
      const e=vT-c.speed,ey=yT-c.yawRate;di+=.9*ey*h;
      aS+=((c.speed-vp)/h-aS)*(1-Math.exp(-h*8));vp=c.speed;
      const thr=clamp(ti+PLAN_SKP*e-PLAN_SKD*aS,0,1);
      if(!((thr>=1&&e>0)||(thr<=0&&e<0)))ti=clamp(ti+PLAN_SKI*e*h,0,1); // 抗积分饱和
      planCtl.steer=clamp((dK+di+1.2*ey)/steeringRange(sp,c.speed,sf),-1,1);planCtl.throttle=e<-.6?0:thr;planCtl.brake=e<-.6?Math.min(1,-e*.4):0;
      stepVehicleMotion(c,planCtl,w,sf,h,planAssistOf(),power,null);
      if(k>=60*(PLAN_TSS-PLAN_TSE)){ds.push(c.steerAngle);bs.push(Math.atan2(c.lateral,Math.max(1,c.speed)));ys.push(c.yawRate);vs.push(c.speed)}
    }
    const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,half=vs.length>>1,vA=mean(vs.slice(0,half)),vB=mean(vs.slice(half));
    return{delta:mean(ds),slip:mean(bs),ok:mean(ys)>.96*yT&&mean(vs)>.95*vT&&vA-vB<.04*vT};
  }
  // 稳态过弯表：under = 超出运动学转角的不足转向量（低附着路面只量到一档时 ext 按原点外推，不得读 undefined 出 NaN），tire = 扣掉几何项（后轴到重心的距离 / 半径）后的轮胎侧偏角（u = 0 处为零）。
  // 横向占用从 PLAN_U0 起向上扫描：极限 = 第一处“连续两档稳不住”之前的最高档（孤立的一档失败不算），
  // 再在最后一档稳得住与第一处失败之间二分细化到 ±PLAN_UTOL。表里只收稳得住的档，末尾按趋势外推两档（只有暂态会用到）。
  // 扫到 PLAN_UMAX 还都稳得住的记为饱和（uSat）：这辆车在这条路面上的极限高于绝对上限，实际占用由计划里的绝对封顶决定
  function planSteadyScan(...args){return finishSteps(scanSteps(...args))}
  function* scanSteps(sp,sf,power,R=PLAN_STEADY_R){
    const tab={u:[0],under:[0],tire:[0],umax:0,uSat:false},dK=Math.atan(sp.wheelbase/R),bK=Math.atan(sp.wheelbase*sp.wdF/R),ext=(u)=>{const nn=tab.u.length,pU=nn>1?tab.u[nn-2]:0,pUn=nn>1?tab.under[nn-2]:0,pT=nn>1?tab.tire[nn-2]:0,r=(u-tab.u[nn-1])/Math.max(1e-9,tab.u[nn-1]-pU);tab.under.push(tab.under[nn-1]+(tab.under[nn-1]-pUn)*r);tab.tire.push(tab.tire[nn-1]+(tab.tire[nn-1]-pT)*r);tab.u.push(u)};
    const row=(u,st)=>{tab.u.push(u);tab.under.push(st.delta-dK);tab.tire.push(st.slip-bK)};
    let fails=0,lo=0,hi=PLAN_UMAX,nt=1;
    for(let u=PLAN_U0;;u=Math.min(PLAN_UMAX,u+PLAN_USTEP)){
      const st=yield* steadySteps(sp,sf,power,u,R);
      if(st.ok){row(u,st);tab.umax=lo=u;nt++;fails=0}
      else if(++fails>=2){hi=u-PLAN_USTEP;break} // 连续两档失败：极限在 u−2·步长（最后稳得住）与 u−步长（第一处失败）之间
      if(u>=PLAN_UMAX){tab.uSat=fails<2;break}
    }
    if(fails>=2&&lo>0)for(let k=0;k<2&&hi-lo>PLAN_UTOL;k++){ // 二分细化
      const m=.5*(lo+hi),sm=yield* steadySteps(sp,sf,power,m,R);
      if(sm.ok){row(m,sm);tab.umax=lo=m;nt++}else hi=m;
    }
    ext(tab.u[nt-1]+PLAN_USTEP*.5);ext(tab.u[nt]+PLAN_USTEP*.5);
    return tab;
  }
  // 紧凑弯的横向占用上限按弯道实际曲率插值，不再拿 R=20 单锚点的标定值硬套：
  // 稳态占用随半径缩短而降低（前轮侧偏角逼近轮胎曲线峰值），且降幅近似随 1/R 线性
  //（na8 实测 R40 .900 / R20 .875 / R16.4 .850 / R13 .825；GT .900/.850/.850/.825；S2000 .900/.900/.875/.850）。
  // 单锚点的毛病是各车 R20 表的"松紧"不一致：na8 的 R20 表给到 .875，而它在 R16.4 实际只能稳住 .850——
  // Manfeild 六号发卡（κ=.0625）照 .875 定速 12.6 m/s，100% 吃满极限、跟踪零余量，进弯即推头下路 2–4 s
  //（GT 的 R20 表恰好量到 .850 才幸免）。R13 锚点把更小半径段钉住，锚点间 / 锚点外按 1/R 线性插值外推
  //（下限 PLAN_TIGHT_MIN，发卡再小也按至少这个占用开），再乘 PLAN_TIGHT_MARG 留跟踪余量：
  // 标定台架是干净输入的 PI，"连续两档稳不住前的最后一档"本就是极限上沿，跟踪控制器不如台架干净
  // 紧凑/中弯的横向占用上限按弯道实际曲率四锚点（R40/R32/R20/R13）分段 1/R 线性插值：
  // R40→R32 一段是高抓地车的占用陡降区——f458 实测 R40 .850 / R36 .825 / R32 .825 / R20 .725，
  // manfeild 一号弯（R30–37）旧口径只吃 R40 平延 .850、计划需求 aLat 14.5 vs 实测可稳 13.1–13.4
  //（--dump 样点 280–291），跟踪器瞬态赤字一压即冲出。R32 锚点把这带的每车陡降量进表；
  // 紧弯门从 1/28 扩到 1/45：R 40–45 走 R40 值+跟踪余量，R<40 进分段插值。
  // 无 mid 锚点的表（旧缓存/手工构造）维持旧 R20/R13 双锚点口径（1/28 以上才进门），不炸不漂
  function planTightU(cap,k){
    const kT=1/PLAN_TIGHT_R,kM=1/PLAN_MINI_R,tu=cap.tight.umax,mu=cap.mini.umax,du=cap.mid?cap.mid.umax:null;
    if(!(du!=null&&cap.tab))return k<=1/28?1:Math.max(Math.min(PLAN_TIGHT_MIN,mu),(k<=kT?tu:tu+(mu-tu)*(k-kT)/(kM-kT)))*PLAN_TIGHT_MARG;
    const k40=1/PLAN_STEADY_R,kD=1/PLAN_MID_R,tab=cap.tab.umax;
    if(k<=PLAN_TIGHT_K)return 1; // R≥45：常规弯口径（planFastU 的大半径插值管，紧弯族不设门）
    if(k<=k40)return tab*PLAN_TIGHT_MARG; // R40–45：锚点邻域平延，只带跟踪余量
    const u=k<=kD?tab+(du-tab)*(k-k40)/(kD-k40)
      :k<=kT?du+(tu-du)*(k-kD)/(kT-kD)
      :tu+(mu-tu)*(k-kT)/(kM-kT);
    return Math.max(Math.min(PLAN_TIGHT_MIN,mu),u)*PLAN_TIGHT_MARG; // 外推下限不超过小弯锚点标定值（冰面 umax 本就低于下限，不得抬高）
  }
  // 常规弯（κ ≤ 1/28 → R ≥ 28 m）的横向占用按弯半径插值，不再把 R40 标定值平延到所有大半径弯：
  // 稳态占用随半径增大各车走向不同——m3g80/na8/c6z06 继续走高（m3g80 R40 .925 → R100 .950），gryaris/gr86 反而
  // 走低（gryaris R40 .863 → R100 .850；高重心 + 短轴距在大半径弯里更接近能力上沿，纽北 R77 计划高 1.5%，
  // 骑线 + 弯中一带油后轴就塌）。各车斜率不同且非线性——按 1/R 在 R20/R40 之间线性外推会两头都错
  //（gryaris 推出 .876 vs 实测 .850，m3g80 推出 .895 vs 实测 .925），所以 R100 是现场实测的第四锚点；
  // R > 100 m 按锚点值封平（占用曲线在 1/R→0 处仍在缓慢走高，不再外推偏保守）。
  // 插值结果与 R40 表取 min——占用只修"标定平延高估"这一个方向，永不放松：标定测的是稳态能力，
  // 跟踪器在瞬态里交付得更少（实测 m3g80 纽北 R125-250 扫弯计划 +2.5 m/s 后 v-vp 差从 2.9 滚到 7.7，
  // 圈速 +7 s；占用抬高还会经倒推链的饱和带耦合反向吃圈速，na8 Manfeild +2.5 s），抬高方向不做。
  // 28–40 m 的占用陡降带由紧弯族的 R32 中锚点接管（planTightU 四锚点分段），planFastU 只管 R≥45
  function planFastU(cap,k){
    const k40=1/PLAN_STEADY_R,kB=1/PLAN_BIG_R,u40=cap.tab.umax,uB=Math.min(u40,(cap.big||cap.tab).umax);
    return k<=kB?uB:k>=k40?u40:u40+(uB-u40)*(k40-k)/(k40-kB);
  }
  // 本车·本弯半径的实测稳态饱和占用（摩擦圆饱和带的锚点，见 planLong）：同一套 R40/R100/R20/R13 标定表按半径取，
  // 不带跟踪余量（planTightU 是"目标占用"，这里是"轮胎的真实峰点"）——饱和带要比目标占用更靠外
  function planSatU(cap,k){
    const kT=1/PLAN_TIGHT_R,kM=1/PLAN_MINI_R,tu=cap.tight.umax,mu=cap.mini.umax,du=cap.mid?cap.mid.umax:null;
    if(!(du!=null&&cap.tab))return k<=1/28?planFastU(cap,k):(k<=kT?tu:tu+(mu-tu)*(k-kT)/(kM-kT));
    const k40=1/PLAN_STEADY_R,kD=1/PLAN_MID_R,tab=cap.tab.umax;
    if(k<=PLAN_TIGHT_K)return planFastU(cap,k); // R≥45：常规弯大半径插值
    if(k<=k40)return Math.min(planFastU(cap,k),tab); // R40–45 平延（不带 MARG——这里是真实峰点，比目标占用靠外）
    const u=k<=kD?tab+(du-tab)*(k-k40)/(kD-k40)
      :k<=kT?du+(tu-du)*(k-kD)/(kT-kD)
      :tu+(mu-tu)*(k-kT)/(kM-kT);
    return Math.min(u,tab); // 只收紧不放松（相对 R40 锚点）
  }
  // 目标速度的物理守门（纯函数，450 跟踪器调用、verify 回归）：剖面速度若高于“实测饱和占用 × 本样点/前方
  // 原始曲率”允许的速度就压下去——445 剖面的弯速按窗内平均曲率（kEff）算，时间窗稀释持续弯平台 ~15% 时
  // 目标会高于轮胎可稳住的速度（实测 gr86 筑波扫弯目标 32.9 要 ay 14、轮胎上限 12.3，车外漂 7.5 m 出路面）。
  // fv：竖向载荷因子（445 同式 1+kg·v²/g，坡顶失重 <1、坡底增载 >1）——盲坡坡顶（Corkscrew 类）轮胎卸载时
  // 横向容量骤降，包络不按 fv 收就会带着坡顶稳不住的速度进坡（实测 broncoraptor 拉古纳 Corkscrew 连续打转复位）
  function planVGuard(vt,GN,down,kNow,kff,fv){
    const k=Math.max(Math.abs(kNow),Math.abs(kff));
    if(!(k>1e-4))return vt;
    const c=Math.sqrt(PLAN_VGUARD*GN*down*(fv||1)/k);
    return vt>c?c:vt;
  }
  // 本车在本赛段各种路面上的能力表（草地也量一份：冲上路肩时控制器按它算）。摩擦最高的路面跑满全程作基准；
  // 其余路面只跑牵引受限的低速段，高速段按滚阻差折算、但不高于测到的末档（牵引封顶，泥地上 25 m/s 以后不可能还有碎石路的加速能力）
  function calibrationKey(sp){
    const power=Math.min(1,context.stageDef.power);
    // 缓存键带辅助开关状态：切换 ESC/TC/ABS 后能力表自动按新口径重标。驾驶模式不进键——
    // 自动驾驶与玩家共用同一份物理，计划不该因 T 键切换而重标出第二套能力。
    // 改装与调校签名并列进键：车辆能力变化后重新标定。
    // 拉力强制胎（485 tyreCompEff）也进键：同一辆车在拉力段与环线的草地/碎石能力表是两套口径
    // （拉力段恶劣面按拉力胎量），环线赛段的草地表不能复用拉力段测的——Math.min(1,power) 让
    // changbai 与环线赛段的 power 段相同，没有这个位就会串
    return sp.id+'|'+upgradeSig(sp.id)+'|'+setupSig(sp.id)+'|'+power+'|'+assistLevel(settings.esc)+assistLevel(settings.tc)+Number(settings.abs!==false)+(context.stageDef.rally?'R':'')+'|';
  }
  function calibrationSurfaces(){
    const track=context.track,n=track.count;
    const unique=new Set();
    for(let i=0;i<=n;i++)unique.add(track.surface(i,0));
    unique.add('grass');
    return [...unique].sort((a,b)=>SURFACE_PARAMS[b].mu-SURFACE_PARAMS[a].mu);
  }
  function rememberCalibration(key,cap){
    const cache=planCaps.cache;
    if(!cache.has(key)&&cache.size>=128)cache.delete(cache.keys().next().value);
    cache.set(key,cap);
  }
  function planCaps(...args){return finishSteps(capabilitySteps(...args))}
  function* capabilitySteps(sp,list=calibrationSurfaces()){
    const power=Math.min(1,context.stageDef.power);
    const keyPrefix=calibrationKey(sp)+list[0]+'|',surf={};
    for(const sf of list){
      const key=keyPrefix+sf;
      if(!planCaps.cache.has(key)){
        const m=yield* measureSteps(sp,sf,power,false,0,sf===list[0]?75:14);
        const ref=planCaps.cache.get(keyPrefix+list[0]);
        let acc;
        if(!ref){acc=m.a;acc.fill(0,Math.max(1,m.seen.lastIndexOf(1)+1))} // 摩擦最高的路面跑满全程，作基准
        else{ // 其余路面只跑牵引受限的低速段，高速段按滚阻差折算
          acc=new Float64Array(ref.acc.length);const dRoll=SURFACE_PARAMS[sf].rollDrag-SURFACE_PARAMS[list[0]].rollDrag,lastA=Math.max(0,m.a[m.seen.lastIndexOf(1)]);
          for(let b=0;b<acc.length;b++)acc[b]=m.seen[b]?Math.max(0,m.a[b]):Math.min(Math.max(0,ref.acc[b]-dRoll),lastA);
        }
        const bm=yield* measureSteps(sp,sf,power,true,sp.topSpeed,30);
        const br=bm.a,last=bm.seen.lastIndexOf(1);
        for(let b=1;b<last;b++)if(!bm.seen[b])br[b]=.5*(br[b-1]+br[b+1]); // 换挡等造成的空档
        // b 档制动升级的计划倒推钳制：直线全刹探针会全额兑现容量增益，但弯中制动受摩擦圆/热胎/ABS 调制
        // 余量约束，计划贴满新容量只会过冲（gryaris b2 筑波高速弯隔圈 spin 实测）。钳到「原厂制动件的实测
        // 曲线」——原厂与其它档位（brakeForce 未变）整段不进这条分支，计划逐位不变；b 档的 AI 圈时收益
        // 改由热衰减守恒兑现（490 brakeT），容量增益留给人类玩家（物理零改动）
        if(sp.brakeForce!==SPEC_BASE[sp.id].brakeForce){
          const base=SPEC_BASE[sp.id];
          const stock={...sp,brakeForce:base.brakeForce,brakeFade:base.brakeFade};
          const bms=yield* measureSteps(stock,sf,power,true,sp.topSpeed,30);
          const brs=bms.a;
          for(let b=1;b<last;b++)if(!bms.seen[b])brs[b]=.5*(brs[b-1]+brs[b+1]);
          for(let b=0;b<br.length;b++)if(bms.seen[b]&&br[b]>brs[b])br[b]=brs[b];
        }
        // 四套稳态表：常规弯按 R=40 定圆，大半径弯按 R=100 定圆（445/planSatU 经 planFastU 在两锚点间按 1/R
        // 插值——稳态占用随半径的变化各车不同：m3g80 R40 .925→R100 .950 走高，gryaris .863→.850 走低），
        // 紧凑弯（R<28 m）用 R=20 与 R=13 两套锚点——445 对高曲率样点经 planTightU 按弯道实际半径插值封顶。
        // 半径越小 umax 越低（发卡上前轮侧偏角更接近峰值），单锚点定速会把发卡目标速度定高，
        // 车进弯推头冲出去（实测 Manfeild R≈16 m 六号发卡）
        const tab=yield* scanSteps(sp,sf,power);
        const mid=yield* scanSteps(sp,sf,power,PLAN_MID_R);
        const tight=yield* scanSteps(sp,sf,power,PLAN_TIGHT_R);
        const mini=yield* scanSteps(sp,sf,power,PLAN_MINI_R);
        const big=yield* scanSteps(sp,sf,power,PLAN_BIG_R);
        rememberCalibration(key,{acc,br,tab,mid,tight,mini,big});
      }
      surf[sf]=planCaps.cache.get(key);
    }
    return {surf,power};
  }
  planCaps.cache=new Map();

  // 本车在车速 v 时的下压力系数：轮胎载荷 = 静态载荷 × 这个系数（与车辆动力里的算法同式）——横向极限、摩擦圆、前馈查表都按它放大
  function planDown(sp,v){return 1+sp.aeroDownforce/(sp.mass/REF_MASS)*v*v/9.81}
  // 横向已经占到 aLat 时，纵向还能用多少（m/s²，单位质量）。计划按剖面的横向占用调它，控制器按量测的横向力调它：
  //   制动（brake）：摩擦圆扣掉放大后的横向占用；电动车弯中制动另受两轴各自侧向容量限制（回收制动叠在后轴，planEvBrake）
  //   驱动：摩擦圆扣掉放大后的横向占用，另受后轴侧向容量限制（后驱 / 后偏四驱弯中大油门会甩尾，planDriveCap）；Fmax = 不考虑弯中占用时的最大驱动加速度
  //   饱和带（PLAN_SAT_U → 1.0）：占用接近实测饱和时纵向余量线性收到 0——制动与驱动都受带约束。
  //   驱动：贴极限灌油 → 后轴滑过峰甩尾/生热（实测 na8 筑波 R90 扫弯 ay 11.5 占圆 90%，圆还许 4.9 m/s²
  //   纵向，全油门灌下去偏差发散、滑移生热把后胎干到 135 ℃，第二圈失控复位；na8/gr86 筑波、纯电 Manfeild T1 同根因）。
  //   制动：弯中重刹把前轴载荷推向制动，前轴侧向容量见底 → 推头犁出（实测去掉制动带后 na8 筑波扫弯入口
  //   brk .3-.44 贴着 ay 11 刹，前轴饱和犁出去；带内收刹改为提前直线刹，入弯姿态回正）。
  //   带写进计划与控制器共用的这一个函数：贴极限收油/收刹而不是灌满，偏差不再发散，胎温不再雪崩
  const PLAN_SAT_U=.85,PLAN_VGUARD=.9;
  function planLong(sp,G,aLat,brake,Fmax,sat){
    const cap=PLAN_COMB*G,occ=aLat>0?PLAN_LATINFL*aLat/Math.max(.5,(sat||1)*cap):0;
    const taper=occ>PLAN_SAT_U?Math.max(0,1-(occ-PLAN_SAT_U)/(1-PLAN_SAT_U)):1;
    const c=Math.sqrt(Math.max(0,cap*cap-(PLAN_LATINFL*aLat)**2))*taper;
    return brake?(sp.electric&&aLat>=.3*G?Math.min(c,planEvBrake(sp,G,aLat)):c):Math.min(c,planDriveCap(sp,G,aLat,Fmax));
  }
  // 电动车弯中最大制动力（m/s²，整车减速度）：制动时前轴分 40%、后轴 60%（回收制动叠加在后轴），再扣掉制动载荷转移；
  // 两轴各自的侧向容量 √(附着² − 纵向²) 之和要留住所用的横向力（留 PLAN_EVBM 倍），二分求解。横向占用已到极限时结果是 0——物理上就刹不了
  function planEvBrake(sp,G,aNeed){
    if(aNeed*PLAN_EVBM>=G)return 0;
    const tr0=sp.cgHeight/sp.wheelbase/9.81;let lo=0,hi=G;
    for(let k=0;k<14;k++){
      const b=.5*(lo+hi),tr=tr0*b,Gf=Math.max(.05,sp.wdF*G+tr),Gr=Math.max(.05,(1-sp.wdF)*G-tr),f=.403*b/Gf,r=.597*b/Gr;
      if(f<1&&r<1&&Gf*Math.sqrt(1-f*f)+Gr*Math.sqrt(1-r*r)>=aNeed*PLAN_EVBM)lo=b;else hi=b;
    }
    return lo;
  }
  // 弯中驱动力的上限（m/s²，单位质量）：后轴分到的驱动力占后轴附着太多，后轴就没有侧向容量了——后驱 / 后偏四驱在弯里大油门会甩尾。
  // 与 planEvBrake 同构：前驱看前轴，后驱和后偏四驱看后轴，受限车轴的侧向容量（计入加速时的载荷转移）要留住所用的横向力（留 PLAN_DMARG 倍），二分求解；横向占用到极限时结果是 0
  function planDriveCap(sp,G,aLat,Fmax){
    const fwd=sp.drive==='fwd',drivenWeight=fwd?sp.wdF:1-sp.wdF;
    const share=sp.drive==='awd'?1-sp.frontDrive:1,need=PLAN_DMARG*drivenWeight*aLat;
    if(share<.05||need<1e-6)return Fmax;
    if(need>=G*drivenWeight)return 0;
    const tr=sp.cgHeight/sp.wheelbase/9.81;let lo=0,hi=Fmax;
    for(let k=0;k<12;k++){
      const d=.5*(lo+hi),grip=G*(drivenWeight+(fwd?-1:1)*tr*d);
      const used=share*d/Math.max(.05,grip);
      if(used<1&&grip*Math.sqrt(1-used*used)>=need)lo=d;else hi=d;
    }
    return lo;
  }

  return { calibrationKey, calibrationSurfaces, rememberCalibration, capabilitySteps, PLAN_STEADY_R, PLAN_BIG_R, PLAN_MID_R, PLAN_TIGHT_R, PLAN_MINI_R, PLAN_TIGHT_MARG, PLAN_TIGHT_MIN, PLAN_LATINFL, planAssistOf, planAt, planPick, planCar, planMeasure, planSteady, planSteadyScan, planTightU, planFastU, planVGuard, planCaps, planDown, PLAN_SAT_U, PLAN_VGUARD, planLong };
}
