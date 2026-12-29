// The preview shares geometry and materials with the car but never borrows its transform.
const GARAGE_IMAGES={};
let garageRenderer,garageRelease,garageFrame;
// 实时预览状态（542 详情页顶部可拖转 canvas）：仅详情打开时存在，hideCarDetail/详情重建时释放。
// spinPitch 是相机仰角（轨道俯仰），不是车身倾角——车身永远水平。spinZoom/pan 支持
// 滚轮/触控板捏合/双指捏合放大整车探索细节（无单独"轮毂特写"静态图）。
let spinRenderer,spinCanvas,spinScene,spinCam,spinCenter,spinInner,spinType,spinRAF,spinYaw,spinPitch,spinDirty,spinIdleAt=0,
  spinZoom=1,spinPanX=0,spinPanY=0,spinHalf=1;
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
function garageModelGroup(type){
  const model=game.car.models[type],group=new T.Group();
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
  const stripesVisible=settings.appearance?.[type]?.stripes!==false;
  RallyRuntime.syncPortraitVisibility(group,stripesVisible,settings.driverVisible[type]!==false);
  return group;
}
// Compare variants in a single projection. A wider mirror or longer apron
// must not change the scale or centre of the shared cabin between selections.
function garageFramingBounds(type,object){
  const bounds=new T.Box3().setFromObject(object,true);
  for(const other of CAR_SHAPES[type]?.portraitGroup??[]){
    if(other===type||!game.car.models[other])continue;
    const peer=garageModelGroup(other);
    peer.quaternion.copy(object.quaternion);
    bounds.expandByObject(peer,true);
  }
  return bounds;
}
function garagePhoto(type,view){
  const model=game.car.models[type],detail=view==='side';
  const w=detail?864:264,h=detail?344:148;
  const ren=previewRenderer(w,h);
  const scene=studioLights(new T.Scene()),group=garageModelGroup(type);
  scene.add(group);
  group.rotation.set(0,detail?.36:model.trailer?.64:.93,0);
  group.rotateOnWorldAxis(new T.Vector3(0,0,1),-.16);
  const bounds=garageFramingBounds(type,group);
  const size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());
  const half=Math.max(size.z,size.y*w/h)*.552;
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
  if(typeof homePreviewDirty!=='undefined')homePreviewDirty=true;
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
  const group=garageModelGroup(type);
  const inner=new T.Group();
  inner.add(group);
  const scene=studioLights(new T.Scene());
  scene.add(inner);
  return {scene,inner,group};
}
// The main-menu preview owns its own canvas: opening the tuning dialog never
// steals the dialog's renderer or its orbit state.
let homePreviewRenderer=null,homePreviewCanvas=null,homePreviewScene=null,homePreviewInner=null,
  homePreviewCamera=null,homePreviewCenter=null,homePreviewSize=null,homePreviewType=null,homePreviewRAF=0,
  homePreviewYaw=.55,homePreviewPitch=.12,homePreviewRadius=10,homePreviewHalf=1,
  homePreviewWidth=0,homePreviewHeight=0,homePreviewLast=0,homePreviewDirty=false;
