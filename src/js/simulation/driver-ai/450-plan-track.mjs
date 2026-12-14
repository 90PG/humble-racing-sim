import { clamp, wrapA, smooth, lerp, stepDigitalDriving } from '../math.mjs';
import { assistLevel } from '../vehicle-dynamics/config.mjs';

export function createController(context, { tyreAvgFac, tireGrip, tyreSuspFac, planDown, planPick, planFastU, steeringRange, planVGuard, planAt, PLAN_BRAKE, REF_MASS, planLong, PLAN_LATINFL }){
  const { settings, SURFACE_PARAMS } = context;
  // ===== 跟踪控制（把车开在赛车线与速度剖面上；点对点与环线同一套）=====
  // 计划是现成的，这里只回答“这一帧打多少方向、给多少油 / 刹车”：
  //   跟踪：稳态转向角前馈（低通）+ 横向偏差 / 航向偏差反馈，侧偏与横摆阻尼以稳态为基准；
  //        油门 / 刹车 = 剖面加减速度前馈 + 车速误差反馈
  //   摩擦圆：弯中制动 / 加速只许用“真实横向轮胎力”之外剩下的部分——车身侧偏角在变时 |v·横摆角速度| 会偏 30–40%，
  //        按它限制会在弯中整段禁掉刹车（车带着超速进下一个弯）、或在推头时放进重刹；按车此刻实际压着的路面算（路肩草地抓地只有碎石一半）；
  //        偏出走线时的降速 / 拉回都不得把摩擦圆用满（用满了就是推头，越推越偏）；侧滑大时先稳住车身再回线；
  //        纵向余量的算法与驾驶计划是同一个函数（planLong，440）——计划要的刹车和油门，这里都给得出来
  //   电动车行驶中不滑行：油门保持最小正值（一松油门就进入只作用在后轮、没有 ABS 的回收制动，冰雪上后轮会抱死甩尾）；减速交给带 ABS 的行车制动
  const PLAN_KV=2.5,PLAN_LOOK=.15,PLAN_KE=2.6,PLAN_KSLIP=.28,PLAN_KYAW=.22,PLAN_FF=.05,PLAN_COAST=.2,PLAN_TAUS=.12,PLAN_ETCL=.35,PLAN_TAUA=.08,PLAN_SFLEN=12,PLAN_BRL=60,PLAN_WS0=.06,PLAN_WS1=.3,PLAN_WS_AY=.6,PLAN_SLIP0=.14,PLAN_SLIP1=.3,PLAN_WS_TRIM=2,PLAN_BAND_MU=1.0; // 车速误差增益 / 前看时间 / 横向回线增益 / 侧偏·横摆阻尼 / 曲率前馈提前 / 电动车弯中最小油门 / 稳态转向低通 / 回线限幅 / 加速度低通 / 路面突变渐变距离 / 制动预见窗（m）/ 轮端空转收油的起点与全收滑移率 / 收油回环门：最低横向占用或滑移率仍在发展 / 车体滑移锁存驱动切断的起点与全收增量 / 牵引修剪积分速率（每秒·每单位滑转超调收 2% 油门权限）/ κ 峰值带启用路面的 μ 上限（干柏油不启用）
  // 环线用哪份剖面：静止发车后的起步段里用发车圈剖面；车已经在动（行驶中换车 / 切回自动驾驶重算了计划）或已经过了起步段，
  // 接下来经过起终点一定是飞驰着过，必须用飞驰圈剖面——发车圈剖面在起终点处是 0，拿它开会把车刹停在线上
  function planLapState(P,carX){
    if(!P.vFly)return;
    const i=clamp(carX.trackIndex,0,P.n-1);
    P.fly=carX.speed>P.v[i]+2||i>P.startEnd;
  }
  // 目标速度守门 planVGuard 定义在 440（带竖向载荷因子 fv，450/verify 共用同一份，避免重复定义后丢参数）
  // 参数化跟踪控制器（465 对手车队复用同一套大脑）。ai=空转/滑移锁存状态桶（玩家=demo 全局，
  // 对手=各自一份——牵引修剪 wsTrim 刻意不随计划重建而重置，见下方 wsTrim 注释）；dbg=调试字段
  // 写出桶（null=不写）。o={bias,vCap,speedFac} 比赛钩子（默认全空 = 与玩家口径一致）：
  //   bias：横向目标偏移（右正）——垂足沿右法线平移 bias 米，跟踪回线自然把车带到并行线（超车/避让）；
  //   vCap：目标速度硬封顶（跟车防追尾，前车距离+速度+本车制动能力倒算）；
  //   speedFac：全程剖面速度缩放（难度档，<1 = 留余量不开满）
  function planDriveCtx(carX,P,L,out,dt,ai,dbg,o){
    const sp=carX.spec,geo=P.geo,S=context.track.samples,n=P.n,LP=!!context.track.loop,wr=i=>LP?(i%n+n)%n:clamp(i,0,n),v=Math.max(0,carX.speed),h=dt||1/60;
    // 走线上的位置：只在上帧位置附近找（发卡两臂 / 桥上下层的样点在空间上挨着，不能全表取最近）；重置后按车的样点重同步
    let ci=P.ci;
    const dIdx=Math.abs(carX.trackIndex-ci);
    if((LP?Math.min(dIdx,n-dIdx):dIdx)>40||Math.hypot(L.qx[ci]-carX.position.x,L.qz[ci]-carX.position.z)>12){ci=clamp(carX.trackIndex,0,n-1);P.ci=ci}
    let best=Infinity;
    for(let d=-3;d<=5;d++){const j=wr(ci+d),dx=L.qx[j]-carX.position.x,dz=L.qz[j]-carX.position.z,q=dx*dx+dz*dz;if(q<best){best=q;ci=j}}
    const prev=P.ci;P.ci=ci;
    // 驶出起步段就用飞驰圈剖面：从这儿到起终点两份剖面相同，而过线之后是飞驰着经过起步段——
    // 发车圈剖面在起终点处是 0，留着它会让车在第一圈末尾的直道上往前看到 0 而刹一脚（实测偏离走线 1.3 m）
    if(LP&&!P.fly&&(ci>P.startEnd||ci-prev<-(n>>1)))P.fly=true;
    const fly=LP&&P.fly,V=fly?P.vFly:P.v,AM=fly?P.amaxFly:P.amax;
    // 最近垂足：在 ci−1→ci 与 ci→ci+1 两段里取
    let seg=ci,px=L.qx[ci],pz=L.qz[ci],tx=S[ci].t.x,tz=S[ci].t.z,u=0,bd=Infinity;
    for(const a of LP?[(ci+n-1)%n,ci]:[Math.max(0,ci-1),Math.min(n-1,ci)]){
      const ax=L.qx[a],az=L.qz[a],ex=L.qx[a+1]-ax,ez=L.qz[a+1]-az,l2=ex*ex+ez*ez;if(l2<1e-9)continue;
      let t=((carX.position.x-ax)*ex+(carX.position.z-az)*ez)/l2;t=t<0?0:t>1?1:t;
      const fx=ax+ex*t,fz=az+ez*t,dx=carX.position.x-fx,dz=carX.position.z-fz,d=dx*dx+dz*dz;
      if(d<bd){bd=d;seg=a;px=fx;pz=fz;tx=ex;tz=ez;u=t}
    }
    const sl=Math.hypot(tx,tz);if(sl>1e-9){tx/=sl;tz/=sl}
    const sc=geo.s[seg]+u*geo.ds[seg+1];
    // 横向偏差（车在走线右侧为正）与航向偏差（车头相对走线切向偏右为正）；
    // 比赛钩子 bias：目标垂足沿右法线右移 bias 米 → 等效偏差 e−bias（车被带去并行线）
    const e=(carX.position.x-px)*tz-(carX.position.z-pz)*tx-(o?.bias||0);
    const psi=wrapA(carX.yaw-Math.atan2(tx,tz));
    const slip=Math.atan2(carX.lateral,Math.max(Math.abs(v),1.5)); // 车速方向相对车头的侧偏角（车速偏车头右侧为正）；稳态下 = −ψ_ss
    // 曲率前馈取稍前方的（转向有滞后）
    const far=sc+v*(PLAN_FF+.004*v),j=wr(Math.round((far-geo.s[seg])/Math.max(.5,geo.ds[seg+1]))+seg),kff=geo.k[j];
    // 前馈 = 标定出的稳态转向角（运动学转角 + 本车在这条路面上的不足转向），航向偏差扣掉稳态车身侧偏角：
    // 稳态过弯时车头本来就指向弯内（冰面 / 雪地上十几度），拿车头硬对走线会一直较劲、车被顶到线外
    // 摩擦圆与前馈都按车此刻实际压着的路面算（冲上路肩时草地抓地只有碎石的一半，不能再按碎石的前馈去打方向）
    // tf：实时胎温因子（485 tyreAvgFac）。计划按最优胎温口径烘焙（440 optimalTyres），发车后一两分钟里真实轮端
    // 抓地 ×0.85–0.95——不补这一层，弯速/刹车余量全是按热胎算的，冷胎阶段必出弯（实测 SS02 发车 65 s 滑出）
    const sfNow=carX.surface,tf=tyreAvgFac(carX),GN=tireGrip(sp,sfNow)*9.81*tyreSuspFac(sp,sfNow)*tf,capNow=P.caps.surf[sfNow]||P.caps.surf[P.sf[seg]],tab=capNow.tab; // GN 与计划 G 同口径（含悬挂接地折减 + 实时胎温）
    // 天气/胎温运行时补偿：计划按干燥·最优胎温基准烘焙（445 withDryParams），实时抓地变了（下雨/地湿/冷胎）就把
    // 局部目标速度按 √(实时/基准) 缩（v∝√μ）、纵向需求按 μ 比缩（a∝μ）。干燥线上线抓地更高（476 lineGripFactor 已在物理里），
    // 比值可以略超 1。AI 贴线开 → 自动吃到干燥线增益
    const gFac=i=>{const base=P.G[wr(i)];if(!base||base<1)return 1;return clamp(Math.sqrt(tireGrip(sp,P.sf[wr(i)])*9.81*tyreSuspFac(sp,P.sf[wr(i)])*tf/base),.68,1.1)};
    // 查表用的横向占用要扣掉下压力：标定表是在 24 m/s 的定圆上量的（没有下压力），高速时轮胎载荷涨了十几个百分点，
    // 同样的车速 × 曲率占的其实是放大后的抓地——不扣的话 60 m/s 的缓弯会查到极限以外的“推头饱和区”，前馈多打五六度，车转过头
    const down=planDown(sp,v),uFf=v*v*Math.abs(kff)/Math.max(1,GN*down),sgn=Math.sign(kff);
    // 路面突变（冰 → 雪、上路肩）时稳态姿态不能瞬间切换：车还带着旧路面的侧滑姿态，立刻按新路面拉正会甩出去。按驶上新路面的距离渐变
    if(P.sfc!==sfNow){P.sfcPrev=P.sfc;P.sfc=sfNow;P.sfcDist=0}else P.sfcDist+=v*h;
    const mix=smooth(clamp(P.sfcDist/PLAN_SFLEN,0,1)),tabP=P.sfcPrev&&P.caps.surf[P.sfcPrev]?P.caps.surf[P.sfcPrev].tab:tab,uFp=uFf*GN/Math.max(1,P.sfcPrev?tireGrip(sp,P.sfcPrev)*9.81:GN);
    // 前馈的不足转向 / 车身侧偏按弯道实际半径取表：R40 表在发卡上低估前轴侧偏角（na8 R40 稳态 δ=.117 → R16.4 δ=.165+），
    // 照抄会让前馈欠舵、车被顶在线外（实测 Manfeild 发卡出弯 |e| 1.3–1.6 m，全油门也追不上剖面）。
    // 与 Kapania/Gerdes 两步法同口径：跟踪前馈要用"本车·本弯半径"的稳态特性——R20/R13 表正是 440 为紧凑弯量的
    const rCnr=1/Math.max(1e-4,Math.abs(kff));
    const pickR=(key,u)=>{
      const t40=planPick(tab,key,u),t20=planPick(capNow.tight||tab,key,u),t13=planPick(capNow.mini||t20,key,u);
      return rCnr>=40?t40:rCnr>=20?lerp(t20,t40,(rCnr-20)/20):rCnr>=13?lerp(t13,t20,(rCnr-13)/7):t13;
    };
    // 实测饱和占用（摩擦圆驱动饱和带的锚点，planSatU/440）：与 planTightU 同一套 R40/R32/R20/R13 表按半径取，
    // 不带跟踪余量——标称圆 GN 在高抓地车上比真实峰点松 10-15%，不按实测饱和收带，贴极限灌油必甩。
    // R≥40 走 planFastU（R40/R100 双锚点按 1/R 插值）：大半径弯占用各车走向不同，R40 平延在 gryaris 纽北
    // R77 上高估 1.5%、在 m3 上低估 2.6%
    const uSat=rCnr>=40?planFastU(capNow,1/rCnr):rCnr>=20?lerp((capNow.tight||capNow.tab).umax,capNow.tab.umax,(rCnr-20)/20):rCnr>=13?lerp((capNow.mini||capNow.tight||capNow.tab).umax,(capNow.tight||capNow.tab).umax,(rCnr-13)/7):(capNow.mini||capNow.tight||capNow.tab).umax;
    const under=lerp(planPick(tabP,'under',uFp),pickR('under',uFf),mix),tire=lerp(planPick(tabP,'tire',uFp),pickR('tire',uFf),mix);
    const psiSs=-(Math.atan(sp.wheelbase*sp.wdF*kff)+sgn*tire);
    // 稳态转向项（相对走线切向）低通一下：路面突变（雪 → 冰）或走线的小折角会让它一步跳几度，在冰面上就是一次多余的甩尾
    const dSsRaw=Math.atan(sp.wheelbase*kff)+sgn*under+psiSs,dSs0=P.dSs==null?dSsRaw:P.dSs,dSs=P.dSs=dSs0+(dSsRaw-dSs0)*(1-Math.exp(-h/PLAN_TAUS));
    // 拉回走线的转向修正限幅：侧滑已经很大时把车头硬拽向走线，只会让轮胎更饱和——先稳住车身（侧偏 / 横摆阻尼），再慢慢回去
    const slide=clamp(1-(Math.abs(slip)-.2)/.3,.3,1);
    const delta=dSs-psi-slide*clamp(Math.atan(PLAN_KE*e/(v+1)),-PLAN_ETCL,PLAN_ETCL)+smooth(v/6)*(PLAN_KSLIP*wrapA(slip+psiSs)-PLAN_KYAW*(carX.yawRate-v*kff));
    const state=out;
    // AI 给出连续目标，沿用标定时的转向速率。键盘和触屏的按压行程只在玩家输入端处理。
    const des=clamp(delta/steeringRange(sp,v,sfNow),-1,1);
    if(settings.aiKeys===false){state.steer=des;/* 模拟量直写：标定/对照口径（440 探针与 A/B 基线走这里）*/}
    else{
      // 计划跟踪与玩家共用转向机，连续目标保留 5.8/s 打入、9/s 回正。
      const aiK=P.aiKey||(P.aiKey={steer:0});
      stepDigitalDriving(aiK,des,0,h);
      state.steer=aiK.steer;

    }
    state.handbrake=false;
    // —— 纵向 ——
    // 目标速度取前方 1/4 秒里的最小值、加（减）速度取前方 10 m 内的平均（再低通一下：踏板不逐帧抖）。
    // 误差项要与“剖面自己走过的速度”比较而不是当前速度：vt 是 PLAN_LOOK 秒后的剖面速度，刹车段它天然低于当前
    // 速度 aReq·LOOK 左右——照抄就把剖面命令的减速在误差项里又计了一次（同一份减速度加两遍，实测 na8 Manfeild
    // 每个刹车段提前 ~8% 过度减速，进弯前就亏出 1.4 m/s）。前瞻基线用低通后的 aReq 外推（Smith 预估同思路）
    const sfac=o?.speedFac||1; // 比赛钩子：剖面速度全程缩放（难度档）
    const ds1=Math.max(.5,geo.ds[seg+1]),kL=Math.max(1,Math.round(v*PLAN_LOOK/ds1));let vt=V[seg]*gFac(seg)*sfac;
    // 样点速度守门（含竖向载荷因子，三遍迭代自上往下收敛——与 445 limits() 同式同口径）
    const vxGuard=(x,vx)=>{const kgx=geo.kg[x];for(let it=0;it<3;it++){const fv=clamp(1+kgx*vx*vx/9.81,.25,1.3);vx=Math.min(vx,planVGuard(vx,GN*uSat,down,geo.k[x],geo.k[x],fv))}return vx};
    for(let q=0;q<=kL;q++){const x=LP?(seg+q)%n:seg+q;if(!LP&&x>n)break;const vx=vxGuard(x,V[x]*gFac(x)*sfac);if(vx<vt)vt=vx}
    // 目标物理守门：剖面的弯速按窗内平均曲率（kEff，445）算，时间窗会把持续弯的平台稀释 ~15%，
    // 目标随之抬到轮胎给不出——按本样点原始曲率要 ay 14、轮胎物理上限只有 12.3（实测 gr86 筑波扫弯
    // 目标 32.9 m/s：车贴着极限外漂 7.5 m 出路面，全程无空转无过热，纯粹是目标不存在）。
    // 就地压到实测饱和占用在本样点/前方曲率上允许的速度：GN 乘 uSat（440 实测定圆 R40/R20/R13 稳态占用，按弯半径插值）——标称圆在发卡上比真实稳态松 10%+，金港 R32 发卡计划 0.995 GN 必甩（na8 每圈同一弯横滑 12 m/s），追一个物理上不存在的目标没有意义。
    // GN 含实时胎温因子（tyreAvgFac），冷胎自动收紧；竖向载荷因子按当前车速算（坡顶失重）
    const fvNow=clamp(1+geo.kg[seg]*v*v/9.81,.25,1.3);
    vt=planVGuard(vt,GN*uSat,down,geo.k[seg],kff,fvNow);
    if(o?.vCap!=null&&vt>o.vCap)vt=o.vCap; // 比赛钩子：跟车封顶（由大脑按前车距离/速度+本车制动能力倒算）
    const vBase=Math.max(0,v+(P.aReq!=null?Math.max(-6,Math.min(6,P.aReq)):0)*PLAN_LOOK);
    const iB=LP?(seg+Math.round(10/ds1))%n:Math.min(n,seg+Math.round(10/ds1));let dB=geo.s[iB]-sc;if(LP&&dB<0)dB+=geo.lap;
    const vB=V[iB]*gFac(iB)*sfac,aP=(vB*vB-v*v)/(2*Math.max(1,dB)),a0=P.aReq==null?aP:P.aReq,aReq=P.aReq=a0+(aP-a0)*(1-Math.exp(-h/PLAN_TAUA));
    // 被挤出走线时降速（偏离越大目标越低）；降速只能用附着还剩得下的部分（见下）。
    // 辅助开关的油门余量只乘在“追速度误差”这一项上：能力上限（aReq / accMax）是按当前辅助状态实测量出来的，
    // 若把最终油门再乘一遍，等于把执行能力砍到标定的九成（TC 关时直线加速永远差 10%，计划与实际系统性对不上）。
    // 误差项乘余量仍保留原意：没有 TC 兜底时，纠偏/追速不要把摩擦圆吃满
    const aidDrive=[.9,.95,1,1][assistLevel(settings.tc)];
    // 挤出走线时，“追前方剖面”的油门前馈必须与误差项走同一条降额曲线：
    // aReq 是沿剖面的纵向需求，前方接大直道时它高达 +20 m/s²——车偏出 2–3 m 还照它踩油门，
    // 就是把车往线外送（实测纯电在 Manfeild T1 出弯漂出 3 m 后照剖面给油，一路在草里滑出 230 m 才回线）。
    // 只降正侧（油门）：负侧是刹车，越偏越要刹，不降
    // 满舵时误差容限收紧（0.5 m / 1.5 m 收敛跨度，普通舵角仍是 1.2 m / 5 m）：方向盘已打满还偏离走线，
    // 前轴（或后轴）已在极限上——出弯剖面速度一释放（vt 8.8→12.9），灌下去的油只会把载荷从饱和轴上抽走
    // （前轴失载荷=推头犁出，实测 offroad 拉古纳 Corkscrew 前出口连续复位；后轴失载荷=甩尾，m3 同弯种已由
    // 空转回环兜住）。正侧（油门）收紧、负侧（刹车）不动——偏得越急越要刹
    const eLock=Math.abs(state.steer)>.85;
    const eSlack=clamp(1-(Math.abs(e)-(eLock?.5:1.2))/(eLock?1.5:5),.12,1);
    const kvRaw=PLAN_KV*(vt-vBase)*aidDrive;
    // KV 项的偏离收油只收油门侧、收到滑行为止：塌缩目标（vt·eSlack 最低 .12）若允许反向变成刹车，
    // 低附着路面上就是“车还低于真实目标却全力刹向 2 m/s”——弯中刹停=原地打转/脱困复位
    // （muchen 碎石发卡 eSlack 塌缩后 cmd −15 m/s²、v 9 m/s 刹停 6 m 偏离实测）。
    // 刹车侧按真实剖面目标（v>vt 时照旧要刹），物理刹车需求由制动预见包络负责
    const kvSlack=Math.max(0,PLAN_KV*(vt*eSlack-vBase)*aidDrive);
    let cmd=(aReq>0?aReq*eSlack:aReq)+(kvRaw>0?Math.min(kvRaw,kvSlack):kvRaw);
    // 制动预见（长窗）：沿剖面再往远扫 PLAN_BRL m，凡是按本车制动能力已经“刹不住”的样点，按到它的距离倒算需要的减速度。
    // 判据是本车当前速度是否超过“以 aEnv 从这里刹到该点”的包络：v² > vx² + 2·aEnv·d。旧写法直接取
    // aBr=(vx²−v²)/(2d) 当指令，等于要求从现在到该点的平均减速度——车本来在计划速度上时，远处弯心的低速度
    // 会算出一个不大的负值，于是每个刹车点前 30–40 m 就开始收油（实测筑波 T1 在计划刹车点前 37 m 已经带 15% 刹车，
    // 之后每个弯的出口速度都继承这份亏空，单圈比计划慢 11 s）。包络判据在“车=计划”时数学上不会触发：
    // 计划剖面自己满足逐点减速度 ≤ 制动能力；只有车真的高于计划、刹不住时才收紧。
    // aEnv 与计划同口径（该样点路面的制动表 × PLAN_BRAKE、按实时胎温折），并计入纵坡：下坡重力替刹车“还债”，
    // 可用减速度要扣掉 9.81·grade（grade 为沿行进方向的上坡，正=上坡）。取预见窗内最陡的下坡（保守），
    // 否则下坡刹车点按平地算会晚到，冲过弯心。并且只收紧不放大（纯制动约束），
    // 发射段近处的低剖面点不参与（4 m 内的点交给短窗 aReq 管）
    const kB=Math.max(1,Math.round(PLAN_BRL/ds1));let gMin=0;
    // 坡顶到达速度余量：445 的坡顶上限是"车身级 0.85g 贴地"，但坡顶前轴先过峰、滚转未建立完——
    // 需要多少余量由重心高度决定（物理参数）：高重心软悬挂（越野车 .68）前轴瞬态容量衰减大，到达 85 折；
    // 低平跑车（.42-.48）前轴载荷几乎不掉，余量 1（否则拉古纳 Corkscrew 白让 7 s，实测 taycan 103.7→110.6）
    const crestFac=1-clamp((sp.cgHeight-.5)*.75,0,.15);
    for(let q=1;q<=kB;q++){
      const x=LP?(seg+q)%n:seg+q;if(!LP&&x>n)break;
      // 每个前方样点同样过物理守门（含竖向载荷因子）：剖面按稀释曲率给的 vx 会高于该样点原始曲率的轮胎上限，
      // 包络照它判"刹得住"就会带着超极限的速度进弯（实测越野车拉古纳 Corkscrew：坡顶失重 ay 容量骤降，
      // 全锁外漂打转；目标守门只管当前点，管不到刹车包络，必须逐样点收）
      const crest=Math.abs(geo.kg[x])>1e-4?crestFac:1;
      const vx=vxGuard(x,V[x]*gFac(x))*crest;
      let dBr=geo.s[x]-sc;if(LP&&dBr<0)dBr+=geo.lap;
      const d0=Math.max(4,dBr),gx=geo.grade[x];if(gx<gMin)gMin=gx;
      const capX=P.caps.surf[P.sf[x]]||capNow,fvX=clamp(1+geo.kg[x]*vx*vx/9.81,.25,1.3),aEnv=Math.max(1.5,planAt(capX.br,vx)*PLAN_BRAKE*tf*fvX+9.81*gMin);
      if(v*v<=vx*vx+2*aEnv*d0)continue; // 刹得住：不干预，按剖面自己的加减速开
      const aBr=(vx*vx-v*v)/(2*d0);
      if(aBr<cmd)cmd=aBr;
    }
    // AM 封顶只在车速跟得上剖面时才有意义：环线发车格若落在弯里，起飞圈剖面在该样点的 AM 是“33 m/s 贴极限过弯”
    // 的近零值——静止起步照它封顶会把油门掐到 0.2（实测 gr86 筑波 grid 在 R78 扫弯里，起步 8 s 上不了 3 m/s
    // 触发脱困复位）。低速时弯道横向需求本来就近乎零，放开封顶交给 driveCap 管。
    // 「跟得上」的判据是车对剖面的落后量而不是固定 5 m/s：落后 >1 m/s 是追赶工况，driveCap（当前路面实测能力）
    // 管上限——剖面平坦段 AM≈0，照封顶会把追赶油门掐到 +1 m/s²（bayin 起步 5 m/s 爬行 70 m 实测；旧 v>5 豁免
    // 只覆盖静止起步，盖不住 5–12 m/s 的追赶带）
    if(cmd>.2&&v>5&&v>vt-1)cmd=Math.min(cmd,AM[seg]*gFac(seg)*gFac(seg)+1); // 路面突变处前馈看的是前方 10 m 的剖面，不能按前方路面的能力在当前路面上给油；AM 按抓地比² 缩（加速度∝μ）
    // 摩擦圆：真实横向轮胎力（物理里的 loadAy，已含载荷转移）已经占掉的附着不能再给纵向——弯中制动 / 加速都限制在剩余的纵向附着里，直了再全力。
    // 量测值再放大 PLAN_LATINFL 留余量（它有一阶滤波的滞后，载荷再分配也会损失一点总抓地）；算法与驾驶计划里是同一个函数（planLong，440）
    // 坡度前馈：车此刻踩着的纵坡上的重力分量（上坡为正），与驾驶计划（445）算剖面时用的是同一个 geo.grade。
    // 标定表（acc / br）是平地量的：油门要连重力一起扛，制动要扣掉重力（下坡多刹、上坡少刹）——修复坡道接触后物理里
    // 才有这一项，不补的话上坡贴着平衡点爬行（12% 坡上指令被封顶在"计划加速度 + 1"，再大的速度误差也不多给油），下坡入弯超速
    const gradeF=9.81*geo.grade[seg];
    const aLatRaw=Math.abs(carX.loadAy),GM=GN*down,drag=SURFACE_PARAMS[sfNow].rollDrag+sp.aeroDrag*REF_MASS/sp.mass*v*v,accMax=Math.max(1,planAt(capNow.acc,v)+drag),brMax=Math.max(1,planAt(capNow.br,v)*tf); // 制动上限按实时胎温折（brakeForce 都远大于轮胎极限，刹车从来不是制动瓶颈）
    // 制动与驱动各有上限：制动受两轴侧向容量约束（电动车的回收制动叠在后轴），驱动受后轴侧向容量约束（后驱 / 后偏四驱弯中大油门会甩尾）——互相不能顶替
    // 制动需求同样加上重力分量（下坡多刹、上坡少刹）；滚阻仍按原样不计（略偏保守），只补坡度这一项。附着上限（brakeCap / driveCap）管的仍是轮胎那一端的力
    const brakeCap=planLong(sp,GM,aLatRaw,true),driveCap=planLong(sp,GM,aLatRaw,false,accMax,uSat);
    // 驱动上限按实测饱和锚点（uSat，sat 参数见 planLong/440）：计划仍按标称圆烘焙（剖面保持一致口径），
    // 但执行端量到的是真实横向力——贴极限时油门按"本车·本弯半径的实测饱和占用"收，杜绝任何车
    // 沿标称圆的幻影余量灌油（gr86 标称圆比实测饱和松 15%，筑波扫弯 ay 10.6 时带根本没进，ws 冲到 1.0）
    // 辅助开关也是判断输入：没有 ABS 兜底，弯中一记满额制动就抱死前轴（标定的制动均值是直线口径，弯中垂直载荷更低）；
    // 没有 TC 兜底，出弯油门超过摩擦圆的瞬态误差没人替你削。跟车误差乘余量而不是削能力上限——能力标定（440）已经如实
    // 推头保护：满舵且已偏离走线 >1 m 时，按偏离量收缩制动需求（最低留四分之一）——此时前轴附着全给了制动，
    // 再刹就是"越刹越推头"（实测 SS04 坡顶发卡满舵外滑 5 m、刹车还加到 0.8，一路犁进草地）。与转向侧的
    // slide 限幅同一哲学：先稳住车身，附着回来了再拉回走线；直线上的大偏离（转向未饱和）不受影响
    const aidBrake=settings.abs!==false?1:.88;
    const brakeCut=Math.abs(state.steer)>.9?clamp(1-(Math.abs(e)-1)/3,.25,1):1;
    const wantBrake=cmd<0?clamp((-cmd-gradeF)*aidBrake*brakeCut,0,brakeCap):0;
    // 电动车：松油门 = 只作用在后轮、不受 ABS 调节的回收制动，后轴的侧向抓地会被占掉大半（冰上直接抱死）——横向占用不低时不许松油门，
    // 哪怕驱动力上限已经砍到 0 也要保住这个最小油门（横向占用提到 .85 之后，弯中上限本来就会砍到 0：回零 = 在极限上抬后轴，收油甩尾）；
    // 踏板一踩 ABS 就接管全部制动力（含回收制动），但后轴会分到约六成，弯中按两轴各自剩下的侧向容量限力（planEvBrake）
    const ev=!!sp.electric&&v>1,thrFloor=ev&&aLatRaw>=.3*GM?clamp((PLAN_COAST+drag)/accMax,0,1):0; // thrFloor：不踩刹车时油门的最小值
    let brake=0;
    // 空转锁存状态更新（不受油门/制动分支影响：制动中 ws 必然衰减，锁存自然解除）
    {
      const prevWs=ai.prevWs??0;ai.prevWs=carX.wheelspin;
      const wsGate=aLatRaw>PLAN_WS_AY*GM||carX.wheelspin>prevWs+.004;
      // 深滑转（ws>WS1）直接锁存，不需要"还在涨"的增长证据：钉死空转（蠕行灌油 ws 钳在 1.0）既没有 Δws
      // 也没有 ay>门（实测 m3g80 竹林 wet 坡 thr .61、ws 1.00 钉死 16 s 零进度）——只看增长证据永远够不到它
      if(carX.wheelspin>PLAN_WS0&&(wsGate||carX.wheelspin>PLAN_WS1))ai.wsLatch=true;
      else if(carX.wheelspin<PLAN_WS0*.5)ai.wsLatch=false;
      // 牵引修剪（积分式，真 TC 口径）：比例切油在低附低速上跟轮胎/油门环形成振荡——灌油→滑转冲过峰值
      // →推力坍塌→切死→抓回→再灌，平均推力停在滑转坍塌区（gr86 长白山冰坡 ws .25–.36 持续、11% 坡
      // 减速到卡死复位实测）。修剪因子慢积分：滑转越超过目标收得越快、低于目标缓慢还权——自寻任何
      // 车 × 任何路面的峰值滑移点（峰值滑移附近纵向力最大），振荡被积分器压住。复位/换段不重置：
      // 低于目标时它自己往 1 走，携带的历史半秒内就被当前路面重教
      // 增益是 PI 整定不是调参：spinCut 是 P 环（瞬时比例、恢复即时），trim 只补 P 环平衡点的滑转
      // droop——I 增益必须比 P 环慢一个量级。旧 12/s 意味着 2 秒均值超出 .1 的正常出弯爆发（ws .15–.35
      // 脉冲是 spinCut 的管辖范围）就 Δtrim=−2.4 被 clamp 秒杀到 0，之后 base 踏板 ×.22 给不出驱动、
      // 计划 8.6 m/s 车爬行 0.4 m/s 挨看门狗（m3g80 muchen s4243 细帧实测 trim 1.5 s 内 1.00→.22）。
      // 2/s：冰坡持续滑转 2–3 s 收敛（爬坡段长，不在乎），湿地爆发 Δtrim −.2 秒级恢复
      const wsTarget=PLAN_WS0*1.6,trim=ai.wsTrim??1;
      // 两支方向由锁存状态天然分流：锁存中 ws>目标 → 降；未锁存时平率恢复。恢复不能钳正数也不能按误差
      // 缩放——未锁存时 ws<目标一半，误差被 wsTarget（.096）钳顶，恢复率只剩 .096/s：trim 每次出血后要
      // 静止 6 s 才回满，看门狗 8 s 必死（muchen seg483 湿坡 trim 0.34 熄火实测）。平率 0.7/s ≈ 0.94 s
      // 复原；再滑转锁存会立刻重新压回来（P 环主导平衡，I 只补 droop），快恢复不破坏收敛
      // I 目标随工况对齐 P 带：直线爬坡时 P 带在 κ 峰值（≈ws 1.0+，指标饱和），I 目标也提到 1——否则 I 钉
      // 在 .096 目标上持续压踏板，与 κ 带的 P 调节打架；弯中维持 .096（旧口径）。
      // 只在拉力面族启用（!track.loop 点对点 && μ<PLAN_BAND_MU，κ 带与 I 抬升同批引入、同批门控）：
      // 环线蹭草瞬间（grass μ.5<1.0）曾照常开带——二值转向的 κ 抖动+490 real κ vs fallback 的读数差让
      // 轨迹分叉（f458s@manfeild bang 88.3/88.0 r0 → 117 invalid r1 A/B 实测，490 新旧两版两样病）；
      // 环线全表面恢复旧口径，与 κ 带前逐位一致
      ai.wsTrim=ai.wsLatch?clamp(trim-(carX.wheelspin-((aLatRaw<.3*GM&&!context.track.loop&&SURFACE_PARAMS[sfNow].mu<PLAN_BAND_MU)?1:wsTarget))*PLAN_WS_TRIM*dt,0,1)
        :clamp(trim+PLAN_WS_TRIM*.35*dt,0,1);
      // 车体滑移锁存（与 wsLatch 同族，物理状态触发不碰输入）：滑移角超门槛且还在发展 → 锁存，
      // 滑移回落到门槛一半解除。滑移中灌油=从饱和轴抽载荷、越推越滑——摩擦圆钳制读的是实测 aLat，
      // 车走宽时实测 ay 自己掉下来，钳制看不到饱和（muchen 碎石发卡 slip 13° 时还推 +9 m/s²、
      // 一路滑到 e −4 m 实测）。ESC 开着时物理层自会管；辅助全关的口径下计划必须自己守住车身
      const prevSl=ai.prevSl??0;ai.prevSl=slip;
      if(Math.abs(slip)>PLAN_SLIP0&&Math.abs(slip)>Math.abs(prevSl)+.004)ai.slLatch=true;
      else if(Math.abs(slip)<PLAN_SLIP0*.5)ai.slLatch=false;
    }
    if(cmd>=.2){
      // 轮端空转实测回环（迟滞锁存式）：ws>PLAN_WS0 且（贴极限 ay>PLAN_WS_AY×GM，或 ws 还在涨）时触发，
      // 触发后锁存到 ws 回落到 PLAN_WS0 一半才解除——没有锁存时门随 ws 涨落来回开关，油门在 0.2↔1.0 脉冲，
      // 平均给油还是太多、偏差照样发散（实测 offroad 拉古纳出弯 e −1.3 不回）。锁存期间按当前 ws 比例收油，
      // ws 衰减到门限以下油门自然线性恢复——真车 TC 就是这个闭环。
      // 门不看油门大小：起步瞬间（thr=1、ay≈0、ws 冲高）是正常 launch；"ws 还在涨"是病理信号，冲到饱和
      // 稳定住（起步/蠕行）门自动失效。纯电掐完不能低于 thrFloor：松油门 = 只在后轴的回收制动，弯中会抱死后轴
      // 工况自适应牵引 P 带：轮胎模型纵向力峰值在 1.4κ/k0=TIRE_PEAK → κ*=k0×TIRE_PEAK/1.4（k0=road.slide×
      // .5+.02，wet .61 / gravel .76 / snow .69）——旧带钉在 ws .06-.3（κ .14-.21）永远在峰值下方斩切，湿坡
      // 泵振平均力只有峰值的 ~45%（e90 muchen 湿坡 v 8.9→4.8 全油意图下衰减实测）。直线（aLatRaw<.3GM，与
      // holdFloor 同门）用驱动轴 κ（490 kappaDrive）直接 regulate 到 ~80% 峰值（带 [.3,.1.3]×κ*）；弯中维持
      // 旧 ws 保护带——弯中出弯大滑转会按摩擦圆抽掉侧向份额，κ 峰值带只该在近直线工况用
      const kStar=((SURFACE_PARAMS[sfNow]||SURFACE_PARAMS.wet).slide*.5+.02)*1.6583;
      const straightLat=aLatRaw<.3*GM&&!context.track.loop&&SURFACE_PARAMS[sfNow].mu<PLAN_BAND_MU; // κ 峰值带只在拉力面族（点对点 && 低附）启用：干柏油 κ 峰值 1.21 远在 ws 指标量程外带切不到，环线蹭草瞬间（grass μ.5）开带则让二值转向的 κ 抖动干预正常行驶（f458s@manfeild 88.3→117 invalid A/B）——环线用旧 ws 带，拉力低附用 κ 峰值带
      const kDr=carX.kappaDrive||carX.wheelspin*.3+.12;
      const spinCut=ai.wsLatch?(straightLat?clamp(1-(kDr-kStar*.8)/(kStar*.5),0,1):Math.max(0,1-(carX.wheelspin-PLAN_WS0)/PLAN_WS1)):1;
      const slCut=ai.slLatch?Math.max(0,1-(Math.abs(slip)-PLAN_SLIP0)/PLAN_SLIP1):1;
      // 切油地板=坡上保持踏板（与电动车 thrFloor 同式）：低档小油门下发动机倒拖（.22·T 权重）会盖过驱动
      //——pedal 交叉点 ≈.18，切油切过它=不自觉刹车。低附爬坡上正是这样刹死的：f458speciale 竹林 thr .06
      // 时驱动 .31 vs 倒拖 1.10，车 3→1.3 m/s 减速到卡死复位。
      // 地板自身乘 spinCut×trim（同一套 P+I，与驱动项同口径）：地板是活跃踏板时（蠕行/半坡/冰坡饱和）
      // 峰值滑移修正在 max() 里永远够不到它——ws 钉死 1.0 时锁存在、地板却原样灌 .61，车 16 s 零进度
      // 烧胎，出弯一给油 ±1 rad 甩尾上草地复位（m3g80 竹林 wet 坡 240 s 超时 8 复位实测）。
      // 只乘 spinCut 不够：max(base×cuts×trim, floor×spinCut) 是混合踏板，两种饱和态方向相反——
      // 冰坡 accMax 小→地板钳到 1.0，trim 低时 max 取地板（平衡稳），trim≈1 时取 base（1.0×spinCut
      // 泵幅深、平衡点落坍塌区，gr86 长白山 I 增益 2 时 33 复位 vs 12 时 3 复位实测）。地板也乘 trim
      // 之后无论谁在 max() 里胜出，P×I 都在找同一个峰值滑移平衡；健康爬坡 trim≈1 地板全额
      // （f458speciale 竹林 0f70c58 的救场口径不变）。
      // 地板只在接近直线、未滑移时生效（侧向门与 EV 同款）：滑移中切油=卸后轴载荷把车拉回来，
      // 垫住它就是把 8 秒滑移拖成冲出（实测 m3g80 竹林贴极限 83 s）
      const holdFloor=aLatRaw<.3*GM&&Math.abs(slip)<PLAN_SLIP0*.5?clamp((gradeF+drag+PLAN_COAST)/accMax,0,1)*spinCut*(ai.wsTrim??1):0;
      state.throttle=Math.max(thrFloor,holdFloor,clamp(Math.min(cmd+drag+gradeF,driveCap+drag)/accMax,0,1)*spinCut*slCut*(ai.wsTrim??1));
      state.brake=0;
    }
    else if(wantBrake>=.3)brake=wantBrake;
    if(brake>=.3)state.brake=clamp(brake/(brMax*.95),0,1),state.throttle=0;
    else if(cmd<.2)state.throttle=thrFloor,state.brake=0; // 滑行 / 电动车弯中：油门保持最小正值
    // AI 输出本身就是连续的踏板意图（无键盘斜坡），音频负荷直接跟随
    state.throttleTarget=state.throttle;
    if(dbg){
      dbg.dbgE=e;dbg.dbgPsi=psi;dbg.dbgVt=vt;
      if(dbg.dbgOn)dbg.dbg={ci:ci,seg:seg,e:e,psi:psi,psiSs:psiSs,slip:slip,kff:kff,v:v,vt:vt,yr:carX.yawRate,delta:delta,dSs:dSs,dHead:dSs-psi,dTrack:-slide*clamp(Math.atan(PLAN_KE*e/(v+1)),-PLAN_ETCL,PLAN_ETCL),dSlip:smooth(v/6)*PLAN_KSLIP*wrapA(slip+psiSs),dYaw:-smooth(v/6)*PLAN_KYAW*(carX.yawRate-v*kff),uFf:uFf,cmd:cmd,areq:aReq,sc:sc,bAvail:brakeCap,dCap:driveCap,accMax:accMax,thr:state.throttle,brk:state.brake,aLat:aLatRaw*PLAN_LATINFL};
    }
  }

  return { planLapState, planDriveCtx };
}
