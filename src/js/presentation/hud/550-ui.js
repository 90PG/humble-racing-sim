function syncSeedUI(){const now=$('seed-now');if(now)now.textContent=stageSeed;const el=$('seed-input');if(el&&document.activeElement!==el)el.value=stageSeed}
function applySeedInput(){if(net.on){game.race.message(t('toast.netHostTrack'),1.6);return}const el=$('seed-input');if(!el||!game.race)return;const m=/^\d{1,10}$/.exec((el.value||'').trim());if(!m){game.race.message(t('toast.seedNumeric'),1.4);game.audio.beep(300,.12);return}el.blur();loadStage(game.stageIndex,Math.min(4294967295,+m[0]));game.race.start();game.race.message(t('toast.seedSet',{n:stageSeed}),1.6)}
function toggleRacePause(){
  closeFlyout();
  if(game.race.state==='paused')game.race.resume();
  else game.race.pause();
}
function toggleMute(){
  settings.muted=!settings.muted;
  game.audio.volume();saveSettings();syncSettings();
  game.race.message(settings.muted?t('toast.muted'):t('toast.unmuted'),1.1);
}
// 覆盖层方向键导航：暂停/结算卡片、工具弹层、说明面板打开时，↑↓←→ 在可见控件间移动焦点（首尾环绕），
// Enter/Space 由浏览器原生触发按钮——makeInput 对聚焦按钮放行这两个键。方向键只在浮层开着时接管，
// 平时仍是驾驶输入，互不干扰。
// —— ESC/TC 档位菜单：点按展开，选档后收起（不再点按循环）——
let assistMenuFor=null;
const ASSIST_MENU_TITLE={esc:'tb.esc.aria',tc:'tb.tc.aria'};
const ASSIST_MENU_HINT=['assist.hint.none','assist.hint.big','assist.hint.std','assist.hint.max'];
function assistMenuVisible(){const m=$('assist-menu');return !!m&&!m.classList.contains('hidden')}
function closeAssistMenu(restoreFocus=false){
  const m=$('assist-menu');if(m)m.classList.add('hidden');
  document.querySelectorAll('[data-assist]').forEach(b=>{if(['tc','esc'].includes(b.dataset.assist))b.setAttribute('aria-expanded','false')});
  const key=assistMenuFor;assistMenuFor=null;
  if(restoreFocus&&key){const btn=document.querySelector('.assist[data-assist="'+key+'"]');if(btn)btn.focus()}
}
function setAssist(key,value){
  if(!assistAvailable(key))return;
  if(key==='abs')settings.abs=!!value;else settings[key]=clamp(Math.round(value),0,3);
  saveSettings();syncSettings();
  // 辅助档位改变真实能力（490 执行侧 + 440 标定同口径）：清能力表缓存、按新口径重算计划
  if(planCaps.cache)planCaps.cache.clear();
  if(game.track){demo.plan=null;demoPlanWarm()}
  const name=t({esc:'tb.esc.aria',tc:'tb.tc.aria',abs:'tb.abs.aria'}[key]);
  const now=key==='abs'?(settings.abs?t('common.on'):t('common.off')):t(ASSIST_LABEL[assistLevel(settings[key])]);
  if(game.race)game.race.message(t('toast.assistSet',{name,now}),2);
}
function openAssistMenu(btn,key){
  if(!assistAvailable(key))return;
  const m=$('assist-menu'),bar=$('toolbar');if(!m||!bar)return;
  if(assistMenuFor===key&&assistMenuVisible()){closeAssistMenu(true);return} // 再点同一键收起
  assistMenuFor=key;
  const nowLvl=assistLevel(settings[key]);
  m.innerHTML='<div class="am-head">'+t(ASSIST_MENU_TITLE[key])+'</div>'+ASSIST_LABEL.map((lab,i)=>
    '<button type="button" role="menuitemradio" aria-checked="'+(i===nowLvl)+'" class="'+(i===nowLvl?'on':'')+'" data-assist-pick="'+key+':'+i+'"><span>'+t(lab)+'</span><small>'+t(ASSIST_MENU_HINT[i])+'</small></button>').join('');
  if(openFlyout)closeFlyout();
  closeTireMenu();
  document.querySelectorAll('[data-assist]').forEach(b=>{if(['tc','esc'].includes(b.dataset.assist))b.setAttribute('aria-expanded',String(b===btn))});
  m.classList.remove('hidden');
  const r=btn.getBoundingClientRect(),tr=bar.getBoundingClientRect(),w=m.offsetWidth;
  m.style.left=clamp(r.left-tr.left,0,Math.max(0,tr.width-w-2))+'px';
  m.style.top=(r.bottom-tr.top+6)+'px';
  const sel=m.querySelector('button.on')||m.querySelector('button');if(sel)sel.focus();
}
// —— 轮胎配方菜单：左下角常驻条，点按展开选配方（与车库调校同写 settings.setup[car].tire，双处 UI 同步）——
let tyreMenuOpen=false;

