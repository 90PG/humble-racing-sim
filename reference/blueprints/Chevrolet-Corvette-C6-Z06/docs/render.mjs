// Run with Node from the repository. The optional second path selects a prior
// checkout so both meshes can be rendered with exactly the same cameras.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
import {turntable} from './orbit.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve(process.argv[3]??fileURLToPath(new URL('../../../../',import.meta.url)));
const output=resolve(process.argv[2]);
const photos=JSON.parse(readFileSync(new URL('cameras.json',import.meta.url)));
mkdirSync(output,{recursive:true});

// Browser code. Use the car's own materials, normals, factory paint and wheels.
// The hemisphere and three directional lights match 541-wheel-garage.js.
function mount({GameContext,CAR_SHAPES,CAR_ORDER,bindThree,createCarObject}){
  const T=window.THREE,id='c6z06',rad=Math.PI/180;
  bindThree(T);
  const game=new GameContext(),settings=game.settings;
  const {CAR_SPECS,resetPowertrain}=game.simulation;
  game.scene=new T.Scene();
  const {makeCar}=createCarObject({game,settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:(type,part)=>part==='rim'?CAR_SHAPES[type].rimColor:CAR_SPECS[type].paintColor,
    contactShadow:()=>new T.Texture()});
  const car=makeCar(id,true),model=car.models[id];
  const scene=new T.Scene(),carriage=new T.Group(),shell=model.shell.clone();
  shell.visible=true;
  carriage.add(shell);
  for(const w of model.wheels){
    const pivot=w.pivot.clone();
    pivot.position.set(w.pivot.position.x,w.radius,w.z);
    pivot.rotation.set(0,0,0);
    for(const child of pivot.children)if(child.isGroup)child.rotation.set(0,0,0);
    carriage.add(pivot);
  }
  scene.add(carriage,new T.HemisphereLight(0xe6f3ff,0xcac4b5,1.65));
  const lights=[[5,7,3,2.4],[2,3,-5,1.6],[-3,3,2,1]].map(([x,y,z,power])=>{
    const sun=new T.DirectionalLight(0xfff6e7,power);
    sun.position.set(x,y,z);
    scene.add(sun);
    return sun;
  });
  const renderer=antialias=>new T.WebGLRenderer({antialias,alpha:true,preserveDrawingBuffer:true});
  const full=renderer(true),flat=renderer(false);
  window.orbit=({count,nose})=>{window.shot=turntable(T,scene,carriage,full,count,nose)};
  // A second depth-tested pass records the outlines of visible parts only.
  const masks=new T.Scene(),clone=carriage.clone();
  masks.add(clone);
  const colors=new Map();
  for(const [i,group] of clone.children.entries())group.traverse(m=>{
    if(!m.isMesh)return;
    const mat=m.material;
    // Tag the leading strip separately in the measurement pass. Both
    // versions have a painted lower edge above a vertical strip. The
    // deflector further back can be visible below it in the same column.
    const trim=!i&&m.geometry===shell.children[1].geometry;
    if(trim){
      const g=m.geometry=m.geometry.clone(),p=g.attributes.position;
      const colors=new Float32Array(3*p.count).fill(1);
      if(g.index)throw new Error('Expected non-indexed C6 trim');
      for(let j=0;j<p.count;j+=3){
        const y=[p.getY(j),p.getY(j+1),p.getY(j+2)];
        const bottom=Math.min(...y),top=Math.max(...y);
        if(Math.min(p.getZ(j),p.getZ(j+1),p.getZ(j+2))>1.65&&
           bottom>.135&&bottom<.175&&top>.18&&top<.21){
          for(let k=0;k<3;k++)colors[3*(j+k)+1]=0;
        }
      }
      g.setAttribute('color',new T.BufferAttribute(colors,3));
    }
    // Read the same UVs as the real trim. Mark only the four bright
    // exhaust rings as metal, even where a wheel or valance occludes them.
    if(!i&&mat.map?.isDataTexture&&m.geometry.attributes.uv){
      const {data,width,height}=mat.map.image;
      const ids=new Uint8Array(data.length);
      for(let j=0;j<data.length;j+=4){
        const rgb=(data[j]<<16)|(data[j+1]<<8)|data[j+2];
        const gray=rgb===0x06090c?85:136;
        ids.set(rgb===0xedf1f5?[0,0,255,255]:[gray,gray,gray,255],j);
      }
      const map=new T.DataTexture(ids,width,height);
      map.colorSpace=T.SRGBColorSpace;
      map.needsUpdate=true;
      m.material=new T.MeshBasicMaterial({map,toneMapped:false,vertexColors:trim});
      return;
    }
    const metal=[0xedf1f5,0x939ea5].includes(mat.color?.getHex());
    const color=i?(mat===model.rim?0x707070:0x404040):mat===model.paint||mat===model.roof?0xffffff:
      mat===model.shell.userData.headlamps.head?0xffff00:mat===car.tail?0xff0000:
      mat.roughness===.19?0x00ffff:metal?0x0000ff:0x888888;
    if(trim){
      m.material=new T.MeshBasicMaterial({color,toneMapped:false,vertexColors:true});
      return;
    }
    if(!colors.has(color))colors.set(color,new T.MeshBasicMaterial({color,toneMapped:false}));
    m.material=colors.get(color);
  });
  window.draw=({photo,ortho,angle,mask=false})=>{
    const [yaw,pitch,roll=0]=photo??ortho;
    const a=rad*yaw,b=rad*pitch,r=rad*roll;
    const eye=new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
    const right=new T.Vector3(Math.cos(a),0,-Math.sin(a)),down=right.clone().cross(eye);
    const side=right.clone().multiplyScalar(Math.cos(r)).addScaledVector(down,-Math.sin(r));
    const up=right.clone().multiplyScalar(-Math.sin(r)).addScaledVector(down,-Math.cos(r));
    let camera,w,h;
    if(photo){
      const [,,,d,s,u,v]=photo;
      w=1220; h=813;
      const f=d*s/1000;
      camera=new T.PerspectiveCamera(2*Math.atan(h/(2*f))/rad,w/h,.1,60);
      camera.position.set(0,.62,0).addScaledVector(eye,d/1000)
        .addScaledVector(side,(w/2-u)/s).addScaledVector(up,(v-h/2)/s);
    }else{
      const [,,,width,height,scale,u,v]=ortho;
      w=width; h=height;
      camera=new T.OrthographicCamera(-u/scale,(w-u)/scale,v/scale,(v-h)/scale,.1,40);
      camera.position.copy(eye).multiplyScalar(12);
    }
    camera.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,up,eye));
    if(angle==null)lights[0].position.set(5,7,3);
    else lights[0].position.set(6*Math.cos(angle),4,6*Math.sin(angle));
    const ren=mask?flat:full;
    ren.setSize(w*2,h*2);
    ren.render(mask?masks:scene,camera);
    return ren.domElement.toDataURL('image/png').split(',')[1];
  };
}

