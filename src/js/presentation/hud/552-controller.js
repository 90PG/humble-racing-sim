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
function renderPadOptions(root){
  vehiclePadBindings(editPadProfile);
  const box=$('pad-options')||controlsNode('div');
  box.id='pad-options';box.replaceChildren();root.before(box);
  const select=controlsNode('select');
  for(const [key,zh,en] of [['padBindings','汽车','Car'],['padBike','摩托车','Bike'],['padPlane','飞机','Aircraft']])
    select.add(new Option(padText(zh,en),key));
  select.id='pad-profile';select.value=editPadProfile;select.disabled=!!game.input?.capturing;
  select.onchange=()=>{editPadProfile=select.value;renderControlsPanel();$('pad-profile').focus()};
  const label=controlsNode('label','',padText('载具键位','Bindings'));label.append(select);box.append(label);
  for(const [key,zh,en,min,max] of [
    ['padDeadzone','摇杆死区','Stick dead zone',0,.4],['padCurve','转向曲线','Stick exponent',.5,2],
    ['padTrigger','扳机曲线','Trigger exponent',.5,2],['padStrength','震动强度','Rumble',0,1]
  ]){
    const row=controlsNode('label','',padText(zh,en)),slider=controlsNode('input'),out=controlsNode('output');
    Object.assign(slider,{type:'range',min,max,step:key==='padDeadzone'?.01:.05,value:settings[key]});
    out.textContent=(+slider.value).toFixed(2);
    slider.oninput=()=>{settings[key]=+slider.value;out.textContent=(+slider.value).toFixed(2);saveSettings()};
    row.append(slider,out);box.append(row);
  }
  const manual=controlsNode('input'),row=controlsNode('label','',padText('手动换挡（分挡变速箱）','Manual gears (stepped gearbox)'));
  manual.type='checkbox';manual.checked=settings.padManual;
  manual.onchange=()=>{settings.padManual=manual.checked;saveSettings()};
  row.append(manual);box.append(row);
}
function padSheet(title){
  const d=controlsNode('dialog','pad-sheet'),head=controlsNode('h2','',title);
  const close=controlsNode('button','',homeConfirmKeys().back+' · '+padText('返回','Back'));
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
  if(button!=null)quickWheel={d,grid,button,at:performance.now(),pick:null};
  function restore(){if(resume&&game.race.state==='paused')game.race.resume()}
  d.addEventListener('close',restore,{once:true});
  function item(text,fn){add(text,()=>{d.removeEventListener('close',restore);restore();fn()})}
  if(dock)item(board.textContent,()=>board.click());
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
    item(el.title||el.textContent.trim(),()=>el.click());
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
function padPhotoHint(){
  const k=homeConfirmKeys();
  return padText('左杆移动 / 按下对焦 · 右杆环视 · 十字键调参','LS move / click to focus · RS look · D-pad edit')+
    '   '+padName(4)+' / '+padName(5)+padText(' 镜头',' mode')+'   '+k.confirm+padText(' 保存',' save')+'   '+k.back+padText(' 退出',' exit');
}
function padHint(root){
  if(!root)return '';
  const k=homeConfirmKeys(),zh=getLang()==='zh';
  const key=(i,a,b)=>padName(i)+' '+(zh?a:b);
  const ok=k.confirm+padText(' 确认',' Select'),back=k.back+padText(' 返回',' Back');
  let parts=[ok,back];
  if(game.input.capturing)return padText('轻按绑定，长按返回键取消','Tap to bind, hold Back to cancel');
  if(root.classList.contains('pad-wheel'))return padText('摇杆选择 · 松开执行 · 回中取消','Choose with stick · release to apply · center to cancel');
  if(root.classList.contains('pad-editor'))parts=[ok,back,...(root.querySelector('[data-erase]')?[key(2,'退格','Erase')]:[]),key(9,'完成','Done')];
  if(root.id==='home-screen'){
    const id=padCarTarget();
    parts=[ok,back,key(8,'菜单','Menu')];
    if(id){
      parts.push(key(2,'参数','Specs'),key(3,homeBrowsing?'改装 / 长按轮盘':'改装',homeBrowsing?'Tune / hold for wheel':'Tune'));
      parts.push(key(10,(padLibrary().favorites||[]).includes(id)?'★ 已收藏':'☆ 收藏','Favourite'));
      if(!homeBrowsing)parts.push(key(7,'试听','Rev'));
    }else if(homeBrowsing&&homeMode==='location')parts.push(key(3,'随机','Random'));
    if(homeBrowsing)parts.push(padName(6)+' / '+key(7,'翻页','Page'));
    if(!homeBrowsing&&homeTab!=='school'){
      const selected=homeMode==='garage'&&homePreviewCar&&homePreviewCar!==settings.car;
      parts.push(key(9,'出发','Start')+(selected?' · '+t('car.'+settings.car+'.tag'):''));
    }
  }else if(root.id==='bigmap'){
    parts=padMap?[padText('左杆平移 · 右杆微调','LS pan · RS fine'),padName(6)+' / '+key(7,'缩放','Zoom'),
      k.confirm+padText(' 选点',' Pick'),key(2,'导航','Route'),key(3,'回车位','Recenter'),key(8,'菜单','Menu'),back]:
      [ok,back,key(8,'地图','Map'),key(2,'搜索','Search')];
  }else if(root.id==='finish-screen')parts.push(key(2,'下一场','Next'));
  else if(carDetailType&&['drive-garage','quick-car'].includes(root.id)){
    parts.push(padText('右杆旋转','RS rotate'),key(11,'回正','Center'));
    if(document.activeElement.closest('.stepper'))parts.push(key(2,'恢复当前项','Reset row'));
    if(carDetailType!==settings.car)parts.push(key(3,'对比','Compare'));
  }
  else if(root.id==='panel')parts.push(padName(6)+' / '+key(7,'逐项','Step'),padName(4)+' / '+key(5,'翻页','Page'));
  return parts.join('     ');
}
function padCarTarget(){
  if(homeMode!=='garage'||homeTab==='school')return null;
  const card=document.activeElement?.closest('.home-card');
  return homeBrowsing?(card&&carCardType(card)):(homePreviewCar||settings.car);
}
function updatePadFeedback(){
  const input=game.input;
  if(!input.usingPad){
    if(padRadial)closePadRadial();
    padYHold=null;
    if(padLine)padLine.hidden=true;
    if(padPreview){game.audio.releasePreview();padPreview=''}
    padMap=false;padHold=null;
    $('bigmap-stage')?.classList.remove('pad-map');
    return;
  }
  const root=overlaySurface();
  if(!bigMap?.isOpen())padMap=false;
  const mapActive=padMap&&root?.id==='bigmap'&&!game.photo?.active;
  $('bigmap-stage')?.classList.toggle('pad-map',mapActive);
  if(!padLine){padLine=controlsNode('div','controller-hints');document.body.append(padLine)}
  const parent=root?.tagName==='DIALOG'?root:document.body;
  if(padLine.parentNode!==parent)parent.append(padLine);
  let hint=game.photo?.active?'':padHint(root);
  if(input.resetProgress>0&&input.resetProgress<1)hint=padText('长按复位 ','Hold to reset ')+Math.round(input.resetProgress*100)+'%';
  if(padHold)hint=padText('按住确认 ','Hold to confirm ')+Math.round(padHold.time/.65*100)+'%';
  if(padLine.textContent!==hint)padLine.textContent=hint;
  padLine.hidden=!hint;
  if(!root&&!padPreview)return;
  const pad=input.gamepad;
  const rev=root?.id==='home-screen'&&homeTab==='race'&&!homeBrowsing&&homeMode==='garage'&&input.ready?
    pad.buttons[7]:0;
  const car=homePreviewCar||settings.car;
  if(rev>.05&&CAR_SPECS[car]&&!CAR_SPECS[car].bicycle){
    if(!padPreview)haptics.tick('confirm');
    padPreview=car;game.audio.pressPreview(car,syncHomePreview,rev);syncHomePreview();
  }else if(padPreview){game.audio.releasePreview();syncHomePreview();padPreview=''}
}
function padMapActions(){
  const input=game.input,pad=input.gamepad;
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
  const confirm=homeConfirmKeys().padFamily==='nintendo'?1:0;
  if(padHold){
    const h=padHold;
    if(active!==h.el||!root.contains(active)||!(pad.buttons[confirm]>.5)){padHold=null;return true}
    h.time+=input.dt;
    if(h.time>=.65){padHold=null;h.el.click();haptics.tick('confirm')}
    return true;
  }
  if(active.matches('#pause-screen [data-action="restart"],#pause-screen [data-action="home"],[data-pad-reset],[data-net="kick"]')&&input.consumeUI('confirm')){
    padHold={el:active,time:0};return true;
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
    if(homeTab==='race'&&!homeBrowsing&&homeMode==='setup'&&input.consumeUI('nextTab')){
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
    if(!homeBrowsing&&input.consumeUI('menu')){$('home-start').click();return true}
    if(!homeBrowsing&&(homeMode==='location'||active.dataset.hero==='brand')&&input.consumeUI('up')){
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
    if(homeMode==='location'&&homeBrowsing&&input.consumeUI('customize')){$('nz-random')?.click();return true}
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
  if(root.id==='panel'||root.id==='quick-car'||root.id==='drive-garage'||root.classList.contains('quick-flyout')){
    const delta=+input.consumeUI('nextTab')-input.consumeUI('previousTab');
    if(delta)return padPage(root,delta);
    if(carDetailType&&carDetailType!==settings.car&&input.consumeUI('customize')){
      const {grid,show}=padSheet(padText('车辆对比','Compare cars'));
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
