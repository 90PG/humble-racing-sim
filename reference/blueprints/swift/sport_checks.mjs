// Re-project either the Blender review panels or the actual stock game assembly.
// node sport_checks.mjs <output folder> [--cad <Blender output folder>]
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {GameContext,CAR_ORDER,CAR_SHAPES} from '../../../src/js/application/runtime.mjs';
import {createCarUi} from '../../../src/js/presentation/hud/car-ui.mjs';
import {bindThree} from '../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../src/js/presentation/three-renderer/car-object.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const [output,mode,dir]=process.argv.slice(2);
if(!output||(mode&&!(mode==='--cad'&&dir)))throw Error('Pass an independent output folder, optionally --cad <source>');
const three=readFileSync(new URL('../../../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
bindThree(T);

function panels(code,paint){
  const scene=new T.Scene(),{xyz,...groups}=JSON.parse(readFileSync(join(dir,code+'-panels.json')));
  const colours={paint,frame:paint,roof:paint,wing:paint,housing:paint,head:0xffffff,tail:0xe32032,
    trim:0x212832,mirror:0x667785,grille:0x0b1016,grilleSide:0x3c3c42,red:0xe31e32,fog:0xf2f5f8,
    glass:0x34495b,stop:0x86131d,accent:0x20252b,metal:0x939ea5,chrome:0xedf1f5};
  let faces=0;
  for(const [tag,ids] of Object.entries(groups)){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(ids.flatMap(i=>xyz.slice(3*i,3*i+3).map(x=>x/1000)),3));
    geometry.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({color:colours[tag],roughness:.45});
    scene.add(new T.Mesh(geometry,mat));
    faces+=ids.length/3;
  }
  return {faces,object:scene.toJSON()};
}

function stock(id){
  const game=new GameContext();
  game.scene=new T.Scene();
  const {CAR_SPECS,resetPowertrain}=game.simulation;
  const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
    carColorOf:(type,key)=>CAR_SHAPES[type][key+'Color']??CAR_SPECS[type].paintColor,contactShadow:()=>new T.Texture()});
  const {shell,wheelsGroup,factoryWing,rim}=makeCar(id,true).models[id];
  let faces=0;
  shell.traverse(p=>{
    if(p.geometry)faces+=(p.geometry.index??p.geometry.attributes.position).count/3;
  });
  const {xyz,glassNormals,...groups}=CAR_SHAPES[id].mesh;
  assert.equal(faces,Object.values(groups).reduce((sum,ids)=>sum+ids.length/3,0));
  assert.ok(faces<=1500);
  const scene=new T.Scene();
  shell.visible=wheelsGroup.visible=true;
  factoryWing.userData.factoryWing=true;
  scene.add(shell,wheelsGroup);
  scene.updateMatrixWorld(true);
  // ObjectLoader cannot serialize onBeforeCompile. Carry the game's actual
  // wheel paint mask through to the offline renderer for diamond-cut faces.
  const shader={fragmentShader:'#include <color_fragment>'};
  rim.onBeforeCompile(shader);
  rim.userData.paintMask=shader.fragmentShader;
  const {ps,tQ}=createCarUi(game.simulation).specPeaks(CAR_SPECS[id]);
  return {faces,object:scene.toJSON(),stats:{ps,tQ,mass:CAR_SPECS[id].mass}};
}

