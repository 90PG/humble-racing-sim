// The preview shares geometry and materials with the car but never borrows its transform.
const GARAGE_IMAGES={};
let garageRenderer,garageRelease,garageFrame,previewAxle=0;
// 实时预览状态（542 详情页顶部可拖转 canvas）：仅详情打开时存在，hideCarDetail/详情重建时释放。
// spinPitch 是相机仰角（轨道俯仰），不是车身倾角——车身永远水平。
let spinRenderer,spinCanvas,spinScene,spinCam,spinCenter,spinInner,spinType,spinRAF,spinYaw,spinPitch,spinDirty,spinIdleAt=0;
function previewRenderer(w,h){
  const ren=garageRenderer??=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  clearTimeout(garageRelease);
  garageRelease=setTimeout(()=>{
    ren.dispose();ren.forceContextLoss?.();garageRenderer=null;
  },8000);
  ren.setSize(w,h);
  return ren;
}
// 车库摄影棚灯组：离屏快照（garagePhoto）与实时预览共用同一套布光。
function studioLights(scene){
  scene.add(new T.HemisphereLight(0xe6f3ff,0xcac4b5,1.65));
  for(const [x,y,z,intensity] of [[5,7,3,2.4],[2,3,-5,1.6],[-3,3,2,1]]){
    const light=new T.DirectionalLight(0xfff6e7,intensity);
    light.position.set(x,y,z);
    scene.add(light);
  }
  return scene;
}
// 快照用静止车轮：复位滚动自转与后悬臂角度（行驶姿态不能带进车库）。
function staticWheel(w){
  const part=w.pivot.clone();
  part.position.set(0,0,0);
  part.rotation.set(0,0,0);
  for(const child of part.children)if(child.isGroup)child.rotation.set(0,0,0);
  return part;
}
function garagePhoto(type,view){
  const model=game.car.models[type],detail=view==='side',wheel=view==='wheel';
  const w=wheel?360:detail?864:264,h=wheel?360:detail?344:148;
  const ren=previewRenderer(w,h);
  const scene=studioLights(new T.Scene()),group=new T.Group();
  scene.add(group);
  if(wheel){
    group.add(staticWheel(model.wheels.find(w=>w.front===!previewAxle&&w.side===1)));
  }else{
    const shell=model.shell.clone();
    shell.visible=true;
    // 选车图保持升灯展示，不借用行驶中尚未走完的灯架姿态。
    if(model.shell.popups)for(const part of shell.children)if(part.userData.popup){
      part.position.set(0,0,0);
      part.quaternion.identity();
    }
    group.add(shell);
    if(model.trailer){
      const trailer=model.trailer.pivot.clone();
      trailer.rotation.set(0,0,0);
      group.add(trailer);
    }
    for(const w of model.wheels){
      const part=staticWheel(w);
      part.position.set(w.pivot.position.x,w.radius,w.z);
      group.add(part);
    }
  }
  // 克隆口径：非司机件一律显示；例外是条纹组——拉花关掉保持隐藏（引擎盖视角临时藏起的车顶条纹也不烘进画像）
  const stripesVisible=settings.appearance?.[type]?.stripes!==false;
  group.traverse(o=>{
    if(o.userData.stripe)o.visible=stripesVisible; // 拉花开关
    else if(!o.userData.busLiveryMark)o.visible=!o.userData.driver||settings.driverVisible[type]!==false; // 公交标识组保持已应用涂装的显隐
  });
  group.rotation.set(0,wheel?.15:detail?.36:model.trailer?.64:.93,0);
  group.rotateOnWorldAxis(new T.Vector3(0,0,1),wheel?0:-.16);
  const bounds=new T.Box3().setFromObject(group,true);
  const size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());
  const half=Math.max(size.z,size.y*w/h)*(wheel?.547:.552);
  const cam=new T.OrthographicCamera(-half,half,half*h/w,-half*h/w,.1,40);
  cam.position.set(c.x+(model.trailer?19:10),c.y,c.z);
  cam.lookAt(c);
  ren.render(scene,cam);
  return ren.domElement.toDataURL('image/png');
}
function garageSnapshots(){
  if(GARAGE_IMAGES.done||!game.car?.models||typeof T==='undefined')return;
  GARAGE_IMAGES.done=true;
  try{
    for(const type of CAR_ORDER){
      // makeCar can skip a failed assembly. Keep the following cars' portraits.
      if(!game.car.models[type])continue;
      game.car.setColor(type);
      GARAGE_IMAGES[type]=garagePhoto(type,'card');
    }
  }catch(e){console.warn('Garage portraits',e)}
}
function refreshGaragePortraits(type){
  if(!GARAGE_IMAGES.done||!game.car?.models[type])return;
  try{
    const photo=GARAGE_IMAGES[type]=garagePhoto(type,'card');
    for(const img of document.querySelectorAll('[data-car-img="'+type+'"],[data-home-car="'+type+'"] img'))img.src=photo;
    if(type===settings.car&&$('home-start-car'))$('home-start-car').src=photo;
  }catch(e){console.warn('Garage portrait',e)}
}
// ===== 详情页实时预览（#car-spin）：克隆壳体+静止轮组，材质与原模型共享 →
// 改色/换涂装/换轮毂色零成本同步（carColorChanged 直涂共享材质即所见）。结构变化
// （尾翼、轮圈样式/尺寸重建轮组几何）由 spinDirty 标记，updateWheelPreview 里重建克隆。
function buildSpinScene(type){
  const model=game.car.models[type],group=new T.Group();
  const shell=model.shell.clone();
  shell.visible=true;
  // 选车图保持升灯展示，不借用行驶中尚未走完的灯架姿态（与 garagePhoto 同口径）。
  if(model.shell.popups)for(const part of shell.children)if(part.userData.popup){
    part.position.set(0,0,0);
    part.quaternion.identity();
  }
  group.add(shell);
  if(model.trailer){
    const trailer=model.trailer.pivot.clone();
    trailer.rotation.set(0,0,0);
    group.add(trailer);
  }
  for(const w of model.wheels){
    const part=staticWheel(w);
    part.position.set(w.pivot.position.x,w.radius,w.z);
    group.add(part);
  }
  // 克隆口径：非司机件一律显示；例外是条纹组——拉花关掉保持隐藏（引擎盖视角临时藏起的车顶条纹也不烘进画像）
  const stripesVisible=settings.appearance?.[type]?.stripes!==false;
  group.traverse(o=>{
    if(o.userData.stripe)o.visible=stripesVisible; // 拉花开关
    else if(!o.userData.busLiveryMark)o.visible=!o.userData.driver||settings.driverVisible[type]!==false; // 公交标识组保持已应用涂装的显隐
  });
  const inner=new T.Group();
  inner.add(group);
  const scene=studioLights(new T.Scene());
  scene.add(inner);
  return {scene,inner,group};
}
function spinFrame(now){
  const canvas=spinRenderer?.domElement;
  if(!spinRenderer||!canvas||!canvas.isConnected)return stopCarSpin(); // 详情已关闭/重建：自清
  if(now-spinIdleAt>4000)spinYaw+=.0032; // 闲置 ~4s 起慢速自转（≈0.2 rad/s）
  spinInner.rotation.y=spinYaw;
  // 俯仰 = 相机绕车心的仰角轨道（地平线始终水平，车身永不滚转/倾斜）
  spinCam.position.set(spinCenter.x,spinCenter.y+10*Math.sin(spinPitch),spinCenter.z+10*Math.cos(spinPitch));
  spinCam.lookAt(spinCenter);
  spinRenderer.render(spinScene,spinCam);
  spinRAF=requestAnimationFrame(spinFrame);
}
function startCarSpin(type){
  const canvas=$('car-spin');
  if(!canvas||!game.car?.models[type]||typeof T==='undefined')return;
  if(spinRAF){cancelAnimationFrame(spinRAF);spinRAF=null}
  // 同一 canvas 重建克隆（尾翼/轮组等结构变化）时必须复用渲染器：canvas 一旦
  // forceContextLoss，再 getContext 只会拿回已丢失的上下文，新建 renderer 画不出任何东西
  if(!spinRenderer||spinRenderer.domElement!==canvas){
    stopCarSpin();
    try{spinRenderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}
    catch(e){canvas.hidden=true;return} // WebGL 不可用：露出静态侧视图回退（updateWheelPreview 补图）
  }
  const ren=spinRenderer;
  const {scene,inner}=buildSpinScene(type);
  // 取景包住整个回转圈（对角线），任意转角都不裁车身；水平正机位起步，垂直拖拽只改仰角。
  spinPitch=.12;
  inner.rotation.y=0;
  const bounds=new T.Box3().setFromObject(inner,true);
  const size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());
  inner.rotation.y=spinYaw=.55;
  const w=canvas.clientWidth||640,h=Math.max(140,Math.round(w*344/864));
  ren.setPixelRatio(Math.min(devicePixelRatio||1,2));
  ren.setSize(w,h,false);
  const half=Math.max(Math.hypot(size.x,size.z)*.53,size.y*(w/h)*.62);
  const cam=new T.OrthographicCamera(-half,half,half*h/w,-half*h/w,.1,40);
  cam.position.set(c.x,c.y,c.z+10);
  cam.lookAt(c);
  spinRenderer=ren;spinCanvas=canvas;spinScene=scene;spinCam=cam;spinCenter=c;spinInner=inner;spinType=type;spinDirty=false;
  canvas.hidden=false;
  canvas.style.touchAction='none';
  const img=canvas.parentElement?.querySelector('img[data-view="side"]');
  if(img)img.hidden=true;
  let drag=null;
  canvas.onpointerdown=e=>{
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
    spinIdleAt=performance.now();
  };
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    spinYaw+=(e.clientX-drag.x)*.011;
    spinPitch=Math.max(-.03,Math.min(.62,spinPitch-(e.clientY-drag.y)*.005));
    drag={id:drag.id,x:e.clientX,y:e.clientY};
    spinIdleAt=performance.now();
  };
  canvas.onpointerup=canvas.onpointercancel=e=>{if(drag&&e.pointerId===drag.id)drag=null};
  spinIdleAt=performance.now();
  spinRAF=requestAnimationFrame(spinFrame);
}
function stopCarSpin(){
  if(spinRAF)cancelAnimationFrame(spinRAF);
  spinRAF=null;
  if(spinRenderer){
    spinRenderer.dispose();
    spinRenderer.forceContextLoss?.();
    spinRenderer=null;
  }
  spinScene=spinCam=spinCenter=spinInner=spinCanvas=null;spinType=null;
}
function updateWheelPreview(type){
  cancelAnimationFrame(garageFrame);
  // 实时预览：换车、canvas 被详情重建替换或结构变化（尾翼/轮组几何）才重建克隆；纯改色靠共享材质自然同步。
  if(spinType!==type||spinDirty||spinRenderer?.domElement!==$('car-spin'))startCarSpin(type);
  garageFrame=requestAnimationFrame(()=>{
    const strip=$('wheel-preview');
    if(carDetailType!==type||!strip||!game.car?.models[type])return;
    try{
      const spin=$('car-spin');
      if(!spin||spin.hidden)strip.querySelector('img[data-view="side"]').src=garagePhoto(type,'side');
      const detail=strip.querySelector('[data-view="wheel"]');
      detail.src=garagePhoto(type,'wheel');
      detail.alt=[t(previewAxle?'wheel.viewRear':'wheel.viewFront'),CAR_SPECS[type].wheelFit.axles[previewAxle].size,
        $('wheel-style').selectedOptions[0].textContent].join(' · ');
      strip.classList.remove('hidden');
    }catch(e){strip.classList.add('hidden');console.warn('Wheel preview',e)}
  });
}

