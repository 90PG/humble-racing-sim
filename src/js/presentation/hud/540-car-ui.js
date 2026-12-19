function nextCarType(){const idx=CAR_ORDER.indexOf(settings.car);return CAR_ORDER[(idx+1)%CAR_ORDER.length]}
const DRIVE_LABELS={rwd:['carSpec.drive.rwd','RWD'],awd:['carSpec.drive.awd','AWD'],fwd:['carSpec.drive.fwd','FWD']};
function selectCar(type,toast=false){
  if(net.roomV2&&net.state!=='lobby'){game.race?.message(t('net.error.state'),1.6);return}
  const tt=CAR_ORDER.includes(type)?type:'c6z06',sp=CAR_SPECS[tt];
  if(tt!==settings.car)game.race?.markCarChanged();
  settings.car=tt;
  if(game.car&&game.car.setType)game.car.setType(tt);
  if(typeof demo!=='undefined')demo.plan=null;
  if(game.race?.state==='title'&&game.prewarmer)game.prewarmer.warm([tt]);
  else demoPlanWarm(sp);
  saveSettings();
  syncSettings();
  if(typeof updateStageUI==='function')updateStageUI();
  refreshGhost(); // 换车即换幽灵：最快圈轨迹与外观一起切到新车（pbKey 按车型分键，各跑各的 PB）
  if(net.on&&net.role)netSync(); // 联机大厅里换车：同步成员表（开赛时房主按成员表建队）
  if(toast&&game.race)game.race.message(t('carSpec.switched',{name:tOr('car.'+tt+'.name',sp.name),mass:sp.mass,drive:t(DRIVE_LABELS[sp.drive][0])}),1.6);
}
function selectCamera(mode){
  cameraMode=game.race.cameraMode=mode;
  resetOrbit(false);
  syncChoice('camera',mode);
  game.race.message(t(mode===0?'view.cam.chase':game.car.spec.bicycle?'mtb.handlebar':'view.cam.hood'),1.1);
}
function specPeaks(sp){
  if(sp.bicycle)return {tQ:79,tR:0,pKw:sp.peakWatts/1000,ps:sp.peakWatts/735.5,pR:75};
  let pKw=0,pR=0;
  const checkPower=rpm=>{
    const kw=engineTorque(rpm,sp)*rpm*Math.PI/30000;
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
  const su=settings.setup[sp.id]||{},key=sp.id+'.'+surface+'.'+(su.tire??sp.tire??1)+'.'+(su.wF??0)+'.'+(su.wR??0)+'.'+upgradeSig(sp.id)+'.'+setupSig(sp.id); // setupSig 兜住定位/悬挂细调——外倾吃纵向、束角吃摩擦圆预算，成绩要跟调校走
  if(accelerationCache.has(key))return accelerationCache.get(key);
  // 规格口径 = 实际轮端物理：400 已无 AI 专属抓地加成，自动驾驶与手动量出同一份成绩
  const result=(()=>{
    const vehicle={spec:sp,position:{x:0,z:0},speed:0,lateral:0,yaw:0,yawRate:0,steerAngle:0,loadAx:0,loadAy:0,wheelspin:0,reverseHold:0};
    resetPowertrain(vehicle);
    const wheels=vehicleWheels(sp,()=>surface);
    const controls={throttle:1,brake:0,handbrake:false,steer:0};
    const assists={manual:true,esc:true,tc:true,abs:true,optimalTyres:true}; // 规格面板按最优胎温口径（与能力标定同基准）
    const thresholds=[80,100,120],times=[];
    const dt=1/60;
    for(let frame=0;frame<45/dt&&times.length<thresholds.length;frame++){
      const before=vehicle.speed;
      stepVehicleMotion(vehicle,controls,wheels,surface,dt,assists);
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
function renderSpecSheets(){
  if(!$('car-spec'))return;
  const sp=game.car?.spec||CAR_SPECS[settings.car],pk=specPeaks(sp);
  const asphalt=benchmarkAcceleration(sp,'tarmac'),gravel=benchmarkAcceleration(sp,'gravel');
  const row=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const seconds=time=>time==null?'—':t('carSpec.approxSec',{sec:time.toFixed(2)});
  const tw=tyreWindow(settings.setup[sp.id]?.psi??25.5,sp.id); // 工作窗口随调校胎压与配方变；抓地因子与它同一个函数（485）
  $('spec-name').textContent=tOr('car.'+sp.id+'.name',sp.name);
  $('spec-overview').innerHTML=[
    row(t('carSpec.z100Dry'),seconds(asphalt.zeroTo100)),
    row(t('carSpec.z100Gravel'),seconds(gravel.zeroTo100)),
    row(t('carSpec.roll80120'),seconds(asphalt.rolling)),
    row(t(sp.speedLimiter===false?'carSpec.estTopSpeed':'carSpec.speedLimit'),Math.round(sp.topSpeed*3.6)+' km/h')
  ].join('');
  $('surface-spec').innerHTML=Object.entries(SURFACE_PARAMS).map(([key,s])=>`<tr>
    <th scope="row">${tOr('surf.'+key,s.label)}</th>
    <td>${s.mu.toFixed(2)}</td>
    <td>${tireGrip(sp,key).toFixed(2)}</td>
    <td>${s.rollDrag.toFixed(2)}</td>
    <td>${Math.round(s.slideGrip*100)}%</td>
  </tr>`).join('');
  if(sp.bicycle){
    $('spec-overview').textContent=t(isTouch?'mtb.touchHelp':'mtb.help');
    $('car-spec').innerHTML=mountainBikeStats(sp,row);
    return;
  }
  const frontWeight=Math.round((sp.wdF||.5)*100);
  const finalStr=sp.highFinal?t('carSpec.dualFinal',{loEnd:sp.highFinal.from-1,lo:sp.final,hiStart:sp.highFinal.from,hiEnd:sp.gears.length,hi:sp.highFinal.ratio.toFixed(3)}):sp.final;
  $('car-spec').innerHTML=[
    row(t('carSpec.mass'),sp.mass+' kg'),
    row(t('carSpec.wheelbase'),sp.wheelbase+' m'),
    sp.bike?row(t('carSpec.seatHeight'),Math.round(sp.bike.seat*1000)+' mm'):row(t('carSpec.track'),sp.axleTracks.map(m=>Math.round(m*1000)).join(' / ')+' mm'),
    row(t('wheel.tyres'),sp.wheelFit.axles.map(w=>w.size).join(' · ')),
    row(t('carSpec.tyreDia'),sp.wheelFit.axles.map(w=>(w.radius*2000).toFixed(1)).join(' / ')+' mm'),
    row(t('carSpec.cgHeight'),sp.cgHeight+' m'),
    row(t('carSpec.driveLabel'),t('carSpec.driveFull.'+sp.drive)),
    sp.bike?row(t('carSpec.rider'),sp.bike.kerb+' + 75 kg'):row(t('carSpec.diff'),diffLabel(sp)),
    // 轮胎按车库当前选择显示（setup.tire / wF·wR）：抓地表与窗口行同口径
    row(t('carSpec.tyreComp'),tyreCompName(sp.id)),
    row(t('carSpec.tyreWidth'),sp.tyreW?t('carSpec.tyreWidthVal',{f:tyreWidthMm(sp.id,'F'),r:tyreWidthMm(sp.id,'R')}):'—'),
    row(t('carSpec.weightDist'),frontWeight+' : '+(100-frontWeight)),
    row(t('carSpec.suspK'),Math.round(sp.suspK/1000)+' kN/m'),
    row(t('carSpec.suspD'),(sp.suspD/1000).toFixed(1)+' kN·s/m'),
    row(t('carSpec.travel'),Math.round((sp.travel||.12)*1000)+' mm'),
    row(t('carSpec.peakTorque'),pk.tQ+' N·m @ '+pk.tR+' rpm'+(sp.electric?t('carSpec.dualMotorNote'):'')),
    row(t('carSpec.peakPower'),pk.pKw+' kW · '+pk.ps+' PS @ '+pk.pR+' rpm'+(sp.burstCapacity?t('carSpec.burstNote'):'')),
    ...(sp.burstCapacity?[row(t('carSpec.cruisePower'),sp.cruisePower/1000+' kW')]:[]),
    row(t('carSpec.pwrWeight'),Math.round(pk.pKw/(sp.mass/1000))+' kW/t'),
    row(t(sp.electric?'carSpec.motorRpm':'carSpec.engineRpm'),(sp.idleRpm||0)+' – '+sp.maxRpm+' rpm'),
    row(t('carSpec.gearbox'),sp.electric?t('carSpec.singleSpeed',{final:sp.final}):
      sp.cvt?t('carSpec.cvt',{max:sp.gears[0],min:sp.cvt.min,final:finalStr}):
      t(sp.bike?'carSpec.sequential':sp.rig?'carSpec.shiftPilot':sp.reverseRatio?'carSpec.gearboxManual':'carSpec.gearboxAuto',{n:sp.gears.length,ratios:sp.gears.join(' / '),final:finalStr})),
    row(t('carSpec.brakes'),(sp.brakeForce/1000).toFixed(1)+' kN ≈ '+(sp.brakeForce/sp.mass/9.81).toFixed(2)+' g'),
    ...(sp.electric?[row(t('carSpec.regen'),sp.regenBrake+' m/s²')]:[]),
    row(t('carSpec.aeroDrag'),(sp.aeroDrag*REF_MASS/.6).toFixed(2)+' m²'),
    row(t('carSpec.downforceCoef'),sp.aeroDownforce),
    row(t('carSpec.downforce250'),'≈ '+Math.round(sp.aeroDownforce*REF_MASS*4822/9.81)+' kg'),
    // 加速/制动能力与上面的抓地表都是"胎温在最优工作窗口内"的口径；驾驶时冷胎抓地约 −8%（街胎冷侧 .92）、过热约 −10%（轮胎面板看实时胎温）
    row(t('carSpec.tyreWindow'),t('carSpec.tyreWindowVal',{lo:(tw.C-tw.W*.5).toFixed(0),hi:(tw.C+tw.W*.5).toFixed(0)}))
  ].join('');
}
