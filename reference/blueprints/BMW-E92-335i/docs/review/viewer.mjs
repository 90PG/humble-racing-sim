import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../../src/js/presentation/three-renderer/three-context.mjs';
import {contactShadow} from '../../../../../src/js/presentation/three-renderer/car-mesh-kit.mjs';
import {createCarObject} from '../../../../../src/js/presentation/three-renderer/car-object.mjs';
const T=window.THREE;
bindThree(T);
const game=new GameContext();
const scene=game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const colors={e93335i:0x6495c0,e93m3:0x698fb8,e46330cicab:0xb5bdc7,e46m3cab:0xa5b3c5};
const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,k)=>k==='rim'?0xbec5ca:k==='roof'&&id.startsWith('e46')?0x23314b:k==='helmet'?0xe8e9e6:colors[id]??0x8bacc7,contactShadow});
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
const $=id=>document.getElementById(id);
const view=$("view");
r.setPixelRatio(Math.min(2,window.devicePixelRatio));
view.prepend(r.domElement);
r.shadowMap.enabled=true;
r.shadowMap.type=T.PCFSoftShadowMap;
scene.background=new T.Color(0xe9edf2);
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShadowMaterial({opacity:.19,color:0x283447}));
floor.rotation.x=-Math.PI/2;
floor.position.y=-.002;
floor.receiveShadow=true;
scene.add(floor);
const light=(x,y,z,color,i,sh=false)=>{
 const key=new T.DirectionalLight(color,i);
 key.position.set(x,y,z);key.castShadow=sh;
 if(sh){
  Object.assign(key.shadow.camera,{left:-3.2,right:3.2,top:3.2,bottom:-3.2,near:1,far:17});
  key.shadow.bias=-.00023;key.shadow.normalBias=.008;
  key.shadow.mapSize.set(2048,2048);
 }
 scene.add(key)
};
scene.add(new T.HemisphereLight(0xf1f6ff,0xb4bbbf,1.04));
light(3,5,-3,0xfff4df,2.2,true);light(-3,2,-2,0xcaddff,1.7);light(1.5,1,4,0xe6efff,.95);
const grid=new T.Scene();
grid.background=new T.Color(.12,.14,.18);
function box(x,y,z,w,h,d,v){
 const p=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(v,v,v)}));
 p.position.set(x,y,z);grid.add(p);
}
box(0,6,0,11,.1,12,2.25);box(-5,2,0,.08,1.4,8,3.5);box(5,2,0,.08,.8,9,3.5);box(0,2,5,12,.55,.08,2.55);box(0,3,-6,11,.55,.08,2.85);
const cube=new T.PMREMGenerator(r);
scene.environment=cube.fromScene(grid,.04).texture;
scene.environmentIntensity=.65;

