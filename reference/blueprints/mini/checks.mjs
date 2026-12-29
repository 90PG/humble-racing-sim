// Render the stock game assembly to transparent, dimensioned orthographic layers.
// All source images stay on this computer. See README.md for calibration.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../src/js/presentation/three-renderer/car-object.mjs';
import calibration from './calibration.json' with {type:'json'};

const output=process.argv[2];
if(!output)throw Error('Pass an output directory for the review images.');
const {chromium}=createRequire(import.meta.url)('playwright');
const read=(file,encoding='utf8')=>readFileSync(new URL(file,import.meta.url),encoding);
const three=read('../../../src/vendor/three.js');
const T=new Function('window',three+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain}=game.simulation;
const {makeCar}=createCarObject({
  game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,key)=>CAR_SHAPES[id][key+'Color']??CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()
});

// Remove the interior diagonals. Project the actual boundary even when the light is white.
function outline(mesh,part){
  const edges=new Map(),idx=mesh[part];
  const point=i=>mesh.xyz.slice(3*i,3*i+3);
  for(let i=0;i<idx.length;i++){
    const a=idx[i],b=idx[i%3===2?i-2:i+1];
    const key=a<b?[a,b].join():[b,a].join();
    if(!edges.delete(key))edges.set(key,[point(a),point(b)]);
  }
  return [...edges.values()];
}

async function render({object,views,sport,cooper,head,tail,offset,works,countryman,rimMaterial}){
  const T=window.THREE;
  // Front, rear and plan crops need not be centred in their files. Check
  // the drawing alone before laying the assembly over it, never move it.
  function checkAxis(image,plan,axis){
    const {width:w,height:h}=image;
    const ctx=new OffscreenCanvas(w,h).getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
    ctx.drawImage(image,0,0);
    const data=ctx.getImageData(0,0,w,h).data;
    const ink=new Uint8Array(w*h);
    for(let p=0;p<ink.length;p++){
      const i=p*4;
      ink[p]=(3*data[i]+6*data[i+1]+data[i+2])<1520;
    }
    // Mirror pixel centres about each nearby half-pixel axis. Compare
    // equal areas even at the limits of the search window.
    const length=plan?w:h,step=plan?w:1,stride=plan?1:w;
    const radius=Math.floor(Math.min(axis,(plan?h:w)-axis))-6;
    let best=Infinity,centre=axis;
    for(let a=axis-5;a<=axis+5;a+=.5){
      let mismatch=0;
      for(let k=0;k<length;k++){
        let l=k*stride+(Math.floor(a)-1)*step,r=k*stride+Math.ceil(a)*step;
        for(let j=0;j<radius;j++,l-=step,r+=step)mismatch+=ink[l]^ink[r];
      }
      if(mismatch<best){best=mismatch;centre=a}
    }
    if(Math.abs(centre-axis)>1)throw Error('Check drawing axis in '+w+'×'+h+' crop: '+axis+' vs '+centre);
  }
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.ObjectLoader().parse(object);
  scene.children[1].traverse(p=>{
    if(p.material?.map){p.material.map=null;p.material.color.set(0x20242a)}
    // ObjectLoader does not serialize the paint mask on diamond-cut wheel faces.
    if(p.material?.uuid===rimMaterial)p.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
        'diffuseColor.rgb = vColor.rgb * mix(vec3(1.0), diffuseColor.rgb, vColor.a);');
    };
  });
  const sun=new T.DirectionalLight(0xfff7ed,1.85);
  const rim=new T.DirectionalLight(0xd7e5ff,1.21);
  sun.position.set(4,6.2,2.5);
  rim.position.set(-3,4,-5);
  scene.add(sun,rim,new T.HemisphereLight(0xfffdfa,0xc0c5d4,1.55));
  const layer=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=2440;canvas.height=1488;
    const ctx=canvas.getContext('2d');
    ctx.scale(2,2);
    return ctx;
  };
  const model=layer(),drawing=layer(),sportLayer=layer(),alt=layer(),lamps=layer();
  const cells=[[0,0,450,330],[0,372,450,330],[450,0,770,330],[450,330,770,414]];
  for(const [i,[left,top,w,h]] of cells.entries()){
    const span=countryman?(i<2?2.48:4.75):(i<2?2.32:4.32),scale=w/span;
    const center=new T.Vector3(0,i===3 ? 0 : countryman ? .79 : .76,i<2?0:offset);
    const camera=new T.OrthographicCamera(-span/2,span/2,h/2/scale,-h/2/scale,.1,80);
    camera.position.copy(center).add(new T.Vector3(...[[0,0,9],[0,0,-9],[9,0,0],[0,9,0]][i]));
    if(i===3)camera.up.set(-1,0,0);
    camera.lookAt(center);
    renderer.setSize(2*w,2*h);
    renderer.render(scene,camera);
    model.drawImage(renderer.domElement,left,top,w,h);
    const project=point=>{
      const p=new T.Vector3(...point).multiplyScalar(.001).project(camera);
      return [left+(1+p.x)*w/2,top+(1-p.y)*h/2];
    };
    const trace=(edges,col)=>{
      lamps.beginPath();
      for(const [a,b] of edges){
        if(i===2&&a[0]<0)continue;
        lamps.moveTo(...project(a));
        lamps.lineTo(...project(b));
      }
      lamps.lineCap='round';
      for(const [width,ink] of [[3,'white'],[1.45,col]]){
        lamps.lineWidth=width;lamps.strokeStyle=ink;lamps.stroke();
      }
    };
    if(i!==1)trace(head,'#007d85');
    if(i!==0)trace(tail,'#ce1952');
    async function plate(ctx,[src,x,y,pixels,mm]){
      const image=new Image();image.src=src;await image.decode();
      if(i!==2&&(ctx===drawing||src!==views[i][0]))checkAxis(image,i===3,i===3?y:x);
      const k=scale*mm/(pixels*1000);
      ctx.save();ctx.beginPath();ctx.rect(left,top,w,h);ctx.clip();
      ctx.drawImage(image,left+w/2+center.z*scale-x*k,
        top+h/2+center.y*scale-y*k,image.width*k,image.height*k);
      ctx.restore();
    }
    await plate(drawing,views[i]);
    if(sport.length)await plate(sportLayer,sport[i]);
    if(cooper.length)await plate(alt,cooper[i-2]??sport[i]??views[i]);
  }
  renderer.dispose();
  const layers={assembly:model,drawing,lamps};
  // The two R53 trims use the same alternate drawings, but each overlay
  // needs the actual wheels and exhaust of the selected trim.
  function overlay(plate){
    const ctx=layer();
    ctx.resetTransform();
    ctx.fillStyle='white';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
    ctx.drawImage(plate.canvas,0,0);
    ctx.save();ctx.globalAlpha=.54;ctx.globalCompositeOperation='multiply';
    ctx.drawImage(model.canvas,0,0);ctx.restore();
    ctx.drawImage(lamps.canvas,0,0);
    return ctx;
  }
  if(works)layers.overlay=overlay(drawing);
  for(const [name,refs,ctx] of [['sport',sport,sportLayer],['cooper',cooper,alt]]){
    if(!refs.length)continue;
    if(works)layers[name+'-overlay']=overlay(ctx);
    else layers[name]=ctx;
  }
  return Object.fromEntries(Object.entries(layers).map(([name,ctx])=>[name,ctx.canvas.toDataURL().split(',')[1]]));
}