// 外观改装块（以后新增改装类目沿用同一结构）：.wing-editor 块头（类目名+拆除/还原），
// 选项铺成 .seg 碎片组（aria-pressed + .on，与车漆页签/车手显示同款交互）
function wingControls(type){
  const fit=CAR_SHAPES[type].wingFit;
  if(!fit)return '';
  const style=settings.appearance[type]?.wing??'factory';
  const chips=fit.styles.map(id=>{
    const key=id==='factory'?(fit.factoryLabel??(fit.styles.includes('none')?'factory':'bare')):id;
    return `<button type="button" data-wing-style="${id}" aria-pressed="${style===id}" class="${style===id?'on':''}">${t('wing.'+key)}</button>`;
  }).join('');
  return `<div class="wing-editor">
    <div class="wing-controls">
      <div class="wheel-title"><label>${t('wing.title')}</label>
        <button type="button" data-wing-remove>${t('wing.remove')}</button>
        <button type="button" data-wing-reset title="${t('wing.reset')}" aria-label="${t('wing.reset')}"></button>
      </div>
      <div class="seg wing-styles" id="wing-styles">${chips}</div>
    </div>
  </div>`;
}
function syncWingPanel(type){
  const group=$('wing-styles');
  if(!group)return;
  const style=settings.appearance[type]?.wing??'factory';
  for(const b of group.querySelectorAll('[data-wing-style]')){
    const on=b.dataset.wingStyle===style;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',on);
  }
  const panel=group.closest('.wing-controls');
  panel.querySelector('[data-wing-reset]').disabled=style==='factory';
  panel.querySelector('[data-wing-remove]').disabled=style==='none'||
    (style==='factory'&&!CAR_SHAPES[type].wingFit.styles.includes('none'));
}
function changeWing(type,style){
  if(!CAR_SHAPES[type].wingFit?.styles.includes(style))return;
  const parts=settings.appearance[type]??={};
  if(style==='factory'){
    delete parts.wing;
    if(!Object.keys(parts).length)delete settings.appearance[type];
  }else parts.wing=style;
  for(const car of [game.car,game.ghost])car?.syncWing(type);
  spinDirty=true; // 尾翼几何变化：实时预览的克隆需重建（材质共享只覆盖改色）
  saveSettings();
  syncWingPanel(type);
  updateWheelPreview(type);
  refreshGaragePortraits(type);
}

