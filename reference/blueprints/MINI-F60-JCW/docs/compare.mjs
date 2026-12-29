// Identical camera, light and finish for both of the stock three.js assemblies.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import calibration from '../../mini/calibration.json' with {type:'json'};
import record from '../vehicle.json' with {type:'json'};
const {chromium}=createRequire(import.meta.url)('playwright');
const work=process.argv[2];
const folder=join(work,'checks');
mkdirSync(folder,{recursive:true});
const three=readFileSync(new URL('../../../../src/vendor/three.js',import.meta.url),'utf8');
const finish=readFileSync(new URL('../../../../src/js/presentation/three-renderer/mini-stripes.mjs',import.meta.url),'utf8');
const read=name=>JSON.parse(readFileSync(join(work,name,'scene.json'),'utf8'));
const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--use-angle=metal','--enable-gpu']
});

async function prepare({game,before,wheels,photos}){
  const T=window.THREE;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.outputColorSpace=T.SRGBColorSpace;
  function assemble(data){
    const scene=new T.ObjectLoader().parse(data.scene);
    let paint,roof,wing;
    scene.traverse(o=>{
      if(o.uuid===data.wing)wing=o;
      if(!o.isMesh)return;
      if(o.material.uuid===data.paint)paint=o.material;
      if(o.material.uuid===data.roof)roof=o.material;
      if(o.material.map){o.material.map=null;o.material.color.set(0x20242a)}
      if(o.material.uuid===data.rim)o.material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
          'diffuseColor.rgb = vColor.rgb * mix(vec3(1.0), diffuseColor.rgb, vColor.a);');
      };
    });
    const sun=new T.DirectionalLight(0xfff6e7,2.1);
    const rim=new T.DirectionalLight(0xd2e7ff,1.26);
    scene.add(sun,rim,new T.HemisphereLight(0xfffdfb,0xc0cadb,1.57));
    // Place the contact patch under the tyres and the floor, equally for both cars.
    const patch=document.createElement('canvas');
    patch.width=512;patch.height=1024;
    const ctx=patch.getContext('2d');
    ctx.filter='blur(29px)';ctx.fillStyle='rgba(10,26,40,.26)';
    ctx.fillRect(77,96,358,835);
    ctx.filter='blur(9px)';ctx.fillStyle='rgba(8,19,31,.48)';
    for(const x of [88,424])for(const y of [227,797])ctx.fillRect(x-24,y-34,48,68);
    const shadow=new T.Mesh(new T.PlaneGeometry(2.4,4.8),
      new T.MeshBasicMaterial({map:new T.CanvasTexture(patch),transparent:true,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;
    scene.add(shadow);
    const stripe=data.stripes&&window.miniStripeFinish(T,{paint,roof},data.stripes);
    return {scene,paint,roof,wing,sun,rim,shadow,stripe};
  }
  const cars={now:assemble(game),old:before&&assemble(before),wheels:wheels.map(assemble)};
  const images=await Promise.all(photos.map(async src=>{
    const img=new Image();
    img.src=src;
    await img.decode();
    return img;
  }));
  window.sheet=({shots,width,height,cols=2})=>{
    const sheet=document.createElement('canvas');
    sheet.width=width*cols;
    sheet.height=height*Math.ceil(shots.length/cols);
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,sheet.width,sheet.height);
    const sc=2;
    renderer.setSize(width*sc,height*sc);
    for(const [i,shot] of shots.entries()){
      const x=(i%cols)*width,y=Math.floor(i/cols)*height;
      ctx.fillStyle='#eff3f5';ctx.fillRect(x+1,y+1,width-2,height-2);
      if(shot.photo!=null){
        ctx.drawImage(images[shot.photo],...shot.crop,x,y,width,height);
        continue;
      }
      const {old=false,yaw,pitch,span,target=[0,.75,0],dist=8,ortho=false,light,roll=0,dx=0,dy=0,
        paint=0x64979a,roof=0x20242a,remove=false,wheel}=shot;
      const car=wheel!=null?cars.wheels[wheel]:old?cars.old:cars.now;
      if(car.paint){
        car.paint.color.setHex(paint);
        car.paint.roughness=.4;
        car.roof.color.setHex(roof);
        car.stripe?.(shot.stripe);
      }
      if(car.wing)car.wing.visible=!remove;
      const rad=Math.PI/180,a=rad*yaw,b=rad*pitch;
      const camera=ortho?new T.OrthographicCamera(-span/2,span/2,span*height/width/2,-span*height/width/2,.01,80):
        new T.PerspectiveCamera(Math.atan(span*height/width/(2*dist))*360/Math.PI,width/height,.01,80);
      camera.position.fromArray(target).addScaledVector(
        new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)),dist);
      camera.lookAt(...target);
      camera.rotateZ(roll*rad);
      if(dx||dy)camera.setViewOffset(width,height,-dx,-dy,width,height);
      const sign=Math.sign(Math.cos(a))||1;
      const near=yaw<0?-1:1;
      car.sun.position.set(...(light??[near*4.4,6.8,sign*1.5]));
      car.rim.position.set(...(shot.fill??[-near*4,3.8,-sign*4]));
      car.shadow.visible=pitch>0&&wheel==null;
      renderer.render(car.scene,camera);
      ctx.drawImage(renderer.domElement,x,y,width,height);
      if(shot.title){
        ctx.textAlign='center';
        ctx.fillStyle='#162b35';ctx.font='600 21px -apple-system, sans-serif';
        ctx.fillText(shot.title,x+width/2,y+height-49,width-22);
        ctx.fillStyle='#415566';ctx.font='16px -apple-system, sans-serif';
        ctx.fillText(shot.spec,x+width/2,y+height-21,width-22);
      }
    }
    return sheet.toDataURL().split(',')[1];
  };
}