const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--use-angle=metal','--enable-gpu']
});
try{
  const page=await browser.newPage();
  await page.addScriptTag({content:three});
  for(const [id,{views}] of Object.entries(calibration)){
    if(process.argv[3]&&id!==process.argv[3])continue;
    const {mesh,body}=CAR_SHAPES[id];
    const {shell,wheelsGroup,factoryWing,rim}=makeCar(id,true).models[id];
    const count=node=>(node.geometry.index??node.geometry.attributes.position).count/3;
    const total=shell.children.reduce((n,o)=>n+count(o),0);
    assert.equal(total,{r53:1200,r56:1228,f56:1214,r53jcw:1200,r56jcw:1384,f56jcw:1332,f60jcw:1490}[id]);
    const scene=new T.Scene();
    scene.add(shell,wheelsGroup);
    shell.visible=wheelsGroup.visible=true;
    scene.updateMatrixWorld(true);
    const dir=join(output,id);
    mkdirSync(dir,{recursive:true});
    const works=id.endsWith('jcw'),series='../MINI-'+id.slice(0,3).toUpperCase();
    const folder=series+(works?'-JCW/':'-Cooper-S/');
    const source=folder=>([name,...args])=>[
      'data:image/png;base64,'+read(folder+name+'.png','base64'),...args
    ];
    const alternate=id==='r53jcw'?'r53':id;
    const {sport=[],cooper=[]}=calibration[alternate];
    const secondary=source(alternate===id?folder:series+'-Cooper-S/');
    const layers=await page.evaluate(render,{
      countryman:id==='f60jcw',rimMaterial:rim.uuid,
      object:scene.toJSON(),works,views:views.map(source(folder)),sport:sport.map(secondary),cooper:cooper.map(secondary),
      offset:(body[0][0]+body.at(-1)[0])/2,head:outline(mesh,'head'),tail:outline(mesh,'tail')
    });
    for(const [key,value] of Object.entries(layers)){
      writeFileSync(join(dir,'model-'+key+'.png'),Buffer.from(value,'base64'));
    }
    console.log(id,total,total-count(factoryWing),shell.children[0].material.color.getHexString());
  }
}finally{await browser.close()}