const source=[
  "import {GameContext,CAR_SHAPES,CAR_ORDER} from './src/js/application/runtime.mjs';",
  "import {bindThree} from './src/js/presentation/three-renderer/three-context.mjs';",
  "import {createCarObject} from './src/js/presentation/three-renderer/car-object.mjs';",
  'const turntable='+turntable.toString()+';',
  '('+mount.toString()+')({GameContext,CAR_SHAPES,CAR_ORDER,bindThree,createCarObject});'
].join('\n');
const bundle=buildSync({stdin:{contents:source,resolveDir:root},bundle:true,write:false,platform:'browser'});
const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--enable-gpu','--use-angle=metal']
});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>{throw e});
  await page.addScriptTag({path:join(root,'src/vendor/three.js')});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  if(process.env.C6_ORBIT){
    const count=Number(process.env.C6_ORBIT);
    if(!Number.isInteger(count)||count<2)throw new Error('C6_ORBIT expects a frame count');
    await page.evaluate(args=>window.orbit(args),{count,nose:process.env.C6_NOSE==='1'});
    for(let i=0;i<count;i++){
      const png=await page.evaluate(n=>window.shot(n),i);
      writeFileSync(join(output,String(i).padStart(4,'0')+'.png'),Buffer.from(png,'base64'));
    }
  }else await stills(page);
}finally{await browser.close()}

async function stills(page){
  async function frame(name,job,outline=true){
    for(const mask of outline?[false,true]:[false]){
      const png=await page.evaluate(params=>window.draw(params),{...job,mask});
      writeFileSync(join(output,name+(mask?'-mask':'')+'.png'),Buffer.from(png,'base64'));
    }
  }
  for(const [k,{camera}] of Object.entries(photos))await frame(k,{photo:camera});
  // ABP32 crops. Use a single pixels-per-metre ratio on both axes.
  const plan={
    front:[0,0,0,218,128,190/1.928,108.5,126],
    rear:[180,0,0,220,128,196/1.928,110,126],
    side:[90,0,0,457,130,262/2.685,231,128],
    top:[90,90,0,457,216,436/4.46,10+436*2262.5/4460,107]
  };
  for(const [name,ortho] of Object.entries(plan))await frame(name,{ortho});
  const shot=yaw=>[yaw,13,0,960,480,185,480,342];
  for(const yaw of [52,133,-33,-145])await frame('turn'+yaw,{ortho:shot(yaw)},false);
  for(const yaw of [49,132])for(const [i,angle] of [.25,2.10,4.10].entries()){
    await frame('light'+yaw+'-'+i,{ortho:shot(yaw),angle},false);
  }
}
