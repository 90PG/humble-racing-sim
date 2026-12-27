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
    if(mode!=='free'){
      c.position.copy(pivot).add(offset);
      if(mode==='car')clampCameraToBore(c.position,pivot,.2);
    }
    cameraGround(c.position,pivot,.24);
    c.up.set(0,1,0);
    if(mode==='free')c.lookAt(offset.negate().add(c.position));
    else c.lookAt(pivot);
    c.rotateZ(read('roll')*rad);
    lens.draw({point,grade:read('grade'),ev:read('ev'),blur:read('blur')});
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
      if(keys.size){
        move(clamp((now-last)*.001,.001,.06));
        redraw();
      }
      last=now;
      compose();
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
    redraw();
  }
  function reset(){
    for(const id of ['ev','blur','roll'])set(id,0);
    el('grade').value=el('ratio').value='0';
    choose(flying?'plane':'car');
    layout();
  }
  function open(){
    if(active||!nzDriveGarageAvailable()||driveGarage||game.replay.active||
      document.querySelector('dialog[open]'))return;
    closeFlyout();
    closeAssistMenu();
    closeTireMenu();
    closePanel();
    active={resume:game.race.state!=='paused',focus:document.activeElement};
    try{
      if(active.resume)game.race.pause();
      lens=nzPhotoLens();
      el('hint').textContent=t(isTouch?'photo.touch':'photo.help');
      dialog.classList.remove('clean','expanded');
      setMenuCollapsed(false);
      el('expand').setAttribute('aria-expanded','false');
      document.body.classList.add('photographing');
      dialog.showModal();
      view.focus();
      reset();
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
  for(const id of Object.keys(ranges)){
    el(id).oninput=()=>{set(id,read(id));redraw()};
  }
  for(const button of buttons)button.onclick=()=>{if(button.dataset.shot!==mode)choose(button.dataset.shot)};
  el('grade').onchange=redraw;
  el('ratio').onchange=layout;
  el('exit').onclick=close;
  el('save').onclick=save;
  el('grid').onclick=toggleGrid;
  el('reset').onclick=reset;
  el('hide').onclick=clean;
  el('menu').onclick=toggleMenu;
  el('open').onclick=open;
  el('expand').onclick=()=>el('expand').setAttribute('aria-expanded',String(dialog.classList.toggle('expanded')));
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const action={KeyF:close,Escape:close,KeyH:clean,KeyM:toggleMenu,KeyG:toggleGrid,KeyR:reset,Space:save}[e.code];
    if(action){
      if(e.code==='Space'&&e.target.closest('button,select')&&e.target.matches(':focus-visible'))return;
      e.preventDefault();
      if(!e.repeat)action();
    }else if(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight'].includes(e.code)){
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
      const scale=2.4/innerHeight*(mode==='free'?28/read('focal'):1);
      yaw-=dx*scale;
      pitch=clamp(pitch+(mode==='free'?dy:-dy)*scale,-1.5,1.5);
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
    const hint=input.usingPad?padPhotoHint():t(isTouch?'photo.touch':'photo.help');
    if(el('hint').textContent!==hint)el('hint').textContent=hint;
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
      yaw-=rx*dt*1.8;pitch=clamp(pitch+ry*dt*(mode==='free'?1:-1),-1.5,1.5);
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
  return {open,controller,get active(){return !!active}};
}
