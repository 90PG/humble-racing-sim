// Project the same geometry, wheel assemblies and materials used by the driver.
import {GameContext,CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';
import {CAR_SHAPES} from '../../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs';

const T=window.THREE,id='787b';
bindThree(T);
const game=new GameContext(),scene=game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const options=CAR_SPECS[id].paintOptions;
let paint=options[0].hex;
const car=createCarObject({game,CAR_ORDER,CAR_SPECS,settings:game.settings,resetPowertrain,
  carColorOf:(_,part)=>part==='rim'?CAR_SHAPES[id].rimColor:paint,
  contactShadow:()=>new T.Texture()}).makeCar(id,true);
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
scene.add(new T.HemisphereLight(0xf3f9ff,0xb9c3ce,1.82));
const lamps=[];
for(const [x,y,z,power,color] of [[5,8,3,2.23,0xfff5e7],[-4,4,-5,1.15,0xdbeaff],[1,0,-6,.5,0xffffff]]){
  const light=new T.DirectionalLight(color,power);
  light.position.set(x,y,z);
  lamps.push(light);
  scene.add(light);
}
scene.updateMatrixWorld(true);
const points=[];
for(const part of [car.models[id].shell,car.models[id].wheelsGroup]){
  part.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++)
      points.push(new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld));
  });
}
function canvas(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
}
function render(ctx,camera,index,x,y,w,h,opacity=1){
  paint=options[index].hex;
  car.setColor(id);
  renderer.setSize(w,h);
  renderer.render(scene,camera);
  ctx.save();
  ctx.globalAlpha=opacity;
  ctx.drawImage(renderer.domElement,x,y);
  ctx.restore();
}
function portrait(ctx,index,eye,x,y,w,h){
  const camera=new T.PerspectiveCamera(28,w/h,.1,60);
  camera.position.set(...eye);
  camera.lookAt(0,.49,-.1);
  camera.updateMatrixWorld(true);
  // Fit vertices rather than the corners of an axis-aligned box.
  const box=new T.Box3(),v=new T.Vector3();
  for(const p of points)box.expandByPoint(v.copy(p).project(camera));
  const span=box.getSize(new T.Vector3()),centre=box.getCenter(new T.Vector3());
  camera.zoom=Math.min(1.79/span.x,1.63/span.y);
  camera.setViewOffset(w,h,centre.x*camera.zoom*w/2,-centre.y*camera.zoom*h/2,w,h);
  ctx.save();
  ctx.translate(x,y);
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
  const light=ctx.createRadialGradient(w*.52,h*.49,0,w*.52,h*.52,w*.67);
  light.addColorStop(0,'#485968');light.addColorStop(.67,'#24323f');light.addColorStop(1,'#131f2c');
  ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
  // Contact patch projected onto the same ground plane.
  for(const [blur,opacity] of [[.032,.62],[.009,.54]]){
    ctx.filter='blur('+Math.round(blur*w)+'px)';
    ctx.fillStyle='rgba(0,0,0,'+opacity+')';
    ctx.beginPath();
    for(const [px,pz] of [[-.45,2.26],[-.95,2],[-.95,-1.79],[.95,-1.79],[.95,2],[.45,2.26]]){
      v.set(px,0,pz).project(camera);
      ctx.lineTo(w*.5*(1+v.x),h*.5*(1-v.y));
    }
    ctx.closePath();ctx.fill();
  }
  ctx.filter='none';
  render(ctx,camera,index,0,0,w,h);
  ctx.restore();
}
async function reference(file){
  const image=new Image();
  image.src=window.referenceRoot+'/'+file;
  await image.decode();
  return image;
}

async function overlays(){
  const ctx=canvas(1480,1416);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1480,1416);
  for(const [name,eye,ox,oy,ppm,x,y] of [
    ['side',[10,0,0],349.5,166,395/2.662,16,8],
    ['top',[0,10,0],348,158,704/4.782,15,367],
    ['front',[0,0,10],154.5,163,290/1.994,50,1031],
    ['rear',[0,0,-10],158,164,290/1.994,798,1031]
  ]){
    const ref=await reference(name+'.png'),w=ref.width,h=ref.height;
    const cam=new T.OrthographicCamera(-ox/ppm,(w-ox)/ppm,oy/ppm,(oy-h)/ppm,.1,30);
    if(name==='top')cam.up.set(-1,0,0);
    cam.position.set(...eye);cam.lookAt(0,0,0);
    ctx.drawImage(ref,x,y,2*w,2*h);
    render(ctx,cam,0,x,y,2*w,2*h,.49);
  }
  return ctx;
}
async function comparison(){
  const ctx=canvas(1800,1600);
  let y=0;
  for(const [photo,index,eye,height] of [
    ['front-55',0,[-5.60,2.30,5.50],554],
    ['rear-55',0,[2.50,1.46,-4.65],582],
    ['track-18',1,[-7.80,1.72,3.68],464]
  ]){
    const ref=await reference('photos/'+photo+'.jpg');
    const k=Math.min(900/ref.width,height/ref.height);
    ctx.fillStyle='#152431';
    ctx.fillRect(0,y,900,height);
    ctx.drawImage(ref,(900-ref.width*k)/2,y+(height-ref.height*k)/2,ref.width*k,ref.height*k);
    portrait(ctx,index,eye,900,y,900,height);
    y+=height;
  }
  return ctx;
}
function inspections(){
  const w=920,h=438,ctx=canvas(2*w+4,2*h+4);
  const key=lamps[0],home=key.position.clone();
  ctx.fillStyle='#14212c';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
  for(const i of [0,1]){
    const sign=i?1:-1;
    key.position.set(sign*6,3.3,-4);
    portrait(ctx,0,[sign*3.8,1.21,-5.43],i*(w+4),0,w,h);
    key.position.set(-sign*6,2.9,4);
    portrait(ctx,1,[sign*3.8,1.21,5.43],i*(w+4),h+4,w,h);
  }
  key.position.copy(home);
  return ctx;
}
// Check rendered pixels so a broken shader hook cannot pass on metadata alone.
function checkWrap(ctx,x,w,h,index){
  const pixels=ctx.getImageData(x,0,w,h).data;
  let orange=0,green=0,white=0,blue=0;
  for(let p=0;p<pixels.length;p+=4){
    const r=pixels[p],g=pixels[p+1],b=pixels[p+2];
    if(r>120&&r>1.65*g&&g>b*1.8)orange++;
    if(g>58&&g>1.7*r&&g>1.4*b)green++;
    if(Math.min(r,g,b)>175&&Math.max(r,g,b)-Math.min(r,g,b)<35)white++;
    if(b>110&&b>2.2*r&&b>1.45*g)blue++;
  }
  const areas=index?[white,blue]:[orange,green];
  if(Math.min(...areas)<w*h*.009)throw Error(options[index].id+' missing body colour '+areas);
}
window.check787=async name=>{
  let ctx;
  if(name==='overlay')ctx=await overlays();
  else if(name==='comparison')ctx=await comparison();
  else if(name==='details')ctx=inspections();
  else{
    const w=1100,h=615;
    ctx=canvas(w*2+4,h*2+4);
    ctx.fillStyle='#14212c';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
    for(const i of [0,1]){
      portrait(ctx,i,[-5.35,2.81,6.32],i*(w+4),0,w,h);
      checkWrap(ctx,i*(w+4),w,h,i);
      portrait(ctx,i,[4.6,4.55,-6.55],i*(w+4),h+4,w,h);
    }
  }
  return ctx.canvas.toDataURL('image/png').split(',')[1];
};
