// 一键套件：整套写入再走同一条 upgradeChanged 落档链（缓存失效 / 存档 / 赛中作废本圈）
function applyPack(type,id){
  const pk=UPGRADE_PACKS.find(p=>p.id===id);
  if(!pk||pk.u.b>=2&&!canFitLargeBrakes(type))return null;
  Object.assign(settings.upgrades[type],defaultUpgrades(),pk.u);
  if(CAR_SPECS[type].bike)settings.upgrades[type].l=0;
  upgradeChanged(type);
  return pk;
}
// 性能缓存统一失效（改装与课程守卫共用；同步清——开课/改件后立刻要按新 spec 重算）
function clearPerfCaches(){
  if(planCaps.cache)planCaps.cache.clear();
  if(typeof accelerationCache!=='undefined')accelerationCache.clear();
}
// 改装落档：spec 重算 + 缓存失效 + 存档 + 比赛中改当前车作废本圈（与 setupChanged 同口径）。
// 必须走完整 applySpec 链：避震硬件档（s）在 545 applySetup 与调校乘子一处组合，只调 applyUpgrades
// 的话 s 升级后 suspK/rideDrop/arb 不会刷新（E2E 实测抓到过）
function upgradeChanged(type){
  applySpec(type);
  for(const car of [game.car,game.ghost])car?.syncWheels?.(type);
  if(type===settings.car)game.race?.markCarChanged();
  saveSettings();
  clearTimeout(_garageHeavy);
  _garageHeavy=setTimeout(()=>{clearPerfCaches();if(demo&&game.track){demo.plan=null;demoPlanWarm(CAR_SPECS[settings.car])}},900);
}
// 改装档步进（车库 UI）：key 是目录签名位 'p'/'w'/'b'/'l'，返回新档位
function canFitLargeBrakes(type){
  const {rimStep}=setupOf(type);
  return game.simulation.wheelSets(CAR_SPECS[type],true).some(s=>s.rimStep===rimStep);
}
function upgradeStep(type,key,dir){
  const cat=Object.values(UPGRADE_CATALOG).find(c=>c.key===key);
  const u=settings.upgrades[type];
  if(key==='b'&&dir>0&&u.b===1&&!canFitLargeBrakes(type))return u.b;
  u[key]=clamp((u[key]||0)+dir,0,cat.max);
  upgradeChanged(type);
  return u[key];
}