function pauseHomeCarPreview(){
  if(homePreviewRAF)cancelAnimationFrame(homePreviewRAF);
  homePreviewRAF=0;homePreviewLast=0;
}
function homePreviewFrame(now){
  homePreviewRAF=0;
  if(!homePreviewRenderer||!homePreviewCanvas?.isConnected||homeMode!=='garage'||homeBrowsing||
     homeGarageOpen()||$('home-screen').classList.contains('hidden')||$('home-view-main').classList.contains('hidden')){
    homePreviewLast=0;return;
  }
  const canvas=homePreviewCanvas,w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h){homePreviewLast=0;return}
  const dt=homePreviewLast?Math.min((now-homePreviewLast)/1000,.05):0;homePreviewLast=now;
  if(!game.input?.capturing){
    const pad=game.input?.gamepad,axes=pad?.connected?pad.axes:[];
    const dead=value=>Math.abs(value||0)>.18?value:0;
    homePreviewYaw+=dead(axes[2])*1.8*dt;
    homePreviewPitch=Math.max(-.03,Math.min(.62,homePreviewPitch-dead(axes[3])*1.1*dt));
  }
  if(w!==homePreviewWidth||h!==homePreviewHeight){
    homePreviewWidth=w;homePreviewHeight=h;
    homePreviewRenderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
    homePreviewRenderer.setSize(w,h,false);
    homePreviewHalf=Math.max(Math.hypot(homePreviewSize.x,homePreviewSize.z)*.58,homePreviewSize.y*(w/h)*.75,1);
    homePreviewCamera.left=-homePreviewHalf;homePreviewCamera.right=homePreviewHalf;
    homePreviewCamera.top=homePreviewHalf*h/w;homePreviewCamera.bottom=-homePreviewHalf*h/w;
    homePreviewCamera.updateProjectionMatrix();
  }
  homePreviewInner.rotation.y=homePreviewYaw;
  const c=homePreviewCenter,d=homePreviewRadius;
  homePreviewCamera.position.set(c.x,c.y+d*Math.sin(homePreviewPitch),c.z+d*Math.cos(homePreviewPitch));
  homePreviewCamera.lookAt(c);homePreviewRenderer.render(homePreviewScene,homePreviewCamera);
  homePreviewRAF=requestAnimationFrame(homePreviewFrame);
}
function startHomeCarPreview(type,canvas){
  if(!canvas||!game.car?.models[type]||typeof T==='undefined')return false;
  if(!homePreviewRenderer){
    try{homePreviewRenderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}
    catch(e){console.warn('Home car preview unavailable',e);return false}
    homePreviewCanvas=canvas;canvas.style.touchAction='none';
    let pointer=null;
    canvas.onpointerdown=e=>{
      if(pointer!==null)return;pointer=e.pointerId;
      try{canvas.setPointerCapture(pointer)}catch{}
      canvas._orbitLast={x:e.clientX,y:e.clientY};e.preventDefault();
    };
    canvas.onpointermove=e=>{
      if(e.pointerId!==pointer||!canvas._orbitLast)return;
      homePreviewYaw+=(e.clientX-canvas._orbitLast.x)*.011;
      homePreviewPitch=Math.max(-.03,Math.min(.62,homePreviewPitch+(e.clientY-canvas._orbitLast.y)*.005));
      canvas._orbitLast={x:e.clientX,y:e.clientY};e.preventDefault();
    };
    canvas.onpointerup=canvas.onpointercancel=e=>{if(e.pointerId===pointer){pointer=null;canvas._orbitLast=null}};
  }
  if(homePreviewType!==type||homePreviewDirty){
    const {scene,inner}=buildSpinScene(type),bounds=garageFramingBounds(type,inner);
    const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    const radius=Math.max(10,Math.hypot(size.x,size.z)*1.5,size.y*2);
    homePreviewScene=scene;homePreviewInner=inner;homePreviewCenter=center;homePreviewSize=size;homePreviewRadius=radius;
    // Reserve a complete orbit; recompute vertical framing from the actual canvas aspect.
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    homePreviewHalf=Math.max(Math.hypot(size.x,size.z)*.58,size.y*(w/h)*.75,1);
    homePreviewCamera=new T.OrthographicCamera(-homePreviewHalf,homePreviewHalf,homePreviewHalf*h/w,-homePreviewHalf*h/w,.1,radius*4+20);
    homePreviewType=type;homePreviewWidth=0;homePreviewHeight=0;homePreviewDirty=false;
  }
  if(!homePreviewRAF)homePreviewRAF=requestAnimationFrame(homePreviewFrame);
  return true;
}
function spinFrame(now){
  const canvas=spinRenderer?.domElement;
  if(!spinRenderer||!canvas||!canvas.isConnected)return stopCarSpin(); // 详情已关闭/重建：自清
  if(spinZoom===1&&now-spinIdleAt>4000)spinYaw+=.0032; // 闲置 ~4s 起慢速自转（放大探索细节时不打扰）
  spinInner.rotation.y=spinYaw;
  // 俯仰 = 相机绕车心的仰角轨道（地平线始终水平，车身永不滚转/倾斜）
  spinCam.position.set(spinCenter.x,spinCenter.y+10*Math.sin(spinPitch),spinCenter.z+10*Math.cos(spinPitch));
  spinCam.lookAt(spinCenter);
  spinCam.translateX(-spinPanX); // 平移取景框（内容跟手），缩放锚点=光标/捏合中点
  spinCam.translateY(spinPanY);
  spinCam.zoom=spinZoom;
  spinCam.updateProjectionMatrix();
  spinRenderer.render(spinScene,spinCam);
  spinRAF=requestAnimationFrame(spinFrame);
}
// —— 缩放/平移（世界单位）：spinHalf 是 zoom=1 时取景半宽，wpp=每 CSS 像素的世界尺寸（等方） ——
function clampSpinPan(){
  const limit=spinHalf*(1-1/spinZoom); // 平移后取景框仍落在整车包络内
  spinPanX=Math.max(-limit,Math.min(limit,spinPanX));
  spinPanY=Math.max(-limit,Math.min(limit,spinPanY));
}
function spinZoomAt(factor,px,py){ // px/py=页面坐标锚点（缩放前后该点下的车身位置不动），缺省=画布中心
  const canvas=spinCanvas;
  if(!canvas)return;
  const next=Math.max(1,Math.min(8,spinZoom*factor));
  if(next===spinZoom)return;
  if(px!=null){
    const r=canvas.getBoundingClientRect(),w=canvas.clientWidth,h=canvas.clientHeight;
    const wpp=2*spinHalf/(spinZoom*w),f=next/spinZoom,k=wpp*(1-1/f);
    const sx=px-r.left-w/2,sy=py-r.top-h/2;
    // 锚定推导：屏幕偏移 s=(D+pan)/wpp 不变（垂直经屏幕 y 翻转后同形）→ pan-=s·wpp·(1-1/f)
    spinPanX-=sx*k;
    spinPanY-=sy*k;
  }
  spinZoom=next;
  clampSpinPan();
}
function spinPanBy(dx,dy){ // CSS 像素位移→世界位移（内容跟手：拖右=车右移）
  const canvas=spinCanvas;
  if(!canvas)return;
  const wpp=2*spinHalf/(spinZoom*(canvas.clientWidth||640));
  spinPanX+=dx*wpp;
  spinPanY+=dy*wpp;
  clampSpinPan();
}
function startCarSpin(type){
  const canvas=$('car-spin');
  if(!canvas||!game.car?.models[type]||typeof T==='undefined')return;
  if(spinRAF){cancelAnimationFrame(spinRAF);spinRAF=null}
  // 结构重建（spinDirty：换尾翼/轮组/拉花/涂装）沿用当前机位与缩放——换件不重置用户转好/放大的视图；
  // 只有换车或详情重开（渲染器/canvas 已换）才回默认正机位整车视图
  const keepView=spinType===type&&spinRenderer?.domElement===canvas;
  const yaw=keepView?spinYaw:.55,pitch=keepView?spinPitch:.12,
    zoom=keepView?spinZoom:1,panX=keepView?spinPanX:0,panY=keepView?spinPanY:0;
  // 同一 canvas 重建克隆（尾翼/轮组等结构变化）时必须复用渲染器：canvas 一旦
  // forceContextLoss，再 getContext 只会拿回已丢失的上下文，新建 renderer 画不出任何东西
  if(!spinRenderer||spinRenderer.domElement!==canvas){
    stopCarSpin();
    try{spinRenderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}
    catch(e){canvas.hidden=true;return} // WebGL 不可用：露出静态侧视图回退（updateWheelPreview 补图）
  }
  const ren=spinRenderer;
  const {scene,inner}=buildSpinScene(type);
  // 取景包住整个回转圈（对角线，按 yaw=0 计算则任意转角都不裁车身）；首开为水平正机位，
  // 垂直拖拽只改仰角；重建时上面已取当前 yaw/pitch，这里只落位不再改值。
  spinPitch=pitch;
  inner.rotation.y=0;
  const bounds=garageFramingBounds(type,inner);
  const size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());
  inner.rotation.y=spinYaw=yaw;
  // 缓冲尺寸跟随画布盒子的实际 CSS 尺寸（宽窄屏 aspect-ratio 不同）：若缓冲高宽比与显示盒不一致，
  // 画面会被拉变形，缩放锚定的垂直换算也随之失真
  const w=canvas.clientWidth||640,h=Math.max(140,canvas.clientHeight||Math.round(w*344/864));
  ren.setPixelRatio(Math.min(devicePixelRatio||1,2));
  ren.setSize(w,h,false);
  const half=Math.max(Math.hypot(size.x,size.z)*.53,size.y*(w/h)*.62);
  const cam=new T.OrthographicCamera(-half,half,half*h/w,-half*h/w,.1,40);
  cam.position.set(c.x,c.y,c.z+10);
  cam.lookAt(c);
  cam.zoom=zoom;
  cam.updateProjectionMatrix();
  spinRenderer=ren;spinCanvas=canvas;spinScene=scene;spinCam=cam;spinCenter=c;spinInner=inner;spinType=type;spinDirty=false;
  cam.userData.carSize=size;
  spinHalf=half;spinZoom=zoom;spinPanX=panX;spinPanY=panY;
  canvas.hidden=false;
  canvas.style.touchAction='none';
  const img=canvas.parentElement?.querySelector('img[data-view="side"]');
  if(img)img.hidden=true;
  // 单指/鼠标拖=抓住车身转；双指捏合=中点平移+距离比缩放；滚轮/触控板捏合（ctrl+wheel）=光标处缩放；
  // 双击=回整车视图。点开画布即接管手势，页面滚动/浏览器捏合一律 preventDefault。
  const pointers=new Map();
  canvas.onpointerdown=e=>{
    try{canvas.setPointerCapture(e.pointerId)}catch{} // 合成/已释放的 pointerId 会抛：捕获失败不挡手势
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    spinIdleAt=performance.now();
  };
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev)return;
    const now={x:e.clientX,y:e.clientY};
    const others=[...pointers.entries()].filter(([id])=>id!==e.pointerId).map(([,p])=>p);
    pointers.set(e.pointerId,now);
    spinIdleAt=performance.now();
    if(!others.length){ // 单指：两轴同为「抓住车身转」手感（与 OrbitControls 同向）：左右拉=近侧车面跟着手走，
      // 上下拉=拉下露出车顶、拉上露出车底（相机随之升降）
      spinYaw+=(now.x-prev.x)*.011;
      spinPitch=Math.max(-.03,Math.min(.62,spinPitch+(now.y-prev.y)*.005));
    }else if(others.length===1){ // 双指：捏合缩放 + 中点位移平移（内容跟手）
      const o=others[0];
      const d0=Math.hypot(prev.x-o.x,prev.y-o.y),d1=Math.hypot(now.x-o.x,now.y-o.y);
      const mx=(now.x+o.x)/2,my=(now.y+o.y)/2;
      spinPanBy(mx-(prev.x+o.x)/2,my-(prev.y+o.y)/2);
      if(d0>0&&d1>0)spinZoomAt(Math.max(1/1.5,Math.min(1.5,d1/d0)),mx,my);
    }
  };
  const release=e=>pointers.delete(e.pointerId);
  canvas.onpointerup=release;
  canvas.onpointercancel=release;
  canvas.onwheel=e=>{ // 触控板捏合=ctrl+wheel（步距更细）；普通滚轮一格一档；deltaMode=1（行）换算成像素
    e.preventDefault();
    const dy=e.deltaMode===1?e.deltaY*33:e.deltaY;
    spinZoomAt(Math.exp(-dy*(e.ctrlKey?.012:.0022)),e.clientX,e.clientY);
  };
  canvas.ondblclick=()=>{ // 双击回整车（复位缩放与平移，保留转好的方位角）
    spinZoom=1;spinPanX=spinPanY=0;
    spinIdleAt=performance.now();
  };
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
  spinZoom=1;spinPanX=spinPanY=0;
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
    const part=fit.universal?.[id];
    const heading=id===Object.keys(fit.universal??{})[0]?`<span class="wing-heading">${t('wing.universal')}</span>`:'';

    const key=id==='factory'?(fit.factoryLabel??(fit.styles.includes('none')?'factory':'bare')):id;
    const label=part?`${part.name}<small>${part.width} mm</small>`:t('wing.'+key);
    return `${heading}<button type="button" data-wing-style="${id}" aria-pressed="${style===id}" class="${style===id?'on':''}">${label}</button>`;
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

