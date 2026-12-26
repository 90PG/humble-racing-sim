// ---------- 车辆规格面板与选车/镜头控制器 ----------
// 纯计算（峰值扭矩/加速基准/差速器文案/nextCarType）在 car-ui.mjs，经 RallyRuntime 暴露；
// 本壳把它们解构回既有全局名（530/542/545/415 与台架的裸调用零改动），DOM 控制器留在这里。
const {specPeaks,benchmarkAcceleration,diffLabel,diffText,nextCarType,DRIVE_LABELS,accelerationCache}=RallyRuntime.createCarUi({
  settings,CAR_ORDER,engineTorque,resetPowertrain,vehicleWheels,stepVehicleMotion,upgradeSig,setupSig,
});
function selectCar(type,toast=false){
  if(net.roomV2&&net.state!=='lobby'){game.race?.message(t('net.error.state'),1.6);return}
  const tt=CAR_ORDER.includes(type)?type:'c6z06',sp=CAR_SPECS[tt];
  if(tt!==settings.car)game.race?.markCarChanged();
  if(RallyRuntime.carFamilyId(settings.car)!==RallyRuntime.carFamilyId(tt))rememberCarCover(settings.car);
  rememberCarCover(tt);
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
function suspensionTravelMm(sp){
  const front=Math.round((sp.travel||.12)*1000);
  return sp.rearTravel?front+' / '+Math.round(sp.rearTravel*1000):front;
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
    row(t(sp.rearTravel?'carSpec.axleTravel':'carSpec.travel'),suspensionTravelMm(sp)+' mm'),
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
