import { clamp } from '../math.mjs';
import {installWheels} from './wheel-fitment.mjs';
import { defaultUpgrades, defaultSetup } from './config.mjs';

export function createTuning(context, { CAR_SPECS }){
  const { settings } = context;
  // ===== 车辆改装（真实件口径）：动力 / 轻量化 / 制动 / 差速器 / 避震 五类阶梯件 + 一键套件 =====
  // 改装只改 spec 参数（torqueCurve / mass / brakeForce / diff / boost / 悬挂硬件族），物理公式零改动——
  // 「通用物理，车之间只差规格参数」法则下的合法参数变化。applyUpgrades 从 SPEC_BASE（出厂快照）
  // 克隆重算写回 CAR_SPECS：**全零档与出厂逐位一致**（physics-baseline 与全部既有回归零漂移）。
  // 悬挂硬件（s 档）与调校细调/四轮定位在 545 applySetup 一处组合（applyUpgrades 不碰悬挂——
  // setupChanged 直接调 applySetup 时不能丢掉硬件档）。持久化 settings.upgrades[car]={p,w,b,l,s}（030）；
  // 分级计榜：030 pbKey 对成绩键追加 .u 段（v2 含 s 位）。
  // 计划/加速缓存键都带 upgradeSig（445 planKey / 440 planCaps / 540 benchmarkAcceleration）。
  // 课程恒原厂（415 lessonPlace 保存/恢复），门槛不被改装绕过。声学不随改装变（474 每车一份引擎音）。
  // SPEC_BASE 出厂快照在这里建（原在 545）：改装的还原基准——游戏/台架/验证沙箱都在 315 之后装载，
  // 快照时点同为「任何 setup/改装应用之前」的 pristine 状态；545 的 setup 乘子与 verify 基线共用它
  const SPEC_BASE=JSON.parse(JSON.stringify(CAR_SPECS));
  const UPGRADE_CATALOG={
    power:{key:'p',max:3,label:'动力',tiers:[
      null,
      {name:'高流量进气 + 运动排气',desc:'全域 +4%，低转 +5%',proto:'K&N 冷进气套件 + Remus 运动排气（保留三元）'},
      {name:'ECU 一阶程序',desc:'低转再 +6%，解限速 +3%',proto:'APR / COBB Accessport 一阶 ECU 程序'},
      {name:'涡轮升级 / 高凸轮轴',desc:'4500rpm+ 再 +8%，迟滞更小，解限速 +6%',proto:'Garrett G25 升级涡轮；自吸走 Schrick 272° 凸轮轴'},
    ]},
    weight:{key:'w',max:2,label:'轻量化',tiers:[
      null,
      {name:'轻量电池 + 拆备胎',desc:'整备 −2%',proto:'Braille 碳壳锂电 + 拆除备胎/随车工具'},
      {name:'赛桶座椅 + 碳纤外板',desc:'累计 −5%',proto:'Recaro Pole Position 桶椅 ×2 + 碳纤机盖/外板'},
    ]},
    brakes:{key:'b',max:2,label:'制动',tiers:[
      null,
      {name:'高性能衬片',desc:'制动力 +8% · 热衰减起点 +90°C（持续制动不虚）',proto:'Ferodo DS2500 高性能衬片'},
      {name:'大卡钳 + 打孔盘',desc:'制动力 +18% · 热容量 +35% · 赛道持续制动几乎不衰减',proto:'Brembo GT 6 活塞卡钳 + 打孔通风盘'},
    ]},
    lsd:{key:'l',max:3,label:'差速器',tiers:[
      null,
      {name:'机械式 LSD（1.5-way）',desc:'出弯牵引提升',proto:'Cusco type-RS 1.5-way 机械 LSD'},
      {name:'可调 2-way LSD',desc:'强锁止 · 进出弯都咬',proto:'OS Giken Super Lock TS 2-way 可调 LSD'},
      {name:'差速锁',desc:'咬死 · 越野 / 漂移取向',proto:'ARB Air Locker 气动差速锁（咬死口径）'},
    ]},
    susp:{key:'s',max:3,label:'避震',tiers:[
      null,
      {name:'运动短弹簧',desc:'簧 K +15% · 车身 −10 mm · 重心更低姿态更稳',proto:'Eibach Pro-Kit 运动短弹簧'},
      {name:'绞牙避震（全可调）',desc:'K +24% · 阻尼 +18% · 车身 −20 mm · 解锁悬挂细调',proto:'KW Variant 3 绞牙避震（高低/阻尼可调）'},
      {name:'赛用避震 + 防倾杆套件',desc:'K +34% · 阻尼 +30% · 车身 −24 mm · 前后防倾杆 +15%',proto:'Öhlins DFV 避震 + H&R 可调防倾杆套件'},
    ],heavyTiers:[
      null,
      {name:'重载减振器',desc:'阻尼 +8% · 簧刚度与车身高度不变（空气/钢板簧重标定）',proto:'Bilstein B6 重载减振器口径'},
      {name:'商用减振升级',desc:'阻尼 +16% · 俯仰与侧倾收敛更快',proto:'Konni 重载减振口径'},
      {name:'重载稳定套件',desc:'阻尼 +24% · 满载横摆更稳',proto:'Gabriel 重载减振套件口径'},
    ]},
  };
  // 避震硬件档的物理倍率（315 目录与 545 applySetup 共用一份口径；索引 = s 档位）。
  // 「件无回退」上限：K 倍率再往上（原 s3 ×1.45）会让大扭矩后驱起步牵引回退 +1%（c6z06/m3g80 实测，
  // 后轴下沉被硬弹簧压制）——赛用避震的 K 收敛在 +34%（Öhlins DFV 道路/赛道版量级），全程正收益
  const SUSP_TIERS={K:[1,1.15,1.24,1.34],D:[1,1.08,1.18,1.30],T:[1,.94,.90,.86],A:[1,1,1,1.15]};
  // 重型商用车（heavySusp 规格）不装街车短簧/绞牙：高重心车的定圆抓地随刚度/防倾杆回退（载荷转移
  // 放大），只有阻尼是诚实的正收益——瞬态稳定不改变稳态定圆，弹簧与防倾杆保持出厂。
  const HEAVY_TIERS={K:[1,1,1,1],D:[1,1.08,1.16,1.24],T:[1,1,1,1],A:[1,1,1,1]};
  // 一键套件（真实改装店口径：从街道到赛场的成套方案）。只动改装档位，调校/定位保持玩家自己细调
  const UPGRADE_PACKS=[
    {id:'street',name:'街道套餐',desc:'高流量进气+运动排气 · 轻量电池（日常街车味）',u:{p:1,w:1,b:0,l:0,s:0}},
    {id:'sport',name:'运动套餐',desc:'ECU · 桶椅 · 高性能衬片 · LSD · 短弹簧',u:{p:2,w:1,b:1,l:1,s:1}},
    {id:'track',name:'赛道套餐',desc:'涡轮 · 碳板 · 大卡钳 · 2-way LSD · 绞牙避震',u:{p:3,w:2,b:2,l:2,s:2}},
    {id:'race',name:'竞赛套餐',desc:'顶格动力 · 差速锁 · 赛用避震 + 防倾杆',u:{p:3,w:2,b:2,l:3,s:3}},
  ];
  // 读取（归一化）：旧内存对象可能缺 v2 的 s 位——合并到默认档上补齐，避免 applySetup 的 ST.K[undefined] NaN
  function upgradeOf(type){const u=settings.upgrades[type];return u&&typeof u==='object'?Object.assign(defaultUpgrades(),u):defaultUpgrades()}
  // 改装签名：全零 = 空串（原厂键与历史完全兼容）；非零 = 'p2w1b0l1s0' 样式（v2 含避震位）
  function upgradeSig(type){const u=upgradeOf(type);return u.p||u.w||u.b||u.l||u.s?'p'+u.p+'w'+u.w+'b'+u.b+'l'+u.l+'s'+u.s:''}
  // 动力曲线分带重塑：峰值转速以下/以上两带，p3 再叠 4500rpm+ 顶带。倍率为对出厂的累计乘子
  function reshapeTorque(base,u){
    const peak=base.reduce((pk,n)=>n[1]>pk[1]?n:pk)[0];
    const LOW=[1,1.05,1.113,1.113],MID=[1,1.03,1.051,1.051],TOP=[1,1.03,1.051,1.135];
    return base.map(([rpm,t])=>{
      let f=rpm<=peak?LOW[u.p]:MID[u.p];
      if(u.p>=3&&rpm>=4500)f=TOP[u.p];
      return[rpm,t*f];
    });
  }
  // 从出厂快照重算一台车的改装后 spec（全零 = 原样写回，逐位一致）
  function applyUpgrades(type){
    const sp=CAR_SPECS[type],base=SPEC_BASE[type],u=upgradeOf(type);
    if(sp.bicycle)return;
    // —— 动力 ——
    if(sp.electric){ // ECU 解锁：逆变器扭矩表/功率限制/持续功率同比例放大——只抬 powerLimit 不够，
      // 高速段真正卡扭矩的是电机曲线本身（powerLimit 容量在常用转速远高于曲线）
      const f=[1,1.04,1.08,1.12][u.p];
      sp.torqueCurve=u.p?base.torqueCurve.map(([rpm,t])=>[rpm,t*f]):base.torqueCurve;
      sp.powerLimit=base.powerLimit*f;
      sp.cruisePower=base.cruisePower*f;
      if(base.burstCapacity!=null)sp.burstCapacity=base.burstCapacity*f;
    }else{
      sp.torqueCurve=u.p?reshapeTorque(base.torqueCurve,u):base.torqueCurve;
      sp.topSpeed=u.p>=3?base.topSpeed*1.06:u.p>=2?base.topSpeed*1.03:base.topSpeed;
      if(base.boostRate){ // 涡轮车 p3：更大的涡轮 + 更迟的泄压下限（310 boostFactor 由 .64 抬到 .72）
        sp.boostRate=u.p>=3?base.boostRate*1.3:base.boostRate;
        if(u.p>=3)sp.boostFloor=.72;else delete sp.boostFloor;
      }
    }
    // —— 轻量化 ——
    sp.mass=Math.round(base.mass*(u.w>=2?.95:u.w>=1?.98:1));
    // —— 制动 ——
    sp.brakeForce=Math.round(base.brakeForce*(u.b>=2?1.18:u.b>=1?1.08:1));
    // 制动热口径（b 档收益的第二半，490 热衰减）：单停是 ABS 轮胎极限口径、原厂已接近上限，持续赛道制动
    // 的热衰减才是街车原厂件的短板——Ferodo DS2500 赛用衬片抬衰减起点（+90°C），Brembo GT 大盘+打孔
    // 再加 35% 热容量。base.brakeFade（拉力车原厂赛用制动，310 已给）永远保留；街道车全零档不写字段，
    // 490 按街道配方兜底——原厂物理逐位不变（零漂移）
    if(u.b||base.brakeFade){
      const bf=base.brakeFade||{on:450,floor:.62,capJ:Math.round(base.mass*11)};
      sp.brakeFade={on:bf.on+(u.b>=2?170:u.b>=1?90:0),floor:Math.min(.98,bf.floor+(u.b>=2?.15:u.b>=1?.08:0)),capJ:Math.round(bf.capJ*(u.b>=2?1.35:1))};
    }else delete sp.brakeFade;
    // —— 差速器：改装写到驱动轴（fwd→前 / rwd→后 / awd→后），其余轴保留出厂设定 ——
    if(u.l){
      const axle=sp.drive==='fwd'?'front':'rear';
      const cfg=u.l>=3?'locked':{preload:u.l>=2?120:60,lock:u.l>=2?.5:.35,coast:u.l>=2?.35:.15};
      const d={};
      if(base.diff)for(const k of['front','rear','centre'])if(base.diff[k])d[k]=base.diff[k];
      d[axle]=cfg;
      sp.diff=d;
    }else sp.diff=base.diff;
  }

  function setupOf(type){return settings.setup[type]||defaultSetup()}
  // 调校指纹（进计划缓存键）：数值变了 460/455 的帧内比对自动触发重算（含轮胎配方与胎宽——它们改 tireGrip；
  // 定位/悬挂细调也进键——束角/外倾/每轴刚度直接改轮胎力与轴荷涌现）
  function setupSig(id){const s=setupOf(id);return s.bias.toFixed(2)+s.migrate.toFixed(2)+s.psi.toFixed(1)+s.tire+s.wF+s.wR+s.susp+s.damp+s.down.toFixed(2)+s.steer.toFixed(2)+s.drive.toFixed(2)
    +s.toeF.toFixed(1)+s.toeR.toFixed(1)+s.camF.toFixed(1)+s.camR.toFixed(1)+s.ride.toFixed(0)+s.suspF.toFixed(2)+s.suspR.toFixed(2)+s.dampF.toFixed(2)+s.dampR.toFixed(2)+s.arbF.toFixed(2)+s.arbR.toFixed(2)+[s.setIdx||0,s.rimStep||0,s.rimF||0,s.rimR||0].join('/')}
  // spec 应用链：改装（315，从出厂快照改写动力/质量/制动/差速）→ 调校（悬挂硬件×setup 乘子）。
  // 悬挂硬件档（s）在 applySetup 里与 setup 乘子一处组合（315 只声明倍率表 SUSP_TIERS）——
  // setupChanged 单独调 applySetup 时不能丢掉硬件档，全部从 SPEC_BASE 重算保证幂等
  function applySpec(type){applyUpgrades(type);applySetup(type)}
  function applySetup(type){
    const sp=CAR_SPECS[type],base=SPEC_BASE[type],g=setupOf(type),{s,b}=upgradeOf(type);
    if(sp.bicycle){installWheels(sp,base,g,false);return}
    installWheels(sp,base,g,b>=2);
    sp.brakeBias=g.bias;
    const ST=base.heavySusp?HEAVY_TIERS:SUSP_TIERS;
    sp.suspK=base.suspK*ST.K[s]*g.susp; // 弹簧 = 出厂 × 避震硬件档 × 调校粗调（防倾杆基准刚度仍按 suspK 比例联动）
    sp.suspD=base.suspD*ST.D[s]*g.damp; // 阻尼 = 出厂 × 避震硬件档 × 调校粗调
    // 绞牙套件替换原厂避震器，短簧保留原厂阻尼曲线。
    if(base.damperKnee)sp.damperKnee=s>=2?0:base.damperKnee;
    sp.travel=(base.travel||.12)*ST.T[s]; // 行程：短簧/赛避震行程更短（缓冲块更早接管）
    if(base.rearTravel!=null)sp.rearTravel=base.rearTravel*ST.T[s];
    // 每轴细调（s2 绞牙解锁，030 合法域；默认 1 时与整轴值逐位一致，490 里 ?? 回退兜住未应用路径）
    sp.suspKF=sp.suspK*g.suspF;sp.suspKR=sp.suspK*g.suspR;
    sp.suspDF=sp.suspD*g.dampF;sp.suspDR=sp.suspD*g.dampR;
    sp.arbF=ST.A[s]*g.arbF;sp.arbR=(s>=3?1:base.arbR??1)*ST.A[s]*g.arbR; // 防倾杆倍率：s3 套件杆径 +15%，细调可再调前后平衡
    // 离地：硬件降车身（s 档自带）+ 细调（ride<0 mm），安装位在 490 抬高 → 车身姿态降低 → 重心真实下移
    sp.rideDrop=Math.min(.04,(s>=3?.024:s>=2?.02:s>=1?.01:0)+Math.max(0,-g.ride)/1000);
    sp.aeroDownforce=base.aeroDownforce*g.down;
    // 四轮定位（度）：束角正=内束、外倾负=负外倾；0 = 原厂名义定位（基线零漂移）。GT 同款恒可调，不设门槛
    sp.toeF=base.toeF+g.toeF;sp.toeR=base.toeR+g.toeR;
    sp.camF=base.camF+g.camF;sp.camR=base.camR+g.camR;
    if(base.frontDrive!=null)sp.frontDrive=clamp(base.frontDrive+g.drive,.2,.62);
  }
  // 悬挂细调的解锁门（GT 同款：换上避震件才解锁对应调整量）：ride 需 s1 短簧，每轴弹簧/阻尼/防倾杆需 s2 绞牙

  return { SPEC_BASE, UPGRADE_CATALOG, SUSP_TIERS, HEAVY_TIERS, UPGRADE_PACKS, upgradeOf, upgradeSig, applyUpgrades, setupOf, setupSig, applySpec, applySetup };
}
