import {rackTravel,rackSlip,aligningMoment,freeRack,currentSteering} from './car-steering.mjs';
import {alignmentSlip,bushPreload,camberSlip,wheelLean} from './suspension-assembly.mjs';
import { clamp, damp, lerp, smooth, wrapA } from '../math.mjs';
import {stepMountainBike} from './mountain-bike-motion.mjs';
import {bikeCommand,riderSteer,balanceRider,brakeSteer,riderPosture,camberThrust} from './motorcycles.mjs';
import {trackTrailer} from './articulation.mjs';
import { CAR_SHAPES } from './body-shapes.mjs';
import { qMul, qYawA, qRot, v3Dot, v3Norm, v3Cross, v3Add, qRotInv, qInteg, v3Len, v3Scale, rbAttitude } from '../physics-world/rigid-body.mjs';

export function createDynamics(context, { tireGripBase, tyreDriveFac, tyreWidthFac, tyreWidthMm, TIRE_PEAK, tireGrip, REF_MASS, stepPowertrain, tyreAvgFac, tyreGripFac, TYRE_AMBIENT, tyreFac, tireShape, TYRE_SLIDE_W, tireStiffness, tyreStep }){
  const { SURFACE_PARAMS, settings } = context;
  function vehicleWheels(sp,surfaceAt){
    const front=sp.wheelbase*(1-sp.wdF),rear=-sp.wheelbase*sp.wdF;
    const [trackF,trackR]=sp.axleTracks??[sp.tw,sp.tw],halfF=trackF*.5,halfR=trackR*.5;
      // 后轴驱动抓地按胎宽比 ^0.8（tyreDriveFac，纵向附着≈接触面积口径）：后轮更宽的性能后驱起步牵引更强
    const sites=sp.bike?[[0,front],[0,rear]]:[[-halfF,front],[halfF,front],[-halfR,rear],[halfR,rear]];
    return sites.map(([x,z])=>{
      const surface=surfaceAt(x,z);
      // 逐轴宽度因子（前/后可在车库里各自 ±10 mm 级调整）；tireGrip 里的宽度是前后几何平均，
      // 供计划/车身级用量，轮端必须用 tireGripBase 再乘本轴的实际值——加宽后轮的收益只落在后轴，
      // 也不能让前轴加宽顺带抬高后轮（宽度因子重复计入）
      return {x,z,grip:tireGripBase(sp,surface)*(z>0?1:tyreDriveFac(sp.id))*tyreWidthFac(sp.id,z>0?'F':'R').grip,road:SURFACE_PARAMS[surface],front:z>0};
    });
  }
  // stepVehicleMotion 的逐轮暂存：纵滑刚度 g（N per κ）、折算到轮速的刚度 A、invD=h/(I+A·h)、显式净扭矩、参考速度、
  // 是否被制动按住
  const wheelG=new Float64Array(4),wheelStiff=new Float64Array(4),wheelInvD=new Float64Array(4),wheelTorque=new Float64Array(4),wheelURef=new Float64Array(4),wheelHeld=[false,false,false,false];
  // 差速器求解的逐轮暂存：TC 的原料（滑移率、摩擦圆剩余容量、未削减的驱动扭矩）、送到各轮的驱动扭矩、
  // 不含制动与差速器内部扭矩的净扭矩（循环后判"能否被制动按住"用）
  const wheelKappa=new Float64Array(4),wheelCap=new Float64Array(4),wheelUnit=new Float64Array(4),wheelDrive=new Float64Array(4),wheelBrk=new Float64Array(4),wheelFree=new Float64Array(4);
  // 差速器锁止容量：能从一侧转到另一侧的扭矩上限 = 预紧 + lock（收油侧 coast）·|输入扭矩|；'locked' 咬死（配置见 310 的 diff）
  function diffCapacity(cfg,input){
    return cfg==='locked'?Infinity:cfg.preload+(input<0?(cfg.coast??cfg.lock):cfg.lock)*Math.abs(input);
  }
  // 固定步长：车辆物理一律按 1/240 s 步进（60fps 每帧消化 4 步），帧循环只决定每帧走几步，
  // 不足一步的余量结转到下一帧（car.motionAcc）——不同刷新率的设备跑出同一条轨迹，
  // 帧率无关性由根目录 verify.js 的多帧率静止起步对比把关（LibreCorsa 同款验证思路）。
  // 卡顿帧封顶 12 步（≈50 ms，与主循环 dt 钳制同量级）并丢弃积压余量（时间预算语义）
  const FIXED_DT=1/240,MOTION_MAX_STEPS=12;
  // 以干燥场地的滚阻减速度（m/s²）估计胎体屈挠的份额。排水、推开松土等
  // 额外阻力仍作用于车身，但耗散在路面，不能全算作轮胎发热。
  const TYRE_FLEX_DRAG=.18;
  // 制动热口径（通用物理 · spec 参数 sp.brakeFade={on,floor,capJ}，缺省 = 街道配方兜底 {450°C, .62, 11 J/K·kg}）。
  // 盘热 = 液压摩擦扭矩×轮速（regen 份进电池不进盘），按前/后轴分温：car.brakeT=[前轴,后轴] 两条平均盘温，
  // 热容 60/40 分轴（前盘大，BRK_CAP_F）；冷却 = 强迫对流 ∝(1+0.09·v) + 辐射 εσA(T⁴−Ta⁴)（BRK_RAD）。
  // 盘温爬到 on 起本轴制动力线性沉向 floor（on×1.6 见底）——街配衬片 720°C 时 μ −38%（真街用半金属衬片
  // 在 700°C 已掉四成）、赛用件（b 档/拉力 spec）几乎不衰减。单停冷盘远够不着 on（250-0 前轴 ≈ +190°C，
  // capJ=mass·11 折合铸铁盘量级），出厂口径全部既有回归零漂移；optimalTyres 计划/标定路径不吃（计划永远按
  // 冷态满容量烘焙，热衰减只伤真实轮端——AI 热衰减圈会变慢，这正是 b 档件的圈时收益来源）
  const BRK_COOL=4.5,BRK_COOLV=.09,BRK_RAD=5.4e-9,BRK_CAP_F=.6;
  // BRK_RAD = εσA（W/K⁴）：发射率 .8 × σ 5.67e-8 × 单角有效辐射面积 ≈0.12 m²（盘双面+轮毂罩）——
  // 辐射冷却项 εσA(T⁴−Ta⁴) 在盘温 500°C 时 ≈4 W/K、800°C 时 ≈9 W/K，与自然对流同量级，是热盘驻车
  // 冷却的真实第二通道（只有对流时热盘驻车时间常数比实车长一倍）。BRK_CAP_F = 前轴热容份额：
  // 真车前盘大于后盘（330×28 通风 ≈7.5 kg vs 330×22 ≈5 kg，铸铁比热同），热容 60/40 分轴
  // 当前前轴衰减乘子（计划热感知/445 用，公式与轮端 fadeMul 同口径；冷盘/无状态车 = 1）
  function brakeFadeNow(car){
    if(!car||car.brakeT==null)return 1;
    const bf=car.spec.brakeFade,on=bf?bf.on:450,t=car.brakeT[0];
    return 1-(1-(bf?bf.floor:.62))*clamp((t-on)/(on*.6),0,1);
  }
  const FLAT_GND={h:0,nx:0,ny:1,nz:0};
  // —— 车身接触点（质心系）——底盘四角 + 车顶四角。尺寸直接取 300 的 CAR_SHAPES：接触面与看到的车身是同一副。
  // 网格原点在轴距中点，这里平移到质心。底盘角点取车身包络的半宽 / 前后悬 / 下沿离地（sill），
  // 车顶角点取 cabin 的顶面（最高、最窄的一段）。只有这 8 个点管"车身压在地面上"——轮胎和悬挂照旧
  const BODY_PEN=.1,bodyRs=[null,null,null,null,null,null,null,null],bodyGh=new Float64Array(8),bodyPts=new Map();
  function bodyContactPoints(sp){
    let pts=bodyPts.get(sp.id);
    if(pts)return pts;
    const s=CAR_SHAPES[sp.id],dz=sp.wheelbase*(.5-sp.wdF),top=s.cabin[1];
    // The lowest motorcycle point is the narrow sump, below the pegs.
    const hw=sp.bike?.05:Math.max(...s.body.map(b=>b[1])),zf=Math.max(...s.body.map(b=>b[0]))+dz,zr=Math.min(...s.body.map(b=>b[0]))+dz-(s.spareDepth||0);
    const rw=Math.min(top[1],top[4]),yt=Math.max(top[0],top[5])-sp.cgHeight,yb=s.sill-sp.cgHeight,yf=(s.frontSill??s.sill)-sp.cgHeight;
    pts=[[hw,yf,zf],[-hw,yf,zf],[hw,yb,zr],[-hw,yb,zr],[rw,yt,top[3]+dz],[-rw,yt,top[3]+dz],[rw,yt,top[2]+dz],[-rw,yt,top[2]+dz]];
    bodyPts.set(sp.id,pts);
    return pts;
  }
  // 惯量张量（本体系对角）[推导] 横摆沿用旧模型 (wb²+tw²)·.15·m（手感连续）；俯仰/侧倾按典型车辆比值估计
  function carInertia(sp){
    const Iy=(sp.wheelbase*sp.wheelbase+sp.tw*sp.tw)*.15*sp.mass;
    if(sp.bike)return [Iy*1.12,Iy,sp.mass*.095];
    return[Iy*.8,Iy,Iy*.35];
  }
  // 6-DOF 状态惰性构造（台架裸车 / 旧代码路径兼容）：从平面字段换算，出生即在静态沉陷的静平衡，
  // 所以 verify 基线的起步场景没有悬挂瞬态。rb.p 是质心（car.position 语义=地面接触点，差 cgHeight）
  function ensureRb(car){
    // NaN 保险：任何分量非有限（极端碰撞/穿地的数值发散）→ 重建刚体状态，配合脱困复位自愈，不需要刷新页面
    if(car.rb){const p=car.rb.p,v=car.rb.v,w=car.rb.w,q=car.rb.q;
      if(!isFinite(p[0]+p[1]+p[2]+v[0]+v[1]+v[2]+w[0]+w[1]+w[2]+q[0]+q[1]+q[2]+q[3]))car.rb=null}
    if(car.rb)return car.rb;
    const sp=car.spec,wdF=sp.wdF;
    // 每轴弹簧刚度（545 细调 suspF/R 写入；未应用路径 ?? 回退到整轴值，与旧口径逐位一致）
    const kA=i=>i<2?sp.suspKF??sp.suspK:sp.suspKR??sp.suspK;
    const sag=i=>i>=2&&sp.bicycle&&sp.rearTravel===0?0:sp.mass*9.81*((i<2?wdF:1-wdF)/2)/kA(i); // 静态沉陷量（每轮弹簧预压缩）
    const yaw=car.yaw||0,s=car.speed||0,l=car.lateral||0;
    // 复位时沿用四轮采样得到的坡面姿态，避免第一步把车身摆平再由弹簧弹回。
    const df=sp.wheelFit?.axles[0].delta??0,dr=sp.wheelFit?.axles[1].delta??0;
    const halfPitch=((car.pitch||0)+Math.atan2(dr-df,sp.wheelbase))*.5,halfRoll=(car.roll||0)*.5;
    const q=qMul(qMul(qYawA(yaw),[Math.sin(halfPitch),0,0,Math.cos(halfPitch)]),
      [0,0,Math.sin(halfRoll),Math.cos(halfRoll)]);
    // 出生高度扣 rideDrop：与 490 的静平衡公式（rb.p[1] = cgHeight − rideDrop）同口径，降低的车出生即在静平衡
    return car.rb={p:[car.position?.x||0,(car.position?.y||0)+sp.cgHeight-(sp.rideDrop||0)+df*wdF+dr*(1-wdF),car.position?.z||0],q,
      v:[Math.sin(yaw)*s+Math.cos(yaw)*l,0,Math.cos(yaw)*s-Math.sin(yaw)*l],w:[0,0,0],I:carInertia(sp),
      travel:[sag(0),sag(1),sag(2),sag(3)],compRate:[0,0,0,0],gap:[sag(0),sag(1),sag(2),sag(3)],
      absRelease:[1,1,1,1],escCorrection:0,escPush:0,tcRelease:[1,1,1,1]};
  }
  // stepVehicleMotion：6-DOF 刚体（四元数姿态 + 世界系速度 + 本体系角速度）+ 逐轮悬挂 + 滑移率轮胎。
  // 轮胎曲线（tireShape 组合滑移/摩擦圆/载荷敏感性）、ABS/TC/ESC/制动迁移、隐式轮动力学全部沿用旧模型，
  // 变化只有两处：载荷不再规定（悬挂弹簧涌现，规定式载荷转移退役）；垂直/俯仰/侧倾成为真自由度。
  // groundAt(x,z)→{h,nx,ny,nz}：逐轮地面查询（台架不传 = 平地）；法线当前用车体级采样（M2 换逐轮三角法线）。
  // 平面契约（speed/lateral/yawRate/yaw/pitch/roll/loadAx/loadAy）在步末投影回填，AI/HUD/粒子/相机零改动。
  // ESC/TC 干预强度分级（030 的 assistLevel：0 关 · 1 低 · 2 标准 · 3 全）。布尔档在函数入口归一。
  // TC 滑移按干柏油的纵滑尺度换算，capM 是摩擦圆余量，recover 为重新给扭矩的速率。
  const TC_REFERENCE_K0=.13*.5+.02;
  // ESC 用后轴侧偏和横摆误差识别甩尾，前轮持续饱和时可轻刹弯内后轮。
  const TC_TUNE=[null,{kOn:.16,kFull:.44,capM:.11,recover:36},{kOn:.1,kFull:.35,capM:.06,recover:25},{kOn:.055,kFull:.23,capM:0,recover:18}];
  const ESC_TUNE=[null,{db:.30,gain:.85,cap:.38,cut:1.45,cutCap:.55,push:.09},{db:.19,gain:1.2,cap:.52,cut:2,cutCap:.9,push:.17},{db:.10,gain:1.6,cap:.65,cut:2.6,cutCap:.95,push:.23}];
  // Focus RS Drift keeps a late spin intervention without braking the inside rear on turn-in.
  const DRIFT_ESC={db:1.03,gain:1,cap:.42,cut:1.55,cutCap:.6,push:0};
  function stabilityControl(rb,tune,steer,yawRate,speed,lateral,sp,maxYaw,peak,step){
    const target=clamp(speed*Math.tan(steer)/sp.wheelbase,-maxYaw,maxYaw);
    const rear=Math.atan2(lateral-yawRate*sp.wheelbase*sp.wdF,speed);
    // 反打时以消除过量横摆为止。不能把驾驶员要求的反向横摆也算进甩尾误差。
    const sign=Math.sign(rear),slip=Math.abs(rear);
    const excess=Math.max(0,-sign*yawRate-Math.max(0,-sign*target));
    // Estimate the rear slip a short hydraulic response time ahead.
    // This catches a developing spin sooner and releases on recovery.
    const growth=rb.prevRear==null?0:clamp((rear-rb.prevRear)/step,-1.5,1.5);
    rb.prevRear=rear;
    rb.slipRate=damp(rb.slipRate||0,growth,22,step);
    const forecast=clamp(sign*rb.slipRate*.075,-slip*.4,.065);
    const error=(excess+(slip+forecast)*2.8)*smooth((slip+.6*forecast-.025)/.065);
    const desired=sign*clamp((error-tune.db)*tune.gain,0,tune.cap);
    const prev=rb.escCorrection*desired<0?0:rb.escCorrection;
    rb.escCorrection=damp(prev,desired,Math.abs(desired)>Math.abs(prev)?65:28,step);
    // 正常入弯也会短暂欠横摆。只响应前轴已接近抓地峰值、后轴稳定的持续推头。
    const front=steer-Math.atan2(lateral+yawRate*sp.wheelbase*(1-sp.wdF),speed);
    const deficit=(Math.abs(target)-Math.abs(yawRate))/Math.max(.1,maxYaw);
    const push=target*yawRate>0&&front*steer>0&&slip<.07&&Math.abs(rb.escCorrection)<.01
      ?Math.sign(steer)*smooth((Math.abs(front)/peak-.62)/.35)*smooth((deficit-.2)/.55):0;
    if(push*rb.escPush<0)rb.escPush=0;
    rb.escPush=damp(rb.escPush,push,push?9:40,step);
    return Math.sign(push)*tune.push*smooth((Math.abs(rb.escPush)-.5)/.5);
  }
  // 转向助理按车速和抓地限定手动输入，按键行程与滑移接管只用于数字转向。
  // 移植 github.com/librecorsa/librecorsa 的 src/lib/sim/steering-assist.ts（源自 AC-Advanced-Gamepad-Assist）。
  // 按键"按住=满锁请求"在高速等于把前轴锚进深滑移（满舵几何 demanded ~9g，轮胎只给得出 ~1g → 推头出去）。
  // 助理把满键重映射到一个动态上限 limit=允许舵角/满锁，锚点闭环取自车况（LibreCorsa 手法全套移植）：
  //   ① 轮胎曲线使用侧向/纵向速度比，先取 atan 换成侧偏角。持续满舵在峰前留出修正余量。
  //   ② frontAway：前轴行进角里"背离转向方向"的部分从目标里扣掉——车越往外滑允许的舵角越小；内侧滑
  //      （甩尾发展中）为负、放开到接近满锁，此时兜底交给 ⑥⑦（LibreCorsa 同构）；
  //   ③ yaw guard：横摆率超过抓地允许（×1.1）时按超出对应的舵角收上限——防钟摆/tank-slapper；
  //   ④ 反打分支：往甩尾方向打舵时上限切到"对齐后轴行进角+小滑移余量"，满反打是修正不是反方向满锁；
  //   ⑤ 车横着走时上限放开（spin/drift 要满锁），低速淡出（泊车/发卡仍满锁）；
  //   ⑥ 自回正 selfSteer：舵角追随"后轴行进方向"+横摆阻尼——松手=顺车尾走向收轮（真实方向盘的
  //      自对中力：出弯自然回正、滑移自己稳住），按住的输入按比例衰减它，滑移接管时衰减解除；
  //   ⑦ 滑移接管 slide catch：键往弯里打而后轴滑出超过峰值滑移（峰值→1.5 峰渐入）时，键盘没法
  //      "松一点"也没法按度数反打，按键舵角移交 ⑥（=自动反打），后轴回 grip 后缓释。只对数字
  //      转向（键盘/触屏）生效——摇杆按度数修，玩家自己接（LibreCorsa 同门槛），>10 m/s 才介入。
  // 上限/反打/接管/自回正都低通，舵角连续收放。符号约定：lateral 左正、yawRate 左正、steerAngle 左正；
  // 后轴行进角与 ESC 的 rearSlip 同式（lateral−yawRate·wb·wdF，wb·wdF=CG→后轴力臂）。
  const KB_STEER_YAW_GUARD=1.1;   // yaw guard：横摆率超过抓地允许的 1.1 倍开始收上限
  const KB_SELF_EXP=1.26;  // 自回正曲线指数（LibreCorsa selfSteerResponse≈0.5 的换算：2−log10(10(.9s+.1))）
  const KB_SELF_DAMP=.6;   // 自回正横摆阻尼强度（LibreCorsa dampingStrength 中档）
  const KB_SELF_CAP=25;    // 自回正最大舵角 deg（LibreCorsa maxSelfSteerAngleDeg 中档）
  const KB_RAD2DEG=57.29578;
  function kbSteerCommand(car,sp,road,surface,speed,lateral,downMul,raw,step,reversing,digital){
    // 倒车直通；淡入按前轴合速度（<2 m/s 直通泊车满锁，6 m/s 全介入）。松手（raw=0）不直通——
    // 自回正力接管出弯收轮与滑移稳车
    raw=rackTravel(sp.steering,raw);
    if(reversing)return raw;
    const spd=Math.abs(speed),frontSpd=Math.hypot(speed,lateral);
    const fadeIn=clamp((frontSpd-2)/4,0,1);
    const wb=sp.wheelbase,lockDeg=sp.steering.lockDeg;
    const inputSign=Math.sign(raw);
    const peakSlip=TIRE_PEAK*road.slide/1.4;
    const peakSlipDeg=Math.atan(peakSlip)*KB_RAD2DEG;
    const workingSlipDeg=Math.atan(peakSlip*sp.steering.peakSlipRatio)*KB_RAD2DEG;
    const maxYawRate=KB_STEER_YAW_GUARD*tireGrip(sp,surface)*9.81*downMul/Math.max(5,spd);
    // 冰雪的轮胎峰值侧偏虽大，可用横摆却小。数字满舵预留约半秒的横摆能力和回正余量。
    const slipLimit=digital?2.5+.5*KB_RAD2DEG*maxYawRate:Infinity;
    const targetSlipDeg=Math.min(workingSlipDeg,slipLimit);
    const denom=Math.max(1,spd);
    // 前轴行进角（体轴系）：弯中行进方向在转向方向外侧 → frontAway>0，从目标滑移里扣掉；
    // 内侧滑（甩尾发展中）为负、放开到接近满锁——深滑移时 ⑦ slide catch 已把按键移交自回正力，
    // 放开的舵角轮不到输出（LibreCorsa 同口径下限 −lock−15）
    const frontAngle=Math.atan2(lateral+car.yawRate*wb*(1-sp.wdF),denom)*KB_RAD2DEG;
    const frontAway=clamp(-inputSign*frontAngle,-lockDeg-15,targetSlipDeg*.6);
    const yawExcessDeg=Math.max(0,inputSign*car.yawRate-maxYawRate)*wb*KB_RAD2DEG/Math.max(5,spd);
    const targetInward=clamp(targetSlipDeg-frontAway-2.5*yawExcessDeg,0,lockDeg);
    // 反打：往甩尾方向打舵（输入与后轴行进同侧）；低速不接管（挪车要舵角）
    const rearAngle=Math.atan2(lateral-car.yawRate*wb*sp.wdF,denom)*KB_RAD2DEG;
    const counterSpd=clamp((spd-8)/8,0,1);
    const rawCounter=inputSign*rearAngle>1?clamp((inputSign*rearAngle-4.5)/5.5,0,1)*counterSpd:0;
    const counter=car.kbCounter=damp(car.kbCounter||0,rawCounter,rawCounter>(car.kbCounter||0)?14:5,step);
    const rearToward=Math.max(0,inputSign*rearAngle);
    const counterMult=lerp(clamp(rearToward/30,0,1)/3+2/3,1,.2);
    const targetCounter=Math.min(workingSlipDeg*(.2*counterMult*.7+.1)+rearToward,digital?lockDeg:targetInward);
    // 横着走放开上限（sin^16：travel ~90° 才明显，正常弯为零）
    const travelDeg=Math.abs(Math.atan2(lateral,denom))*KB_RAD2DEG;
    const notForward=Math.pow(Math.sin(Math.min(Math.PI/2,travelDeg*2/3*Math.PI/180)),16);
    const aim=lerp(targetInward,targetCounter,counter)/lockDeg;
    const limit=car.kbLimit=damp(car.kbLimit??aim,aim,14,step);
    // ⑦ 滑移接管：键往弯里打（与后轴行进反向）、后轴行进角越过峰值滑移 → 接管量渐入；后轴回 grip
    // 后按半速缓释，交接给 ④（玩家反打）或直接回正。midFade：>10 m/s 才介入，泊车/发卡不管
    const slidingOut=inputSign!==0&&inputSign*rearAngle<-1;
    const rawSlide=digital&&slidingOut?clamp((Math.abs(rearAngle)-peakSlipDeg)/(peakSlipDeg*.5),0,1)*clamp((spd-10)/10,0,1):0;
    const slide=car.kbSlide=damp(car.kbSlide||0,rawSlide,rawSlide>(car.kbSlide||0)?12:6,step);
    // ⑥ 自回正：舵角追随"后轴行进方向"（72° 饱和曲线、上限 KB_SELF_CAP）+ 横摆阻尼。合成口径
    // 与 LibreCorsa 同式：raw·limit·(1−slide) + selfSteer·(1−|raw|·(1−slide))——正常按住=衰减为 0，
    // 松手=全量（顺车尾收轮），滑移接管=按键贡献被 (1−slide) 换成自回正（=自动反打）
    const selfDeg=clamp(Math.sign(rearAngle)*Math.pow(Math.min(Math.abs(rearAngle),72)/72,KB_SELF_EXP)*72,-Math.min(lockDeg,KB_SELF_CAP),Math.min(lockDeg,KB_SELF_CAP));
    // Ordinary cornering produces rear slip too. Only steer past centre when
    // the tail is actually escaping, not every time the driver lets go.
    const overYaw=smooth((Math.abs(car.yawRate)/maxYawRate-1)/.35);
    const catchWeight=Math.max(overYaw,smooth((Math.abs(rearAngle)/peakSlipDeg-.8)/.35));
    const align=selfDeg-car.yawRate*KB_SELF_DAMP*.15*30;
    const rawSelf=lerp(clamp(align,-.35,.35),align,catchWeight)/lockDeg;
    const returnRate=digital?lerp(11,7,smooth(Math.abs(rearAngle)/4)):7;
    const selfState=car.kbSelf=damp(car.kbSelf||0,clamp(rawSelf,-2,2),returnRate,step);
    if(digital){
      // 高速小修正多留行程，低速挪车和顺着车尾滑动反打时快速给舵。
      const fast=smooth((spd-8)/26),save=smooth((inputSign*rearAngle-2)/5);
      const gain=lerp(1.45,.6+.4*Math.abs(raw),fast);
      raw=clamp(raw*lerp(gain,1.7,save),-1,1);
    }
    if(fadeIn<=0)return raw;
    return clamp(lerp(raw,raw*lerp(limit,1,notForward)*(1-slide)+selfState*fadeIn*(1-Math.abs(raw)*(1-slide)),fadeIn),-1,1);
  }
  function stepVehicleMotion(car,controls,wheels,surface,dt,opts,powerScale=1,resolveContacts=null,groundAt=null){
    const sp=car.spec,wb=sp.wheelbase,road=SURFACE_PARAMS[surface];
    if(sp.bicycle)return stepMountainBike(car,ensureRb(car),controls,wheels,surface,dt,opts,
      resolveContacts,groundAt,FIXED_DT,MOTION_MAX_STEPS);
    // One front and one rear contact. Split each into equal half loads for
    // the four-channel thermal, ABS and implicit driveline solver. Each pair
    // samples the same ground point and runs with a common angular speed.
    if(sp.bike)wheels=[wheels[0],wheels[0],wheels[1],wheels[1]];
    const drift=sp.id==='focusrs'&&opts.manual&&opts.rsDrift===true;
    const escT=drift?DRIFT_ESC:ESC_TUNE[typeof opts.esc==='number'?clamp(Math.round(opts.esc),0,3):opts.esc?2:0];
    // Preserve low-speed brake-based traction on an unloaded wheel in Drift.
    const riding=!!opts.manual&&!!sp.bike;
    const tcT=(!controls.handbrake||riding)&&(drift?TC_TUNE[1]:TC_TUNE[typeof opts.tc==='number'?clamp(Math.round(opts.tc),0,3):opts.tc?2:0]);
    const setup=settings.setup[sp.id]||{},tyreOpt=!!opts.optimalTyres;
    if(sp.bike){
      car.motoAid=!!opts.manual&&controls.motoAid===true;
      car.riderLean=opts.manual?controls.lean??null:null;
    }
    // 制动迁移强度（Garage 调校）：m=0 弱辅助、1 强辅助，0.5 恢复默认调校 a=.3/b=.9
    const manual=!!opts.manual,migA=manual?lerp(.45,.15,setup.migrate??.5):.3,migB=1.2-migA;
    const rb=ensureRb(car);
    let {speed,lateral}=car;
    const weather=tyreOpt?null:context.weather;
    const windX=weather?.windX||0,windZ=weather?.windZ||0;
    // 路轮角在固定子步内响应。改变路面或车速时，满舵目标可以变，当前轮角仍连续。
    const rack=manual&&!sp.bike?currentSteering(sp,tyreWidthMm(sp.id,'F'),tyreWidthMm(sp.id,'R')):null;
    const referenceYaw=(wb*wb+sp.tw*sp.tw)*.15*sp.mass;
    if(!sp.bike)rb.I[1]=rack?rack.yawKgM2:referenceYaw;
    const yawScale=rack?rack.yawKgM2/referenceYaw:1;
    const tune=manual?setup.steer??1:1;
    const steerBlend=1-Math.exp(-(rack?.turnInRate??sp.steerRate??24)*tune*FIXED_DT);
    const massRatio=sp.mass/REF_MASS,gravity=9.81,m=sp.mass;
    const fit=sp.wheelFit?.axles,RF=fit?.[0].rolling??(sp.bike?sp.bike.front[2]*.0127+sp.bike.front[0]*sp.bike.front[1]/100000:sp.wheelR),RR=fit?.[1].rolling??sp.wheelR;
    // Catch the bike with the brakes when the rider stops paddling.
    const stoppingWalk=sp.bike&&manual&&car.reversePedal>.002&&speed<0&&!controls.throttle&&!controls.reverseRequest;
    const brakeDemand=Math.max(controls.brake*sp.brakeForce/sp.mass,stoppingWalk?3:0),brakeBias=sp.brakeBias||.62;
    const reverseRequest=controls.reverseRequest??(controls.brake>0&&controls.throttle===0);
    const wantsReverse=(manual||car.roamAutoReverse===true)&&speed<.15&&reverseRequest&&!controls.handbrake;
    car.reverseHold=wantsReverse?car.reverseHold+dt:0;
    // Give the rider time to put both boots down before pushing off.
    const reversing=wantsReverse&&(sp.bike?car.reverseHold>=.65:speed<-.05||car.reverseHold>=.30);
    const braking=!reversing&&brakeDemand>0;
    // 倒挡结合有一段短促的渐进（类似液力变矩器充油），不会从静止瞬间以全力矩后窜
    car.reversePedal=damp(car.reversePedal||0,reversing?controls.brake:0,8,dt);
    // 倒挡口令给 stepPowertrain（310）：蠕行带 |speed|<0.4 不再落进空挡判据，挡位/转速都按 R 挡计
    car.reverseGear=!sp.bike&&reversing;
    const acc=(car.motionAcc||0)+dt;
    let steps=Math.floor(acc/FIXED_DT);
    if(steps>MOTION_MAX_STEPS){steps=MOTION_MAX_STEPS;car.motionAcc=0}
    else car.motionAcc=acc-steps*FIXED_DT;
    const step=FIXED_DT;
    // 悬挂安装位（本体系）：轮心静平衡高度 = wheelR − cgHeight（质心为原点，静止地面在 −cgHeight）。
    // rideDrop（545：避震硬件档 + 细调离地）把安装位抬高 → 弹簧平衡把车身压低同样一段 → 质心真实下移
    //（静平衡 rb.p[1] = cgHeight − rideDrop，ensureRb 的出生高度同口径，复位无瞬态）
    const mountRadius=sp.bike?0:sp.wheelFit?.baseRadius??sp.wheelR;
    const mountY=mountRadius-sp.cgHeight+(sp.rideDrop||0),frontTravel=sp.travel||.12,rearTravel=sp.rearTravel??frontTravel;
    // 有独立惯量标定时，先按轮圈与轮胎修正轮端惯量，再逐步加入折算到轮端的发动机惯量。
    // 其余车沿用按整备质量缩放的单轮等效惯量（车轮、制动盘、半轴与传动反射合计）。
    const wheelI=sp.wheelInertia??5*massRatio;
    // The two half contacts on each motorcycle axle share one spinning wheel.
    const baseF=sp.bike?sp.bike.steering.frontSpin/2:wheelI*(fit?.[0].inertia??1);
    const baseR=sp.bike?sp.bike.steering.rearSpin/2:wheelI*(fit?.[1].inertia??1);
    // 键盘不做任何隐藏补偿：弯中满油门是权利，摩擦圆与轮胎峰值自己裁决——滑了就是真滑，ESC/TC 是玩家
    // 在设置里显式打开的选项。输入手感统一在下方转向机一处，AI/键盘/手柄同一条链。
    let wheelspin=0,kDrvSum=0,kDrvN=0;
    // 差速器配置（310 的 diff）：有机械差速器的车轴、有中央耦合的四驱
    const dcfg=sp.bike?{}:sp.diff||{},awd=sp.drive==='awd',motors=awd&&dcfg.centre==='motors';
    const rearDisconnected=sp.handbrakeDecouplesRear&&controls.handbrake;
    const mechF=!!(dcfg.front&&sp.drive!=='rwd'),mechR=!!(dcfg.rear&&sp.drive!=='fwd'),mechC=!!(dcfg.centre&&awd&&!motors&&!rearDisconnected),hasDiff=mechF||mechR||mechC;
    for(let i=0;i<steps;i++){
      // Body position affects both pitch moment and wheel lift limits.
      const shiftZ=riding?riderPosture(rb,car.riderLean,step)*.18*75/m:0;
      const stopLimit=sp.bike?.84*gravity*(wb*(1-sp.wdF)-shiftZ)/(sp.cgHeight-(sp.rideDrop||0)):Infinity;
      const brake=Math.min(stopLimit,brakeDemand);
      if(riding){
        rb.rearPedal=damp(rb.rearPedal||0,controls.handbrake?1:0,controls.handbrake?9:22,step);
        if(rb.rearPedal<.001)rb.rearPedal=0;
      }else if(sp.bike)rb.rearPedal=rb.bodyY=0;
      const drive=stepPowertrain(car,controls,speed,step);
      const reflected=sp.engineInertia?car.reflectedInertia:0;
      const inertiaF=sp.drive==='rwd'?baseF:baseF+reflected;
      const inertiaR=sp.drive==='fwd'?baseR:baseR+reflected;
      const escEnabled=!sp.bike&&escT&&!controls.handbrake&&speed>5;
      // 下压力倍数（ESC/静摩擦口径沿用）：aeroDownforce·REF_MASS·v² 即气动 N（与旧 per-kg 口径逐 N 等价）
      const downMul=1+sp.aeroDownforce/massRatio*speed*speed/gravity;
      let liftRegen=sp.electric&&controls.throttle===0&&!reversing?sp.regenBrake*smooth((speed-1.5)/3):0;
      // Rear-only regeneration must leave the tyres room to corner on lift.
      // Reduce it with lateral demand, keeping straight-line deceleration.
      if(manual&&liftRegen>0&&!braking){
        const lateralUse=Math.abs(car.yawRate*speed)/(gravity*Math.max(.1,tireGrip(sp,surface))*downMul);
        liftRegen*=Math.sqrt(Math.max(0,1-lateralUse*lateralUse));
      }
      const regen=braking?Math.min(liftRegen,brake*.35):liftRegen;
      // 手动汽车先按前轴抓地换算目标，再由各车的转向机响应。AI 保持原有计划参数。
      const steerCommand=manual&&!sp.bike?kbSteerCommand(car,sp,road,surface,speed,lateral,downMul,controls.steer,step,reversing,controls.digitalSteer!==false):controls.steer;
      const reqGap=steerCommand-(car.steerReq||0);
      if(manual&&sp.bike){
        car.steerReq=bikeCommand(car,steerCommand,speed,step,controls.digitalSteer!==false);
      }else if(reqGap){
        const attacking=reqGap*(car.steerReq||0)>=0; // 出中/同向加深=打入；回正/反向走快道
        // 低速 12/s（泊车/起步修正要跟得上横摆发展——分裂附着起步的 PI 修正对迟滞敏感，实测
        // 分裂附着扭矩转移对 follower 迟滞回归敏感）→ 高速 5.8/s（高速本就只需小舵角）。
        let rate=attacking?lerp(9,5.8,smooth(Math.abs(speed)/8)):9;
        // 反打快道（输入打向滑动方向：后轴侧偏 >5° 且同向）：×2 速率，AI/键盘/手柄同权——救车靠
        // 点按（斜坡中途的轮角恰好保住前轴侧偏 authority），不做满锁覆盖：β 大时满舵反打反而把前轴
        // 推进饱和死区（转向彻底失效，实测 β16° 湿面四种输入轨迹逐位相同）
        const slipNow=Math.atan2(lateral-car.yawRate*wb*sp.wdF,speed);
        if(Math.abs(slipNow)>.09&&controls.steer*Math.sign(slipNow)>0)rate*=2;
        if(rack)rate*=2.8/rack.turns;
        if(Math.abs(reqGap)<.3)rate*=.35+.65*Math.abs(reqGap)/.3;
        car.steerReq=(car.steerReq||0)+clamp(reqGap,-rate*step,rate*step);
      }
      if(sp.bike)rb.bank=rbAttitude(rb.q).roll;
      // The rider balances against available tyre force, including cold or worn rubber.
      const previousSteer=car.steerAngle;
      const targetAngle=(car.steerReq||0)*sp.maxSteer;
      // Release hands progressively. Deliberate reversal, tiny motorway
      // corrections and slide recovery prioritise the active steering path.
      let free=0;
      if(rack&&controls.steer*previousSteer>=0&&Math.abs(controls.steer)<1&&
          (controls.steer===0||Math.abs(steerCommand*rack.lockRad)<Math.abs(previousSteer))){
        const travel=smooth((Math.abs(previousSteer)-.032)/.036);
        const catchSlide=smooth((Math.abs(car.kbSelf||0)-.025)/.14);
        free=travel*(1-smooth((Math.abs(controls.steer)-.72)/.28))*(1-catchSlide);
      }
      const steer=sp.bike?riderSteer(car,car.steerReq||0,speed,lateral,
        tireGrip(sp,surface)*(tyreOpt?1:tyreAvgFac(car)),manual,step,braking?brake:0):
        car.steerAngle=lerp(previousSteer,targetAngle,steerBlend*(1-free));
      let push=0;
      if(escEnabled){
        const maxYaw=tireGrip(sp,surface)*gravity*downMul/speed*(tyreOpt?1:tyreAvgFac(car));
        push=stabilityControl(rb,escT,steer,car.yawRate,speed,lateral,sp,maxYaw,TIRE_PEAK*road.slide/1.4,step);
      }else{
        rb.escCorrection=rb.escPush=rb.slipRate=0;
        rb.prevRear=null;
      }
      // Apply the same requested yaw acceleration to the calibrated inertia.
      const correction=clamp(rb.escCorrection*yawScale,-1,1);
      const escCut=escEnabled&&drive>0?Math.min(escT.cutCap,Math.abs(correction)*escT.cut+Math.abs(push)*1.5):0;
      // Walking the bike backwards uses the rider's feet at very low speed.
      const reverseAccel=sp.bike?1.5*smooth((speed+1.4)/.55):7.5;
      let driveRequest=reversing?-reverseAccel*car.reversePedal:drive*(sp.electric?1:powerScale)*(1-escCut);
      if(sp.bike&&!reversing){
        // A rider eases the clutch under braking and rolls off as the front
        // unloads. Leave a small margin for transient pitch and road grade.
        // In a rapid transition the rising CG unloads both wheels. Roll off
        // progressively as front support fades so the bars retain authority.
        const reserve=manual?smooth(Math.abs(rb.w[2])/2)*smooth(1-(rb.frontLoad??m*gravity)/(.24*m*gravity)):0;
        const liftLimit=(.9-.36*reserve)*gravity*(wb*sp.wdF+shiftZ)/(sp.cgHeight-(sp.rideDrop||0));
        driveRequest=clamp(driveRequest,brake-stopLimit,liftLimit);
      }
      // 世界系基与角速度
      const fwd=qRot(rb.q,[0,0,1]),up=qRot(rb.q,[0,1,0]),wW=qRot(rb.q,rb.w);
      // 合力/合矩（世界系）：重力先入
      let F=[0,-m*gravity,0],T=[0,0,0];
      // 气动：下压力沿车体 −up 作用于重心（俯仰变化会前后分配气动载荷），阻力反水平速度。
      // 系数换算与旧口径逐 N 等价：旧 load 倍数 1+ad/mr·v²/g × m·g = ad·REF_MASS·v²；滚阻/气动阻力同理
      const fDown=sp.aeroDownforce*REF_MASS*speed*speed;
      F[0]-=up[0]*fDown;F[1]-=up[1]*fDown;F[2]-=up[2]*fDown;
      const vh=Math.hypot(rb.v[0],rb.v[2]);
      if(vh>1e-6){
        // Estimated change in exposed area relative to the stock riding pose.
        const dragScale=riding?1-.09*rb.bodyY+.04*Math.abs(rb.bodyX):1;
        const fDrag=Math.min(m*road.rollDrag+dragScale*sp.aeroDrag*REF_MASS*speed*speed,vh*m/step);
        F[0]-=rb.v[0]/vh*fDrag;F[2]-=rb.v[2]/vh*fDrag;
      }
      // —— 第一遍：逐轮悬挂（竖直射线；载荷涌现，旧的规定式载荷转移退役）——
      // compression 每子步按纯几何计算（零漂移）：自然长(静态沉陷 sag)+wheelR−安装位世界高+地面高。
      // 切勿改成增量积分——行驶中地面曲率会让压缩量缓慢漂移到行程端点（实测：前轴漂到全伸展 → 前轮
      // 失载 → 车头栽地 → 冲出路肩 → NaN）。压到 0 = 悬挂完全伸展（车轮离地，弹道飞行）；上限处缓冲块接管
      const sagF=m*gravity*sp.wdF/(2*(sp.suspKF??sp.suspK)),sagR=m*gravity*(1-sp.wdF)/(2*(sp.suspKR??sp.suspK));
      const fzs=[0,0,0,0],mounts=[],gnds=[];
      for(let wi=0;wi<4;wi++){
        const delta=fit?.[wi>>1].delta??0;
        const rs=qRot(rb.q,[wheels[wi].x,mountY,wheels[wi].z]);mounts.push(rs);
        const gnd=sp.bike&&wi%2?gnds[wi-1]:groundAt?groundAt(rb.p[0]+rs[0],rb.p[2]+rs[2]):FLAT_GND;
        gnds.push(gnd);
        const gap=(wheels[wi].front?sagF:sagR)+mountRadius+delta-(rb.p[1]+rs[1])+gnd.h; // 带符号几何穿透（<0 = 离地）
        // 车轮朝上时，向世界下方的射线不能代表悬挂接地。
        const travel=wheels[wi].front?frontTravel:rearTravel;
        const comp=up[1]>0?clamp(gap,0,travel):0;
        rb.travel[wi]=comp;
        // 阻尼用真实压缩速率 d(comp)/dt（含穿过全伸展前的接近过程），不是安装点的世界竖直速度：
        // 平直路面上两者相等，掠飞坡顶时天差地别——车以世界 vy −5~−12 m/s 下坠，但擦触瞬间（间隙
        // 极小值附近）相对后退中的曲面只是"轻吻"，接近速率≈0。旧算法在擦触的单个子步里把 c·(5-12)
        // 的 30-70 kN 全额阻尼当锤击打进单个轮角（下一子步 comp 又归零，冲量只进不出），每击
        // Δω≈0.17 rad/s 且方向随擦触角翻转，飞行全程把滚转从 1° 泵到 43°、落地即侧翻（实测 SS01 式
        // 坡顶满舵 90 km/h）。真实重着陆时 gap 连续穿零、速率=全下沉速度，阻尼照常全力接住
        const prev=clamp(rb.gap[wi],0,travel);
        rb.gap[wi]=gap;
        rb.compRate[wi]=comp>0?clamp((comp-prev)/step,-12,12):0; // 落地冲击限幅
      }
      // 接触平面法线（四轮共用同一体级法线，见 updateCar）：悬挂反力沿它出力，纵向求解/速度回写/驻坡保持都在这个平面里
      const nC=[gnds[0].nx,gnds[0].ny,gnds[0].nz];
      rb.contactNormal=nC;
      for(let wi=0;wi<4;wi++){
        const isFront=wheels[wi].front,rs=mounts[wi];
        // 竖直射线到达全伸展仍碰不到地时，弹簧、阻尼和防倾杆都不能对地传力。
        if(rb.travel[wi]<=0)continue;
        // 每轴弹簧/阻尼（545 细调写 suspKF/KR/DF/DR，未应用路径 ?? 回退整轴值 = 旧口径逐位一致）
        const spr=isFront?sp.suspKF??sp.suspK:sp.suspKR??sp.suspK;
        const dmp=isFront?sp.suspDF??sp.suspD:sp.suspDR??sp.suspD;
        // 渐消式阻尼，低活塞速度支撑车身，高速过坎后力仍单调增加，斜率减小。
        const rate=rb.compRate[wi];
        const damping=sp.damperKnee?dmp*(rate>0?.88:1.12)*
          (.48*rate+.52*clamp(rate,-sp.damperKnee,sp.damperKnee)):dmp*rate;
        let f=spr*rb.travel[wi]+damping;
        if(sp.assembly)f+=bushPreload(sp.assembly,wi,rb.travel[wi]);
        const travel=isFront?frontTravel:rearTravel;
        const over=rb.travel[wi]-travel*.78; // 缓冲块：行程末端渐进刚度 [估计]
        if(over>0)f+=spr*5*over*over/(travel*.22);
        const j=wi%2===0?wi+1:wi-1; // 同轴对轮 ARB：抵抗压缩差（纯滚转力矩，不增减总载荷），rollF 分配前后 [估计 ARB=35% 弹簧刚度]
        // arbF/R：前后防倾杆细调倍率（545，默认 1）——硬杆前轴减少转向下的前轴侧倾载荷转移份额（推头缓和）等
        const arb=.35*sp.suspK*2*(isFront?sp.rollF:1-sp.rollF)*(isFront?sp.arbF??1:sp.arbR??1)*(rb.travel[wi]-rb.travel[j]);
        // 单轮力上限（12g 静轴荷封顶 [推导 稳定]）：硬着陆/穿地时阻尼+缓冲块的合力必须有界，
        // 否则车体插地后被悬挂以持续大力"弹弓"出去（实测 SS01 冲出路肩后 1s 内被踢到 300+ m/s）
        const fn=Math.min(Math.max(0,f+arb),12*m*gravity*(isFront?sp.wdF:1-sp.wdF)*.5);fzs[wi]=fn;
        // 悬挂反力沿接触平面法线，作用在悬挂安装位。反力竖直是不对的：竖直反力在坡面内带一个"爬坡"分量，
        // 恰好抵消重力的下坡分量，车在坡上等于白走（修复前上/下 10% 坡的自由滚行、制动距离与平地只差 0.5%）。
        // 沿法线出力后平面内只剩重力和轮胎力：自由滚行按 g·sinθ 加速下坡，横坡有真实的载荷转移。
        // 力矩按安装位算：r×(fn·n) 里水平分量只乘安装位的竖直偏距（轮心比重心低 ≈0.1 m）。早期"法线倾 20-30° 时
        // ~25kN·m 假俯仰力矩把车头拍进地里"按数值反推（25kN·m ÷ (sin25°×0.44m×2轮) ≈ 68kN）来自旧阻尼算法的锤击
        //（30-70kN，已改用 d(comp)/dt）；静态轴荷下法线误倾 25° 只有 ≈1°/s 量级的俯仰角速度
        const fnv=[nC[0]*fn,nC[1]*fn,nC[2]*fn];
        F[0]+=fnv[0];F[1]+=fnv[1];F[2]+=fnv[2];
        T[0]+=rs[1]*fnv[2]-rs[2]*fnv[1];T[1]+=rs[2]*fnv[0]-rs[0]*fnv[2];T[2]+=rs[0]*fnv[1]-rs[1]*fnv[0];
      }
      // 轴荷（弹簧涌现，不再借 loadAx 低通）
      if(sp.assembly)rb.cornerLoads=fzs;
      const frontFz=fzs[0]+fzs[1],allFz=frontFz+fzs[2]+fzs[3];
      // 驱动分配：机械中央差速器按标定分配 frontDrive（差速器壳的固定扭矩比），两轴之间再怎么分配由中央锁止涌现；
      // 双电机（无机械耦合）由控制器按实测轴荷分配
      // The RS rear clutches replace the passive rear and centre locks under power.
      // Bias the outside rear wheel into the turn, then ease off as the tail steps out.
      const vectoring=drift&&!reversing&&!controls.handbrake&&driveRequest>0;
      let rearBias=0,rearShare=0;
      if(vectoring){
        const slip=Math.abs(Math.atan2(lateral-car.yawRate*wb*sp.wdF,Math.max(speed,3)));
        const turn=clamp(steer*4+car.yawRate*.95,-1,1)*smooth((speed-2)/6);
        const margin=1-smooth((slip-.16)/.22);
        rearShare=lerp(.35,.52+.18*smooth(Math.abs(turn)*1.6),margin);
        rearBias=.68*turn*margin;
      }
      const fdMix=vectoring?1-rearShare:sp.drive==='rwd'?0:sp.drive==='fwd'||rearDisconnected?1:motors?lerp(sp.frontDrive,frontFz/Math.max(1,allFz),.55):sp.frontDrive;
      // 平面内的车头方向：纵向隐式求解、速度回写、驻坡保持都沿它。沿世界水平方向求解会把重力在坡面内的分量
      // 整个漏掉（重力没有水平分量）
      const df=v3Dot(fwd,nC);
      const tLong=v3Norm([fwd[0]-nC[0]*df,fwd[1]-nC[1]*df,fwd[2]-nC[2]*df]);
      // —— 车身接触：底盘 / 车顶八个角点对地（落地压溃、翻覆后侧躺 / 倒扣、下坡铲地）——
      // 修复前只有质心脚下一道钳位：2.5 m 落地靠它硬停，翻过 90° 的车贴着 0.16 m 的"质心高度"侧躺。
      // 角点是带阻尼的软垫（刚度 600·m N/m：静态四点承载压 4 mm；阻尼 ≈ 临界 1.2 倍），切向按库仑摩擦（μ 取路面一半）。
      // 粗筛：按车身盒在当前姿态下的最低点估离地间隙，够不着就一次地面查询都不做——正常行驶永远走这条
      const bodyPtsNow=bodyContactPoints(sp),bodyHL=Math.max(Math.abs(bodyPtsNow[0][2]),Math.abs(bodyPtsNow[2][2]));
      const bodyLow=rb.p[1]+(up[1]>=0?bodyPtsNow[0][1]:bodyPtsNow[4][1])*up[1]-bodyPtsNow[0][0]*Math.abs(up[2]*fwd[0]-up[0]*fwd[2])-bodyHL*Math.abs(fwd[1]);
      let bodyHit=0;
      if(bodyLow-Math.min(gnds[0].h,gnds[1].h,gnds[2].h,gnds[3].h)<.03+2*step*(Math.abs(rb.v[1])+2.5*Math.hypot(rb.w[0],rb.w[1],rb.w[2]))){
        const kBody=600*m,cBody=15*m,muBody=.5*road.mu*tyreGripFac(sp,surface);
        for(let k=0;k<8;k++){
          const rs=qRot(rb.q,bodyPtsNow[k]),gh=groundAt?groundAt(rb.p[0]+rs[0],rb.p[2]+rs[2]).h:0,pen=(gh-rb.p[1]-rs[1])*nC[1];
          bodyRs[k]=null;
          if(pen<=0)continue;
          const vc=[rb.v[0]+wW[1]*rs[2]-wW[2]*rs[1],rb.v[1]+wW[2]*rs[0]-wW[0]*rs[2],rb.v[2]+wW[0]*rs[1]-wW[1]*rs[0]],vn=v3Dot(vc,nC);
          const fn=Math.max(0,kBody*Math.min(pen,BODY_PEN)-cBody*vn); // 阻尼双向、合力不为拉力
          const tx=vc[0]-nC[0]*vn,ty=vc[1]-nC[1]*vn,tz=vc[2]-nC[2]*vn,ts=Math.hypot(tx,ty,tz),ft=muBody*fn/Math.max(.1,ts,muBody*fn*step*2/m);
          const bx=nC[0]*fn-tx*ft,by=nC[1]*fn-ty*ft,bz=nC[2]*fn-tz*ft;
          F[0]+=bx;F[1]+=by;F[2]+=bz;
          T[0]+=rs[1]*bz-rs[2]*by;T[1]+=rs[2]*bx-rs[0]*bz;T[2]+=rs[0]*by-rs[1]*bx;
          bodyRs[k]=rs;bodyGh[k]=gh;bodyHit++;
        }
      }
      // 静摩擦保持（坡道停车）：坡度分量低于附着极限就停在原地，超过时（如冰面陡坡）才会溜车。
      // 轮胎力靠滑移速度出力，静止的车光靠轮胎站不住坡（20% 横坡要 ≈8 cm/s 的侧滑速度才够），所以驻车时直接抵消
      // 接触平面内的整支重力分量（纵坡 + 横坡），步末再对平面内速度做粘滞收敛
      const gSlide=gravity*Math.hypot(nC[0],nC[2])/Math.max(.3,nC[1]);
      const hold=allFz>0&&controls.throttle===0&&!reversing&&gSlide<tireGrip(sp,surface)*gravity*downMul*(tyreOpt?1:tyreAvgFac(car))?(1-smooth(Math.hypot(speed,lateral)/.6)):0;
      if(hold>0){const gh=m*gravity*hold;F[0]-=gh*nC[0]*nC[1];F[1]-=gh*(nC[1]*nC[1]-1);F[2]-=gh*nC[2]*nC[1]}
      // 轮胎外的纵向比加速度（重力/气动/悬挂/阻力沿平面内车头方向）——隐式联立的 A0 之一
      const F0long=v3Dot(F,tLong)/m;
      // —— 第二遍：轮胎（组合滑移/摩擦圆/ABS/TC/制动迁移全沿用，Fz 来自悬挂涌现）——
      // 制动热口径（标量提取零分配）：spec 缺省 = 街道配方兜底 {450°C, .78, 11 J/K·kg}——
      // 原厂件持续赛道制动会衰减是真实物理，也是 b 档件的核心收益场景
      const bfS=sp.brakeFade,bfOn=bfS?bfS.on:450,bfFloor=bfS?bfS.floor:.62,bfCapJ=bfS?bfS.capJ:sp.mass*11;
      const brkAmb=car.tyreState?car.tyreState.ta:TYRE_AMBIENT;
      // 风和刚体速度都在世界坐标系中。每子步四轮共用来流，倒车、侧滑同样适用。
      const airSpeed=tyreOpt?0:Math.hypot(rb.v[0]-windX,rb.v[1],rb.v[2]-windZ);
      // KPC：后轮线速度差与横摆同向才轻刹内后轮。抑制单轮空转、反打和离地误触发。
      let kpcN=0;
      const inner=car.yawRate>0?3:2;
      if(sp.kpcMaxN&&speed>4&&!braking&&!controls.handbrake&&steer*car.yawRate>0&&fzs[2]>0&&fzs[3]>0){
        const dv=(car.wheelOmega[inner^1]-car.wheelOmega[inner])*RR;
        const turn=Math.abs(car.yawRate)*sp.tw;
        kpcN=sp.kpcMaxN*smooth((Math.min(dv,turn)*speed/sp.tw-1.5)/5)*(1-smooth((dv-turn-.3)/.8));
      }
      let tireLong=0,tireLat=0,frontBrakeForce=0,rackMoment=0;
      for(let wi=0;wi<4;wi++){
        const wheel=wheels[wi],isFront=wheel.front,rs=mounts[wi],gnd=gnds[wi],Fz=fzs[wi];
        const R=isFront?RF:RR,wheelInertia=isFront?inertiaF:inertiaR;
        const nrmA=[gnd.nx,gnd.ny,gnd.nz];
        const axleStaticN=m*gravity*downMul*(isFront?sp.wdF:1-sp.wdF)*.5,deviation=(Fz-axleStaticN)/axleStaticN;
        // 轮胎载荷敏感性：以静态轴荷单轮为基准，偏离量的平方按 loadSens 扣减附着（悬挂涌现的载荷波动照样受罚）。
        // 轮胎纵深：温度工作窗口 × 磨耗（台架标定 optimalTyres 时恒为 1）
        const tyreF=tyreOpt?1:tyreFac(car,wi);
        const grip=Fz>0?wheel.grip*tyreF*Fz*Math.max(0,1-wheel.road.loadSens*deviation*deviation):0;
        // 四轮定位（545 写 toeF/R，度，正=内束）：束角是逐轮静态转向偏置——左轮 +θ / 右轮 −θ（朝车中心）。
        // 直线时左右侧向力对消，但轮胎各吃掉一段滑移曲线（生热/摩擦圆预算），弯中外侧轮承载更高 → 偏置在
        // 承载轮上不对称兑现：前外束 → 转向更锐（GT 同款手感），后内束 → 尾部更稳。滑移曲线/组合滑移/生热
        // 全部沿用既有逐轮模型自然涌现，这里只加偏置这一行
        const setupToe=isFront?sp.toeF||0:sp.toeR||0;
        const staticToe=rack?(isFront?rack.toeFrontDeg:rack.toeRearDeg)/2:0;
        const toe=sp.bike?0:staticToe+setupToe+(sp.assembly?.toe[wi]??0);
        const angle=(isFront?steer:0)+(wheels[wi].x<0?1:-1)*toe*Math.PI/180,sin=Math.sin(angle),cos=Math.cos(angle);
        // 胎面系：车体前向绕 up 转 steer，投影到接地平面
        let t=qRot(rb.q,[sin,0,cos]);
        const dn=v3Dot(t,nrmA);
        t=v3Norm([t[0]-nrmA[0]*dn,t[1]-nrmA[1]*dn,t[2]-nrmA[2]*dn]);
        const lt=v3Cross(nrmA,t);
        // 接触点（轮心正下方近似）：力臂含 −cgHeight 竖直分量 → 俯仰/侧倾力矩真实涌现
        const rC=[rs[0],gnd.h-rb.p[1],rs[2]];
        const vC=v3Add(rb.v,v3Cross(wW,rC));
        const wheelForward=v3Dot(vC,t),wheelSide=v3Dot(vC,lt);
        const handbrake=!riding&&controls.handbrake&&!isFront;
        // Combined braking follows the dynamic axle load as the fork dives.
        const bias=sp.bike?clamp(frontFz/Math.max(1,allFz)+brakeBias-.60,.38,.99):brakeBias;
        const brakeShare=isFront?bias:1-bias;
        // The outside wheel is opposite the steering sign. Keep total axle torque constant.
        const driveShare=isFront?fdMix:vectoring?rearShare*(1-Math.sign(wheel.x)*rearBias):1-fdMix;
        // Space is a separate motorcycle rear pedal, never a rear-wheel
        // lock command. Blend with linked braking without adding it twice.
        const linked=braking?Math.max(0,brake-regen)*brakeShare*.5:0;
        let pedalBrake=linked;
        // per-kg 口径的稳定性制动与迁移上限（与 pedalBrake 同单位，最后统一 ×m·R 成扭矩）
        const stability=isFront?correction:push;
        const stabilityBrake=stability*wheel.x>0?Math.abs(stability)*grip/m:0;
        // 逐轮外倾推力按有符号等效侧偏进入摩擦圆。静态车高为压缩增益的零点。
        const staticCam=rack?(isFront?rack.camberFrontDeg:rack.camberRearDeg):0;
        const cam=staticCam+((isFront?sp.camF:sp.camR)||0),gain=isFront?sp.camGainF:sp.camGainR;
        const caster=isFront?(rack?.casterDeg??sp.casterF):0;
        const lean=sp.bike||!(cam||gain||caster)?0:wheelLean(wheel.x<0?-1:1,
          (cam||0)+(gain||0)*(rb.travel[wi]-(isFront?sagF:sagR)),caster,steer);
        const thrust=riding?camberThrust(v3Dot(up,lt),wheelForward):0;
        const sideSlip=wheelSide/Math.max(3,Math.abs(wheelForward))-(lean?camberSlip(lean,wheelForward):thrust)-
          (sp.assembly?alignmentSlip(sp.assembly,wi,steer,wheelForward):0);
        // —— 轮胎：侧向与纵向需求各自归一化到峰值 ±1，再一起投到同一个摩擦圆上 ——
        const tyre=wheel.road;
        const slip=rack?rackSlip(sideSlip,TIRE_PEAK*tyre.slide/1.4,
          isFront?rack.frontNPerRad:rack.rearNPerRad,m*gravity*(isFront?sp.wdF:1-sp.wdF)):sideSlip;
        const latDemand=tireShape(1.4*slip/tyre.slide,tyre.slideGrip);
        // —— 车轮转动动力学：驱动/制动力矩改变轮速，滑移率 κ 决定纵向力 ——
        const uRef=Math.max(2.5,Math.abs(wheelForward));
        const omega=car.wheelOmega[wi];
        const kappa=clamp((omega*R-wheelForward)/uRef,-3,3);
        // 峰值滑移率约 0.1–0.2，松散路面需要更大滑移才出力；κ 过峰后缓降到滑动摩擦 ≈.85
        const k0=wheel.road.slide*.5+.02;
        // 组合滑移：驱动/制动力同样占用侧向抓地（后驱给油会甩尾、制动会推头），超出摩擦圆的部分按比例削减
        const longDemand=tireShape(1.4*kappa/k0,tyre.slideGrip),demand=Math.hypot(latDemand,longDemand),share=demand>1?1/demand:1;
        let fLong=grip*longDemand*share,fSide=-grip*latDemand*share;
        // 滑动段：按需分配只在纵、侧滑移各自不过峰时成立。纵滑过峰后 longDemand 回落，按需分配会把腾出的份额还给侧向
        //（台架：柏油 6° 侧偏，κ 峰值时侧向保留 74%，κ=+2 回升到 82%），明显空转的驱动轮挤不掉侧向抓地，后驱大油门甩不起车尾。
        // 接触面整体打滑后合力沿滑移速度方向 (κ, slip)、大小仍走同一条曲线：ρ≤1 时 slide=0，与上面逐 N 相同；
        // 纯侧偏 / 纯纵滑两条曲线在任何滑移下都不变
        const sx=1.4*kappa/k0,sy=1.4*slip/tyre.slide,rho=Math.hypot(sx,sy),su=Math.hypot(kappa,slip)||1;
        const slide=smooth((rho/TIRE_PEAK-1)/TYRE_SLIDE_W);
        const slidingForce=slide>0?grip*tireShape(rho,tyre.slideGrip)/su:0;
        if(slide>0){
          fLong+=(slidingForce*kappa-fLong)*slide;
          fSide+=(-slidingForce*slip-fSide)*slide;
        }
        if(isFront&&rack)rackMoment+=aligningMoment(rack,fSide,rho/TIRE_PEAK);
        // 纵向接地损失关于倾斜方向对称，二次近似沿用 3° 时 2.7% 的估值。
        // Factory straight-line grip already includes the static alignment.
        if(lean)fLong*=Math.max(0,1-.003*Math.max(0,lean*lean-staticCam*staticCam));
        // 滑移峰值与 k0 成正比，分离路面先按各轮路面换算，再按机械连接关系合并。
        let driveTorque=driveRequest*m*sp.wheelR*driveShare*.5;
        // 倒挡扭矩不经过发动机模型（上面的 reverseAccel 是合成请求，stepPowertrain 在倒挡返回 0），
        // 前进挡靠 drivenWheelRpm→限转器给空转封顶，倒挡没有这条反馈——不封顶时驱动轮无界空转
        //（实测湿面 2 s 转到 -700 rad/s ≈ 胎面 880 km/h），rpm 挂上红线后限转器连前进扭矩一起切断，
        // 挂进倒挡就再也退不出来。按本轮摩擦圆余量封顶：系数 .8 低于滑动段渐近 slideGrip（≈.85），
        // κ 平衡点落在峰值滑移之前；沿摩擦圆扣掉侧偏占用，弯中倒车同样有界。车的加速度不变
        //（本就附着受限），只消掉空转
        if(reversing&&driveTorque<0)
          driveTorque=Math.max(driveTorque,-grip*R*.8*Math.sqrt(Math.max(0,1-latDemand*latDemand)));
        wheelKappa[wi]=kappa*(TC_REFERENCE_K0/k0);
        wheelCap[wi]=tcT?grip*R*(Math.sqrt(Math.max(0,1-latDemand*latDemand))+tcT.capM):Infinity;
        wheelUnit[wi]=wheelDrive[wi]=driveTorque;
        if(riding&&!isFront&&rb.rearPedal>0){
          // Share rear grip with engine braking without reducing linked pressure.
          const available=grip*R*Math.sqrt(Math.max(0,1-latDemand*latDemand));
          const budget=opts.abs&&speed>2?Math.max(0,.92*available+Math.min(0,driveTorque))/(m*R):Infinity;
          pedalBrake=Math.max(linked,Math.min(rb.rearPedal*gravity*.13,budget));
        }
      // 制动迁移（真实 GT3 的 brake migration，仅手动驾驶）：侧偏需求高时制动压力按剩余摩擦圆预算缩——
      // 与 TC 对驱动扭矩的 √(1−latDemand²) 上限互为镜像。拖刹的黄金区间在 15-30% 刹车深度（前轴增载反而
      // 转得更锐，实测比不刹多 6%）；键盘满键没有行程，只会吃满圆的纵向、前轮侧向饿死（湿面满刹转向保持
      // 仅 49%）。(1−latD²)² 让直线（latD≈0）上限 ≈1.2×容量完全不触发、满转向（latD→1）压到 migA×容量——
      // 强度由 Garage 的"制动迁移"滑条调。AI 的刹车由驾驶计划按走线主动调制，不经此路径
      const migrate=manual&&opts.abs&&pedalBrake>0&&!handbrake?grip/m*(migA+migB*Math.pow(Math.max(0,1-latDemand*latDemand),2)):Infinity;
        // 制动热衰减乘子：本轴盘温超 on 线性沉向 floor（on×1.6 见底）；冷盘/计划路径 =1（基线零漂移）
        const fadeMul=tyreOpt||car.brakeT==null?1:1-(1-bfFloor)*clamp((car.brakeT[isFront?0:1]-bfOn)/(bfOn*.6),0,1);
        // 制动扭矩；手刹以大扭矩直接抱死后轮（拉索机构不走液压衰减口径）；ABS 工作带按本路面峰值滑移归一化（与轮胎曲线同一归一化：峰值在 kNorm≈-2.32），各路面都贴着峰值制动
        // 起步时单侧驱动轮卸载，轴级削扭也会让着地轮失去驱动力。
        // 只给明显空转的轻载轮施加液压制动，扭矩分配仍由差速器求解。
        let tractionBrake=0;
        if(tcT&&driveTorque>0&&!braking&&!controls.handbrake&&controls.throttle>0&&
           Math.abs(speed)<5&&Fz<axleStaticN*.55&&wheelKappa[wi]>tcT.kOn){
          const other=wi^1;
          const excess=(omega-car.wheelOmega[other])*R-Math.abs(car.yawRate)*sp.tw;
          if(fzs[other]>axleStaticN*.7&&excess>0){
            const slip=smooth((wheelKappa[wi]-tcT.kOn)/(tcT.kFull-tcT.kOn));
            const load=smooth((.55-Fz/axleStaticN)/.3);
            tractionBrake=Math.min(driveTorque/(m*R),sp.brakeForce*brakeShare*.5/m)*
              slip*load*smooth(excess/.35)*smooth((5-Math.abs(speed))/2);
          }
        }
        const postureBrake=wi===inner?Math.min(kpcN,.08*grip)/m:0;
        const brakeBase=handbrake?grip*R*2.5:
          ((Math.min(pedalBrake,migrate)+stabilityBrake+tractionBrake+postureBrake)*fadeMul+(isFront?0:regen*.5))*m*R;
        // 释放下限必须低于最滑路面的轮胎附着力，否则轮子解锁不了（GT 在冰面上会一直抱死）
        const kNorm=1.4*kappa/k0;
        // ABS 释放量低通（时域平滑）：工作带只有 0.7 个 kNorm 宽，车轮穿越时释放量在 .02↔1 间拍频，
        // 减速度噪声随之翻倍（台架实测场地 CV 9%→4%）。低通后轮子仍绕峰值滑移振荡、刹停距离不变，
        // 制动力矩却连续了。rate=45 即 ~22ms 时间常数，远低于子步频率
        const absRaw=opts.abs&&!handbrake&&(pedalBrake>0||stabilityBrake>0||tractionBrake>0||postureBrake>0)?clamp((kNorm+3.0)/.7,.02,1):1;
        const absRelease=rb.absRelease[wi]=opts.abs?damp(rb.absRelease[wi],absRaw,45,step):1;
        const brakeTorque=brakeBase*absRelease;
        if(postureBrake>0){
          // 后悬抗抬升几何的等效侧倾力矩，随实际制动衰减，不增加总下压力。
          const moment=-wheel.x*.35*postureBrake*m*fadeMul*absRelease;
          T[0]+=moment*fwd[0];T[1]+=moment*fwd[1];T[2]+=moment*fwd[2];
        }
        // 轮轴反扭矩与车身共用同一接触力，含组合滑移后的重分配。
        if(sp.bike&&manual&&isFront&&brakeTorque>0)frontBrakeForce+=Math.max(0,-fLong);
        const reaction=fLong*R;
        // 纵滑刚度 g=∂f/∂κ（N per κ，= 旧 per-kg × m），峰值之前为正。显式欧拉低速会正负翻转，
        // 与车身速度增量联立做隐式（backward Euler，A-稳定），推导与旧模型逐项等价（见循环后的联立）
        let g=Math.max(0,tireStiffness(sx,tyre.slideGrip))*(1.4/k0)*grip*(demand>1?latDemand*latDemand*share*share*share:1);
        if(slide>0)g+=(slidingForce*(slip/su)**2-g)*slide; // 滑动段的方向项：∂(κ/su)/∂κ = slip²/su³
        const spinDir=omega!==0?Math.sign(omega):(wheelForward!==0?Math.sign(wheelForward):1);
        const netTorque=driveTorque-spinDir*brakeTorque-reaction;
        const stiff=g*R*R/uRef,invD=step/(wheelInertia+stiff*step);
        wheelG[wi]=g;wheelStiff[wi]=stiff;wheelInvD[wi]=invD;wheelTorque[wi]=netTorque;wheelURef[wi]=uRef;
        wheelBrk[wi]=brakeTorque;wheelFree[wi]=driveTorque-reaction;
        if(driveTorque>0){wheelspin=Math.max(wheelspin,clamp((kappa-.12)/.3,0,1));kDrvSum+=kappa;kDrvN++}
        if(!tyreOpt){
          const treadSpeed=Math.abs(omega)*R;
          const slipP=(Math.abs(fSide*wheelSide)+Math.abs(fLong*(omega*R-wheelForward)))/m;
          const rollP=Math.min(tyre.rollDrag,TYRE_FLEX_DRAG)*Fz*treadSpeed/(gravity*m);
          tyreStep(car,wi,slipP,rollP,airSpeed,step,treadSpeed);
        }
        // 制动盘温积分（与胎温同一 !tyreOpt 门控：计划/标定路径不吃）：盘热 = 液压摩擦扭矩×轮速（regen 份进
        // 电池不进盘——动能回收的功率不耗散在盘/片上）。brakeT=[前轴,后轴] 两条平均盘温：热容按 BRK_CAP_F
        // 60/40 分轴（前盘大），每轮生热/冷却都除以本轴总热容（不是每角 1/4——四轮同灌一个池会把等效热容
        // 缩成 capJ/4，单停 +730°C）。冷却 = 强迫对流 ∝(1+0.09·v) + 辐射 εσA(T⁴−Ta⁴)（BRK_RAD：热盘驻车
        // 冷却的真实第二通道）。未制动时本行也不为 0——冷却仍在把上一次制动攒的热放掉
        if(!tyreOpt&&car.brakeT!=null){
          const brkAx=isFront?0:1,brkTa=car.brakeT[brkAx];
          car.brakeT[brkAx]=brkTa+((brakeTorque-(isFront?0:regen*.5*m*R)*absRelease)*Math.abs(omega)-(brkTa-brkAmb)*(BRK_COOL*(1+Math.abs(speed)*BRK_COOLV)+BRK_RAD*(brkTa+brkAmb)*(brkTa*brkTa+brkAmb*brkAmb)))*step/(bfCapJ*(isFront?BRK_CAP_F:1-BRK_CAP_F));
        }
        // 轮胎力入世界系合力/合矩（作用于接触点）
        const ft=[t[0]*fLong+lt[0]*fSide,t[1]*fLong+lt[1]*fSide,t[2]*fLong+lt[2]*fSide];
        F[0]+=ft[0];F[1]+=ft[1];F[2]+=ft[2];
        T[0]+=rC[1]*ft[2]-rC[2]*ft[1];T[1]+=rC[2]*ft[0]-rC[0]*ft[2];T[2]+=rC[0]*ft[1]-rC[1]*ft[0];
        // 契约累计：本体系纵向/侧向轮胎加速度（loadAx/loadAy 语义与旧模型一致，仅轮胎力）
        tireLong+=fLong*cos-fSide*sin;tireLat+=fLong*sin+fSide*cos;
      }
      // Use the forces just solved for this substep. No cached torque across
      // reset, airborne intervals or a transition between player and AI.
      if(free>0){
        const passive=freeRack(rack,previousSteer,targetAngle,speed,rackMoment,step*tune);
        car.steerAngle=clamp(steer+free*(passive-previousSteer),-rack.lockRad,rack.lockRad);
      }
      // 机械连接的一组驱动轮只能同时削扭；开式差速器按单轮限扭。使用最终轮端扭矩
      // 计算整车削减比例，避免一个内侧车轮卸载就显示整车断油。
      car.escAct=Math.max(Math.abs(correction),Math.abs(push));
      car.escCut=escCut;
      car.tcCut=0;
      if(tcT&&!drift){
        let requested=0,delivered=0;
        for(let start=0;start<4;){
          const coupledAxle=start<2?mechF:mechR;
          const end=mechC?4:start+(coupledAxle?2:1);
          let slip=0,cap=0,unit=0;
          for(let wi=start;wi<end;wi++){
            slip+=wheelKappa[wi];cap+=wheelCap[wi];unit+=Math.abs(wheelUnit[wi]);
          }
          const k=slip*Math.sign(driveRequest)/(end-start);
          const fs=clamp((tcT.kFull-k)/(tcT.kFull-tcT.kOn),0,1);
          // A power traction controller must not cut engine braking or reverse.
          const target=driveRequest>0&&!reversing&&unit>1e-6?Math.min(fs,cap/unit):1;
          // 弯中和严重空转时平缓还油。直线尚在轮胎峰值内时直接追随可用扭矩。
          const powered=driveRequest>0&&unit>1e-6&&controls.throttle>0;
          const prev=rb.tcRelease[start];
          let factor=target;
          if(powered&&target>prev){
            const peak=TIRE_PEAK*TC_REFERENCE_K0/1.4;
            // Restore torque gently as grip comes back on a split surface.
            // Normal clutch take-up on even pavement needs no extra delay.
            const split=Math.abs(wheelKappa[start]-wheelKappa[start^1]);
            const restoring=smooth((split-.04)/.15)*smooth((1-prev)/.28);
            const blend=Math.max(restoring,smooth(Math.abs(car.loadAy)/2),smooth((k-peak)/peak));
            factor=lerp(target,damp(prev,target,tcT.recover,step),blend);
          }
          for(let wi=start;wi<end;wi++){
            rb.tcRelease[wi]=powered?factor:1;
            const d=wheelUnit[wi]*factor;
            wheelTorque[wi]+=d-wheelUnit[wi];wheelFree[wi]+=d-wheelUnit[wi];wheelDrive[wi]=d;
          }
          requested+=unit;delivered+=unit*factor;
          start=end;
        }
        if(driveRequest>0&&requested>1e-3)car.tcCut=1-clamp(delivered/requested,0,1);
      }else rb.tcRelease.fill(1);
      // ABS 介入遥测（仪表盘 telltale）：ABS 正在释放制动压力的幅度 = 1 − 各轮释放系数的最小值。
      // 不踩刹车/拉手刹时释放系数恒 1，读数为 0，灯不亮；ABS 关（opts.abs=false）释放系数恒 1 同理
      car.absAct=opts.abs?1-Math.min(rb.absRelease[0],rb.absRelease[1],rb.absRelease[2],rb.absRelease[3]):0;
      car.loadAx=damp(car.loadAx,tireLong/m,11,step);
      car.loadAy=damp(car.loadAy,tireLat/m,11,step);
      // —— 隐式联立（真实 N 版，与旧 per-kg 推导逐项等价）——
      // 纵滑刚度的车速耦合把轮胎纵向力放大 g·R²/uRef·Δv，四轮与车身联立 backward Euler：
      // Δv = A0·h / (1 + h·Σ g·Iw·invD/(uRef·m))，A0 = 轮胎外纵向比加速度 + 轮胎纵向比加速度
      let coupled=0;
      for(let wi=0;wi<4;wi++)coupled+=wheelG[wi]*(wi<2?inertiaF:inertiaR)*wheelInvD[wi]/wheelURef[wi];
      const A0=F0long+tireLong/m;
      let nextSpeed=speed+A0*step/(1+step*coupled/m);
      // —— 差速器：左右半轴（+ 四驱中央）之间的内部扭矩 ——
      // 耦合两侧的子步末转速对内部扭矩是线性的：先解"两侧同步转"所需的扭矩 D*，|D*| 不超过锁止容量就取 D*（粘住），
      // 否则取 ±容量（打滑，快的一侧把扭矩交给慢的一侧）。前桥 / 后桥 / 中央三个耦合用带投影的 Gauss-Seidel 迭代几轮。
      // 粘住时两侧转速在本子步末相等：咬死差速器上车轮转速差瞬时就地抹平，之后靠轮胎滑移重新分配——转向时内外轮的
      // 转速差被迫相等，轮胎一推一拽产生的横摆力矩（推头）与弯中内侧不再空转的牵引力都是涌现的
      if(hasDiff&&!vectoring){
        const dv=nextSpeed-speed,om=car.wheelOmega,i0=wheelInvD[0],i1=wheelInvD[1],i2=wheelInvD[2],i3=wheelInvD[3];
        // 无耦合时各轮的子步末转速
        const b0=om[0]+i0*(wheelTorque[0]+wheelStiff[0]/RF*dv),b1=om[1]+i1*(wheelTorque[1]+wheelStiff[1]/RF*dv);
        const b2=om[2]+i2*(wheelTorque[2]+wheelStiff[2]/RR*dv),b3=om[3]+i3*(wheelTorque[3]+wheelStiff[3]/RR*dv);
        const tinF=wheelDrive[0]+wheelDrive[1],tinR=wheelDrive[2]+wheelDrive[3],tin=tinF+tinR;
        const capF=mechF?diffCapacity(dcfg.front,tinF):0,capR=mechR?diffCapacity(dcfg.rear,tinR):0;
        let capC=0;
        // 中央的转移量不超过较少一侧的标定份额（再大就成了一轴反拖另一轴）
        if(mechC)capC=Math.min(diffCapacity(dcfg.centre,tin),Math.min(fdMix,1-fdMix)*Math.abs(tin)+(dcfg.centre.preload||0));
        let Df=0,Dr=0,C=0;
        const r0=b0-b1,r1=b2-b3,r2=2*(b0+b1-b2-b3);
        for(let k=0;k<(mechC?4:1);k++){
          if(mechF)Df=clamp((r0+C*(i1-i0)*.5)/(i0+i1),-capF,capF);
          if(mechR)Dr=clamp((r1+C*(i2-i3)*.5)/(i2+i3),-capR,capR);
          if(mechC)C=clamp((r2+2*(Df*(i1-i0)-Dr*(i3-i2)))/(i0+i1+i2+i3),-capC,capC);
        }
        const add=[-Df-C*.5,Df-C*.5,-Dr+C*.5,Dr+C*.5];
        for(let wi=0;wi<4;wi++){wheelTorque[wi]+=add[wi];wheelFree[wi]+=add[wi]}
      }
      for(let wi=0;wi<4;wi++)wheelHeld[wi]=wheelBrk[wi]>Math.abs(wheelFree[wi]); // 驱动 + 差速器内部扭矩 − 轮胎反力，制动按得住才会在过零时停转
      // 轮速更新（含车速耦合项）；过零时若制动扭矩足以按住车轮则抱死，否则驱动扭矩挣脱继续旋转
      for(let wi=0;wi<4;wi++){
        const omega=car.wheelOmega[wi];
        let omegaNew=omega+(wheelTorque[wi]+wheelStiff[wi]/(wi<2?RF:RR)*(nextSpeed-speed))*wheelInvD[wi];
        if(omegaNew*omega<=0&&wheelHeld[wi])omegaNew=0;
        car.wheelOmega[wi]=omegaNew;
      }
      // 倒挡限速（旧模型口径）
      if(nextSpeed<-14)nextSpeed=-14;
      // —— 半隐式积分：速度/位置用全合力；纵向分量用隐式解替换（v 沿平面内车头方向的分量 surgery）——
      rb.v[0]+=F[0]/m*step;rb.v[1]+=F[1]/m*step;rb.v[2]+=F[2]/m*step;
      const longNaive=v3Dot(rb.v,tLong);
      rb.v[0]+=tLong[0]*(nextSpeed-longNaive);rb.v[1]+=tLong[1]*(nextSpeed-longNaive);rb.v[2]+=tLong[2]*(nextSpeed-longNaive);
      // 静摩擦保持对平面内速度的粘滞（≈30·hold s⁻¹ 衰减 [估计]）；法向分量归悬挂管
      if(hold>0){const k=Math.min(1,hold*30*step),vn=v3Dot(rb.v,nC);rb.v[0]-=(rb.v[0]-nC[0]*vn)*k;rb.v[1]-=(rb.v[1]-nC[1]*vn)*k;rb.v[2]-=(rb.v[2]-nC[2]*vn)*k}
      rb.p[0]+=rb.v[0]*step;rb.p[1]+=rb.v[1]*step;rb.p[2]+=rb.v[2]*step;
      // 车身角点穿入超过软垫层：地面按刚性处理——位置直接抬到层深，质心的法向陷入速度清零。只移除能量，不注入
      //（软垫里存的弹力仍会释放，上限 ≈ √(k/m)·层深 ≈ 5 m/s），深埋状态（倒扣着被放进地里）不会被弹射上天
      if(bodyHit){
        let corr=0;
        for(let k=0;k<8;k++){const rs=bodyRs[k];if(!rs)continue;const pen=(bodyGh[k]-rb.p[1]-rs[1])*nC[1]-BODY_PEN;if(pen>corr)corr=pen}
        if(corr>0){rb.p[0]+=nC[0]*corr;rb.p[1]+=nC[1]*corr;rb.p[2]+=nC[2]*corr;
          const vn=v3Dot(rb.v,nC);if(vn<0){rb.v[0]-=nC[0]*vn;rb.v[1]-=nC[1]*vn;rb.v[2]-=nC[2]*vn}}
      }
      // 制动或收油（发动机制动）减速到静止后停在原地，不会被倒拖顶成倒退
      speed=(braking||controls.throttle===0)&&speed*nextSpeed<0?0:nextSpeed;
      // 本体系欧拉方程（对角惯量，含陀螺项）+ 四元数积分；悬挂行程随压缩率推进
      const Tb=qRotInv(rb.q,T),I=rb.I,w=rb.w;
      if(shiftZ)Tb[0]+=shiftZ*(fzs[0]+fzs[1]+fzs[2]+fzs[3]);
      const gyro=[w[1]*I[2]*w[2]-w[2]*I[1]*w[1],w[2]*I[0]*w[0]-w[0]*I[2]*w[2],w[0]*I[1]*w[1]-w[1]*I[0]*w[0]];
      w[0]+=(Tb[0]-gyro[0])/I[0]*step;w[1]+=(Tb[1]-gyro[1])/I[1]*step;
      if(sp.bike){
        const gyroMoment=manual?brakeSteer(car,frontBrakeForce,speed,previousSteer,step):0;
        balanceRider(rb,sp,tireLat,fzs,step,manual,gyroMoment);
      }else w[2]+=(Tb[2]-gyro[2])/I[2]*step;
      qInteg(rb.q,rb.w,step);
      // 车底触地保护（防穿地弹射）：质心脚下地面 + 底盘离地间隙 [估计 .16m]，穿地即托住并只留 15% 回弹，
      // 水平速度轻微刮擦衰减。不能用"四轮脚下最高地面"——一个轮压上路肩高地会把整车瞬移托起半米
      // （实测"开着开着突然一弹"）；沟里弹射的场景质心自己的采样就能盖住（车插在沟里时质心脚下就是沟壁）。
      // 大姿态（>20°）触地时额外施加回正力矩 + 角速度阻尼：钳高度不产生力矩，车会以"拿大顶"的姿势
      // 平衡在触地点（实测车头 90° 栽地稳稳立住）；真实的栽头车会滑下来
      const ghC=(groundAt?groundAt(rb.p[0],rb.p[2]):FLAT_GND).h,floor=ghC+.16;
      if(rb.p[1]<floor){
        rb.p[1]=floor;if(rb.v[1]<0)rb.v[1]*=-.15;rb.v[0]*=.985;rb.v[2]*=.985;
        const upW=qRot(rb.q,[0,1,0]);
        if(upW[1]<.94){ // 大于 ~20° 触地：滑下来（角阻尼 + 回正力矩 [估计]）
          const wL=Math.hypot(rb.w[0],rb.w[1],rb.w[2])||1,ws=.12/Math.max(1,wL);
          rb.w[0]*=1-ws;rb.w[1]*=1-ws;rb.w[2]*=1-ws;
          const ax=v3Cross(upW,[0,1,0]),al=v3Len(ax);
          if(al>1e-6){ // 回正力矩 ∝ sin(倾角)：绕 up×worldUp 轴把车身推回竖直
            const Tt=qRotInv(rb.q,v3Scale(v3Scale(ax,1/al),al*m*gravity*.4));
            rb.w[0]+=Tt[0]/rb.I[0]*step;rb.w[1]+=Tt[1]/rb.I[1]*step;rb.w[2]+=Tt[2]/rb.I[2]*step;
          }
        }
      }
      // 硬保险丝：速度 ≤180 m/s、角速度 ≤40 rad/s（正常驾驶到不了的量级，只拦发散）
      const v2=rb.v[0]*rb.v[0]+rb.v[1]*rb.v[1]+rb.v[2]*rb.v[2];
      if(v2>32400){const s=180/Math.sqrt(v2);rb.v[0]*=s;rb.v[1]*=s;rb.v[2]*=s}
      const wL=Math.hypot(rb.w[0],rb.w[1],rb.w[2]);
      if(wL>40){const s=40/wL;rb.w[0]*=s;rb.w[1]*=s;rb.w[2]*=s}
      // 子步末平面投影（下一子步的驱动/ESC 判据与最后契约共用）
      const f2=qRot(rb.q,[0,0,1]),f2h=v3Norm([f2[0],0,f2[2]]);
      car.yaw=Math.atan2(f2[0],f2[2]);
      if(sp.rig)car.trailer=trackTrailer(car.trailer,sp.rig,rb.p[0],rb.p[2],car.yaw);
      if(resolveContacts){
        car.position.x=rb.p[0];car.position.y=rb.p[1]-sp.cgHeight;car.position.z=rb.p[2];
        resolveContacts(car,Math.sin(car.yaw),Math.cos(car.yaw));
      }
      car.yawRate=qRot(rb.q,rb.w)[1];
      // speed = 接触平面内沿车头的速度（沿坡面计，不是世界水平投影）；lateral 仍是水平横向分量
      const df2=v3Dot(f2,nC),p2x=f2[0]-nC[0]*df2,p2y=f2[1]-nC[1]*df2,p2z=f2[2]-nC[2]*df2,pl=Math.hypot(p2x,p2y,p2z);
      // 车头与地面对齐方向（接近竖直）时投影长度→0，直接取倒数会把 speed/rb.v 污染成 NaN；
      // 此时没有可用的坡面纵向投影，按 0 处理而不是放大成 Infinity。
      speed=pl>1e-6?(rb.v[0]*p2x+rb.v[1]*p2y+rb.v[2]*p2z)/pl:0;
      lateral=rb.v[0]*f2h[2]-rb.v[2]*f2h[0];
    }
    // —— 帧尾契约回填（AI/相机/HUD/粒子消费面，语义与旧模型逐字段对齐）——
    car.wheelspin=damp(car.wheelspin,wheelspin,9,dt);
    car.kappaDrive=kDrvN?kDrvSum/kDrvN:0; // 驱动轴平均滑移率 κ（AI 牵引环用——ws 指标在 κ.42 饱和，够不到峰值 κ*.61-.76）
    car.speed=speed;car.lateral=lateral;car.yaw=wrapA(car.yaw);
    const att=rbAttitude(rb.q);
    car.pitch=-att.pitch;car.roll=att.roll;
    car.position.x=rb.p[0];car.position.y=rb.p[1]-sp.cgHeight;car.position.z=rb.p[2];
    if(car.velocity)car.velocity.set(rb.v[0],rb.v[1],rb.v[2]); // 台架裸车无 Three Vector3
  }

  function stepBrakePressure(pressure,request,dt){
    // 同一套液压响应接受按键和模拟踏板输入。全踩约 0.13 秒到 90%，松开更快。
    const next=damp(pressure,request,request>pressure?18:35,dt);
    return Math.abs(next-request)<.001?request:next;
  }

  return { vehicleWheels, FIXED_DT, MOTION_MAX_STEPS, brakeFadeNow, bodyContactPoints, ensureRb, kbSteerCommand, stepVehicleMotion, stepBrakePressure };
}
