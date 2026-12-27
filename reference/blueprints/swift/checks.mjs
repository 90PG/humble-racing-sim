// Review only. Render the factory game assembly against the local reference media.
// node checks.mjs <independent output directory> [directory with before-<id>.json]
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {GameContext,CAR_ORDER,CAR_SHAPES} from '../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../src/js/presentation/three-renderer/car-object.mjs';
import calibration from './calibration.json' with {type:'json'};

const {chromium}=createRequire(import.meta.url)('playwright');
const [, ,output,oldScenes]=process.argv;
if(!output)throw Error('An independent output directory is required.');
const three=readFileSync(new URL('../../../src/vendor/three.js',import.meta.url),'utf8');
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
  assert.ok(faces<=1500);
  const scene=new T.Scene();
  shell.visible=wheelsGroup.visible=true;
  scene.add(shell,wheelsGroup);
  scene.updateMatrixWorld(true);
  return {faces,object:scene.toJSON()};
}

// This function is evaluated in an offline Chromium tab. Crop and camera units
// are CSS pixels. Render all layers at twice the source resolution.
async function review({car,object,faces,previous,images,views}){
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
  const current=studio(object),old=previous&&studio(previous);
  function project(scene,ctx,left,top,w,h,{angle,pitch=0,distance,span,dx=0,dy=0,center=[0,.76,0]},contact=false){
    const a=T.MathUtils.degToRad(angle),p=T.MathUtils.degToRad(pitch);
    const camera=distance
      ?new T.PerspectiveCamera(2*Math.atan(.5*span*h/w/distance)*180/Math.PI,w/h,.05,100)
      :new T.OrthographicCamera(-span/2,span/2,span*h/(2*w),-span*h/(2*w),.05,100);
    camera.position.set(...center).addScaledVector(new T.Vector3(Math.sin(a)*Math.cos(p),Math.sin(p),
      Math.cos(a)*Math.cos(p)),distance||8);
    if(pitch===90)camera.up.set(-1,0,0);
    camera.lookAt(...center);
    camera.setViewOffset(w,h,-dx,-dy,w,h);
    renderer.setSize(w*scale,h*scale);
    renderer.render(scene,camera);
    if(contact){
      // Keep contact shadows out of the measured orthographic layers.
      ctx.save();ctx.translate(left,top);
      ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
      for(const [spread,opacity] of [[9,.17],[3,.24]]){
        ctx.beginPath();
        for(const [x,z] of [[-.79,1.39],[-.79,-1.40],[-.58,-1.65],[.59,-1.65],[.79,-1.4],[.79,1.4],[.58,1.78],[-.56,1.78]]){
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

  // Every before/after pair shares all camera parameters and lighting.
  const board=layer(1740,818,true);
  const label=(str,x,y,size,color='#152939',weight=600)=>{
    board.font=weight+' '+size+'px system-ui, "PingFang SC", sans-serif';
    board.fillStyle=color;board.fillText(str,x,y);
  };
  label('SUZUKI',32,45,20,'#9b273c',800);
  label(car.name+'   /   '+car.code,144,47,31);
  label(car.year+'  日规五门     ·     轴距 2390 mm     ·     车长 '+car.length+' mm',1223,44,18,'#4e606d',500);
  const columns=[['实车照片','同年款'],['调整前',car.oldFaces+' 面'],['调整后',faces+' 面']];
  for(const [i,[name,desc]] of columns.entries()){
    const x=25+572*i;
    board.fillStyle=i===2?'#e2f4f1':'#edf1f5';board.fillRect(x,73,546,48);
    label(name,x+16,105,22,i===2?'#076d65':'#213747');
    label(desc,x+430,104,18,'#51646f',500);
  }
  let haveOld=true;
  for(const [name,w,h,top] of [['front',555,359,123],['rear',450,225,483]]){
    const photo=assets['photo-'+name];
    const now=layer(w,h);
    project(current,now,0,0,w,h,car[name],true);
    save('model-'+name,now);
    let prior=assets['previous-'+name];
    if(old){
      const c=layer(w,h);project(old,c,0,0,w,h,car[name],true);
      prior=c.canvas;save('model-previous-'+name,c);
    }
    if(!prior)haveOld=false;
    for(const [i,img] of [photo,prior,now.canvas].entries()){
      if(!img)continue;
      const ratio=546/w,source=i?scale:1;
      // The right half of the Suzuki launch plate only shows the interior.
      board.drawImage(img,0,0,w*source,h*source,25+572*i,top,w*ratio,h*ratio);
    }
  }
  board.fillStyle='#dfe6ea';board.fillRect(25,471,1690,1);board.fillRect(25,774,1690,1);
  label('前斜照来自铃木数字档案，后斜照来自 Goo-net。机位按轮心和轮胎尺寸估算，前后两版模型使用相同的投影。',31,803,16,'#4e606d',450);
  label('面数为原厂车身，不含轮组。',1490,803,15,'#4e606d',450);
  if(haveOld)save('model-comparison',board);

  const assembly=layer(1510,950),drawing=layer(1510,950,true);
  for(const [name,x,y,angle,pitch] of [['front',0,0,0,0],['rear',0,475,180,0],
    ['side',540,0,90,0],['top',535,425,0,90]]){
    const {origin:[cx,cy],crop:[,,w,h],mm,px}=views[name];
    const img=assets[name];
    if(img.width!==w||img.height!==h)throw Error('Unexpected crop for '+name);
    drawing.drawImage(img,x,y,w,h);
    project(current,assembly,x,y,w,h,{angle,pitch,span:w*mm/px/1000,center:[0,0,0],dx:cx-w/2,dy:cy-h/2});
  }
  save('model-orthographic',assembly);
  const overlay=layer(1510,950,true);
  overlay.drawImage(drawing.canvas,0,0,1510,950);
  overlay.globalAlpha=.56;overlay.drawImage(assembly.canvas,0,0,1510,950);
  save('model-overlay',overlay);
  const details=layer(1520,870,true);
  for(const [x,y,angle,pitch,span,center] of [
    [0,0,23,8,2.49,[0,.557,1.58]], [760,0,157,8,2.49,[0,.626,-1.43]],
    [0,435,54,12,2.04,[.61,.558,1.27]], [760,435,-150,4,1.99,[-.2,.41,-1.52]]
  ])project(current,details,x,y,760,435,{angle,pitch,span,center,distance:5.6});
  save('model-details',details);
  renderer.dispose();
  return files;
}

const browser=await chromium.launch({channel:process.env.CHROME?undefined:'chrome',executablePath:process.env.CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  for(const car of calibration.models){
    const base=new URL('../Suzuki-Swift-'+car.code+'/',import.meta.url);
    const folder=join(output,car.code);
    mkdirSync(folder,{recursive:true});
    const images={};
    function file(name,path){
      const mime=path.endsWith('png')?'png':'jpeg';
      images[name]='data:image/'+mime+';base64,'+readFileSync(new URL(path,base)).toString('base64');
    }
    for(const key of Object.keys(calibration.views))file(key,key+'.png');
    file('photo-front','photos/launch-'+car.year+'.jpg');
    file('photo-rear','photos/rear-'+car.year+'.jpg');
    for(const key of ['front','rear']){
      const path='checks/model-previous-'+key+'.png';
      if(!oldScenes&&existsSync(new URL(path,base)))file('previous-'+key,path);
    }
    const previous=oldScenes?JSON.parse(readFileSync(join(oldScenes,'before-'+car.id+'.json'),'utf8')):null;
    const page=await browser.newPage({offline:true});
    await page.addScriptTag({content:three});
    const stock=assemble(car);
    const files=await page.evaluate(review,{car,...stock,previous,images,views:calibration.views});
    for(const [name,data] of Object.entries(files))writeFileSync(join(folder,name+'.png'),Buffer.from(data,'base64'));
    console.log(car.code,stock.faces,'faces,',Object.keys(files).length,'review layers');
    await page.close();
  }
}finally{
  await browser.close();
}
