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
  if(key==='abs')settings.abs=!!value;
  else if(key==='speedLimiter')(settings.speedLimiter??={})[settings.car]=!!value;
  else settings[key]=clamp(Math.round(value),0,3);
  saveSettings();syncSettings();
  // 辅助档位改变真实能力（490 执行侧 + 440 标定同口径）：清能力表缓存、按新口径重算计划
  if(planCaps.cache)planCaps.cache.clear();
  if(game.track){demo.plan=null;demoPlanWarm()}
  const name=t(key==='speedLimiter'?'tb.speedLimiter.aria':{esc:'tb.esc.aria',tc:'tb.tc.aria',abs:'tb.abs.aria'}[key]);
  const now=key==='abs'?(settings.abs?t('common.on'):t('common.off')):key==='speedLimiter'?(CAR_SPECS[settings.car]?.speedLimiter===true?t('tb.speedLimiter.on'):t('tb.speedLimiter.off')):t(ASSIST_LABEL[assistLevel(settings[key])]);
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
function chooseHomeCar(type,button,keyboard){
  savePadCar(type);
  const fromBrowser=homeBrowsing;
  if(type!==settings.car){game.audio.stopPreview();selectCar(type)}
  renderHome(false,button,keyboard);
  if(fromBrowser)leaveHomeBrowser();
}
function chooseGarageCar(type,deploy=false){
  savePadCar(type);
  if(flying)planeToggle();
  if(!driveGarage||type!==settings.car)selectCar(type,true);
  closeHomeGarage();
  if(deploy)startHomeRace();
}
function overlaySurface(){
  const dialogs=[...document.querySelectorAll('dialog[open]')].filter(dialog=>!['nz-photo','ferry-film'].includes(dialog.id));
  if(dialogs.length)return dialogs.at(-1);
  if(bigMap?.tpOpen())return $('bigmap-tp');
  if(homeGarageOpen())return $('quick-car');
  if(tyreMenuVisible())return $('tire-menu');
  if(assistMenuVisible())return $('assist-menu');
  if(openFlyout)return $('quick-'+openFlyout);
  if($('panel').classList.contains('open'))return $('panel');
  if(netPanelOpen())return $('quick-net');
  if(bigMap?.isOpen())return $('bigmap');
  if($('menu').classList.contains('open'))return [...$('menu').querySelectorAll('.card,#home-screen')].find(c=>!c.classList.contains('hidden'))||null;
  return null;
}
function overlayFocusables(root){
  // 头部工具区（操作与按键/预载地形/语言/姊妹站）是菜单外的 chrome：不进方向键焦点图；
  // 比赛页的 比赛/课程 页签同理（页签行不进焦点图），课程页仍走旧页签体系、保留可达。
  // home-head-tools 里的弹窗（预载地形 dialog）打开时仍要可导航，closest('dialog') 豁免。
  return [...root.querySelectorAll('button,input,select,textarea,a[href],summary,[tabindex]:not([tabindex="-1"])')]
    .filter((el,index,all)=>all.indexOf(el)===index&&!el.disabled&&el.tabIndex>=0&&el.getClientRects().length>0&&!el.closest('[inert]')
      &&!(el.closest('.home-head-tools')&&!el.closest('dialog'))
      &&!(el.closest('.home-tabs')&&homeTab!=='school'));
}
function focusOverlayElement(el){
  el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});
  hideSpecCard(); // 焦点移动即收规格卡（非模态浮卡不夺焦点，靠焦点变化关闭）
}
function stepHomeTab(delta){
  const root=overlaySurface(),nav=root?.querySelector('.home-mode-nav');
  if(!nav)return false;
  // 目录/车库目录开着时 Q/E·LB/RB 照常切页（页签标题全程承诺这两个键）：换页即收起该页目录。
  if(homeBrowsing)leaveHomeBrowser();
  const tabs=[...nav.querySelectorAll('[data-home-mode]')];
  const index=tabs.findIndex(b=>b.dataset.homeMode===homeMode);
  if(index<0||!tabs.length)return false;
  // 主机式切换：肩键/QE 直接换页并把焦点落进内容区，tab 本身不进方向键焦点图。
  setHomeMode(tabs[(index+delta+tabs.length)%tabs.length].dataset.homeMode,true);
  return true;
}
function moveOverlayFocus(direction){
  haptics.tick('move'); // 菜单轻点（键盘/手柄焦点移动共用漏斗；手柄 d-pad 见 handleGamepadUI）
  const root=overlaySurface();if(!root)return false;
  const items=overlayFocusables(root);if(!items.length)return false;
  const active=document.activeElement,index=items.indexOf(active);
  if(index<0){focusOverlayElement(items[0]);return true}
  // 详情页首行横跨两列，几何距离会让左上角的返回键直接跳过轮毂款式。
  if(active.id==='car-back'&&direction==='down'&&items.includes($('wheel-style'))){
    focusOverlayElement($('wheel-style'));return true;
  }
  // 左右已用于改值，多列的选择器用上下按阅读顺序逐项访问。
  if(active.matches('select[data-menu-choice]')&&(direction==='up'||direction==='down')){
    const next=items[index+(direction==='up'?-1:1)];
    if(next)focusOverlayElement(next);
    return true;
  }
  if(!homeBrowsing&&active.closest('.home-hero')){
    const action=active.dataset.hero;
    if(action==='edge-prev'||action==='edge-next'){
      // 大箭头=车库页的换车循环锚点（进焦点图）：←→ 循环并直接切换已选车辆。
      if(direction==='left'||direction==='right'){
        if(homeMode==='garage')cycleHomeCar(direction==='left'?-1:1);
        else cycleHomeStage(direction==='left'?-1:1);
        return true;
      }
      if(direction==='down'){focusOverlayElement(root.querySelector(homeMode==='garage'?'[data-hero="directory"]':'[data-hero="browse"]'));return true}
      if(direction==='up'){
        if(homeMode==='garage'){
          // 只有一个车型时跳过只读行，↑ 直达车身行
          const family=root.querySelector('[data-hero="family"]:enabled');
          focusOverlayElement(family||root.querySelector('[data-hero="category"]'));
          return true;
        }
        return true; // 地区页上方没有行，到顶即停
      }
    }
    if(action?.startsWith('family')){
      if(direction==='left'||direction==='right'){cycleHomeFamily(direction==='left'?-1:1);return true}
      if(direction==='down'){focusOverlayElement(root.querySelector('[data-hero="edge-prev"]'));return true}
      if(direction==='up'){focusOverlayElement(root.querySelector('[data-hero="category"]'));return true}
    }
    if(action==='browse'||action==='customize'||action==='directory'||action==='random'){
      if(homeMode!=='garage'){
        // 左右直接切换地区，上下切换具体位置、随机位置及底栏。
        if(direction==='left'||direction==='right'){cycleHomeStage(direction==='left'?-1:1);return true}
        if(action==='browse'&&direction==='down'){
          const random=root.querySelector('[data-hero="random"]:not([hidden]):enabled');
          if(random){focusOverlayElement(random);return true}
        }
        if(action==='random'&&direction==='up'){
          focusOverlayElement(root.querySelector('[data-hero="browse"]'));return true;
        }
        if(direction==='up')return true;
      }
      if(direction==='left'||direction==='right'){
        const actions=['directory','customize'];
        const i=actions.indexOf(action)+(direction==='left'?-1:1);
        if(i>=0&&i<actions.length)focusOverlayElement(root.querySelector('[data-hero="'+actions[i]+'"]'));
        return true;
      }
      if(direction==='up'){focusOverlayElement(root.querySelector('[data-hero="edge-prev"]'));return true}
    }
    if(action?.startsWith('brand')){
      if(direction==='left'||direction==='right'){cycleHomeBrand(direction==='left'?-1:1);return true}
      if(direction==='down'){focusOverlayElement(root.querySelector('[data-hero="category"]'));return true}
    }
    if(action?.startsWith('category')){
      if(direction==='left'||direction==='right'){cycleHomeCategory(direction==='left'?-1:1);return true}
      if(direction==='down'){
        // 只有一个车型时跳过只读行，↓ 直达大箭头
        const family=root.querySelector('[data-hero="family"]:enabled');
        focusOverlayElement(family||root.querySelector('[data-hero="edge-prev"]'));
        return true;
      }
      if(direction==='up'){focusOverlayElement(root.querySelector('[data-hero="brand"]'));return true}
    }
  }
  // Keep left/right within departure controls instead of jumping to the header.
  const setup=active.closest('#home-view-main .home-setup');
  if(setup&&(direction==='left'||direction==='right')){
    const controls=overlayFocusables(setup),i=controls.indexOf(active);
    const next=controls[i+(direction==='left'?-1:1)];
    if(next){focusOverlayElement(next);return true}
  }
  const a=active.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;
  const horizontal=direction==='left'||direction==='right',sign=direction==='left'||direction==='up'?-1:1;
  let best=null,bestScore=Infinity;
  for(const el of items){
    if(el===active)continue;
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    const primary=horizontal?(x-ax)*sign:(y-ay)*sign;if(primary<=4)continue;
    const orthogonal=Math.abs(horizontal?y-ay:x-ax);
    const score=primary+orthogonal*2.2+Math.hypot(primary,orthogonal)*.08;
    if(score<bestScore){best=el;bestScore=score}
  }
  // 主机式边界：↑↓ 到顶/到底即停（tab 行已退出焦点图，不再环绕跳到对侧）；
  // ←→ 只在本行/本网格容器内环绕（页签、芯片、分区网格、目的地列表），不再全页乱跳。
  if(!best){
    if(!horizontal)return true;
    const box=active.closest('#nz-destinations,#home-stages,#home-cars,.car-sec-body,.car-view,.car-groups,.car-tools,.car-applied');
    if(box){
      const inside=items.filter(el=>box.contains(el));
      if(inside.length>1)best=inside[(inside.indexOf(active)+sign+inside.length)%inside.length];
    }
    best??=items[(index+sign+items.length)%items.length];
  }
  focusOverlayElement(best);return true;
}
function adjustOverlayControl(direction){
  if(direction!=='left'&&direction!=='right')return false;
  const active=document.activeElement,sign=direction==='left'?-1:1;
  if(active?.matches('.stepper .st-btn')){
    adjustMenuStepper(active,sign);
    return true;
  }
  if(active?.tagName==='INPUT'&&active.type==='range'){
    try{sign<0?active.stepDown():active.stepUp()}catch{return true}
    active.dispatchEvent(new Event('input',{bubbles:true}));return true;
  }
  if(active?.tagName==='SELECT'){
    stepMenuChoice(active,sign);return true;
  }
  return false;
}
function overlayNav(e){
  if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.target.closest?.('input,textarea,select,[contenteditable="true"]')){
    const tabStep={KeyQ:-1,KeyE:1,PageUp:-1,PageDown:1}[e.code];
    if(tabStep&&(!e.repeat&&stepHomeTab(tabStep)||e.repeat&&overlaySurface()?.querySelector('.home-mode-nav'))){
      e.preventDefault();return
    }
  }
  const direction={ArrowDown:'down',ArrowRight:'right',ArrowUp:'up',ArrowLeft:'left'}[e.key];
  if(!direction&&e.key!=='Home'&&e.key!=='End')return;
  const root=overlaySurface();if(!root)return;
  const active=document.activeElement,tag=active?.tagName;
  if(tag==='SELECT'||tag==='TEXTAREA'||(tag==='INPUT'&&active.type!=='range'))return;
  if(tag==='INPUT'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return;
  e.preventDefault();
  if(e.key==='Home'||e.key==='End'){
    const items=overlayFocusables(root);if(items.length)focusOverlayElement(items[e.key==='Home'?0:items.length-1]);
    return;
  }
  moveOverlayFocus(direction);
}
function confirmOverlayFocus(){
  haptics.tick('confirm'); // 确认键轻点（键盘 Enter/手柄 A 共用）
  const root=overlaySurface();if(!root)return false;
  const items=overlayFocusables(root);if(!items.length)return false;
  const active=document.activeElement;
  if(!items.includes(active)){focusOverlayElement(items[0]);return true}
  if(active.matches('select[data-menu-choice]')){openMenuChoice(active);return true}
  if(active.matches('textarea,input:not([type]),input[type="text"],input[type="search"],input[type="number"],input[type="color"],input[type="password"]')){
    padEditor(active);return true;
  }
  if(active.matches('button,a[href],summary,input[type="button"],input[type="checkbox"],input[type="color"]'))active.click();
  return true;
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
  enhanceMenuChoices($('replay-bar'));
  bindControlsPanel();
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
  const controls='[data-home-scroll],[data-home-stage],[data-action],[data-quality],[data-climate],[data-daylight],[data-mute],[data-lang],[data-navpoi],[data-stage],[data-car],[data-plane],[data-garage],[data-assist],[data-assist-pick],[data-tire-open],[data-tire-pick],[data-lesson],[data-home-car],[data-home-custom],[data-drive-mode],[data-race-opp],[data-race-laps],[data-race-skill],[data-home-tab],[data-track-filter],[data-camera],[data-dashboard],[data-tour],[data-traffic],[data-flyout-toggle],[data-car-sec],[data-car-family]'; // data-navpoi：导航面板目的地按钮——此前不在委托选择器里，面板点目的地永远无效（点击被吞+面板被关）；data-plane：机场飞机卡；data-car-sec：选车目录分节标题（折叠）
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
    if(b.dataset.carFamily!==undefined)return showCarVersions(b);
    if(b.dataset.homeCar!==undefined)return chooseHomeCar(b.dataset.homeCar,b,keyboard);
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
    if(b.dataset.assistPick){const [key,val]=b.dataset.assistPick.split(':');setAssist(key,+val);closeAssistMenu(true);return}
    if(b.dataset.tireOpen!==undefined){openTireMenu(b);return} // 无值属性 dataset 是空串，不能直接判真值
    if(b.dataset.tirePick!==undefined){setTireCompound(+b.dataset.tirePick);closeTireMenu(true);return}
    if(b.dataset.flyoutToggle){toggleFlyout(b.dataset.flyoutToggle,keyboard,b);return}
    if(b.dataset.navpoi!==undefined){navSetPOI(+b.dataset.navpoi);closeFlyout();return} // 导航面板 / 大地图点选的目的地
    const {assist,car:carType,stage,mute,quality,climate,camera:mode,tour,action}=b.dataset;
    if(assist==='motoAid'&&assistAvailable(assist)){
      settings.motoAid=!settings.motoAid;
      saveSettings();syncSettings();
      return;
    }
    if(assist==='speedLimiter'){setAssist('speedLimiter',CAR_SPECS[settings.car]?.speedLimiter!==true);return}
    if(ASSIST_KEYS.includes(assist)){
      if(assist==='abs')setAssist('abs',!settings.abs); // ABS 是真实的双态开关
      else openAssistMenu(b,assist); // ESC/TC：展开档位菜单选，不再点按循环
      return;
    }
    if(b.dataset.carSec!==undefined){ // 选车目录节标题（530 renderCarSections）：就地折叠/展开，不重渲保滚动位
      const on=!carSectionFold[b.dataset.carSec];
      carSectionFold[b.dataset.carSec]=on;
      b.setAttribute('aria-expanded',String(!on));
      b.closest('.car-sec').classList.toggle('folded',on);
      return;
    }
    if(b.dataset.garage!==undefined){showCarDetail(b.dataset.garage);return} // 卡片「自定义」进详情（参数/调校/外观）
    if(b.dataset.plane){ // 机场飞机卡（542）：起飞进飞行模式（spawn 落停机坪）；已在飞行则只关车库
      closeHomeGarage();
      if(!flying)planeToggle();
      return;
    }
    if(carType)return chooseGarageCar(carType,b.dataset.deploy!==undefined);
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
    if(net.environment&&!(b.dataset.daylight&&b.dataset.daylight!=='auto'&&roomTimeControl())&&
      (climate||b.dataset.daylight||b.dataset.traffic||action==='environment-auto'))return;
    if(b.dataset.traffic&&Object.hasOwn(RallyRuntime.trafficCounts,b.dataset.traffic)){
      settings.traffic=b.dataset.traffic;
      if(settings.traffic==='off')clearTraffic();
      saveSettings();syncSettings();return;
    }
    if(quality){settings.quality=quality;applyQuality();saveSettings();syncSettings();return}
    if(b.dataset.daylight){changeLight(b.dataset.daylight);return}
    if(climate){setWeatherMode(climate);return}
    if(mode!==undefined){selectCamera(+mode);return}
    if(tour!==undefined){settings.autoTour=tour==='1';saveSettings();syncSettings();game.race.message(settings.autoTour?t('toast.tourOn'):t('toast.tourOff'),1.6);return}
    switch(action){
      case 'environment-auto':
        settings.traffic='auto';
        params.delete('light');settings.daylight='auto';
        setWeatherMode('auto');
        break;
      case 'car-back':backFromCarDetail();break;
      case 'next-lesson':{const nx=typeof lessonRetry!=='undefined'&&lessonRetry&&lessonRetry.next;closePanel();if(nx)startLesson(nx);break}
      case 'home':showHome();break;
      case 'nz-circuit-return':returnFromNzCircuit();break;
      case 'drive-cars':openDriveGarage();break;
      case 'drive-paint':openDriveGarage('paint');break;
      case 'drive-upgrades':openDriveGarage('upgrades');break;
      case 'home-garage':openHomeGarage();break;
      case 'home-garage-close':closeHomeGarage();break;
      case 'home-start':startHomeRace();break;
    case 'home-net':openNetPanel(b);break;
    case 'start':case 'restart':if(net.roomV2&&net.state!=='racing'){openNetPanel();break}if(net.on){if(net.role==='host'&&(game.race.state==='finished'||game.race.state==='title'))netStartRace();else game.race.message(net.role==='host'?t('toast.netFinishFirst'):t('toast.netHostStarts'),1.6);break}if(typeof lessonRetry!=='undefined'&&lessonRetry){startLesson(lessonRetry.def.id);lessonRetry=null}else game.race.start();break;
      case 'resume':game.race.resume();break;
      case 'pause':game.race.pause();break;
      case 'pause-toggle':toggleRacePause();break;
      case 'cycle-camera':selectCamera((cameraMode+1)%2);break;
      case 'reset':game.race.resetCar();break;
      case 'rs-drift':toggleRsDrift();break;
      case 'toggle-roof':toggleSoftTop();break;
      case 'toggle-popups':togglePopups();break;
      case 'toggle-drive':setDriveMode(demo.on,true);break;
      case 'regen-stage':if(net.on){game.race.message(t('toast.netHostTrack'),1.6);break}loadStage(game.stageIndex);game.race.start();game.race.message(game.track.roam?t('toast.roamRestart'):game.track.real?t('toast.regenReal'):t('toast.regenRandom',{n:stageSeed}),1.6);break;
      case 'apply-seed':applySeedInput();break;
      case 'next-stage':nextStage();break;
      case 'pick-stage':toggleFlyout('stage',keyboard,b);break;
      case 'close-flyout':closeFlyout(keyboard);break;
      case 'controls':$('panel').classList.contains('open')?closePanel():openPanel(b);break;
      case 'close-panel':closePanel(true);break;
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
  // 指定时刻：两框都有完整值才生效（另一框留空时沿用上次值，不打断输入）；
  // 换算后若墙钟被规范化（夏令时空档），syncSettings 会以实际落点回填两框。
  for(const id of ['daylight-date','daylight-time'])$(id).addEventListener('input',()=>{
    const {value:date}=$('daylight-date'),{value:time}=$('daylight-time');
    if(date&&time)setDaylightInstant(date,time);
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
function backFromUI(){
  haptics.tick('back'); // 返回键轻点（键盘 Esc/手柄 B 共用）
  const dialog=[...document.querySelectorAll('dialog[open]')].filter(el=>!['nz-photo','ferry-film'].includes(el.id)).at(-1);
  if(dialog){
    const event=new Event('cancel',{cancelable:true});
    if(dialog.dispatchEvent(event)&&dialog.open)dialog.close();
    return true;
  }
  if(openFlyout){closeFlyout(true);return true}
  if($('panel').classList.contains('open')){closePanel(true);return true}
  if(netPanelOpen()){closeNetPanel();return true}
  if(game.race.state==='finished'&&!$('finish-screen').classList.contains('hidden')){
    // 完赛页没有上一级：B/Esc=返回主菜单（落到 toggleRacePause 会在成绩页上开暂停）
    document.querySelector('#finish-screen [data-action="home"]')?.click();
    return true;
  }
  if(bigMap?.tpOpen()){bigMap.cancelTeleport();return true}
  if(assistMenuVisible()){closeAssistMenu(true);return true}
  if(tyreMenuVisible()){closeTireMenu(true);return true}
  if(homeGarageOpen()){closeHomeGarage();return true}
  if(game.race.state==='title'){
    const main=$('home-view-main');
    if(homeTab==='school'){document.querySelector('[data-home-tab="race"]').click();setHomeMode(homeMode,true);return true}
    if(homeBrowsing){
      // B=返回上一级：目的地/车辆网格先退到面板头（地区=大区芯片），搜索/全国清单先回地区视图，
      // 到头才关目录回 hero。BACK 页签按钮仍是触屏/鼠标的整档退出。
      const active=document.activeElement;
      if(homeMode==='location'){
        const input=$('nz-query'),sites=$('nz-sites');
        if(input?.value){input.value='';input.dispatchEvent(new Event('input'));return true}
        if(nzAllSites){$('nz-all').click();return true}
        if(active&&sites?.contains(active)){ // 目的地区（含 Random start 头部）整体算一级
          const chips=overlayFocusables($('home-stages'));
          if(chips.length){focusOverlayElement(chips.find(b=>b.classList.contains('on'))||chips[0]);return true}
        }
      }else if(homeMode==='garage'){
        const grid=$('home-cars');
        if(active&&grid?.contains(active)){
          const head=overlayFocusables(document.querySelector('#home-car-browser .home-sec-head'));
          if(head.length){focusOverlayElement(head[0]);return true}
        }
      }
      leaveHomeBrowser();return true;
    }
    if(!main.classList.contains('hidden')&&main.contains(document.activeElement)){
      // 车库页钻取行也逐级回退：版本箭头→车型→车身→品牌（只读行跳过一级）；
      // 动作行与其余位置退回页根（内容区首位）。
      const active=document.activeElement,action=active?.dataset?.hero;
      if(homeMode==='garage'&&active.closest('.home-hero')){
        const familyUp=action==='edge-prev'||action==='edge-next'
          ?(main.querySelector('[data-hero="family"]:enabled')?'family':'category')
          :action?.startsWith('family')?'category'
          :action?.startsWith('category')?'brand':null;
        if(familyUp){focusOverlayElement(main.querySelector('[data-hero="'+familyUp+'"]'));return true}
      }
      // tab 行不可聚焦，页根=当前模式的内容区首位。
      setHomeMode(homeMode,true);
      return true;
    }
    if(game.audio.isPreviewing())game.audio.stopPreview();
    return true;
  }
  if(game.instruments?.hud?.fold())return true;
  toggleRacePause();return true;
}
// ---------- 主机式手柄件：规格卡（□/X/Y）与长按 Y 径向轮盘 ----------
// 车辆卡上 □=规格浮卡（非模态，不夺焦点）；Y 轻点=自定义，长按≈0.28s 弹径向轮盘
// （摇杆选瓣、松开 Y 确认、B 取消）。键盘用户无需这些——可见按钮本身就是直达路径。
let specCardType=null,padYHold=null,padRadial=null;
const PAD_RADIAL_MS=280;
function carCardType(card){
  return card.querySelector('[data-home-custom]')?.dataset.homeCustom||card.querySelector('[data-home-car]')?.dataset.homeCar||null;
}
function showSpecCard(type,anchor){
  const sp=CAR_SPECS[type];
  if(!sp)return;
  let box=$('car-spec-card');
  if(!box){
    box=document.createElement('aside');box.id='car-spec-card';box.hidden=true;
    document.body.append(box);
  }
  specCardType=type;
  const cat=RallyRuntime.CAR_CATALOG[type],peaks=specPeaks(sp);
  const rows=[[t('carSpec.power'),sp.bicycle?sp.peakWatts+' W':peaks.ps+' PS'],
    [t('carSpec.drive'),t('carSpec.driveFull.'+sp.drive)],[t('carSpec.mass'),Math.round(sp.mass)+' kg']];
  if(cat?.body)rows.push([t('cars.body'),t('cars.body.'+cat.body)]);
  if(cat?.make)rows.push([t('cars.view.make'),t('cars.make.'+cat.make)]);
  box.innerHTML='<h4></h4><dl></dl><p class="csc-hint"></p>';
  box.querySelector('h4').textContent=tOr('car.'+type+'.name',sp.name||type);
  const dl=box.querySelector('dl');
  for(const [label,value] of rows){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=label;dd.textContent=value;
    dl.append(dt,dd);
  }
  box.querySelector('.csc-hint').textContent=t('carSpec.close',{key:RallyRuntime.padButtonName(2,homeConfirmKeys().padFamily||'xbox')||'□'});
  // 锚定焦点卡：右侧优先放不下换左侧，垂直夹在视口内
  const rect=(anchor||document.activeElement?.closest('.home-card'))?.getBoundingClientRect();
  const w=300,top=rect?Math.max(56,Math.min(rect.top,innerHeight-320)):innerHeight/2-160;
  box.style.top=top+'px';
  if(rect&&rect.right+w+16<innerWidth)box.style.left=Math.min(rect.right+12,innerWidth-w-12)+'px';
  else box.style.left=Math.max(12,(rect?rect.left:innerWidth/2)-w-12)+'px';
  box.hidden=false;
}
function hideSpecCard(){
  if(!specCardType)return;
  specCardType=null;
  const box=$('car-spec-card');if(box)box.hidden=true;
}
function padYDown(){
  const pad=game.input.gamepad; // buttons 快照是数值数组（buttonValue 映射），不是按钮对象
  return pad.connected&&pad.mapping==='standard'&&pad.buttons[3]>.5;
}
function padYHoldTick(){
  if(padRadial)return true;
  const card=document.activeElement?.closest?.('.home-card');
  if(padYHold){
    const moved=!card||card!==padYHold.card;
    if(moved||!padYDown()){
      if(!moved)card.querySelector('.hc-custom')?.click(); // 轻点（<PAD_RADIAL_MS）=原来的自定义直达
      padYHold=null;
    }else if(performance.now()-padYHold.at>=PAD_RADIAL_MS)openPadRadial(padYHold);
    return true; // 长按期间吞掉后续输入（方向/确认不在半按状态下跳）
  }
  if(card?.querySelector('.hc-custom')&&padYDown()&&game.input.consumeUI('customize')){
    padYHold={card,at:performance.now()}; // 按下沿接管：延迟决定轻点还是轮盘
    return true;
  }
  return false;
}
function openPadRadial(hold){
  padYHold=null;
  padRadial={card:hold.card,type:carCardType(hold.card),pick:null};
  let box=$('pad-radial');
  if(!box){
    box=document.createElement('div');box.id='pad-radial';box.hidden=true;
    box.innerHTML='<b class="pr-hub"></b><span class="pr-petal" data-pr="up"></span><span class="pr-petal" data-pr="right"></span><span class="pr-petal" data-pr="down"></span><span class="pr-petal" data-pr="left"></span>';
    document.body.append(box);
  }
  const labels={up:t('radial.spec'),right:t('garage.customize'),down:t('garage.selectCar'),left:t('home.browseCars')};
  for(const petal of box.querySelectorAll('.pr-petal'))petal.textContent=labels[petal.dataset.pr];
  box.querySelector('.pr-hub').textContent=t('radial.hub');
  box.hidden=false;
  haptics.tick('confirm');
}
function closePadRadial(){
  padRadial=null;
  const box=$('pad-radial');if(box)box.hidden=true;
}
function padRadialFrame(){
  if(!padRadial)return false;
  for(const dir of ['up','down','left','right'])if(game.input.consumeUI(dir)){if(padRadial.pick!==dir){padRadial.pick=dir;haptics.tick('move')}}
  const box=$('pad-radial');
  for(const petal of box.querySelectorAll('.pr-petal'))petal.classList.toggle('pick',petal.dataset.pr===padRadial.pick);
  if(game.input.consumeUI('back')){closePadRadial();return true}
  if(!padYDown()){ // 松开确认：无高亮=取消
    const {card,pick,type}=padRadial;
    closePadRadial();
    if(pick){haptics.tick('confirm');
      if(pick==='down')card.querySelector('.hc-pick')?.click();
      else if(pick==='right')card.querySelector('.hc-custom')?.click();
      else if(pick==='up'&&type)showSpecCard(type,card);
      else if(pick==='left')document.querySelector('[data-hero="directory"]')?.click();
    }
  }
  return true;
}
// 分层手柄触觉（碰撞/落地/换挡/路面滚动/重刹扳机 + 菜单轻点）：通道与仲裁见
// application/haptics.mjs。游玩通道每帧采样；照片/摆渡模式下 handleShortcuts 短路不震。
const haptics=RallyRuntime.createHaptics(()=>game,()=>settings);
function handleGamepadUI(){
  if(padRadialFrame())return true;
  if(padOverlayActions())return true;
  if(padYHoldTick())return true;
  for(const [action,delta] of [['previousTab',-1],['nextTab',1]])if(game.input.consumeUI(action)){
    if(stepHomeTab(delta))return true;
  }
  for(const direction of ['up','down','left','right'])if(game.input.consumeUI(direction)){
    if(adjustOverlayControl(direction))haptics.tick('move'); // 选择行 ←→ 调值（焦点不动，单独轻点）
    else moveOverlayFocus(direction); // 焦点移动的轻点在 moveOverlayFocus 内
    return true;
  }
  if(game.input.consumeUI('confirm')){confirmOverlayFocus();return true}
  const card=document.activeElement?.closest?.('.home-card');
  // □（标准位 2）在选车卡片上=规格浮卡：非模态、不夺焦点，再按一次收起
  const specType=card&&carCardType(card);
  if(specType&&CAR_SPECS[specType]&&game.input.consumeUI('spec')){
    const closing=!!specCardType;
    closing?hideSpecCard():showSpecCard(specType,card);
    haptics.tick(closing?'back':'confirm');
    return true;
  }
  if(game.input.consumeUI('spec'))hideSpecCard(); // 其他位置按 □ 只收浮卡
  if(game.input.consumeUI('back')){if(specCardType)hideSpecCard();else backFromUI();return true}
  return false;
}
function handleShortcuts(){
  syncControlsPanel();
  updatePadFeedback();
  if(game.photo?.active){game.photo.controller();return}
  if(game.ferry?.active){
    if(game.input.consumeUI('confirm')||game.input.consumeUI('back'))$('ferry-skip').click();
    return;
  }
  haptics.update(); // 游玩触觉采样：照片/摆渡短路不震
  if(game.ferry?.update())return;
  if(game.input.capturing)return;
  if(handleGamepadUI())return;
  if(['racing','countdown'].includes(game.race.state)&&!overlaySurface()&&drivePadActions())return;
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
  if(game.input.consume('Escape')||game.input.consume('KeyP')){backFromUI();return}
  if(game.input.consume('Tab')){
    toggleRacePause();
    return;
  }
  if(game.race.state==='title'){
    if(game.input.consume('KeyM'))toggleMute();
    if(game.input.consume('KeyH')){$('panel').classList.contains('open')?closePanel():openPanel();return}
    if($('panel').classList.contains('open'))return;
    // Confirm belongs to the focused control; starting is an explicit menu action.
    game.input.consume('Enter');game.input.consume('NumpadEnter');
    return;
  }
  if(overlaySurface()){
    if(game.input.consume('KeyM'))toggleMute();
    if($('panel').classList.contains('open')&&game.input.consume('KeyH'))closePanel();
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
  if(game.input.consume('KeyK'))toggleRsDrift();
  if(game.input.consume('KeyO'))toggleSoftTop();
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
