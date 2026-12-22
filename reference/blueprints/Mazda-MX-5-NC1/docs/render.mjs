// Render the stock game assemblies with a common set of cameras and garage lights.
// node render.mjs <output> [project-root] [--orbit|--quarter|--bonnet] with Playwright on NODE_PATH.
// Pass a pre-rebuild project root for the 'before' views.
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const folder=fileURLToPath(new URL('./',import.meta.url));
const [output,project]=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const out=resolve(output),root=resolve(project??join(folder,'../../../..'));
const cameras=existsSync(join(folder,'cameras.json'))?JSON.parse(readFileSync(join(folder,'cameras.json'))):{};
mkdirSync(out,{recursive:true});
function studio({GameContext,CAR_SHAPES,CAR_ORDER,bindThree,createCarObject,trafficMeshes}){
  const T=window.THREE,rad=Math.PI/180;
  bindThree(T);
  const game=new GameContext(),settings=game.settings;
  game.scene=new T.Scene();
  const {CAR_SPECS,resetPowertrain}=game.simulation;
  const {makeCar}=createCarObject({game,settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:(type,part)=>part==='rim'?CAR_SHAPES[type].rimColor:CAR_SPECS[type].paintColor,
    contactShadow:()=>new T.Texture()});
  const scene=new T.Scene(),renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  scene.add(new T.HemisphereLight(0xe6f3ff,0xcac4b5,1.65));
  const lights=[[5,7,3,2.4],[2,3,-5,1.6],[-3,3,2,1]].map(([x,y,z,p])=>{
    const light=new T.DirectionalLight(0xfff6e7,p);
    light.position.set(x,y,z);
    scene.add(light);
    return light;
  });
  let stock,group,fleet;
  window.stock=id=>{
    if(!CAR_ORDER.includes(id))return null;
    fleet?.dispose();
    fleet=null;
    if(group)scene.remove(group);
    group=new T.Group();
    const car=makeCar(id,true);
    stock=car.models[id];
    stock.driver.group.visible=false;
    stock.shell.visible=true;
    const parts={};
    stock.shell.traverseVisible(o=>{
      if(!o.isMesh)return;
      const g=o.geometry,tag=o.name||(o.material===stock.paint?'paint':o.material===car.tail?'tail':
        o.material===stock.shell.userData.headlamps.head?'head':o.material.color.getHexString());
      parts[tag]=(parts[tag]||0)+(g.index??g.attributes.position).count/3;
    });
    group.add(stock.shell);
    for(const wheel of stock.wheels){
      const p=wheel.pivot;
      p.position.set(p.position.x,wheel.radius,wheel.z);
      p.rotation.set(0,0,0);
      for(const c of p.children)if(c.isGroup)c.rotation.set(0,0,0);
      group.add(p);
    }
    scene.add(group);
    return {id,triangles:Object.values(parts).reduce((n,x)=>n+x,0),parts};
  };
  window.traffic=id=>{
    scene.remove(group);
    group=new T.Group();
    scene.add(group);
    stock.driver.group.visible=true;
    fleet=trafficMeshes({T,scene:group,models:{[id]:stock},shapes:CAR_SHAPES,capacity:1,
      shadow:new T.Texture(),ground:()=>0});
    const row={x:0,y:0,z:0,type:id,fx:0,fz:1,pitch:0,yaw:0,style:0,edge:{from:0},halfWidth:.86,halfLength:2.05};
    fleet.render([row],row,0,0);
    for(const m of fleet.meshes)m.visible=m.count>0&&m.name.startsWith('Traffic '+id+' ');
  };
  window.draw=({yaw=0,pitch=0,roll=0,w=940,h=470,d=7.8,s=203,u=w/2,v=h*.51,angle,paint=0xb9c6d0,ortho=false})=>{
    const y=yaw*rad,p=pitch*rad,a=roll*rad;
    const eye=new T.Vector3(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p));
    const right=new T.Vector3(Math.cos(y),0,-Math.sin(y)),up=eye.clone().cross(right);
    const x=right.clone().multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
    const top=up.multiplyScalar(Math.cos(a)).addScaledVector(right,-Math.sin(a));
    const camera=ortho?new T.OrthographicCamera(-u/s,(w-u)/s,v/s,(v-h)/s,.05,80):
      new T.PerspectiveCamera(2*Math.atan(h/(2*d*s))/rad,w/h,.05,80);
    camera.position.set(0,.62,0).addScaledVector(eye,d);
    camera.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,top,eye));
    if(!ortho)camera.setViewOffset(w,h,w/2-u,h/2-v,w,h);
    stock.paint.color.setHex(paint);
    if(angle==null)lights[0].position.set(5,7,3);
    else lights[0].position.set(7*Math.cos(angle),4,7*Math.sin(angle));
    renderer.setSize(w,h);
    renderer.render(scene,camera);
    if(fleet)window.trafficCalls=renderer.info.render.calls;
    return renderer.domElement.toDataURL('image/png').split(',')[1];
  };
}
const code=[
  "import {GameContext,CAR_SHAPES,CAR_ORDER,trafficMeshes} from './src/js/application/runtime.mjs';",
  "import {bindThree} from './src/js/presentation/three-renderer/three-context.mjs';",
  "import {createCarObject} from './src/js/presentation/three-renderer/car-object.mjs';",
  '('+studio.toString()+')({GameContext,CAR_SHAPES,CAR_ORDER,bindThree,createCarObject,trafficMeshes});'
].join('\n');
const bundle=buildSync({stdin:{contents:code,resolveDir:root},bundle:true,write:false,platform:'browser'});
const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--use-angle=metal','--enable-gpu']
});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e));
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
  await page.addScriptTag({content:readFileSync(join(root,'src/vendor/three.js'),'utf8')});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  for(const [n,id] of ['nc1','nc2','nc'].entries()){
    const stats=await page.evaluate(id=>window.stock(id),id);
    if(!stats)continue;
    console.log(stats);
    const write=async (name,cam)=>{
      const data=await page.evaluate(c=>window.draw(c),cam);
      writeFileSync(join(out,'nc'+(n+1)+'-'+name+'.png'),Buffer.from(data,'base64'));
    };
    const paint=[0x658cb5,0xf2b524,0xc12f39][n];
    async function bonnet(){
      // Four times the traffic sheet's resolution, identical lens and lights.
      await write('bonnet',{yaw:0,pitch:3,w:1640,h:508,s:172*4,v:(232-140)*4});
      await write('bonnet-high',{yaw:32,pitch:19,w:1460,h:660,s:585,u:1110,v:166});
    }
    if(process.argv.includes('--bonnet')){
      await page.evaluate(id=>window.traffic(id),id);
      await bonnet();
      continue;
    }
    // Same perspective as the moving-light sheet. Render the corner at
    // four times the sample density without moving the camera.
    if(process.argv.includes('--quarter')||process.argv.includes('--orbit')){
      for(const [index,angle] of [0,2.3,4.4].entries()){
        for(const sign of [-1,1]){
          await write('quarter'+(sign<0?'R':'L')+index,{
            yaw:sign*130,pitch:14,w:1280,h:868,s:164*4,u:sign<0?1180:100,v:92,angle
          });
        }
      }
      if(process.argv.includes('--quarter'))continue;
    }
    for(const [name,yaw,pitch,w,s] of [['front',0,0,620,280],['rear',180,0,620,280],['side',90,0,940,216],
        ['left',42,12,940,185],['right',-50,9,940,185],['back',139,10,940,177],['other',-135,19,940,157],
        ['high',44,34,940,141],['low',-24,4,800,197],['facing',26,7,940,211],['behind',151,6,940,195],
        ['garage',36.715,9.167,940,213],['flank',69.374,9.167,940,199],['garageback',138.701,12.605,940,202]]){
      const ortho=['front','rear','side','garage','flank','garageback'].includes(name);
      const cam={yaw,pitch,w,s,ortho,v:ortho?239:213};
      await write(name,cam);
      if(['front','left','back','side','facing','behind'].includes(name)){
        await write('colour-'+name,{...cam,paint});
      }
    }
    if(process.argv.includes('--orbit')){
      // Fixed focal length, exposure and camera height. Each frame re-renders the assembly.
      for(let i=0;i<72;i++)await write('orbit-'+i,{yaw:5*i,pitch:10,d:8.4,w:1260,h:600,s:250.5,v:294});
    }
    for(const [index,angle] of [0,2.3,4.4].entries()){
      await write('light'+index,{yaw:55,pitch:16,s:172,v:213,angle});
      await write('tail'+index,{yaw:-130,pitch:14,s:164,v:213,angle});
    }
    for(const [name,cam] of Object.entries(cameras[n+1]??{}))await write('photo-'+name,cam);
    if(process.argv.includes('--orbit')){
      await page.evaluate(id=>window.traffic(id),id);
      await bonnet();
      for(const [name,yaw,pitch] of [['front',0,3],['left',39,10],['flank',73,2],['back',138,12],['behind',180,7]]){
        await write('traffic-'+name,{yaw,pitch,w:850,s:172,v:232});
        console.log(id,name,'traffic draw calls',await page.evaluate(()=>window.trafficCalls));
      }
    }
  }
}finally{await browser.close()}