// Runs locally in an offline page. All comparison panels retain the same scale
// in both image axes, even when a brochure uses a rolled perspective camera.
async function review({car,object,faces,images,cad,scale,stats}){
  const T=window.THREE,files={},assets={};
  for(const [name,src] of Object.entries(images)){
    const img=new Image();img.src=src;await img.decode();assets[name]=img;
  }
  const scene=new T.ObjectLoader().parse(object);
  let wing;
  scene.traverse(p=>{
    if(p.material?.map){p.material.map=null;p.material.color.set(0x20242a)}
    if(p.userData.factoryWing)wing=p;
    const mask=p.material?.userData.paintMask;
    if(mask)p.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',mask);
    };
  });
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.outputColorSpace=T.SRGBColorSpace;
  scene.add(new T.HemisphereLight(0xe6f3ff,0xcac4b5,1.65));
  const lamps=[[5,7,3,2.4],[2,3,-5,1.6],[-3,3,2,1]].map(([x,y,z,k])=>{
    const lamp=new T.DirectionalLight(0xfff6e7,k);
    lamp.position.set(x,y,z);scene.add(lamp);
    return lamp;
  });
  function layer(w,h,bg='#fff'){
    const canvas=document.createElement('canvas');
    canvas.width=w*scale;canvas.height=h*scale;
    const ctx=canvas.getContext('2d');
    ctx.scale(scale,scale);ctx.imageSmoothingQuality='high';
    if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}
    return ctx;
  }
  function save(name,ctx){
    files[name]=ctx.canvas.toDataURL().split(',')[1];
  }
  function label(ctx,str,x,y,size,color='#203044',weight=600){
    ctx.font=weight+' '+size+'px system-ui,"PingFang SC",sans-serif';
    ctx.fillStyle=color;ctx.fillText(str,x,y);
  }
  function project(ctx,x,y,w,h,{angle,pitch=0,roll=0,distance,span,dx=0,dy=0,center=[0,.76,0]},contact=false){
    const rad=Math.PI/180,a=angle*rad,p=pitch*rad;
    const camera=distance
      ?new T.PerspectiveCamera(2*Math.atan(.5*span*h/w/distance)/rad,w/h,.05,100)
      :new T.OrthographicCamera(-span/2,span/2,span*h/(2*w),-span*h/(2*w),.05,100);
    camera.position.set(...center).addScaledVector(new T.Vector3(Math.sin(a)*Math.cos(p),Math.sin(p),
      Math.cos(a)*Math.cos(p)),distance||8);
    if(pitch===90)camera.up.set(-1,0,0);
    camera.lookAt(...center);camera.rotateZ(roll*rad);
    camera.setViewOffset(w,h,-dx,-dy,w,h);
    renderer.setSize(Math.round(w*scale),Math.round(h*scale));
    renderer.render(scene,camera);
    if(contact&&!cad&&pitch>=-1){
      ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
      for(const [spread,opacity] of [[10,.14],[3,.24]]){
        ctx.beginPath();
        for(const [u,v] of [[-.8,1.41],[-.8,-1.41],[-.58,-1.66],[.59,-1.66],[.8,-1.41],[.8,1.41],[.58,1.79],[-.56,1.79]]){
          const pt=new T.Vector3(u,0,v).project(camera);
          ctx.lineTo(w*(1+pt.x)/2,h*(1-pt.y)/2);
        }
        ctx.closePath();ctx.filter='blur('+spread*scale+'px)';
        ctx.fillStyle='rgba(19,28,38,'+opacity+')';ctx.fill();
      }
      ctx.restore();
    }
    ctx.drawImage(renderer.domElement,x,y,w,h);
  }

  const assembly=layer(1580,970,null),overlay=layer(1580,970);
  for(const [key,x,y,angle,pitch] of [['front',8,12,0,0],['rear',8,478,180,0],
    ['side',548,8,90,0],['top',548,454,0,90]]){
    const {origin:[cx,cy],mm,px}=car.views[key];
    const img=assets[key],w=img.width/2,h=img.height/2;
    overlay.drawImage(img,x,y,w,h);
    project(assembly,x,y,w,h,{angle,pitch,span:2*w*mm/px/1000,center:[0,0,0],dx:(cx-w)/2,dy:(cy-h)/2});
  }
  save('model-orthographic',assembly);
  overlay.globalAlpha=.56;overlay.drawImage(assembly.canvas,0,0,1580,970);
  save('model-overlay',overlay);
  const photo=layer(1240,886);
  label(photo,'SUZUKI',24,39,20,'#af2332',800);
  label(photo,'Swift Sport  /  '+car.id.toUpperCase(),133,42,28);
  label(photo,car.year+'  日规五门    ·    轴距 '+car.size[3]+' mm',912,38,18,'#465e6d',500);
  label(photo,'实车照片',24,93,20);
  label(photo,(cad?'Blender 车身':'游戏原厂装配')+'    '+faces+' 面',632,93,20);
  for(const [view,y] of [['front',105],['rear',496]]){
    const settings=car.camera[view],{width:w,height:h}=settings;
    const factor=584/w;
    photo.drawImage(assets['photo-'+view],0,0,w,h,24,y,584,h*factor);
    project(photo,632,y,584,h*factor,{...settings,dx:settings.dx*factor,dy:settings.dy*factor},true);
  }
  save('model-photo',photo);
  const details=layer(1500,1090,'#f4f6f7');
  for(const [x,y,angle,pitch,span,center] of [
    [0,0,23,6,2.68,[0,.55,1.64]],[750,0,157,5,2.68,[0,.61,-1.43]],
    [0,365,136,8,4.38,[0,.76,-.34]],[750,365,-136,8,4.38,[0,.76,-.34]],
    [0,730,50,12,2.12,[.58,.573,1.27]],[750,730,-150,4,2.13,[-.18,.396,-1.55]]
  ])project(details,x,y,750,365,{angle,pitch,span,center,distance:6.5});
  save('model-details',details);
  // Identical perspective, framing and light for a direct comparison.
  if(!cad){
    const wheel=layer(512,512);
    project(wheel,0,0,512,512,{angle:90,pitch:0,span:.65,center:[0,.304,car.size[3]/2000]});
    save('model-wheel',wheel);
    const panel=layer(700,808,null);
    label(panel,car.id.toUpperCase(),42,50,39,'#142b3a',800);
    panel.textAlign='right';
    label(panel,String(car.year),656,49,27,'#536677',600);
    panel.textAlign='left';
    label(panel,car.id==='zc32s'?'M16A    1.6 NA':'K14C    1.4 TURBO',43,85,19,'#536677');
    panel.textAlign='right';
    label(panel,stats.ps+' PS     '+stats.tQ+' N·m     '+stats.mass+' kg',656,85,19,'#354856');
    panel.fillStyle='#c6cfd5';panel.fillRect(42,103,614,1);
    project(panel,0,110,700,348,{angle:39,pitch:9,distance:7.6,span:4.75,center:[0,.64,.02]},true);
    project(panel,0,458,700,348,{angle:-143,pitch:8,distance:7.6,span:4.75,center:[0,.64,-.06]},true);
    save('column',panel);

    // Render all launch finishes on the same assembled car before varying the lights.
    const palette=layer(1320,600,'#f3f5f7'),materials=new Set();
    const original=car.palette.find(option=>option.press).hex;
    scene.traverse(({material})=>{
      if(material?.color?.getHexString()===original.slice(1))materials.add(material);
    });
    if(!materials.size)throw Error('Missing body paint: '+car.id);
    for(const [i,option] of car.palette.entries()){
      for(const m of materials)m.color.set(option.hex);
      const x=i%3*440,y=Math.floor(i/3)*300;
      project(palette,x,y,440,248,{angle:52,pitch:9,span:4.8,distance:9},true);
      label(palette,option.name.en,x+24,y+271,17);
      label(palette,option.hex,x+330,y+271,16,'#536677');
    }
    for(const m of materials)m.color.set(original);
    save('model-paint',palette);
  }
  const lighting=layer(1536,960,'#e9edf1');
  for(let col=0;col<3;col++){
    const a=[-.6,1.56,3.85][col];
    lamps[0].position.set(6*Math.sin(a),3,6*Math.cos(a));
    lamps[1].intensity=.28;lamps[2].intensity=.55;
    for(let row=0;row<3;row++){
      if(wing)wing.visible=row!==2;
      project(lighting,col*512,row*320,512,320,
        {angle:[34,-147,144][row],pitch:[11,3,14][row],span:4.3,distance:8},true);
    }
  }
  save('model-lighting',lighting);
  renderer.dispose();
  return files;
}

