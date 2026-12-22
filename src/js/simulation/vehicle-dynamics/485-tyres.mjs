import { clamp, lerp } from '../math.mjs';

export function createTyres(context, { TYRE_COMPOUNDS, CAR_SPECS, upgradeOf, SUSP_TIERS, REF_MASS }){
  const { settings, SURFACE_PARAMS } = context;
  // ===== 轮胎纵深：温度 / 胎压工作窗口 / 磨耗 / 配方与胎宽 =====
  // 基线抓地（SURFACE_PARAMS 与 tireGrip）的口径是"最优温度、干燥、全新"——能力标定（planAssist.optimalTyres）恒取因子 1，
  // 与 LibreCorsa 的"曲线在最优温度下评估、实时状态连续缩放"同架构。温度 ODE 由 stepVehicleMotion 的子步轮循环
  // 逐轮调用 tyreStep()，抓地因子在轮循环里乘上（tyreFac）。磨耗仅在 settings.wear 开启时积分（默认关）。
  const TYRE_AMBIENT=18,TYRE_HEAT=.28,TYRE_WEAR=5.2e-5;
  // 散热率（1/s）分为自然对流、相对来流和轮胎自转三项。无风自由滚动时，
  // 120 km/h 下的基础冷却时间常数约 67 s，静止时约 250 s（游戏标定值）。
  const TYRE_COOL0=.004,TYRE_COOL_AIR=.00025,TYRE_COOL_SPIN=.00008;
  // —— 车库的轮胎调校（setup.tire 配方序号 / setup.wF·wR 相对原型宽度的 ±10 mm 步数；缺省=标准配方、原型宽度）——
  // 宽度效应 [推导·标定]：抓地 ∝ (宽/参考)^.2——接触面积增益次线性，每 +10 mm ≈ +0.6–0.7%；宽胎热质量大、接地压强低
  // → 生热 ∝ ^−.35、磨耗 ∝ ^−.8。参考宽度 = 310 的 tyreW（原型件宽）；步数 0 时因子恰好 1，与旧行为逐位一致。
  // 配方/宽度的抓地经由 tireGrip（400，计划与轮端同口径）与 vehicleWheels 的逐轴因子注入；热/磨耗在 tyreStep 里生效
  function tyreComp(id){
    // setup.tire=-1（或缺省）= 原厂装车配方（按车型 310 的 tire 序号）；≥0 = 车库替换配方
    const t=settings.setup[id]?.tire;
    const c=TYRE_COMPOUNDS[t!=null&&t>=0?t:(CAR_SPECS[id]?.tire??1)];
    return c||TYRE_COMPOUNDS[1];
  }
  // —— 拉力赛段（SS01–05）的松散面强制特殊胎 ——
  // 碎石/雪/泥/冰/草上，街道配方（柏油族：半热熔雪地 ×0.70、夏季性能 ×0.60）一律换成拉力胎——
  // 街道车也要能在恶劣条件开（RWD 街车不至于在雪地基底上原地打转复位风暴）。已装松散面专用配方
  // （砂石 4/全地形 10/冬季性能 11/拉力 12）的车保留自己的选择；赛段的柏油/湿柏油带仍按玩家配方
  // （只在恶劣面强制）。环线 RT 与 SS06 赛车场零改动——基线逐位不变。车库显示仍走 tyreComp（玩家看到的
  // 是自己选的胎，物理在拉力段恶劣面按拉力胎算——与 TC/ESC 同类的工况性辅助，不是车辆改装）。
  const TYRE_LOOSE={gravel:1,snow:1,mud:1,ice:1,grass:1};
  function tyreCompEff(id,surface){
    if(surface&&TYRE_LOOSE[surface]&&typeof context.stageDef!=='undefined'&&context.stageDef.rally){
      const t=settings.setup[id]?.tire,c0=t!=null&&t>=0?t:(CAR_SPECS[id]?.tire??1);
      if(!(c0===4||c0===10||c0===11||c0===12))return TYRE_COMPOUNDS[12];
    }
    return tyreComp(id);
  }

  // 玩家可选配方（左下角快捷菜单与车库调校同一份）：真实品类命名，7 选——
  // 替代配方（硬质/标准/软质）与经济街胎/旧运动胎/全地形/拉力不再出现在 UI，
  // 物理表保留全部品类供车型原厂映射（na8=8、s2000=9、broncoraptor=10、a3rally=12）。干地梯度：全天候 < 夏季性能 < 半热熔
  const TIRE_PICKS=[-1,5,7,6,11,3,4];
  const TIRE_PICK_HINT={'-1':'按车型的原厂装车配方（真实品类，各车不同）',5:'干地抓地好 · 湿地尚可 · 怕雪泥',7:'干地最强 · 窗口窄 · 磨耗快',6:'干湿地均衡 · 四季通用',11:'雪地/冰面保持抓地',3:'湿地最强 · 干地稍亏',4:'松散面咬合 · 柏油吃亏'};
  function tyreGripFac(spec,surface){
    const c=tyreCompEff(spec.id,surface);
    return surface!=null?(c.grip[surface]??c.mul):c.mul;
  }
  function tyreWidthMm(id,axle){
    const w=CAR_SPECS[id]?.tyreW;
    if(!w)return null;
    // 已装轮组的胎面宽（installWheels 按 setIdx 落的目录套件）+ 自由步数 ±10mm；wheelFit 缺失回退出厂宽
    const installed=CAR_SPECS[id]?.wheelFit?.axles?.[axle==='F'?0:1]?.mm;
    return (installed??w[axle==='F'?0:1])+(settings.setup[id]?.[axle==='F'?'wF':'wR']??0)*10;
  }
  function tyreWidthFac(id,axle){
    const now=tyreWidthMm(id,axle),ref=CAR_SPECS[id]?.tyreW?.[axle==='F'?0:1];
    if(now==null||ref==null||now===ref)return{grip:1,heat:1,wear:1};
    const r=now/ref;
    return{grip:Math.pow(r,.2),heat:Math.pow(1/r,.35),wear:Math.pow(1/r,.8)};
  }
  // 纵向附着（起步/驱动）的胎宽收益 ^0.8：纵向抓地接近接触面积比例（横向 ^0.2 是侧偏刚度口径——
  // 宽胎的横向收益主要来自接地形状与温度分布，纵向牵引更接近面积本身）。
  // 后轮比前轮宽的后驱车（如 275/325）起步牵引按真实胎宽差得收益——通用公式，从 310 的 tyreW 推导，
  // 不设每车常数（旧 rearGrip 每车手填 1.04–1.22 已删）
  function tyreDriveFac(id){
    if(CAR_SPECS[id]?.bike)return 1;
    const w=CAR_SPECS[id]?.tyreW;
    if(!w||!(w[0]>0)||w[1]===w[0])return 1;
    return Math.pow(w[1]/w[0],.8);
  }
  // 悬挂×路面颠簸的接地因子 [估计·标定]：碎石/雪/泥/草这类颠簸路面上，硬悬挂的接地载荷波动大，
  // 有效抓地低于平地标定；软悬挂吸收颠簸、更接近标定值；平整路面（柏油/湿柏油/环线/冰）为零——
  // 悬挂不影响那里的稳态附着。**只进能力标定（440）与计划/面板的"名义抓地"侧，不进物理执行侧**：
  // 颠簸中的真实接地波动由悬挂模拟（suspK/suspD/travel）自己涌现，这里再乘就重复计入。
  // susp 为车库刚度倍率（1=出厂），TYRE_ROUGH 把 ±30% 刚度折成碎石 ±10% 上下的有效抓地。
  // 有效刚度 = 调校粗调 × 避震硬件档（315 SUSP_TIERS）：换了硬避震，颠簸面接地同样变差——与整车
  // suspK 的硬件口径一致。默认档（setup 1 × s0）恰为 1，基线零漂移；upgradeOf/SUSP_TIERS 用 typeof
  // 守卫（台架可能只装 485 不装 315）
  const TYRE_ROUGH={tarmac:0,circuit:0,wet:0,ice:0,gravel:.35,snow:.3,mud:.4,grass:.3};
  function tyreSuspFac(spec,surface){
    const rough=TYRE_ROUGH[surface];
    if(!rough)return 1;
    const sUp=(typeof upgradeOf==='function'?upgradeOf(spec.id).s:0);
    const eff=(settings.setup[spec.id]?.susp??1)*(typeof SUSP_TIERS!=='undefined'?SUSP_TIERS.K[sUp]:1);
    return clamp(1-rough*(eff-1),.88,1.1);
  }
  // 胎压 → 工作窗口：低胎压=屈挠变形大→峰值温度更高、窗口更宽；高胎压=窗口窄且偏冷（标定在 25.5 psi）。
  // 配方给窗口中心/宽度（硬质更烫、软质窄而略凉、雨胎/砂石胎明显更凉），路面再按热机工况修正：
  // 松散面没有沥青直接传热、胎面一直在滑移刮擦，工作温度比场地低 10–35°C，窗口也更宽。
  // 旧实现所有配方共用 85±13°C：街胎/雨胎/砂石胎全被当成场地热熔胎，筑波两圈后左后胎只有 37°C、
  // 抓地因子钉死在冷胎下限 .85，"无法抓地"的体感有一半来自这里
  const TYRE_SURF_WIN={circuit:{dC:0,dW:1},tarmac:{dC:-2,dW:1.05},wet:{dC:-4,dW:1.1},gravel:{dC:-10,dW:1.2},snow:{dC:-28,dW:1.3},mud:{dC:-18,dW:1.25},ice:{dC:-35,dW:1.35},grass:{dC:-14,dW:1.2}};
  function tyreWindow(psi,id,surface){
    const c=id?tyreCompEff(id,surface):TYRE_COMPOUNDS[1],sw=TYRE_SURF_WIN[surface]||TYRE_SURF_WIN.circuit;
    // 窗口宽度不随胎压收窄（宽窄是配方/路面的属性）。C 项 −1.2°C/psi：胎压升→屈挠变形小→峰值抓地温度略降，
    // 但斜率按“常用热平衡恰好落在窗口上”标定——25.5 psi 冷充气热膨胀到 ~31 psi 时 C 只下移 ~6.6°C，
    // 热平衡胎温 ~78°C 仍在窗口边缘内（旧 3°C/psi 会把窗口拉到 62°C，热平衡 78°C 反过来吃热侧折减）
    return{C:c.C+(25.5-psi)*1.2+sw.dC,W:c.W*sw.dW};
  }
  // 抓地因子：窗口内 1.0；冷侧按配方的 cold 下限、过热侧按 hot 下限（过热掉得比冷胎少——真车同理）。
  // 街胎冷态不是"没抓地"：标准配方冷侧 .92（旧 .85），只有场地热熔胎才需要认真暖胎
  function tyreTempFactor(T,psi,id,surface){
    const c=id?tyreCompEff(id,surface):TYRE_COMPOUNDS[1],w=tyreWindow(psi,id,surface),d=T-w.C;
    if(Math.abs(d)<=w.W*.5)return 1;
    const t=Math.min(1,(Math.abs(d)-w.W*.5)/w.W);
    return d>0?lerp(1,c.hot,t):lerp(1,c.cold,t);
  }
  // 胎压随胎温的膨胀（理想气体，胎内空气定容）：P = P冷·(T+273)/(T充气+273)。
  // setup.psi 是冷胎设定值（tyreInit 时的充气口径）：胎温 20→80°C 时 25.5 psi 涨到 ~30.7 psi——
  // 真车队就是靠冷胎压把热胎压送进目标窗口。热胎压升高 → 窗口中心随 tyreWindow 下移且变窄（气室压大、
  // 屈挠变形小、峰值温度需求低），与胎温上升方向相互逼近 = 轮胎自己稳进工作窗口，长赛段后段不再一边倒地过热
  function tyreHotPsi(psi,T,Tfill){
    return psi*(T+273)/(Tfill+273);
  }
  // —— 胎压→抓地通道（接触面效应）：偏离目标热胎压按抛物线掉抓地 ——
  // 形式沿用 Speed Dreams simuv4 的温度抛物线因子（mu ∝ 1−k·(Δ)²，开源界目前只有温度侧有实现，
  // 胎压侧连 SD 都只把接触面长度算了不用——这里把同一形状用在压力维度，物理口径取公开的调校方法论：
  // 低胎压屈挠大、接地宽但迟钝，高胎压接触面小、抓地先升后降，峰值就是"目标热胎压"。
  // 目标值不用另标表：参考冷充 25.5 psi 在该配方×路面的窗口中心温度下恰好膨胀到的压力——
  // 场地标准配方 = 25.5×(76+273)/(18+273) ≈ 30.6 psi。这样默认调校在热平衡点两条因子同时归一（零损失），
  // 而滑条（21–30 冷充，热后 25.2–36.0）两端偏离目标 ~5.4 psi，−10% 触底，调胎压从此是一根真实的物理杠杆
  const TYRE_PGRIP=.0035; // 每 1 psi 偏离目标 ≈ −0.35% 抓地（±1.5 psi ≈ −1%，进入调校平台区）
  function tyreTargetPsi(id,surface,ta){
    return tyreHotPsi(25.5,tyreWindow(25.5,id,surface).C,ta??TYRE_AMBIENT);
  }
  function tyrePressureFac(P,id,surface,ta){
    return clamp(1-TYRE_PGRIP*(P-tyreTargetPsi(id,surface,ta))**2,.9,1);
  }
  // 返回本轮抓地乘子；无状态（外部 headless 车）返回 1。
  // 宽度抓地不在这里（已在 wheel.grip / tireGrip 里，避免重复计入）。
  // 温度因子与压力因子共用同一个 psiHot：胎温↑→热压↑→窗口迎上来（温度通道）且接触面效应按目标
  // 热胎压计价（压力通道）——胎温↔胎压在这里闭环，冷充调校经由这条链落到真实抓地上
  function tyreFac(car,wi){
    const st=car.tyreState;
    if(!st)return 1;
    const ta=st.ta??TYRE_AMBIENT,psiHot=tyreHotPsi(settings.setup[car.spec.id]?.psi??25.5,st.t[wi],ta);
    const f=tyreTempFactor(st.t[wi],psiHot,car.spec.id,car.surface)*tyrePressureFac(psiHot,car.spec.id,car.surface,ta);
    return f*(1-.18*(settings.wear?st.wear[wi]:0));
  }
  // Steering and braking depend on grip at the weaker axle. Also retain
  // sensitivity to a single overheated tyre on the loaded side of a bend.
  function tyreReserve(car){
    const fl=tyreFac(car,0),fr=tyreFac(car,1),rl=tyreFac(car,2),rr=tyreFac(car,3);
    return .35*Math.min(fl+fr,rl+rr)+.30*Math.min(fl,fr,rl,rr);
  }
  // 四轮平均因子：ESC 目标横摆 / 坡道静摩擦保持这类车身级抓地用量
  function tyreAvgFac(car){
    const st=car.tyreState;
    if(!st)return 1;
    return (tyreFac(car,0)+tyreFac(car,1)+tyreFac(car,2)+tyreFac(car,3))/4;
  }
  // 每轮滑移、屈挠功率均以整车质量归一（W/kg）。来流与胎面线速度（m/s）在顺风、
  // 空转和抱死时不同。只传一个速度的台架按静风自由滚动处理。
  function tyreStep(car,wi,slipP,rollP,airSpeed,dt,treadSpeed=airSpeed){
    const st=car.tyreState;
    if(!st)return;
    // 自动驾驶与玩家同一套胎温：没有 AI 专属抓地预算，生热也不再按倍率归一
    const c=tyreCompEff(car.spec.id,car.surface),wf=tyreWidthFac(car.spec.id,wi<2?'F':'R');
    const weather=context.weather,amb=weather?.temp??TYRE_AMBIENT,wet=weather?.wet??0;
    // 胎压↑（热膨胀）→ 胎侧屈挠变形小 → 屈挠生热按比例下降：这是胎温自稳的另一半——温度升→压力升→生热降，
    // 与窗口随热胎压下移一起把工作点收进窗口（不然热侧因子衰减→更滑→更热，发散）
    const psi=settings.setup[car.spec.id]?.psi??25.5,psiHot=tyreHotPsi(psi,st.t[wi],st.ta??amb),flex=clamp(1-(psiHot-psi)*.032,.78,1.1);
    const delta=st.t[wi]-amb;
    const cool=TYRE_COOL0+airSpeed*TYRE_COOL_AIR+treadSpeed*TYRE_COOL_SPIN;
    const loss=delta*cool*(1+wet*.5)*(1+Math.max(0,delta-40)*.006);
    const heat=(slipP+rollP*flex)*TYRE_HEAT*c.heat*wf.heat;
    st.t[wi]+=(heat-loss)*dt;
    if(settings.wear)st.wear[wi]=Math.min(1,st.wear[wi]+slipP*TYRE_WEAR*dt*c.wear*wf.wear);
  }
  // 初始化慢状态：resetPowertrain 调用（发车/复位=新的一套胎，磨耗随之清零）。ta=充气时的环境温度，
  // 是 tyreHotPsi 理想气体膨胀的基准（车库里调的 psi 是这个口径的冷胎压）
  function tyreInit(car){
    const amb=context.weather?.temp??TYRE_AMBIENT;
    car.tyreState={t:[amb,amb,amb,amb],wear:[0,0,0,0],ta:amb};
    car.brakeT=[amb,amb]; // 制动盘温（°C）[前轴,后轴]：发车/复位=冷盘，与「新的一套胎」同一口径；热积分在 490（60/40 分轴热容 + 对流/辐射冷却）
  }

  function tireGripBase(spec,surface){
    return SURFACE_PARAMS[surface].mu*tyreGripFac(spec,surface)*(spec.bike?1:Math.pow(REF_MASS/spec.mass,.14));
  }
  function tireGrip(spec,surface){
    return tireGripBase(spec,surface)*Math.sqrt(tyreWidthFac(spec.id,'F').grip*tyreWidthFac(spec.id,'R').grip);
  }
  function steeringRange(spec,speed,surface){
    // 满舵任何速度都打得出（拟真向口径：轮胎模型是角度的唯一上限——超过峰值侧偏自然推头，物理自己教学）。
    // 速度相关的手感在输入作动器的速率里（490 转向机），不再钳角度；speed/surface 参数保留兼容调用方。
    // 键盘/触屏的满键防搓磨由 490 的 kbSteerCommand（LibreCorsa 式闭环转向助理）负责，不经此处。
    return spec.maxSteer;
  }
  // 归一化轮胎力曲线（±1 为峰值）：峰值位于 x=2.32（1.35·atan 的余弦过零点），
  // 过峰后平滑降到滑动摩擦比 slideGrip（完全抱死 / 大侧偏角滑移时的附着）。
  const TIRE_PEAK=2.3215;
  // 组合滑移的滑动段：归一化合成滑移 ρ=hypot(纵滑,侧偏)/TIRE_PEAK 越过 1（峰值椭圆）后，合力从"摩擦圆按需分配"过渡到
  // 沿接触点滑移速度方向的全滑动摩擦；过渡宽度 TYRE_SLIDE_W（ρ=1+TYRE_SLIDE_W 视为全滑动）
  const TYRE_SLIDE_W=2;
  function tireShape(x,slideGrip){
    const a=Math.abs(x);
    if(a<=TIRE_PEAK)return Math.sin(1.35*Math.atan(x));
    const t=(a-TIRE_PEAK)/TIRE_PEAK;
    return Math.sign(x)*(slideGrip+(1-slideGrip)/(1+1.5*t*t));
  }
  // 曲线斜率 d(shape)/dx：峰值之前为正（小滑移区的纵滑刚度），之后为负
  function tireStiffness(x,slideGrip){
    const a=Math.abs(x);
    if(a<=TIRE_PEAK)return 1.35*Math.cos(1.35*Math.atan(a))/(1+a*a);
    const t=(a-TIRE_PEAK)/TIRE_PEAK;
    return -(1-slideGrip)*3*t/((1+1.5*t*t)*(1+1.5*t*t))/TIRE_PEAK;
  }

  function resetPowertrain(vehicle){
    vehicle.gear=1;
    if(vehicle.spec.bicycle){
      vehicle.cadence=vehicle.watts=vehicle.crank=vehicle.hopTime=0;
      vehicle.hopHeld=false;
    }
    vehicle.rpmVal=vehicle.spec.idleRpm;
    vehicle.rpm=vehicle.rpmVal/vehicle.spec.maxRpm;
    vehicle.shiftT=vehicle.shiftDir=vehicle.pedal=vehicle.boost=0;
    vehicle.burstEnergy=vehicle.spec.burstCapacity??0;
    // 四轮角速度（rad/s），滑移率轮胎模型的持久状态
    vehicle.wheelOmega=[0,0,0,0];
    // 6-DOF 刚体状态清掉（490 的 ensureRb 按复位后的位置/航向/静态沉陷量重建，出生即在静平衡）
    vehicle.rb=null;
    vehicle.trailer=null;
    vehicle.motionAcc=0;
    vehicle.escAct=vehicle.escCut=vehicle.tcCut=vehicle.absAct=0;
    // 轮胎慢状态（温度/磨耗）：发车与复位=新的一套胎（磨耗清零、温度回到环境温度）
    tyreInit(vehicle);
  }

  return { TYRE_AMBIENT, tyreComp, tyreCompEff, TIRE_PICKS, TIRE_PICK_HINT, tyreGripFac, tyreWidthMm, tyreWidthFac, tyreDriveFac, tyreSuspFac, tyreWindow, tyreTempFactor, tyreHotPsi, tyreTargetPsi, tyrePressureFac, tyreFac, tyreReserve, tyreAvgFac, tyreStep, tyreInit, tireGripBase, tireGrip, steeringRange, TIRE_PEAK, TYRE_SLIDE_W, tireShape, tireStiffness, resetPowertrain };
}