// ===== Garage 调校：setup 持久化 / 应用 / 调校浮层与赛中 MFD =====
// setup 按车型存进 settings blob（030 SETUP_FIELDS 定合法域）；applySetup 从出厂基准重算有效 spec 字段写回
// CAR_SPECS——物理、AI 标定、规格面板全部直读 spec，写回即生效。三个派生缓存手动失效。
// 滑条拖动走"轻量即时 + 重算防抖"：spec 写回零开销即时生效；能力标定/驾驶计划重建 900ms 后做一次。
// SPEC_BASE 出厂快照由 315-car-upgrades.js 声明（改装还原基准共用同一份；315 先于本文件装载）——
// 本文件与下游直接引用该名字，不再重复建快照
const FINE_GATED={ride:1,suspF:2,suspR:2,dampF:2,dampR:2,arbF:2,arbR:2};
function fineUnlocked(type,k){const need=FINE_GATED[k];return need==null||upgradeOf(type).s>=need}
function applyAllSetups(){for(const t of CAR_ORDER)applySpec(t)}
// 轻量应用（每 input 事件）：spec 写回即时生效；重算（标定缓存 + 驾驶计划）防抖到松手后
let _garageHeavy=null;
function setupChanged(type){
  applySetup(type);
  for(const car of [game.car,game.ghost])car?.syncWheels?.(type);
  if(type===settings.car)game.race?.markCarChanged(); // 比赛中改当前车作废本圈 PB（车库改别车不影响本圈）
  saveSettings();
  clearTimeout(_garageHeavy);
  _garageHeavy=setTimeout(()=>{
    if(typeof accelerationCache!=='undefined')accelerationCache.clear();
    if(demo&&game.track){demo.plan=null;demoPlanWarm(CAR_SPECS[settings.car])}
  },900);
}
applyAllSetups(); // 启动即把持久化的调校落到 spec（载入顺序：310 spec → 本文件，boot 前）
// —— 车辆颜色自定义（车漆/车顶/轮毂，纯视觉）：写覆盖项 → 两个现存实例直涂 → 存档 → 画像重烘焙 ——
// 与 setup 不同轨：不进 setupSig、不碰物理、不作废本圈（比赛中改色只换皮）。法域在 030 的 CAR_COLOR_RE
const PAINT_SWATCHES=['#f2f4f7','#1d2126','#d92626','#e07b2e','#e8b32a','#4c8967','#22d3ee','#255fb8','#7d2230','#70828f'];
const PAINT_SWATCH_NAMES=['paint.pearlWhite','paint.obsidianBlack','paint.rallyRed','paint.blazeOrange','paint.sunsetYellow','paint.mossGreen','paint.iceCyan','paint.teamBlue','paint.burgundy','paint.gunmetal'];
const PAINT_LABEL={paint:'paint.part.paint',roof:'paint.part.roof',rim:'paint.part.rim',helmet:'paint.part.helmet',suit:'paint.part.suit'};
function setCarColor(type,part,hex){
  if(!CAR_COLOR_PARTS.includes(part)||!CAR_COLOR_RE.test(hex))return;
  (settings.carColor[type]||(settings.carColor[type]={}))[part]=hex.toLowerCase();
  carColorChanged(type);
}
function clearCarColor(type,part){ // 原厂：删覆盖键，空壳一并删（存档保持干净）
  const c=settings.carColor[type];
  if(c&&c[part]){delete c[part];if(!Object.keys(c).length)delete settings.carColor[type];carColorChanged(type)}
}
function carColorChanged(type){
  for(const inst of[game.car,game.ghost])if(inst&&inst.setColor)inst.setColor(type);
  saveSettings();
  if(!CAR_SPECS[type].bicycle&&typeof updateWheelPreview==='function'&&type===carDetailType)updateWheelPreview(type);
  clearTimeout(_paintHeavy);
  _paintHeavy=setTimeout(()=>{if(typeof refreshGaragePortraits==='function')refreshGaragePortraits(type)},300);
}
let _paintHeavy=null;
// —— 步进（调校浮层与车库详情共用）：每格落在 SETUP_FIELDS 合法域的步长网格上，-1/+1 走一格 ——
// 未解锁的细调键（FINE_GATED）步进是 no-op：数值不动、不落档、不触发重算
const SETUP_STEP={bias:.01,migrate:.05,psi:.5,susp:.05,damp:.05,down:.05,steer:.05,drive:.01,
  toeF:.1,toeR:.1,camF:.2,camR:.2,ride:2,suspF:.02,suspR:.02,dampF:.05,dampR:.05,arbF:.05,arbR:.05};