// —— 车身拉花开关（458 Speciale 蓝白条纹 / Viper 双白条纹）：外观改装块同款碎片组。
// 存档只记"关闭"态（settings.appearance[type].stripes=false），开回原厂拉花即删键 ——
function hasStripes(type){return !!(CAR_SHAPES[type].mesh?.white||CAR_SHAPES[type].mesh?.blue)}
function stripesControls(type){
  if(!hasStripes(type))return '';
  const off=settings.appearance[type]?.stripes===false;
  const chip=(v,key)=>`<button type="button" data-stripes="${v}" aria-pressed="${(v==='0')===off}" class="${(v==='0')===off?'on':''}">${t(key)}</button>`;
  return `<div class="wing-editor">
    <div class="wing-controls">
      <div class="wheel-title"><label>${t('stripes.title')}</label></div>
      <div class="seg wing-styles" id="car-stripes">${chip('1','stripes.factory')}${chip('0','stripes.plain')}</div>
    </div>
  </div>`;
}
function syncStripesPanel(type){
  const group=$('car-stripes');
  if(!group)return;
  const off=settings.appearance[type]?.stripes===false;
  for(const b of group.querySelectorAll('[data-stripes]')){
    const on=(b.dataset.stripes==='0')===off;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',on);
  }
}
function changeStripes(type,on){
  if(!hasStripes(type))return;
  const a=settings.appearance[type]??={};
  if(on)delete a.stripes;
  else a.stripes=false;
  if(!Object.keys(a).length)delete settings.appearance[type];
  for(const car of [game.car,game.ghost])car?.syncStripes?.(type);
  spinDirty=true; // 条纹组可见性属于克隆对象状态：实时预览克隆需重建
  saveSettings();
  syncStripesPanel(type);
  updateWheelPreview(type);
  refreshGaragePortraits(type);
}

