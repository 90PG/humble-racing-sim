// Fit review using the same WebGL lighting and silhouette pass as the Pulsar GTI-R.
// node checks.mjs <Blender output with game/> [previous assembly directory]
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

import {execFileSync} from 'node:child_process';

const {chromium}=createRequire(import.meta.url)('playwright');

const [out,previous,only]=process.argv.slice(2);
const base=fileURLToPath(new URL('../../',import.meta.url));
const read=file=>JSON.parse(readFileSync(file,'utf8'));
// Photo poses: yaw, pitch, roll, centre u/v, pixels/mm, distance in mm.
// Crops in the last column use the same reference width as the camera fit.
const cars=[
  ['GD3','fit01','1.5w-2004','1.5a-2004',
    [41.41,-.50,-.03,254.11,119.88,.111368,10612],
    [131.28,-.87,-.64,222.45,171.87,.106334,10384],[285,58,161,165]],
  ['GE8','fit08','rs-cvt-2007','rs-cvt-2007',
    [29.73,2.01,-.91,261.71,161.42,.11801,12500],
    [150.12,.59,1.16,221.40,155.29,.12079,13919],[216,37,222,194]],
  ['GK5','fit14','rs-2017','rs-2017',
    [-27.02,1.99,-.29,208.25,161.56,.09611,5461],
    [-151.41,3.33,.72,468.33,287.85,.15869,5655],[130,111,350,318]],
  ['GS4','fit20','home-ehev-2022','two-tone-2020',
    [35.56,3.03,-1.38,259.21,166.12,.09817,10154],
    [132.03,3.94,.71,232.91,164.45,.11648,13800],[295,54,177,189]]
];
async function review(browser,[code,id,front,rear,frontCam,rearCam,detail]){
  const dir=join(base,'Honda-Fit-'+code),checks=join(out,code,'checks');
  mkdirSync(checks,{recursive:true});
  const anchors=JSON.parse(execFileSync('python3',['-c',
    'import json,runpy,sys;print(json.dumps(runpy.run_path(sys.argv[1])["images"]))',join(dir,'docs/stations.py')]));
  const views=name=>[...anchors[name].slice(0,2),anchors[name][2]/1000];
  const references=['side.png','top.png','front.png','rear.png','photos/front-'+front+'.jpg','photos/rear-'+rear+'.jpg'];
  if(code==='GD3')references.push('photos/tail-1.3a-2004.jpg');
  const photos=references.map(file=>'data:image/'+(file.endsWith('jpg')?'jpeg':'png')+';base64,'+
    readFileSync(join(dir,file),'base64'));
  const page=await browser.newPage();
  await page.addScriptTag({path:join(base,'../../src/vendor/three.js')});
  const data=[join(out,'game'),previous].filter(Boolean).map(path=>read(join(path,id+'-scene.json')));
  if(code==='GD3')data.push(read(join(out,'game',id+'-standard.json')));
  await page.evaluate(async({data,photos})=>{
    const T=window.THREE;
    const refs=await Promise.all(photos.map(async src=>{
      const im=new Image();im.src=src;await im.decode();return im;
    }));
    const canvas=(w,h)=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
    };
    const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true});
    const masks=new T.WebGLRenderer({preserveDrawingBuffer:true,alpha:true});
    masks.outputColorSpace=T.LinearSRGBColorSpace;
    const models=data.map(({model,paint,roof,rim})=>{
      const group=new T.ObjectLoader().parse(model),mask=group.clone();
      const coats=[];
      group.traverse(part=>{
        const m=part.material;
        if(!m)return;
        if(m.uuid===paint||m.uuid===roof)coats.push(m);
        if(m.uuid===rim)m.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
            'diffuseColor.rgb=vColor.rgb*mix(vec3(1.0),diffuseColor.rgb,vColor.a);');
        };
      });
      // One ID per finish. Trace visible boundaries instead of triangle diagonals.
      const tags=new Map();
      mask.traverse(part=>{
        if(!part.isMesh)return;
        const color=part.material.color.getHex();
        if(!tags.has(color))tags.set(color,new T.MeshBasicMaterial({color:new T.Color((tags.size+1)/16,0,0)}));
        part.material=tags.get(color);
      });
      return {group,coats,mask};
    });
    const dir=(yaw,pitch)=>new T.Vector3().setFromSphericalCoords(1,(90-pitch)*Math.PI/180,yaw*Math.PI/180);
    const aim=new T.Vector3(0,.690,.042);
    const scene=new T.Scene(),key=new T.DirectionalLight(0xfff7ed,2.55);
    scene.add(new T.HemisphereLight(0xe6f3ff,0xcac4b5,1.75),key);
    for(const [x,y,z,intensity] of [[2,3,-5,1.52],[-3,3,2,1.05]]){
      const light=new T.DirectionalLight(0xfff6e7,intensity);
      light.position.set(x,y,z);scene.add(light);
    }
    // A contact patch under the four wheels keeps the road plane legible.
    const shade=canvas(256,256),radial=shade.createRadialGradient(128,128,0,128,128,128);
    radial.addColorStop(0,'#111823b8');radial.addColorStop(.60,'#11182365');radial.addColorStop(1,'#11182300');
    shade.fillStyle=radial;shade.fillRect(0,0,256,256);
    const material=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade.canvas),transparent:true,depthWrite:false});
    const contact=new T.Group();
    const patches=models[0].group.children[1].children.map(({position:p})=>[p.x,p.z,.56,.88]);
    for(const [x,z,w,h] of [[0,0,2.55,5.05],...patches]){
      const patch=new T.Mesh(new T.PlaneGeometry(w,h),material);
      patch.rotation.x=-Math.PI/2;patch.position.set(x,-.001,z);contact.add(patch);
    }
    scene.add(contact);
    window.stills=({views,w,h,n=2,scale,labels=[],target=[0,.75,.055]})=>{
      const margin=labels.length?54:0;
      const ctx=canvas(w*n,(h+margin)*Math.ceil(views.length/n));
      ctx.fillStyle='#f2f4f7';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
      render.setSize(2*w,2*h);
      for(const [i,[yaw,pitch,old=0,color=0x5686ac,az=48,alt=53]] of views.entries()){
        const {group,coats}=models[old];
        coats.forEach(mat=>mat.color.set(color));
        const cam=new T.OrthographicCamera(-w/scale/2,w/scale/2,h/scale/2,-h/scale/2,.01,30);
        const centre=new T.Vector3(...target);
        cam.position.copy(centre).addScaledVector(dir(yaw,pitch),10);
        if(pitch===90)cam.up.set(-1,0,0);
        cam.lookAt(centre);
        key.position.copy(dir(az,alt));
        contact.visible=pitch>0&&pitch<60;
        scene.add(group);render.render(scene,cam);scene.remove(group);
        const x=i%n*w,y=Math.floor(i/n)*(h+margin);
        if(i%n===0&&labels.length){
          ctx.fillStyle='#273847';ctx.font='600 28px system-ui';ctx.fillText(labels[i/n],45,y+47);
          ctx.fillStyle='#cbd3da';ctx.fillRect(206,y+37,ctx.canvas.width-250,1);
        }
        ctx.drawImage(render.domElement,x,y+margin,w,h);
      }
      return ctx.canvas.toDataURL().split(',')[1];
    };
    // Broad overhead light for the photo pair. Keep the model's flat
    // normals and use identical lighting for both sides of the car.
    const studio=new T.Scene(),sun=new T.DirectionalLight(0xfffaf2,2.45);
    sun.position.copy(dir(43,66));
    studio.add(new T.HemisphereLight(0xf5f9ff,0xd9d7d1,2.12),sun,contact.clone());
    window.trace=({rows,w,h,scale=2,both=false,old=false,compare=false,variant=0})=>{
      const cols=both||compare?2:1,header=compare?40:0;
      const ctx=canvas(w*cols*scale,(h+header)*rows.length*scale);
      ctx.fillStyle='white';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
      for(const [i,[ref,camera,baseWidth,crop,label]] of rows.entries()){
        const im=refs[ref],[yaw,pitch,roll,u,v,k,d]=camera,[left,top,cw,ch]=crop;
        const ratio=Math.min(w/cw,h/ch)*scale,W=Math.round(cw*ratio),H=Math.round(ch*ratio);
        const cx=(u-left)*ratio,cy=(v-top)*ratio,ppm=k*ratio*1000;
        const lens=baseWidth?im.width/baseWidth:1;
        let cam;
        if(d){
          cam=new T.PerspectiveCamera(2*Math.atan(ch/2/k/d)*180/Math.PI,cw/ch,.01,40);
          cam.setViewOffset(W,H,W/2-cx,H/2-cy,W,H);
        }else cam=new T.OrthographicCamera(-cx/ppm,(W-cx)/ppm,cy/ppm,-(H-cy)/ppm,.01,40);
        const target=d?aim:new T.Vector3();
        cam.position.copy(target).addScaledVector(dir(yaw,pitch),d?d/1000:10);
        if(pitch===90)cam.up.set(yaw===90?-1:1,0,0);
        cam.lookAt(target);cam.rotateZ(roll*Math.PI/180);
        if(compare){
          // Reuse the entire photo projection, including its principal point.
          const {group,coats}=models[variant],rowTop=i*(h+header)*scale;
          const x=(w*scale-W)/2,y=rowTop+header*scale+(h*scale-H)/2;
          ctx.fillStyle='#f1f4f7';ctx.fillRect(w*scale,rowTop,w*scale,(h+header)*scale);
          ctx.drawImage(im,left*lens,top*lens,cw*lens,ch*lens,x,y,W,H);
          coats.forEach(m=>m.color.set(0x668aa5));
          render.setSize(W,H);
          studio.add(group);render.render(studio,cam);studio.remove(group);
          ctx.drawImage(render.domElement,x+w*scale,y,W,H);
          ctx.fillStyle='#e3e9ef';ctx.fillRect(0,rowTop,2*w*scale,header*scale);
          ctx.fillStyle='#24374b';ctx.font='600 '+17*scale+'px system-ui';
          ctx.fillText(label,20*scale,rowTop+26*scale);
          ctx.fillText('GD3 1.5W  ·  游戏模型  ·  '+data[variant].wheel.size,(w+20)*scale,rowTop+26*scale);
          continue;
        }
        masks.setSize(W,H);
        for(let j=0;j<cols;j++){
          const index=old?1:cols-1-j;
          masks.render(models[index].mask,cam);
          const pix=canvas(W,H);pix.drawImage(masks.domElement,0,0);
          const src=pix.getImageData(0,0,W,H).data,edges=pix.createImageData(W,H);
          const ink=index?[226,97,0,236]:[0,100,225,236];
          for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
            const f=4*(x+y*W);
            if(src[f]!==src[f+4]||src[f]!==src[f+4*W]){
              for(const a of [f,f+4,f+W*4,f+W*4+4])edges.data.set(ink,a);
            }
          }
          pix.putImageData(edges,0,0);
          const x=j*w*scale+(w*scale-W)/2,y=i*h*scale+(h*scale-H)/2;
          ctx.globalAlpha=ref<4?.42:.68;
          ctx.drawImage(im,left*lens,top*lens,cw*lens,ch*lens,x,y,W,H);
          ctx.globalAlpha=1;ctx.drawImage(pix.canvas,x,y);
        }
      }
      return ctx.canvas.toDataURL().split(',')[1];
    };
  },{data,photos});
  async function save(name,opts){
    const bytes=await page.evaluate(o=>o.rows?window.trace(o):window.stills(o),opts);
    writeFileSync(join(checks,'model-'+name+'.png'),Buffer.from(bytes,'base64'));
  }
  const poses=[['side',90,0,1200,520],['top',90,90,1200,600],['front',0,0,690,520],['rear',180,0,690,520]];
  const rows=[];
  for(const [i,[name,yaw,pitch,w,h]] of poses.entries()){
    await save(name,{w,h,scale:270,n:1,views:[[yaw,pitch]]});
    const [u,v,k]=views(name),width=w*k/.27,height=h*k/.27;
    rows.push([i,[yaw,pitch,0,u,v,k],0,[u-width/2,v-height/2-(pitch?0:k*750),width,height]]);
    if(code==='GD3'&&name==='side'){
      // Keep the bonnet seam and both lens edges legible at the drawing's native scale.
      const lamp=[i,rows[i][1],0,[52,389,328,216]];
      await save('headlamp',{w:492,h:324,rows:[lamp],scale:1.5,both:!!previous});
    }
    if(code==='GE8'){
      // Native drawing coordinates. Use the full-view camera for the detail crops.
      const details=name==='side'?[['hatch-side',[1224,21,190,320]],['quarter-window',[980,33,434,211]]]:
        name==='top'?[['headlamp-plan',[20,63,241,183]],['hatch-plan',[1040,45,302,648]]]:
        name==='rear'?[['rear-corner',[4,18,174,285]]]:[];
      for(const [tag,crop] of details){
        await save(tag,{w:crop[2]*2,h:crop[3]*2,rows:[[i,rows[i][1],0,crop]],scale:1,both:!!previous});
      }
    }
    for(const old of previous?[false,true]:[false]){
      const bytes=await page.evaluate(o=>window.trace(o),{w,h,rows:rows.slice(-1),scale:1,old});
      writeFileSync(join(checks,'overlay-'+(old?'before':'after')+'-'+name+'.png'),Buffer.from(bytes,'base64'));
    }
  }
  await save('orthographic',{w:665,h:330,rows,scale:1.6,both:!!previous});
  await save('oblique',{w:820,h:420,scale:177,views:[[42,13],[139,12],[-42,9],[-139,9]]});
  await save('light',{w:600,h:320,scale:136,n:3,views:[44,142].flatMap(yaw=>[8,94,180].map(az=>[yaw,12,0,0x778492,az,16]))});
  const gk=code==='GK5';
  const images=[[4,frontCam,480,code==='GD3'?[20,6,440,212]:[20,40,440,235]],[5,rearCam,gk?820:480,gk?[118,116,590,365]:[14,35,452,247]]];
  if(code==='GD3'){
    const comparison={w:660,h:333,scale:1.5,compare:true,rows:[
      [5,rearCam,480,[22,38,436,220],'本田实车  ·  2004 1.5A'],
      [4,frontCam,480,[22,4,436,220],'本田实车  ·  2004 1.5W']
    ]};
    await save('reference',comparison);
    await save('reference-14',{...comparison,variant:data.length-1});
    // A separate full-frame pose for the close-up, estimated from the
    // glass corners, plate opening and the crease above the bumper.
    const pose=[-157.82,3.81,.73,517.46,336.145,.5991,4517];
    await save('lens',{w:772,h:488,rows:[[6,pose,772,[0,0,772,488]]],both:!!previous,scale:1.5});
  }
  await save('photos',{w:620,h:365,rows:images,both:!!previous,scale:1.5});
  await save('tail',{w:525,h:480,rows:[[5,rearCam,gk?820:480,detail]],both:!!previous,scale:1.5});
  if(previous){
    await save('comparison',{w:718,h:382,scale:157,n:2,views:[1,0].flatMap(old=>[[43,12,old],[-146,9,old]]),labels:[code+'  修前',code+'  修后']});
    await save('hatch',{w:660,h:514,scale:269,n:2,views:[1,0].map(old=>[180,4,old])});
    if(code==='GD3'||code==='GE8'){
      const labels=[code+'  修前',code+'  修后'];
      await save('profile',{w:960,h:393,scale:224,n:1,labels,views:[[90,0,1],[90,0]]});
      await save('plan',{w:960,h:480,scale:224,n:1,labels,views:[[90,90,1],[90,90]]});
      await save('bonnet',{w:620,h:390,scale:375,labels,target:[.45,.82,1.33],
        views:[1,0].flatMap(old=>[[90,0,old],[55,11,old]])});
      await save('bonnet-light',{w:535,h:355,n:3,scale:357,labels,target:[.4,.85,1.36],
        views:[1,0].flatMap(old=>[2,85,168].map(az=>[68,8,old,0x687886,az,16]))});
      await save('side-plan',{w:825,h:405,scale:1,rows:rows.slice(0,2),both:true});
      await save('quarter',{w:554,h:472,scale:300,labels,target:[.54,.76,-1.29],
        views:[1,0].flatMap(old=>[[90,0,old],[127,8,old]])});
    }
  }
  await save('orbit',{w:326,h:176,n:6,scale:69,
    views:Array.from({length:36},(_,i)=>[i*10,i<18?5:19])});
  console.log(code,checks);
  await page.close();
}
async function gallery(browser){
  const page=await browser.newPage();
  await page.addScriptTag({path:join(base,'../../src/vendor/three.js')});
  await page.addScriptTag({path:join(base,'../../src/js/presentation/hud/541-wheel-garage.js')});
  const cards=await page.evaluate(async rows=>{
    const T=window.T=window.THREE;
    window.game={car:{models:{}}};
    window.settings={driverVisible:{}};
    // The four Fits have integral roof lips and no configurable wing.
    window.CAR_SHAPES=Object.fromEntries(rows.map(({id})=>[id,{}]));
    function loadCar(id,{model,paint,roof,rim},colour){
      const [shell,wheels]=new T.ObjectLoader().parse(model).children;
      for(const obj of [shell,wheels])obj.traverse(m=>{
        if(!m.material)return;
        if(colour&&[paint,roof].includes(m.material.uuid))m.material.color.set(colour);
        if(m.material.uuid===rim)m.material.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
            'diffuseColor.rgb=vColor.rgb*mix(vec3(1.0),diffuseColor.rgb,vColor.a);');
        };
      });
      game.car.models[id]={shell,wheels:wheels.children.map(pivot=>({
        pivot,radius:pivot.position.y,z:pivot.position.z,front:pivot.position.z>0,side:Math.sign(pivot.position.x)
      }))};
    }
    // Same assembly, camera, paint and lighting as the actual garage. Label
    // the fitted package from the simulation so sizes stay in sync.
    async function wheelSheet(cars){
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      const width=830,height=354;
      canvas.width=width*2;canvas.height=height*Math.ceil(cars.length/2);
      ctx.fillStyle='#f1f4f7';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.imageSmoothingQuality='high';
      for(const [i,{code,id,scene}] of cars.entries()){
        const {letter,oemName,inches,j,size}=scene.wheel;
        loadCar(id,scene);
        const x=i%2*width,y=Math.floor(i/2)*height;
        ctx.fillStyle='#cbd4dc';
        if(i%2)ctx.fillRect(x,y+24,1,height-48);
        if(i>1)ctx.fillRect(x+24,y,width-48,1);
        ctx.fillStyle='#162d40';ctx.font='700 34px system-ui';
        ctx.fillText(code,x+40,y+55);
        ctx.font='500 23px system-ui';ctx.fillStyle='#415d72';
        ctx.fillText('Stock '+letter+'   ·   '+oemName,x+152,y+54);
        ctx.font='500 23px system-ui';ctx.fillStyle='#263f54';
        ctx.fillText(inches+' × '+j+'J     '+size,x+40,y+91);
        const side=new Image(),wheel=new Image();
        side.src=garagePhoto(id,'side');wheel.src=garagePhoto(id,'wheel');
        await Promise.all([side.decode(),wheel.decode()]);
        ctx.drawImage(side,x-9,y+119,536,213);
        ctx.drawImage(wheel,x+492,y+14,324,324);
      }
      return canvas;
    }
    const sport=await wheelSheet(rows.map(({code,id,data})=>({code,id,scene:data.at(-1)})));
    const standard=await wheelSheet(rows.filter(row=>row.standard).map(({code,id,standard})=>({code,id,scene:standard})));
    const sheet=document.createElement('canvas');
    sheet.width=1520;sheet.height=350*rows.length+70;
    const back=sheet.getContext('2d');
    back.fillStyle='#f2f4f7';back.fillRect(0,0,sheet.width,sheet.height);
    back.fillStyle='#23364d';back.font='600 28px system-ui';
    back.fillText('Honda Fit',24,46);
    back.fillText('修前',393,46);back.fillText('修后',1115,46);
    const canvas=document.createElement('canvas');
    canvas.width=1104;canvas.height=164*rows.length+64;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#f2f4f7';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#23364d';ctx.font='600 20px system-ui';
    ctx.fillText('Honda Fit',24,40);
    ctx.textAlign='center';
    for(const [x,title] of [[260,'车库 · 修前'],[524,'车库 · 修后'],[773,'车尾 · 修前'],[975,'车尾 · 修后']])
      ctx.fillText(title,x,40);
    ctx.textAlign='left';
    for(const [i,{code,id,data,rear}] of rows.entries()){
      const y=64+164*i,top=70+350*i;
      back.fillStyle='#cbd6e0';back.fillRect(24,top-7,1472,1);
      back.fillStyle='#23364d';back.fillText(code,24,top+176);
      ctx.fillStyle='#ccd6e0';ctx.fillRect(24,y-8,1056,1);
      ctx.fillStyle='#23364d';ctx.font='bold 25px system-ui';ctx.fillText(code,24,y+68);
      ctx.font='16px system-ui';ctx.fillText(data[1].count+' 面',24,y+96);
      for(const [j,{model,paint,roof,rim}] of data.entries()){
        loadCar(id,{model,paint,roof,rim},0x5686ac);
        const im=new Image();im.src=garagePhoto(id,'card');await im.decode();
        ctx.drawImage(im,128+264*j,y);
        const angle=new Image();angle.src=garagePhoto(id,'rear');await angle.decode();
        back.drawImage(angle,80+720*j,top,720,328);
      }
      const tail=new Image();tail.src=rear;await tail.decode();
      ctx.drawImage(tail,0,0,tail.width,tail.height,672,y-4,404,404*tail.height/tail.width);
    }
    return [canvas,sheet,sport,standard].map(c=>c.toDataURL().split(',')[1]);
  },cars.map(([code,id])=>({code,id,
    standard:['fit01','fit20'].includes(id)?read(join(out,'game',id+'-standard.json')):null,
    data:[previous,join(out,'game')].map(path=>read(join(path,id+'-scene.json'))),
    rear:'data:image/png;base64,'+readFileSync(join(out,code,'checks','model-hatch.png'),'base64')
  })));
  for(const [i,name] of ['four-generations','garage-rear','wheels-sport','wheels-standard'].entries())
    writeFileSync(join(out,'GD3/checks/'+name+'.png'),Buffer.from(cards[i],'base64'));
  await page.close();
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']});
try{
  for(const car of cars)if(!only||only===car[0])await review(browser,car);
  if(previous&&(!only||only==='gallery'))await gallery(browser);
}finally{
  await browser.close();
}