function tyreHint(i){return i==-1?t('tyre.hint.oem'):tOr('tyre.hint.'+i,tOr('tyre.compound.'+i+'.name',t('garage.tyreCustom')))}
function tyreCompName(id){return t('tyre.compound.'+TYRE_COMPOUNDS.indexOf(tyreComp(id))+'.name')}
function tyreMenuVisible(){const m=$('tire-menu');return !!m&&!m.classList.contains('hidden')}
function closeTireMenu(restoreFocus=false){
  const m=$('tire-menu');if(m)m.classList.add('hidden');
  const btn=$('tyrecomp-btn');if(btn)btn.setAttribute('aria-expanded','false');
  tyreMenuOpen=false;
  if(restoreFocus&&btn)btn.focus();
}
function syncTyreCorner(){
  const el=$('tyrecomp-name');if(!el)return;
  const id=settings.car,g=setupOf(id),name=tyreCompName(id).split(/[（(]/)[0].trim(),oem=g.tire===-1; // 条上显短名，全名在 tooltip
  const sig=getLang()+'|'+(oem?'oem|':'swap|')+id+'|'+name;
  if(sig===syncTyreCorner._last)return;syncTyreCorner._last=sig;
  el.textContent=name;
  const tag=$('tyrecomp-tag');if(tag){tag.textContent=oem?t('tyre.oem'):t('tyre.swapped');tag.classList.toggle('rep',!oem)}
  const btn=$('tyrecomp-btn');if(btn)btn.title=t('toast.tyreTip',{name,fit:oem?t('tyre.oemFit'):t('tyre.swapFit')});
}
function openTireMenu(btn){
  const m=$('tire-menu');if(!m)return;
  if(tyreMenuOpen){closeTireMenu(true);return} // 再点收起
  tyreMenuOpen=true;
  if(assistMenuFor)closeAssistMenu();
  if(openFlyout)closeFlyout();
  const id=settings.car,cur=String(setupOf(id).tire);
  // 与车库同一份 7 选真实品类（TIRE_PICKS/485），旧存档里的退役配方（硬质/软质/经济街胎…）无高亮项，
  // 标题栏照常显示当前名，点「原厂」即回落
  m.innerHTML='<div class="am-head">'+t('toast.tyreTitle',{name:tyreCompName(id)})+'</div>'
    +TIRE_PICKS.map(i=>[String(i),i===-1?t('tyre.oem'):t('tyre.compound.'+i+'.name').split(/[（(]/)[0].trim()])
      .map(([v,name])=>'<button type="button" role="menuitemradio" aria-checked="'+(v===cur)+'" class="'+(v===cur?'on':'')+'" data-tire-pick="'+v+'" title="'+tyreHint(v)+'">'+name+'</button>').join('');
  btn.setAttribute('aria-expanded','true');
  m.classList.remove('hidden');
  // 左下角向上展开：fixed 定位，左缘对齐配方条、底缘在其上方 6px，左右防出屏
  const r=btn.getBoundingClientRect();
  m.style.left=Math.max(6,Math.min(r.left,innerWidth-m.offsetWidth-6))+'px';
  m.style.bottom=Math.max(6,innerHeight-r.top+6)+'px';
  m.style.top='auto';
  const sel=m.querySelector('button.on')||m.querySelector('button');if(sel)sel.focus();
}
function setTireCompound(v){
  const id=settings.car;
  if(!settings.setup[id])settings.setup[id]=defaultSetup();
  settings.setup[id].tire=clamp(v,SETUP_FIELDS.tire[0],SETUP_FIELDS.tire[1]);
  setupChanged(id); // 545：spec/计划缓存/作废本圈与车库同轨
  syncTyreCorner();
  renderGarage(); // 车库面板开着时同步分段按钮
  if(game.race)game.race.message(t('toast.tyreSet',{name:tyreCompName(id),hint:TIRE_PICK_HINT[settings.setup[id].tire]?tyreHint(settings.setup[id].tire):t('toast.tyreCustom')}),2.2);
  game.audio.beep(520,.1);
}
function overlaySurface(){
  if(driveGarage)return $('quick-car');
  if(tyreMenuVisible())return $('tire-menu');
  if(assistMenuVisible())return $('assist-menu');
  if(openFlyout)return $('quick-'+openFlyout);
  if($('panel').classList.contains('open'))return $('panel');
  if(bigMap?.isOpen())return $('bigmap');
  if($('menu').classList.contains('open'))return [...$('menu').querySelectorAll('.card,#home-screen')].find(c=>!c.classList.contains('hidden'))||null;
  return null;
}
function overlayFocusables(root){
  return [...root.querySelectorAll('button,input,select,textarea')]
    .filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length>0); // .hidden 是 display:none，矩形数为 0 即不可见
}
function overlayNav(e){
  const d=e.key==='ArrowDown'||e.key==='ArrowRight'?1:e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:0;
  if(!d&&e.key!=='Home'&&e.key!=='End')return;
  const root=overlaySurface();
  if(!root)return;
  const active=document.activeElement,tag=active?.tagName;
  if(tag==='SELECT'||tag==='TEXTAREA'||(tag==='INPUT'&&active.type!=='range'))return; // 文本框/下拉：方向键留给原生行为
  if(tag==='INPUT'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return;              // 滑杆：←→ 原生调值，↑↓ 才离开
  e.preventDefault();
  const items=overlayFocusables(root);
  if(!items.length)return;
  const i=items.indexOf(active);
  if(i<0){items[0].focus();return} // 焦点不在浮层里（鼠标点过空白处）：从头进
  items[d?(i+d+items.length)%items.length:e.key==='Home'?0:items.length-1].focus();
}
function bindHomePreviewPedal(){
  const pedal=$('home-audio-preview');
  let pointerId=null,key=null;
  const press=()=>{
    game.audio.pressPreview(settings.car,syncHomePreview);
    syncHomePreview();
  };
  const release=()=>{
    if(pointerId!==null||key!==null)return;
    game.audio.releasePreview();
    syncHomePreview();
  };
  pedal.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointerId!==null)return;
    e.preventDefault();
    pedal.focus({preventScroll:true});
    pointerId=e.pointerId;
    pedal.setPointerCapture(pointerId);
    press();
  });
  const releasePointer=e=>{
    if(e.pointerId!==pointerId)return;
    pointerId=null;
    release();
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'])pedal.addEventListener(event,releasePointer);
  pedal.addEventListener('keydown',e=>{
    if(e.code!=='Space'&&e.code!=='Enter'&&e.code!=='NumpadEnter')return;
    e.preventDefault();
    if(e.repeat||key!==null)return;
    key=e.code;
    press();
  });
  pedal.addEventListener('keyup',e=>{
    if(e.code!==key)return;
    e.preventDefault();
    key=null;
    release();
  });
  pedal.addEventListener('blur',()=>{key=null;release()});
  pedal.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('blur',()=>{pointerId=key=null;game.audio.stopPreview()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)game.audio.stopPreview()});
  syncHomePreview();
}
function bindUI(){
  bindHomePreviewPedal();
  if(typeof createVehicleInstruments==='function')game.instruments=createVehicleInstruments($('vehicle-instruments'));
  if(typeof nzPhotoMode==='function')game.photo=nzPhotoMode();
  if(typeof nzFerryService==='function')game.ferry=nzFerryService();
  const roadQuery=$('nav-road-query');
  roadQuery.addEventListener('input',e=>{if(!e.isComposing)renderNavRoadSearch()});
  roadQuery.addEventListener('compositionend',renderNavRoadSearch);
  roadQuery.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!=='ArrowDown')return;
    e.stopPropagation();
    if(e.isComposing||e.keyCode===229)return;
    const result=$('nav-road-results').querySelector('button');
    if(!result)return;
    e.preventDefault();
    if(e.key==='Enter')result.click();
    else result.focus();
  });
  for(let i=0;i<6;i++)$('cps').appendChild(document.createElement('i'));
  addEventListener('keydown',overlayNav);
  for(const id of ['home-stages','home-cars']){
    const row=$(id);
    row.addEventListener('scroll',()=>updateHomeArrows(row));
  }
  addEventListener('resize',()=>{
    if(!$('home-view-main').classList.contains('hidden')&&!$('home-screen').classList.contains('hidden')){
      updateHomeArrows($('home-stages'));
      updateHomeArrows($('home-cars'));
    }
  });
  const controls='[data-home-scroll],[data-home-stage],[data-action],[data-quality],[data-climate],[data-daylight],[data-mute],[data-lang],[data-navpoi],[data-stage],[data-car],[data-plane],[data-garage],[data-assist],[data-assist-pick],[data-tire-open],[data-tire-pick],[data-lesson],[data-home-car],[data-home-custom],[data-drive-mode],[data-race-opp],[data-race-laps],[data-race-skill],[data-home-tab],[data-track-filter],[data-camera],[data-dashboard],[data-autogas],[data-tour],[data-traffic],[data-flyout-toggle]'; // data-navpoi：导航面板目的地按钮——此前不在委托选择器里，面板点目的地永远无效（点击被吞+面板被关）；data-plane：机场飞机卡
  document.addEventListener('click',e=>{
    const b=e.target.closest(controls);
    if(!e.target.closest('#toolbar'))closeFlyout();
    // Wheel reset and upgrade packs replace the clicked control before this handler runs.
    if(homeGarageOpen()&&!e.composedPath().includes($('quick-car'))&&!e.target.closest('[data-action="home-garage"]'))closeHomeGarage(); // 主菜单车库卡：点外面即收（×/Esc/选中/切页签各有自己的收口）
    if(!e.target.closest('#assist-menu')&&!e.target.closest('.tctl.assist'))closeAssistMenu();
    if(!e.target.closest('#tire-menu')&&!e.target.closest('#tyrecomp'))closeTireMenu();
    if(!b)return;
    const keyboard=e.detail===0;
    if(!keyboard&&b===document.activeElement)b.blur();
    if(b.dataset.lesson!==undefined&&net.roomV2)return openNetPanel();
    if(b.dataset.lesson!==undefined){closeFlyout();startLesson(b.dataset.lesson);return} // 驾驶课程：列表按钮直接开课
    if(b.dataset.homeScroll){
      const row=$(b.getAttribute('aria-controls'));
      const step=row.firstElementChild.offsetWidth+parseFloat(getComputedStyle(row).columnGap);
      row.scrollBy({left:+b.dataset.homeScroll*step*Math.max(1,Math.floor(row.clientWidth/step))});
      return;
    }
    if(b.dataset.homeStage!==undefined){
      const selected=+b.dataset.homeStage;
      homeMark=null;
      if(selected!==homeStage)homeMapError='';
      homeStage=selected;renderHome(false,b,keyboard);return;
    }
    if(b.dataset.homeCar!==undefined){
      if(b.dataset.homeCar!==settings.car){game.audio.stopPreview();selectCar(b.dataset.homeCar)}
      renderHome(false,b,keyboard);return
    }
    if(b.dataset.homeCustom!==undefined){
      game.audio.stopPreview();
      openHomeGarage(b.dataset.homeCustom);return;
    }
    if(b.dataset.driveMode!==undefined){homeDrive=b.dataset.driveMode;renderHome();return}
    // 比赛模式（465）：对手数（0=单人计时）/圈数/对手水平——写回设置，renderHome 刷新选中态
    if(b.dataset.raceOpp!==undefined){settings.raceOpp=+b.dataset.raceOpp;saveSettings();renderHome(false,b,keyboard);return}
    if(b.dataset.raceLaps!==undefined){settings.raceLaps=+b.dataset.raceLaps;saveSettings();renderHome(false,b,keyboard);return}
    if(b.dataset.raceSkill!==undefined){settings.raceSkill=b.dataset.raceSkill;saveSettings();renderHome(false,b,keyboard);return}
    if(b.dataset.homeTab!==undefined){homeTab=b.dataset.homeTab;if(homeTab!=='race')game.audio.stopPreview();closeHomeGarage();renderHome(homeTab==='race');return}
    if(b.dataset.trackFilter!==undefined){trackFilter=b.dataset.trackFilter;renderHome(false,b,keyboard);return}
    if(b.dataset.assistPick){const [key,val]=b.dataset.assistPick.split(':');setAssist(key,+val);closeAssistMenu(true);return}
    if(b.dataset.tireOpen!==undefined){openTireMenu(b);return} // 无值属性 dataset 是空串，不能直接判真值
    if(b.dataset.tirePick!==undefined){setTireCompound(+b.dataset.tirePick);closeTireMenu(true);return}
    if(b.dataset.flyoutToggle){toggleFlyout(b.dataset.flyoutToggle,keyboard);return}
    if(b.dataset.navpoi!==undefined){navSetPOI(+b.dataset.navpoi);closeFlyout();return} // 导航面板 / 大地图点选的目的地
    const {assist,car:carType,stage,mute,quality,climate,camera:mode,autogas,tour,action}=b.dataset;
    if(assist==='motoAid'&&assistAvailable(assist)){
      settings.motoAid=!settings.motoAid;
      saveSettings();syncSettings();
      return;
    }
    if(ASSIST_KEYS.includes(assist)){
      if(assist==='abs')setAssist('abs',!settings.abs); // ABS 是真实的双态开关
      else openAssistMenu(b,assist); // ESC/TC：展开档位菜单选，不再点按循环
      return;
    }
    if(b.dataset.garage!==undefined){showCarDetail(b.dataset.garage);return} // 卡片「自定义」进详情（参数/调校/外观）
    if(b.dataset.plane){ // 机场飞机卡（542）：起飞进飞行模式（spawn 落停机坪）；已在飞行则只关车库
      closeHomeGarage();
      if(!flying)planeToggle();
      return;
    }
    if(carType){ // 车库卡片（主菜单）：点卡片/「选车」上车收卡回主页；「出战」（data-deploy）上车直接开赛
      if(flying)planeToggle(); // 飞行中选车：先落回汽车（与 477 的 J 同一入口），再走常规上车
      if(driveGarage){
        if(carType!==settings.car)selectCar(carType,true);
        closeHomeGarage();
        return;
      }
      selectCar(carType,true);
      closeHomeGarage();
      if(b.dataset.deploy!==undefined)startHomeRace();
      return;
    }
    if(stage!==undefined&&STAGES[+stage]&&stageAvailable(STAGES[+stage])){
      switchRaceStage(+stage);
      return;
    }
    if(mute!==undefined){
      settings.muted=mute==='1';game.audio.volume();saveSettings();syncSettings();return;
    }
    if(b.dataset.dashboard==='universal'||b.dataset.dashboard==='personal'){
      settings.dashboard=b.dataset.dashboard;
      saveSettings();syncSettings();return;
    }
    if(b.dataset.lang!==undefined){setLanguage(b.dataset.lang);return}
    if(net.environment&&(climate||b.dataset.daylight||b.dataset.traffic||action==='environment-auto'))return;
    if(b.dataset.traffic&&Object.hasOwn(RallyRuntime.trafficCounts,b.dataset.traffic)){
      settings.traffic=b.dataset.traffic;
      if(settings.traffic==='off')clearTraffic();
      saveSettings();syncSettings();return;
    }
    if(quality){settings.quality=quality;applyQuality();saveSettings();syncSettings();return}
    if(b.dataset.daylight){changeLight(b.dataset.daylight);return}
    if(climate){setWeatherMode(climate);return}
    if(mode!==undefined){selectCamera(+mode);return}
    if(autogas!==undefined){settings.autoGas=autogas==='1';saveSettings();syncSettings();game.race.message(settings.autoGas?t('toast.autogasOn'):t('toast.autogasManual'),1.2);return}
    if(tour!==undefined){settings.autoTour=tour==='1';saveSettings();syncSettings();game.race.message(settings.autoTour?t('toast.tourOn'):t('toast.tourOff'),1.6);return}
    switch(action){
      case 'environment-auto':
        settings.traffic='auto';
        params.delete('light');settings.daylight='auto';
        setWeatherMode('auto');
        break;
      case 'car-back':if(driveGarage)hideCarDetail();else closeHomeGarage();break;
      case 'next-lesson':{const nx=typeof lessonRetry!=='undefined'&&lessonRetry&&lessonRetry.next;closePanel();if(nx)startLesson(nx);break}
      case 'home':showHome();break;
      case 'nz-circuit-return':returnFromNzCircuit();break;
      case 'drive-cars':openDriveGarage();break;
      case 'drive-paint':openDriveGarage('paint');break;
      case 'drive-upgrades':openDriveGarage('upgrades');break;
      case 'home-garage':openHomeGarage();break;
      case 'home-garage-close':closeHomeGarage();break;
      case 'home-start':startHomeRace();break;
    case 'home-net':openNetPanel();break;
    case 'start':case 'restart':if(net.roomV2&&net.state!=='racing'){openNetPanel();break}if(net.on){if(net.role==='host'&&(game.race.state==='finished'||game.race.state==='title'))netStartRace();else game.race.message(net.role==='host'?t('toast.netFinishFirst'):t('toast.netHostStarts'),1.6);break}if(typeof lessonRetry!=='undefined'&&lessonRetry){startLesson(lessonRetry.def.id);lessonRetry=null}else game.race.start();break;
      case 'resume':game.race.resume();break;
      case 'pause':game.race.pause();break;
      case 'pause-toggle':toggleRacePause();break;
      case 'cycle-camera':selectCamera((cameraMode+1)%2);break;
      case 'reset':game.race.resetCar();break;
      case 'toggle-popups':togglePopups();break;
      case 'toggle-drive':setDriveMode(demo.on,true);break;
      case 'regen-stage':if(net.on){game.race.message(t('toast.netHostTrack'),1.6);break}loadStage(game.stageIndex);game.race.start();game.race.message(game.track.roam?t('toast.roamRestart'):game.track.real?t('toast.regenReal'):t('toast.regenRandom',{n:stageSeed}),1.6);break;
      case 'apply-seed':applySeedInput();break;
      case 'next-stage':nextStage();break;
      case 'pick-stage':toggleFlyout('stage',keyboard);break;
      case 'close-flyout':closeFlyout(keyboard);break;
      case 'controls':$('panel').classList.contains('open')?closePanel():openPanel();break;
      case 'close-panel':closePanel();break;
      case 'nav-clear':navClear();closeFlyout();game.race.message(t('toast.navCleared'),1.4);break;
    }
  });
  bindMiniMapZoom();
  for(const id of ['overview','map'])$(id).addEventListener('click',()=>bigMap?.open());
  $('volume').addEventListener('input',e=>{
    settings.volume=+e.target.value/100;
    settings.muted=settings.volume===0;
    game.audio.volume();saveSettings();syncSettings();
  });
  $('fov').addEventListener('input',e=>{
    settings.fov=+e.target.value;$('fov-out').textContent=settings.fov+'°';saveSettings();
  });