try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addScriptTag({content:three});
  await page.addScriptTag({content:finish.replace('export function miniStripeFinish','window.miniStripeFinish = function')});
  const before=existsSync(join(work,'before','scene.json'))&&read('before');
  const wheels=JSON.parse(readFileSync(join(work,'game/wheels.json'),'utf8'));
  const photos=['front','rear'].map(name=>'data:image/png;base64,'+
    readFileSync(new URL('../photos/jcw-'+name+'.png',import.meta.url),'base64'));
  await page.evaluate(prepare,{game:read('game'),before,wheels,photos});
  const save=async (name,width,height,shots,cols=2)=>{
    const base64=await page.evaluate(o=>window.sheet(o),{width,height,shots,cols});
    writeFileSync(join(folder,'model-'+name+'.png'),Buffer.from(base64,'base64'));
  };
  const front={yaw:37,pitch:12,span:5.15,dist:8.6,dx:42,dy:-25};
  const rear={yaw:141,pitch:10,span:5.1,dist:8.6,dx:-30,dy:-23};
  const pair=s=>[{...s,old:true},s];
  const straight=(yaw,span=2.54)=>({yaw,pitch:0,span,ortho:true,dy:2});
  const side=straight(90,4.85);
  await save('views',920,490,[front,rear,{...front,yaw:-48,pitch:21,dx:-42,dy:-36,span:5.42},
    {...rear,yaw:-134,pitch:19,dx:44,dy:-36,span:5.42},side,{...side,yaw:-90,roof:0xbc2028,paint:0xe8e6df}]);
  if(before){
    await save('revision',920,490,[...pair(front),...pair(rear)]);
    await save('front-comparison',890,580,[...pair(straight(0,2.65)),...pair({...front,yaw:25,span:4.35})]);
    await save('camera-comparison',890,580,[...pair(straight(180,2.65)),...pair({...rear,yaw:155,span:4.35})]);
    await save('side-comparison',1200,478,pair(side),1);
  }
  const close={yaw:149,pitch:12,span:2.95,dist:6,target:[0,1.13,-1.32],roof:0xbc2028};
  await save('garage',935,480,[close,{...close,remove:true}]);
  const stock={paint:0x153730,roof:0xbc2028};
  const red={...stock,stripe:'sport-red'},black={paint:0xe8e6df,roof:0x181b20,stripe:'sport-black'};
  await save('factory',940,500,[{...front,...stock},{...rear,...stock}]);
  const sport=[{...front,yaw:40,pitch:18,dy:-37,span:5.32},{...rear,yaw:-117,pitch:8,dx:46,dy:-18,span:5.43}];
  await save('stripes',940,500,[red,black].flatMap(choice=>sport.map(shot=>({...shot,...choice}))));
  const {camera,roll,photoCrop}=calibration.f60jcw;
  await save('photos',1000,600,camera.flatMap(([yaw,pitch,dist,span,dx,dy],i)=>[
    {photo:i,crop:photoCrop[i]},
    {...red,yaw,pitch,dist,span,dx,dy,roll:roll[i],light:i?[-5,7,-2.5]:[-4,6,3],fill:i?[4,3.8,4]:[6,3.8,-2]}
  ]));
  await save('wheel-catalogue',415,492,wheels.map(({name,code,size,j,inches,accessory},i)=>({
    wheel:i,yaw:90,pitch:0,span:.765,ortho:true,target:[0,0,0],dy:-36,light:[4,5,2],
    title:code+'  ·  '+name.replace(/^JCW /,''),spec:(accessory?'原厂附件':i?'原厂选装':'标准轮组')+'   /   '+j+'J × '+inches+'   /   '+size
  })),5);
  await save('palette',430,298,record.paint.options.map(({hex,name,code,press})=>({
    ...front,dx:20,dy:-47,span:5.41,paint:parseInt(hex.slice(1),16),
    roof:['C19','B22','B58','A94'].includes(code)?stock.roof:0x181b20,
    title:code+'  ·  '+name.zh,spec:name.en+(press?'  ·  发布色':code==='B71'?'  ·  手册标准色':'')
  })),5);
  if(errors.length)throw new Error(errors.join('\n'));
}finally{
  await browser.close();
}