function wheelZoom(zoomed){
  const strip=$('wheel-preview'),button=strip.querySelector('[data-wheel-zoom]');
  strip.classList.toggle('zoomed',zoomed);
  // 轮毂特写平时不占位（车为主），点放大按钮才替换整车预览
  const wheel=strip.querySelector('img[data-view="wheel"]');
  if(wheel)wheel.hidden=!zoomed;
  const action=zoomed?'zoomOut':'zoomIn';
  button.setAttribute('aria-label',button.title=t('wheel.'+action));
  button.querySelector('span').replaceChildren(RallyRuntime.wheelIcon(action));
}

function wheelStylePicker(sp,selected){
  const {rimStyles,rimDesigns,wheelFace}=game.simulation;
  const option=(i,label)=>'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+label+'</option>';
  const stock=[],classic=[],groups=new Map([[t('wheel.factory'),stock]]);
  for(let i=0;i<rimStyles.length;i++){
    const id=wheelFace(sp,i),{brand,letter,oemName}=rimDesigns[id];
    if(letter){stock.push(option(i,t('wheel.factory')+' '+letter+(oemName?' · '+oemName:'')));continue}
    if(!brand){classic.push(option(i,t('wheel.'+id)));continue}
    const label=t('wheel.brand.'+brand);
    if(!groups.has(label))groups.set(label,[]);
    groups.get(label).push(option(i,label+' · '+t('wheel.'+id)));
  }
  groups.set(t('wheel.classic'),classic);
  const choices=[...groups].map(([label,items])=>'<optgroup label="'+label+'">'+items.join('')+'</optgroup>').join('');
  const arrow=name=>'<button type="button" data-wheel-cycle="'+name+'" aria-label="'+t('wheel.'+name)+'" title="'+t('wheel.'+name)+'"></button>';
  return '<div class="wheel-style-picker">'+arrow('previous')+
    '<select id="wheel-style" data-wheel="rimStyle" aria-label="'+t('wheel.face')+'">'+choices+'</select>'+
    arrow('next')+'</div>';
}

