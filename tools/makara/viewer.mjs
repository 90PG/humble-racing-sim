import {makaraTrails} from '../../src/js/world/terrain/makara-trails.mjs';
import {makaraTile} from '../../src/js/presentation/three-renderer/makara-mesh.mjs';
import {extents,tiles,landTile} from './model.mjs';

const T=window.THREE,$=id=>document.getElementById(id);
const stage=$('stage'),canvas=$('world'),overlay=$('overlay'),ctx=overlay.getContext('2d');
const park=makaraTrails(PARK),bounds=extents(PARK.terrain),{ox,oz}=bounds;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tau=Math.PI*2;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,24000);
let renderer;
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
}catch{
  $('loading').textContent='此浏览器未开启 WebGL 2，请启用硬件加速后重新打开。';
  throw Error('WebGL 2 unavailable');
}
const dpr=Math.min(2,devicePixelRatio);
renderer.setPixelRatio(dpr);
const sun=new T.DirectionalLight(0xffe7bf,2.22);
sun.position.set(-.63,1,-.74);
scene.add(sun,new T.HemisphereLight(0xe5f4ff,0xd8cbb7,1.6));
const land=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const pathMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
const surfaces=new Map();
function mesh(g,material,x,z){
  if(!g.index.length)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(g.color,3));
  geo.setIndex(g.index);
  geo.computeVertexNormals();
  const m=new T.Mesh(geo,material);m.position.set(x-ox,0,z-oz);
  scene.add(m);return m;
}
function landscape(){
  for(const [ix,iz] of tiles(bounds)){
    const x=ix*160,z=iz*160,base=mesh(landTile(park,ix,iz,false),land,x,z);
    surfaces.set(ix+','+iz,{ix,iz,x,z,base});
  }
  const edge={pos:[],index:[],color:[]};
  for(const {ix,iz,x:x0,z:z0} of surfaces.values())for(const [dx,dz] of [[0,-1],[1,0],[0,1],[-1,0]]){
    if(surfaces.has((ix+dx)+','+(iz+dz)))continue;
    const x=x0+80*(1+dx+dz),z=z0+80*(1+dz-dx),X=x-160*dz,Z=z+160*dx,d=32;
    for(let j=0;j<=d;j++){
      const px=x+(X-x)*j/d,pz=z+(Z-z)*j/d,y=park.dem.height(px,pz),a=edge.pos.length/3;
      edge.pos.push(px-ox,y,pz-oz,px-ox,42,pz-oz);
      edge.color.push(.096,.123,.091,.025,.05,.048);
      if(j)edge.index.push(a-2,a-1,a,a,a-1,a+1);
    }
  }
  mesh(edge,land,ox,oz);
}
function refine(tile){
  if(tile.detail)return;
  const {x,z,ix,iz}=tile;
  const g=landTile(park,ix,iz,true);
  const detail=mesh(g,land,x,z),trail=makaraTile(park,ix,iz);
  if(trail){
    mesh(trail.soil,pathMat,x,z);
    mesh(trail.structures,pathMat,x,z);
  }
  scene.remove(tile.base);tile.base.geometry.dispose();tile.base=null;
  tile.detail=detail;
}
const point=(t,i)=>new T.Vector3(t.p[i*3]-ox,t.p[i*3+1],t.p[i*3+2]-oz);
const project=v=>{v.project(camera);return [(v.x+1)*W/2,(1-v.y)*H/2]};
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(!!on));
let W=0,H=0,span=2500,az=1.14,tilt=.68,frame=0,selected=null,index=0,bridge=null;
let showLines=true,topView=false,mode='home',visible=[],screen=[];
const target=new T.Vector3(0,245,0);
function schedule(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{frame=0;render()});
}
function setCamera(){
  const right=span*W/H/2;
  Object.assign(camera,{left:-right,right,top:span/2,bottom:-span/2});
  camera.position.setFromSphericalCoords(11000,Math.PI/2-tilt,az).add(target);
  camera.lookAt(target);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  $('north').firstElementChild.style.transform='rotate('+Math.atan2(Math.sin(az),Math.cos(az)*Math.sin(tilt))+'rad)';
}
function render(){
  setCamera();
  if(span<790||!showLines){
    const r=span*Math.hypot(1,W/H)*.65/Math.max(.35,Math.sin(tilt))+125;
    for(const tile of surfaces.values()){
      if(!tile.detail&&Math.hypot(tile.x+80-ox-target.x,tile.z+80-oz-target.z)<r)refine(tile);
    }
  }
  renderer.render(scene,camera);drawLines();drawProfile();
  pressed('home',!selected&&!topView);pressed('plan',topView);
  pressed('swing',bridge?.way===484163269);pressed('toggle',showLines);
  pressed('fit',mode==='route');pressed('focus',mode==='focus');pressed('span',mode==='bridge');
  $('legend').hidden=!!selected||!showLines;
  $('hint').hidden=!!selected;
  $('loading').hidden=true;
}
function fitViews(points,pad,minimum=28){
  // Map view bounds in the actual camera axes. Reserve space for the
  // profile at the bottom, including on narrow screens.
  setCamera();
  const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
  const up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
  let left=Infinity,rightEdge=-Infinity,low=Infinity,high=-Infinity;
  for(const p of points){
    const x=p.dot(right),y=p.dot(up);
    left=Math.min(left,x);rightEdge=Math.max(rightEdge,x);
    low=Math.min(low,y);high=Math.max(high,y);
  }
  const top=68,bottom=selected?$('detail').offsetHeight+37:69;
  const inside=Math.max(.38*H,H-top-bottom);
  span=Math.max(minimum,Math.max((rightEdge-left)*H/(W-49),(high-low)*H/inside)*pad);
  target.addScaledVector(right,(left+rightEdge)/2-target.dot(right));
  target.addScaledVector(up,(low+high)/2-target.dot(up)+(top-bottom)*.5*span/H);
}
function overview(){
  mode='home';selected=null;bridge=null;showLines=true;
  $('detail').hidden=true;
  target.set(0,232,0);
  if(!topView){az=.38;tilt=.92}
  const p=[];
  for(const t of park.trails)for(let i=0;i<t.count;i+=5)p.push(point(t,i));
  fitViews(p,1.14);schedule();highlight();
}
function routeView(){
  if(!selected)return;
  mode='route';bridge=null;showLines=true;
  if(!topView){tilt=.98;az=.38}
  const pts=Array.from({length:selected.count},(_,i)=>point(selected,i));
  target.copy(pts[index]);
  updateMeta();fitViews(pts,1.16,55);schedule();
}
function closeup(){
  if(!selected)return;
  mode='focus';bridge=null;topView=false;showLines=false;
  const a=point(selected,Math.max(0,index-4)),b=point(selected,Math.min(selected.count-1,index+4));
  target.copy(point(selected,index));
  az=Math.atan2(a.x-b.x,a.z-b.z)+.44;tilt=.59;
  updateMeta();fitViews([target.clone()],1,Math.max(20,20*H/W));schedule();
}
function bridgeView(b){
  bridge=b;mode='bridge';showLines=false;topView=false;
  index=Math.floor((b.from+b.to)/2);
  const a=point(selected,b.from),z=point(selected,b.to);
  const length=a.distanceTo(z);
  // Look into the gorge from the unobstructed side. The same bearing
  // cannot show the deck on opposite slopes of a switchback.
  const bearing=Math.atan2(a.x-z.x,a.z-z.z);
  let score=-Infinity;
  for(const angle of [1.18,-1.18,1.96,-1.96,1.46,-1.46]){
    const yaw=bearing+angle;
    for(const pitch of [.41,.57,.74,.92,1.13]){
      let clear=0;
      for(let i=0;i<=16;i++){
        const p=a.clone().lerp(z,i/16);
        const y=p.y-(b.way===484163269?4*(i/16)*(1-i/16)*1.05:0);
        let blocked=false;
        for(let d=1;d<180;d+=1+d*.045){
          const x=p.x+ox+d*Math.sin(yaw),z0=p.z+oz+d*Math.cos(yaw);
          if(park.dem.height(x,z0,-1000)>y+.05+d*Math.tan(pitch)){blocked=true;break}
        }
        if(!blocked)clear++;
      }
      const s=clear-1.8*pitch-.4*Math.abs(Math.abs(angle)-1.18);
      if(s>score){score=s;az=yaw;tilt=pitch}
    }
  }
  target.lerpVectors(a,z,.5);
  updateMeta();
  fitViews([a,z,a.clone().add(new T.Vector3(0,b.way===484163269?5:1,0)),
    z.clone().add(new T.Vector3(0,-Math.min(11,length*.22),0))],1.28,Math.max(14,length*.5));
  schedule();
}
const direction={up:'单向上行',down:'单向下行',both:'双向',traverse:'单向横穿',unknown:'方向待核'};
const colors={1:'#bce891',2:'#92ec9b',3:'#68ccff',4:'#ffad57',5:'#fbf7e8',6:'#fa88cc'};
const title=t=>t.name+(t.part?' '+t.part:'')+(t.provisional?' · 2026':'');
const color=t=>t.style==='shared'?'#cbb693':colors[t.grade]||'#a5c5be';
const distance=d=>d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m';
const draft=t=>t.provisional||t.inferred;
const nameKey=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’\s.·\/-]/g,'');
const details=t=>[direction[t.dir],t.priority?'下行优先':'',t.style==='shared'?'共用道':'',
  t.also?'与 '+t.also+' 共线':'',t.bridges.length?t.bridges.length+' 桥':''].filter(Boolean).join(' · ');
