// Controller-only affordances reuse the existing UI actions and input loop.
const padText=(zh,en)=>getLang()==='zh'?zh:en;
const padAxis=(p,i)=>Math.abs(p.axes[i]||0)>(settings.padDeadzone??.14)?p.axes[i]:0;
const padName=i=>RallyRuntime.padButtonName(i,RallyRuntime.detectPadFamily(game.input.gamepad.id));
let editPadProfile='padBindings';
function currentPadProfile(){
  return flying?'padPlane':game.car?.spec?.bike?'padBike':'padBindings';
}
function profileDefaults(key){
  const b=RallyRuntime.normalizePadBindings();
  if(key==='padPlane'){
    b.pitch={type:'axis',index:1,sign:1};b.yaw=b.leanX;b.leanX=null;
    b.flaps=b.camera;b.camera=null;
  }
  return b;
}
function vehiclePadBindings(key=currentPadProfile()){
  return settings[key]??=profileDefaults(key);
}
let padTab=0;
const padPages=['pad-options','pad-mapping','pad-keyboard','pad-test'];
function padTabNames(){
  return [padText('手柄设置','Controller'),padText('按键映射','Bindings'),padText('键盘与触屏','Keys & touch'),padText('输入测试','Input test')];
}
function selectPadTab(index,focus=true){
  if(game.input?.capturing&&index!==padTab)return;
  padTab=(index+padPages.length)%padPages.length;padTestBack=0;
  const tabs=$('controls-tabs');
  padPages.forEach((id,i)=>{
    const page=$(id),tab=tabs.children[i];
    page.hidden=i!==padTab;
    tab.tabIndex=i===padTab?0:-1;
    tab.setAttribute('aria-selected',String(!page.hidden));
  });
  $('pad-profile-row').hidden=padTab>1;
  $('pad-reset').hidden=padTab>1;
  $('pad-diagram-box').hidden=padTab===2;
  $('controls-pane').classList.toggle('keys-only',padTab===2);
  if(focus){
    controlsFeedback=null;$('controls-feedback').textContent='';
    $('pad-scroll').scrollTop=0;
    (padTab<2?$('pad-profile'):$(padPages[padTab])).focus({preventScroll:true});
    haptics.tick('move');
  }
  highlightPadBinding();
}
function stepPadProfile(delta){
  const keys=['padBindings','padBike','padPlane'];
  editPadProfile=keys[(keys.indexOf(editPadProfile)+delta+keys.length)%keys.length];
  controlsFeedback=null;renderControlsPanel();$('pad-profile').focus();$('pad-scroll').scrollTop=0;
}
function renderPadOptions(){
  vehiclePadBindings(editPadProfile);
  const lock=!!game.input?.capturing,tabs=$('controls-tabs');
  tabs.replaceChildren();
  padTabNames().forEach((name,i)=>{
    const tab=controlsNode('button','',name),page=$(padPages[i]);
    tab.id=page.id+'-tab';tab.disabled=lock;tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',page.id);page.setAttribute('role','tabpanel');
    page.setAttribute('aria-labelledby',tab.id);page.tabIndex=i>=2?0:-1;
    tab.onclick=()=>selectPadTab(i);
    tab.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();selectPadTab(i+(e.key==='ArrowLeft'?-1:1));tabs.children[padTab].focus();
    };
    tabs.append(tab);
  });
  const profile=$('pad-profile-row'),title=padText('载具键位','Bindings for');
  profile.replaceChildren(controlsNode('strong','',title));
  const car={padBindings:padText('汽车','Car'),padBike:padText('摩托车','Bike'),padPlane:padText('飞机','Aircraft')}[editPadProfile];
  for(const [value,step] of [['‹',-1],[car,1],['›',1]]){
    const b=controlsNode('button','',value);b.disabled=lock;
    if(value===car)b.id='pad-profile';
    b.setAttribute('aria-label',value===car?title+' · '+car:step<0?padText('上一载具','Previous vehicle'):padText('下一载具','Next vehicle'));
    b.onclick=()=>stepPadProfile(step);profile.append(b);
  }
  const box=$('pad-options');box.replaceChildren();
  function toggle(key,name,hint){
    const row=controlsNode('label','menu-option pad-option'),control=controlsNode('input');
    control.type='checkbox';control.setAttribute('role','switch');control.checked=!!settings[key];
    control.id=key==='rumble'?'pad-rumble':'pad-manual';
    control.onchange=()=>{settings[key]=control.checked;saveSettings()};
    row.append(controlsNode('span','',name),control);row.title=hint;box.append(row);
  }
  toggle('rumble',t('controls.rumble'),t('controls.rumbleHint'));
  for(const [key,zh,en,min,max] of [
    ['padStrength','震动强度','Strength',0,1],['padDeadzone','摇杆死区','Dead zone',0,.4],
    ['padCurve','转向曲线','Steering',.5,2],['padTrigger','扳机曲线','Triggers',.5,2]
  ]){
    const row=controlsNode('label','menu-option pad-option menu-range'),slider=controlsNode('input'),out=controlsNode('output');
    Object.assign(slider,{id:key,type:'range',min,max,step:key==='padDeadzone'?.01:.05,value:settings[key]});
    slider.setAttribute('aria-label',padText(zh,en));
    const draw=()=>{
      out.textContent=min===0?Math.round(slider.value*100)+'%':(+slider.value).toFixed(2);
      slider.setAttribute('aria-valuetext',out.textContent);
    };
    slider.oninput=()=>{settings[key]=+slider.value;draw();drawPadCurve();saveSettings()};
    draw();row.append(controlsNode('span','',padText(zh,en)),slider,out);box.append(row);
  }
  toggle('padManual',padText('手动换挡','Manual shifting'),padText('限单机分挡变速箱','Single-player stepped transmissions'));
  const preview=controlsNode('div','pad-curve');preview.id='pad-curve';box.append(preview);
  drawPadCurve();
  const test=$('pad-test');test.replaceChildren();
  for(const name of [padText('左摇杆','Left stick'),padText('右摇杆','Right stick'),padText('左扳机','Left trigger'),padText('右扳机','Right trigger'),padText('按下的键','Pressed')]){
    const row=controlsNode('div','pad-meter');row.append(controlsNode('span','',name),controlsNode('output'));test.append(row);
  }
  test.append(controlsNode('p','controls-help',padText('显示原始输入。按住返回键退出测试，肩键切换分页。','Raw input. Hold Back to exit or use bumpers to change tabs.')));
  selectPadTab(padTab,false);
}
function drawPadCurve(){
  const box=$('pad-curve');if(!box)return;
  const trigger=document.activeElement?.id==='padTrigger',power=trigger?settings.padTrigger:settings.padCurve;
  const dz=trigger?0:settings.padDeadzone;
  const graph=svgNode('svg',{viewBox:'0 0 104 54','aria-hidden':true});
  graph.append(svgNode('path',{d:'M2 2 V52 H102 M2 52 L102 2',fill:'none',stroke:'#978f7b','stroke-dasharray':'3 2'}));
  const points=Array.from({length:51},(_,i)=>[2+i*2,52-50*Math.max(0,(i/50-dz)/(1-dz))**power]);
  graph.append(svgNode('polyline',{points:points.join(' '),fill:'none',stroke:'#ba4924','stroke-width':3}));
  const active=document.activeElement?.id;
  const hint=active==='pad-manual'?padText('仅适用于单机分挡变速箱。','Single-player stepped transmissions only.'):
    ['pad-rumble','padStrength'].includes(active)?t('controls.rumbleHint'):
    (trigger?padText('扳机','Triggers'):padText('转向','Steering'))+padText(' · 输入 → 输出。指数越高，初段越柔和。',' · Input → output. Higher values soften initial response.');
  box.replaceChildren(...(['pad-manual','pad-rumble','padStrength'].includes(active)?[]:[graph]),controlsNode('span','',hint));
}
function panelPadActions(input,active){
  const delta=+input.consumeUI('nextTab')-input.consumeUI('previousTab');
  if(delta){selectPadTab(padTab+delta);return true}
  if(padTab<2&&input.consumeUI('view')){changePadDiagram();return true}
  if(padTab===3){
    if(input.consumeUI('back'))padTestBack=0;
    if(input.gamepad.buttons[RallyRuntime.menuPadButtons(homeConfirmKeys().padFamily).back]>.5){
      padTestBack+=input.dt;if(padTestBack>=.55){padTestBack=0;backFromUI()}
    }else padTestBack=0;
    return true;
  }
  const step=+input.consumeUI('down')-input.consumeUI('up')+ +input.consumeUI('rt')-input.consumeUI('lt');
  if(padTab===2){
    if(step)$('pad-scroll').scrollBy({top:step*110});
    if(input.consumeUI('back'))backFromUI();
    return true;
  }
  if(input.consumeUI('customize')){
    padHold={el:active,time:0,button:3,reset:true};return true;
  }
  if(input.consumeUI('spec')){
    if(active.dataset.padRemap)active.closest('.pad-row').querySelector('.pad-clear').click();
    return true;
  }
  if(step){
    const items=[$('pad-profile'),...$(padPages[padTab]).querySelectorAll('input,.pad-bind')];
    const next=items[clamp(items.indexOf(active)+Math.sign(step),0,items.length-1)];
    next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});haptics.tick('move');return true;
  }
  const adjust=+input.consumeUI('right')-input.consumeUI('left');
  if(adjust){
    if(active.closest('#pad-profile-row'))stepPadProfile(adjust);
    else if(active.type==='checkbox'){if(active.checked!==(adjust>0))active.click()}
    else adjustOverlayControl(adjust>0?'right':'left');
    haptics.tick('move');return true;
  }
  return false;
}
let padTestBack=0;
function padSheetBackLabel(){
  return homeConfirmKeys().back+' · '+padText('返回','Back');
}
function padSheet(title){
  const d=controlsNode('dialog','pad-sheet'),head=controlsNode('h2','',title);
  const close=controlsNode('button','pad-sheet-back',padSheetBackLabel());
  close.onclick=()=>d.close();head.append(close);d.append(head);
  const grid=controlsNode('div','pad-grid');d.append(grid);
  d.addEventListener('click',e=>e.stopPropagation());
  const previous=document.activeElement;
  d.addEventListener('close',()=>{
    d.remove();
    if(document.activeElement===document.body&&previous?.isConnected)previous.focus({preventScroll:true});
  },{once:true});
  document.body.append(d);
  return {d,grid,add(text,fn,stay=false){
    const b=controlsNode('button','',text);
    b.onclick=()=>{if(!stay)d.close();fn()};grid.append(b);return b;
  },show(){d.showModal();(grid.querySelector('button')||close).focus()}};
}
function padEditor(field){
  const color=field.type==='color';
  const {d,grid,add,show}=padSheet(color?padText('自定义颜色','Custom colour'):field.placeholder||padText('输入','Enter text'));
  d.classList.add('pad-editor');
  const out=controlsNode('output');grid.before(out);
  let value=field.value;
  function display(){
    out.textContent=value||'…';
    if(color)out.style.borderLeft='48px solid '+value;
  }
  function apply(){
    field.value=value;
    for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}));
    if(field.isConnected)field.focus({preventScroll:true});
  }
  if(color){
    const channels=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
    channels.forEach((v,i)=>{
      const row=controlsNode('label','','RGB'[i]),s=controlsNode('input');
      Object.assign(s,{type:'range',min:0,max:255,value:v});
      s.oninput=()=>{channels[i]=+s.value;value='#'+channels.map(c=>c.toString(16).padStart(2,'0')).join('');display()};
      row.append(s);grid.before(row);
    });
  }else{
    grid.classList.add('pad-letters');
    let upper=field.id==='net-code';
    const numeric=field.inputMode==='numeric'||field.type==='number';
    for(const c of numeric?'1234567890':'1234567890QWERTYUIOPASDFGHJKL-ZXCVBNM.,_'){
      const b=add(c,()=>{
        const next=value+b.textContent;
        if(field.maxLength<0||next.length<=field.maxLength)value=next;
        display();
      },true);
      b.dataset.char=c;
    }
    function casing(){for(const b of grid.querySelectorAll('[data-char]'))b.textContent=upper?b.dataset.char:b.dataset.char.toLowerCase()}
    if(!numeric){
      add('Aa',()=>{upper=!upper;casing()},true);
      add('␣',()=>{if(field.maxLength<0||value.length<field.maxLength)value+=' ';display()},true);
      casing();
    }
    add('⌫',()=>{value=Array.from(value).slice(0,-1).join('');display()},true).dataset.erase='1';
    add(padText('清空','Clear'),()=>{value='';display()},true);
  }
  add(padText('完成','Done'),apply).dataset.done='1';
  display();show();d.querySelector('input')?.focus();
}
let padLibraryCache;
function padLibrary(){
  if(padLibraryCache)return padLibraryCache;
  let db;
  try{db=JSON.parse(localStorage.getItem('rally.pad.library'))}catch{}
  const ids=key=>Array.isArray(db?.[key])?db[key].filter(id=>CAR_ORDER.includes(id)):[];
  return padLibraryCache={favorites:ids('favorites'),recent:ids('recent')};
}
function savePadCar(id,favorite=false){
  if(!CAR_ORDER.includes(id))return;
  const db=padLibrary(),key=favorite?'favorites':'recent',list=db[key]||[];
  db[key]=list.filter(v=>v!==id);
  if(!favorite||!list.includes(id))db[key].unshift(id);
  if(!favorite)db[key]=db[key].slice(0,10);
  try{localStorage.setItem('rally.pad.library',JSON.stringify(db))}catch{}
}
function padTools(){
  const {add,show}=padSheet(padText('主菜单','Main menu'));
  add(t('controls.title'),()=>openPanel());
  const school=document.querySelector('[data-home-tab="school"]');
  if(school&&!school.classList.contains('hidden')&&LESSONS.length)add(t('home.tab.school'),()=>{
    school.click();(overlayFocusables($('home-view-lessons'))[0]||school).focus();
  });
  for(const el of document.querySelectorAll('.home-head-tools button:not([data-action="controls"]),.home-head-tools a[href]')){
    if(el.closest('dialog,[hidden],.hidden')||el.disabled)continue;
    add(el.textContent.trim()||el.title,()=>el.click());
  }
  const db=padLibrary();
  for(const id of new Set([...(db.favorites||[]),...(db.recent||[])])){
    if(CAR_SPECS[id])add(((db.favorites||[]).includes(id)?'★ ':'↺ ')+t('car.'+id+'.tag'),()=>{
      if(homeTab==='school')document.querySelector('[data-home-tab="race"]').click();
      setHomeMode('garage',true);chooseHomeCar(id,null,false);setHomeMode('garage',true);
    });
  }
  show();
}
function padQuick(){
  const resume=!net.on&&['countdown','racing'].includes(game.race.state);
  const board=$('ferry-board'),dock=board&&!board.hidden&&!board.disabled;
  if(resume)game.race.pause();
  const {d,grid,add,show}=padSheet(padText('快捷操作','Quick actions'));
  // Tap for the full grid, hold for the first four actions. Read raw axes
  // while the menu waits for the opening button to return to neutral.
  const button=vehiclePadBindings().quick?.index;
  if(button!=null){
    const {back}=RallyRuntime.menuPadButtons(homeConfirmKeys().padFamily);
    quickWheel={d,grid,button,back,backDown:game.input.gamepad.buttons[back]>.5,at:performance.now(),pick:null};
  }
  function restore(){if(resume&&game.race.state==='paused')game.race.resume()}
  d.addEventListener('close',restore,{once:true});
  function item(text,fn){add(text,()=>{d.removeEventListener('close',restore);restore();fn()})}
  if(dock)item(board.firstElementChild.textContent,()=>board.click());
  if(nzDriveGarageAvailable())item(t('garage.title'),()=>openDriveGarage());
  if(game.photo&&nzDriveGarageAvailable())item(t('photo.title'),()=>game.photo.open());
  item(t('controls.title'),()=>openPanel());
  for(const key of ['garage','view','sound','nav','info','seed','stage']){
    const el=flyoutButton(key);
    if(!$('quick-'+key)||(!game.track.roam&&key==='nav')||((game.track.real||game.track.roam)&&key==='seed')||(net.on&&['stage','seed'].includes(key)))continue;
    item($('quick-'+key).querySelector('h2')?.textContent||el?.textContent||key,()=>toggleFlyout(key,true));
  }
  for(const el of document.querySelectorAll('#toolbar [data-assist],#toolbar [data-action],#toolbar [data-tire-menu],#toolbar [data-tyre]')){
    if(el.disabled||el.closest('.hidden,[hidden]')||['controls','pause-toggle','regen-stage','next-stage'].includes(el.dataset.action))continue;
    const title=el.dataset.action==='toggle-drive'?t('help.k.drive'):
      el.getAttribute('aria-label')||el.textContent.trim()||el.title;
    item(title,()=>el.click());
  }
  const tire=document.querySelector('[data-tire-open]');
  if(tire&&!flying)item(t('garage.tyreSection'),()=>openTireMenu(tire));
  if(!net.on&&game.track.roam&&typeof planeToggle==='function')item(flying?padText('返回车辆','Return to car'):padText('飞机','Aircraft'),()=>planeToggle());
  if(!net.on&&!nzDriveGarageAvailable())item(padText('换车','Next car'),()=>selectCar(nextCarType(),true));
  item(padText('静音开关','Toggle mute'),toggleMute);
  show();
}
let quickWheel=null;
function driveWheelFrame(){
  if(!quickWheel)return false;
  const {d,grid,button,at}=quickWheel,pad=game.input.gamepad;
  if(!d.open||!pad.connected||!game.input.usingPad){
    quickWheel=null;
    return false;
  }
  // 打开轮盘时肩键仍按着，常规菜单事件会等手柄回中。只响应新按下的返回键。
  const backDown=pad.buttons[quickWheel.back]>.5;
  if(backDown&&!quickWheel.backDown){
    quickWheel=null;d.close();return true;
  }
  quickWheel.backDown=backDown;
  if(pad.buttons[button]<.5){
    const {pick}=quickWheel;
    quickWheel=null;
    if(d.classList.contains('pad-wheel')){
      if(pick)pick.click();else d.close();
    }
    return true;
  }
  if(performance.now()-at<PAD_RADIAL_MS)return true;
  d.classList.add('pad-wheel');
  const x=padAxis(pad,0)+(pad.buttons[15]||0)-(pad.buttons[14]||0);
  const y=padAxis(pad,1)+(pad.buttons[13]||0)-(pad.buttons[12]||0);
  const index=Math.max(Math.abs(x),Math.abs(y))<.52?-1:Math.abs(x)>Math.abs(y)?(x>0?1:3):(y>0?2:0);
  const pick=grid.children[index]||null;
  if(pick!==quickWheel.pick){
    quickWheel.pick?.classList.remove('picked');
    pick?.classList.add('picked');
    quickWheel.pick=pick;haptics.tick('move');
  }
  return true;
}
function drivePadActions(){
  const input=game.input,car=game.car;
  if(!car||!['racing','countdown'].includes(game.race.state))return false;
  car.manualTransmission=!!(settings.padManual&&!demo.on&&!flying&&!net.on&&!car.spec.cvt&&!car.spec.electric&&!car.spec.bicycle);
  car.shiftRequest=car.manualTransmission?Number(input.consume('Padupshift'))-Number(input.consume('Paddownshift')):0;
  if(input.consume('Padquick')){padQuick();return true}
  if(input.consume('PadbigMap')){game.race.pause();padMap=!!bigMap?.isOpen();return true}
  if(input.consume('Padassist'))setAssist('tc',(assistLevel(settings.tc)+1)%4);
  if(input.consume('Padhorn')&&!flying)game.audio.horn?.();
  if(!flying){
    const look=input.heldAction('lookBack');
    if(input.consume('Padcenter')||(!look&&padRear))resetOrbit();
    padRear=look;
    const {x,y}=input.state.lean;
    if(look){orbit.active=true;orbit.yaw=Math.PI}
    else if(!car.spec.bike&&input.usingPad&&(x||y)){
      orbit.active=true;orbit.yaw+=x*input.dt*2.9;
      orbit.pitch=clamp(orbit.pitch-y*input.dt*1.6,cameraMode===1?-.35:.04,cameraMode===1?.45:1.15);
    }
  }
  return false;
}