async function comparison({columns,scale}){
  const canvas=document.createElement('canvas');
  canvas.width=1400*scale;canvas.height=924*scale;
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
  const paper=ctx.createLinearGradient(0,0,0,924);
  paper.addColorStop(0,'#fff');paper.addColorStop(1,'#ecf0f2');
  ctx.fillStyle=paper;ctx.fillRect(0,0,1400,924);
  ctx.fillStyle='#b72033';ctx.fillRect(44,43,9,31);
  ctx.font='850 35px system-ui';ctx.fillText('SUZUKI',70,71);
  ctx.font='italic 750 36px system-ui';ctx.fillStyle='#142b3a';ctx.fillText('Swift Sport',220,71);
  ctx.font='600 19px system-ui,sans-serif';ctx.textAlign='right';
  ctx.fillStyle='#536677';ctx.fillText('日规五门     /     前置前驱     /     6MT',1355,66);
  ctx.fillStyle='#d6dde1';ctx.fillRect(699,124,1,748);
  for(const [i,data] of columns.entries()){
    const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
    ctx.drawImage(img,i*700,102,700,808);
  }
  return canvas.toDataURL().split(',')[1];
}

const browser=await chromium.launch({channel:process.env.CHROME?undefined:'chrome',executablePath:process.env.CHROME,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const columns=[],scale=dir||process.env.SWIFT_REVIEW_SCALE==='1'?1:2;
  for(const code of ['ZC32S','ZC33S']){
    const base=new URL('../Suzuki-Swift-'+code+'/',import.meta.url);
    const car=JSON.parse(readFileSync(new URL('docs/calibration.json',base)));
    const folder=join(output,code),images={};
    mkdirSync(folder,{recursive:true});
    function file(key,path){
      const mime=path.endsWith('png')?'png':'jpeg';
      images[key]='data:image/'+mime+';base64,'+readFileSync(new URL(path,base)).toString('base64');
    }
    for(const key of Object.keys(car.views))file(key,key+'.png');
    file('photo-front','photos/launch-'+car.year+'.jpg');
    file('photo-rear','photos/'+car.rearPhoto);
    const page=await browser.newPage({offline:true});
    await page.addScriptTag({content:three});
    const {paint}=JSON.parse(readFileSync(new URL('vehicle.json',base)));
    car.palette=paint.options;
    const launch=paint.options.find(option=>option.press);
    const model=dir?panels(code,parseInt(launch.hex.slice(1),16)):stock(car.id);
    const files=await page.evaluate(review,{car,...model,images,cad:!!dir,scale});
    if(files.column){
      columns.push(files.column);delete files.column;
      if(columns.length===2){
        const data=await page.evaluate(comparison,{columns,scale});
        writeFileSync(join(output,'model-generations.png'),Buffer.from(data,'base64'));
      }
    }
    for(const [name,data] of Object.entries(files))writeFileSync(join(folder,name+'.png'),Buffer.from(data,'base64'));
    console.log(code,model.faces,'triangles,',Object.keys(files).length,'views');
    await page.close();
  }
}finally{await browser.close()}
