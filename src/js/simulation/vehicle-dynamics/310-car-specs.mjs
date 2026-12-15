import { lerp, clamp, damp, smooth } from '../math.mjs';
import {factoryWheel, wheelSets, wheelChange, rimChoices, rimStyles, rimDesigns, wheelFace} from './wheel-fitment.mjs';

export function createPowertrain(context){
  // ---------- 车型规格与动力总成 ----------
  // —— 原型车对照表（改参数前先读：每台车“像谁”，哪些数值是游戏化标定）——
  //   c6z06   Chevrolet Corvette C6 Z06（LS7 7.0L V8，505 hp/637 N·m，1421 kg，6MT，275/325 ZR18/ZR19）。
  //   f458italia / f458speciale：Ferrari 458 Italia / Speciale（F136 4.5L V8，7DCT）。
  //   a3rally Audi A3 Sportback 拉力版（《飞驰人生3》电影车）：EA888 2.0T 强化，375 PS/500 N·m、6 速序列式；车重按 R5 量级估。
  //   e90     BMW E90 335i M-sport（N54B30 3.0T 双涡轮，225 kW/400 N·m，6AT ZF 6HP19）。
  //   m3g80   BMW M3 Competition（G80，S58B30T0 3.0T 双涡轮，375 kW/510 PS/650 N·m，8AT，1730 kg）。
  //   taycan  Porsche Taycan（双电机四驱）；760 kW/1100 N·m/1960 kg 为通用化设定，不对应单一 Turbo/Turbo S/Turbo GT。
  //   broncoraptor Ford Bronco Raptor（3.0L EcoBoost V6 双涡轮，424 PS/596 N·m 原厂动力），质量/轮胎配方/极速为游戏越野化。
  //   wrxsti  Subaru Impreza WRX STI（VA 代 EJ257 2.5T，原厂 305 hp/393 N·m）；质量 1370 kg 为游戏化标定（原厂约 1530 kg）。
  //   ek9     Honda Civic Type R（EK9，B16B 1.6L 自吸，185 PS/160 N·m）。
  //   s2000   Honda S2000（AP1，日规 1999，F20C 2.0L 自吸，250 PS/22.2 kgf·m）。
  //   na8     Mazda Roadster（NA8C，1993 日规 S Special，BP-ZE 1.8L，130 PS/16 kgf·m）。
  //   gryaris Toyota GR Yaris（2020 欧规 Circuit Pack，G16E-GTS 1.6T，6MT）。
  //   gr86    Toyota GR86（2022 欧规，FA24 2.4L 自吸，6MT）。
  // 车身造型见 body-shapes.mjs 各条目的“原型参考”；引擎音效参考见 474-audio.js。数值来源：厂商资料 / Wikipedia 车型条目；
  // 标 [估计] 的为仿真标定。车身与动力总成参考对象不一致时，按本表分别记录两套参考。
  // 原型的机器可读版（说明文档/车库 UI 直接读这里；详细口径仍看各车条目的 // 原型： 注释）：
  const CAR_PROTO={
    c6z06:'雪佛兰 Corvette C6 Z06（LS7 7.0L V8，505 hp / 1421 kg）',
    f458italia:'法拉利 458 Italia（F136 4.5L V8，570 PS）',
    f458speciale:'法拉利 458 Speciale（605 PS / 1395 kg 赛道版）',
    a3rally:'奥迪 A3 Sportback 拉力版（《飞驰人生3》电影车，EA888 2.0T 强化 · R5 量级）',
    e90:'宝马 335i M-sport（E90，18 英寸星形十五辐，N54B30 3.0T 双涡轮直六，306 PS）',
    m3g80:'宝马 M3 Competition（G80，S58B30T0，510 PS / 1730 kg）',
    x6mf96:'宝马 X6 M Competition（F96 LCI，S68 4.4T V8，625 PS / 750 N·m）',
    taycan:'保时捷 Taycan（双电机四驱；760 kW / 1960 kg 为通用化标定，不对应单一版本）',
    broncoraptor:'福特 Bronco Raptor（3.0L EcoBoost V6 双涡轮，424 PS，质量/轮胎配方为越野化标定）',
    wrxsti:'斯巴鲁 WRX STI（VA 代 EJ257 2.5T，305 hp；质量为游戏化标定）',
    ek9:'本田思域 Type R（EK9，B16B 1.6L 自吸，185 PS）',
    s2000:'本田 S2000（AP1 1999，F20C 2.0L 自吸，250 PS）',
    na8:'马自达 Roadster（NA8C 1993 日规 S Special，BP-ZE 1.8L，130 PS）',
    gryaris:'丰田 GR Yaris（2020 欧规 Circuit Pack，G16E-GTS 1.6T 三缸）',
    gr86:'丰田 GR86（2022 欧规，FA24 2.4L 水平对置，234 PS）',
    sedan05:'丰田 Corolla（2005 日规 1.8 Luxel，ZZE122）',
    pickup15:'丰田 Hilux（2015 澳规 SR5，双排座 2.8T）',
    van20:'丰田 HiAce（2020，2.8T）',
    hybrid12:'丰田 Aqua（2012，1.5L 混动）',
    liftback10:'丰田 Prius（2010，1.8L 混动）',
    city13:'铃木 Swift（2013）',
    utility16:'丰田 RAV4（2016 美规 LE 2.5 AWD，17 英寸）',
    gt93:'丰田 Supra RZ（1993 日规 JZA80，6MT）',
    tour01:'丰田 Mark II iR-V（JZX110）',
    sport95:'日产 Skyline GT-R（R33）',
    saloon03:'梅赛德斯-奔驰 E55 AMG（W211，美规 2005 四门版）',
    f45tourer:'宝马 218i Active Tourer（F45，B38 1.5T 三缸前驱自动版，136 PS / 1445 kg）',
    campervan:'梅赛德斯-奔驰 Sprinter 519CDI（Br.907 L4 底盘，Maui/Britz 新西兰租赁房车，OM654 1.9L 四缸双涡轮柴油）',
    bus:'亚历山大·丹尼士 Enviro200 MMC（10.2 m 双门低地板，Cummins B6.7，新西兰 AT Metro / Metlink 主力）',
    logtruck:'肯沃斯 T409SAR 8x4 刚体原木运输车（Paccar MX-13，新西兰林区干线）',
    stocktruck:'肯沃斯 T610 8x4 刚体运畜车（三层牲畜栏，Paccar MX-13）',
    milktruck:'斯堪尼亚 P360 8x4 刚体奶罐车（DC09 五缸，Fonterra 收奶班次）',
    containertruck:'肯沃斯 T610 6x4 刚体集装箱运输车（20 ft 骨架托架，港口穿梭与 SH1 干线）',
    tractor:'麦赛弗格森 MF 6714S（Dyna-4，农场平板拖斗组合）',
  };
  const REF_MASS=1280;
  // name / tag 是游戏界面代称，原型名称保留在 CAR_PROTO 和注释中。
  const CAR_SPECS={
    c6z06:{
      id:'c6z06',name:'大排量 V8 跑车 · 自然吸气后驱',tag:'V8 跑车',cyl:8,drive:'rwd',
      // 原型：Chevrolet Corvette C6 Z06（LS7 7.0L V8，505 hp/637 N·m，1421 kg，6MT，275/325）
      paintColor:0x265d96,caliperColor:0xe5392e,rideLift:0,
      wheelbase:2.685,bodyLength:4.46,mass:1421,brakeForce:27000,cgHeight:.44,wheelR:.332,maxSteer:.55,wdF:.51,bal:.03,tw:1.6005,axleTracks:[1.613,1.588],rollF:.5, // 满舵 31.5°：GT3 量级 30-33° [规格]
      // 后驱跑车后轮更宽（325 对 275）：起步牵引力收益由通用公式 tyreDriveFac（胎宽比 ^0.8）给出
      diff:{rear:{preload:60,lock:.18,coast:.08}}, // C6 Z06：后桥限滑差速器（Torsen 量级偏置）
      tyreW:[275,325],tyreProfile:[[35,18],[30,19]],
      maxRpm:7000,redline:7000,shiftUp:6900,shiftDn:3000,idleRpm:800,launchRpm:2500,pedalRate:9,shiftTime:.12,
      // 7.0L LS7 小缸体 V8：505 hp @6300，470 lb-ft @4800。
      gears:[2.66,1.78,1.30,1.00,.74,.50],final:3.42,
      torqueCurve:[[800,420],[1500,540],[2500,610],[3500,630],[4800,637],[5800,610],[6300,570],[6800,500],[7000,450]],
      topSpeed:318/3.6,aeroDownforce:.00005,aeroDrag:.00031,
      // 原厂装车：夏季性能胎（抓地口径对应 Z06 原厂 1.05–1.10g 的稳态峰值）
      tire:7,
      // 悬挂 [估计]：Z06 赛道级偏频 3.05 Hz（按 1421 kg 每角 355 kg：k≈355·(2π·3.05)²≈130 N/mm），ζ=.5；行程 .10 m
      suspK:130000,suspD:6400,travel:.10
    },
    f458italia:{
      id:'f458italia',name:'中置 V8 超跑 · 自然吸气后驱',tag:'V8 超跑',cyl:8,drive:'rwd',
      paintColor:0xc8201d,caliperColor:0xf5c542,rideLift:0,
      wheelbase:2.65,bodyLength:4.527,mass:1485,brakeForce:30000,cgHeight:.45,wheelR:.335,maxSteer:.55,wdF:.42,bal:.03,tw:1.639,axleTracks:[1.672,1.606],rollF:.5,
      diff:{rear:{preload:100,lock:.25,coast:.12}},
      tyreW:[235,295],tyreProfile:[[35,20],[35,20]],
      maxRpm:9000,redline:9000,shiftUp:8900,shiftDn:3500,idleRpm:900,launchRpm:3500,pedalRate:20,shiftTime:.05,
      gears:[3.08,2.19,1.63,1.29,1.03,.84,.69],final:5.14,
      // 原厂 570 PS @9000、540 N·m @6000，3250 rpm 已有约八成峰值扭矩。其余节点为拟合。
      torqueCurve:[[900,165],[2000,315],[3250,432],[4500,485],[6000,540],[7500,509],[8500,465],[9000,445],[9100,415]],
      topSpeed:325/3.6,aeroDownforce:.00039,aeroDrag:.00028,
      // 原厂装车：夏季性能胎
      tire:7,
      // 固定等效阻尼，和 V8 赛道版 拉开街道悬挂与赛道调校的差异。
      suspK:95000,suspD:5900,travel:.11
    },
    f458speciale:{
      id:'f458speciale',name:'V8 赛道版 · 自然吸气后驱',tag:'V8 赛道版',cyl:8,drive:'rwd',
      // F136 4.5L V8，605 PS/445 kW @9000，540 N·m @6000，1395 kg，7DCT。
      paintColor:0xd9231f,caliperColor:0xf5c542,rideLift:0,
      wheelbase:2.65,bodyLength:4.571,mass:1395,brakeForce:30000,cgHeight:.43,wheelR:.335,maxSteer:.55,wdF:.42,bal:.03,tw:1.6555,axleTracks:[1.679,1.632],rollF:.5,
      diff:{rear:{preload:100,lock:.25,coast:.12}}, // E-Diff 电控限滑；起步牵引由 305/245 胎宽比经 tyreDriveFac 给出
      tyreW:[245,305],tyreProfile:[[35,20],[30,20]],
      maxRpm:9000,redline:9000,shiftUp:8900,shiftDn:3500,idleRpm:900,launchRpm:3500,pedalRate:20,shiftTime:.04,
      // 4.5L 平面曲轴 V8：445 kW @9000，540 N·m @6000。
      gears:[3.08,2.19,1.63,1.29,1.03,.84,.69],final:5.14,
      torqueCurve:[[900,165],[2000,310],[3000,395],[4500,485],[6000,540],[7500,525],[8500,495],[9000,472],[9100,440]],
      topSpeed:325/3.6,aeroDownforce:.00055,aeroDrag:.00028,
      // 原厂装车：半热熔赛道胎（Corsa 量级，干地抓地明显高于街胎）
      tire:7,
      // 悬挂 [估计]：赛道化偏频 3.0 Hz（k≈320·355≈114 N/mm），ζ=.5；行程 .10 m
      suspK:120000,suspD:6200,travel:.10
    },
    a3rally:{
      id:'a3rally',name:'拉力钢炮 · 涡轮增压四驱',tag:'拉力钢炮',cyl:4,drive:'awd',
      paintColor:0xf2f4f7,accentColor:0xd92626,caliperColor:0xe5392e,rideLift:0,
      // 原型：Audi A3 Sportback 拉力版（《飞驰人生3》电影车，懂车帝/新浪实车拆解口径）：
      // EA888 2.0T 深度强化（锻造活塞 + 赛用大涡轮）、500+ N·m / 300–380 匹（取 375 PS 档）、
      // 6 速序列式（换挡 0.05 s）、Ohlins WRC 级避震（行程 200+ mm）、AP Racing 六活塞 + 碳陶、
      // 报道宽度 1820→1970 mm（接近量产车外宽，比赛车轮心距未公布）；车重官方未公布（拆空内饰 + 聚碳酸酯车窗 + 碳纤维宽体），按 R5 量级取 1230 kg
      wheelbase:2.636,bodyLength:4.343,mass:1230,brakeForce:21500,brakeFade:{on:620,floor:.93,capJ:18500},cgHeight:.50,wheelR:.355,maxSteer:.78,wdF:.50,bal:.06,tw:1.74,axleTracks:[1.740,1.740],rollF:.46, // 满舵 44.7°：WRC 发卡刚需 40-45° [规格]
      // 制动热口径：AP Racing 六活塞 + 碳陶盘原厂即赛用级（拉力车无街道配方参照，规格按拉力赛口径浮动）
      maxRpm:7600,redline:7400,shiftUp:7200,shiftDn:3850,idleRpm:950,launchRpm:3800,pedalRate:13,shiftTime:.05,boostRate:9,frontDrive:.50,
      gears:[3.0,2.2,1.7,1.35,1.10,.90],final:4.5,
      // 拉力：前/后桥多片离合式 LSD + 中央离合式（给油时接近锁止的 50:50）
      diff:{front:{preload:60,lock:.25,coast:.25},rear:{preload:100,lock:.3,coast:.3},centre:{preload:60,lock:.35,coast:.15}},
      tyreW:[205,205],tyreProfile:[[65,15],[65,15]], // 量产 A3 轴距 2636 mm。电影车轮胎和轮距为估计，1970 mm 宽体每侧留约 12 mm。
      // EA888 2.0T 赛用大涡轮：起压晚、中段扭矩墙。4500 达 500 N·m，6500 达 375 PS
      torqueCurve:[[950,100],[2200,220],[3500,400],[4500,500],[5500,475],[6500,405],[7400,330],[7600,310]],
      topSpeed:55,aeroDownforce:.00018,aeroDrag:.00048,
      // 原厂装车：拉力碎石/雪胎（松散面咬合、柏油吃块状花纹的亏）
      tire:12,
      // 悬挂 [估计]：拉力长行程软弹簧，偏频 1.8 Hz（k=307.5·128≈39 N/mm），ζ=.45（≈3.1 kN·s/m）；行程 .16 m
      suspK:39000,suspD:3100,travel:.16
    },
    e90:{
      id:'e90',name:'六缸轿车 · 涡轮增压后驱',tag:'六缸轿车',cyl:6,drive:'rwd',
      paintColor:0x70828f,caliperColor:0xd8a63c,rideLift:.015,
      // 原型：BMW E90 335i M-sport（N54B30 3.0L 双涡轮直六，225 kW/306 PS @5800，400 N·m @1300–5000，欧规整备 1610 kg / 自排约 1615 kg）。
      // 6 速自动（ZF 6HP19）为主配置，0–100 5.4–5.6 s，电子限速 250 km/h。
      wheelbase:2.76,bodyLength:4.520,mass:1615,brakeForce:29000,cgHeight:.48,wheelR:.318,maxSteer:.64,wdF:.52,bal:.04,tw:1.5065,axleTracks:[1.500,1.513],rollF:.56,
      // M-sport 选用 18 英寸 星形十五辐，前 8J 配 225/40 R18、后 8.5J 配 255/35 R18。
      // 335i 原厂为开式后桥差速器（DSC 用制动做电子限滑，不带机械 LSD）；diff 缺省 = 开式。
      // 若按 BMW Performance LSD 选装件，可填 {rear:{preload:40,lock:.2,coast:.12}}
      tyreW:[225,255],tyreProfile:[[40,18],[35,18]],
      maxRpm:7100,redline:7000,shiftUp:6900,shiftDn:2800,idleRpm:850,launchRpm:2500,pedalRate:11,shiftTime:.15,boostRate:7.5,
      // 6AT 齿比 4.17/2.34/1.52/1.14/0.87/0.69、主减速 3.46；6MT 为 4.06/2.40/1.58/1.19/1.00/0.87、主减速 3.08
      gears:[4.17,2.34,1.52,1.14,.87,.69],final:3.46,
      // N54：1300–5000 rpm 平台 400 N·m，5800 rpm 达到 225 kW（370 N·m），7000 rpm 断油
      torqueCurve:[[850,200],[1300,400],[5000,400],[5800,370],[6200,345],[6600,320],[7000,295]],
      topSpeed:250/3.6,aeroDownforce:.00008,aeroDrag:.00031,
      // 原厂装车：全天候旅行胎（湿地/松散面不吃亏，干地抓地平庸）
      tire:6,
      // 悬挂 [估计]：街道轿跑，偏频 2.0 Hz（k=432.5·158≈68 N/mm），ζ=.45（≈4.9 kN·s/m）；行程 .11 m
      suspK:68000,suspD:4900,travel:.11
    },
    m3g80:{
      id:'m3g80',name:'高性能四门 · 双涡轮后驱',tag:'高性能四门',cyl:6,drive:'rwd',
      // 原型：BMW M3 Competition（G80，S58B30T0 3.0T 双涡轮，375 kW/510 PS @6250，650 N·m @2750–5500，8AT，1730 kg）
      paintColor:0x2f6b4f,caliperColor:0xe5392e,rideLift:.01,
      wheelbase:2.857,bodyLength:4.794,mass:1730,brakeForce:33000,cgHeight:.47,wheelR:.339,maxSteer:.62,wdF:.52,bal:.04,tw:1.611,axleTracks:[1.617,1.605],rollF:.55,
      // 275/35R19 前 · 285/30R20 后（M3 Competition 原厂）；起步牵引由 285/275 胎宽比经 tyreDriveFac 给出，
      // M 差速器把扭矩送到有附着一侧的等效增益并入 diff.lock [估计]
      // 电控 M 差速器（多片离合式，锁止率可变；重载出弯接近全锁——M3 出弯牵引的真正来源，真实件量级）
      diff:{rear:{preload:150,lock:.5,coast:.2}},
      tyreW:[275,285],tyreProfile:[[35,19],[30,20]],
      maxRpm:7200,redline:7000,shiftUp:7000,shiftDn:3100,idleRpm:850,launchRpm:3000,pedalRate:12,shiftTime:.12,boostRate:8.5,
      // 8 速 M Steptronic（ZF 8HP）：5.00/3.20/2.143/1.72/1.313/1.00/.823/.640，主减速 3.154
      gears:[5.00,3.20,2.143,1.72,1.313,1.00,.823,.640],final:3.154,
      // S58：650 N·m @2750–5500，510 PS @6250（573 N·m），7200 rpm 红线
      torqueCurve:[[850,260],[1500,480],[2750,650],[5500,650],[6250,573],[6800,520],[7200,470]],
      topSpeed:290/3.6,aeroDownforce:.00015,aeroDrag:.00033, // M Driver's Package 290 km/h；标准电子限速 250
      // 原厂装车：夏季性能胎
      tire:7,
      // 悬挂 [估计]：M 自适应阻尼，偏频约 2.1 Hz，ζ=.5（≈5.6 kN·s/m）；行程 .10 m
      suspK:78000,suspD:5600,travel:.10
    },
    x6mf96:{
      id:'x6mf96',name:'高性能溜背 SUV · 4.4L V8 双涡轮四驱',tag:'V8 溜背 SUV',cyl:8,drive:'awd',
      // BMW F96 LCI 欧规：DIN 整备质量 2370 kg（EU 含 75 kg 驾驶员为 2445 kg）；原厂限速 250 km/h。
      // 4.395 L V8：460 kW @6000 rpm，750 N·m @1800–5800 rpm。48V 助力并入动力响应。
      // 扭矩平台之外的曲线、重心、扭矩分配、制动和悬挂为游戏标定。
      paintColor:0x97a3a7,caliperColor:0xb7252d,rideLift:0,
      wheelbase:2.972,bodyLength:4.948,mass:2370,brakeForce:48000,cgHeight:.66,wheelR:.366,maxSteer:.55,wdF:.53,bal:.04,tw:1.6935,axleTracks:[1.699,1.688],rollF:.54,
      frontDrive:.38,diff:{centre:{preload:100,lock:.38,coast:.10},rear:{preload:145,lock:.45,coast:.16}},
      // 原厂前 295/35ZR21、后 315/30ZR22；名义外径 739.9 / 747.8 mm，用于绘制车轮与轮拱。
      tyreW:[295,315],tyreProfile:[[35,21],[30,22]],tire:5,
      maxRpm:7200,redline:7000,shiftUp:6750,shiftDn:2850,idleRpm:680,launchRpm:2900,pedalRate:10,shiftTime:.13,boostRate:8,
      gears:[5.501,3.520,2.200,1.720,1.301,1,.833,.640],final:3.154,reverseRatio:4.543*3.154,
      torqueCurve:[[680,235],[1200,465],[1550,635],[1800,750],[5800,750],[6000,732],[6500,668],[7000,600],[7200,550]],
      topSpeed:250/3.6,speedLimiterFade:.16,aeroDownforce:0,aeroDrag:.00039,
      suspK:79000,suspD:5700,travel:.135
    },
    taycan:{
      id:'taycan',name:'纯电四驱车 · 双电机',tag:'纯电四驱',cyl:0,electric:true,drive:'awd',
      // 原型：Porsche Taycan（双电机四驱，按 Turbo GT 原厂输出标定，见下扭矩曲线注释）
      paintColor:0xeef4f8,caliperColor:0x22d3ee,rideLift:0,
      wheelbase:2.900,bodyLength:4.963,mass:1960,brakeForce:34000,cgHeight:.42,wheelR:.355,maxSteer:.62,wdF:.49,bal:.04,tw:1.6725,axleTracks:[1.690,1.655],rollF:.52, // 满舵 35.5°：街跑 33-37° [规格]
      maxRpm:18500,redline:18000,idleRpm:0,pedalRate:25,regenBrake:2.8,frontDrive:.45,powerLimit:760000,cruisePower:580000,burstCapacity:900000,
      gears:[1],final:7.56,
      // 双电机各驱一轴，无机械中央耦合：扭矩分配随轴荷（centre:'motors'）；后桥多片离合式 LSD，前桥开式（电子限滑）
      diff:{rear:{preload:100,lock:.25,coast:.12},centre:'motors'},
      tyreW:[265,305],tyreProfile:[[35,21],[30,21]],
      // 原型：Porsche Taycan（双电机四驱）；按 Turbo GT 原厂输出标定：760 kW 攻击模式 /
      // 580 kW 持续（powerLimit/cruisePower 即这两档）、1340 N·m 峰值扭矩。曲线按电动车真实形态：
      // 低转恒扭矩 1340 N·m，5400 rpm 触及 760 kW 后沿恒功率双曲线走，11000 rpm 以后再降额
      torqueCurve:[[500,1340],[5400,1340],[6500,1116],[8500,854],[11000,660],[13500,537],[15500,450],[18000,340],[18500,310]],
      topSpeed:84,aeroDownforce:.00036,aeroDrag:.00024,
      // 原厂装车：半热熔赛道胎（对照原型实测：Taycan Turbo GT 滑胎台 ~1.2 g，Cup 2 口径）
      tire:7,
      // 悬挂 [估计]：电动车重簧载，偏频 2.2 Hz（k=490·191≈94 N/mm），ζ=.5（≈6.8 kN·s/m）；行程 .10 m
      suspK:94000,suspD:6800,travel:.10
    },
    broncoraptor:{
      id:'broncoraptor',name:'重型越野车 · 双涡轮四驱',tag:'重型越野',cyl:6,drive:'awd',
      paintColor:0xc9963b,accentColor:0x22262b,caliperColor:0xf59e0b,rideLift:.075,
      wheelbase:2.9591,bodyLength:4.8514,mass:2180,brakeForce:31500,cgHeight:.68,wheelR:.395,maxSteer:.72,wdF:.55,bal:.07,tw:1.86436,axleTracks:[1.85928,1.86944],rollF:.58, // 满舵 41.3°：越野 40°+ [规格]
      maxRpm:6850,redline:6650,shiftUp:6350,shiftDn:2900,idleRpm:800,launchRpm:2300,pedalRate:8,shiftTime:.22,boostRate:4,frontDrive:.46,
      gears:[4.70,2.99,2.15,1.77,1.52,1.28,1,.85,.69,.64],final:4.27,
      // 越野：后桥差速锁（咬死）+ 中央离合式，前桥开式留给转向
      diff:{rear:'locked',centre:{preload:150,lock:.4,coast:.3}},
      tyreW:[317.5,317.5],tyreProfile:[[null,17],[null,17]],tyreDiameter:36.5*.0254, // 37×12.50R17，原配 KO2 外径 36.5 in。
      // 原型：Ford Bronco（3.0L EcoBoost V6 双涡轮）；动力按 Raptor 原厂标定：
      // 440 lb-ft @3500、418 hp @5750（Ford 官方转速点），中间段按双涡轮 V6 的典型形态拟合；
      // 质量/轮胎配方/极速为游戏越野化
      torqueCurve:[[800,135],[1500,260],[2400,455],[3500,597],[4500,597],[5100,566],[5750,518],[6100,478],[6650,410],[6850,370]],
      topSpeed:57,aeroDownforce:.00012,aeroDrag:.00056,
      // 原厂装车：全地形胎（KO2 量级：松散面咬合，柏油抓地平庸）
      tire:10,
      // 悬挂 [估计]：重型越野最长行程最软，偏频 1.5 Hz（k=545·89≈48 N/mm），ζ=.5（≈5.1 kN·s/m）；行程 .18 m
      suspK:48000,suspD:5100,travel:.18
    },
    wrxsti:{
      id:'wrxsti',name:'四驱拉力轿车 · 涡轮增压',tag:'四驱拉力',cyl:4,drive:'awd',
      // 原型：Subaru Impreza WRX STI（VA 代 EJ257 2.5T）；原厂动力标定：
      // 290 lb-ft @4000、305 hp @6000（=362 N·m @6000，EJ257 的宽平台特性——4000–6000 扭矩只掉 8%），
      // 红线 6700（旧 7500 超出 EJ257 原厂断油）；中间段按 EJ257 马力机图的形态拟合。
      // 质量 1370 kg 为游戏化标定（原厂约 1530 kg）
      paintColor:0x255fb8,rideLift:.015,
      wheelbase:2.650,bodyLength:4.595,mass:1370,brakeForce:23000,cgHeight:.49,wheelR:.351,maxSteer:.70,wdF:.58,bal:.05,tw:1.535,axleTracks:[1.530,1.540],rollF:.53,
      maxRpm:6800,redline:6700,shiftUp:6500,shiftDn:3450,idleRpm:900,launchRpm:3600,pedalRate:11,shiftTime:.14,boostRate:7,frontDrive:.41,
      gears:[3.64,2.38,1.76,1.35,1.06,.84],final:4.44,
      // 水平对置拉力：前/后桥螺旋齿轮式 LSD（扭矩偏比 ≈2.3 / 3.0）+ 中央电控离合式
      diff:{front:{preload:40,lock:.2,coast:.2},rear:{preload:50,lock:.25,coast:.25},centre:{preload:40,lock:.35,coast:.1}},
      tyreW:[245,245],tyreProfile:[[40,18],[40,18]],
      torqueCurve:[[900,110],[2000,250],[2800,340],[4000,393],[5000,385],[5500,375],[6000,362],[6500,320],[6700,300]],
      topSpeed:62,aeroDownforce:.00017,aeroDrag:.00043,
      // 原厂装车：冬季性能胎（雪地/冰面保持抓地，干地正常）
      tire:11,
      suspK:45000,suspD:3500,travel:.15
    },
    ek9:{
      id:'ek9',name:'前驱掀背车 · 自然吸气',tag:'前驱掀背',cyl:4,drive:'fwd',
      // 原型：Honda Civic Type R（EK9，B16B 1.6L 自吸，185 PS/160 N·m）
      // 厂方口径：185 PS (136 kW) @8200、16.0 kgf·m (157~160 N·m) @7500、断油 8600（红线 8400）。
      // 8200 处扭矩=136000×9.549/8200=158.4；旧曲线峰扭 164 与断油顶到 9250 都超出真实机（+2.5%/+7.5% 越限），勘误回厂方曲线。
      paintColor:0xf3efe3,rideLift:0,
      wheelbase:2.62,bodyLength:4.180,mass:1070,brakeForce:16500,cgHeight:.46,wheelR:.293,maxSteer:.65,wdF:.63,bal:.06,tw:1.48,axleTracks:[1.480,1.480],rollF:.57,
      maxRpm:8700,redline:8600,shiftUp:8400,shiftDn:4200,idleRpm:900,launchRpm:4900,pedalRate:13,shiftTime:.17,
      gears:[3.23,2.105,1.458,1.107,.848],final:4.4,
      // 前驱掀背：前桥螺旋齿轮式 LSD（Type R 标配，扭矩偏比 ≈2.6）
      diff:{front:{preload:40,lock:.22,coast:.22}},
      tyreW:[195,195],tyreProfile:[[55,15],[55,15]],
      torqueCurve:[[900,72],[2500,107],[4200,130],[5800,140],[6900,152],[7500,160],[8200,158.4],[8600,146],[8700,138]],
      topSpeed:63,aeroDownforce:.00010,aeroDrag:.00030,
      // 原厂装车：全天候旅行胎
      tire:6,
      suspK:50500,suspD:3250,travel:.115
    },
    s2000:{
      id:'s2000',name:'高转双座敞篷 · 后驱',tag:'高转敞篷',cyl:4,drive:'rwd',
      paintColor:0xe8b735,caliperColor:0x818890,
      // 原型：Honda S2000（AP1，日规 1999，F20C 2.0L 自吸，250 PS/22.2 kgf·m）
      // Honda 1999.04 Fact Book：GH-AP1 无导航版，前后 50:50，205/55R16 · 225/50R16。
      wheelbase:2.4,bodyLength:4.135,mass:1240,cgHeight:.46,wheelR:.316,wdF:.5,tw:1.49,axleTracks:[1.470,1.510],
      brakeForce:17500,brakeBias:.62,maxSteer:.49,rollF:.48,bal:.04,
      tyreW:[205,225],tyreProfile:[[55,16],[50,16]],
      diff:{rear:{preload:0,lock:.25,coast:.12}}, // 齿轮式限滑；扭矩偏比为仿真估计
      maxRpm:9000,redline:8800,shiftUp:8750,shiftDn:4950,idleRpm:900,launchRpm:4300,pedalRate:10,shiftTime:.25,
      gears:[3.133,2.045,1.481,1.161,.970,.810],final:4.1*1.16, // 主减速 4.10 × 二级传动 1.160
      // 日规 F20C：22.2 kgf·m / 7500 rpm，250 PS / 8300 rpm，红线 8800（断油约 9000）；其余扭矩点按 VTEC 特性拟合。
      torqueCurve:[[900,78],[2000,136],[3500,161],[5000,177],[5850,184],[6200,199],[7500,217.7],[8300,211.55],[8800,195.3],[9000,186]],
      topSpeed:180/3.6,speedLimiterFade:.15,aeroDownforce:0,aeroDrag:.00038, // 日规原厂 ECU 断油
      // 原厂装车：90 年代运动街胎（窄胎、旧配方：干地抓地平庸）
      tire:9,
      // 每角等效轮上刚度、阻尼、悬挂总压缩行程，以及重心、制动和气动等为仿真估计。
      suspK:30500,suspD:2850,travel:.185
    },
    na8:{
      id:'na8',name:'翻灯轻型敞篷 · 后驱',tag:'翻灯敞篷',cyl:4,drive:'rwd',
      paintColor:0xd33f34,caliperColor:0x818890,
      // 原型：Mazda Roadster（NA8C，1993 日规 S Special，BP-ZE 1.8L，130 PS/16 kgf·m）
      // 1993.09 日规 E-NA8C S Special 五速，BP-ZE (RS)，185/60R14 82H 四轮等宽。
      wheelbase:2.265,bodyLength:3.955,mass:990,cgHeight:.47,wheelR:.289,wdF:.52,tw:1.4125,axleTracks:[1.405,1.420],
      brakeForce:14500,brakeBias:.62,maxSteer:.59,rollF:.66,bal:.05, // 单轨等效舵角参考原厂 4.6 m 转弯半径
      tyreW:[185,185],tyreProfile:[[60,14],[60,14]],
      diff:{rear:{preload:0,lock:.21,coast:.10}},
      maxRpm:7200,redline:7000,shiftUp:6990,shiftDn:3600,idleRpm:850,launchRpm:4200,pedalRate:9,shiftTime:.29,
      gears:[3.136,1.888,1.330,1,.814],final:4.1,
      // 16.0 kgf·m / 4500 rpm，130 PS / 6500 rpm；其余扭矩点为拟合。
      torqueCurve:[[850,65],[1800,101],[2700,122],[3700,143],[4500,156.9],[5000,155],[5700,149],[6500,140.45],[7000,119],[7200,108]],
      topSpeed:190/3.6,speedLimiter:false,aeroDownforce:0,aeroDrag:.000353, // 早期 NA8C 的平路极速由可用动力和阻力决定
      // 185/60R14 82H 原厂经济街胎只有 ~0.88 g 横向（台架实测 latG120 0.884 = 真 NA8 街胎水平）；按现代
      // 高性能街胎/赛道日口径换胎（车库选配方，允许换胎不改车）：半热熔 → latG120 ~1.03 g，与 Spec Miata 级热熔胎一致
      tire:8,
      suspK:18500,suspD:2050,travel:.235
    },
    gryaris:{
      id:'gryaris',name:'三缸钢炮 · 1.6T 涡轮四驱',tag:'三缸钢炮',cyl:3,drive:'awd',
      // 原型：Toyota GR Yaris（2020 欧规 Circuit Pack，G16E-GTS 1.6T 三缸涡轮，6MT）
      paintColor:0xf2eee6,caliperColor:0xcd2725,rideLift:0,
      wheelbase:2.56,bodyLength:3.995,mass:1280,brakeForce:22500,cgHeight:.51,wheelR:.3186,maxSteer:.57,wdF:.60,bal:.05,tw:1.554,axleTracks:[1.536,1.572],rollF:.57,
      tyreW:[225,225],tyreProfile:[[40,18],[40,18]],
      // Circuit Pack 的双 Torsen 与 GR-FOUR 多片离合器。默认 Normal 60:40，锁止参数为仿真标定。
      frontDrive:.60,diff:{front:{preload:0,lock:.23,coast:.06},rear:{preload:0,lock:.27,coast:.08},centre:{preload:20,lock:.22,coast:.08}},
      handbrakeDecouplesRear:true,
      maxRpm:7200,redline:7100,shiftUp:7075,shiftDn:2950,idleRpm:850,launchRpm:3000,pedalRate:10,shiftTime:.47,boostRate:5,
      gears:[3.538,2.238,1.535,1.162,1.081,.902],final:3.941,highFinal:{from:5,ratio:3.350},reverseRatio:3.831*3.350,
      // 丰田欧规 192 kW @6500，360 N·m @3000–4600；其余曲线采样点为拟合。
      torqueCurve:[[850,90],[1500,155],[2000,232],[2500,307],[3000,360],[4600,360],[5200,337],[5800,310],[6500,282.07],[6900,252],[7200,225]],
      topSpeed:230/3.6,speedLimiterFade:.12,aeroDownforce:0,aeroDrag:.000349,
      // 原厂装车：夏季性能胎
      tire:7,
      suspK:39000,suspD:3400,travel:.14
    },
    gr86:{
      id:'gr86',name:'水平对置轿跑 · 2.4L 自吸后驱',tag:'水平对置轿跑',cyl:4,drive:'rwd',
      // 原型：Toyota GR86（2022 欧规，FA24 2.4L 水平对置自吸，6MT）
      paintColor:0xca242b,caliperColor:0x9b9fa4,rideLift:0,
      wheelbase:2.575,bodyLength:4.265,mass:1276,brakeForce:20800,cgHeight:.46,wheelR:.3146,maxSteer:.56,wdF:.53,bal:.04,tw:1.535,axleTracks:[1.520,1.550],rollF:.54,
      tyreW:[215,215],tyreProfile:[[40,18],[40,18]],
      diff:{rear:{preload:0,lock:.24,coast:.08}},
      maxRpm:7550,redline:7500,shiftUp:7460,shiftDn:3250,idleRpm:750,launchRpm:3700,pedalRate:12,shiftTime:.13,
      gears:[3.626,2.189,1.541,1.213,1,.767],final:4.100,reverseRatio:3.438*4.100,
      // 丰田欧规 172 kW @7000，250 N·m @3700；其余曲线采样点为拟合。
      torqueCurve:[[750,77],[1500,164],[2200,205],[3000,237],[3700,250],[4600,237],[5400,240],[6400,244],[7000,234.64],[7300,220],[7500,199],[7550,192]],
      topSpeed:226/3.6,speedLimiter:false,aeroDownforce:0,aeroDrag:.000363,
      // 原厂装车：夏季性能胎
      tire:5,
      suspK:34000,suspD:3100,travel:.13
    },
    // Street fleet. Torque samples, suspension and weight distribution are gameplay estimates.
    // Hybrids use combined torque curves and close virtual ratios for the power split.
    // 原型参考：Toyota Aqua 2012
    hybrid12:{
      id:'hybrid12',name:'混动小车 · 1.5L 前驱',tag:'混动小车',cyl:4,drive:'fwd',
      paintColor:0x42bed0,caliperColor:0x73787a,rideLift:0,
      wheelbase:2.55,bodyLength:3.995,mass:1080,brakeForce:13700,cgHeight:.48,wheelR:.302,maxSteer:.58,wdF:.6,bal:.04,tw:1.4775,axleTracks:[1.480,1.475],rollF:.61,
      tyreW:[175,175],tyreProfile:[[65,15],[65,15]],tire:1,
      maxRpm:5600,redline:5400,shiftUp:5100,shiftDn:1900,idleRpm:800,launchRpm:1750,pedalRate:13,shiftTime:.04,
      gears:[3.55,2.35,1.75,1.34,1.06,.84],final:3.19,reverseRatio:10,
      torqueCurve:[[800,145],[1750,173],[3100,169],[4100,162],[4800,145],[5100,137],[5600,110]],
      topSpeed:170/3.6,aeroDownforce:0,aeroDrag:.00031,suspK:25200,suspD:2560,travel:.15
    },
    // 原型参考：Toyota Prius 2010
    liftback10:{
      id:'liftback10',name:'混动掀背车 · 1.8L 前驱',tag:'混动掀背车',cyl:4,drive:'fwd',
      paintColor:0xe5e9ed,caliperColor:0x73787a,rideLift:0,
      wheelbase:2.7,bodyLength:4.46,mass:1380,brakeForce:17000,cgHeight:.5,wheelR:.311,maxSteer:.55,wdF:.6,bal:.04,tw:1.5225,axleTracks:[1.525,1.520],rollF:.6,
      tyreW:[195,195],tyreProfile:[[65,15],[65,15]],tire:1,
      maxRpm:5700,redline:5500,shiftUp:5200,shiftDn:1850,idleRpm:800,launchRpm:1850,pedalRate:12,shiftTime:.04,
      gears:[3.6,2.4,1.76,1.36,1.08,.86],final:3.267,reverseRatio:10,
      torqueCurve:[[800,160],[1850,208],[3150,214],[4100,212],[4900,195],[5200,183],[5700,139]],
      topSpeed:180/3.6,aeroDownforce:0,aeroDrag:.000245,suspK:30400,suspD:3080,travel:.16
    },
    // 原型参考：Suzuki Swift 2013
    city13:{
      id:'city13',name:'都市小车 · 1.4L 前驱',tag:'都市小车',cyl:4,drive:'fwd',
      paintColor:0xe9b230,caliperColor:0x73787a,rideLift:0,
      wheelbase:2.43,bodyLength:3.85,mass:1010,brakeForce:12900,cgHeight:.51,wheelR:.293,maxSteer:.58,wdF:.62,bal:.04,tw:1.4925,axleTracks:[1.490,1.495],rollF:.62,
      tyreW:[175,175],tyreProfile:[[65,15],[65,15]],tire:1,
      maxRpm:6600,redline:6400,shiftUp:6100,shiftDn:2150,idleRpm:800,launchRpm:2350,pedalRate:12,shiftTime:.21,
      gears:[3.545,1.904,1.31,.969,.769],final:4.105,reverseRatio:13,
      torqueCurve:[[800,74],[1800,102],[3200,124],[4000,130],[5100,123],[6000,111],[6600,90]],
      topSpeed:170/3.6,aeroDownforce:0,aeroDrag:.00039,suspK:24400,suspD:2510,travel:.15
    },
    // 原型参考：Toyota RAV4 2016
    utility16:{
      id:'utility16',name:'家用 SUV · 2.5L 四驱',tag:'家用 SUV',cyl:4,drive:'awd',frontDrive:.6,
      paintColor:0x436797,caliperColor:0x73787a,rideLift:0,
      wheelbase:2.660,bodyLength:4.660,mass:1610,brakeForce:20200,cgHeight:.61,wheelR:.35,maxSteer:.56,wdF:.57,bal:.04,tw:1.57,axleTracks:[1.57,1.57],rollF:.61,
      tyreW:[225,225],tyreProfile:[[65,17],[65,17]],tire:6,
      maxRpm:6500,redline:6300,shiftUp:6000,shiftDn:2060,idleRpm:780,launchRpm:2200,pedalRate:10,shiftTime:.19,
      gears:[3.3,1.9,1.42,1,.713,.608],final:4.071,reverseRatio:13,
      torqueCurve:[[780,118],[1800,185],[3200,222],[4100,233],[5000,222],[6000,209],[6500,172]],
      topSpeed:190/3.6,aeroDownforce:0,aeroDrag:.00034,suspK:35700,suspD:3480,travel:.19
    },
    // Toyota Supra A80 RZ
    gt93:{
      id:'gt93',name:'双涡轮跑车 · 3.0T 后驱',tag:'双涡轮跑车',cyl:6,drive:'rwd',
      paintColor:0xda3725,caliperColor:0x928877,rideLift:0,
      wheelbase:2.55,bodyLength:4.52,mass:1510,brakeForce:25400,cgHeight:.46,wheelR:.317,maxSteer:.57,wdF:.53,bal:.04,tw:1.5225,axleTracks:[1.520,1.525],rollF:.55,
      tyreW:[225,245],tyreProfile:[[50,16],[50,16]],tire:5,diff:{rear:{preload:45,lock:.28,coast:.12}},
      maxRpm:7000,redline:6800,shiftUp:6550,shiftDn:2650,idleRpm:800,launchRpm:3000,pedalRate:12,shiftTime:.2,boostRate:5.6,
      gears:[3.827,2.36,1.685,1.312,1,.793],final:3.266,reverseRatio:3.28*3.266,
      torqueCurve:[[800,165],[1800,298],[2800,395],[3600,431],[4400,421],[5000,390],[5600,351],[6200,312],[7000,251]],
      topSpeed:250/3.6,aeroDownforce:.00012,aeroDrag:.00029,suspK:49200,suspD:4150,travel:.125
    },
    // Toyota Mark II JZX110 iR-V, successor to the JZX100 Chaser
    tour01:{
      id:'tour01',name:'涡轮运动轿车 · 2.5T 后驱',tag:'涡轮运动轿车',cyl:6,drive:'rwd',
      paintColor:0xeae6da,caliperColor:0x928877,rideLift:0,
      wheelbase:2.78,bodyLength:4.735,mass:1520,brakeForce:23600,cgHeight:.51,wheelR:.312,maxSteer:.62,wdF:.54,bal:.045,tw:1.485,axleTracks:[1.495,1.475],rollF:.56,
      tyreW:[215,225],tyreProfile:[[45,17],[45,17]],tire:6,diff:{rear:{preload:32,lock:.22,coast:.09}},
      maxRpm:7100,redline:6900,shiftUp:6550,shiftDn:2460,idleRpm:780,launchRpm:2600,pedalRate:11,shiftTime:.23,boostRate:6.6,
      gears:[3.251,1.955,1.31,1,.753],final:3.727,reverseRatio:3.18*3.727,
      torqueCurve:[[780,141],[1600,265],[2400,378],[3800,375],[4800,366],[5600,344],[6200,317],[7100,236]],
      topSpeed:240/3.6,aeroDownforce:.00004,aeroDrag:.0003,suspK:39700,suspD:3750,travel:.15
    },
    // Nissan Skyline GT-R R33
    sport95:{
      id:'sport95',name:'四驱运动轿跑 · 2.6T 四驱',tag:'四驱运动轿跑',cyl:6,drive:'awd',
      paintColor:0x493869,caliperColor:0x928877,rideLift:0,
      wheelbase:2.72,bodyLength:4.675,mass:1530,brakeForce:26200,cgHeight:.47,wheelR:.319,maxSteer:.56,wdF:.56,bal:.045,tw:1.485,axleTracks:[1.48,1.49],rollF:.57,
      tyreW:[245,245],tyreProfile:[[45,17],[45,17]],tire:5,frontDrive:.28,
      diff:{centre:{preload:65,lock:.38,coast:.1},rear:{preload:46,lock:.3,coast:.13}},
      maxRpm:8200,redline:8000,shiftUp:7650,shiftDn:3250,idleRpm:850,launchRpm:3850,pedalRate:13,shiftTime:.19,boostRate:4.9,
      gears:[3.214,1.925,1.302,1,.752],final:4.111,reverseRatio:3.369*4.111,
      torqueCurve:[[850,134],[2200,228],[3200,293],[4000,350],[4400,368],[5200,359],[6000,322],[6800,289],[7600,249],[8200,205]],
      topSpeed:255/3.6,aeroDownforce:.00016,aeroDrag:.00031,suspK:53800,suspD:4290,travel:.12
    },
    // Mercedes-Benz E55 AMG (W211), M113K. Mechanical boost is included in crank torque.
    saloon03:{
      id:'saloon03',name:'V8 轿车 · 5.4L 机械增压后驱',tag:'V8 轿车',cyl:8,drive:'rwd',
      paintColor:0xb8c0c8,caliperColor:0x90959a,rideLift:0,
      wheelbase:2.854,bodyLength:4.815,mass:1835,brakeForce:31100,cgHeight:.5,wheelR:.323,maxSteer:.605,
      wdF:.54,bal:.042,tw:1.5555,axleTracks:[1.559,1.552],rollF:.57,
      tyreW:[245,265],tyreProfile:[[40,18],[35,18]],tire:5,
      maxRpm:6400,redline:6200,shiftUp:6050,shiftDn:2200,idleRpm:720,launchRpm:2100,pedalRate:13,shiftTime:.16,
      gears:[3.595,2.186,1.405,1,.831],final:2.82,reverseRatio:3.167*2.82,
      torqueCurve:[[720,252],[1300,466],[1900,605],[2650,700],[4500,700],[5000,668],[6100,548],[6400,483]],
      topSpeed:250/3.6,aeroDownforce:.000045,aeroDrag:.000246,suspK:49200,suspD:4480,travel:.14
    },
    // 原型参考：丰田 Corolla（2005，1.8L）
    sedan05:{
      id:'sedan05',name:'家用轿车 · 1.8L 前驱',tag:'家用轿车',cyl:4,drive:'fwd',
      paintColor:0xbfc6cb,caliperColor:0x73787a,rideLift:0,
      wheelbase:2.6,bodyLength:4.410,mass:1150,brakeForce:14300,cgHeight:.51,wheelR:.307,maxSteer:.56,wdF:.61,bal:.04,tw:1.47,axleTracks:[1.48,1.46],rollF:.61,
      tyreW:[185,185],tyreProfile:[[70,14],[70,14]],tire:1,
      maxRpm:6600,redline:6400,shiftUp:6100,shiftDn:2100,idleRpm:780,launchRpm:2100,pedalRate:10,shiftTime:.25,
      gears:[2.847,1.552,1,.7],final:4.237,reverseRatio:2.343*4.237,
      torqueCurve:[[780,85],[1800,135],[3200,155],[4200,170],[5200,162],[6000,151],[6600,125]],
      topSpeed:185/3.6,aeroDownforce:0,aeroDrag:.00032,suspK:26000,suspD:2700,travel:.15
    },
    // 原型参考：丰田 Hilux（2015，双排座 2.8T）
    pickup15:{
      id:'pickup15',name:'双排皮卡 · 2.8T 四驱',tag:'双排皮卡',cyl:4,drive:'awd',
      paintColor:0xae4234,caliperColor:0x74797c,rideLift:0,
      wheelbase:3.085,bodyLength:5.33,mass:2075,brakeForce:25300,cgHeight:.76,wheelR:.382,maxSteer:.56,wdF:.55,bal:.03,tw:1.5425,axleTracks:[1.535,1.550],rollF:.54,
      tyreW:[265,265],tyreProfile:[[60,18],[60,18]],tire:10,
      maxRpm:4600,redline:4400,shiftUp:3970,shiftDn:1450,idleRpm:750,launchRpm:1650,pedalRate:8,shiftTime:.24,boostRate:5,frontDrive:.5,
      gears:[3.6,2.09,1.488,1,.687,.58],final:3.909,reverseRatio:3.732*3.909,
      torqueCurve:[[750,180],[1200,340],[1600,450],[2400,450],[3000,400],[3400,365],[4000,290],[4600,185]],
      topSpeed:175/3.6,aeroDownforce:0,aeroDrag:.00036,suspK:43000,suspD:4400,travel:.25
    },
    // 原型参考：丰田 HiAce（2020，2.8T）
    van20:{
      id:'van20',name:'高顶厢车 · 2.8T 后驱',tag:'高顶厢车',cyl:4,drive:'rwd',
      paintColor:0xebece6,caliperColor:0x777e83,rideLift:0,
      wheelbase:3.21,bodyLength:5.265,mass:2220,brakeForce:26800,cgHeight:.68,wheelR:.337,maxSteer:.58,wdF:.56,bal:.04,tw:1.67,axleTracks:[1.67,1.67],rollF:.62,
      tyreW:[215,215],tyreProfile:[[70,16],[70,16]],tire:6,
      maxRpm:4500,redline:4300,shiftUp:3900,shiftDn:1450,idleRpm:750,launchRpm:1550,pedalRate:7,shiftTime:.26,boostRate:5,
      gears:[3.6,2.09,1.488,1,.687,.58],final:3.727,reverseRatio:3.732*3.727,
      torqueCurve:[[750,175],[1200,315],[1600,420],[2600,420],[3000,390],[3400,365],[3900,300],[4500,180]],
      topSpeed:160/3.6,aeroDownforce:0,aeroDrag:.00044,suspK:48000,suspD:4550,travel:.21
    },
    f45tourer:{
      id:'f45tourer',name:'紧凑旅行车 · 1.5T 三缸前驱',tag:'紧凑旅行车',cyl:3,drive:'fwd',
      paintColor:0x849eaa,caliperColor:0x858b90,rideLift:0,
      // 2016 年款欧规六速自动版：1445 kg，205/60 R16，前桥开式差速器。
      // 重心、前轴荷、制动、气动和悬挂为街道仿真估计。
      wheelbase:2.670,bodyLength:4.342,mass:1445,brakeForce:19000,cgHeight:.57,wheelR:.318,maxSteer:.56,wdF:.61,bal:.05,tw:1.5615,axleTracks:[1.561,1.562],rollF:.60,
      tyreW:[205,205],tyreProfile:[[60,16],[60,16]],tire:6,
      maxRpm:6500,redline:6300,shiftUp:6200,shiftDn:2150,idleRpm:800,launchRpm:2200,pedalRate:11,shiftTime:.16,boostRate:7,
      gears:[4.459,2.508,1.556,1.142,.851,.672],final:3.944,reverseRatio:3.185*3.944,
      // 220 N·m 低转扭矩平台，4400–6000 rpm 约 100 kW；其余采样点为拟合。
      torqueCurve:[[800,96],[1100,174],[1250,220],[4300,220],[4400,217],[4900,194],[5400,176],[5900,161],[6000,159.15],[6300,136],[6500,121]],
      topSpeed:205/3.6,speedLimiterFade:.20,aeroDownforce:0,aeroDrag:.00030,
      suspK:33000,suspD:3200,travel:.16
    },
    // 原型参考：Mercedes-Benz Sprinter 519CDI（Br.907 L4 底盘改装房车，新西兰 Maui/Britz 租赁主力）
    // CarExpert NZ：OM654 1.95L 四缸双涡轮柴油 190 hp / 450 N·m，9G-TRONIC 9AT；
    // 底盘轴距 4325 mm，轮距 1726/1732 mm，澳新 5 吨级配胎 195/75 R16C（后双胎），
    // 前麦弗逊螺旋弹簧 + 后钢板弹簧。房车厢体 2.30 m 宽、3.05 m 高；
    // 新西兰房车法定 90 km/h，租赁车队也限速 90 km/h。
    campervan:{
      id:'campervan',name:'租赁房车 · 1.9T 四缸柴油后驱',tag:'租赁房车',cyl:4,drive:'rwd',
      paintColor:0xe8e6e1,caliperColor:0x79808a,rideLift:0,
      wheelbase:4.325,bodyLength:7.36,mass:3600,brakeForce:43200,cgHeight:1.02,wheelR:.34,maxSteer:.60,wdF:.47,bal:.04,tw:1.732,axleTracks:[1.726,1.732],rollF:.58,
      tyreW:[195,195],tyreProfile:[[75,16],[75,16]],tire:1,
      maxRpm:4200,redline:3900,shiftUp:3400,shiftDn:1300,idleRpm:680,launchRpm:1400,pedalRate:6,shiftTime:.22,boostRate:5,
      gears:[4.7,3.0,2.1,1.6,1.25,1.0,.85,.72,.62],final:4.36,reverseRatio:4.0*4.36,
      // OM654：450 N·m 平台 1400–2500 rpm，140 kW @3800；其余节点为拟合。
      torqueCurve:[[750,250],[1200,400],[1400,450],[2500,450],[3200,410],[3800,352],[4200,290]],
      topSpeed:90/3.6,aeroDownforce:0,aeroDrag:.00048,
      // 前螺旋弹簧 + 后钢板弹簧；装载后偏频约 1.6 Hz。
      suspK:95000,suspD:6800,travel:.22
    },
    // 原型参考：Alexander Dennis Enviro200 MMC（10.2 m 低地板城市客车，Cummins B6.7）
    // 新西兰 AT Metro / Metlink 主力车型（奥克兰 196 台）。全气囊空气悬挂（每轴两只 250 mm 气囊，
    // ADL 规格表）、Dana 前桥 8.1–8.5 t / 后桥 11 t（速比 5.381），限速约 80 km/h。
    // 整备质量按 10.2 m 柴油版约 10 t，载客后运行质量 10.5 t；轮胎 275/70 R22.5。
    bus:{
      id:'bus',name:'低地板城市巴士 · 6.7T 柴油',tag:'城市巴士',cyl:6,drive:'rwd',
      heavySusp:true,
      paintColor:0xe8b922,caliperColor:0x6e747c,rideLift:0,
      wheelbase:4.45,bodyLength:10.2,mass:10500,brakeForce:126000,cgHeight:1.15,wheelR:.466,maxSteer:.54,wdF:.35,bal:.05,tw:2.08,axleTracks:[2.08,1.86],rollF:.52,
      tyreW:[275,275],tyreProfile:[[70,22.5],[70,22.5]],tire:0,
      maxRpm:2600,redline:2500,shiftUp:2100,shiftDn:1100,idleRpm:650,launchRpm:1000,pedalRate:5,shiftTime:.38,
      gears:[3.49,1.86,1.32,1.0,.73,.56],final:5.38,reverseRatio:5.4*5.38,
      // Cummins B6.7 新西兰 200 hp 口径：850 N·m 平台 1200–1600 rpm；其余节点为拟合。
      torqueCurve:[[750,550],[1200,850],[1600,850],[1900,770],[2200,660],[2500,590],[2600,520]],
      topSpeed:80/3.6,aeroDownforce:0,aeroDrag:.00058,
      // 前后气囊空气悬挂，城市工况偏频约 1.5 Hz。
      suspK:230000,suspD:14000,travel:.18
    },
    // 原型参考：Kenworth T409SAR 8x4 刚体原木运输车（Paccar MX-13）
    // 前 taper 叶片弹簧 + 后 AirGlide 8 气囊空气悬挂；10 孔轮毂 Steel 22.5×9.0。
    // 原木堆高车顶约 3.2 m；运行质量按空载 11.5 t 加半载原木取 19.5 t。
    logtruck:{
      id:'logtruck',name:'刚体原木运输车 · 13T 柴油四驱',tag:'原木运输车',cyl:6,drive:'rwd',
      heavySusp:true,
      paintColor:0x9b3b28,caliperColor:0x565d64,rideLift:0,
      wheelbase:4.75,bodyLength:11.3,mass:19500,brakeForce:234000,cgHeight:1.32,wheelR:.507,maxSteer:.55,wdF:.38,bal:.05,tw:2.02,axleTracks:[2.04,2.00],rollF:.52,
      tyreW:[295,495],tyreProfile:[[80,22.5],[47,22.5]],tire:10,
      maxRpm:2300,redline:2200,shiftUp:1950,shiftDn:1050,idleRpm:620,launchRpm:1000,pedalRate:6,shiftTime:.40,boostRate:6,
      gears:[10.5,7.2,5.2,3.7,2.6,1.9,1.4,1,.75],final:4.88,reverseRatio:10.5*4.88,
      // Paccar MX-13：2500 N·m 平台 900–1450 rpm，480 hp @1900；其余节点为拟合。
      torqueCurve:[[800,2200],[1000,2500],[1450,2500],[1600,2350],[1800,2000],[1900,1850],[2100,1550],[2300,1100]],
      topSpeed:90/3.6,aeroDownforce:0,aeroDrag:.00065,
      // 后联组按双胎合宽建模（495 mm），前后气囊等效刚度按装载偏频约 1.7 Hz。
      suspK:570000,suspD:28000,travel:.20
    },
    // 原型参考：Kenworth T610 8x4 刚体运畜车（三层牲畜栏，Paccar MX-13）
    // 前叶片 + 后 AirGlide 8 气囊；牲畜栏顶约 3.55 m。运行质量按半载取 18.5 t。
    stocktruck:{
      id:'stocktruck',name:'刚体运畜车 · 13T 柴油后驱',tag:'运畜车',cyl:6,drive:'rwd',
      heavySusp:true,
      paintColor:0xd7dde2,caliperColor:0x565d64,rideLift:0,
      wheelbase:5.09,bodyLength:11.6,mass:18500,brakeForce:222000,cgHeight:1.40,wheelR:.507,maxSteer:.55,wdF:.36,bal:.05,tw:2.02,axleTracks:[2.04,2.00],rollF:.52,
      tyreW:[295,495],tyreProfile:[[80,22.5],[47,22.5]],tire:1,
      maxRpm:2300,redline:2200,shiftUp:1950,shiftDn:1050,idleRpm:620,launchRpm:1000,pedalRate:6,shiftTime:.40,boostRate:6,
      gears:[10.5,7.2,5.2,3.7,2.6,1.9,1.4,1,.75],final:4.88,reverseRatio:10.5*4.88,
      // Paccar MX-13：2500 N·m 平台 900–1450 rpm，480 hp @1900；其余节点为拟合。
      torqueCurve:[[800,2200],[1000,2500],[1450,2500],[1600,2350],[1800,2000],[1900,1850],[2100,1550],[2300,1100]],
      topSpeed:90/3.6,aeroDownforce:0,aeroDrag:.00065,
      suspK:540000,suspD:27000,travel:.20
    },
    // 原型参考：Scania P360 8x4 刚体奶罐车（DC09 五缸，Fonterra 清晨收奶班次）
    // DC09 9.3L 五缸 360 hp / 1700 N·m；保温罐顶约 3.3 m。运行质量按部分装载取 23 t。
    milktruck:{
      id:'milktruck',name:'刚体奶罐车 · 9.3T 五缸柴油后驱',tag:'奶罐车',cyl:5,drive:'rwd',
      heavySusp:true,
      paintColor:0xe4e7ea,caliperColor:0x6e747c,rideLift:0,
      wheelbase:4.66,bodyLength:10.6,mass:23000,brakeForce:276000,cgHeight:1.36,wheelR:.507,maxSteer:.55,wdF:.37,bal:.05,tw:2.03,axleTracks:[2.083,1.830],rollF:.52,
      tyreW:[295,495],tyreProfile:[[80,22.5],[47,22.5]],tire:0,
      maxRpm:2300,redline:2200,shiftUp:1950,shiftDn:1050,idleRpm:600,launchRpm:950,pedalRate:6,shiftTime:.38,boostRate:6,
      gears:[10.5,7.2,5.2,3.7,2.6,1.9,1.4,1,.75],final:4.63,reverseRatio:10.5*4.63,
      // Scania DC09：1700 N·m 平台 1000–1350 rpm，360 hp @1900；其余节点为拟合。
      torqueCurve:[[800,1400],[1000,1700],[1350,1700],[1600,1550],[1900,1333],[2100,1100],[2300,850]],
      topSpeed:90/3.6,aeroDownforce:0,aeroDrag:.00068,
      suspK:660000,suspD:32000,travel:.20
    },
    // 原型参考：Kenworth T610 6x4 刚体集装箱运输车（20 ft 骨架托架）
    // Paccar MX-13 510 hp；港口穿梭与 SH1 干线。箱顶约 3.9 m；运行质量按 20 ft 半载取 16.5 t。
    containertruck:{
      id:'containertruck',name:'刚体集装箱车 · 13T 柴油后驱',tag:'集装箱车',cyl:6,drive:'rwd',
      heavySusp:true,
      paintColor:0x2e4f6e,caliperColor:0x565d64,rideLift:0,
      wheelbase:4.25,bodyLength:11.2,mass:16500,brakeForce:198000,cgHeight:1.30,wheelR:.507,maxSteer:.55,wdF:.32,bal:.05,tw:2.02,axleTracks:[2.04,2.00],rollF:.52,
      tyreW:[295,495],tyreProfile:[[80,22.5],[47,22.5]],tire:0,
      maxRpm:2300,redline:2200,shiftUp:1950,shiftDn:1050,idleRpm:620,launchRpm:1000,pedalRate:6,shiftTime:.40,boostRate:6,
      gears:[10.5,7.2,5.2,3.7,2.6,1.9,1.4,1,.75],final:4.88,reverseRatio:10.5*4.88,
      // Paccar MX-13 510 hp：2600 N·m 平台 900–1400 rpm；其余节点为拟合。
      torqueCurve:[[800,2250],[1000,2600],[1400,2600],[1600,2400],[1800,2100],[1900,1975],[2100,1600],[2300,1150]],
      topSpeed:90/3.6,aeroDownforce:0,aeroDrag:.00068,
      suspK:480000,suspD:25000,travel:.20
    },
    // 原型参考：Massey Ferguson MF 6714S（Dyna-4）+ 农场双轴平板拖斗组合
    // TractorData：轴距 2669 mm，AGCO Power 4.9L 四缸 130 hp，40（50 选装）km/h；
    // 前胎 480/65 R28，后胎 600/65 R38。拖斗为游戏化刚体：物理仍是两轴
    // （拖拉机前后轴），拖斗轮组在网格细节中表现，不参与轮速。
    tractor:{
      id:'tractor',name:'农场拖拉机 · 4.9T 柴油四驱',tag:'农场拖拉机',cyl:4,drive:'awd',
      heavySusp:true,
      paintColor:0xc4342c,caliperColor:0x6e747c,rideLift:0,
      wheelbase:2.669,bodyLength:8.6,mass:8600,brakeForce:103000,cgHeight:.95,wheelR:.65,maxSteer:.75,wdF:.32,bal:.06,tw:1.9,axleTracks:[1.90,1.86],rollF:.45,
      tyreW:[480,600],tyreProfile:[[65,28],[65,38]],tire:1,frontDrive:.4,
      maxRpm:2400,redline:2300,shiftUp:2100,shiftDn:1200,idleRpm:750,launchRpm:1100,pedalRate:7,shiftTime:.28,
      gears:[12.0,8.1,5.6,3.8,2.6,1.75,1.2,.82],final:4.25,reverseRatio:9.0*4.25,
      // AGCO Power 4.9L 四缸：600 N·m 平台 1300–1600 rpm，130 hp @2200；其余节点为拟合。
      torqueCurve:[[850,420],[1300,600],[1600,600],[1900,540],[2200,465],[2400,380]],
      topSpeed:50/3.6,aeroDownforce:0,aeroDrag:.00075,
      // 前轴非独立悬挂（6700S 无前轴悬挂），驾驶室气囊悬挂按等效刚度并入。
      suspK:240000,suspD:14000,travel:.15
    }
  };

  // —— 轮胎配方（通用物理的一部分：抓地只按"路面 μ × 配方因子"算，不存在每车一张的抓地表）——
  // 0–4 是车库可装的替换配方；5–12 是原厂装车胎的品类（真实轮胎类型，多台车共享同一张表）。
  // 车规格只写 tire: 序号（原厂装什么胎）；-1/缺省 = 按车型原厂配胎。mul：未列出路面的抓地倍率；
  // grip：按路面覆盖。C/W：工作窗口中心/全宽（°C）；cold/hot：窗口外冷侧/过热侧下限；
  // heat：生热倍率；wear：磨耗倍率（settings.wear 开启时生效）。
  // 因子口径=标定值（与原型横向 g 对照）；同品类车共享同一条轮胎物理，差异只来自胎宽/车重等物理参数
  const TYRE_COMPOUNDS=[
    {name:'硬质（耐久）',proto:'米其林 Primacy 4（耐久街胎口径）',mul:.97,grip:{},C:95,W:34,cold:.90,hot:.88,heat:.88,wear:.65},
    {name:'标准',proto:'原厂 OE 街胎（米其林 Primacy 一类口径）',mul:1,grip:{},C:78,W:32,cold:.92,hot:.90,heat:1,wear:1},
    {name:'软质（高抓）',proto:'米其林 Pilot Sport 4（偏软高抓街胎口径）',mul:1.05,grip:{wet:1},C:88,W:22,cold:.90,hot:.87,heat:1.15,wear:1.6},
    {name:'雨用',proto:'倍耐力 P Zero Rain（赛用雨胎口径）',mul:.97,grip:{wet:1.16,snow:1.06,ice:1.08},C:55,W:30,cold:.95,hot:.92,heat:.85,wear:.85},
    {name:'砂石（拉力）',proto:'倍耐力 Scorpion Rally（拉力砂石胎口径）',mul:.98,grip:{tarmac:.9,circuit:.9,wet:.84,gravel:1.14,snow:1.1,mud:1.12,grass:1.1,ice:1.05},C:68,W:34,cold:.93,hot:.91,heat:1,wear:.9},
    {name:'夏季性能',proto:'米其林 Pilot Sport 4S（夏季性能）',mul:1,grip:{tarmac:.98,wet:.89,gravel:.70,snow:.60,mud:.55,ice:.50,grass:.58},C:80,W:26,cold:.92,hot:.88,heat:1.05,wear:1.1},
    {name:'全天候',proto:'米其林 CrossClimate 2（全天候）',mul:1.01,grip:{tarmac:1,wet:.94,gravel:.88,snow:.81,mud:.76,ice:.72,grass:.80},C:70,W:38,cold:.94,hot:.90,heat:1,wear:1},
    {name:'半热熔（赛道）',proto:'米其林 Pilot Sport Cup 2（半热熔赛道胎）',mul:1.16,grip:{tarmac:1.11,wet:.92,gravel:.78,snow:.70,mud:.64,ice:.60,grass:.68},C:82,W:24,cold:.88,hot:.85,heat:1.1,wear:1.7},
    {name:'经济街胎（90s）',proto:'90 年代经济 OE 街胎（韩泰/锦湖一类口径）',mul:.88,grip:{tarmac:.87,wet:.82,gravel:.85,snow:.80,mud:.73,ice:.72,grass:.80},C:68,W:36,cold:.94,hot:.92,heat:.95,wear:.9},
    {name:'运动街胎（90s）',proto:'90 年代运动街胎（普利司通 RE010 一类口径）',mul:.79,grip:{tarmac:.78,wet:.87,gravel:.83,snow:.77,mud:.72,ice:.71,grass:.78},C:72,W:32,cold:.93,hot:.90,heat:1,wear:1},
    {name:'全地形',proto:'百路驰 KO2（全地形 AT 口径）',mul:.82,grip:{tarmac:.85,wet:1.08,gravel:1.25,snow:1.38,mud:1.45,ice:1.25,grass:1.22},C:68,W:34,cold:.94,hot:.92,heat:.95,wear:.85},
    {name:'冬季性能',proto:'普利司通 Blizzak LM005（冬季性能）',mul:.96,grip:{tarmac:.98,wet:1.03,gravel:1.16,snow:1.20,mud:1.24,ice:1.19,grass:1.13},C:48,W:34,cold:.96,hot:.94,heat:.9,wear:.9},
    {name:'拉力（碎石/雪）',proto:'WRC 拉力胎（碎石/雪配比口径）',mul:.88,grip:{tarmac:.92,wet:1.06,gravel:1.22,snow:1.35,mud:1.40,ice:1.30,grass:1.18},C:62,W:36,cold:.94,hot:.92,heat:1,wear:.85},
  ];


  function engineTorque(rpm,sp){
    const curve=sp.torqueCurve,mul=sp.torqueMul||1;
    for(let i=1;i<curve.length;i++){
      const [highRpm,highTorque]=curve[i];
      if(rpm<=highRpm){
        const [lowRpm,lowTorque]=curve[i-1];
        const torque=lerp(lowTorque,highTorque,clamp((rpm-lowRpm)/(highRpm-lowRpm),0,1))*mul;
        return sp.powerLimit?Math.min(torque,sp.powerLimit/(Math.max(1,rpm)*Math.PI/30)):torque;
      }
    }
    return curve[curve.length-1][1]*mul;
  }
  function drivenWheelRpm(vehicle){
    const sp=vehicle.spec,omega=vehicle.wheelOmega;
    if(!omega)return 0;
    // 差速器壳转速 = 两侧半轴转速的平均（开式/限滑/咬死都一样）；四驱取前、后桥壳转速中的较高者（双电机各驱一轴，同理）
    let carrier=0;
    for(const a of sp.drive==='rwd'?[2]:sp.drive==='fwd'?[0]:[0,2])carrier=Math.max(carrier,Math.abs(omega[a]+omega[a+1])*.5);
    return carrier*60/(2*Math.PI);
  }
  function totalGearRatio(sp,gear){
    if(gear<0&&sp.reverseRatio!=null)return sp.reverseRatio;
    const final=sp.highFinal&&gear>=sp.highFinal.from?sp.highFinal.ratio:sp.final;
    return sp.gears[Math.max(0,gear-1)]*final;
  }
  function stepPowertrain(vehicle,controls,speed,dt){
    const sp=vehicle.spec,idle=sp.idleRpm,throttle=controls.throttle;
    const wheelRpm=Math.abs(speed)*60/(2*Math.PI*sp.wheelR);
    // 发动机与驱动轮机械耦合：转速跟随驱动轮的实际轮速（= 差速器壳转速，见 drivenWheelRpm），升挡仍按车速。
    // 驱动轮空转时发动机跟着飙到限转器、扭矩被切断，轮速因此有界；若只按车速算转速，空转的车轮看不到限转器，会无限飙升
    const engineWheelRpm=Math.max(wheelRpm,drivenWheelRpm(vehicle));
    vehicle.shiftT=Math.max(0,vehicle.shiftT-dt);
    vehicle.pedal=damp(vehicle.pedal,throttle,throttle>vehicle.pedal?sp.pedalRate:24,dt);

    if(sp.electric){
      vehicle.gear=speed<-.4?-1:Math.abs(speed)<.2&&throttle<.02?0:1;
    }else if(speed<-.4){
      vehicle.gear=-1;
    }else if(Math.abs(speed)<.4&&throttle<.05){
      vehicle.gear=0;
    }else{
      vehicle.gear=clamp(vehicle.gear,1,sp.gears.length);
      const ratioNow=totalGearRatio(sp,vehicle.gear),coupled=wheelRpm*ratioNow,engineCoupled=engineWheelRpm*ratioNow;
      if(!vehicle.shiftT){
        // 升挡看发动机转速（含驱动轮滑移，略早于车速对应的换挡点，滑移才不会把发动机顶到限转器）；
        // 但车速须达到本挡升挡转速的 70%：驱动轮严重空转时不再连升多挡，发动机留在本挡的限转器上来回跳
        if(vehicle.gear<sp.gears.length&&throttle>.15&&engineCoupled>=sp.shiftUp&&coupled>=sp.shiftUp*.7){
          vehicle.gear++;
          vehicle.shiftT=sp.shiftTime;
          vehicle.shiftDir=1;
        }else{
          // kickdown（通用 TCU/驾驶员逻辑，零台车常数）：油门意图高时选“轮上推力更大”的挡——
          // 推力 = engineTorque(该挡车速对应转速) × 总传动比，全从本车扭矩曲线与齿比算出来。
          // 真实车全油门（kickdown）立刻往扭矩平台降挡，不等转速跌到经济线 shiftDn：GR Yaris 出弯
          // 40–70 km/h 挂 4/5 挡只有 1500–2300 rpm（G16E-GTS 平台 3000–4600，1500 rpm 只剩 43% 扭矩），
          // 旧 perf 线（油门>.45 且车速>72 km/h）根本不覆盖这个窗口。三道物理护栏：
          // ①落点转速 <升挡点 80%（防“降完立刻升回”振荡，同 i6/GT 的老教训）；
          // ②驱动轮转速超车速转速 15% 视为打滑不降（起步打滑时按车速算的转速虚低，降了又被滑移顶回升挡线，
          //   1↔2 反复跳——S2000 0–100 实测掉 0.8 s 的那个坑）；
          // ③推力优势要 >10% 才动作（TCU 图谱迟滞，防挡位边缘来回蹭）
          let kicked=false;
          const slipping=drivenWheelRpm(vehicle)>wheelRpm*1.15+.5; // 驱动轮比车速转得快 = 打滑（起步/响胎）
          if(vehicle.gear>1&&throttle>.55&&!slipping){
            // 逐级试更低挡取推力最大者（齿比单调，转速越低的挡越先撞 80% 门槛，撞线即停）
            let bestG=0,bestF=engineTorque(coupled,sp)*ratioNow*1.1;
            for(let g=vehicle.gear-1;g>=1;g--){
              const rg=totalGearRatio(sp,g),rpmG=wheelRpm*rg;
              if(rpmG>=sp.shiftUp*.80)break;
              const fg=engineTorque(rpmG,sp)*rg;
              if(fg>bestF){bestF=fg;bestG=g}
            }
            if(bestG){
              vehicle.gear=bestG;
              vehicle.shiftT=sp.shiftTime;
              vehicle.shiftDir=-1;kicked=true;
            }
          }
          if(!kicked&&vehicle.gear>1){
            // 降挡点随油门意图切换：刹车/松油按经济挡位（shiftDn），大脚油门按性能挡位（shiftUp 的 65%）——
            // 高转自吸车（S2000/EK9/NA8）在长直道上如果一直挂在巡航挡，40 m/s 只有 4600–5000 rpm，
            // 轮上加速只有 1.5–1.7 m/s²，整条后直道只能到 140 km/h；驾驶人会降到 4/5 挡用 6–7 千转。
            // 低挡位要防"升挡后立刻降回"的振荡：降到的低挡转速不得超过升挡点 80%
            // 性能降挡只在 72 km/h 以上生效：低速段由上面的 kickdown 接管（滑移护栏更完善）
            const perf=throttle>.45&&speed>20;
            const downRpm=controls.brake>.2?sp.shiftDn:perf?sp.shiftUp*.65:sp.shiftDn*.79;
            const lowerRpm=wheelRpm*totalGearRatio(sp,vehicle.gear-1);
            if(!slipping&&coupled<downRpm&&lowerRpm<sp.shiftUp*.80){
              vehicle.gear--;
              vehicle.shiftT=sp.shiftTime;
              vehicle.shiftDir=-1;
            }
          }
        }
      }
    }

    const ratio=totalGearRatio(sp,vehicle.gear);
    // 发动机转速取车速与驱动轮实际轮速中的较高者
    const coupled=engineWheelRpm*ratio;
    // 起步时离合器允许发动机转速高于变速箱输入轴转速，随车速升高逐渐接合。
    const launch=lerp(idle,sp.launchRpm??idle,vehicle.pedal);
    const engineRpm=sp.electric?coupled:vehicle.gear===0?idle+throttle*3000:Math.max(launch,coupled);
    const indicatedRpm=clamp(engineRpm,idle,sp.maxRpm);
    vehicle.rpmVal=damp(vehicle.rpmVal,indicatedRpm,sp.electric?22:18,dt);
    vehicle.rpm=vehicle.rpmVal/sp.maxRpm;
    let boostFactor=1;
    if(sp.boostRate){
      const boostDemand=vehicle.shiftT>0?throttle*.75:throttle;
      vehicle.boost=damp(vehicle.boost,boostDemand,boostDemand>vehicle.boost?sp.boostRate:12,dt);
      // boostFloor 可被改装改写（315 涡轮升级把零增压残量 .64 抬到 .72）；未改装 = 出厂口径 .64
      boostFactor=lerp(sp.boostFloor??.64,1,vehicle.boost);
    }
    if(sp.burstCapacity&&throttle<.65)vehicle.burstEnergy=Math.min(sp.burstCapacity,vehicle.burstEnergy+45000*dt);
    if(vehicle.gear===0||(speed<-.4&&controls.brake>0))return 0;
    const shiftFactor=vehicle.shiftT>0?1-smooth(vehicle.shiftT/(sp.shiftTime*.42)):1;
    const revLimiter=1-smooth((engineRpm-sp.redline)/(sp.maxRpm-sp.redline));
    const limiterFade=sp.speedLimiterFade??1.5;
    const speedLimiter=sp.speedLimiter===false?1:1-smooth((speed-sp.topSpeed+limiterFade)/limiterFade);
    let torque=engineTorque(engineRpm,sp)*vehicle.pedal*boostFactor*shiftFactor*revLimiter*speedLimiter;
    if(sp.burstCapacity&&engineRpm>0){
      const omega=engineRpm*Math.PI/30;
      const available=lerp(sp.cruisePower,sp.powerLimit,smooth(vehicle.burstEnergy/180000));
      torque=Math.min(torque,available/omega);
      vehicle.burstEnergy=Math.max(0,vehicle.burstEnergy-Math.max(0,torque*omega-sp.cruisePower)*dt);
    }
    let accel=torque*ratio*(sp.electric?.94:.88)/(sp.wheelR*sp.mass);
    if(!sp.electric){
      // 发动机制动：节气门关闭时的泵气与摩擦倒拖扭矩，随油门开度让位，低挡位效果更明显。
      // 按原始油门信号让位（而非滞后的 pedal），否则刚踩下油门的头几帧倒拖扭矩大于驱动扭矩，车会先微退。
      const dragTorque=engineTorque(engineRpm,sp)*.22*(1-throttle)*revLimiter;
      accel-=Math.min(3,dragTorque*ratio*.88/(sp.wheelR*sp.mass))*smooth(speed/2);
    }
    return accel;
  }

  return { CAR_PROTO, REF_MASS, CAR_SPECS, TYRE_COMPOUNDS, factoryWheel, wheelSets, wheelChange, rimChoices, rimStyles, rimDesigns, wheelFace, engineTorque, drivenWheelRpm, totalGearRatio, stepPowertrain };
}