import {carFacets} from '../../../../../src/js/presentation/three-renderer/car-mesh-kit.mjs';
import {carSurfaceNormals} from '../../../../../src/js/presentation/three-renderer/car-cabin.mjs';
const trims={
 E90:{e90:'335i M Sport',e90323:'323i M Sport',e90m3:'M3'},
 E91:{e91335i:'335i',e91325i:'325i',e91330i:'330i LCI'},
 E92:{e92335i:'335i',e92325i:'325i',e92330i:'330i LCI',e92335d:'335d',e92m3:'M3'},
 E93:{e93m3:'M3',e93335i:'335i',e93325i:'325i',e93330i:'330i LCI'},
 E46:{e46m3cab:'M3 Cabrio',e46330cicab:'330Ci Cabrio'}
};
const cache=new Map(),plates=window.REFERENCE.plates;
const angles={front:[0,0],side:[90,0],top:[90,90],rear:[180,0],grille:[-8,6],detail:[151,23]};
const camera=new T.OrthographicCamera(-3,3,1.7,-1.7,.05,60);
let car,model,id,family,stroke=.54,dht=false,old=false,priorShell,angle='orbit',tracing=false;
let yaw=127,pitch=16,zoom=1,dx=0,dy=0,playing=false,sign=1,last=0;
const convertible=()=>family==='E93'||family==='E46';
const duration=()=>family==='E46'?4.9:5.8;
const set=(el,val)=>el.setAttribute('aria-pressed',String(val));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// The previous shell uses the same wheels, lights and materials as the current car.
// Older kidney surrounds have no separate material group on today's shells.
const oldSurround=new T.MeshStandardMaterial({color:0xadb6bc,roughness:.38,metalness:.48});
function earlier(shell,mesh,source){
 const group=new T.Group();
 group.position.copy(shell.position);
 for(const [key,triangles] of Object.entries(source)){
  const ids=mesh[key];
  let match;
  shell.traverse(o=>{
   const a=o.geometry?.attributes.position;
   if(!match&&ids&&a?.count===ids.length&&ids.slice(0,6).every((v,i)=>
     Math.abs(a.getX(i)*1000-mesh.xyz[v*3])<.01&&
     Math.abs(a.getY(i)*1000-mesh.xyz[v*3+1])<.01&&
     Math.abs(a.getZ(i)*1000-mesh.xyz[v*3+2])<.01))match=o;
  });
  const material=match?.material??(key==='surround'?oldSurround:null);
  const faces=carFacets(group,triangles.flat(2).map(x=>x*.001),material??model.paint);
  faces.castShadow=match?.castShadow??true;
  if(key==='glass'){
   const index=new Map();
   carSurfaceNormals(faces.geometry,0,triangles.flat().map(p=>{
    const xyz=p.join();
    if(!index.has(xyz))index.set(xyz,index.size);
    return index.get(xyz);
   }));
  }
  if(!material)console.warn('Check material',id,key);
 }
 shell.parent.add(group);
 group.visible=false;
 return group;
}
function choose(code){
 playing=false;
 if(car)scene.remove(car.root);
 const next=code.slice(0,3).toUpperCase();
 if(family!==next){
  if(family)stroke=0;
  dht=old=false;
  family=next;
  $('trim').replaceChildren(...Object.entries(trims[family]).map(([key,label])=>new Option(label,key)));
 }
 id=code;
 $('trim').value=id;
 car=cache.get(id)??makeCar(id,true);
 model=car.models[id];
 if(!cache.has(id)){
  cache.set(id,car);
  if(model.driver)model.driver.group.visible=false;
  for(const wheel of car.wheels)wheel.pivot.position.y=wheel.radius;
  if(window.PRIOR[id])model.earlier=earlier(model.shell,CAR_SHAPES[id].mesh,window.PRIOR[id]);
 }
 scene.add(car.root);
 priorShell=model.earlier;
 for(const b of $('families').children)set(b,b.textContent===family);
 $('name').textContent=family+'  '+trims[family][id];
 if(tracing&&convertible()&&!dht&&!old)lineUp();
 else update();
}
function pose(){
 model.shell.fitHardtop?.(dht);
 model.shell.visible=!old;
 if(priorShell)priorShell.visible=old;
 const top=model.shell.softTop;
 if(!top||old)return;
 // Seek from a latched position. Use the game's own controller to compute
 // all links, fixed panels and moving lids even when dragging backwards.
 top.settle();
 if(!top.closed){top.toggle();top.settle()}
 if(stroke>0){top.toggle();top.update(duration()*stroke)}
}
function caption(){
 const soft=family==='E46';
 const stages=soft?
  [[0,'车窗下降'],[.11,'前弓解锁'],[.21,'后窗与张紧弓抬起'],[.34,'收纳盖翻开'],[.49,'后窗折入槽内'],[.60,'四道顶弓折叠'],[.865,'收纳盖回落']]:
  [[0,'车窗下降'],[.126,'中片抬升'],[.225,'后窗叠入两片硬顶之间'],[.427,'尾厢盖反向开启'],[.572,'三片硬顶收入尾厢'],[.865,'尾厢盖回落']];
 const at=stroke===0?'锁止':stroke===1?'完全收起':stages.filter(([p])=>stroke>=p).pop()[1];
 $('phase').textContent=(soft?'电动软篷':'三片式硬顶')+'  ·  '+(playing&&sign<0?'合篷中':at);
 $('progress').textContent=Math.round(stroke*100)+'%';
 $('stroke').value=Math.round(stroke*1000);
 $('play').textContent=playing?'暂停':stroke>=1||stroke<=0?'播放':'继续播放';
}
function update(){
 const can=convertible()&&!dht&&!old;
 $('before').hidden=!priorShell;
 set($('before'),old);
 $('before').textContent=old?'返回本版':'修改前';
 $('version').textContent=old?'修改前':dht?'可拆硬顶':'本版';
 $('dht').hidden=family!=='E46';
 $('dht').textContent=dht?'拆下硬顶':'安装可拆硬顶';
 set($('dht'),dht);
 $('play').hidden=$('panel').hidden=!can;
 $('description').hidden=can;
 $('description').textContent=dht?'DHT 可拆硬顶  ·  铝制外壳、四点固定、独立后窗':
  old?'修改前的车身  ·  机位、轮组和灯光保持不变':
  family==='E90'?'四门三厢  ·  M Sport 与 M3 的前灯、尾灯及包围':
  family==='E91'?'旅行版  ·  尾灯拐角、内外灯分缝与尾门折面':'双门轿跑  ·  后窗落点、尾厢盖后沿与双肾格栅';
 $('note').textContent=can?'拖动滑块逐帧查看。O 键播放或暂停，单程 '+duration()+' 秒。':
  dht?'先拆下整块硬顶，再操作软篷。':old&&family==='E93'?'旧版只做了开篷状态。':'选择正投影视角并叠加线稿，可放大检查轮廓。';
 pose();
 caption();
 render();
}

