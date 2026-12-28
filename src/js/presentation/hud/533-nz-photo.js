// New Zealand still photography. The race owns the pause state. A separate
// camera is rendered on demand, so entering from the map preserves its view.
function nzPhotoMode(){
  const el=id=>$('photo-'+id),dialog=$('nz-photo'),view=el('view'),frame=el('frame');
  const buttons=dialog.querySelectorAll('[data-shot]'),keys=new Set(),pointers=new Map();
  const captions=['grid','hide','save','exit','reset','menu'].map(id=>el(id).querySelector('kbd'));
  const keyboard=captions.map(k=>k.textContent);
  let captionDevice=null;
  const ranges={focal:' mm',ev:' EV',roll:'°',blur:'%'};
  const rad=Math.PI/180,point=new T.Vector2(.5,.5),pivot=new T.Vector3(),offset=new T.Vector3();
  let active=null,lens,mode,yaw,pitch,distance,request=0,last=0,alertTimer,focusTimer;
  let drive=false,startHeld=false; // 行驶开关：不暂停、把驾驶键让给车辆（ rolling shot）
  const set=(id,value)=>{
    const input=el(id);
    input.value=String(value);
    el(id+'-out').textContent=(id==='ev'?Number(input.value).toFixed(1):input.value)+ranges[id];
  };
  const read=id=>Number(el(id).value);
  function status(text){
    el('alert').textContent=text;
    clearTimeout(alertTimer);
    alertTimer=setTimeout(()=>el('alert').textContent='',2000);
  }
  function compose(){
    const c=lens.camera;
    c.aspect=innerWidth/innerHeight;
    c.filmGauge=36;
    c.setFocalLength(read('focal'));
    offset.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw);
    if(mode==='plane')pivot.copy(plane.position).add(new T.Vector3(0,.6,0)); // 飞机在飞，环绕中心跟着走
    else if(mode==='car'&&drive){ // 行驶中跟拍：环绕中心跟着车走
      const dims=game.car.spec.dimensions;
      pivot.copy(game.car.position);
      pivot.y+=dims?dims.height*.00051:.83;
    }
    if(mode!=='free'){
      c.position.copy(pivot).add(offset);
      if(mode==='car')clampCameraToBore(c.position,pivot,.2);
    }
    cameraGround(c.position,pivot,.24,mode==='car'?game.car:null);
    c.up.set(0,1,0);
    if(mode==='free')c.lookAt(offset.negate().add(c.position));
    else c.lookAt(pivot);
    c.rotateZ(read('roll')*rad);
    skyHold();
    lens.draw({point,grade:read('grade'),ev:read('ev'),blur:read('blur')});
  }
  // 暂停态下主循环不跑天气：这里以"静止帧"（dt 0）只重算天空与光照——世界不走、雨云不演化，
  // 只按当前时刻重摆日月、雾与街灯（天空时钟遇 dt 0 直接落位、不做 6 秒扫掠）。
  // 阴影贴图是手动更新的，主光方向变了要标记重绘，并把太阳灯按新方向重新架在车上方。
  const sunKey=new T.Vector3(1,0,0);
  function skyHold(){
    if(drive||typeof weather==='undefined'||!weather||typeof applyWeatherVisual!=='function')return;
    applyWeatherVisual(0);
    const focus=flying?plane:game.car;
    game.sun.position.copy(focus.position).addScaledVector(cityLight.keyDir,175);
    game.sun.target.position.copy(focus.position);
    stabilizeSun(game.sun);game.sun.target.updateMatrixWorld();
    if(sunKey.distanceToSquared(cityLight.keyDir)>1e-10)game.renderer.shadowMap.needsUpdate=true;
    sunKey.copy(cityLight.keyDir);
  }
  function move(dt){
    const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    const forward=axis('KeyW','KeyS'),side=axis('KeyD','KeyA'),lift=axis('KeyE','KeyQ');
    const speed=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?4:1);
    if(mode==='free'){
      const c=lens.camera;
      c.translateZ(-forward*speed*6);
      c.translateX(side*speed*6);
      c.position.y+=lift*speed*5;
      const anchor=flying?plane.position:game.car.position;
      offset.copy(c.position).sub(anchor).clampLength(0,340);
      c.position.copy(anchor).add(offset);
    }else{
      distance=clamp(distance*Math.exp(-forward*speed*.85),mode==='car'?2:mode==='plane'?4:3,mode==='car'?150:600);
      yaw+=side*speed*1.1;
      pitch=clamp(pitch+lift*speed*.65,-1.4,1.5);
    }
  }
  function render(now){
    request=0;
    if(!active)return;
    try{
      if(keys.size&&!drive){
        move(clamp((now-last)*.001,.001,.06));
        redraw();
      }else if(drive)redraw(); // 行驶中画面持续变化：连续重绘
      last=now;
      compose();
      // 实况/自动/循环下输入框跟随时钟（按分钟去重，不每帧重算）
      if(settings.daylight!=='custom'){
        const minute=Math.floor(cityLight.hour*60);
        if(minute!==skyMinute){skyMinute=minute;skySync()}
      }
    }catch(error){
      console.error(error);
      close();
      game.race.message(t('photo.failed'),2);
    }
  }
  function redraw(){
    if(active&&!request)request=requestAnimationFrame(render);
  }
  function choose(next){
    mode=next;
    point.set(.5,.5);
    el('reticle').hidden=true;
    const car=game.car;
    if(mode==='car'){
      const dims=car.spec.dimensions;
      const len=dims?(dims.base+dims.front+dims.rear)/1000:4.8;
      pivot.copy(car.position);
      pivot.y+=dims?dims.height*.00051:.83;
      yaw=car.yaw+.79;
      pitch=.19;
      distance=Math.max(6.2,(len||4.8)*1.74);
      set('focal',38);
    }else if(mode==='plane'){
      // 环绕飞机：pivot 跟随飞行器（每帧 compose 时更新，飞哪儿绕哪儿）
      pivot.copy(plane.position);pivot.y+=.6;
      yaw=plane.yaw+.79;pitch=.19;
      distance=14;set('focal',38);
    }else{
      offset.copy(lens.camera.position).sub(pivot);
      yaw=Math.atan2(offset.x,offset.z);
      pitch=Math.atan2(offset.y,Math.hypot(offset.x,offset.z));
      distance=1;
    }
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.shot===mode));
    redraw();
  }
  function layout(){
    if(!active)return;
    const {x,y,w,h}=nzPhotoCrop(innerWidth,innerHeight,read('ratio'));
    Object.assign(frame.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    frame.classList.toggle('crop',read('ratio')>0);
    redraw();
  }
  function reset(){
    for(const id of ['ev','blur','roll'])set(id,0);
    el('grade').value=el('ratio').value='0';
    choose(flying?'plane':'car');
    layout();
  }
  // 行驶开关：开=解除暂停、键位让给车辆（键鼠/手柄照常开车，鼠标仍可调机位）；关=重新冻结。
  // 手柄在输入层有"换挡需回中"保护（requirePadNeutral），摇杆没松开时车辆不会突然接收到输入。
  function setDrive(on){
    if(drive===on)return;
    drive=on;
    startHeld=false;
    keys.clear();
    el('drive').setAttribute('aria-pressed',String(on));
    if(on){
      if(game.race.state==='paused')game.race.resume();
      status(t('photo.driveHelp'));
    }else{
      if(active?.resume&&['racing','countdown'].includes(game.race.state))game.race.pause();
      status(t('photo.driveOff'));
    }
    redraw();
  }
  // —— 天空：与设置面板共用同一份 settings.daylight / daylightAt（单一事实来源，退出摄影后保持）——
  // 当前显示的时刻：custom 为锁定值；其余模式取最近一帧时钟（暂停时冻结，实况仍跟真实时间）。
  let skyBefore={mode:'auto',at:null},skyMinute=null;
  const skyInstant=()=>settings.daylight==='custom'?settings.daylightAt:cityLight.instant??Date.now();
  const skyZone=()=>typeof stageTimeZone==='function'?stageTimeZone():'Pacific/Auckland';
  const clockLabel=h=>[Math.floor(Math.round(h*60)/60)%24,Math.round(h*60)%60].map(v=>String(v).padStart(2,'0')).join(':');
  const skyLocked=()=>!!net.environment;
  function skySync(){
    skyMinute=Math.floor(cityLight.hour*60);
    const ms=skyInstant(),zone=skyZone(),{date,time}=RallyRuntime.zonedParts(ms,zone);
    const midnight=RallyRuntime.zonedMs(date+'T00:00',zone);
    const fill=(id,value)=>{const i=el(id);if(i.value!==String(value))i.value=value};
    fill('sky-date',date);fill('sky-time',time.slice(0,5));
    fill('sky-minute',Math.min(1439,Math.round((ms-midnight)/60000)));
    el('sky-minute-out').textContent=time.slice(0,5);
    el('sky-zone').textContent=zone;
    const day=RallyRuntime.solarDay(ms,weather?.lat??0,weather?.lon??0,zone);
    el('sky-out').textContent=t('view.sun',{rise:clockLabel(day.rise),set:clockLabel(day.set)});
    const locked=skyLocked();
    for(const id of ['sky-date','sky-time','sky-minute'])el(id).disabled=locked;
    for(const b of dialog.querySelectorAll('[data-sky]'))b.disabled=locked;
    const changed=settings.daylight!==skyBefore.mode||settings.daylight==='custom'&&settings.daylightAt!==skyBefore.at;
    el('sky-restore').disabled=locked||!changed;
  }
  // 拖动滑块时每刻都走这里：只改内存并重绘，不写盘；松手（change）再保存并同步设置面板。
  function skySet(ms){
    if(skyLocked()||!Number.isFinite(ms))return;
    params.delete('light');settings.daylightAt=ms;settings.daylight='custom';
    skySync();redraw();
  }
  const skyCommit=()=>{saveSettings();syncSettings();skySync()};
  function open(){
    if(active||!nzDriveGarageAvailable()||driveGarage||game.replay.active||
      document.querySelector('dialog[open]'))return;
    closeFlyout();
    closeAssistMenu();
    closeTireMenu();
    closePanel();
    drive=false;startHeld=false;
    el('drive').setAttribute('aria-pressed','false');
    el('invert').setAttribute('aria-pressed',String(settings.photoInvert));
    active={resume:game.race.state!=='paused',focus:document.activeElement};
    skyBefore={mode:lightMode(),at:settings.daylightAt}; // "恢复"回到进入摄影前的时段
    try{
      if(active.resume)game.race.pause();
      lens=nzPhotoLens();
      el('hint').innerHTML=t(isTouch?'photo.touch':'photo.help');
      dialog.classList.remove('clean','expanded');
      setMenuCollapsed(false);
      el('expand').setAttribute('aria-expanded','false');
      document.body.classList.add('photographing');
      dialog.showModal();
      view.focus();
      reset();
      skySync();
      // The stream may finish preparing the last tiles after the pause.
      active.refresh=setTimeout(redraw,450);
    }catch(error){
      close();
      console.error(error);
      game.race.message(t('photo.failed'),2);
    }
  }
  function close(){
    if(!active)return;
    const {resume,focus,refresh}=active;
    active=null;
    drive=false; // 行驶中直接退出：比赛保持运行，交回主视角
    clearTimeout(refresh);
    cancelAnimationFrame(request);
    request=0;
    keys.clear();
    pointers.clear();
    dialog.close();
    document.body.classList.remove('photographing');
    lens?.dispose();
    lens=null;
    el('alert').textContent='';
    if(resume)game.race.resume();
    else{
      game.post.render();
      (focus?.isConnected&&focus!==document.body?focus:$('pause-resume').parentElement).focus({preventScroll:true});
    }
  }
  async function save(){
    if(!active||el('save').disabled)return;
    const session=active;
    el('save').disabled=true;
    try{
      const source=game.renderer.domElement;
      const {x,y,w,h}=nzPhotoCrop(source.width,source.height,read('ratio'));
      const copy=document.createElement('canvas');
      copy.width=w;copy.height=h;
      compose();
      copy.getContext('2d').drawImage(source,x,y,w,h,0,0,w,h);
      const blob=await new Promise(resolve=>copy.toBlob(resolve,'image/png'));
      if(!blob)throw Error('PNG');
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='NZ-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      if(session===active)status(t('photo.download',{size:w+'×'+h}));
    }catch(error){
      console.warn(error);
      if(session===active)status(t('photo.failure'));
    }finally{el('save').disabled=false}
  }
  function clean(){
    const hidden=dialog.classList.toggle('clean');
    view.focus();
    status(hidden?t('photo.reveal'):'');
  }
  function setMenuCollapsed(collapsed){
    dialog.classList.toggle('menu-collapsed',collapsed);
    const button=el('menu'),label=button.querySelector('span');
    const key=collapsed?'photo.menu.show':'photo.menu.hide';
    label.dataset.i18n=key;
    label.textContent=t(key);
    button.setAttribute('aria-expanded',String(!collapsed));
    if(collapsed&&el('dock').contains(document.activeElement))view.focus();
  }
  function toggleMenu(){
    if(dialog.classList.contains('clean'))clean();
    setMenuCollapsed(!dialog.classList.contains('menu-collapsed'));
  }
  function toggleGrid(){
    el('grid').setAttribute('aria-pressed',String(frame.classList.toggle('grid')));
  }
  // 双击滑块或名称回到默认值（焦距取机位切换时的 38mm，其余为 0）
  const defaults={focal:38,ev:0,roll:0,blur:0};
  for(const id of Object.keys(ranges)){
    el(id).oninput=()=>{set(id,read(id));redraw()};
    el(id).closest('label').ondblclick=()=>{set(id,defaults[id]);redraw()};
  }
  for(const button of buttons)button.onclick=()=>{if(button.dataset.shot!==mode)choose(button.dataset.shot)};
  el('grade').onchange=redraw;
  el('ratio').onchange=layout;
  el('exit').onclick=close;
  el('drive').onclick=()=>setDrive(!drive);
  // "反向拖动"只管鼠标/触屏的视角拖动，存进设置长期生效（摇杆不归它管）
  el('invert').onclick=()=>{
    settings.photoInvert=!settings.photoInvert;
    el('invert').setAttribute('aria-pressed',String(settings.photoInvert));
    saveSettings();
    status(t(settings.photoInvert?'photo.invert.on':'photo.invert.off'));
  };
  // 天空控件：滑块按当前日期的当地分钟数取时刻；日期框清空时沿用显示中的日期，不打断输入
  el('sky-minute').addEventListener('input',()=>{
    const date=el('sky-date').value||RallyRuntime.zonedParts(skyInstant(),skyZone()).date,zone=skyZone();
    skySet(RallyRuntime.zonedMs(date+'T00:00',zone)+ +el('sky-minute').value*60000);
  });
  for(const id of ['sky-date','sky-time'])el(id).addEventListener('input',()=>{
    const {value:date}=el('sky-date'),{value:time}=el('sky-time');
    if(date&&time)skySet(RallyRuntime.zonedMs(date+'T'+time,skyZone()));
  });
  for(const id of ['sky-date','sky-time','sky-minute'])el(id).addEventListener('change',skyCommit);
  for(const b of dialog.querySelectorAll('[data-sky]'))b.onclick=()=>{
    if(skyLocked())return;
    const ms=skyInstant(),zone=skyZone(),date=RallyRuntime.zonedParts(ms,zone).date;
    const day=RallyRuntime.solarDay(ms,weather?.lat??0,weather?.lon??0,zone),noon=RallyRuntime.zonedMs(date+'T12:00',zone);
    skySet({rise:day.riseMs,noon,set:day.setMs,midnight:RallyRuntime.zonedMs(date+'T00:00',zone)}[b.dataset.sky]);
    skyCommit();
  };
  el('sky-restore').onclick=()=>{
    if(skyLocked())return;
    params.delete('light');
    settings.daylight=skyBefore.mode;
    if(settings.daylight==='custom'&&Number.isFinite(skyBefore.at))settings.daylightAt=skyBefore.at;
    skyCommit();redraw();
  };
  el('save').onclick=save;
  el('grid').onclick=toggleGrid;
  el('reset').onclick=reset;
  el('hide').onclick=clean;
  el('menu').onclick=toggleMenu;
  el('open').onclick=open;
  el('expand').onclick=()=>el('expand').setAttribute('aria-expanded',String(dialog.classList.toggle('expanded')));
  dialog.oncancel=e=>{e.preventDefault();close()};
  // 与输入系统的 DRIVING_KEYS 保持一致：行驶中这些键穿透对话框、交给车辆。
  const drivingCodes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
    'Space','KeyQ','KeyE','ShiftLeft','ShiftRight','ControlLeft','ControlRight']);
  dialog.onkeydown=e=>{
    // 日期/时间框里的数字、方向键归输入框（数字键不能触发 1/2/3 切机位），Esc 照常退出
    if(e.target.matches('input[type=date],input[type=time]')){
      e.stopPropagation();
      if(e.code!=='Escape')return;
    }
    if(drive&&drivingCodes.has(e.code))return; // 行驶中：油刹方向手刹照常开车，摄影键位全部让位
    e.stopPropagation();
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const action={KeyF:close,Escape:close,KeyH:clean,KeyM:toggleMenu,KeyG:toggleGrid,KeyR:reset,Space:save,KeyP:()=>setDrive(!drive),
      Digit1:()=>choose('car'),Digit2:()=>choose('plane'),Digit3:()=>choose('free')}[e.code];
    if(action){
      if(e.code==='Space'&&e.target.closest('button,select')&&e.target.matches(':focus-visible'))return;
      e.preventDefault();
      if(!e.repeat)action();
    }else if(!drive&&['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){
      e.preventDefault();
      keys.add(e.code);
      redraw();
    }
  };
  dialog.onkeyup=e=>keys.delete(e.code);
  for(const b of dialog.querySelectorAll('[data-move]')){
    b.onpointerdown=e=>{
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      keys.add(b.dataset.move);
      redraw();
    };
    b.onlostpointercapture=()=>keys.delete(b.dataset.move);
  }
  function zoom(delta){
    set('focal',read('focal')*delta);
    redraw();
  }
  view.onwheel=e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-180,180)*.002))};
  view.onpointerdown=e=>{
    view.focus();
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:false});
    if(pointers.size>1)for(const p of pointers.values())p.moved=true;
  };
  view.onpointermove=e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.moved&&Math.hypot(dx,dy)<3)return;
    if(pointers.size===1){
      // 鼠标与触屏共用这套拖动，"反向拖动"开关只作用在这里；摇杆在 controller() 里有自己的固定方向。
      // 向下拖=镜头升高俯瞰，自由镜头与轨道机位同向（轨道机位曾被翻成拖下反而抬头）。
      const scale=(settings.photoInvert?-1:1)*2.4/innerHeight*(mode==='free'?28/read('focal'):1);
      yaw-=dx*scale;
      pitch=clamp(pitch+dy*scale,-1.5,1.5);
      redraw();
    }else{
      const q=[...pointers.values()].find(v=>v!==p);
      zoom(Math.hypot(e.clientX-q.x,e.clientY-q.y)/Math.max(1,Math.hypot(p.x-q.x,p.y-q.y)));
    }
    Object.assign(p,{x:e.clientX,y:e.clientY,moved:true});
  };
  view.onpointerup=e=>{
    const p=pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if(!p||p.moved)return;
    if(dialog.classList.contains('clean')){clean();return}
    const {x,y,w,h}=nzPhotoCrop(innerWidth,innerHeight,read('ratio'));
    if(p.x<x||p.y<y||p.x>x+w||p.y>y+h)return;
    focusAt(p);
  };
  function focusAt(p){
    point.set(p.x/innerWidth,1-p.y/innerHeight);
    const reticle=el('reticle');
    reticle.style.left=p.x+'px';reticle.style.top=p.y+'px';
    reticle.hidden=false;
    reticle.setAttribute('aria-label',t('photo.focus'));
    clearTimeout(focusTimer);
    focusTimer=setTimeout(()=>reticle.hidden=true,1000);
    redraw();
  };
  view.onlostpointercapture=e=>pointers.delete(e.pointerId);
  addEventListener('resize',layout);
  addEventListener('blur',()=>{keys.clear();pointers.clear()});
  function controller(){
    const input=game.input,pad=input.gamepad,dt=input.dt;
    const device=input.usingPad?pad.id:'keyboard';
    if(device!==captionDevice){
      const k=homeConfirmKeys();
      const names=input.usingPad?[padName(2),padName(3),k.confirm,k.back,padName(11),padName(8)]:keyboard;
      captions.forEach((key,i)=>key.textContent=names[i]);
      captionDevice=device;
    }
    const hint=drive?t('photo.driveHelp'):input.usingPad?padPhotoHint():t(isTouch?'photo.touch':'photo.help');
    if(el('hint').innerHTML!==hint)el('hint').innerHTML=hint;
    if(drive){ // 行驶中：手柄完全交给车辆，Start 键切回机位控制
      const start=pad.connected&&pad.buttons[9]>.5;
      if(start&&!startHeld)setDrive(false);
      startHeld=start;
      return;
    }
    startHeld=false;
    if(!pad.connected||!input.ready)return;
    if(input.consumeUI('back'))return close();
    if(input.consumeUI('confirm'))save();
    if(input.consumeUI('spec'))toggleGrid();
    if(input.consumeUI('customize'))clean();
    if(input.consumeUI('view'))toggleMenu();
    if(input.consumeUI('rs'))reset();
    if(input.consumeUI('ls'))focusAt({x:innerWidth/2,y:innerHeight/2});
    const step=+input.consumeUI('nextTab')-input.consumeUI('previousTab');
    if(step){
      const list=[...buttons].filter(b=>!b.hidden&&!b.disabled);
      list[(list.findIndex(b=>b.dataset.shot===mode)+step+list.length)%list.length]?.click();
    }
    const axis=i=>padAxis(pad,i);
    const x=axis(0),y=axis(1),rx=axis(2),ry=axis(3),lift=pad.buttons[7]-pad.buttons[6];
    if(pad.buttons[10]>.5){
      const crop=nzPhotoCrop(innerWidth,innerHeight,read('ratio'));
      focusAt({x:clamp(point.x*innerWidth+x*dt*600,crop.x,crop.x+crop.w),
        y:clamp((1-point.y)*innerHeight+y*dt*600,crop.y,crop.y+crop.h)});
      return;
    }
    if(x||y||rx||ry||lift){
      // 摇杆方向固定、不随"反向拖动"开关：右摇杆下压=镜头升高俯瞰（与自由镜头一致）。
      yaw-=rx*dt*1.8;pitch=clamp(pitch+ry*dt,-1.5,1.5);
      if(mode==='free'){
        const c=lens.camera;
        c.translateZ(y*dt*10);c.translateX(x*dt*10);c.position.y+=lift*dt*8;
        const anchor=flying?plane.position:game.car.position;
        offset.copy(c.position).sub(anchor).clampLength(0,340);c.position.copy(anchor).add(offset);
      }else{
        yaw+=x*dt;pitch=clamp(pitch+lift*dt,-1.5,1.5);
        distance=clamp(distance*Math.exp(y*dt),mode==='car'?2:3,mode==='car'?150:600);
      }
      redraw();
    }
    const options=['ratio','grade',...Object.keys(ranges)].map(el);
    const button=i=>pad.buttons[i]>.5;
    for(const [index,dir] of ['up','down','left','right'].entries()){
      if(!input.consumeUI(dir)||!button(12+index))continue;
      if(dialog.classList.contains('menu-collapsed'))continue;
      dialog.classList.add('expanded');el('expand').setAttribute('aria-expanded','true');
      const idx=Math.max(0,options.indexOf(document.activeElement));
      options[(idx+(index===0?-1:index===1?1:0)+options.length)%options.length].focus();
      if(index>=2)adjustOverlayControl(dir);
    }
  }
  return {open,controller,get active(){return !!active},get drive(){return drive}};
}