function nextTyreSize(type,k,dir){
  const setup=setupOf(type),sp=CAR_SPECS[type];
  for(let target=setup[k]+dir;target>=-3&&target<=3;target+=dir){
    const set=game.simulation.wheelChange(sp,setup,k,target);
    if(set)return set;
  }
  return null;
}
function selectWheelSet(type,{rimStep,wF,wR}){
  Object.assign(settings.setup[type],{rimStep,wF,wR,rimF:0,rimR:0});
  setupChanged(type);
}
function setupStep(type,k,dir){
  const g=settings.setup[type];
  if(!fineUnlocked(type,k))return g[k];
  if(k==='wF'||k==='wR'){
    const set=nextTyreSize(type,k,dir);
    if(set)selectWheelSet(type,set);
    return g[k];
  }
  const [min,max]=SETUP_FIELDS[k],step=SETUP_STEP[k];
  const v=+clamp((Math.round((g[k]-min)/step)+dir)*step+min,min,max).toFixed(4);
  if(v!==g[k]){g[k]=v;setupChanged(type)}
  return v;
}
// —— 浮层渲染与绑定 ——
const GARAGE_ROWS=[
  {k:'bias',label:'garage.bias',fmt:v=>Math.round(v*100)+'%'},
  {k:'migrate',label:'garage.short.migrate',fmt:v=>Math.round(v*100)+'%'},
  {k:'psi',label:'garage.short.psi',fmt:v=>v.toFixed(1)+' psi'},
  {k:'susp',label:'garage.short.susp',fmt:v=>(SPEC_BASE[settings.car].suspK*v/1000).toFixed(1)+' N/mm'}, // 每角弹簧刚度（N/mm）= 出厂 50 k N/m 级 × 倍率
  {k:'damp',label:'garage.short.damp',fmt:v=>Math.round(SPEC_BASE[settings.car].suspD*v)+' N·s/m'},       // 每角阻尼（N·s/m）
  {k:'wF',label:'garage.short.wF',fmt:()=>{const mm=tyreWidthMm(settings.car,'F');return mm==null?'—':mm+' mm'}},
  {k:'wR',label:'garage.short.wR',fmt:()=>{const mm=tyreWidthMm(settings.car,'R');return mm==null?'—':mm+' mm'}},
  {k:'down',label:'garage.down',fmt:v=>Math.round(v*100)+'%'},
  {k:'steer',label:'garage.short.steer',fmt:v=>Math.round(v*100)+'%'},
  {k:'drive',label:'garage.short.drive',fmt:v=>(v>=0?'+':'')+Math.round(v*100)+'%'},
];
function renderGarage(){
  const panel=$('quick-garage');
  if(!panel)return;
  let links=panel.querySelector('.drive-tools');
  if(nzDriveGarageAvailable()){
    if(!links){
      links=document.createElement('div');
      links.className='drive-tools seg';
      panel.querySelector('header').after(links);
    }
    links.innerHTML='<button data-action="drive-cars">'+t('garage.selectCar')+' <kbd>V</kbd></button>'+
      '<button data-action="drive-paint">'+t('garage.appearance')+'</button>'+
      '<button data-action="drive-upgrades">'+t('garage.parts')+'</button>';
  }else links?.remove();
  const type=settings.car,g=setupOf(type),sp=CAR_SPECS[type];
  panel.querySelectorAll('[data-setup]').forEach(el=>{
    const k=el.dataset.setup,f=GARAGE_ROWS.find(r=>r.k===k);
    const out=panel.querySelector('[data-setup-out="'+k+'"]');if(out)out.textContent=f.fmt(+g[k]);
    if(k==='wF'||k==='wR'){
      for(const b of el.querySelectorAll('.st-btn'))b.disabled=!nextTyreSize(type,k,+b.dataset.dir);
    }
  });
  const drv=panel.querySelector('.stepper[data-setup="drive"]');
  if(drv){const row=drv.closest('.row');if(row)row.classList.toggle('hidden',sp.frontDrive==null)}
  const wear=panel.querySelector('[data-wear]');
  if(wear)syncChoice('wear',settings.wear?'1':'0');
  syncChoice('tire',String(g.tire));
  const tireOut=panel.querySelector('[data-setup-out="tire"]');
  if(tireOut)tireOut.textContent=tyreCompName(type);
  syncGarageLive();
}
// 实时读数（updateHUD 每帧调）：轮胎窗口与环境，浮层开着时才有内容变化
function syncGarageLive(){
  const el=$('garage-live');
  if(!el||openFlyout!=='garage')return;
  const st=game.car&&game.car.tyreState,tAvg=st?(st.t[0]+st.t[1]+st.t[2]+st.t[3])/4:TYRE_AMBIENT,ta=st?.ta??TYRE_AMBIENT;
  const psiCold=setupOf(settings.car).psi,win=tyreWindow(psiCold,settings.car);
  // 热胎压按四轮平均胎温换算（车库里是静止冷胎，热压展示的是"跑起来会到多少"的口径），
  // 目标热压 = 485 tyrePressureFac 的归一点：冷充调到位时热压与它重合，偏离就掉抓地
  const psiHot=tyreHotPsi(psiCold,tAvg,ta),tgt=tyreTargetPsi(settings.car,null,ta);
  const wet=weather?Math.round(weather.wet*100):0;
  el.textContent=t('garage.live',{temp:Math.round(tAvg),lo:Math.round(win.C-win.W/2),hi:Math.round(win.C+win.W/2),hot:psiHot.toFixed(1),tgt:tgt.toFixed(1),amb:Math.round(weather?weather.temp:TYRE_AMBIENT),wet});
}
function bindGarage(){
  const panel=$('quick-garage');
  if(!panel||panel.dataset.bound)return;
  panel.dataset.bound='1';
  // 步进行（无滑块）：−/＋ 各走一格，长按连发；每格都落在 SETUP_FIELDS 合法域的步长网格上。
  // 触屏上滑块很难按准，按钮 + 具体量纲（N/mm、psi、mm）才是可用的调校
  const applyDelta=(k,d)=>{
    const v=setupStep(settings.car,k,d);
    if(k==='wF'||k==='wR'){renderGarage();return}
    const f=GARAGE_ROWS.find(r=>r.k===k),out=panel.querySelector('[data-setup-out="'+k+'"]');
    if(out)out.textContent=f.fmt(v);
  };
  panel.querySelectorAll('.stepper').forEach(stp=>{
    const k=stp.dataset.setup;
    for(const b of stp.querySelectorAll('.st-btn')){
      const dir=+b.dataset.dir;
      let t1=null,t2=null;
      const stop=()=>{clearTimeout(t1);clearInterval(t2);t1=t2=null};
      b.addEventListener('pointerdown',e=>{
        if(e.button!=null&&e.button!==0)return;
        applyDelta(k,dir);
        t1=setTimeout(()=>{t2=setInterval(()=>applyDelta(k,dir),110)},430);
        e.preventDefault();
      });
      for(const ev of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,stop);
    }
  });
  const drv=panel.querySelector('.stepper[data-setup="drive"]');
  if(drv){const row=drv.closest('.row');if(row)row.classList.toggle('hidden',CAR_SPECS[settings.car].frontDrive==null)}
  panel.querySelectorAll('[data-wear]').forEach(b=>b.addEventListener('click',()=>{
    settings.wear=b.dataset.wear==='1';saveSettings();syncSettings();
    game.race&&game.race.message(t(settings.wear?'garage.wearOn':'garage.wearOff'),1.6);
  }));
  // 轮胎配方（分段按钮）：改 tireGrip 的配方因子——计划与轮端同口径，setupSig 变化触发计划重算
  panel.querySelectorAll('[data-tire]').forEach(b=>b.addEventListener('click',()=>{
    settings.setup[settings.car].tire=clamp(+b.dataset.tire,SETUP_FIELDS.tire[0],SETUP_FIELDS.tire[1]);
    setupChanged(settings.car);syncChoice('tire',b.dataset.tire);
    const out=panel.querySelector('[data-setup-out="tire"]');if(out)out.textContent=tyreCompName(settings.car);
    syncTyreCorner(); // 左下角配方条同帧跟随（不依赖 HUD 帧循环）
    game.race&&game.race.message(t('garage.tyreChanged',{name:tyreCompName(settings.car),hint:TIRE_PICK_HINT[settings.setup[settings.car].tire]?tyreHint(settings.setup[settings.car].tire):t('garage.tyreCustom')}),1.8);
  }));
}
bindGarage();