function wheelControls(type){
  const sim=game.simulation,sp=CAR_SPECS[type],setup=setupOf(type);
  const {axles,stock}=sp.wheelFit,sets=sim.wheelSets(sp);
  const options=(items,selected)=>items.map(([key,label])=>
    '<option value="'+key+'"'+(key===selected?' selected':'')+'>'+label+'</option>').join('');
  const select=(field,label,items,selected)=>
    '<label><span>'+t(label)+'</span><select data-wheel="'+field+'"'+(items.length<2?' disabled':'')+'>'+options(items,selected)+'</select></label>';
  const pair=values=>values[0]===values[1]?values[0]:values.join(' · ');
  const steps=[...new Set(sets.map(s=>s.rimStep))].sort((a,b)=>a-b);
  const diameters=steps.map(step=>[step,pair(sets[0].axles.map(a=>(a.inches+step)+'″'))]);
  const tyres=sets.flatMap((set,i)=>set.rimStep===setup.rimStep?[[i,pair(set.axles.map(a=>a.size))]]:[]);
  // setIdx is in the unfiltered catalogue. Free width adjustments do not select a tyre package.
  const current=sets.indexOf(sim.wheelSets(sp,false)[setup.setIdx]);
  const rim=(a,i)=>select(i?'rimR':'rimF',i?'wheel.rearRim':'wheel.frontRim',a.choices.map(j=>[j,j+'J']),a.j);
  const stats=axles.map((a,i)=>{
    const delta=100*(a.ratio-1);
    return '<span>'+t(i?'wheel.rear':'wheel.front')+' <b>'+(a.radius*2000).toFixed(1)+' mm</b> '+(delta>0?'+':'')+delta.toFixed(2)+'%</span>';
  }).join('');
  const reset=stock&&!setup.rimStyle&&!settings.carColor[type]?.rim;
  return `<div class="wheel-title"><h3>${t('wheel.title')}</h3>
    ${!driveGarage&&CAR_SHAPES[type].wingFit?`<button type="button" data-jump-wing>${t('wing.title')} ↓</button>`:''}
    <div>${[0,1].map(i=>`<button type="button" data-view-axle="${i}" aria-pressed="${i===previewAxle}">${t(i?'wheel.viewRear':'wheel.viewFront')}</button>`).join('')}</div>
    <button type="button" data-wheel-reset aria-label="${t('wheel.reset')}" title="${t('wheel.reset')}" ${reset?'disabled':''}></button></div>
    ${wheelStylePicker(sp,setup.rimStyle)}
    <div class="wheel-grid">
      ${select('rimStep','wheel.diameter',diameters,setup.rimStep)}
      ${select('tyres','wheel.tyres',tyres,current)}
      ${axles.map(rim).join('')}
    </div>
    <div class="wheel-deltas" aria-live="polite">${stats}</div>
    <p class="wheel-warning" role="status" hidden></p>
    <div class="wheel-look"><span>${t('wheel.colour')}</span><div class="paint-swatches wheel-paint" data-dpart="rim"></div></div>`;
}
function syncBrakeCompatibility(type){
  const sim=game.simulation,sp=CAR_SPECS[type];
  const large=sim.wheelSets(sp,true),standard=sim.wheelSets(sp,false);
  const blocked=!canFitLargeBrakes(type);
  const active=sp.wheelFit.bigBrakes&&large.length!==standard.length;
  const box=$('car-detail'),label=t('wheel.brakeBlocked');
  for(const node of box.querySelectorAll('.wheel-warning')){
    node.hidden=!blocked&&!active;
    node.textContent=blocked?label:active?t('wheel.brakeActive'):'';
  }
  for(const pack of UPGRADE_PACKS){
    if(pack.u.b<2)continue;
    const btn=box.querySelector('[data-dpack="'+pack.id+'"]');
    btn.disabled=blocked;
    btn.title=blocked?label:tOr('upgrade.pack.'+pack.id+'.desc',pack.desc);
  }
  const plus=box.querySelector('[data-dupg="b"] [data-ddir="1"]');
  plus.disabled=blocked&&upgradeOf(type).b>=1;
  plus.title=plus.disabled?label:t('garage.inc');
}
function syncWheelPanel(type,focus){
  if(carDetailType!==type)return;
  const box=$('wheel-controls');
  if(focus==='rimF'||focus==='rimR')previewAxle=Number(focus==='rimR');
  box.innerHTML=wheelControls(type);
  box.querySelector('[data-wheel-reset]').append(RallyRuntime.wheelIcon('reset'));
  for(const b of box.querySelectorAll('[data-wheel-cycle]'))b.append(RallyRuntime.wheelIcon(b.dataset.wheelCycle));
  syncBrakeCompatibility(type);
  paintSwatches(type,box.querySelector('.wheel-paint'),'rim');
  syncPaintSwatches(type);
  if(focus)box.querySelector('[data-wheel="'+focus+'"],[data-wheel-cycle="'+focus+'"]')?.focus({preventScroll:true});
  updateWheelPreview(type);
}
function changeWheelControl(type,field,value,focus=field){
  const sim=game.simulation,sp=CAR_SPECS[type],setup=setupOf(type);
  if(field==='rimStyle'){
    if(!sim.rimStyles[value])return;
    setup.rimStyle=value;
    saveSettings();
  }else if(field==='rimF'||field==='rimR'){
    if(!sp.wheelFit.axles[field==='rimF'?0:1].choices.includes(value))return;
    setup[field]=value;
    setupChanged(type);
  }else if(field==='reset'){
    setup.rimStyle=0;
    clearCarColor(type,'rim');
    if(!sp.wheelFit.stock)selectWheelSet(type,sim.wheelSets(sp)[0]);
    else saveSettings();
  }else{
    const set=field==='rimStep'?sim.wheelChange(sp,setup,'rimStep',value):sim.wheelSets(sp)[value];
    if(!set)return;
    selectWheelSet(type,set);
  }
  if(field==='rimStyle'||field==='reset'){
    spinDirty=true; // 轮圈样式几何变化：实时预览克隆需重建
    for(const car of [game.car,game.ghost])car?.syncWheels?.(type);
    if(carPaintPart==='rim')renderPaintPalette(type);
  }
  syncWheelPanel(type,focus);
  if(field==='rimStyle'){
    refreshGaragePortraits(type);
    return;
  }
  $('car-detail').querySelector('dl').innerHTML=carDetailParamsHTML(type);
  refreshGaragePortraits(type);
}
