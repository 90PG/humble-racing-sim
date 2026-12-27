import {steeringRecords} from './steering-records.mjs';
import {steeringRack} from './car-steering.mjs';
import {vehicles,vehicleField} from './vehicle-records.mjs';
import { lerp, clamp, damp, smooth } from '../math.mjs';
import {applyFactoryWheels, factoryWheel, wheelSets, wheelChange, rimChoices, rimStyles, rimDesigns, wheelFace} from './wheel-fitment.mjs';

import {motorcycles} from './motorcycles.mjs';
import {trailers} from './articulation.mjs';
import {commercialSpec} from './commercial-dimensions.mjs';
import {applyPaintCatalog} from './paint-options.mjs';

export function createPowertrain(context){
  const REF_MASS=1280;
  const CAR_PROTO=vehicleField('prototype');
  const CAR_SPECS={};
  for(const v of Object.values(vehicles)){
    const {id,wheels,brakes}=v;
    // Tuning and simulation mutate specs. Keep each game's working copy isolated.
    const sp=CAR_SPECS[id]={id,...structuredClone(v.spec),brakes,wheels};
    if(v.dimensions)Object.assign(sp,commercialSpec(id));
    if(v.trailer)sp.rig=trailers[id];
    if(v.bike){
      const {wheels:unused,...bike}=motorcycles[id]??v.bike;
      // Crank-equivalent estimate (kg m²/L), reflected only with clutch engaged.
      if(!sp.bicycle)sp.engineInertia??=.012*v.engineLab.litres;
      Object.assign(sp,{bike,bodyLength:bike.length,wheelbase:bike.base,axleTracks:[0,0],tw:sp.bicycle?.48:bike.width-.30});
    }
    if(!v.bike){
      sp.steering=steeringRack(steeringRecords[id]);
      sp.steeringRecord=steeringRecords[id];
      sp.maxSteer=sp.steering.lockRad;
    }
    applyFactoryWheels(sp);
    if(!v.bike)sp.steeringFactory={mass:sp.mass,wdF:sp.wdF,wheelbase:sp.wheelbase,tw:sp.tw,bodyLength:sp.bodyLength,wheelR:sp.wheelR,tyreW:[...sp.tyreW]};
    // Missing alignment angles are neutral simulation defaults, in degrees.
    for(const key of ['toeF','toeR','camF','camR','casterF','camGainF','camGainR'])sp[key]??=0;
  }
  applyPaintCatalog(CAR_SPECS);

  // —— 轮胎配方（通用物理的一部分：抓地只按"路面 μ × 配方因子"算，不存在每车一张的抓地表）——
  // 0–4 是车库可装的替换配方；5–13 是原厂装车胎的品类（真实轮胎类型，多台车共享同一张表）。
  // 车型轮组文件的 compound 指向原厂胎配方；-1/缺省 = 按车型原厂配胎。mul：未列出路面的抓地倍率；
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
    {name:'耐力赛光头胎',proto:'Dunlop 勒芒干地光头胎',mul:1.34,grip:{tarmac:1.24,wet:.87,gravel:.54,snow:.37,mud:.39,ice:.36,grass:.51},C:94,W:28,cold:.82,hot:.84,heat:1.15,wear:1.45},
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
  function totalGearRatio(sp,gear,wheelRpm=0,pedal=0){
    if(sp.cvt){
      // CVT 以车速选速比，发动机仍跟随实际驱动轮转速，打滑时保留限转保护。
      const cvt=sp.cvt,reverse=gear<0;
      const target=lerp(cvt.cruiseRpm,cvt.powerRpm,pedal*pedal);
      return clamp(target/Math.max(1,wheelRpm*sp.final),reverse?cvt.reverseMin:cvt.min,
        reverse?cvt.reverseMax:sp.gears[0])*sp.final;
    }
    if(gear<0&&sp.reverseRatio!=null)return sp.reverseRatio;
    const final=sp.highFinal&&gear>=sp.highFinal.from?sp.highFinal.ratio:sp.final;
    return sp.gears[Math.max(0,gear-1)]*final;
  }
  function upshiftRpm(sp,gear){
    return sp.shiftUpByGear?.[gear-1]??sp.shiftUp;
  }
  // 只在目标挡会更早升挡时收紧降挡保护，避免提高升挡点后在原有稳态巡航区意外降挡。
  function downshiftCeiling(sp,gear){
    return Math.min(sp.shiftUp,upshiftRpm(sp,gear))*.8;
  }
  function stepPowertrain(vehicle,controls,speed,dt){
    const sp=vehicle.spec,idle=sp.idleRpm,throttle=controls.throttle;
    const wheelRpm=Math.abs(speed)*60/(2*Math.PI*sp.wheelR);
    // 发动机与驱动轮机械耦合：转速跟随驱动轮的实际轮速（= 差速器壳转速，见 drivenWheelRpm），升挡同时检查车速，防止车轮打滑触发连升。
    // 驱动轮空转时发动机跟着飙到限转器、扭矩被切断，轮速因此有界；若只按车速算转速，空转的车轮看不到限转器，会无限飙升
    const engineWheelRpm=Math.max(wheelRpm,drivenWheelRpm(vehicle));
    vehicle.shiftT=Math.max(0,vehicle.shiftT-dt);
    vehicle.pedal=damp(vehicle.pedal,throttle,throttle>vehicle.pedal?sp.pedalRate:(sp.pedalRelease??24),dt);

    // reverseGear（490 的 reversing）：倒挡已结合时蠕行速度（|speed|<0.4）也保持 R——旧口径落到
    // 空挡判据里，HUD 在刚起步的倒挡上显示 N，转速也按怠速+油门计，与实际结合状态不符
    // 后溜或自动驾驶用脚推车时，摩托车没有倒挡，给油即可一挡起步。
    if(sp.bike&&speed<0){
      vehicle.gear=throttle<.05?0:1;
    }else if(sp.electric||sp.cvt){
      vehicle.gear=speed<-.4||vehicle.reverseGear?-1:Math.abs(speed)<.2&&throttle<.02?0:1;
    }else if(speed<-.4||vehicle.reverseGear){
      vehicle.gear=-1;
    }else if(Math.abs(speed)<.4&&throttle<.05){
      vehicle.gear=0;
    }else{
      vehicle.gear=clamp(vehicle.gear,1,sp.gears.length);
      const ratioNow=totalGearRatio(sp,vehicle.gear),coupled=wheelRpm*ratioNow,engineCoupled=engineWheelRpm*ratioNow;
      if(vehicle.manualTransmission){
        const delta=vehicle.shiftRequest||0;
        vehicle.shiftRequest=0;
        const gear=vehicle.gear+delta;
        if(delta&&!vehicle.shiftT&&gear>=1&&gear<=sp.gears.length&&
            (delta>0||engineWheelRpm*totalGearRatio(sp,gear)<sp.redline)){
          vehicle.gear=gear;vehicle.shiftT=sp.shiftTime;vehicle.shiftDir=delta;
        }
      }else if(!vehicle.shiftT){
        // 升挡看发动机转速（含驱动轮滑移，略早于车速对应的换挡点，滑移才不会把发动机顶到限转器）；
        // 但车速须达到本挡升挡转速的 70%：驱动轮严重空转时不再连升多挡，发动机留在本挡的限转器上来回跳
        const shiftUp=upshiftRpm(sp,vehicle.gear);
        if(vehicle.gear<sp.gears.length&&throttle>.15&&engineCoupled>=shiftUp&&coupled>=shiftUp*.7){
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
              if(rpmG>=downshiftCeiling(sp,g))break;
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
            if(!slipping&&coupled<downRpm&&lowerRpm<downshiftCeiling(sp,vehicle.gear-1)){
              vehicle.gear--;
              vehicle.shiftT=sp.shiftTime;
              vehicle.shiftDir=-1;
            }
          }
        }
      }
    }

    const ratio=totalGearRatio(sp,vehicle.gear,wheelRpm,vehicle.pedal);
    // 发动机转速取车速与驱动轮实际轮速中的较高者
    const coupled=engineWheelRpm*ratio;
    // 起步时离合器允许发动机转速高于变速箱输入轴转速，随车速升高逐渐接合。
    // R33 路试的一挡高转起步只在起步挡滑磨，升挡后由轮速和传动比决定转速。
    const launch=sp.launchInFirstOnly&&vehicle.gear!==1?idle:lerp(idle,sp.launchRpm??idle,vehicle.pedal);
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
    if(sp.engineInertia)vehicle.reflectedInertia=0;
    if(vehicle.gear===0||(!sp.bike&&speed<-.4&&controls.brake>0))return 0;
    const shiftFactor=vehicle.shiftT>0?1-smooth(vehicle.shiftT/(sp.shiftTime*.42)):1;
    // I·ω²/2 守恒，发动机惯量按总传动比的平方折算，平摊到驱动轮（kg·m²）。
    // 离合打滑时发动机独立维持起步转速，换挡期间按传递扭矩比例接合。
    if(sp.engineInertia&&coupled>=launch){
      vehicle.reflectedInertia=sp.engineInertia*ratio*ratio*shiftFactor/(sp.drive==='awd'?4:2);
    }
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
    const efficiency=sp.driveEfficiency??(sp.electric?.94:.88);
    let accel=torque*ratio*efficiency/(sp.wheelR*sp.mass);
    if(!sp.electric){
      // 发动机制动：节气门关闭时的泵气与摩擦倒拖扭矩，随油门开度让位，低挡位效果更明显。
      // 按原始油门信号让位（而非滞后的 pedal），否则刚踩下油门的头几帧倒拖扭矩大于驱动扭矩，车会先微退。
      const dragTorque=engineTorque(engineRpm,sp)*.22*(1-throttle)*revLimiter;
      accel-=Math.min(3,dragTorque*ratio*efficiency/(sp.wheelR*sp.mass))*smooth(speed/2);
    }
    return accel;
  }

  return { CAR_PROTO, REF_MASS, CAR_SPECS, TYRE_COMPOUNDS, factoryWheel, wheelSets, wheelChange, rimChoices, rimStyles, rimDesigns, wheelFace, engineTorque, drivenWheelRpm, totalGearRatio, stepPowertrain };
}
