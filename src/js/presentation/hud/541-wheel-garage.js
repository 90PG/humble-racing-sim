// The preview shares geometry and materials with the car but never borrows its transform.
const GARAGE_IMAGES={};
let garageRenderer,garageRelease,garageFrame,previewAxle=0;
function previewRenderer(w,h){
  const ren=garageRenderer??=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  clearTimeout(garageRelease);
  garageRelease=setTimeout(()=>{
    ren.dispose();ren.forceContextLoss?.();garageRenderer=null;
  },8000);
  ren.setSize(w,h);
  return ren;
}
function garagePhoto(type,view){
  const model=game.car.models[type],detail=view==='side',wheel=view==='wheel',rear=view==='rear';
  const w=wheel?360:rear?900:detail?864:264,h=wheel?360:rear?410:detail?344:148;
  const ren=previewRenderer(w,h);
  const scene=new T.Scene(),group=new T.Group();
  scene.add(group,new T.HemisphereLight(0xe6f3ff,0xcac4b5,1.65));
  for(const [x,y,z,intensity] of [[5,7,3,2.4],[2,3,-5,1.6],[-3,3,2,1]]){
    const light=new T.DirectionalLight(0xfff6e7,intensity);
    light.position.set(x,y,z);
    scene.add(light);
  }
  function staticWheel(w){
    const part=w.pivot.clone();
    part.position.set(0,0,0);
    part.rotation.set(0,0,0);
    // Reset both wheel spin and the rear arm's suspension angle.
    for(const child of part.children)if(child.isGroup)child.rotation.set(0,0,0);
    return part;
  }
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
  group.traverse(o=>{o.visible=!o.userData.driver||settings.driverVisible[type]!==false});
  group.rotation.set(0,wheel?.15:rear?-.85:detail?.36:model.trailer?.64:.93,0);
  group.rotateOnWorldAxis(new T.Vector3(0,0,1),wheel?0:rear?-.22:-.16);
  const bounds=new T.Box3().setFromObject(group,true);
  if(rear){
    // Keep the same framing across all wing options. Include the original
    // shell and reserve the tallest wing's span even when the lid is bare.
    const shell=group.children[0],shape=CAR_SHAPES[type],fit=shape.wingFit;
    const include=part=>{
      part.applyMatrix4(shell.matrixWorld);
      bounds.expandByObject(part,true);
    };
    if(model.factorySkin)include(new T.Mesh(model.factorySkin,model.paint));
    if(model.factoryWing&&model.wing!==model.factoryWing)include(model.factoryWing.clone());
    if(fit?.span){
      const z=shape.body[0][0]+.264;
      const volume=new T.Box3(new T.Vector3(-fit.span-.01,fit.seat,z-.21),
        new T.Vector3(fit.span+.01,fit.seat+.32,z+.06));
      bounds.union(volume.applyMatrix4(shell.matrixWorld));
    }
  }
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
function updateWheelPreview(type){
  cancelAnimationFrame(garageFrame);
  garageFrame=requestAnimationFrame(()=>{
    const strip=$('wheel-preview');
    if(carDetailType!==type||!strip||!game.car?.models[type])return;
    const rear=$('wing-preview');
    if(rear)try{
      rear.src=garagePhoto(type,'rear');
      rear.alt=t('wing.view')+' · '+$('wing-style').selectedOptions[0].textContent;
      rear.hidden=false;
    }catch(e){rear.hidden=true;console.warn('Rear wing preview',e)}
    try{
      strip.querySelector('[data-view="side"]').src=garagePhoto(type,'side');
      const detail=strip.querySelector('[data-view="wheel"]');
      detail.src=garagePhoto(type,'wheel');
      detail.alt=[t(previewAxle?'wheel.viewRear':'wheel.viewFront'),CAR_SPECS[type].wheelFit.axles[previewAxle].size,
        $('wheel-style').selectedOptions[0].textContent].join(' · ');
      strip.classList.remove('hidden');
    }catch(e){strip.classList.add('hidden');console.warn('Wheel preview',e)}
  });
}

function wingControls(type){
  const fit=CAR_SHAPES[type].wingFit;
  if(!fit)return '';
  const style=settings.appearance[type]?.wing??'factory';
  const options=fit.styles.map(id=>{
    const key=id==='factory'?(fit.factoryLabel??(fit.styles.includes('none')?'factory':'bare')):id;
    return '<option value="'+id+'"'+(style===id?' selected':'')+'>'+t('wing.'+key)+'</option>';
  }).join('');
  const arrow=dir=>'<button type="button" data-wing-cycle="'+dir+'" aria-label="'+t('wing.'+dir)+'" title="'+t('wing.'+dir)+'"></button>';
  return `<div class="wing-editor">
    <img id="wing-preview" data-view="rear" alt="${t('wing.view')}">
    <div class="wing-controls">
      <div class="wheel-title"><label for="wing-style">${t('wing.title')}</label>
        <button type="button" data-wing-remove>${t('wing.remove')}</button>
        <button type="button" data-wing-reset title="${t('wing.reset')}" aria-label="${t('wing.reset')}"></button>
      </div>
      <div class="wheel-style-picker">${arrow('previous')}<select id="wing-style">${options}</select>${arrow('next')}</div>
    </div>
  </div>`;
}
function syncWingPanel(type){
  const select=$('wing-style');
  if(!select)return;
  const style=select.value=settings.appearance[type]?.wing??'factory';
  const panel=select.closest('.wing-controls');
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
  saveSettings();
  syncWingPanel(type);
  updateWheelPreview(type);
  refreshGaragePortraits(type);
}

function wheelZoom(zoomed){
  const strip=$('wheel-preview'),button=strip.querySelector('[data-wheel-zoom]');
  strip.classList.toggle('zoomed',zoomed);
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