// Optional MINI stripes share the paint materials. Keep the driver's
// chosen angle when swapping colours or previewing the other layout.
function racingStripeLabel(type,value){
  const code=CAR_SHAPES[type].racingStripes.codes?.[value];
  return t('stripes.'+value)+(code?' · '+code:'');
}
function racingStripeControls(type){
  const {styles,colors}=CAR_SHAPES[type].racingStripes;
  const row=(key,items,field)=>`<div class="row" data-stripe-row="${field}">
    <label>${t('stripes.'+key)}</label><div class="seg" role="group" aria-label="${t('stripes.'+key)}">
      ${items.map(value=>`<button type="button" data-stripe-${field}="${value}">${racingStripeLabel(type,value)}</button>`).join('')}
    </div></div>`;
  return `<div id="car-stripes" class="racing-stripes">
    ${row('racing',['none',...styles],'style')}${row('color',Object.keys(colors),'color')}
  </div>`;
}
function changeRacingStripe(type,{stripeStyle,stripeColor}){
  const options=CAR_SHAPES[type].racingStripes;
  if(!options)return;
  const entry=settings.appearance[type]??{};
  const [style,color]=(entry.racingStripe??'none').split('-');
  const {r,g,b}=game.car.models[type].paint.color;
  const ink=stripeColor??color??options.defaultColor??(.2126*r+.7152*g+.0722*b>.36?'black':'white');
  const choice=(stripeStyle??style)+'-'+ink;
  if(stripeStyle==='none')delete entry.racingStripe;
  else if(options.choices.includes(choice))entry.racingStripe=choice;
  else return;
  if(Object.keys(entry).length)settings.appearance[type]=entry;
  else delete settings.appearance[type];
  if(spinType===type&&spinCam&&!spinCam.userData.stripeView){
    const size=spinCam.userData.carSize;
    const sport=options.styles.includes('sport');
    spinYaw=sport?.88:.47;
    spinPitch=sport?.32:clamp((spinCam.top-size.y*.5)/(size.z*.45),.14,.585);
    spinZoom=Math.max(1,sport?Math.min(spinHalf/(size.z*.536),spinCam.top/(size.y*.91)):Math.min(spinHalf,spinCam.top)/(size.z*.43));
    spinPanX=spinPanY=0;
    spinCam.userData.stripeView=true;
  }
  for(const car of [game.car,game.ghost])car?.syncStripes?.(type);
  syncStripesPanel(type);
  saveSettings();
  updateWheelPreview(type);
  refreshGaragePortraits(type);
}

