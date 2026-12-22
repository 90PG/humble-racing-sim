// Rebuild the RNN14 projections from assembly.mjs. Keep all output outside the game.
// node checks.mjs <Blender output with game/> [previous assembly directory]
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright');
const [out,previous]=process.argv.slice(2),dir=fileURLToPath(new URL('../',import.meta.url));
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const here=join(out,'game'),checks=join(out,'checks');
mkdirSync(checks,{recursive:true});
const v=read(join(out,'views.json'));
const views=name=>[...v[name].slice(0,2),v[name][2]/1000];
const references=['side.png','top.png','auxiliary/front.png','auxiliary/rear.png','photos/nissan-1990-front.jpg',
  'photos/fia-5427-ab.png','docs/sunny-p12.png','photos/rnn14-front.jpg','docs/sunny-nl-p1.png'];
const photos=references.map(file=>'data:image/'+(file.endsWith('jpg')?'jpeg':'png')+';base64,'+
  readFileSync(join(dir,file),'base64'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  await page.addScriptTag({path:join(dir,'../../../src/vendor/three.js')});
  const data=[here,previous].filter(Boolean).map(path=>read(join(path,'gtir-scene.json')));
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
    for(const [x,z,w,h] of [[0,0,2.55,5.05],...[-.715,.715].flatMap(x=>[-1.215,1.215].map(z=>[x,z,.56,.88]))]){
      const patch=new T.Mesh(new T.PlaneGeometry(w,h),material);
      patch.rotation.x=-Math.PI/2;patch.position.set(x,-.001,z);contact.add(patch);
    }
    scene.add(contact);
    window.stills=({views,w,h,n=2,scale,labels=[]})=>{
      const margin=labels.length?54:0;
      const ctx=canvas(w*n,(h+margin)*Math.ceil(views.length/n));
      ctx.fillStyle='#f2f4f7';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
      render.setSize(2*w,2*h);
      for(const [i,[yaw,pitch,old=0,color=0xb63132,az=48,alt=53]] of views.entries()){
        const {group,coats}=models[old];
        coats.forEach(mat=>mat.color.set(color));
        const cam=new T.OrthographicCamera(-w/scale/2,w/scale/2,h/scale/2,-h/scale/2,.01,30);
        cam.position.copy(aim).addScaledVector(dir(yaw,pitch),10);
        if(pitch===90)cam.up.set(-1,0,0);
        cam.lookAt(aim);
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
    window.trace=({rows,w,h,scale=2,both=false})=>{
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
          const index=cols-1-j;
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
  for(const [name,yaw,pitch,w,h] of [['side',90,0,1200,490],['top',90,90,1200,590],['front',0,0,660,490],['rear',180,0,660,490]]){
    await save(name,{w,h,scale:274,n:1,views:[[yaw,pitch]]});
  }
  await save('quarters',{w:824,h:420,scale:171,views:[[42,13],[139,12],[-42,10,0,0x485361,-45],[-139,10,0,0x485361,-45]]});
  await save('light',{w:640,h:332,scale:136,n:3,views:[45,138].flatMap(yaw=>[12,91,179].map(az=>[yaw,14,0,0x778492,az,16]))});
  // Measurements in pixels/mm. Photo cameras look at the middle of the body.
  const side=[[0,[90,0,0,...views('side')],0,[0,0,730,288]],[1,[90,90,0,...views('top')],0,[0,0,740,342]]];
  const ends=[[2,[0,0,0,...views('front')],0,[0,0,390,300]],[3,[180,0,0,...views('rear')],0,[0,0,380,300]]];
  const brochure=[[6,[90,0,.65,477,401,.22675],0,[0,38,935,389]],[6,[-90,90,.56,1745,263,.2265],0,[1270,43,955,440]]];
  const images=[[4,[40.64,4.92,-1.08,466.75,296.88,.20537,9203],850,[0,95,850,445]],
    [5,[-141.432,2.24,2.21,879.68,182.17,.13755,9860],0,[585,48,540,283]]];
  const close=[[7,[23.787,7.809,1.387,545.028,276.552,.26363,5995],900,[32,213,557,374]]];
  const dutch=[[8,[43.188,1.021,.499,613.87,317.664,.27711,10465],0,[0,0,1164,612]]];
  await save('plan-overlay',{w:780,h:360,rows:side});
  await save('end-overlay',{w:430,h:300,rows:ends});
  await save('sunny-p12',{w:850,h:390,rows:brochure});
  await save('sunny-nl',{w:960,h:505,rows:dutch,both:!!previous,scale:1.5});
  await save('photos',{w:850,h:446,rows:images});
  await save('intake',{w:610,h:410,rows:close,both:!!previous});
  if(previous){
    await save('before-after',{w:826,h:405,scale:172,views:[[44,13,1],[138,11,1],[44,13],[138,11]],labels:['原模型','重新建模']});
    await save('compare-photos',{w:800,h:430,rows:images,both:true,scale:1.5});
    await save('compare-plan',{w:740,h:342,rows:side,both:true,scale:1.5});
    await save('compare-ends',{w:420,h:315,rows:ends,both:true});
  }
}finally{
  await browser.close();
}
