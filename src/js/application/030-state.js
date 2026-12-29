const {CAR_ORDER, CAR_CATALOG, ASSIST_KEYS, CAR_COLOR_PARTS, validCarColor}=RallyRuntime;
const ASSIST_LABEL=['assist.off','assist.low','assist.standard','assist.full'];
function settingsStorage(){
  try{return localStorage}catch{return null}
}
function loadSettings(){
  const saved=RallyRuntime.readSettings(settingsStorage(),RallyRuntime.CAR_RENAME);
  return RallyRuntime.resolveSettings(saved,{
    touch:isTouch, stageCount:STAGES.length, params
  });
}
function saveSettings(){
  const saved=typeof lessonSettings==='function'?lessonSettings():settings;
  return RallyRuntime.writeSettings(settingsStorage(),saved);
}
const settings=loadSettings();
// i18n：设置解析完立即定语言并翻译静态标记节点（HUD 每帧重绘自然跟随，不用在这里处理）。
// 'auto' 跟随浏览器；<html lang> 与 <title>（Phase 2 起打 data-i18n 标记）随之更新。
setLang(resolveLang(settings.lang,navigator.language));
document.documentElement.lang=getLang()==='zh'?'zh-CN':'en';
// 静态 DOM 翻译：data-i18n 换文本、-html 换 innerHTML（含嵌套标签的段落）、-title/-aria/-placeholder/-content 换属性。
// 只标记模板里的字面文案；动态拼接的字符串由各渲染处直接调 t()。
function applyI18n(root){
  root.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));
  root.querySelectorAll('[data-i18n-html]').forEach(el=>el.innerHTML=t(el.dataset.i18nHtml));
  root.querySelectorAll('[data-i18n-title]').forEach(el=>el.title=t(el.dataset.i18nTitle));
  root.querySelectorAll('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.i18nAria)));
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el=>el.placeholder=t(el.dataset.i18nPlaceholder));
  root.querySelectorAll('[data-i18n-content]').forEach(el=>el.setAttribute('content',t(el.dataset.i18nContent)));
}
applyI18n(document);
const game=new RallyRuntime.GameContext({
  settings, stageDef:STAGES[0], surfaces:SURFACE_PARAMS,
  roadClear:(...args)=>roadClear(...args),
  inLake:(...args)=>inLake(...args),
  withDryParams:fn=>typeof withDryParams==='function'?withDryParams(fn):fn(),
  getWeather:()=>typeof weather==='undefined'?null:weather,
  getSeed:()=>typeof stageSeed!=='undefined'?stageSeed:0
});
if(typeof PHYSICS_WORKER==='string'){
  const source=typeof Worker==='function'&&params.get('worker')!=='0'?PHYSICS_WORKER:null;
  game.prewarmer=RallyRuntime.createPrewarmer(game,source,navigator.hardwareConcurrency||2);
  addEventListener('pagehide',game.prewarmer.close);
}
// 原厂色回落：paint=逐车目录的发布色（spec.paintColor）；roof=车顶专色 ?? 车型 accent ?? 车漆；rim=轮毂专色。
// 引用 CAR_SHAPES/CAR_SPECS 都在调用时（300/310 已载），300 后于此文件也没关系
function carFactoryColor(t,part){
  if(part==='rim'&&!settings.setup[t]?.rimStyle){
    const paint=settings.carColor[t]?.paint;
    const paired=CAR_SPECS[t].paintOptions?.find(option=>option.hex===paint)?.rimColor;
    if(paired)return paired;
  }
  const hex=part==='helmet'?0xf6f4ee:part==='suit'?0x21447d:(part==='paint'||part==='hardtop')?CAR_SPECS[t].paintColor
    :part==='roof'?(CAR_SHAPES[t].roofColor??CAR_SPECS[t].accentColor??CAR_SPECS[t].paintColor)
    :game.simulation.rimDesigns[game.simulation.wheelFace(CAR_SPECS[t],settings.setup[t]?.rimStyle)].color??CAR_SHAPES[t].rimColor;
  return '#'+hex.toString(16).padStart(6,'0');
}
// 可拆硬顶、RF 顶板和标明同色的车顶在清除自定义后跟随车身。
function topMatchesBody(t,part){
  return part==='hardtop'||part==='roof'&&(CAR_SHAPES[t]?.ndTop==='rf'||CAR_SHAPES[t]?.roofMatchesPaint===true);
}
function carColorOf(t,part){
  const c=settings.carColor[t];
  if((topMatchesBody(t,part)&&!c?.[part])||(part==='roof'&&c?.roof==='body'))part='paint';
  if((t==='majesta04'||t==='grs184')&&part==='roof'&&!c?.roof)part='paint';
  return c?.[part]||carFactoryColor(t,part);
}

let {
  CAR_PROTO, CAR_SPECS, COLLISION_CELL, FIXED_DT, MOTION_MAX_STEPS, PLAN_BIG_R, PLAN_BRAKE, PLAN_KMIN,
  PLAN_KT, PLAN_LATINFL, PLAN_MID_R, PLAN_MINI_R, PLAN_SAT_U, PLAN_STEADY_R, PLAN_TIGHT_MARG,
  PLAN_TIGHT_MIN, PLAN_TIGHT_R, PLAN_VGUARD, REF_MASS, SPEC_BASE, SUSP_TIERS, TIRE_PEAK, TIRE_PICKS,
  TIRE_PICK_HINT, TYRE_AMBIENT, TYRE_COMPOUNDS, UPGRADE_CATALOG, UPGRADE_PACKS, addRectZone, addZone,
  advanceMotion, applySetup, applySpec, applyUpgrades, bodyContactPoints,
  buildRaceLine, drivenWheelRpm, engineTorque, ensureRb, factoryWheel, indexObstacles,
  kbSteerCommand, lineGeo, obstacles, placedZones, planAssistOf, planAt, planCaps, planCar, planDown,
  planDriveCtx, planFastU, planLong, planMeasure, planPick,
  planSteady, planSteadyScan, planTightU, planVGuard, rectClear, resetPowertrain,
  resolveVehicleContacts, setupOf, setupSig, steeringRange, stepBrakePressure, stepFleet,
  stepPowertrain, stepVehicleMotion, tireGrip, tireGripBase, tireShape, tireStiffness, totalGearRatio,
  tyreAvgFac, tyreComp, tyreCompEff, tyreDriveFac, tyreFac, tyreGripFac, tyreHotPsi, tyreInit,
  tyrePressureFac, tyreStep, tyreSuspFac, tyreTargetPsi, tyreTempFactor, tyreWidthFac, tyreWidthMm,
  tyreWindow, upgradeOf, upgradeSig, vehicleWheels, zoneFree
}=game.simulation;

let {demoLine, buildDrivePlan, planKey, planLapState, planDrive} =
  RallyRuntime.playerPlanner(game.simulation,game.demo,()=>game.car,()=>game.input.state);
