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
    [40.43,-.40,-1.85,245.42,123.58,.11259,23256],
    [130.34,-2.96,.94,221.50,176.38,.10475,9503],[285,58,161,165]],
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
  const photos=references.map(file=>'data:image/'+(file.endsWith('jpg')?'jpeg':'png')+';base64,'+
    readFileSync(join(dir,file),'base64'));
  const page=await browser.newPage();
  await page.addScriptTag({path:join(base,'../../src/vendor/three.js')});
  const data=[join(out,'game'),previous].filter(Boolean).map(path=>read(join(path,id+'-scene.json')));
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
    window.stills=({views,w,h,n=2,scale,labels=[]})=>{
      const margin=labels.length?54:0;
      const ctx=canvas(w*n,(h+margin)*Math.ceil(views.length/n));
      ctx.fillStyle='#f2f4f7';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
      render.setSize(2*w,2*h);
      for(const [i,[yaw,pitch,old=0,color=0x5686ac,az=48,alt=53]] of views.entries()){
        const {group,coats}=models[old];
        coats.forEach(mat=>mat.color.set(color));
        const cam=new T.OrthographicCamera(-w/scale/2,w/scale/2,h/scale/2,-h/scale/2,.01,30);
        const centre=new T.Vector3(0,.75,.055);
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
    window.trace=({rows,w,h,scale=2,both=false,old=false})=>{
      const cols=both?2:1;
      const ctx=canvas(w*cols*scale,h*rows.length*scale);
      ctx.fillStyle='white';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
      for(const [i,[ref,camera,baseWidth,crop]] of rows.entries()){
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
  await save('photos',{w:620,h:365,rows:images,both:!!previous,scale:1.5});
  await save('tail',{w:525,h:480,rows:[[5,rearCam,gk?820:480,detail]],both:!!previous,scale:1.5});
  if(previous){
    await save('comparison',{w:718,h:382,scale:157,n:2,views:[1,0].flatMap(old=>[[43,12,old],[-146,9,old]]),labels:[code+'  修前',code+'  修后']});
    await save('hatch',{w:660,h:514,scale:269,n:2,views:[1,0].map(old=>[180,4,old])});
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
        const [shell,wheels]=new T.ObjectLoader().parse(model).children;
        for(const obj of [shell,wheels])obj.traverse(m=>{
          if(!m.material)return;
          if([paint,roof].includes(m.material.uuid))m.material.color.set(0x5686ac);
          if(m.material.uuid===rim)m.material.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
              'diffuseColor.rgb=vColor.rgb*mix(vec3(1.0),diffuseColor.rgb,vColor.a);');
          };
        });
        game.car.models[id]={shell,wheels:wheels.children.map(pivot=>({
          pivot,radius:pivot.position.y,z:pivot.position.z
        }))};
        const im=new Image();im.src=garagePhoto(id,'card');await im.decode();
        ctx.drawImage(im,128+264*j,y);
        const angle=new Image();angle.src=garagePhoto(id,'rear');await angle.decode();
        back.drawImage(angle,80+720*j,top,720,328);
      }
      const tail=new Image();tail.src=rear;await tail.decode();
      ctx.drawImage(tail,0,0,tail.width,tail.height,672,y-4,404,404*tail.height/tail.width);
    }
    return [canvas,sheet].map(c=>c.toDataURL().split(',')[1]);
  },cars.map(([code,id])=>({code,id,
    data:[previous,join(out,'game')].map(path=>read(join(path,id+'-scene.json'))),
    rear:'data:image/png;base64,'+readFileSync(join(out,code,'checks','model-hatch.png'),'base64')
  })));
  for(const [i,name] of ['four-generations','garage-rear'].entries())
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