const plate=$('blueprint');
function render(){
 const w=view.clientWidth,h=view.clientHeight;
 if(!w||!h)return;
 const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
 const ends=angle==='front'||angle==='rear',detail=angle==='detail',plan=angle==='top',free=angle==='orbit';
 const close=angle==='grille';
 $('real').href=family==='E46'?'model-e46-roof-photo.png':
  id.endsWith('m3')?'../../BMW-'+family+'-M3/checks/model-photos.png':
  close||angle==='front'?'model-msport-generations.png':
  family==='E93'&&!detail&&angle!=='rear'?'model-e93-roof-photo.png':
  'model-msport-rear-fit.png';
 const focus=detail?-1.79:close?1.97:-.12;
 const height=detail?.89:close?.6:free?.85:.75;
 const span=close?[2.15,1.12]:detail?[2.44,1.49]:ends?[2.54,1.89]:plan?[5.18,2.32]:free?[5.25,3.0]:[5.18,2.15];
 const pixels=zoom*Math.min(w/span[0],h/span[1]);
 const x=w*.5/pixels,y=h*.5/pixels;
 camera.position.set(Math.sin(a)*Math.cos(b)*10,height+Math.sin(b)*10,focus+Math.cos(a)*Math.cos(b)*10);
 camera.up.set(plan?-1:0,plan?0:1,0);
 camera.lookAt(0,height,focus);
 Object.assign(camera,{left:-x-dx/pixels,right:x-dx/pixels,top:y+dy/pixels,bottom:-y+dy/pixels});
 camera.updateProjectionMatrix();
 scene.background.set(tracing?0xffffff:0xe9edf2);
 floor.visible=!tracing;
 r.render(scene,camera);
 plate.hidden=!tracing;
 $('alpha').hidden=!tracing;
 set($('trace'),tracing);
 document.body.classList.toggle('tracing',tracing);
 for(const el of $('angles').children)set(el,angle===el.dataset.angle);
 $('zoom').textContent=Math.round(zoom*100)+'%';
 $('info').textContent=tracing?
  (ends?'按不含后视镜的车宽':plan?'按全长':'按轴距')+'标定  ·  拖动平移':
  '拖动旋转  ·  滚轮缩放  ·  Shift + 拖动平移';
 if(tracing){
  const [idx,u,v,k]=plates[id][angle];
  if(plate.dataset.idx!==String(idx)){
   plate.dataset.idx=String(idx);
   plate.src='data:image/png;base64,'+window.REFERENCE.images[idx];
  }
  const ppm=pixels*.001;
  Object.assign(plate.style,{
   width:plate.naturalWidth*ppm/k+'px',height:'auto',
   left:w/2+dx+((ends?0:focus*1000)-u/k)*ppm+'px',
   top:h/2+dy+((plan?0:height*1000)-v/k)*ppm+'px',
   opacity:$('alpha').value/100
  });
 }
}
plate.onload=render;
// The E46 and E93 books show a closed side and an open plan. The
// facelift E93 end elevations are drawn with its roof in place.
function lineUp(){
 if(tracing&&convertible()&&!dht&&!old){
  seek(angle==='side'||(id==='e93330i'&&angle!=='top')?0:1);
 }else render();
}
function reset(key){
 angle=key;
 if(!plates[id][key])tracing=false;
 [yaw,pitch]=angles[key]??[127,16];
 zoom=1;
 dx=dy=0;
 lineUp();
}
function scale(factor,x=0,y=0){
 const prev=zoom;
 zoom=clamp(zoom*factor,.55,4.2);
 dx=x+(dx-x)*zoom/prev;
 dy=y+(dy-y)*zoom/prev;
 render();
}
function seek(value){
 playing=false;
 sign=1;
 stroke=value;
 update();
}
let nextFrame;
function frame(now){
 if(!playing)return;
 stroke=clamp(stroke+(now-last)*.001*sign/duration(),0,1);
 last=now;
 if(stroke===1||stroke===0)playing=false;
 pose();caption();render();
 if(playing)nextFrame=requestAnimationFrame(frame);
}
function play(){
 if(!convertible()||old||dht)return;
 playing=!playing;
 cancelAnimationFrame(nextFrame);
 if(playing){
  if(stroke===1)sign=-1;
  if(stroke===0)sign=1;
  last=performance.now();
  nextFrame=requestAnimationFrame(frame);
 }
 caption();
}
$('open').onclick=()=>seek(1);
$('close').onclick=()=>seek(0);
$('play').onclick=play;
$('stroke').oninput=e=>seek(e.target.value/1000);
$('trim').onchange=e=>choose(e.target.value);
$('before').onclick=()=>{playing=false;old=!old;update()};
$('dht').onclick=()=>{playing=false;dht=!dht;update()};
$('home').onclick=()=>reset('orbit');
$('alpha').oninput=render;
$('trace').onclick=()=>{
 tracing=!tracing;
 if(tracing&&!plates[id][angle])reset('side');
 else lineUp();
};
for(const el of $('families').children)el.onclick=()=>choose(Object.keys(trims[el.textContent])[0]);
for(const el of $('angles').children)el.onclick=()=>reset(el.dataset.angle);
$('plus').onclick=()=>scale(1.17);
$('minus').onclick=()=>scale(1/1.17);
document.addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='KeyO'||(e.code==='Space'&&e.target===document.body)){
  e.preventDefault();play();
 }
});
let drag;
view.onpointerdown=e=>{
 if(drag)return;
 view.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:tracing||e.shiftKey};
};
view.onpointermove=e=>{
 if(e.pointerId!==drag?.id)return;
 const x=e.clientX-drag.x,y=e.clientY-drag.y;
 if(!x&&!y)return;
 if(drag.pan){dx+=x;dy+=y}
 else{
  if(angle==='detail'||angle==='grille'){dx=dy=0}
  angle='orbit';
  yaw-=x*.4;
  pitch=clamp(pitch+y*.34,-9,89.9);
 }
 drag.x=e.clientX;drag.y=e.clientY;
 render();
};
view.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null};
view.onwheel=e=>{
 e.preventDefault();
 const b=view.getBoundingClientRect();
 scale(Math.exp(-e.deltaY*.0014),e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
};
function resize(){
 r.setSize(view.clientWidth,view.clientHeight,false);
 render();
}
// Keep the roof demonstration available, and let a review link select a trim.
const [start,initialAngle]=location.hash.slice(1).split('/');
if(Object.hasOwn(plates,start)){
 yaw=26;pitch=8;stroke=0;
 choose(start);
 if(Object.hasOwn(angles,initialAngle))reset(initialAngle);
}else choose('e93m3');
new ResizeObserver(resize).observe(view);
resize();
$('status').hidden=true;
