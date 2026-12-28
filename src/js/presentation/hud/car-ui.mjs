// 车辆规格计算：峰值扭矩/加速基准/差速器文案/下一台车（自 540-car-ui.js 迁移）。
// 纯计算与模拟接口——规格 DOM 渲染与选车/镜头控制器仍在本目录 540-car-ui.js 壳内。
// 模拟函数（engineTorque/stepVehicleMotion 等）来自 game.simulation 单例，经 deps 注入；
// CAR_ORDER 属 application 层，同样按架构规则经 deps 注入。
import {vehicles} from '../../simulation/vehicle-dynamics/vehicle-records.mjs';
import {t} from "../../infrastructure/i18n/index.mjs";

const DRIVE_LABELS={rwd:['carSpec.drive.rwd','RWD'],awd:['carSpec.drive.awd','AWD'],fwd:['carSpec.drive.fwd','FWD']};

export function createCarUi(deps){
function nextCarType(){const idx=deps.CAR_ORDER.indexOf(deps.settings.car);return deps.CAR_ORDER[(idx+1)%deps.CAR_ORDER.length]}

function gearboxLabel(sp,final){
  if(sp.electric)return t('carSpec.singleSpeed',{final:sp.final});
  if(sp.cvt)return t('carSpec.cvt',{max:sp.gears[0],min:sp.cvt.min,final});
  // A documented reverse gear is also present on automatics.
  const gearbox=vehicles[sp.id]?.family?.gearbox;
  const key=sp.bike?'carSpec.sequential':sp.rig?'carSpec.shiftPilot':
    gearbox?.endsWith('AT')?'carSpec.gearboxAutomatic':
    gearbox?.endsWith('MT')||sp.reverseRatio?'carSpec.gearboxManual':'carSpec.gearboxAuto';
  return t(key,{n:sp.gears.length,ratios:sp.gears.join(' / '),final});
}
function rotaryLabel(sp){
  const engine=vehicles[sp.id]?.engineLab;
  if(!sp.rotors||!engine?.intakePorts)return '';
  return t('carSpec.rotaryEngine',{code:engine.code,cc:Math.round(engine.litres*1000/sp.rotors),
    rotors:sp.rotors,ports:engine.intakePorts});
}

function specPeaks(sp){
  if(sp.bicycle)return {tQ:79,tR:0,pKw:sp.peakWatts/1000,ps:sp.peakWatts/735.5,pR:75};
  let pKw=0,pR=0;
  const checkPower=rpm=>{
    const kw=deps.engineTorque(rpm,sp)*rpm*Math.PI/30000;
    if(kw>pKw){pKw=kw;pR=rpm}
  };
  // 额定转速可能落在 25 rpm 的采样间隔内，也直接比较扭矩曲线的标定点。
  for(let rpm=sp.idleRpm;rpm<=sp.redline;rpm+=25)checkPower(rpm);
  for(const [rpm] of sp.torqueCurve)if(rpm>=sp.idleRpm&&rpm<=sp.redline)checkPower(rpm);
  const [tR,tQ]=sp.torqueCurve.reduce((peak,point)=>point[1]>peak[1]?point:peak);
  return {tQ:Math.round(tQ),tR,pKw:Math.round(pKw),ps:Math.round(pKw*1.35962),pR};
}
// 规格表的抓地列与驾驶模式无关：自动驾驶与玩家共用同一套 tireGrip（400 已无 AI 加成），
// 车库里看到的就是轮端真实的抓地上限
const accelerationCache=new Map();
function benchmarkAcceleration(sp,surface){
  if(sp.bicycle)return {zeroTo100:null,rolling:null};
  // 缓存键必须含轮胎配置（配方/前后胎宽）与改装签名：轮端 grip 在 490 已乘 tyreGripFac 与宽度因子，
  // 改装改 torqueCurve/mass/brakeForce——改件后面板成绩要跟着重算
  const su=deps.settings.setup[sp.id]||{},key=sp.id+'.'+surface+'.'+(su.tire??sp.tire??1)+'.'+(su.wF??0)+'.'+(su.wR??0)+'.'+deps.upgradeSig(sp.id)+'.'+deps.setupSig(sp.id); // deps.setupSig 兜住定位/悬挂细调——外倾吃纵向、束角吃摩擦圆预算，成绩要跟调校走
  if(accelerationCache.has(key))return accelerationCache.get(key);
  // 规格口径 = 实际轮端物理：400 已无 AI 专属抓地加成，自动驾驶与手动量出同一份成绩
  const result=(()=>{
    const vehicle={spec:sp,position:{x:0,z:0},speed:0,lateral:0,yaw:0,yawRate:0,steerAngle:0,loadAx:0,loadAy:0,wheelspin:0,reverseHold:0,reverseGear:false};
    deps.resetPowertrain(vehicle);
    const wheels=deps.vehicleWheels(sp,()=>surface);
    const controls={throttle:1,brake:0,handbrake:false,steer:0};
    const assists={manual:true,esc:true,tc:true,abs:true,optimalTyres:true}; // 规格面板按最优胎温口径（与能力标定同基准）
    const thresholds=[80,100,120],times=[];
    const dt=1/60;
    for(let frame=0;frame<45/dt&&times.length<thresholds.length;frame++){
      const before=vehicle.speed;
      deps.stepVehicleMotion(vehicle,controls,wheels,surface,dt,assists);
      while(times.length<thresholds.length&&vehicle.speed>=thresholds[times.length]/3.6){
        const threshold=thresholds[times.length]/3.6;
        times.push((frame+(threshold-before)/(vehicle.speed-before))*dt);
      }
    }
    return {zeroTo100:times[1]??null,rolling:times[2]==null?null:times[2]-times[0]};
  })();
  accelerationCache.set(key,result);
  return result;
}
// 规格面板的差速器一行（与 310 的 diff、490 的差速器求解是同一份配置）：预紧 N·m · 加锁/收油锁止占输入扭矩的比例
function diffText(cfg){
  if(!cfg)return t('carSpec.diffOpen');
  if(cfg==='locked')return t('carSpec.diffLocked');
  if(cfg==='motors')return t('carSpec.diffMotors');
  return 'LSD '+Math.round(cfg.preload)+' N·m '+Math.round(cfg.lock*100)+'%'+(cfg.coast!=null&&cfg.coast!==cfg.lock?'/'+Math.round(cfg.coast*100)+'%':'');
}
function diffLabel(sp){
  const d=sp.diff||{},out=[];
  if(sp.drive!=='rwd')out.push(t('carSpec.diffFront',{val:diffText(d.front)}));
  if(sp.drive!=='fwd')out.push(t('carSpec.diffRear',{val:diffText(d.rear)}));
  if(sp.drive==='awd'&&d.centre)out.push(t('carSpec.diffCentre',{val:diffText(d.centre)}));
  return out.join(' · ')||t('carSpec.diffOpen');
}
// accelerationCache 原是 540 的页面全局，545-garage（typeof 守卫）与 verify.js（裸 clear）都要清它——
// 导出只带 clear 的包装，缓存本体保持模块内部。
return {nextCarType,gearboxLabel,rotaryLabel,specPeaks,benchmarkAcceleration,diffText,diffLabel,DRIVE_LABELS,
  accelerationCache:{clear(){accelerationCache.clear()}}};
}