// —— 车身拉花开关（458 Speciale 蓝白条纹 / Viper 双白条纹 / A3 电影涂装贴花）：外观改装块同款碎片组。
// 存档只记"关闭"态（settings.appearance[type].stripes=false），开回原厂拉花即删键 ——
function hasStripes(type){
  return !!(CAR_SHAPES[type].mesh?.white||CAR_SHAPES[type].mesh?.blue||CAR_SHAPES[type].mesh?.vinyl||CAR_SHAPES[type].trimChart?.decal);
}
function stripesControls(type){
  if(CAR_SHAPES[type].racingStripes)return racingStripeControls(type);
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
  if(CAR_SHAPES[type].racingStripes){
    const [style,color]=(settings.appearance[type]?.racingStripe??'none').split('-');
    group.querySelector('[data-stripe-row="color"]').hidden=style==='none';
    for(const b of group.querySelectorAll('button')){
      const on=b.dataset.stripeStyle===style||!!color&&b.dataset.stripeColor===color;
      b.classList.toggle('on',on);
      b.setAttribute('aria-pressed',on);
    }
    return;
  }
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

// Match the approved tyre pair, including brake clearance. Manual sizing stays independent.
function catalogueWheelSet(sp,face){
  return game.simulation.wheelSets(sp).find(set=>set.axles.every(w=>w.size===face.tyre));
}
function wheelStylePicker(sp,selected){
  const {rimStyles,rimDesigns,wheelFace}=game.simulation;
  const option=(i,label)=>'<option value="'+i+'"'+(i===selected?' selected':'')+'>'+label+'</option>';
  const cards=[],stock=[],groups=new Map([[t('wheel.factory'),stock]]);
  for(let i=0;i<rimStyles.length;i++){
    const id=wheelFace(sp,i),{brand,model,letter,oemName}=rimDesigns[id];
    if(i&&letter==='A')continue;
    const face=rimDesigns[id];
    if(letter&&face.tyre){
      cards.push({face,i});
      const label=t(face.accessory?'wheel.accessories':'wheel.factory')+' · '+face.inches+'″';
      if(!groups.has(label))groups.set(label,[]);
      const disabled=!catalogueWheelSet(sp,face);
      groups.get(label).push('<option value="'+i+'"'+(i===selected?' selected':'')+(disabled?' disabled':'')+'>'+oemName+'</option>');
      continue;
    }
    if(letter){stock.push(option(i,t('wheel.factory')+' '+letter+(oemName?' · '+oemName:'')));continue}
    if(!brand||!model)continue;
    if(!groups.has(brand))groups.set(brand,[]);
    groups.get(brand).push(option(i,brand+' · '+model));
  }
  if(!stock.length)groups.delete(t('wheel.factory'));
  const choices=[...groups].map(([label,items])=>'<optgroup label="'+label+'">'+items.join('')+'</optgroup>').join('');
  return '<select id="wheel-style" data-wheel="rimStyle" aria-label="'+t('wheel.face')+'">'+choices+'</select>'+wheelCatalogue(cards,sp,selected);
}

// Project the same polar sections as buildSpokeRim. No extra WebGL contexts or images.
function wheelCatalogueIcon(face){
  const {count,sections,paired,lugs,channel,machined,bolts,lip}=face;
  const paths=[],channels=[],lands=[];
  function blade(i,sign,rows){
    const point=([r,offset,half,land=half,_,shift=0],edge,cut=false)=>{
      const u=cut?sign*(offset+shift)+edge*land:sign*offset+edge*half;
      const angle=i*Math.PI*2/count+u/r;
      return (50+46*r*Math.sin(angle)).toFixed(1)+','+(50-46*r*Math.cos(angle)).toFixed(1);
    };
    const path=cut=>'M'+rows.map(row=>point(row,-1,cut)).join('L')+
      'L'+rows.map(row=>point(row,1,cut)).reverse().join('L')+'Z';
    if(channel)channels.push('M'+rows.slice(1).map(row=>point(row,0)).join('L'));
    paths.push(path(false));
    if(machined&&rows[0].length>3)lands.push(path(true));
  }
  for(let i=0;i<count;i++){
    const index=face.intermediate&&!face.pairedIntermediate?i+.5:i;
    for(const sign of paired?[-1,1]:[1])blade(index,sign,sections);
    if(face.intermediate)blade(index+.5,1,face.intermediate);
  }
  const holes=(n,r,size)=>Array.from({length:n},(_,i)=>{
    const a=i*2*Math.PI/n;
    return `<circle cx="${(50+r*Math.sin(a)).toFixed(1)}" cy="${(50-r*Math.cos(a)).toFixed(1)}" r="${size}"/>`;
  }).join('');
  const hex=n=>'#'+n.toString(16).padStart(6,'0');
  const finish=hex(face.color??0xced5d9);
  const ink=machined?'#e1e6e9':finish;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="49" fill="#080f16"/>
    <circle cx="50" cy="50" r="44" fill="#202a32" stroke="${ink}" stroke-width="${46*lip}"/>
    <circle cx="50" cy="50" r="32" fill="#475059" stroke="#333b42" stroke-width="2"/>
    <path d="${paths.join('')}" fill="${lands.length?finish:ink}" stroke="${machined?finish:'#89939c'}" stroke-width="${machined?1.7:.7}"/>
    ${lands.length?'<path d="'+lands.join('')+'" fill="'+ink+'"/>':''}
    ${channel?'<path d="'+channels.join('')+'" fill="none" stroke="#858e97" stroke-width="1.6"/>':''}
    <circle cx="50" cy="50" r="16" fill="${face.hubRingColor?'#ced5d9':finish}" stroke="${face.hubRingColor?hex(face.hubRingColor):'none'}" stroke-width="1.6"/>
    <g fill="#161d24">${face.covered?'':holes(lugs,11,2.2)}${holes(bolts,44,1)}<circle cx="50" cy="50" r="6"/></g>
    <path d="M45 50h10" stroke="#ddd" stroke-width="1.5"/>
  </svg>`;
}
function wheelCatalogue(cards,sp,selected){
  if(!cards.length)return '';
  cards.sort((a,b)=>a.face.inches-b.face.inches);
  const mixed=cards.some(({face})=>face.accessory);
  return `<div class="rim-catalogue" role="group" aria-label="${t('wheel.factory')}">${cards.map(({face,i})=>{
    const origin=mixed?t(face.accessory?'wheel.accessories':i?'wheel.optional':'wheel.standard'):'';
    const label=[face.oemName,face.tyre,origin].filter(Boolean).join(' · ');
    return `<button type="button" data-rim-card="${i}" aria-pressed="${i===selected}" ${catalogueWheelSet(sp,face)?'':'disabled'} title="${label}" aria-label="${label}">
      ${wheelCatalogueIcon(face)}<span>${face.code} · ${face.inches}″</span>${origin?'<small>'+origin+'</small>':''}
    </button>`;
  }).join('')}</div>`;
}

function ndPartControls(type){
  const {ndSlots,equipment}=CAR_SHAPES[type];
  if(!ndSlots)return '';
  return Object.entries(ndSlots).map(([slot,options])=>{
    const selected=settings.appearance[type]?.ndParts?.[slot]??equipment[slot];
    return `<div class="row"><label>${t('ndPart.'+slot)}</label><div class="seg">${options.map(value=>{
      const active=value===selected,stock=value===equipment[slot];
      const name=t('ndPart.'+value)+(stock?' · '+t('wheel.factory'):'');
      return `<button type="button" data-nd-slot="${slot}" data-nd-part="${value}" class="${active?'on':''}" aria-pressed="${active}">${name}</button>`;
    }).join('')}</div></div>`;
  }).join('');
}
function changeNDPart(type,button){
  const {ndSlot:slot,ndPart:value}=button.dataset,shape=CAR_SHAPES[type];
  if(!shape.ndSlots?.[slot]?.includes(value))return;
  const entry=settings.appearance[type]??={},parts=entry.ndParts??={};
  if(value===shape.equipment[slot])delete parts[slot];
  else parts[slot]=value;
  if(!Object.keys(parts).length)delete entry.ndParts;
  if(!Object.keys(entry).length)delete settings.appearance[type];
  for(const car of [game.car,game.ghost])car?.syncNDParts?.(type);
  for(const b of button.parentElement.querySelectorAll('[data-nd-part]')){
    b.classList.toggle('on',b===button);
    b.setAttribute('aria-pressed',String(b===button));
  }
  spinDirty=true;
  saveSettings();
  updateWheelPreview(type);
  refreshGaragePortraits(type);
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
  // 前后轴分列：每轴一块=辋宽选择 + 当前胎规/外径读数。直径步进与胎规套件是整车成组项
  // （升降保持前后差，如 Corvette/Viper 的错位胎），放上面的 wheel-grid，轴列只呈现结果。
  const axleBlock=(a,i)=>{
    const delta=100*(a.ratio-1);
    const size=sets[current]?.axles[i]?.size??a.size;
    return `<div class="axle"><h4>${t(i?'wheel.axleR':'wheel.axleF')}</h4>
      ${select(i?'rimR':'rimF','wheel.rimWidth',a.choices.map(j=>[j,j+'J']),a.j)}
      <p class="axle-stats"><b>${size}</b> ${t('wheel.outer')} ${(a.radius*2000).toFixed(1)} mm · ${delta>0?'+':''}${delta.toFixed(2)}%</p>
    </div>`;
  };
  const reset=stock&&!setup.rimStyle&&!settings.carColor[type]?.rim;
  return `<div class="wheel-title"><h3>${t('wheel.title')}</h3>
    ${!driveGarage&&CAR_SHAPES[type].wingFit?`<button type="button" data-jump-wing>${t('wing.title')} ↓</button>`:''}
    <button type="button" data-wheel-reset aria-label="${t('wheel.reset')}" title="${t('wheel.reset')}" ${reset?'disabled':''}></button></div>
    ${wheelStylePicker(sp,setup.rimStyle)}
    <div class="wheel-grid">
      ${select('rimStep','wheel.diameter',diameters,setup.rimStep)}
      ${select('tyres','wheel.tyres',tyres,current)}
    </div>
    <div class="wheel-axles" aria-live="polite">${axles.map(axleBlock).join('')}</div>
    <p class="wheel-warning" role="status" hidden></p>
    <div class="wheel-look"><span>${t('wheel.colour')}</span><div class="paint-swatches wheel-paint" data-dpart="rim"></div></div>`;
}
function brakeReadout(axles){
  let estimated=false;
  const rows=axles.map(({brakeInfo,brakeSpec,brakeKit,discRadius},i)=>{
    const brake=brakeSpec||brakeInfo||(brakeKit?{surface:'disc'}:null);
    if(!brake)return '';
    const {surface,pistons,sources}=brake;
    const field=(key,value)=>{
      if(brakeKit||sources.includes(key))return value;
      estimated=true;
      return '≈'+value;
    };
    const parts=[];
    if(brakeInfo?.system)parts.push(t('wheel.brake.'+brakeInfo.system));
    else{
      const type=t('wheel.brake.'+surface);
      const diameter=field('D','Ø'+Math.round(discRadius*2000));
      const thickness=surface!=='drum'&&brakeSpec?' × '+field('T',Math.round(brakeSpec.thickness*10000)/10):'';
      parts.push((surface==='disc'?type:field('S',type))+' '+diameter+thickness+' mm');
      if(brake.brand)parts.push(brake.brand);
      if(pistons){
        const sliding=pistons===1||brakeInfo?.sliding;
        parts.push(field('P',t('wheel.brake.pistons',{n:pistons})+(sliding?' '+t('wheel.brake.sliding'):'')));
      }
      if(brake.bores)parts.push(t('wheel.brake.bores')+' Ø'+brake.bores.join(' / ')+' mm');
    }
    return `<div><b>${t(i?'wheel.axleR':'wheel.axleF')}</b><p class="axle-stats brake-stats">${parts.join(' · ')}</p></div>`;
  });
  if(estimated||axles[0].brakeKit)rows.push('<small style="grid-column:1/-1">'+t(estimated?'wheel.brake.estimate':'wheel.brake.kit')+'</small>');
  return rows.join('');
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
  box.innerHTML=wheelControls(type);
  enhanceMenuChoices(box);
  box.querySelector('[data-wheel-reset]').append(RallyRuntime.wheelIcon('reset'));
  syncBrakeCompatibility(type);
  $('brake-readout').innerHTML=brakeReadout(CAR_SPECS[type].wheelFit.axles);
  paintSwatches(type,box.querySelector('.wheel-paint'),'rim');
  syncPaintSwatches(type);
  if(focus)box.querySelector('[data-wheel="'+focus+'"]')?.focus({preventScroll:true});
  updateWheelPreview(type);
}
function changeWheelControl(type,field,value){
  const sim=game.simulation,sp=CAR_SPECS[type],setup=setupOf(type);
  if(field==='rimStyle'){
    if(!sim.rimStyles[value]||(value&&sim.wheelFace(sp,value)===sim.wheelFace(sp,0)))return;
    const face=sim.rimDesigns[sim.wheelFace(sp,value)];
    const set=face.tyre&&catalogueWheelSet(sp,face);
    if(face.tyre&&!set)return;
    setup.rimStyle=value;
    if(set){
      selectWheelSet(type,set);
      $('car-detail').querySelector('dl').innerHTML=carDetailParamsHTML(type);
    }else saveSettings();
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
  syncWheelPanel(type,field);
  if(field==='rimStyle'){
    refreshGaragePortraits(type);
    return;
  }
  $('car-detail').querySelector('dl').innerHTML=carDetailParamsHTML(type);
  refreshGaragePortraits(type);
}