// 鼠标拖拽 / 触摸屏滑动自由环绕视角（双击回正）
const cv=$('view');
cv.addEventListener('pointerdown',e=>{if(e.button&&e.button!==0)return;orbit.dragging=true;orbit.pid=e.pointerId;orbit.px=e.clientX;orbit.py=e.clientY;try{cv.setPointerCapture(e.pointerId)}catch{}});
cv.addEventListener('pointermove',e=>{if(!orbit.dragging||e.pointerId!==orbit.pid)return;const dx=e.clientX-orbit.px,dy=e.clientY-orbit.py;orbit.px=e.clientX;orbit.py=e.clientY;if(Math.abs(dx)+Math.abs(dy)<.5)return;orbit.active=true;orbit.yaw-=dx*.0075;orbit.pitch=cameraMode===1?clamp(orbit.pitch+dy*.0055,-.35,.45):clamp(orbit.pitch+dy*.0055,.04,1.15)});
const endDrag=e=>{if(e.pointerId===orbit.pid)orbit.dragging=false};
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);
cv.addEventListener('dblclick',()=>resetOrbit(true));
syncSettings()}
function toggleHudMap(){
  const hidden=document.body.classList.toggle('map-off');
  $('hud-map')?.setAttribute('aria-pressed',String(!hidden));
  return !hidden;
}
function handleShortcuts(){
  if(game.photo?.active||game.ferry?.active)return;
  if(game.ferry?.update())return;
  if(driveGarage){
    if(game.input.consume('Escape')||game.input.consume('KeyV'))closeHomeGarage();
    return;
  }
  const active=document.activeElement;
  if(active===$('seed-input')){
    if(game.input.consume('Escape'))closeFlyout(true);
    else if(game.input.consume('Enter')||game.input.consume('NumpadEnter'))applySeedInput();
    return;
  }
  if(game.input.consume('Escape')||game.input.consume('KeyP')){
    if(game.race.state==='title'&&game.audio.isPreviewing()){game.audio.stopPreview();return}
    if(assistMenuVisible()){closeAssistMenu(true);return}
    if(tyreMenuVisible()){closeTireMenu(true);return}
    if(openFlyout)closeFlyout(document.activeElement!==document.body);
    else if(homeGarageOpen())closeHomeGarage();
    else if(netPanelOpen())closeNetPanel();
    else if($('panel').classList.contains('open'))closePanel();
    else if(game.instruments?.hud?.fold())return;
    else toggleRacePause();
    return;
  }
  if(game.input.consume('Tab')){
    toggleRacePause();
    return;
  }
  if(game.race.state==='title'){
    if(game.input.consume('KeyM'))toggleMute();
    if(homeTab==='race'&&(game.input.consume('Enter')||game.input.consume('NumpadEnter')))startHomeRace();
    return;
  }
  if(game.photo&&game.input.consume('KeyF')){game.photo.open();return}
  if(game.input.consume('KeyR'))game.race.resetCar();
  if(game.input.consume('KeyG')){if(net.on)game.race.message(t('toast.netHostTrack'),1.6);else{loadStage(game.stageIndex);game.race.start();game.race.message(game.track.roam?t('toast.roamRestart'):game.track.real?t('toast.regenReal'):t('toast.regenRandom',{n:stageSeed}),1.6)}}
  if(!(net.on&&game.race.state!=='title')&&(game.input.consume('KeyN')||(demo.on&&game.input.consume('Space'))))nextStage();
  if(game.input.consume('KeyM'))toggleMute();
  if(game.input.consume('KeyB')){
    game.race.message(toggleHudMap()?t('toast.mapShown'):t('toast.mapHidden'),1);
  }
  if(game.input.consume('KeyL'))togglePopups();
  if(!flying&&game.input.consume('KeyC'))selectCamera((cameraMode+1)%2);
  if(game.input.consume('KeyV')&&!(net.on&&game.race.state!=='title')){
    if(nzDriveGarageAvailable()){openDriveGarage();return}
    if(!isNzDrive())selectCar(nextCarType(),true);
  }
  if(game.input.consume('KeyT'))setDriveMode(demo.on,true);
  if(game.input.consume('KeyX'))toggleFlyout('garage');
  if(game.input.consume('KeyH')){$('panel').classList.contains('open')?closePanel():openPanel()}
  if(game.input.consume('Enter')&&game.race.state==='finished'){if(net.roomV2)openNetPanel();else if(net.on&&net.role==='host')netStartRace();else if(!net.on)game.race.start()}
}