function updateMeta(){
  const t=selected;
  $('title').textContent=bridge?(bridge.title||t.name+' · 木桥'):title(t);
  const ups=Array.from({length:t.count-1},(_,i)=>t.p[3*i+4]-t.p[3*i+1]);
  const gain=Math.round(ups.reduce((v,y)=>v+Math.max(0,y),0));
  const drop=Math.round(ups.reduce((v,y)=>v-Math.min(0,y),0));
  const length=bridge?t.metres[bridge.to]-t.metres[bridge.from]:t.length;
  $('meta').textContent=[bridge?t.name:'',t.grade?'G'+t.grade:'接入段',direction[t.dir],
    (bridge?'桥长 ':'本段 ')+distance(length),!bridge?'爬升 '+gain+' m · 下降 '+drop+' m':''].filter(Boolean).join(' · ');
  $('status').textContent=t.provisional?'暂拟线 · 新段走向和分岔点待核实':t.inferred?'推断连接段 · 位置待核实':
    t.pendingName?'上段名称待定 · 分界暂拟':bridge?'桥面高度、宽度和结构按资料估算':
    t.priority?'下行优先':t.also?'与 '+t.also+' 共线':'';
  $('span').hidden=!t.bridges.length;
  $('span').textContent=t.bridges.length>1&&bridge?'下一座桥':'查看桥梁';
  $('detail').hidden=false;
}
function highlight(){
  for(const row of $('list').children)row.classList.toggle('selected',row.dataset.id===selected?.id);
}
function select(t,i=null){
  selected=t;index=i??Math.floor(t.count/2);bridge=null;
  $('panel').classList.remove('open');highlight();updateMeta();routeView();
}
function filter(){
  const q=nameKey($('query').value),g=$('grade').value;
  visible=park.trails.filter(t=>{
    if(g==='bridge'&&!t.bridges.length)return false;
    if(g==='draft'&&!draft(t))return false;
    if(g==='access'&&!t.access&&t.style!=='shared')return false;
    if(Number(g)&&t.grade!==Number(g))return false;
    const alias=t.name==='Super Kanuka'?'Supa Kanuka':t.name==='Gnarleys'?'Gnarlies':'';
    return !q||nameKey([title(t),t.area||'Mākara Peak',alias,t.also||'',t.id,...t.bridges.map(b=>b.title||'')].join(' ')).includes(q);
  }).sort((a,b)=>a.name.localeCompare(b.name,'en')||(a.part||0)-(b.part||0)||b.length-a.length);
  $('count').textContent=visible.length+' / '+park.trails.length+' 段';
  const rows=visible.map(t=>{
    const row=document.createElement('button');row.className='route';row.dataset.id=t.id;
    const badge=document.createElement('i'),body=document.createElement('div'),name=document.createElement('b');
    const meta=document.createElement('small'),len=document.createElement('em');
    badge.style.background=color(t);badge.textContent=t.grade?'G'+t.grade:'—';
    name.textContent=title(t);
    meta.textContent=details(t);
    if(draft(t)||t.pendingName){
      const tag=document.createElement('mark');tag.textContent=t.pendingName?' · 名称待定':t.inferred?' · 推断':' · 暂拟';
      meta.append(tag);
    }
    body.append(name,meta);len.textContent=distance(t.length);
    row.append(badge,body,len);row.title=t.id+' · '+title(t);
    row.onclick=()=>select(t);
    return row;
  });
  $('list').replaceChildren(...rows);
  if(!rows.length)$('list').textContent='没有匹配的分段';
  if(selected&&!visible.includes(selected))overview();
  highlight();schedule();
}

