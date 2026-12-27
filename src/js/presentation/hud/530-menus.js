function bikeSizeLabel(sp){
  return sp.bike.frameSize+' · '+sp.wheels.front.marking;
}

function menuShow(which){
  scheduleHomeUrl();
  game.instruments?.hud?.fold();
  game.replay?.sync();
  const open=which!==null;
  $('menu').classList.toggle('open',open);
  $('touch').classList.toggle('on',isTouch&&!open&&!demo.on);
  if(document.body.classList.contains('paused')){
    bigMap?.hide();
    document.body.classList.remove('paused');
  }
  $('finish-screen').classList.toggle('hidden',which!=='finish');
  $('home-screen').classList.toggle('hidden',which!=='home');
  if(which!=='home')game.audio?.stopPreview?.();
  game.audio?.volume();
  if(which==='home'){
    homeStage=homeMapRetryStage>=0?homeMapRetryStage:game.stageIndex;
    homeMapRetryStage=-1;
    homeDrive=settings.drive;
    renderHome(true);
  }
  // 关菜单时把焦点从即将隐藏的按钮上交还：否则 Enter/Space 会被 makeInput 当成「按钮上的按键」放行掉，
  // 手刹（Space）和确认（Enter）在回到赛道后双双失灵。
  if(!open&&$('menu').contains(document.activeElement))document.activeElement.blur();
  closeFlyout();
  closeHomeGarage(); // 车库卡片只属于主菜单语境：进暂停/完赛/关菜单一律收起
  closeNetPanel(); // 联机大厅面板同属主菜单语境
  if(!open)closePanel();
  syncPauseControl();
  syncNzCircuitReturn();
  // 打开即聚焦可见主按钮；主页不能匹配到隐藏的联机入口。
  if(open){
    const screen=$(`${which}-screen`);
    // 主机式：主页页签行不可聚焦，打开菜单直接落当前模式的内容区（课程页签仍是旧体系）。
    if(which==='home'&&homeTab!=='school'){setHomeMode(homeMode,true)}
    else{
      const preferred=which==='home'?screen.querySelector('.home-tabs .on'):screen.querySelector('.btn.primary');
      const target=preferred?.getClientRects().length?preferred:overlayFocusables(screen)[0];
      target?.focus({preventScroll:true});
    }
    refreshMenuHints(); // 完赛/主页提示行随当前设备换名
  }
}
// 所有入口由 race.pause 保存原状态，地图只负责展示和交互。
function pauseShow(){
  game.instruments?.hud?.fold();
  game.replay?.sync();
  $('menu').classList.remove('open');
  $('touch').classList.remove('on');
  game.audio?.stopPreview?.();
  closeFlyout();
  // Driving overlays freeze the current view without opening the pause map.
  if(driveGarage||game.photo?.active||game.ferry?.active)return;
  closeHomeGarage();
  closeNetPanel(); // 联机大厅面板同属主菜单语境
  closePanel();
  document.body.classList.add('paused');
  buildBigMap().showPaused();
  roadMenuState(net.hostPaused);
  $('pause-screen').scrollTop=0;
  syncPauseControl();
  syncNzCircuitReturn();
  $('pause-screen').querySelector('.btn')?.focus({preventScroll:true});
  refreshMenuHints(); // 暂停提示行随当前设备换名
}
let panelOpener=null;
function openPanel(opener=document.activeElement){
  panelOpener=opener;
  padTab=0;controlsFeedback=null;editPadProfile=currentPadProfile();
  closeFlyout();
  $('panel').classList.add('open');
  renderControlsPanel();
  document.querySelectorAll('[data-action="controls"]').forEach(b=>b.setAttribute('aria-expanded','true'));
  $('pad-scroll').scrollTop=0;$('pad-profile').focus({preventScroll:true});
}
function closePanel(returnToFlyout=false){
  const panel=$('panel'),wasOpen=panel.classList.contains('open');
  if(game.input?.capturing)game.input.cancelCapture('close');
  if(panel.contains(document.activeElement))document.activeElement.blur();
  panel.classList.remove('open');
  document.querySelectorAll('[data-action="controls"]').forEach(b=>b.setAttribute('aria-expanded','false'));
  const opener=panelOpener;panelOpener=null;
  if(wasOpen&&opener?.isConnected){
    if(returnToFlyout&&opener.closest('#quick-view.hidden')&&game.input.usingPad)toggleFlyout('view');
    if(opener.getClientRects().length)opener.focus();
  }
}
let openFlyout=null,flyoutOpener=null;
function flyoutButton(key){
  return document.querySelector(`[data-flyout-toggle="${key}"]`);
}
function closeFlyout(restoreFocus=false){
  if(!openFlyout)return;
  const button=flyoutOpener||flyoutButton(openFlyout),panel=$('quick-'+openFlyout);
  if(panel.contains(document.activeElement))document.activeElement.blur();
  panel.classList.add('hidden');
  if(button)button.setAttribute('aria-expanded','false'); // 工具栏按钮可被删（赛段只剩完赛卡入口、驾教只剩暂停卡入口）：querySelector 落空不崩
  openFlyout=null;
  flyoutOpener=null;
  if(restoreFocus&&button)button.focus();
}
// Keep the same filters, paint editor and per-car setup in both garage entry points.
let driveGarage=null;
function isNzDrive(){
  return window.WELLINGTON_HD||game.stageDef?.id==='wellington'||STAGE_REGIONS[game.stageDef?.id]==='nz';
}
function nzDriveGarageAvailable(){
  return isNzDrive()&&
    !net.on&&['racing','countdown','paused'].includes(game.race?.state);
}
function openDriveGarage(section='cars'){
  if(driveGarage||!nzDriveGarageAvailable())return;
  const card=$('quick-car'),dialog=document.createElement('dialog');
  dialog.id='drive-garage';
  dialog.setAttribute('aria-labelledby','quick-car-title');
  closeAssistMenu();
  closeTireMenu();
  closeFlyout();
  closePanel();
  driveGarage={dialog,resume:game.race.state!=='paused',section:section==='cars'?'paint':section};
  if(driveGarage.resume)game.race.pause();
  // The native modal keeps keyboard focus off the map when opened while already paused.
  $('ui').append(dialog);
  dialog.append(card);
  dialog.oncancel=e=>{e.preventDefault();closeHomeGarage()};
  dialog.onclick=e=>{if(e.target===dialog)closeHomeGarage()};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.code==='KeyV'&&!e.repeat&&!e.target.closest('input,select'))closeHomeGarage();
    else overlayNav(e);
  };
  card.querySelector('.spec-note').textContent=t('garage.drivingNote');
  openHomeGarage();
  dialog.showModal();
  if(section!=='cars'){
    carPaintPart='paint';
    showCarDetail(settings.car);
  }else{
    const current=card.querySelector('button[data-car].on,button[data-car-family].on');
    if(current)current.scrollIntoView({block:'nearest'});
    (current||card.querySelector('.quick-close:not(.hidden)')).focus({preventScroll:true});
  }
}
function closeDriveGarage(){
  const {dialog,resume}=driveGarage,card=$('quick-car');
  driveGarage=null;
  dialog.close();
  $('menu').append(card);
  dialog.remove();
  card.querySelector('.spec-note').textContent=t('car.note');
  carDetailType=null;
  if(resume)game.race.resume();
  else $('pause-resume')?.parentElement.focus({preventScroll:true});
}
// —— 主菜单车库详情浮层：主页右侧 #home-car-browser 即车库列表，卡片「自定义」传 detailType 直达该车详情 ——
function openHomeGarage(detailType=null,fromVersions=false){
  closeFlyout();
  closePanel();
  // 已开着再点入口：以当前列表位置为准（详情开着则保持进详情前存的值）
  if(homeGarageOpen()&&!carDetailType)garageListScroll=$('quick-car').querySelector('.car-scroll').scrollTop;
  hideCarDetail();
  $('quick-car').classList.remove('hidden');
  $('home-screen').inert=true;
  renderGarageCars();
  // 选车收卡后再开车库回到上次的列表位置，不拍回顶（首开 garageListScroll=0 即顶部）
  $('quick-car').querySelector('.car-scroll').scrollTop=garageListScroll;
  scheduleHomeUrl();
  if(detailType)showCarDetail(detailType,fromVersions);
  else $('quick-car').focus({preventScroll:true});
  refreshMenuHints(); // 车库卡片提示行随当前设备换名（开卡时主页被 inert，走不到主页刷新）
}
function homeGarageOpen(){return!$('quick-car').classList.contains('hidden')}
function closeHomeGarage(reveal=true){
  const card=$('quick-car');
  if(!homeGarageOpen())return;
  // 收卡前记下列表位置（详情开着时以进详情前存的为准），下次开车库恢复
  if(!carDetailType)garageListScroll=card.querySelector('.car-scroll').scrollTop;
  const previous=carDetailType;
  if(card.contains(document.activeElement))document.activeElement.blur();
  card.classList.add('hidden');
  $('home-screen').inert=false;
  hideCarDetail();
  if(driveGarage){closeDriveGarage();return}
  if($('menu').classList.contains('open')&&!$('home-screen').classList.contains('hidden')){
    renderHome(reveal);
    const target=homeBrowsing?((previous&&carBrowserButton($('home-cars'),previous,'home-custom'))||$('home-cars').querySelector('.home-card.on .hc-pick')):
      $('home-view-main').querySelector('[data-hero="customize"]');
    target?.focus({preventScroll:true});
  }
}
function renderNavPanel(){const box=$('nav-poi-list');if(!box)return;box.innerHTML='';navPoiList().forEach(p=>{const b=document.createElement('button');b.className='btn'+(nav.active&&nav.poi===p.i?' primary':'');b.dataset.navpoi=p.i;b.textContent=trName(p.n);box.appendChild(b)});const off=$('nav-clear');if(off)off.classList.toggle('hidden',!nav.active)}
let navSearchSeq=0,navSearchTimer=0;
function renderNavRoadResults(results,searchTrack,query,pending=false){
  const box=$('nav-road-results'),status=$('nav-road-status');
  box.replaceChildren();
  status.textContent=results.length?t('navMsg.pickRoad')
    :pending?t('navMsg.searchingAddr')
    :game.track.nation?t('navMsg.notFoundLoaded'):t('navMsg.notFound');
  for(const item of results){
    const distance=Math.sqrt(item.distance2);
    const area=item.area?trName(item.area):'';
    const detail=fmtDist(distance);
    const button=document.createElement('button'),head=document.createElement('span');
    const name=document.createElement('strong'),badge=document.createElement('em'),meta=document.createElement('small');
    button.type='button';button.className='btn nav-road-result';
    head.className='nav-res-head';
    name.textContent=trName(item.label);
    badge.className='nav-res-kind';badge.textContent=t('nav.kind.'+item.kind);
    meta.textContent=[area,detail].filter(Boolean).join(' · ');
    head.append(name,badge);button.append(head,meta);box.append(button);
    button.addEventListener('click',()=>{
      if(game.track!==searchTrack){renderNavRoadSearch();$('nav-road-query').focus();return}
      let next=item;
      if(item.index>=0){
        const target=navSearchRoadTarget(item.index,item.label);
        if(target>=0)next={...item,index:target};
      }
      closeFlyout();
      buildBigMap().previewPlace(next);
    });
  }
}
function renderNavRoadSearch(){
  const query=$('nav-road-query').value.trim(),box=$('nav-road-results');
  const status=$('nav-road-status'),landmarks=$('nav-poi-row');
  clearTimeout(navSearchTimer);
  const seq=++navSearchSeq;
  box.replaceChildren();
  landmarks.classList.toggle('hidden',!!query);
  if(!query){
    status.textContent=game.track.nation?t('navMsg.searchLoaded'):'';
    return;
  }
  const searchTrack=game.track,results=navSearchPlaces(query);
  const needAsync=typeof navShouldSearchAsync==='function'&&typeof navSearchPlacesAsync==='function'&&navShouldSearchAsync(query,results);
  renderNavRoadResults(results,searchTrack,query,needAsync);
  if(!needAsync)return;
  navSearchTimer=setTimeout(()=>{
    navSearchPlacesAsync(query).then(asyncResults=>{
      if(seq!==navSearchSeq||game.track!==searchTrack||$('nav-road-query').value.trim()!==query)return;
      renderNavRoadResults(asyncResults,searchTrack,query,false);
    }).catch(()=>{
      if(seq!==navSearchSeq||game.track!==searchTrack||$('nav-road-query').value.trim()!==query)return;
      renderNavRoadResults(results,searchTrack,query,false);
    });
  },120);
}
function toggleFlyout(key,focus=false,opener=null){
  if(key==='school'&&typeof renderLessonList==='function')renderLessonList();
  if(key==='nav'&&(!game.track||!game.track.roam)){if(game.race)game.race.message(t('navMsg.roamOnly'),2);return}
  if(key==='seed'&&game.track&&(game.track.roam||game.track.real)){if(game.race)game.race.message(game.track.real?t('navMsg.seedReal'):t('navMsg.seedRoam'),1.6);return}
  if(openFlyout===key){closeFlyout(focus);return}
  closeFlyout();
  closePanel();
  openFlyout=key;
  flyoutOpener=opener||flyoutButton(key);
  const panel=$('quick-'+key);
  if(key==='seed')syncSeedUI();
  if(key==='view')syncSettings();
  panel.classList.remove('hidden');
  const button=flyoutButton(key);
  if(button)button.setAttribute('aria-expanded','true');
  if(key==='info')renderSpecSheets();
  if(key==='garage')renderGarage();
  // 种子面板打开即聚焦并全选输入框：直接打数字回车就换赛道。此前焦点落在浮层面板上，得再精确点一下输入框
  // 才能打字——点偏一下焦点就回游戏层，键入丢失，Esc 一按面板又被自己关掉（实测「没法输入种子」的根因）
  if(key==='seed'){$('seed-input').focus();$('seed-input').select()}
  else if(key==='nav'){renderNavPanel();renderNavRoadSearch();if(focus)$('nav-road-query').focus()}
  else if(focus&&game.input.usingPad){
    const items=overlayFocusables(panel);
    const target=items.find(el=>!el.classList.contains('quick-close'));
    if(key==='info')panel.querySelector('.spec-scroll').scrollTop=0;
    (key==='info'?panel.querySelector('.spec-scroll'):target||items[0])?.focus({preventScroll:true});
    panel.scrollTop=0;
  }else if(focus)panel.focus();
}
function syncPauseControl(){
  const paused=game.race?.state==='paused';
  $('hud-pause').querySelector('span').textContent=paused?t('pauseBtn.resume'):t('pauseBtn.pause');
  $('hud-pause').setAttribute('aria-expanded',String(paused));
}
function syncChoice(name,value){
  document.querySelectorAll(`[data-${name}]`).forEach(button=>{
    const selected=button.getAttribute('data-'+name)===String(value);
    button.classList.toggle('on',selected);
    button.setAttribute('aria-pressed',String(selected));
  });
}
function assistAvailable(key){
  const spec=CAR_SPECS[settings.car];
  return !spec?.bicycle&&(key!=='motoAid'||!!spec?.bike);
}
function syncSpeedLimiterSpecs(){
  for(const [id,sp] of Object.entries(CAR_SPECS)){
    const override=settings.speedLimiter?.[id];
    if(typeof override==='boolean')sp.speedLimiter=override;
  }
}
function toggleSoftTop(){
  const roof=game.car?.softTop;
  if(!roof||flying)return;
  roof.toggle(closed=>{
    syncRoofButton();
    game.race.message(t(closed?'toast.roof.closed':'toast.roof.open'),1.3);
  });
  syncRoofButton();
}
function syncRoofButton(){
  const button=$('hud-roof'),roof=game.car?.softTop;
  const visible=!!roof&&!flying;
  if(button.classList.contains('hidden')===visible)button.classList.toggle('hidden',!visible);
  if(!visible)return;
  if(button.disabled!==roof.moving)button.disabled=roof.moving;
  if(button.classList.contains('on')===roof.closed)return;
  button.classList.toggle('on',roof.closed);
  button.setAttribute('aria-pressed',String(roof.closed));
}
function syncPopupButton(){
  const button=$('hud-popups'),lights=game.car?.popups;
  const visible=!!lights&&!flying;
  if(button.classList.contains('hidden')===visible)button.classList.toggle('hidden',!visible);
  if(!visible||button.classList.contains('on')===lights.up)return;
  button.classList.toggle('on',lights.up);
  button.setAttribute('aria-pressed',String(lights.up));
}
function togglePopups(){
  const lights=game.car?.popups;
  if(!lights||flying)return;
  lights.up=!lights.up;
  syncPopupButton();
  game.race.message(t(lights.up===lights.autoUp?'toast.popups.auto':lights.up?'toast.popups.on':'toast.popups.off'),1.3);
}
function rsDriftAvailable(){
  return game.car?.spec?.id==='focusrs'&&!demo.on&&!flying&&(!net.on||net.roomV2);
}
function toggleRsDrift(){
  if(!rsDriftAvailable())return;
  closeAssistMenu();
  game.car.rsDrift=!game.car.rsDrift;
  syncSettings();
  game.race.message(t(game.car.rsDrift?'toast.rsDrift.on':'toast.rsDrift.off'),2);
}
// "指定时刻"输入行：仅 custom 模式显示；两框显示 settings.daylightAt 在赛段时区的墙钟。
// 只在值不同时写回，输入过程中不会把光标重置。
function syncDaylightCustom(){
  const row=$('daylight-custom-row');
  if(!row)return;
  const on=lightMode()==='custom';
  row.classList.toggle('hidden',!on);
  // 联机房间里的时段由房主决定：只有房主能动这两框
  row.querySelectorAll('input').forEach(i=>i.disabled=!!net.environment&&!roomTimeControl());
  if(!on)return;
  const zone=stageTimeZone();
  // 房间里显示中继已确认的指定时刻
  const at=net.environment?(net.config?.timeAt??net.environment.utc):settings.daylightAt;
  const {date,time}=RallyRuntime.zonedParts(at??Date.now(),zone);
  const fill=(id,value)=>{const i=$(id);if(i.value!==value)i.value=value};
  fill('daylight-date',date);fill('daylight-time',time);
  $('daylight-zone').textContent=t('view.dl.zone',{zone});
}
function syncSettings(){
  syncPopupButton();
  syncRoofButton();
  const driftButton=$('hud-rs-drift'),available=rsDriftAvailable();
  if(!available&&game.car)game.car.rsDrift=false;
  const drift=available&&!!game.car.rsDrift;
  driftButton.classList.toggle('hidden',!available);
  driftButton.classList.toggle('on',drift);
  driftButton.setAttribute('aria-pressed',String(drift));
  if(assistMenuFor&&!assistAvailable(assistMenuFor))closeAssistMenu();
  syncSpeedLimiterSpecs();
  document.querySelectorAll('[data-assist]').forEach(b=>{
    const key=b.dataset.assist,lvl=assistLevel(settings[key]),on=key==='speedLimiter'?CAR_SPECS[settings.car]?.speedLimiter===true:!!lvl;
    if(drift&&(key==='esc'||key==='tc')){
      b.disabled=true;
      b.classList.remove('hidden');
      b.classList.toggle('on',key==='esc');
      b.setAttribute('aria-pressed',String(key==='esc'));
      b.querySelector('small').textContent=key==='esc'?'RS':t('common.off');
      return;
    }
    b.disabled=!assistAvailable(key);
    b.classList.toggle('hidden',b.disabled);
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',String(on));
    // ESC/TC 显示档位字（全/标准/低/关），ABS 仍是开/关
    b.querySelector('small').textContent=key==='speedLimiter'?(on?t('tb.speedLimiter.on'):t('tb.speedLimiter.off')):(key==='abs'||key==='motoAid')?(on?t('common.on'):t('common.off')):t(ASSIST_LABEL[lvl]);
  });
  syncChoice('quality',settings.quality);
  syncChoice('lang',settings.lang);
  // 房间里天气/车流仍归房间面板；时段这一排房主可用（"自动"没有房间对应项，照旧禁用）
  const roomHost=!!roomTimeControl();
  document.querySelectorAll('[data-climate],[data-daylight],[data-traffic],[data-action="environment-auto"]').forEach(b=>{
    b.disabled=!!net.environment&&!(roomHost&&b.dataset.daylight&&b.dataset.daylight!=='auto');
  });
  syncChoice('climate',weatherMode());
  syncChoice('daylight',lightMode());
  syncDaylightCustom();
  syncChoice('mute',settings.muted?'1':'0');
  syncChoice('car',settings.car);
  const cycling=CAR_SPECS[settings.car]?.bicycle;
  for(const [key,label] of [['gas','pedal'],['hand','hop']]){
    const button=document.querySelector(`#touch [data-control="${key}"]`);
    if(button){
      const rearBrake=key==='hand'&&CAR_SPECS[settings.car]?.bike&&!cycling;
      button.dataset.i18n='touch.'+(cycling?label:rearBrake?'rearBrake':key);
      button.textContent=t(button.dataset.i18n);
    }
  }
  syncChoice('camera',cameraMode);
  if(game.instruments){
    syncChoice('dashboard',settings.dashboard);
    if(game.car?.spec)updateHudInstruments(game.car.spec);
  }
  syncChoice('tour',settings.autoTour?'1':'0');
  $('traffic-row')?.classList.toggle('hidden',!trafficAvailable());
  syncChoice('traffic',settings.traffic);
  const drive=$('hud-drive');
  drive.querySelector('span').textContent=demo.on?t('menu.driveAuto'):t('menu.driveManual');
  drive.classList.toggle('on',!demo.on);
  // 车库已搬进主菜单卡片，#hud-car 按钮不复存在；当前车名由主页车辆卡片与车库卡片自身呈现
  $('volume').value=Math.round(settings.volume*100);
  $('volume-out').textContent=settings.muted?t('toast.muted'):Math.round(settings.volume*100)+'%';
  $('fov').value=settings.fov;
  $('fov-out').textContent=settings.fov+'°';
  if(openFlyout==='info')renderSpecSheets();
  if(openFlyout==='garage')renderGarage();
}
// 语言切换（550 的 data-lang 入口）：写设置 → 换目录 → 刷静态标记节点与已开面板。
// HUD 每帧重绘自动跟随；toast/结算文案在下次触发时出新语言；3D 世界烘焙字（广告牌/课程门牌）下次载入赛道时重建。
function setLanguage(pref){
  settings.lang=pref;saveSettings();
  setLang(resolveLang(pref,navigator.language));
  document.documentElement.lang=getLang()==='zh'?'zh-CN':'en';
  applyI18n(document);
  syncSettings();
  syncPauseControl(); // HUD 暂停/继续按钮是状态机写入，不刷新就停在旧语言
  const sc=$('stage-coord');if(sc)sc.textContent=t('bigmap.coord.btn'); // 赛段面板的坐标传送钮是运行时创建的
  if(typeof NATIONS!=='undefined'&&NATIONS)for(const n of Object.values(NATIONS))n.refreshTexts?.(); // 全国卡文案烘在数据里，切语言需原位重刷
  if(typeof updateStageUI==='function'&&game.stageDef&&game.track)updateStageUI(); // stage-label/scene/sub/进度名/重启钮/赛段列表=赛段构建时一次性写入
  renderHomeSites();
  if(!$('home-screen').classList.contains('hidden'))renderHome();
  if(homeGarageOpen()){renderGarageCars();if(carDetailType)renderCarDetail(carDetailType)}
  if(typeof renderSpecSheets==='function')renderSpecSheets();
  if(openFlyout==='nav'){renderNavPanel();renderNavRoadSearch()}
  if($('panel').classList.contains('open'))renderControlsPanel();
  if(bigMap?.isOpen())bigMap.refresh?.();
}
// —— 赛道缩略图：数据驱动的俯视小图（缓存 dataURL，每个赛段只画一次）——
// 真实赛道 = st.points 官方中心线（精确形状）；拉力赛段 = 固定样例种子跑路线生成器（代表形状，实际赛道随机）；
// 东京漫游 = ROAM_ROADS 路网。底色取赛段 fog 色做天→地渐变。失败只留底色卡，不挡菜单。
const HOME_THUMBS={};
function thumbShade(col,f){ // f<1 变暗：fog/sun 色号（0x… 数字或 '#…' 串）→ rgb()
  const h=typeof col==='number'?'#'+col.toString(16).padStart(6,'0'):String(col);
  const n=parseInt(h.replace('#',''),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;
  return 'rgb('+Math.min(255,Math.round(r*f))+','+Math.min(255,Math.round(g*f))+','+Math.min(255,Math.round(b*f))+')';
}
function strokeRouteThumb(ctx,pts,closed){
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(const[x,z]of pts){if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z}
  const w=x1-x0||1,h=z1-z0||1,mx=22,my=18,sc=Math.min((240-mx*2)/w,(135-my*2)/h);
  const ox=(240-w*sc)/2-x0*sc,oz=(135-h*sc)/2-z0*sc;
  ctx.beginPath();
  pts.forEach(([x,z],i)=>{const px=x*sc+ox,pz=z*sc+oz;i?ctx.lineTo(px,pz):ctx.moveTo(px,pz)});
  if(closed)ctx.closePath();
  ctx.lineJoin='round';ctx.lineCap='round';
  ctx.strokeStyle='rgba(8,14,20,.5)';ctx.lineWidth=5.5;ctx.stroke(); // 暗外圈
  ctx.strokeStyle='#f4edda';ctx.lineWidth=2.2;ctx.stroke();
  const[fx,fz]=pts[0]; // 起点琥珀点
  ctx.fillStyle='#f6c976';ctx.beginPath();ctx.arc(fx*sc+ox,fz*sc+oz,3.4,0,6.284);ctx.fill();
  ctx.strokeStyle='rgba(8,14,20,.6)';ctx.lineWidth=1;ctx.stroke();
}
function stageThumb(i,mark=null){
  const s=STAGES[i],key='st.'+s.id+(mark?'.'+mark.n:'');
  if(HOME_THUMBS[key])return HOME_THUMBS[key];
  // 缩略图按 2× 栅格绘制，最终以 240×135 CSS 像素显示，减轻行政区边缘的锯齿。
  const raster=2,cv=document.createElement('canvas');cv.width=240*raster;cv.height=135*raster;
  const ctx=cv.getContext('2d');ctx.scale(raster,raster);
  const g=ctx.createLinearGradient(0,0,0,135);
  g.addColorStop(0,thumbShade(s.fog[0],1.02));g.addColorStop(1,thumbShade(s.fog[0],.34));
  ctx.fillStyle=g;ctx.fillRect(0,0,240,135);
  try{
    if(s.cityMap){
      // 全国赛道卡：取景=赛道环本身（NATION_TRACKS 世界坐标，RT 同款描线+起点琥珀点）——
      // 入口卡的缩略图必须长得像那个具体地方，不是国土框
      if(s.circuitTrack&&s.nat&&typeof NATION_TRACKS!=='undefined'&&NATION_TRACKS&&NATION_TRACKS[s.nation]){
        const t=NATION_TRACKS[s.nation].find(q=>q.id===s.nat.id);
        if(t)strokeRouteThumb(ctx,t.loop,true);
      }else{
      // 纵断卡（id=国家 key）全国取景：干线 bounds 定框，索引已收录区的轮廓+路网全部入画
      // （试点索引区少时也是「国土框里的一角」，不会和区卡缩略图长得一样）；区卡用本区数据；三城旧漫游走 api 兜底
      const trail=s.nation&&s.id===s.nation,api=cityStageApi(s),N=trail?NATIONS[s.nation]:null;
      const js=trail?N.cfg.index:(s.nat?[s.nat]:[]);
      // 海域也在部分大区的加载范围内。只给菜单换陆地轮廓，保留原有加载边界。
      const nz=s.nation==='nz';
      const rings=js.flatMap(j=>(nz && typeof NZ_THUMB_LAND!=='undefined' && NZ_THUMB_LAND[j.id]) ||
        (Array.isArray(j.outline)?j.outline:[])).filter(o=>o?.length>=6);
      // 区卡取景=outline 并集 bbox（海岸线剪影充满卡片——島嶼県諸岛不再缩在行政 envelope 角落）；
      // 纵断卡仍按干线 bounds 定框。outline 缺席时回退 j.bounds / api.bounds。
      const outlineBox=rings.reduce((b,o)=>{
        for(let k=0;k<o.length;k+=2)
          b=b?[Math.min(b[0],o[k]),Math.min(b[1],o[k+1]),Math.max(b[2],o[k]),Math.max(b[3],o[k+1])]:[o[k],o[k+1],o[k],o[k+1]];
        return b;
      },null);
      const bounds=(trail&&N&&N.cfg.trunk)?N.cfg.trunk.bounds:(outlineBox||(js.length?js.reduce((b,j)=>[Math.min(b[0],j.bounds[0]),Math.min(b[1],j.bounds[1]),Math.max(b[2],j.bounds[2]),Math.max(b[3],j.bounds[3])],[1e9,1e9,-1e9,-1e9]):api.bounds));
      const [x0,z0,x1,z1]=bounds;
      const scale=Math.min(216/(x1-x0),112/(z1-z0)),ox=120-(x0+x1)*scale*.5,oz=67.5-(z0+z1)*scale*.5;
      ctx.lineJoin='round';ctx.lineCap='round';
      // Region maps are cutouts: preserve alpha outside their land outlines.
      // Circuit and city thumbnails without an outline retain their backdrop.
      const transparentLand=!!s.nation&&rings.length>0;
      if(transparentLand)ctx.clearRect(0,0,240,135);
      for(const o of rings){
          ctx.beginPath();
          ctx.moveTo(o[0]*scale+ox,o[1]*scale+oz);
          for(let k=2;k<o.length;k+=2)ctx.lineTo(o[k]*scale+ox,o[k+1]*scale+oz);
          ctx.closePath();
          if(transparentLand){ctx.fillStyle=nz?'#537260':thumbShade(s.fog[0],.72);ctx.fill()}
          // 暗描边托住浅色区界，避免复杂拐点在卡片尺寸下发虚或出现尖刺。
          ctx.strokeStyle='rgba(8,18,23,.72)';ctx.lineWidth=nz ? (trail ? .9 : 1.9) : 2.8;ctx.stroke();
          ctx.strokeStyle=nz?'#b9dacc':'#91a79e';ctx.lineWidth=nz ? (trail ? .42 : .9) : 1.05;ctx.stroke();
      }
      ctx.lineCap='round';
      if(transparentLand){
        ctx.save();ctx.beginPath();
        for(const o of rings){
          ctx.moveTo(o[0]*scale+ox,o[1]*scale+oz);
          for(let k=2;k<o.length;k+=2)ctx.lineTo(o[k]*scale+ox,o[k+1]*scale+oz);
          ctx.closePath();
        }
        ctx.clip();
      }
      const previews=js.length?js.flatMap(j=>j.preview||[]):api.preview;
      // 预览包保留 rank 3–5 的支路；按层级先细后粗绘制，补足大区缩略图的路网密度，
      // 同时让支路退到区界和主路后面，不把浅色底图压成一团。
      for(const rank of [5,4,3,2,1,0]){
        ctx.beginPath();
        for(const p of previews){
          if(p[0]!==rank)continue;
          ctx.moveTo(p[1]*scale+ox,p[2]*scale+oz);
          for(let k=3;k<p.length;k+=2)ctx.lineTo(p[k]*scale+ox,p[k+1]*scale+oz);
        }
        if(rank>=3){ctx.strokeStyle='rgba(190,198,190,.62)';ctx.lineWidth=rank===5 ? .42 : rank===4 ? .5 : .62}
        else{ctx.strokeStyle=rank===2?'#d6d2bd':'#f4edda';ctx.lineWidth=rank===2 ? .8 : 1.05}
        ctx.stroke();
      }
      if(transparentLand)ctx.restore();
      if(mark&&nz){
        const px=mark.x*scale+ox,pz=mark.z*scale+oz;
        ctx.beginPath();ctx.arc(px,pz,5,0,Math.PI*2);
        ctx.fillStyle='#ffc659';ctx.fill();
        ctx.strokeStyle='#162b38';ctx.lineWidth=1.7;ctx.stroke();
        ctx.beginPath();ctx.arc(px,pz,9,0,Math.PI*2);
        ctx.strokeStyle='#fff6dc';ctx.lineWidth=1.15;ctx.stroke();
      }
      }
    }else{
      let pts=null;
      if(s.points)pts=s.points; // 真实赛道：官方中心线
      else{ // 拉力：固定样例种子代表形状（实际赛道每次随机）
        const gen=generateStagePoints(s,mulberry32(9173+i*7919));
        if(gen&&gen.long){pts=[];for(let k=0;k<gen.n;k++)pts.push([gen.pts[k*2],gen.pts[k*2+1]])}
        else if(gen&&gen.length)pts=gen;
      }
      if(pts)strokeRouteThumb(ctx,pts,!!s.circuit);
    }
  }catch(e){/* 缩略图失败不挡菜单 */}
  return HOME_THUMBS[key]=cv.toDataURL('image/png');
}
// —— 菜单分类（UI 层归档，不进 STAGES/CAR_SPECS——那两份是台架共链数据）——
let homeTab='race',homeStage=0,homeDrive='auto';
const STAGE_REGIONS={bayin:'rally',muchen:'rally',danxia:'rally',duku:'rally',changbai:'rally',circuit:'rally',beijing:'roam',wellington:'roam',
  tsukuba:'jp',okayama:'jp','fuji-speedway':'jp',suzuka:'jp',goldenport:'intl',
  manfeild:'nz','laguna-seca':'intl',bathurst:'intl',spa:'intl',interlagos:'intl',nordschleife:'intl'}; // manfeild=新西兰 Feilding 的真实赛道，跟日本四 Circuit 入『日本』同理归『新西兰』
if(window.WELLINGTON_HD&&!LESSONS.length)document.querySelector('[data-home-tab="school"]')?.classList.add('hidden'); // 课程全跑在被剔除的场地上，整页收掉
// 姊妹站互跳（三站架构）：主界面页签行右端一排小链接，普通跳转去对方站（对方站头部同样有回跳）。
// window.WORLD_SITES 只在分站构建注入（build.js 顶部 WORLD_SITES 表，随数据块头注入）；单文件与全量 main 构建缺席 → 导航保持 hidden
const HOME_SITES=Array.isArray(window.WORLD_SITES)?window.WORLD_SITES:[];
function renderHomeSites(){
  const sn=$('home-sites');
  if(!HOME_SITES.length||!sn)return;
  sn.hidden=false;
  sn.innerHTML='<span>'+t('menu.moreMaps')+'</span>'+HOME_SITES.map(s=>`<a href="${localSiteUrl(s.url)}" title="${t('site.'+s.id+'.title')}">${t('site.'+s.id+'.name')}</a>`).join('');
}
renderHomeSites();
for(const key of Object.keys(NATIONS)){
  const region=key==='japan'?'jp':'nz';
  STAGE_REGIONS[key]=region;
  for(const j of NATIONS[key].cfg.index)STAGE_REGIONS[key+'-'+j.id]=region;
}
for(const s of STAGES){
  if(s.circuitTrack)STAGE_REGIONS[s.id]=s.nation==='nz'?'nz':'jp';
  else if(s.region)STAGE_REGIONS[s.id]=s.region;
}
// 分站内容策略（build.js 仅 japan 口味注入 window.WEB_SITE）：日本站=纯日本内容——47 県大区 +
// 筑波/铃鹿/富士/冈山 FR 真实位赛道卡（目的地条目）；随机拉力/国际赛道/新西兰卡不进选择器，
// 课程按场地区域过滤（只剩筑波两课），巡游同口径。主站(base)/单文件(main)/新西兰站缺席或
// 非 japan → SITE_REGIONS=null 全放行；FR 全国卡（japan-circuit-* 等）不在 STAGE_REGIONS 表，
// 用 s.nation 归区。
const WEB_SITE=window.WEB_SITE||'';
const SITE_REGIONS=WEB_SITE==='japan'?['jp']:null;
const siteStageOk=s=>!s||!s.menuFallback&&(window.WELLINGTON_HD?nzMapEntry(s):
  !SITE_REGIONS||SITE_REGIONS.includes(STAGE_REGIONS[s.id]??(s.nation==='japan'?'jp':s.nation==='nz'?'nz':undefined)));
if(SITE_REGIONS)for(let i=LESSONS.length-1;i>=0;i--){const st=STAGES.find(s=>s.id===LESSONS[i].stage);if(!st||!siteStageOk(st))LESSONS.splice(i,1)}
if(SITE_REGIONS&&!LESSONS.length)document.querySelector('[data-home-tab="school"]')?.classList.add('hidden');
window.SITE_STAGE_OK=siteStageOk; // 400-ai-mode nextStage 巡游同口径跳过（台架等无 530 环境用 typeof 守卫）
// 主页和车库共用浏览条件。筛选只重绘当前列表，不改出战车、存档或赛道。
// view（品牌/类别/地区分节档位）是目录形态不是筛选条件：reset 保留，切换时记 localStorage。
const CAR_VIEW_KEY='carBrowserView';
const carCriteria={view:(()=>{try{const v=localStorage.getItem(CAR_VIEW_KEY);
  return RallyRuntime.CAR_VIEWS.includes(v)?v:'make'}catch(e){return 'make'}})()};
// Each family keeps its last selected trim even after switching cars.
const CAR_COVERS_KEY='carFamilyCovers';
const carCovers=(()=>{
  try{return new Map(JSON.parse(localStorage.getItem(CAR_COVERS_KEY)))}catch{return new Map()}
})();
function rememberCarCover(id){
  const family=RallyRuntime.carFamilyId(id);
  if(!family||carCovers.get(family)===id)return;
  carCovers.set(family,id);
  try{localStorage.setItem(CAR_COVERS_KEY,JSON.stringify([...carCovers]))}catch{/* Session only. */}
}
let browseCars,homeCarControls,garageCarControls;
function carMatches(){
  browseCars??=RallyRuntime.createCarCatalog({order:CAR_ORDER,specs:CAR_SPECS,prototypes:CAR_PROTO,
    peaks:specPeaks,upgradeSig,acceleration:benchmarkAcceleration});
  const view=browseCars(carCriteria);
  view.cards=RallyRuntime.carModelCards(view.results,settings.car,carCriteria.sort,carCovers);
  return view;
}
function carBrowserButton(root,id,action){
  const family=RallyRuntime.carFamilyId(id);
  return root.querySelector(`[data-${action}="${id}"]`)||
    (family&&root.querySelector(`[data-car-family="${family}"]`));
}
function showCarVersions(trigger,focusId){
  const card=carMatches().cards.find(item=>item.family===trigger.dataset.carFamily);
  if(!card)return;
  const garage=!!trigger.closest('#quick-car');
  scheduleHomeUrl();
  RallyRuntime.openCarVariants({
    root:$('ui'),card,trigger,focusId,current:settings.car,photos:GARAGE_IMAGES,
    onClose:scheduleHomeUrl,
    choose(id,keyboard){
      if(garage)return chooseGarageCar(id);
      chooseHomeCar(id,trigger,keyboard);
    },
    customize(id){
      game.audio.stopPreview();
      if(garage)showCarDetail(id,true);
      else openHomeGarage(id,true);
    }
  });
}
function changeCarFilter(key,value){
  scheduleHomeUrl();
  if(key==='reset'){
    for(const k of Object.keys(carCriteria))if(k!=='view')delete carCriteria[k];
  }else{
    carCriteria[key]=value;
    if(key==='view'){try{localStorage.setItem(CAR_VIEW_KEY,value)}catch(e){/* 存不进就只在本次会话生效 */}}
  }
  if(homeGarageOpen()){
    renderGarageCars();
    $('quick-car').querySelector('.car-scroll').scrollTop=0;
  }else renderHomeCars(false,true);
}
// 目录分节（主页 #home-cars 与车库 #car-choices 共用）：筛选结果按当前档位分桶成
// 「节标题 + 组内卡片网格」。节标题的折叠走 550 的 data-car-sec 分支就地翻转，不重渲、不丢滚动位。
const carSectionFold={};
function carSectionLabel(viewKey,key){
  return t(viewKey==='group'?'menu.carfilter.'+key:viewKey==='region'?'cars.region.'+key:'cars.make.'+key);
}
function renderCarSections(list,cardHtml,garage=false){
  const viewKey=carCriteria.view||'make';
  const render=item=>item.versions?RallyRuntime.carFamilyCard(item,settings.car,GARAGE_IMAGES,garage,carCriteria.sort):cardHtml(item);
  return RallyRuntime.carSections(list.cards,viewKey).map(({key,items})=>{
    const foldId=viewKey+':'+key,folded=!!carSectionFold[foldId];
    return `<section style="--models:${items.length}" class="car-sec${folded?' folded':''}"><button type="button" class="car-sec-head" data-car-sec="${foldId}" aria-expanded="${!folded}"><span>${carSectionLabel(viewKey,key)}</span><small>${items.length}</small><b class="car-sec-caret" aria-hidden="true"></b></button><div class="car-sec-body">${items.map(render).join('')}</div></section>`;
  }).join('');
}
function syncHomeRow(row,scroll,reveal,top){
  row.scrollLeft=scroll;
  // 竖排网格（NZ 主页车库 #home-cars）重渲后保持纵向位置：选车/切页签重建 innerHTML 不再跳回顶
  if(top!=null)row.scrollTop=top;
  const selected=row.querySelector('.on');
  if(reveal&&selected?.closest('.car-sec-body')){
    const section=selected.closest('.car-sec'),head=section.querySelector('.car-sec-head');
    if(section.classList.contains('folded')){
      section.classList.remove('folded');
      carSectionFold[head.dataset.carSec]=false;
      head.setAttribute('aria-expanded','true');
    }
    const strip=selected.closest('.car-sec-body');
    if(strip.scrollWidth>strip.clientWidth){
      const box=strip.getBoundingClientRect(),card=selected.getBoundingClientRect();
      if(card.left<box.left||card.right>box.right)strip.scrollLeft+=card.left-box.left;
    }
  }
  if(reveal&&selected){
    const cardRect=selected.getBoundingClientRect(),rowRect=row.getBoundingClientRect();
    if(cardRect.left<rowRect.left||cardRect.right>rowRect.left+row.clientWidth)row.scrollLeft+=cardRect.left-rowRect.left;
    // 宽屏 NZ 主页的车辆是竖向网格（不横向溢出）：选中卡同样竖着滚进视野
    if(row.scrollWidth<=row.clientWidth+1&&(cardRect.top<rowRect.top||cardRect.bottom>rowRect.top+row.clientHeight)){
      const head=selected.closest('.car-sec')?.querySelector('.car-sec-head')?.getBoundingClientRect();
      row.scrollTop+=(head&&cardRect.bottom-head.top<row.clientHeight?head.top:cardRect.top)-rowRect.top-4;
    }
  }
  updateHomeArrows(row);
}
function renderHomeCars(reveal=false,resetScroll=false){
  const row=$('home-cars'),scroll=resetScroll?0:row.scrollLeft,top=resetScroll?0:row.scrollTop,view=carMatches();
  // Short screens scroll within each make. Replacing the cards on a
  // selection must keep the active trim and its neighbours in view.
  const strips=new Map();
  if(!resetScroll)for(const heading of row.querySelectorAll('[data-car-sec]')){
    const x=heading.nextElementSibling.scrollLeft;
    if(x)strips.set(heading.dataset.carSec,x);
  }
  homeCarControls??=RallyRuntime.installCarFilters($('home-car-browser'),carCriteria,changeCarFilter);
  homeCarControls(view);
  row.innerHTML=renderCarSections(view,({id,drive,ps,mass,seconds})=>{
    const sel=id===settings.car,img=GARAGE_IMAGES[id],tag=t('car.'+id+'.tag');
    const stats=CAR_SPECS[id].bicycle?bikeSizeLabel(CAR_SPECS[id]):carCriteria.sort==='sprint'?'0–100 · '+(seconds==null?'—':seconds.toFixed(2)+' s')
      :carCriteria.sort==='ratio'?Math.round(ps*1000/mass)+' PS/t · '+ps+' PS':ps+' PS · '+mass+' kg';
    return `<div class="home-card${sel?' on':''}"><button type="button" class="hc-pick" data-home-car="${id}" aria-pressed="${sel}"><em>${DRIVE_LABELS[drive][1]}</em>${img?`<img src="${img}" alt="" draggable="false">`:''}<span class="hc-txt"><b>${tag}</b><span>${stats}</span></span></button><button type="button" class="hc-custom" data-home-custom="${id}" aria-label="${t('garage.customizeAria',{tag})}">${t('garage.customize')}</button></div>`;
  });
  for(const [key,x] of strips){
    const strip=row.querySelector(`[data-car-sec="${key}"]`)?.nextElementSibling;
    if(strip)strip.scrollLeft=x;
  }
  syncHomeRow(row,scroll,reveal,top);
}
// 卡片显示顺序：随机拉力 → 真实赛道 → 自由漫游（不改 STAGES 数组序——nextStage 巡游依赖它）
const STAGE_DISPLAY=(()=>{const r=[],rr=[],o=[];STAGES.forEach((s,i)=>{if(!siteStageOk(s))return;(s.roam?o:s.real?rr:r).push(i)});return r.concat(rr,o)})();
function stageCardSub(s){
  if(s.circuitTrack)return s.nation==='nz'?(s.id?tOr('stage.'+s.id+'.sub',s.sub):s.sub):t('menu.card.realCircuit');
  if(s.roam)return t('menu.card.fixedMap')+(s.sample?' · '+trName(s.sample)+t('menu.card.sample'):''); // 采样距=地图数据密度（単城 9m / 全国 19m·干线 29m），选卡时可见
  const seed=s.real?s.fixSeed:s.id===game.stageDef.id?stageSeed:null;
  const best=seed===null?null:bestTime(s.id,settings.car,seed);
  if(best)return (s.real?t('menu.card.bestLap'):t('menu.card.best'))+fmt(best);
  return s.real?(s.region==='nz'?(s.id?tOr('stage.'+s.id+'.sub',s.sub):s.sub):t('menu.card.fixed')):t('menu.card.random');
}
function updateHomeArrows(row){
  for(const b of document.querySelectorAll(`[data-home-scroll][aria-controls="${row.id}"]`)){
    b.disabled=b.dataset.homeScroll==='-1'?row.scrollLeft<1:row.scrollLeft>=row.scrollWidth-row.clientWidth-1;
  }
}
function syncHomePreview(){
  const button=$('home-audio-preview');
  button.setAttribute('aria-pressed',String(game.audio.previewThrottleHeld()));
  button.hidden=!!CAR_SPECS[settings.car]?.bicycle;
  button.disabled=button.hidden||params.has('noaudio');
}
// A small, controller-friendly hub keeps the existing location and garage tools intact.
let homeMode='location',homeBrowsing=false,homePreviewFamily=null;
function setHomeMode(mode, focusContent=false){
  if(mode==='setup')mode='location'; // 兼容旧出发页链接
  if(mode==='garage'&&homeMode!==mode){
    homePreviewFamily=null;
    // The selected vehicle must remain reachable when returning from another menu.
    if(!carMatches().results.some(car=>car.id===settings.car)){
      delete carCriteria.make;delete carCriteria.body;
    }
  }
  homeMode=mode;homeBrowsing=false;
  const main=$('home-view-main');
  main.dataset.homeMode=mode;main.dataset.browsing='false';
  const back=main.querySelector('[data-home-back]');if(back)back.hidden=true;
  main.querySelectorAll('.home-mode-nav [data-home-mode]').forEach(button=>{
    const active=button.dataset.homeMode===mode;
    button.classList.toggle('on',active);button.setAttribute('aria-pressed',String(active));
  });
  syncHomeHero();
  if(focusContent){
    // 焦点直接落内容区：车库=品牌行，出发=开始按钮（页面的主动作），地区=操作行首位。
    const panel=main.querySelector(mode==='garage'?'.hero-brand':'.home-hero-actions');
    const target=mode==='garage'?panel?.querySelector('[data-hero="brand"]')
      :overlayFocusables(panel||main)[0];
    (target||overlayFocusables(main)[0])?.focus({preventScroll:true});
  }
}
// 菜单按键提示显示真实确认/返回键：键盘 Enter/Esc；手柄按家族命名（PS ×/○、Xbox A/B、
// 任天堂 A/B——输入层已按任天堂惯例对调，东侧 A 确认、底部 B 返回）。
function homeConfirmKeys(){
  const pad=game.input?.gamepad;
  if(game.input?.usingPad!==false&&pad?.connected&&pad.mapping==='standard'){
    const family=RallyRuntime.detectPadFamily(pad.id),{confirm,back}=RallyRuntime.menuPadButtons(family);
    return {confirm:RallyRuntime.padButtonName(confirm,family)||'A',back:RallyRuntime.padButtonName(back,family)||'B',
      custom:RallyRuntime.padButtonName(3,family)||'Y',start:RallyRuntime.padButtonName(9,family)||'Start',padFamily:family};
  }
  return {confirm:'Enter',back:'Esc',padFamily:null};
}
// 页签键帽与方向提示按输入设备自适应：手柄=家族肩键名（Xbox LB/RB、PS L1/R1、任天堂 L/R），
// 触屏为主（粗指针且无悬停，如裸 iPhone/iPad）=切页键不存在，键帽与方向提示整体隐藏；
// 桌面键盘=Q/E。
const touchPrimary=()=>matchMedia('(pointer: coarse)').matches&&matchMedia('(hover: none)').matches;
function homeNavKeys(){
  const pad=game.input?.gamepad;
  if(game.input?.usingPad!==false&&pad?.connected&&pad.mapping==='standard'){
    const family=RallyRuntime.detectPadFamily(pad.id);
    return {prev:RallyRuntime.padButtonName(4,family)||'B4',next:RallyRuntime.padButtonName(5,family)||'B5'};
  }
  return touchPrimary()?null:{prev:'Q',next:'E'};
}
function syncNavKeyCaps(){
  const nav=document.querySelector('.home-mode-nav');if(!nav)return;
  const keys=homeNavKeys();
  $('home-start').dataset.confirmKey=homeConfirmKeys().start||'';
  nav.classList.toggle('no-keys',!keys);
  const short=v=>v.replace('LB','L').replace('RB','R'); // 窄屏单行宽度：LB→L、L1 保持
  const loc=nav.querySelector('[data-home-mode="location"]'),dep=nav.querySelector('[data-home-mode="garage"]');
  if(loc){loc.dataset.keys=keys?keys.prev:'';loc.dataset.keysShort=keys?short(keys.prev):'';loc.title=keys?keys.prev+' · Page Up':''}
  if(dep){dep.dataset.keys=keys?keys.next:'';dep.dataset.keysShort=keys?short(keys.next):'';dep.title=keys?keys.next+' · Page Down':''}
}
function menuHintText(key){
  const keys=homeConfirmKeys();
  return t(key,{confirm:keys.confirm,back:keys.back});
}
function refreshMenuHints(){
  game.ferry?.syncSkipLabel();
  for(const close of document.querySelectorAll('.pad-sheet-back'))close.textContent=padSheetBackLabel();
  const specHint=document.querySelector('#car-spec-card:not([hidden]) .csc-hint');
  if(specHint)specHint.textContent=t('carSpec.close',{key:padName(2)});
  // 主页可见才刷新 hero/预览（暂停/完赛时主页隐藏，别惊动车库预览）；键帽与提示行始终同步，
  // 因为暂停/完赛/车库卡片这些浮层开着时插拔手柄，提示也要即时换名。
  const homeOpen=!$('home-screen').classList.contains('hidden');
  if(homeOpen)syncHomeHero();
  syncNavKeyCaps();
  const show=!!homeNavKeys(); // 触屏为主且无手柄：底部按键提示整行收起（屏幕上没有这些键）
  if(homeOpen){
    const hint=$('nz-picker-hint');if(hint){hint.textContent=menuHintText('home.pickerNavHint');hint.hidden=!show}
    // 车库目录提示：手柄多一条「Y 自定义」（卡片角徽章的直达键），键盘只有选择/返回
    const carHint=$('car-browser-hint');
    if(carHint){
      const keys=homeConfirmKeys();
      carHint.textContent=keys.custom
        ?t('home.browserNavHintPad',{confirm:keys.confirm,custom:keys.custom,back:keys.back})
        :t('home.pickerNavHint',{confirm:keys.confirm,back:keys.back});
      carHint.hidden=!show;
    }
  }
  for(const [id,key] of [['finish-hint','finish.hint'],['pause-hint','pause.hint'],['garage-hint','garage.hint']]){
    const el=$(id);if(!el)continue;
    const keys=homeConfirmKeys();
    el.textContent=t(key,{confirm:keys.confirm,back:keys.back});
    el.hidden=!show;
  }
}
// 手柄插拔（含 readPads 为测试桩/提前接管补发的事件）→ hero 与选择器提示跟随家族换名。
// 顶层注册：首帧 readPads 可能在首次 renderHome 之前就报告手柄。
for(const name of ['gamepadconnected','gamepaddisconnected'])addEventListener(name,refreshMenuHints);
function syncHomeHero(){
  scheduleHomeUrl();
  const hero=document.querySelector('.home-hero');if(!hero)return;
  const isCar=homeMode==='garage',image=hero.querySelector('img');
  const preview=settings.car;
  const source=$(isCar?'home-start-car':'home-start-track');
  const canvas=hero.querySelector('.hero-car-spin');
  if(isCar){
    image.src=source?.src||'';canvas.hidden=false;
    const live=startHomeCarPreview(preview,canvas);
    image.hidden=live;canvas.hidden=!live;
  }else{
    pauseHomeCarPreview();canvas.hidden=true;image.hidden=false;
    image.src=source?.src||'';
  }
  hero.querySelector('.hero-kicker').textContent=t(isCar?'garage.title':'home.section.track');
  hero.querySelector('.hero-name').textContent=isCar?t('car.'+preview+'.tag'):($('home-stage-name')?.textContent||'');
  const spec=CAR_SPECS[preview];
  hero.querySelector('.hero-detail').textContent=isCar?(spec.bicycle?bikeSizeLabel(spec)+' · '+t('mtb.drive'):t(DRIVE_LABELS[spec.drive][0])+' · '+specPeaks(spec).ps+' PS'):($('home-stage-detail')?.textContent||'');
  const browse=hero.querySelector('[data-hero="browse"]'),random=hero.querySelector('[data-hero="random"]');
  const keys=homeConfirmKeys(),showKeys=!!homeNavKeys();
  const region=nzPickerRowById($('home-stages').querySelector('.on')?.dataset.nzRegion);
  browse.textContent=t(region?.plain?'home.selectRegion':'home.browseLocations');
  browse.hidden=isCar;
  browse.dataset.confirmKey=!isCar&&showKeys?keys.confirm:'';
  random.textContent=t('home.randomLocation');
  random.hidden=isCar||!region||!!region.plain;
  random.disabled=homeStarting;
  random.dataset.confirmKey=showKeys&&keys.padFamily?keys.custom:'';
  hero.querySelector('[data-hero="directory"]').hidden=!isCar;
  hero.querySelector('[data-hero="directory"]').textContent=t('home.browseCars');
  hero.querySelector('[data-hero="directory"]').dataset.confirmKey=isCar&&showKeys?keys.confirm:'';
  hero.querySelector('[data-hero="customize"]').textContent=t('garage.customize');
  hero.querySelector('[data-hero="customize"]').hidden=!isCar;
  hero.querySelector('[data-hero="customize"]').dataset.confirmKey=isCar&&showKeys&&keys.padFamily?keys.custom:'';
  hero.querySelector('.hero-category').hidden=!isCar;
  hero.querySelector('.hero-brand').hidden=!isCar;
  hero.querySelector('.hero-brand-label').textContent=t('cars.view.make');
  hero.querySelector('.hero-category-label').textContent=t('cars.body');
  hero.querySelector('.hero-family-label').textContent=t('home.familyLabel');
  hero.querySelector('[data-hero="brand"]').textContent=carCriteria.make&&carCriteria.make!=='all'?t('cars.make.'+carCriteria.make):t('menu.carfilter.all');
  hero.querySelector('[data-hero="category"]').textContent=carCriteria.body&&carCriteria.body!=='all'?t('cars.body.'+carCriteria.body):t('menu.carfilter.all');
  // 车型是固定的一行。多版本车用车系名，单车用短名，只有一个选项时保留只读值。
  const cards=isCar?carMatches().cards:[];
  const model=cards.find(card=>homeModelContains(card,preview));
  homePreviewFamily=model?.family||null;
  const row=hero.querySelector('.hero-family'),button=row.querySelector('[data-hero="family"]');
  row.hidden=!isCar;
  for(const control of row.querySelectorAll('button'))control.disabled=cards.length<2;
  button.textContent=button.title=isCar?homeModelName(model||{id:preview,make:CAR_CATALOG[preview].make}):'';
  if(model?.versions){
    const index=model.versions.findIndex(v=>v.id===preview);
    hero.querySelector('.hero-detail').textContent+=' · '+(index+1)+' / '+model.versions.length;
  }
  hero.querySelector('.hero-instructions').textContent=menuHintText(isCar?'home.carNavHint':'home.placeNavHint');
  hero.querySelector('.hero-instructions').hidden=!homeNavKeys(); // 触屏为主且无手柄：方向提示整行隐藏
  hero.querySelector('.hero-orbit-hint').textContent=isCar?t('home.orbitHint'):'';
  // 两缘大箭头是唯一的循环预览控件：车库页进焦点图（键盘/手柄的换车循环挂在这里），
  // 地区页保持纯触屏/鼠标（←→ 循环在 Select region 上）。
  hero.querySelectorAll('.hero-edge').forEach(b=>b.tabIndex=isCar?0:-1);
  hero.querySelector('[data-hero="edge-prev"]')?.setAttribute('aria-label',t('home.previous'));
  hero.querySelector('[data-hero="edge-next"]')?.setAttribute('aria-label',t('home.next'));
}
// 左右切换的入场动画：delta>0 新内容从右滑入，<0 从左；图与文本同步轻推。
// WAAPI 直接重启动画（先 cancel 旧的），连按方向键不卡节奏；尊重系统减弱动效。
function animateHeroSwap(delta=1){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const hero=document.querySelector('.home-hero');if(!hero)return;
  const dir=delta<0?-1:1;
  for(const el of [hero.querySelector('.hero-image'),hero.querySelector('.hero-name'),hero.querySelector('.hero-detail')]){
    if(!el)continue;
    el.getAnimations?.().forEach(a=>a.cancel());
    el.animate?.(
      {transform:[`translateX(${30*dir}px)`,'translateX(0)'],opacity:[0,1]},
      {duration:180,easing:'cubic-bezier(.2,.8,.3,1)'}
    );
  }
}
function cycleHomeCar(delta){
  const view=carMatches();
  // 全品牌模式仍允许用大箭头连续浏览整个车库。
  const byMake=carCriteria.make&&carCriteria.make!=='all';
  const model=byMake&&homePreviewFamily&&view.cards.find(card=>card.family===homePreviewFamily);
  const cars=(model?.versions||view.results).map(car=>car.id);
  if(!cars.length)return;
  const index=cars.indexOf(settings.car);
  const next=index<0?(delta>0?0:cars.length-1):(index+delta+cars.length)%cars.length;
  chooseHomeCar(cars[next],null,false);animateHeroSwap(delta);
}
// 车系级（品牌/车身之下）：循环当前过滤聚合出的车系卡（carModelCards：多版本聚卡，单车直出）
function homeModelContains(card,id){
  return card.id===id||!!card.versions?.some(v=>v.id===id);
}
function homeModelName(card){
  const family=card.family||RallyRuntime.carFamilyId(card.id);
  if(family)return t('cars.family.'+family);
  const tag=t('car.'+card.id+'.tag'),make=t('cars.make.'+card.make);
  const name=tag.startsWith(make+' ')?tag.slice(make.length+1):tag;
  // 保留底盘代号，让同名车型（如 R32、R33）在选择器里也能区分。
  return name.replace(/\s*[(（](?:([^,，()（）]+)[,，]\s*)?\d{4}[)）]$/u,
    (_,code)=>code?' '+code:'')||tag;
}
function cycleHomeFamily(delta){
  const cards=carMatches().cards;
  const index=cards.findIndex(card=>homeModelContains(card,settings.car));
  if(cards.length<2)return;
  const next=index<0?(delta<0?cards.length-1:0):(index+delta+cards.length)%cards.length;
  chooseHomeCar(cards[next].id,null,false);
  animateHeroSwap(delta);
}
// 地区切换与目录选中共用同一个入口，立即更新出发地和底栏。
function cycleHomeStage(delta){
  const buttons=[...$('home-stages').querySelectorAll('[data-nz-region]')];
  if(homeStarting||buttons.length<2)return;
  const index=buttons.findIndex(b=>b.classList.contains('on'));
  const target=buttons[(index+delta+buttons.length)%buttons.length];
  if(!target||target.disabled)return;
  const active=document.activeElement;
  target.click();
  if(active?.matches('[data-hero="random"]')&&active.hidden){
    document.querySelector('[data-hero="browse"]').focus({preventScroll:true});
  }
  animateHeroSwap(delta);
}
function cycleHomeBrand(delta){
  const counts=carMatches().counts.make;
  const available=[...new Set(CAR_ORDER.map(id=>RallyRuntime.CAR_CATALOG[id]?.make).filter(make=>make&&counts[make]>0))];
  const makes=['all',...available.sort((a,b)=>t('cars.make.'+a).localeCompare(t('cars.make.'+b)))];
  const index=Math.max(0,makes.indexOf(carCriteria.make||'all'));
  carCriteria.make=makes[(index+delta+makes.length)%makes.length];
  homePreviewFamily=null; // 上游筛选变了，车系选择失效
  const cars=carMatches().results;
  if(cars.length&&!cars.some(car=>car.id===settings.car))chooseHomeCar(cars[0].id,null,false);
  else renderHome();
  animateHeroSwap(delta);
}
function pickHomeFilter(key,value){
  carCriteria[key]=value;
  homePreviewFamily=null; // 上游筛选变了，车系选择失效
  const cars=carMatches().results;
  if(cars.length&&!cars.some(car=>car.id===settings.car))chooseHomeCar(cars[0].id,null,false);
  else renderHome();
  animateHeroSwap();
}
function openHomeFilter(key,trigger){
  const counts=carMatches().counts[key];
  const values=['all',...Object.keys(counts).filter(v=>v!=='all'&&counts[v]>0)];
  const label=v=>v==='all'?t('menu.carfilter.all'):t('cars.'+key+'.'+v);
  values.splice(1,values.length-1,...values.slice(1).sort((a,b)=>label(a).localeCompare(label(b))));
  const dialog=document.createElement('dialog');
  dialog.className='home-filter-dialog';
  const title=document.createElement('h2');title.textContent=t(key==='make'?'cars.view.make':'cars.body');
  dialog.append(title);
  const list=document.createElement('div');list.className='home-filter-options';dialog.append(list);
  for(const value of values){
    const button=document.createElement('button');button.type='button';
    button.textContent=label(value)+' · '+counts[value];
    button.classList.toggle('on',value===(carCriteria[key]||'all'));
    button.addEventListener('click',()=>{pickHomeFilter(key,value);dialog.close()});
    list.append(button);
  }
  const close=document.createElement('button');close.type='button';close.textContent=t('home.back');
  close.addEventListener('click',()=>dialog.close());dialog.append(close);
  trackHomePicker(dialog,trigger);
  $('ui').append(dialog);dialog.showModal();
  (list.querySelector('.on')||list.querySelector('button')).focus();
}
// 车系按钮与弹窗共用同一组可选车型；点当前车系保留正在看的版本。
function openHomeFamilyPicker(trigger){
  const cards=carMatches().cards;
  const dialog=document.createElement('dialog');
  dialog.className='home-filter-dialog';
  const title=document.createElement('h2');title.textContent=t('home.familyLabel');
  dialog.append(title);
  const list=document.createElement('div');list.className='home-filter-options';dialog.append(list);
  for(const card of cards){
    const button=document.createElement('button');button.type='button';
    button.textContent=homeModelName(card);
    const current=homeModelContains(card,settings.car);
    button.classList.toggle('on',current);
    button.addEventListener('click',()=>{
      if(!current)chooseHomeCar(card.id,null,false)
      dialog.close();
    });
    list.append(button);
  }
  const close=document.createElement('button');close.type='button';close.textContent=t('home.back');
  close.addEventListener('click',()=>dialog.close());dialog.append(close);
  trackHomePicker(dialog,trigger);
  $('ui').append(dialog);dialog.showModal();
  (list.querySelector('.on')||list.querySelector('button')).focus();
}
function cycleHomeCategory(delta){
  const counts=carMatches().counts.body;
  const bodies=['all',...new Set(CAR_ORDER.map(id=>RallyRuntime.CAR_CATALOG[id]?.body).filter(body=>body&&counts[body]>0))];
  const index=Math.max(0,bodies.indexOf(carCriteria.body||'all'));
  carCriteria.body=bodies[(index+delta+bodies.length)%bodies.length];
  homePreviewFamily=null; // 上游筛选变了，车系选择失效
  const cars=carMatches().results;
  if(cars.length&&!cars.some(car=>car.id===settings.car))chooseHomeCar(cars[0].id,null,false);
  else renderHome();
  animateHeroSwap(delta);
}
function enterHomeBrowser(){
  const main=$('home-view-main');
  homeBrowsing=true;main.dataset.browsing='true';main.querySelector('[data-home-back]').hidden=false;
  const panel=$(homeMode==='garage'?'home-car-browser':'nz-picker');
  const items=overlayFocusables(panel);
  (items.find(b=>b.classList.contains('on'))||items[0])?.focus({preventScroll:true});
  scheduleHomeUrl();
}
function leaveHomeBrowser(){
  homeBrowsing=false;const main=$('home-view-main');main.dataset.browsing='false';
  main.querySelector('[data-home-back]').hidden=true;
  syncHomeHero();
  main.querySelector(homeMode==='garage'?'[data-hero="directory"]':'[data-hero="browse"]')?.focus({preventScroll:true});
}
function setupHomeModes(){
  const main=$('home-view-main');
  if(main.querySelector('.home-mode-nav'))return;
  const nav=document.createElement('nav');nav.className='home-mode-nav';nav.setAttribute('aria-label',t('home.aria'));
  // 主机式页签：只由 LB/RB·Q/E 切换，方向键焦点图不进入页签行；鼠标/触屏点击照常。
  nav.innerHTML='<button type="button" tabindex="-1" data-home-mode="location"></button><button type="button" tabindex="-1" data-home-mode="garage"></button><button type="button" data-home-back hidden></button>';
  syncNavKeyCaps(); // 键帽内容与 tooltip 归 syncNavKeyCaps（随设备换名/触屏隐藏）
  nav.querySelector('[data-home-back]').addEventListener('click',e=>{e.stopPropagation();leaveHomeBrowser()});
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-home-mode]');if(b){setHomeMode(b.dataset.homeMode,true)}});
  const hero=document.createElement('section');hero.className='home-hero';
  hero.innerHTML='<div class="hero-image"><button type="button" tabindex="-1" class="hero-edge" data-hero="edge-prev" aria-label="‹">‹</button><img alt=""><canvas class="hero-car-spin" aria-hidden="true" hidden></canvas><button type="button" tabindex="-1" class="hero-edge" data-hero="edge-next" aria-label="›">›</button></div><div class="hero-copy"><small class="hero-kicker"></small><div class="hero-brand" hidden><span class="hero-brand-label"></span><button type="button" data-hero="brand-prev" aria-label="‹">‹</button><button type="button" data-hero="brand"></button><button type="button" data-hero="brand-next" aria-label="›">›</button></div><div class="hero-category" hidden><span class="hero-category-label"></span><button type="button" data-hero="category-prev" aria-label="‹">‹</button><button type="button" data-hero="category"></button><button type="button" data-hero="category-next" aria-label="›">›</button></div><div class="hero-family" hidden><span class="hero-family-label"></span><button type="button" data-hero="family-prev" aria-label="‹">‹</button><button type="button" data-hero="family"></button><button type="button" data-hero="family-next" aria-label="›">›</button></div><h2 class="hero-name"></h2><p class="hero-detail"></p><div class="home-hero-actions"><button type="button" data-hero="browse"></button><button type="button" data-hero="random" hidden></button><button type="button" data-hero="directory" hidden></button><button type="button" data-hero="customize"></button></div><p class="hero-instructions"></p><p class="hero-orbit-hint"></p></div>';
  hero.addEventListener('click',e=>{
    const action=e.target.closest('[data-hero]')?.dataset.hero;if(!action)return;
    e.stopPropagation();
    if(action==='browse'||action==='directory'||action==='random'){
      if(action==='random'){
        $('nz-random').click();
        hero.querySelector('[data-hero="random"]').focus({preventScroll:true});
        return;
      }
      enterHomeBrowser();return;
    }
    if(action==='customize'){
      openHomeGarage(settings.car);return
    }
    if(action==='brand'||action==='category'){openHomeFilter(action==='brand'?'make':'body',e.target.closest('button'));return}
    if(action==='family'){openHomeFamilyPicker(e.target.closest('button'));return}
    if(action.startsWith('brand')){cycleHomeBrand(action==='brand-prev'?-1:1);hero.querySelector('[data-hero="brand"]')?.focus({preventScroll:true});return}
    if(action.startsWith('category')){cycleHomeCategory(action==='category-prev'?-1:1);hero.querySelector('[data-hero="category"]')?.focus({preventScroll:true});return}
    if(action.startsWith('family')){cycleHomeFamily(action==='family-prev'?-1:1);hero.querySelector('[data-hero="family"]').focus({preventScroll:true});return}
    if(action==='edge-prev'||action==='edge-next'){
      // 展示图两缘的轮播箭头：车库页是键盘/手柄的换车循环锚点（进焦点图），也兼触屏/鼠标直点；
      // 地区页 tabindex=-1 纯触屏/鼠标（←→ 循环在 Select region 上）。点击后焦点不跳。
      const delta=action==='edge-next'?1:-1;
      if(homeMode==='garage')cycleHomeCar(delta);else cycleHomeStage(delta);
      return;
    }
  });
  $('home-start-track').addEventListener('load',()=>{if(homeMode!=='garage')syncHomeHero()});
  main.prepend(hero);main.prepend(nav);
  main.querySelectorAll('[data-home-summary]').forEach(button=>button.parentElement.addEventListener('click',event=>{
    if(event.target.closest('#nz-preview-switch'))return;
    setHomeMode(button.dataset.homeSummary,true);
  }));
  // 车库目录底部提示行（Enter/× 选车 · Y 自定义 · Esc/○ 返回），随设备换名（refreshMenuHints）
  const carPanel=$('home-car-browser');
  if(carPanel&&!$('car-browser-hint')){const p=document.createElement('p');p.id='car-browser-hint';carPanel.append(p)}
  refreshMenuHints();
}
function renderHome(revealSelection=false, previousButton=null, restoreFocus=false){
  setupHomeModes();
  const modeNav=$('home-view-main').querySelector('.home-mode-nav');
  modeNav.querySelector('[data-home-mode=location]').textContent=t('home.section.track');
  modeNav.querySelector('[data-home-mode=garage]').textContent=t('garage.title');
  $('home-setup-title').textContent=t('home.departureReview');
  modeNav.querySelector('[data-home-back]').textContent=t('home.back');
  syncNavKeyCaps();
  const wasBrowsing=homeBrowsing;
  setHomeMode(homeMode);
  if(wasBrowsing){homeBrowsing=true;$('home-view-main').dataset.browsing='true';modeNav.querySelector('[data-home-back]').hidden=false}
  const raceOn=homeTab==='race';
  $('home-view-main').classList.toggle('hidden',!raceOn);
  $('home-view-lessons').classList.toggle('hidden',raceOn);
  document.querySelectorAll('[data-home-tab]').forEach(b=>{
    const on=b.dataset.homeTab===homeTab;
    b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
  });
  $('home-tab-school-sub').textContent=t('menu.medals',{done:LESSONS.filter(l=>bestMedal(l.id)===3).length,total:LESSONS.length});
  if(!raceOn){renderLessonList($('home-lessons-list'));return}

  garageSnapshots();
  const available=STAGE_DISPLAY.filter(i=>stageAvailable(STAGES[i]));
  if(!available.includes(homeStage)&&available.length){
    const circuit=game.stageDef?.circuitTrack?game.stageDef:nzCircuitRoamStage(game.stageDef);
    const region=circuit?.nat?.region||'wellington';
    homeStage=(window.WELLINGTON_HD?available.find(i=>STAGES[i].nat?.id===region):undefined)??available[0];
  }
  const stage=STAGES[homeStage],sp=CAR_SPECS[settings.car],carImg=$('home-start-car');
  syncHomePreview();
  $('home-start-track').src=stageThumb(homeStage);
  $('home-stage-name').textContent=stage.id?tOr('stage.'+stage.id+'.name',stage.name):stage.name;
  // 出发地选择器（532）：各站共用 #nz-picker 挂载
  if(typeof renderNzPicker==='function'&&$('nz-picker'))renderNzPicker(available);
  $('home-car-name').textContent=t('car.'+settings.car+'.tag');
  $('home-car-detail').textContent=sp.bicycle?bikeSizeLabel(sp)+' · '+t('mtb.drive'):t(DRIVE_LABELS[sp.drive][0])+' · '+specPeaks(sp).ps+' PS';
  carImg.classList.toggle('hidden',!GARAGE_IMAGES[settings.car]);
  if(GARAGE_IMAGES[settings.car])carImg.src=GARAGE_IMAGES[settings.car];
  $('home-drive-label').textContent=stage.roam?t('menu.driveManualOnly'):t('home.drive.label');
  const start=$('home-start');
  start.firstElementChild.textContent=homeStarting?(stage.cityMap?t('menu.start.loadingMap'):t('menu.start.preparing')):window.WELLINGTON_HD?t('home.startNz'):stage.circuitTrack?t('menu.start.circuit'):stage.roam?t('menu.start.roam'):t('home.start');
  start.disabled=homeStarting||!available.length;
  const mapStatus=$('home-map-status');
  if(mapStatus)mapStatus.textContent=homeMapError||(!available.length?t('menu.noMapEntry'):'');
  $('home-drive').querySelectorAll('[data-drive-mode]').forEach(b=>{
    const on=b.dataset.driveMode===(stage.roam?'manual':homeDrive);
    b.disabled=!!stage.roam&&b.dataset.driveMode==='auto';
    b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
  });
  // 比赛设置（465）：仅真实赛道显示——对手数（0=单人计时）/圈数/对手水平
  const raceCfg=$('home-racecfg');
  if(raceCfg){
    raceCfg.classList.toggle('hidden',!stage.real);
    raceCfg.querySelectorAll('[data-race-opp]').forEach(b=>b.classList.toggle('on',+b.dataset.raceOpp===+(settings.raceOpp||0)));
    raceCfg.querySelectorAll('[data-race-laps]').forEach(b=>b.classList.toggle('on',+b.dataset.raceLaps===+(settings.raceLaps||3)));
    raceCfg.querySelectorAll('[data-race-skill]').forEach(b=>b.classList.toggle('on',b.dataset.raceSkill===(settings.raceSkill||'amateur')));
  }
  // 新版先查房再确定地图。旧版保持真实赛道的入口。
  const netBtn=$('home-net');
  if(netBtn){
    const online=typeof netV2Enabled==='function'&&netV2Enabled();
    netBtn.classList.toggle('hidden',!online&&!stage.real);
    if(online){netBtn.dataset.online='1';netBtn.textContent=t('net.online');netBtn.title=t('net.joinHint')}
  }

  // 车流/车辆区不变；赛道选择完全交给出发地选择器（532），旧页签与横向卡片行已退役
  renderHomeCars(revealSelection);
  syncHomeHero();
  if(restoreFocus&&(previousButton?.dataset.homeCar||previousButton?.dataset.carFamily)){
    carBrowserButton($('home-cars'),settings.car,'home-car')?.focus({preventScroll:true});
  }
}
let homeMark=null;
const homeMarkName=m=>trName(m.n);
let homeStarting=false,homeMapError='',homeMapRetryStage=-1;
function homeRegionEntry(stage){
  if(!stage.nation||stage.circuitTrack||stage.id===stage.nation||
     (params.get('stage')===stage.id&&params.has('at')))return stage;
  const region=stage.nat;
  if(!region?.outline?.length||!region.preview?.length)return stage;
  const roads=region.preview.filter(p=>p[0]<=4&&p.length>=5);
  // Sample without replacement so a clipped border segment can be skipped.
  while(roads.length){
    const i=Math.floor(Math.random()*roads.length),p=roads[i];
    roads[i]=roads[roads.length-1];roads.pop();
    const k=1+2*Math.floor(Math.random()*((p.length-3)/2));
    const x=(p[k]+p[k+2])/2,z=(p[k+1]+p[k+3])/2;
    if(RallyRuntime.regionDistance(region.outline,x,z)===0)
      return {...stage,nat:{...region,start:[x,z]},randomRegionEntry:true};
  }
  return stage;
}
async function startHomeRace(){
  if(net.roomV2)return openNetPanel();
  if(homeStarting)return;
  const index=homeStage,stage=STAGES[index],mark=homeMark,initialRound=game.race.round;
  const target=mark&&stage.nation
    ?nzDepartureStage(stage,mark,settings.car)
    :homeRegionEntry(stage);
  const current=()=>homeTab==='race'&&homeStage===index&&game.race.round===initialRound&&game.race.state==='title';
  if(!stageAvailable(target))return;
  homeStarting=true;
  homeMapError='';
  try{
    if(target.cityMap){
      renderHome();
      try{await prepareStageMap(target)}catch(e){
        if(!current())return;
        homeMapError=t('boot.stageFail',{name:target.name});
        console.warn('地图加载失败',e);
        return;
      }
      if(!current())return;
    }
    if(target.nation||index!==game.stageIndex)loadStage(index,null,target);
    if(!game.track.roam&&game.prewarmer){
      const start=$('home-start'),track=game.track,round=game.race.round;
      const readyToStart=()=>game.track===track&&game.race.round===round&&homeStage===index&&
        homeTab==='race'&&game.race.state==='title';
      start.disabled=true;
      start.firstElementChild.textContent=t('menu.start.preparing');
      let types;
      do{
        types=localGridTypes();
        const ready=await game.prewarmer.warm(types,(done,total)=>{
          if(readyToStart())start.firstElementChild.textContent=t('menu.start.warming',{done,total});
        });
        if(!ready||!readyToStart())return;
      }while(types.join(',')!==localGridTypes().join(','));
    }
    if(!game.track.roam&&demo.on!==(homeDrive==='auto'))setDriveMode(homeDrive==='manual',false);
    game.race.start();
    if(mark&&!stage.nation)navSetTarget(mark.x,mark.z,trName(mark.n));
  }finally{
    homeStarting=false;
    if(!$('home-screen').classList.contains('hidden'))renderHome();
  }
}
// 回主菜单：课程运行态清理 + 车辆还原 + 复位到发车格 + 标题态（暂停/完赛面板的「返回主菜单」同走这里）
function showHome(){
  if(net.on&&net.state==='racing')netLeave();
  exitLesson();
  if(game.race){game.race.reset();game.race.state='title'}
  cameraSnap=true; // 展示相机直接吸附，不从赛道上的旧机位飘过来
  $('hud').classList.remove('on');
  menuShow('home');
}
