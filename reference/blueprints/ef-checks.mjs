// Offline factory assembly check. Run node reference/blueprints/ef-checks.mjs OUT with Playwright.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {GameContext,CAR_ORDER,CAR_SHAPES} from '../../src/js/application/runtime.mjs';
import {bindThree} from '../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../src/js/presentation/three-renderer/car-object.mjs';


const {chromium}=createRequire(import.meta.url)('playwright');
const [, ,output]=process.argv;
if(!output)throw Error('An independent output directory is required.');
const three=readFileSync(new URL('../../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,key)=>CAR_SHAPES[id][key+'Color']??CAR_SPECS[id].paintColor,contactShadow:()=>new T.Texture()});

function assemble(car){
  const player=makeCar(car.id,true);
  const {shell,wheelsGroup,paint,roof}=player.models[car.id];
  let faces=0;
  shell.traverse(p=>{
    if(!p.geometry)return;
    if(p.material===paint||p.material===roof)p.userData.tag='paint';
    faces+=(p.geometry.index??p.geometry.attributes.position).count/3;
  });
  const {xyz,glassNormals,...parts}=CAR_SHAPES[car.id].mesh;
  assert.equal(faces,Object.values(parts).reduce((s,a)=>s+a.length/3,0));
  assert.ok(faces<=600);
  const scene=new T.Scene();
  shell.visible=wheelsGroup.visible=true;
  scene.add(shell,wheelsGroup);
  scene.updateMatrixWorld(true);
  return {faces,object:scene.toJSON()};
}

// This function is evaluated in an offline Chromium tab. Crop and camera units
// are CSS pixels. Render all layers at twice the source resolution.
async function review({car,object,images,views,cameras}){
  const T=window.THREE,scale=2,files={};
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.outputColorSpace=T.SRGBColorSpace;
  const layer=(w,h,white=false)=>{
    const canvas=document.createElement('canvas');
    canvas.width=w*scale;canvas.height=h*scale;
    const ctx=canvas.getContext('2d');
    ctx.scale(scale,scale);ctx.imageSmoothingQuality='high';
    if(white){ctx.fillStyle='white';ctx.fillRect(0,0,w,h)}
    return ctx;
  };
  const save=(name,c)=>{files[name]=c.canvas.toDataURL().split(',')[1]};
  const assets={};
  for(const [name,src] of Object.entries(images)){
    const img=new Image();img.src=src;await img.decode();assets[name]=img;
  }
  function studio(obj){
    const scene=new T.ObjectLoader().parse(obj);
    scene.traverse(p=>{
      if(p.material?.map){p.material.map=null;p.material.color.set(0x20242a)}
      if(['paint','roof'].includes(p.userData.tag))p.material.color.set(car.paint);
    });
    // Same lights as the car selector. The wheel snapshots use the shared
    // tyre rubber colour because the offscreen loader has no tread canvas.
    scene.add(new T.HemisphereLight(0xe6f3ff,0xcac4b5,1.65));
    for(const [x,y,z,k] of [[5,7,3,2.4],[2,3,-5,1.6],[-3,3,2,1]]){
      const lamp=new T.DirectionalLight(0xfff6e7,k);
      lamp.position.set(x,y,z);scene.add(lamp);
    }
    return scene;
  }
  const current=studio(object);
  function project(scene,ctx,left,top,w,h,{angle,pitch=0,distance,span,dx=0,dy=0,center=[0,.76,0],roll=0,tx=0,ty=0},contact=false){
    const a=T.MathUtils.degToRad(angle),p=T.MathUtils.degToRad(pitch);
    const camera=distance
      ?new T.PerspectiveCamera(2*Math.atan(.5*span*h/w/distance)*180/Math.PI,w/h,.05,100)
      :new T.OrthographicCamera(-span/2,span/2,span*h/(2*w),-span*h/(2*w),.05,100);
    camera.position.set(...center).addScaledVector(new T.Vector3(Math.sin(a)*Math.cos(p),Math.sin(p),
      Math.cos(a)*Math.cos(p)),distance||8);
    if(pitch===90)camera.up.set(-1,0,0);
    camera.lookAt(...center);
    camera.rotateZ(T.MathUtils.degToRad(roll));
    camera.translateX(tx);camera.translateY(ty);
    camera.setViewOffset(w,h,-dx,-dy,w,h);
    renderer.setSize(w*scale,h*scale);
    renderer.render(scene,camera);
    if(contact){
      // Keep contact shadows out of the measured orthographic layers.
      ctx.save();ctx.translate(left,top);
      ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
      for(const [spread,opacity] of [[9,.17],[3,.24]]){
        ctx.beginPath();
        for(const [x,z] of [[-.79,1.24],[-.79,-1.24],[-.58,-1.64],[.59,-1.64],[.79,-1.24],[.79,1.24],[.58,1.76],[-.56,1.76]]){
          const pos=new T.Vector3(x,0,z).project(camera);
          ctx.lineTo(w*(1+pos.x)/2,h*(1-pos.y)/2);
        }
        ctx.closePath();ctx.filter='blur('+spread*scale+'px)';
        ctx.fillStyle='rgba(19,28,38,'+opacity+')';ctx.fill();
      }
      ctx.restore();
    }
    ctx.drawImage(renderer.domElement,left,top,w,h);
  }

  function poseCamera({pose,size:[w,h]}){
    const [angle,pitch,roll,u,v,d,f]=pose,distance=d/1000;
    return {angle,pitch,roll,distance,span:w*distance/f,
      center:[0,.65,0],tx:(w/2-u)*distance/f,ty:(v-h/2)*distance/f};
  }
  const photos=layer(1280,720,true),details=layer(1280,680,true);
  for(const [i,name] of ['front','rear'].entries()){
    const view=layer(640,480);
    project(current,view,0,0,640,480,poseCamera(cameras[name+'-quarter-1989.jpg']),true);
    photos.drawImage(assets['photo-'+name],0,60,640,360,0,360*i,640,360);
    photos.drawImage(view.canvas,0,60*scale,640*scale,360*scale,640,360*i,640,360);
  }
  save('model-photo',photos);
  for(const [i,angle] of [35,-35,145,-145].entries()){
    project(current,details,i%2*640,Math.floor(i/2)*340,640,340,
      {angle,pitch:i%2?6:14,span:4.93,center:[0,.67,0],distance:8},true);
    current.children.filter(c=>c.isDirectionalLight).forEach(c=>c.position.x*=-1);
  }
  save('model-quarters',details);
  for(const [name,angle,pitch] of [['front',0,0],['rear',180,0],['side',90,0],['top',0,90]]){
    const img=assets[name], [u,v,ppm]=views[name], k=2;
    const pad=24,w=img.width*k+2*pad,h=img.height*k+2*pad;
    const canvas=layer(w,h),overlay=layer(w,h,true);
    project(current,canvas,0,0,w,h,{angle,pitch,span:w/k/ppm,
      center:[0,0,0],dx:k*u+pad-w/2,dy:k*v+pad-h/2});
    save('model-'+name,canvas);
    overlay.drawImage(img,pad,pad,w-2*pad,h-2*pad);
    overlay.globalAlpha=.46;
    overlay.drawImage(canvas.canvas,0,0,w,h);
    save('model-overlay-'+name,overlay);
  }
  // The registered layers retain the whole photograph's framing. Translate
  // the camera in its sensor plane, keeping a centred pinhole and square pixels.
  for(const [name,camera] of Object.entries(cameras)){
    const [w,h]=camera.size;
    const code=name.includes('-red')?'R72P':name.includes('quarter')||name.includes('-glass')?'NH526M':'NH512Z';
    const color=car.colors.find(c=>c.code===code);
    current.traverse(p=>{if(p.userData.tag==='paint')p.material.color.set(color.hex)});
    const view=layer(w,h);
    project(current,view,0,0,w,h,poseCamera(camera));
    const native=layer(w/scale,h/scale);
    native.drawImage(view.canvas,0,0,w/scale,h/scale);
    save('model-fit-'+name.split('.')[0],native);
  }
  const W=1140,H=80+car.colors.length*292;
  const ctx=layer(W,H);
  ctx.fillStyle='#eef0f2';ctx.fillRect(0,0,W,H);
  function label(x,y,msg,size,bold=false,color='#1b2430'){
    ctx.font=(bold?'600 ':'400 ')+size+'px "Helvetica Neue","PingFang SC",sans-serif';
    ctx.fillStyle=color;ctx.fillText(msg,x,y);
  }
  label(28,48,car.name.toUpperCase()+' SiR',26,true);
  label(163,48,car.id.toUpperCase(),26,true,'#9a252c');
  ctx.textAlign='center';
  label(363,48,'正后方',18,true);
  label(850,48,'后斜 35°',18,true);ctx.textAlign='left';
  for(const [i,paint] of car.colors.entries()){
    current.traverse(p=>{if(p.userData.tag==='paint') p.material.color.set(paint.hex)});
    const y=76+i*292;
    ctx.fillStyle='#cbd0d5';ctx.fillRect(28,y,1084,1);
    ctx.fillStyle=paint.hex;ctx.fillRect(28,y+104,40,16);ctx.strokeStyle='#0002';ctx.strokeRect(28,y+104,40,16);
    label(28,y+153,paint.name.zh,20,true);label(28,y+180,paint.code,15,false,'#586673');
    project(current,ctx,163,y+1,400,290,{angle:180,pitch:0,span:2.22,center:[0,.67,0]},true);
    project(current,ctx,564,y+1,572,290,{angle:145,pitch:8,span:4.62,distance:8.5,center:[0,.68,0]},true);
  }
  save('model-rear-colors',ctx);
  renderer.dispose();
  return files;
}

const browser=await chromium.launch({channel:process.env.CHROME?undefined:'chrome',executablePath:process.env.CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  for(const car of [
    {id:'ef8',name:'CR-X',checkCode:'R72P'},
    {id:'ef9',name:'Civic',checkCode:'NH537M'}
  ]){
    const code=car.id.toUpperCase(),base=new URL('./Honda-'+car.name+'-'+code+'/',import.meta.url);
    car.colors=CAR_SPECS[car.id].paintOptions;
    car.paint=car.colors.find(p=>p.code===car.checkCode).hex;
    const folder=join(output,code);
    mkdirSync(folder,{recursive:true});
    const {images:views}=JSON.parse(readFileSync(new URL('docs/'+code+'-meta.json',base)));
    const {photos:cameras}=JSON.parse(readFileSync(new URL('docs/'+code+'-poses.json',base)));
    const images={};
    function file(name,path){
      const mime=path.endsWith('png')?'png':'jpeg';
      images[name]='data:image/'+mime+';base64,'+readFileSync(new URL(path,base)).toString('base64');
    }
    for(const key of Object.keys(views))file(key,key+'.png');
    for(const key of ['front','rear'])file('photo-'+key,'photos/'+key+'-quarter-1989.jpg');
    const page=await browser.newPage({offline:true});
    await page.addScriptTag({content:three});
    const stock=assemble(car);
    const files=await page.evaluate(review,{car,...stock,images,views,cameras});
    for(const [name,data] of Object.entries(files))writeFileSync(join(folder,name+'.png'),Buffer.from(data,'base64'));
    console.log(code,stock.faces,'triangles');
    await page.close();
  }
}finally{
  await browser.close();
}