function drawLines(){
  ctx.clearRect(0,0,W,H);screen=[];
  if(!showLines)return;
  ctx.lineJoin='round';ctx.lineCap='round';
  const major=new Set(['985.0','36452.0','1161.0','725.0','730.1','748.0','912.0.11','980.0',
    '1171.0','1457.0','930.0','560.0.48','898.0','570.0','2022.0','1012.0.75','250.0']);
  const areas={'563.0':'Mākara Peak','562.0':'Wrights Hill','1190.0':'Zealandia',
    '1121.0':'Polhill','1330.0':'Skyline Walkway','1336.0':'Mount Kaukau',
    '32041.0':'Old Coach Road','32043.0':'Churton Park'};
  const labels=[],placed=[];
  const order=visible.filter(t=>t!==selected);
  if(selected)order.push(selected);
  for(const t of order){
    const p=new Path2D(),pts=[],pick=t===selected;
    let hit=false;
    for(let i=0;i<t.count;i++){
      const [x,y]=project(point(t,i));pts.push([x,y]);
      if(x>-30&&x<W+30&&y>-30&&y<H+30)hit=true;
      if(!i)p.moveTo(x,y);else p.lineTo(x,y);
    }
    if(!hit)continue;
    screen.push({t,pts});
    const w=pick?4.2:clamp(1.4+H/span*.82,1.5,3.5);
    ctx.globalAlpha=(selected&&!pick) ? .28 : 1;
    ctx.setLineDash(draft(t)?[5,4]:[]);
    ctx.lineWidth=w+1.8;ctx.strokeStyle='#0b211fb3';ctx.stroke(p);
    ctx.lineWidth=w;ctx.strokeStyle=color(t);ctx.stroke(p);ctx.setLineDash([]);
    if(!selected&&areas[t.id]&&visible.length>8){
      labels.unshift({name:areas[t.id],at:pts[Math.floor(t.count*.5)],t});
    }else if(pick||!selected&&((major.has(t.id)&&W>560)||visible.length<8||['730.1','985.0','36452.0','1161.0'].includes(t.id))){
      const i=Math.floor(t.count*.5);
      labels.push({name:title(t)+(draft(t)?' *':''),at:pts[i],t});
    }
    if(pick){
      for(const [i,r,c] of [[0,4.5,'#ccee7e'],[t.count-1,4.5,'#ffad62'],[index,6,'#fff']]){
        const [x,y]=pts[i];ctx.fillStyle=c;ctx.strokeStyle='#0e2a25';ctx.lineWidth=2.25;
        ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();ctx.stroke();
      }
    }
  }
  ctx.globalAlpha=1;
  ctx.font='600 12px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const {name,at:[x,y],t} of labels){
    const w=Math.ceil(ctx.measureText(name).width)+18;
    const a=x-w/2,b=y-33;
    if(a<7||a+w>W-8||b<63||b>H-78||placed.some(p=>a<p.x+p.w+7&&a+w+7>p.x&&Math.abs(b-p.y)<27))continue;
    if(selected&&a<$('detail').offsetWidth+25&&b>H-$('detail').offsetHeight-55)continue;
    placed.push({x:a,y:b,w});
    ctx.fillStyle='#102521e8';ctx.beginPath();ctx.roundRect(a,b,w,22,5);ctx.fill();
    ctx.fillStyle='#fafaf3';ctx.fillText(name,x,b+11);
    ctx.beginPath();ctx.arc(x,y,3.2,0,tau);ctx.fillStyle=color(t);ctx.fill();
    ctx.strokeStyle='#0e241d';ctx.lineWidth=1.7;ctx.stroke();
  }
}
function drawProfile(){
  if(!selected)return;
  const plot=$('profile'),w=plot.clientWidth,h=plot.clientHeight,g=plot.getContext('2d'),t=selected;
  if(w===0||h===0)return;
  plot.width=Math.round(w*dpr);plot.height=Math.round(h*dpr);g.scale(dpr,dpr);
  const ys=Array.from({length:t.count},(_,i)=>t.p[i*3+1]);
  const low=Math.min(...ys),high=Math.max(...ys);
  const X=i=>39+(w-45)*t.metres[i]/t.metres.at(-1);
  const Y=i=>8+(h-16)*(high-ys[i])/Math.max(.05,high-low);
  g.fillStyle='#b8cdc3';g.font='10px monospace';g.textBaseline='middle';
  for(const [v,y] of [[high,8],[low,h-8]]){
    g.fillText(Math.round(v)+' m',0,y);g.strokeStyle='#435a50';
    g.beginPath();g.moveTo(39,y);g.lineTo(w,y);g.stroke();
  }
  const p=new Path2D();p.moveTo(X(0),Y(0));
  for(let i=1;i<t.count;i++)p.lineTo(X(i),Y(i));
  g.strokeStyle=color(t);g.lineWidth=1.75;g.stroke(p);
  p.lineTo(X(t.count-1),h);p.lineTo(X(0),h);p.closePath();g.fillStyle=color(t)+'24';g.fill(p);
  for(const b of t.bridges){
    g.fillStyle='#f0d18b62';g.fillRect(X(b.from),0,Math.max(2,X(b.to)-X(b.from)),h);
  }
  g.fillStyle='#fff';g.fillRect(X(index),0,1,h);
  g.beginPath();g.arc(X(index),Y(index),3.7,0,tau);g.fill();
  $('readout').textContent=distance(t.metres[index])+' / 海拔 '+ys[index].toFixed(1)+' m';
}
$('profile').onclick=e=>{
  if(!selected)return;
  const r=e.currentTarget.getBoundingClientRect();
  const m=clamp((e.clientX-r.left-39)/(r.width-45),0,1)*selected.metres.at(-1);
  index=selected.metres.findIndex(v=>v>=m);
  if(index<0)index=selected.count-1;
  closeup();
};
function reset(){
  topView=false;$('query').value='';$('grade').value='';
  filter();overview();
}
$('query').oninput=filter;$('grade').onchange=filter;
$('query').onkeydown=e=>{if(e.key==='Enter'&&visible.length)select(visible[0])};
$('home').onclick=reset;
$('close').onclick=overview;
$('plan').onclick=()=>{
  topView=true;az=0;tilt=Math.PI/2-.0001;
  if(selected)routeView();else overview();
};
$('swing').onclick=()=>{
  $('query').value='';$('grade').value='';filter();
  const b=park.bridges.find(b=>b.span);
  select(b.trail);bridgeView(b);$('list').querySelector('.selected')?.scrollIntoView({block:'nearest'});
};
$('fit').onclick=routeView;
$('focus').onclick=closeup;
$('span').onclick=()=>{
  const b=selected.bridges;
  const i=b.findIndex(v=>v.way===bridge?.way);
  bridgeView(b[(i+1)%b.length]);
};
$('toggle').onclick=()=>{showLines=!showLines;schedule()};
$('north').onclick=()=>{az=0;schedule()};
$('menu').onclick=()=>$('panel').classList.add('open');
$('hide').onclick=()=>$('panel').classList.remove('open');
function zoom(factor){
  span=clamp(span*factor,5,Math.max(6800,4500*H/W));schedule();
}
$('plus').onclick=()=>zoom(.68);$('minus').onclick=()=>zoom(1/.68);
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-250,250)*.0024))};
canvas.oncontextmenu=e=>e.preventDefault();
function pan(dx,dy){
  const k=span/H;
  target.x-=k*(dx*Math.cos(az)+dy*Math.sin(az)/Math.max(.26,Math.sin(tilt)));
  target.z+=k*(dx*Math.sin(az)-dy*Math.cos(az)/Math.max(.26,Math.sin(tilt)));
  target.x=clamp(target.x,-1300,1300);target.z=clamp(target.z,-1650,1650);
}
const fingers=new Map();
let moved=false,dist=0;
canvas.onpointerdown=e=>{
  if($('panel').classList.contains('open')){$('panel').classList.remove('open');return}
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,[e.clientX,e.clientY]);
  moved=fingers.size>1;dist=0;
};
canvas.onpointermove=e=>{
  const last=fingers.get(e.pointerId);if(!last)return;
  const dx=e.clientX-last[0],dy=e.clientY-last[1];
  dist+=Math.hypot(dx,dy);if(dist>=3)moved=true;
  fingers.set(e.pointerId,[e.clientX,e.clientY]);
  if(fingers.size>=2){
    const other=Array.from(fingers).find(([id])=>id!==e.pointerId)[1];
    zoom(Math.max(5,Math.hypot(last[0]-other[0],last[1]-other[1]))/
      Math.max(5,Math.hypot(e.clientX-other[0],e.clientY-other[1])));
    pan(dx/2,dy/2);
  }else if(e.shiftKey||e.buttons&6)pan(dx,dy);
  else{
    az-=dx*.006;tilt=clamp(tilt+dy*.005,.22,Math.PI/2-.0001);
    topView=tilt>1.56;
  }
  schedule();
};
canvas.onpointercancel=e=>fingers.delete(e.pointerId);
canvas.onpointerup=e=>{
  if(!fingers.delete(e.pointerId)||moved||e.button!==0||!showLines)return;
  const rect=canvas.getBoundingClientRect(),px=e.clientX-rect.left,py=e.clientY-rect.top;
  let best=null,d2=121;
  for(const {t,pts} of screen)for(let i=1;i<pts.length;i++){
    const [x,z]=pts[i-1],dx=pts[i][0]-x,dz=pts[i][1]-z;
    const k=clamp(((px-x)*dx+(py-z)*dz)/(dx*dx+dz*dz||1),0,1);
    const q=(x+dx*k-px)**2+(z+dz*k-py)**2;
    if(q<d2){d2=q;best={t,i:k<.5?i-1:i}}
  }
  if(best){select(best.t,best.i);$('list').querySelector('.selected')?.scrollIntoView({block:'nearest'})}
};
window.onkeydown=e=>{
  if(e.key==='Escape'){
    if($('panel').classList.contains('open'))$('panel').classList.remove('open');
    else reset();
  }
  if(e.target!==canvas)return;
  if(e.key==='+'||e.key==='=')zoom(.68);
  if(e.key==='-')zoom(1/.68);
  if(e.key==='ArrowLeft')az-=.15;
  if(e.key==='ArrowRight')az+=.15;
  if(e.key==='ArrowUp')tilt=Math.min(Math.PI/2-.0001,tilt+.12);
  if(e.key==='ArrowDown')tilt=Math.max(.22,tilt-.12);
  schedule();
};
function size(){
  W=stage.clientWidth;H=stage.clientHeight;
  renderer.setSize(W,H,false);
  overlay.width=Math.round(W*dpr);overlay.height=Math.round(H*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if(mode==='home')overview();
  else if(mode==='route')routeView();
  else if(mode==='focus')closeup();
  else if(mode==='bridge')bridgeView(bridge);
}
function start(){
  $('number').textContent=park.trails.length;
  $('distance').textContent=(park.trails.reduce((v,t)=>v+t.length,0)/1000).toFixed(1);
  $('bridges').textContent=park.bridges.length;
  $('forks').textContent=park.junctions.size;
  for(const [label,c] of [...Object.entries(colors).map(([g,c])=>['G'+g,c]),['共用道','#cbb693'],['暂拟','#ffe2ad']]){
    const item=document.createElement('span'),key=document.createElement('i');
    key.style.borderColor=c;if(label==='暂拟')key.style.borderTopStyle='dashed';
    item.append(key,label);$('legend').appendChild(item);
  }
  landscape();filter();size();window.addEventListener('resize',size);
}
requestAnimationFrame(start);