let padMap=false,padRear=false,padPreview='',padHold=null,padLine=null;
function replayHint(){
  if(!game.input.usingPad)return isTouch?'':padText('空格 播放 / 暂停 · ← → 跳转 · Esc 退出','Space Play / pause · ← → Seek · Esc Exit');
  const k=homeConfirmKeys();
  return k.confirm+padText(' 播放 / 暂停 · ',' Play / pause · ')+k.back+padText(' 退出 · ← → 跳转 · ',' Exit · ← → Seek · ')+
    padName(4)+' / '+padName(5)+padText(' 倍速 · ',' Speed · ')+padName(3)+padText(' 从头播放',' Restart');
}
function padPhotoHint(){
  const k=homeConfirmKeys();
  return padText('左杆移动 / 按下对焦 · 右杆环视 · 十字键调参','LS move / click to focus · RS look · D-pad edit')+
    '   '+padName(4)+' / '+padName(5)+padText(' 镜头',' mode')+'   '+k.confirm+padText(' 保存',' save')+'   '+k.back+padText(' 退出',' exit');
}
const padHoldSelector='#pause-screen [data-action="restart"],#pause-screen [data-action="home"],[data-pad-reset],[data-net="kick"]';
function padHint(root){
  if(!root)return '';
  const k=homeConfirmKeys(),zh=getLang()==='zh';
  const key=(i,a,b)=>padName(i)+' '+(zh?a:b);
  const ok=k.confirm+(document.activeElement.matches(padHoldSelector)?padText(' 长按确认',' Hold to confirm'):padText(' 确认',' Select')),back=k.back+padText(' 返回',' Back');
  let parts=[ok,back];
  if(game.input.capturing)return padText('轻按绑定，长按 '+k.back+' 取消','Tap to bind, hold '+k.back+' to cancel');
  if(root.classList.contains('pad-wheel')){
    const hint=padText('摇杆选择 · 松开执行 · 回中取消','Choose with stick · release to apply · center to cancel');
    return quickWheel?.button===quickWheel?.back?hint:hint+' · '+back;
  }
  if(root.classList.contains('pad-editor'))parts=[ok,back,...(root.querySelector('[data-erase]')?[key(2,'退格','Erase')]:[]),key(9,'完成','Done')];
  if(root.id==='home-screen'){
    const id=padCarTarget();
    parts=[ok,back,key(8,'菜单','Menu')];
    if(id){
      parts.push(key(2,'参数','Specs'),key(3,homeBrowsing?'改装 / 长按轮盘':'改装',homeBrowsing?'Tune / hold for wheel':'Tune'));
      parts.push(key(10,(padLibrary().favorites||[]).includes(id)?'★ 已收藏':'☆ 收藏','Favourite'));
      if(!homeBrowsing)parts.push(key(7,'试听','Rev'));
    }else if(homeMode==='location'&&(homeBrowsing||document.querySelector('[data-hero="random"]:not([hidden])')))parts.push(key(3,'随机位置','Random location'));
    if(homeBrowsing)parts.push(padName(6)+' / '+key(7,'翻页','Page'));
    if(!homeBrowsing&&homeTab!=='school'){
      parts.push(key(9,'出发','Start'));
    }
  }else if(root.id==='bigmap'){
    if(bigMap.transferLabel)return bigMap.transferLabel+'     '+k.back+' '+t('common.cancel');
    parts=padMap?[padText('左杆平移 · 右杆微调','LS pan · RS fine'),padName(6)+' / '+key(7,'缩放','Zoom'),
      k.confirm+padText(' 选点',' Pick'),key(2,'导航','Route'),key(3,'回车位','Recenter'),key(8,'菜单','Menu'),back]:
      [ok,back,key(8,'地图','Map'),key(2,'搜索','Search')];
  }else if(root.id==='finish-screen')parts.push(key(2,'下一场','Next'));
  else if(carDetailType&&['drive-garage','quick-car'].includes(root.id)){
    parts.push(padText('右杆旋转','RS rotate'),key(11,'回正','Center'));
    if(document.activeElement.closest('.stepper'))parts.push(key(2,'恢复当前项','Reset row'));
    if(carDetailType!==settings.car)parts.push(key(3,'对比','Compare'));
  }
  else if(root.id==='panel'){
    parts=[padName(4)+' / '+key(5,'分页','Tabs')];
    if(padTab===2)parts.push(padText('↑ ↓ 滚动','↑ ↓ Scroll'));
    if(padTab<2){
      parts.push(padText('← → 调整','← → Adjust'),ok);
      if(!padTab&&!$('pad-family').disabled)parts.push(key(8,'示意图','Diagram'));
      if(padTab===1)parts.push(key(2,'清除','Clear'));
      parts.push(key(3,'长按恢复默认','Hold to reset'));
    }
    parts.push(padTab===3?k.back+padText(' 长按退出',' Hold to exit'):back);
  }
  if(root.id==='quick-info'){
    const label=root.querySelector('summary').textContent;
    parts=[k.confirm+' '+label,back,padText('↑ ↓ 滚动','↑ ↓ Scroll')];
  }else if(root.classList.contains('pad-compare'))parts=[back,padText('↑ ↓ 滚动','↑ ↓ Scroll')];
  else if(root.id!=='panel'&&document.activeElement.matches('input[type=range],.stepper .st-btn'))parts.push(padText('← → 调整','← → Adjust'));
  if(document.activeElement.matches('select[data-menu-choice]'))parts=[k.confirm+padText(' 列表',' List'),back,padText('← → 调整','← → Adjust')];
  return parts.join('     ');
}
function padCarTarget(){
  if(homeMode!=='garage'||homeTab==='school')return null;
  const card=document.activeElement?.closest('.home-card');
  return homeBrowsing?(card&&carCardType(card)):settings.car;
}
function clearPadHolds(){
  padHold=null;padYHold=null;padTestBack=0;
  if(padRadial)closePadRadial();
  if(quickWheel){quickWheel.d.close();quickWheel=null}
}
function updatePadFeedback(){
  const input=game.input;
  if(!input.usingPad){
    if(padRadial)closePadRadial();
    padYHold=null;
    if(padLine)padLine.hidden=true;
    if(padPreview){game.audio.releasePreview();padPreview=''}
    // 断连时保留当前地图操作模式，关闭地图或切换键鼠时再退出。
    if(input.gamepad.connected||!bigMap?.isOpen())padMap=false;
    padHold=null;
    $('bigmap-stage')?.classList.remove('pad-map');
    return;
  }
  const root=overlaySurface();
  if(!bigMap?.isOpen())padMap=false;
  const mapActive=padMap&&root?.id==='bigmap'&&!game.photo?.active;
  $('bigmap-stage')?.classList.toggle('pad-map',mapActive);
  if(!padLine){
    padLine=controlsNode('div','controller-hints menu-hint');
    new ResizeObserver(()=>document.body.style.setProperty('--menu-hint-height',padLine.offsetHeight+'px')).observe(padLine);
  }
  const parent=root?.tagName==='DIALOG'?root:document.body;
  if(padLine.parentNode!==parent)parent.append(padLine);
  let hint=game.photo?.active?'':padHint(root);
  if(input.resetProgress>0&&input.resetProgress<1)hint=padText('长按复位 ','Hold to reset ')+Math.round(input.resetProgress*100)+'%';
  if(root?.id==='panel'&&padTab===3&&padTestBack>0)hint=homeConfirmKeys().back+' '+padText('按住退出 ','Hold to exit ')+Math.round(padTestBack/.55*100)+'%';
  if(padHold)hint=(padHold.reset?padName(3):homeConfirmKeys().confirm)+' '+(padHold.reset?padText('恢复默认 ','Reset '):padText('按住确认 ','Hold to confirm '))+Math.round(padHold.time/.65*100)+'%';
  const slot={bigmap:'pause-hint','drive-garage':'garage-hint','quick-car':'garage-hint','finish-screen':'finish-hint'}[root?.id];
  const inline=slot&&$(slot);
  if(inline&&inline.getClientRects().length&&!padMap){
    if(inline.textContent!==hint)inline.textContent=hint;
    hint='';
  }
  if(padLine.textContent!==hint)padLine.textContent=hint;
  padLine.hidden=!hint;
  if(!root&&!padPreview)return;
  const pad=input.gamepad;
  const rev=root?.id==='home-screen'&&homeTab==='race'&&!homeBrowsing&&homeMode==='garage'&&input.ready?
    pad.buttons[7]:0;
  const car=settings.car;
  if(rev>.05&&CAR_SPECS[car]&&!CAR_SPECS[car].bicycle){
    if(!padPreview)haptics.tick('confirm');
    padPreview=car;game.audio.pressPreview(car,syncHomePreview,rev);syncHomePreview();
  }else if(padPreview){game.audio.releasePreview();syncHomePreview();padPreview=''}
}
function padMapActions(){
  const input=game.input,pad=input.gamepad;
  // 传送异步加载时确认框已隐藏，不能让连按确认重新选点并撤销目的地。
  if(bigMap.transferLabel){
    if(input.consumeUI('back')){bigMap.cancelTeleport();haptics.tick('back')}
    return true;
  }
  if(input.consumeUI('view')){
    padMap=!padMap;
    if(padMap)$('bigmap-home').click();
    else $('pause-resume').parentElement.focus();
    return true;
  }
  if(!padMap){
    if(input.consumeUI('spec')){padEditor($('bigmap-coord'));return true}
    return false;
  }
  if(input.consumeUI('back')){padMap=false;backFromUI();return true}
  const x=padAxis(pad,0)+.17*padAxis(pad,2),y=padAxis(pad,1)+.17*padAxis(pad,3);
  const dt=input.dt;
  let action;
  for(const [key,name] of [['confirm','pick'],['spec','nav'],['customize','home'],['previousTab',-1],['nextTab',1]]){
    if(input.consumeUI(key))action=name;
  }
  if(input.consumeUI('ls')){padMap=false;padEditor($('bigmap-coord'));return true}
  const dx=+(pad.buttons[15]>.5)-(pad.buttons[14]>.5),dy=+(pad.buttons[13]>.5)-(pad.buttons[12]>.5);
  bigMap.controller((x*450+dx*105)*dt,(y*450+dy*105)*dt,(pad.buttons[7]-pad.buttons[6])*dt*2,action);
  return true;
}
function padOverlayActions(){
  const input=game.input;
  if(driveWheelFrame())return true;
  if(!input.usingPad||!input.ready||game.photo?.active)return false;
  const root=overlaySurface();
  if(!root){padHold=null;return false}
  const active=document.activeElement,pad=input.gamepad;
  const {confirm}=RallyRuntime.menuPadButtons(homeConfirmKeys().padFamily);
  if(padHold){
    const h=padHold;
    if(active!==h.el||!root.contains(active)||!(pad.buttons[h.button??confirm]>.5)){padHold=null;return true}
    h.time+=input.dt;
    if(h.time>=.65){padHold=null;(h.reset?$('pad-reset'):h.el).click();haptics.tick('confirm')}
    return true;
  }
  if(active.matches(padHoldSelector)&&input.consumeUI('confirm')){
    padHold={el:active,time:0};return true;
  }
  // 同帧按下返回与确认时，优先取消，避免误传送。
  if(root.id==='bigmap-tp'&&input.consumeUI('back')){backFromUI();return true}
  if(root.id==='panel')return panelPadActions(input,active);
  if(root.id==='quick-info'||root.classList.contains('pad-compare')){
    const scroll=root.querySelector('.spec-scroll')||root;
    const dy=+input.consumeUI('down')-input.consumeUI('up');
    const page=+input.consumeUI('rt')-input.consumeUI('lt');
    if(dy||page){
      scroll.scrollBy({top:(dy*.45+page*.85)*scroll.clientHeight});
      return true;
    }
    if(root.id==='quick-info'&&input.consumeUI('confirm')){
      const summary=root.querySelector('summary');
      summary.click();
      scroll.scrollTop+=summary.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
      return true;
    }
  }
  if(root.classList.contains('pad-editor')){
    if(input.consumeUI('menu')){root.querySelector('[data-done]').click();return true}
    if(input.consumeUI('spec')){root.querySelector('[data-erase]')?.click();return true}
  }
  if(root.id==='bigmap'&&padMapActions())return true;
  if(root.id==='bigmap'&&active.id==='bigmap-coord'&&input.consumeUI('down')){
    const hit=$('bigmap-results')?.querySelector('button');
    if(hit?.getClientRects().length)focusOverlayElement(hit);else focusOverlayElement($('bigmap-go'));
    return true;
  }
  if(root.id==='finish-screen'&&input.consumeUI('spec')){
    const next=$('next-lesson-btn');
    if(!next.hidden&&!next.disabled)next.click();
    else if(!net.on)nextStage();
    return true;
  }
  if(root.id==='home-screen'){
    if(input.consumeUI('view')){padTools();return true}
    if(homeTab==='race'&&!homeBrowsing&&homeMode==='garage'&&input.consumeUI('nextTab')){
      const school=document.querySelector('[data-home-tab="school"]');
      if(LESSONS.length&&school&&!school.classList.contains('hidden')){
        school.click();(overlayFocusables($('home-view-lessons'))[0]||school).focus();
      }else padTools();
      return true;
    }
    if(homeTab==='race'&&!homeBrowsing&&homeMode==='location'&&input.consumeUI('previousTab')){padTools();return true}
    if(homeTab==='school'){
      if(input.consumeUI('previousTab')){backFromUI();return true}
      if(input.consumeUI('nextTab')){padTools();return true}
      return false;
    }
    if(input.consumeUI('menu')){$('home-start').click();return true}
    if(!homeBrowsing&&active.closest('.home-hero')&&((homeMode==='location'&&active.dataset.hero==='browse')||active.dataset.hero==='brand')&&input.consumeUI('up')){
      padTools();return true;
    }
    const car=padCarTarget();
    if(car&&input.consumeUI('ls')){savePadCar(car,true);haptics.tick('confirm');return true}
    if(homeMode==='garage'&&!homeBrowsing){
      if(input.consumeUI('rs')){homePreviewYaw=.55;homePreviewPitch=.12;return true}
      if(input.consumeUI('lt')){document.querySelector('[data-hero="brand"]').click();return true}
      if(input.consumeUI('customize')){document.querySelector('[data-hero="customize"]').click();return true}
      if(input.consumeUI('spec')){if(specCardType)hideSpecCard();else showSpecCard(car,active);return true}
    }
    if(homeMode==='location'&&input.consumeUI('customize')){
      const random=homeBrowsing?$('nz-random'):document.querySelector('[data-hero="random"]');
      if(random&&!random.hidden&&!random.disabled)random.click();
      return true;
    }
    if(homeBrowsing){
      const delta=+input.consumeUI('rt')-input.consumeUI('lt');
      if(delta)return padPage(root,delta);
    }
  }
  // Triggers provide a deterministic route through complex multi-column layouts.
  if(root.id!=='home-screen'){
    const step=+input.consumeUI('rt')-input.consumeUI('lt');
    if(step)return padPage(root,step,1);
  }
  if(root.id==='quick-car'||root.id==='drive-garage'||root.classList.contains('quick-flyout')){
    const delta=+input.consumeUI('nextTab')-input.consumeUI('previousTab');
    if(delta)return padPage(root,delta);
    if(carDetailType&&carDetailType!==settings.car&&input.consumeUI('customize')){
      const {d,grid,show}=padSheet(padText('车辆对比','Compare cars'));
      d.classList.add('pad-compare');
      for(const id of [settings.car,carDetailType]){
        const col=controlsNode('section'),dl=controlsNode('dl');
        dl.innerHTML=carDetailParamsHTML(id);
        col.append(controlsNode('h3','',t('car.'+id+'.tag')),dl);grid.append(col);
      }
      show();return true;
    }
    if(carDetailType&&spinCanvas?.isConnected){
      const x=padAxis(pad,2),y=padAxis(pad,3);
      if(x||y){spinYaw+=x*input.dt*2;spinPitch=clamp(spinPitch-y*input.dt,-.03,.62);spinIdleAt=performance.now()}
      if(input.consumeUI('rs')){spinYaw=.55;spinPitch=.12;spinZoom=1;spinPanX=spinPanY=0;spinIdleAt=performance.now();return true}
      if(input.consumeUI('spec')){
        const step=active.closest('.stepper');
        if(step?.dataset.dsetup){
          const k=step.dataset.dsetup;
          setupAssign(carDetailType,k,defaultSetup()[k]??0);syncTuneRow(carDetailType,k);
        }else if(step?.dataset.dupg){
          const k=step.dataset.dupg;
          upgradeAssign(carDetailType,k,defaultUpgrades()[k]??0);renderCarDetail(carDetailType);
        }
        return true;
      }
    }
  }
  return false;
}
function padPage(root,delta,size=8){
  const list=overlayFocusables(root),i=list.indexOf(document.activeElement);
  if(list.length)focusOverlayElement(list[clamp(i+delta*size,0,list.length-1)]);
  return true;
}
