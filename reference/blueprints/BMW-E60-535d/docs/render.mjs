// Render both assembled cars at stock height using Node, esbuild and Playwright.
// Pass an output directory, then optional earlier checkouts or bundles:
// original 535d, preceding rear end, dense shells, first shared front end.
// No photo or CAD image is imported into the game.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {buildSync} from 'esbuild';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const out=resolve(process.argv[2]);
const [before,rearBefore,dense,paired]=process.argv.slice(3,7).map(arg=>arg&&resolve(arg));
const cameras=JSON.parse(readFileSync(new URL('cameras.json',import.meta.url)));
const models={e60535d:'BMW-E60-535d',e60m5:'BMW-E60-M5'};
const source=dir=>dir.endsWith('.js')?readFileSync(dir,'utf-8'):buildSync({
  stdin:{contents:[
    "export {GameContext,CAR_SHAPES,CAR_ORDER} from './src/js/application/runtime.mjs';",
    "export {bindThree} from './src/js/presentation/three-renderer/three-context.mjs';",
    "export {createCarObject} from './src/js/presentation/three-renderer/car-object.mjs';"
  ].join('\n'),resolveDir:dir},bundle:true,format:'iife',globalName:'cars',write:false,minify:true
}).outputFiles[0].text;
const data=path=>'data:image/'+(path.endsWith('.png')?'png':'jpeg')+';base64,'+readFileSync(path).toString('base64');
const browser=await chromium.launch({
  ...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--enable-gpu','--use-angle=metal']
});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>{throw e});
  await page.addScriptTag({path:join(root,'src/vendor/three.js')});
  for(const [key,path] of Object.entries({before,rearBefore,dense,paired})){
    if(!path)continue;
    await page.addScriptTag({content:source(path)});
    await page.evaluate(key=>{window[key]=window.cars},key);
  }
  await page.addScriptTag({content:source(root)});
  for(const [id,name] of Object.entries(models)){
    if(process.env.E60_ONLY&&id!==process.env.E60_ONLY)continue;
    const path=join(root,'reference/blueprints',name),folder=join(out,name,'checks');
    mkdirSync(folder,{recursive:true});
    const photos={},blueprints={};
    for(const view of ['front','rear'])photos[view]=data(join(path,'photos','LCI-'+view+'.jpg'));
    for(const view of ['front','rear','top','side'])blueprints[view]=data(join(path,view+'.png'));
    console.log(name,await page.evaluate(mount,{id,photos,blueprints,cameras:cameras[id]}));
    const save=async(job,filename,ext='png')=>{
      const result=await page.evaluate(({job,ext})=>window.capture(job,ext),{job,ext});
      writeFileSync(join(folder,'model-'+filename+'.'+ext),Buffer.from(result,'base64'));
    };
    if(process.env.E60_QUICK){
      await save({kind:process.env.E60_QUICK},'quick');
    }else{
      await save({kind:'hero'},'assembly');
      await save({kind:'match'},'photomatch','jpg');
      await save({kind:'overlay'},'photo-overlay','jpg');
      await save({kind:'ortho'},'orthographic');
      await save({kind:'grille'},'grille');
      await save({kind:'light'},'panels','jpg');
      if(id==='e60m5'){
        await save({kind:'family'},'family','jpg');
        await save({kind:'registration'},'registration');
      }
      if(id==='e60m5'&&paired)await save({kind:'front'},'front-comparison');
      if(id==='e60535d'&&before)await save({kind:'compare'},'before-after','jpg');
      if(rearBefore)await save({kind:'rear'},'rear-comparison','jpg');
      if(dense)await save({kind:'simplify'},'panel-comparison','jpg');
    }
  }
}finally{await browser.close()}

async function mount({id,photos,blueprints,cameras}){
  const T=window.THREE,m5=id==='e60m5',name=m5?'M5':'535d',rad=Math.PI/180;
  const load=async items=>{
    for(const [key,url] of Object.entries(items)){
      const pic=new Image(); pic.src=url;await pic.decode();items[key]=pic;
    }
  };
  await load(photos);await load(blueprints);
  function assemble({GameContext,CAR_SHAPES,CAR_ORDER,bindThree,createCarObject},type=id){
    bindThree(T);
    const game=new GameContext(),settings=game.settings;
    const {CAR_SPECS,resetPowertrain}=game.simulation;
    game.scene=new T.Scene();
    const {makeCar}=createCarObject({game,settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
      carColorOf:(type,part)=>part==='rim'?CAR_SHAPES[type].rimColor:CAR_SPECS[type].paintColor,
      contactShadow:()=>new T.Texture()});
    const car=makeCar(type,true),model=car.models[type],body=new T.Group();
    const shell=model.shell.clone();
    shell.visible=true; body.add(shell);
    for(const wheel of model.wheels){
      const pivot=wheel.pivot.clone();
      pivot.position.set(wheel.pivot.position.x,wheel.radius,wheel.z);
      pivot.rotation.set(0,0,0);
      for(const part of pivot.children)if(part.isGroup)part.rotation.set(0,0,0);
      body.add(pivot);
    }
    let count=0;
    shell.traverseVisible(o=>{if(o.isMesh)count+=(o.geometry.index??o.geometry.attributes.position).count/3});
    return {body,model,spec:CAR_SPECS[type],paint:CAR_SPECS[type].paintColor,count};
  }
  const now=assemble(window.cars),earlier={};
  if(m5)earlier.diesel=assemble(window.cars,'e60535d');
  if(m5&&window.paired){
    earlier.paired=assemble(window.paired);
    earlier.pairedDiesel=assemble(window.paired,'e60535d');
  }
  for(const key of ['before','rearBefore','dense']){
    if(window[key]?.CAR_SHAPES[id])earlier[key]=assemble(window[key]);
  }
  const scene=new T.Scene();
  scene.add(new T.HemisphereLight(0xe6f3ff,0xcac4b5,1.65));
  const lighting=[[5,7,3,2.4],[2,3,-5,1.6],[-3,3,2,1]];
  const lights=lighting.map(([x,y,z,l])=>{
    const key=new T.DirectionalLight(0xfff6e7,l);key.position.set(x,y,z);
    scene.add(key);return key;
  });
  // All measurements and photographs use one isotropic projection per view.
  const renderer=window.e60Renderer??=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  const shade=document.createElement('canvas');
  shade.width=shade.height=128;
  const ctx=shade.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [t,color] of [[0,'#102530a6'],[.55,'#10253066'],[1,'#10253000']])fade.addColorStop(t,color);
  ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  const floor=new T.Mesh(new T.PlaneGeometry(3.15,6.2),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(shade),transparent:true,depthWrite:false
  }));
  floor.rotation.x=-Math.PI/2;
  floor.position.set(0,-.002,-.126);scene.add(floor);
  function project({width,height,yaw,pitch,roll=0,u,v,s,d,angle,tone,prior,aa=1.65,ground=false}){
    const {body,model,paint}=prior?earlier[prior]:now;
    floor.visible=ground;
    for(const mat of [model.roof,model.paint])mat.color.set(tone??paint);
    scene.add(body);
    lights[0].position.set(...(angle==null?lighting[0].slice(0,3):[6*Math.cos(angle),4,6*Math.sin(angle)]));
    let cam;
    if(d){
      cam=new T.PerspectiveCamera(2*Math.atan(height/(2*d*s))/rad,width/height,.05,90);
      cam.projectionMatrix.elements[8]=1-2*u/width;
      cam.projectionMatrix.elements[9]=2*v/height-1;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }else cam=new T.OrthographicCamera(-u/s,(width-u)/s,v/s,(v-height)/s,.05,70);
    cam.rotation.set(-pitch*rad,yaw*rad,roll*rad,'YXZ');
    cam.position.set(0,0,d||12).applyQuaternion(cam.quaternion);
    if(d)cam.position.y+=.734;
    renderer.setSize(Math.round(width*aa),Math.round(height*aa),false);
    renderer.render(scene,cam);
    scene.remove(body);
    return renderer.domElement;
  }
  const matched=(key,prior=false)=>{
    const {size:[width,height],eye:[yaw,pitch,roll,u,v,d,s]}=cameras[key];
    return project({width,height,yaw,pitch,roll,u,v,d,s,prior,tone:m5?0x8c9eae:0x8292a3});
  };
  const board=document.createElement('canvas'),g=board.getContext('2d');
  function start(w,h,color='#f1f3f5'){
    board.width=w;board.height=h;g.fillStyle=color;g.fillRect(0,0,w,h);
    g.imageSmoothingQuality='high';
  }
  function label(text,x,y,size=25,weight=500,color='#213547'){
    g.fillStyle=color;g.font=weight+' '+size+'px "Helvetica Neue","PingFang SC",sans-serif';g.fillText(text,x,y);
  }
  const band=(x,y,width)=>{
    for(const [i,col] of ['#3399ca','#293f7e','#ce4052'].entries()){
      g.fillStyle=col;g.fillRect(x+width*i/3,y,width/3,5);
    }
  };
  function title(text,w){
    label('BMW  /  E60   '+name,48,67,37,700);
    label(text,480,65,25,500,'#536a7d');band(w-210,49,162);
  }
  function photoBoard(compare,overlay){
    const keys=['front','rear'],width=compare?1040:1220,cols=compare?3:2,step=width+16;
    const header=114;
    const sizes=keys.map(key=>Math.round(photos[key].height*width/1700));
    const w=step*cols+70;
    start(w,sizes[0]+sizes[1]+header+108);title(compare?'实车与车身返修前后   /   同机位、同车漆、同光照':overlay?'实车叠合检查   /   相机由轮心与车身特征估计':'实车与游戏装配   /   按轮心、玻璃和灯角估算相机',w);
    const labels=['实车  ·  '+(m5?'M5 LCI':'5 系 LCI 标准包围'),...(compare?['535d  ·  返修前']:[]),overlay?'实车 + 游戏装配':name+'  ·  游戏装配'];
    for(const [i,text] of labels.entries())label(text,44+i*step,header+12,21,600);
    let y=header+36;
    for(const [i,key] of keys.entries()){
      const h=sizes[i];
      g.drawImage(photos[key],44,y,width,h);
      for(let col=1;col<cols;col++){
        const x=44+col*step;
        g.fillStyle='#dfe5ea';g.fillRect(x,y,width,h);
        if(overlay){g.drawImage(photos[key],x,y,width,h);g.globalAlpha=.59}
        g.drawImage(matched(key,compare&&col===1&&'before'),x,y,width,h);
        g.globalAlpha=1;
      }
      y+=h+16;
    }
    label('Auto-Data.net   /   '+(m5?'实车照片中后视镜折起':'照片用于核对标准版外形，轮圈及配置有差异')+'     ·     游戏保留单色灯罩和连续侧窗',44,y+20,18,400,'#536a7d');
  }
  function spins(light,simplify){
    const w=2224,h=simplify?1272:1230,sw=1086,sh=544;
    start(w,h);
    title(simplify?'大面与转角   /   同一机位和光照':light?'转动光源   /   前后翼子板及车肩':'原厂装配   /   '+now.count+' 个车身三角面',w);
    if(simplify){
      label('初版   ·   '+earlier.dense.count+' 个三角面',32,126,23,600);
      label('当前   ·   '+now.count+' 个三角面',1130,126,23,600);
    }
    const views=simplify?[[49,9,.7],[49,9,.7],[-134,8,4.8],[-134,8,4.8]]:
      light?[[49,9,.7],[49,9,3.5],[131,8,2.7],[131,8,5.7]]:[[45,11],[133,11],[-32,5],[-145,5]];
    for(const [i,[yaw,pitch,angle]] of views.entries()){
      const x=20+i%2*(sw+12),y=(simplify?145:103)+Math.floor(i/2)*(sh+12);
      g.fillStyle='#e4e9ed';g.fillRect(x,y,sw,sh);
      const shot=project({yaw,pitch,width:sw,height:sh,s:201,u:Math.round(sw/2-24*Math.sin(yaw*rad)),v:sh*.5+146,
        angle,tone:light||simplify?0x7e94ab:null,ground:true,prior:simplify&&i%2===0&&'dense'});
      g.drawImage(shot,x,y,sw,sh);
    }
  }
  function rear(){
    const pad=22,sw=898,sh=518,gap=14,w=sw*3+2*pad+2*gap;
    start(w,106+sh*2+gap+46);
    title('尾箱与后保险杠   /   侧后与正后核对',w);
    const cols=['实车与后视图   /   '+(m5?'M5 LCI':'5 系 LCI'), '上一版   ·   '+earlier.rearBefore.count+' 面', '当前   ·   '+now.count+' 面'];
    const crop=m5?[0,177,851]:[0,225,937];
    for(let col=0;col<3;col++){
      const x=pad+col*(sw+gap),y=116;
      label(cols[col],x,99,21,600);
      g.fillStyle='#dfe5ea';
      g.fillRect(x,y,sw,sh);g.fillRect(x,y+sh+gap,sw,sh);
      if(col===0){
        g.drawImage(photos.rear,crop[0],crop[1],crop[2],sh*crop[2]/sw,x,y,sw,sh);
        const [ru,rv,rs]=m5?[597.5,601,634/1.846]:[424,575.5,612/1.846];
        g.drawImage(blueprints.rear,ru-rs*1.03,rv-rs*1.22,rs*2.06,rs*2.06*sh/sw,x,y+sh+gap,sw,sh);
      }else{
        const prior=col===1&&'rearBefore',match=matched('rear',prior),k=match.width/1700;
        g.drawImage(match,crop[0]*k,crop[1]*k,crop[2]*k,sh*crop[2]/sw*k,x,y,sw,sh);
        const view=project({width:sw,height:sh,yaw:180,pitch:0,s:sw/2.06,u:sw/2,v:1.22*sw/2.06,tone:0x8c9eae,prior});
        g.drawImage(view,x,y+sh+gap,sw,sh);
      }
    }
    label('Auto-Data.net   /   Outlines     ·     同车漆、同光照、同机位，局部等比放大',pad,sh*2+gap+141,18,400,'#536a7d');
  }
  function front(){
    const sw=1000,sh=406,pad=28,gap=16,step=sw+gap,w=sw*2+pad*2+gap;
    start(w,1070);
    label('BMW  /  E60',pad,54,36,700);
    label('双肾下沿、前杠和轮眉',370,53,26,500,'#536a7d');
    band(w-pad-162,38,162);
    const yaw=57,pitch=4,s=498;
    const u=sw/2-s*(.453*Math.cos(yaw*rad)-1.867*Math.sin(yaw*rad));
    const v=sh/2+s*(.614*Math.cos(pitch*rad)-Math.sin(pitch*rad)*
      (.453*Math.sin(yaw*rad)+1.867*Math.cos(yaw*rad)));
    for(const [row,model] of ['535d','M5'].entries()){
      const y=118+row*(sh+68);
      for(let i=0;i<2;i++){
        const prior=row===0?(i?'diesel':'pairedDiesel'):(i?null:'paired');
        const x=pad+i*step,count=prior?earlier[prior].count:now.count;
        label(model+'     /     '+(i?'修改后':'修改前')+'     ·     '+count+' 面',x,y-15,24,600);
        g.fillStyle='#e3e8ec';g.fillRect(x,y,sw,sh);
        g.drawImage(project({width:sw,height:sh,yaw,pitch,s,u,v,angle:.1,prior,tone:0x899dad}),x,y,sw,sh);
      }
    }
    label('两车使用同一机位、车漆和光照。车身面数包括原厂尾翼、底板和尾管，不含车轮和驾驶员。',pad,1047,20,500,'#536a7d');
  }
  function family(){
    const sw=1080,pad=30,step=sw+16,w=2*sw+2*pad+16;
    start(w,1542);
    label('BMW  /  E60',pad,61,36,700);
    label('共用车身   /   固定机位、相同车漆和光照',390,60,25,500,'#536a7d');
    band(w-pad-162,44,162);
    for(const [i,text] of ['535d','M5'].entries()){
      const prior=i===0&&'diesel',x=pad+i*step;
      const model=i===0?earlier.diesel:now;
      label(text+'    ·    '+model.count+' 个车身三角面',x,120,25,600);
      function view(y,height,yaw,pitch,s,at,angle){
        const u=sw/2-s*(at[0]*Math.cos(yaw*rad)-at[2]*Math.sin(yaw*rad));
        const v=height/2+s*(at[1]*Math.cos(pitch*rad)-Math.sin(pitch*rad)*
          (at[0]*Math.sin(yaw*rad)+at[2]*Math.cos(yaw*rad)));
        g.fillStyle='#e3e8ec';g.fillRect(x,y,sw,height);
        g.drawImage(project({width:sw,height,yaw,pitch,s,u,v,angle,prior,tone:0x899dad,ground:true}),x,y,sw,height);
      }
      view(144,456,69,6,194,[0,.73,-.126],.2);
      view(616,424,57,4,507,[.475,.62,1.87],.1);
      view(1056,409,-153,5,419,[-.15,.71,-2.23],-1.2);
    }
    label('前灯、尾灯、机盖、车门上沿和行李厢盖共用定位点。包围、前轮眉、侧裙、后视镜、尾翼和排气按车型区分。',pad,1510,22,500,'#536a7d');
  }
  const refs=m5?{front:[0,0,587,675,632/1.846],rear:[180,0,597.5,601,634/1.846],
    side:[90,0,876,676.5,990/2.889],top:[90,90,91+2301.5*1666/4855,405,1666/4.855]}:
    {front:[0,0,422.5,560,612/1.846],rear:[180,0,424,575.5,612/1.846],
    side:[90,0,862.5,559.5,930/2.888],top:[90,90,125+2296*1563/4841,400,1563/4.841]};
  // Orthographic part masks use the actual indexed shells. Uniform materials
  // separate differences in geometry from highlights, paint and reflected light.
  function registration(){
    const width=1840,pad=34,gap=36,col=(width-2*pad-gap)/2;
    const blue='#0085b7',orange='#d9542c',ink='#254458';
    start(width,1602,'#f8fafb');
    label('BMW  /  E60',pad,62,39,700);
    label('同坐标叠合',326,61,29,600,'#536a7d');
    for(const [x,color,text] of [[1108,blue,'535d 轮廓'],[1351,orange,'M5 轮廓'],[1583,ink,'投影重合']]){
      g.fillStyle=color;g.fillRect(x,40,28,20);label(text,x+42,60,23,600);
    }
    const templates=[earlier.diesel,now];
    const shade={paint:193,roof:193,frame:193,glass:70,head:39,tail:39,housing:98,mirror:98,
      trim:88,grille:28,chrome:128,metal:130,wing:115};
    const masks=templates.map(({spec,model})=>{
      const shape=window.cars.CAR_SHAPES[spec.id].mesh;
      const object=new T.Group();
      const attr=new T.Float32BufferAttribute(shape.xyz.map(x=>x/1000),3);
      for(const [key,k] of Object.entries(shade)){
        if(!shape[key])continue;
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',attr);geo.setIndex(shape[key]);
        object.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:0x010101*k})));
      }
      // For axle measurements omit the far axle. The wheel centres and
      // tread extents below are measured from the stock tyre meshes.
      model.wheelsGroup.updateMatrixWorld(true);
      const wheels=model.wheels.map(w=>{
        const tyre=new T.Mesh(w.rubber.geometry.clone(),new T.MeshBasicMaterial({color:0x333333}));
        tyre.applyMatrix4(w.rubber.matrixWorld);
        object.add(tyre);
        const box=new T.Box3().setFromObject(tyre,true);
        const wheel=w.front?spec.wheels.front:spec.wheels.rear;
        // Use the measured rim envelope so spokes do not obscure the tyre comparison.
        const size=new T.Box3().setFromObject(w.alloy,true).getSize(new T.Vector3());
        const rim=new T.Mesh(new T.CylinderGeometry(size.y/2,size.y/2,size.x,64),
          new T.MeshBasicMaterial({color:0x949494}));
        rim.rotation.z=Math.PI/2;
        box.getCenter(rim.position);object.add(rim);
        return {tyre,rim,front:w.front,side:w.side,box,wheel};
      });
      return {object,wheels};
    });
    const tmp=document.createElement('canvas'),ctx=tmp.getContext('2d',{willReadFrequently:true});
    function layer({object,wheels},yaw,w,h,s,u,v){
      for(const m of wheels)m.tyre.visible=m.rim.visible=yaw===90||m.front===(yaw===0);
      const cam=new T.OrthographicCamera(-u/s,(w-u)/s,v/s,(v-h)/s,.05,70);
      cam.rotation.y=yaw*rad;cam.position.set(0,0,12).applyQuaternion(cam.quaternion);
      renderer.setSize(w*2,h*2,false);renderer.render(object,cam);
      tmp.width=w;tmp.height=h;
      ctx.drawImage(renderer.domElement,0,0,w,h);
      return ctx.getImageData(0,0,w,h);
    }
    function view(x,y,w,h,yaw,s,u,v){
      const [a,b]=masks.map(m=>layer(m,yaw,w,h,s,u,v));
      // A darker pixel denotes an exposed component or the nearer silhouette.
      const level=(d,i)=>255-(255-d[i])*d[i+3]/255;
      for(let i=0;i<a.data.length;i+=4){
        const d=level(a.data,i),m=level(b.data,i),lo=Math.min(d,m);
        const color=lo>=254?[235,241,244]:d+24<m?[0,144,192]:m+24<d?[231,97,52]:
          [lo*.86+2,lo*.8+26,lo*.76+44];
        a.data.set([...color,255],i);
      }
      g.putImageData(a,x,y);
    }
    for(const [i,name] of ['前轴','后轴'].entries()){
      const x=pad+i*(col+gap),cx=x+col/2,s=388;
      label(name+'     /     '+(i?'正后视':'正前视'),x,116,23,600);
      view(x,133,col,622,i*180,s,col/2,599);
      for(const [j,{wheels}] of masks.entries()){
        const c=j?orange:blue,y=784+62*j;
        const {box,wheel}=wheels.find(w=>w.front===!i&&w.side===1);
        const centre=box.getCenter(new T.Vector3()).x,breadth=box.getSize(new T.Vector3()).x;
        const r=centre*s;
        g.fillStyle=c;
        g.fillRect(cx-r,y-1,2*r,2);
        for(const dir of [-1,1]){
          const w=breadth*s,at=cx+dir*r;
          g.fillRect(at-w/2,y-6,w,12);
          g.fillRect(at-1.5,y-19,3,38);
        }
        const desc=(j?'M5':'535d')+'     轮距 '+Math.round(centre*2000)+' mm     胎宽 '+
          Math.round(breadth*1000)+' mm     '+wheel.rimWidthIn+'J × '+wheel.rimIn;
        g.font='600 21px "Helvetica Neue","PingFang SC",sans-serif';
        const tw=g.measureText(desc).width;
        g.fillStyle='#f8fafb';g.fillRect(cx-tw/2-12,y-19,tw+24,38);
        label(desc,cx-tw/2,y+7,21,600,c);
      }
    }
    label('侧视    /    共用中心线和地面基准',pad,922,24,600);
    label('轮辋按外径简化。两侧短横条为胎宽，竖标为轮心。',1266,921,20,500,'#536a7d');
    const s=344;
    view(pad,946,width-2*pad,565,90,s,(width-2*pad)/2-.126*s,533);
    label('玻璃、灯罩和双肾重合。车身宽均为 1846 mm，前轮眉最宽处为 1821 / 1846 mm，含后视镜为 2030 / 2037 mm。',pad,1560,23,500,ink);
    for(const {object} of masks)for(const mesh of object.children){
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  function grille(){
    const gap=16,pad=28,frontWidth=1104,sideWidth=566,h=294,w=frontWidth+sideWidth+gap+pad*2;
    start(w,1158);
    title('双肾位置   /   正视、侧视与实车角度',w);
    const tone=0x899dad;
    const panel=(x,y,width,height)=>{
      g.fillStyle='#e2e8ed';g.fillRect(x,y,width,height);
    };
    for(const [i,key] of ['front','side'].entries()){
      const [yaw,pitch,ru,rv,rs]=refs[key],width=i?sideWidth:frontWidth;
      const s=i?width/.748:width/1.896,x=pad+(i?frontWidth+gap:0);
      const u=i?2.364*s:width/2,v=.674*s+h/2;
      // The two front drawings disagree in height. Register the entire
      // crop on the inboard tip of the lamp; no adjustment to the side.
      const datum=i?rv:(m5?460.5:367)+.608*rs;
      label(i?'侧视图   /   按轮心和地面定位':'正视图   /   按车宽和大灯内角定位',x,111,21,600);
      g.drawImage(blueprints[key],ru-u*rs/s,datum-v*rs/s,width*rs/s,h*rs/s,x,128,width,h);
      panel(x,128+h+gap,width,h);
      g.drawImage(project({width,height:h,yaw,pitch,u,v,s,tone}),x,128+h+gap,width,h);
    }
    const sw=(w-gap-2*pad)/2,sh=294,y=798;
    const [left,top,span]=m5?[870,344,825]:[866,355,825];
    const img=matched('front'),k=img.width/1700;
    label('实车   /   '+(m5?'M5 LCI':'5 系 LCI 标准包围'),pad,y-17,21,600);
    label('游戏装配   /   '+name,pad+sw+gap,y-17,21,600);
    panel(pad+sw+gap,y,sw,sh);
    g.drawImage(photos.front,left,top,span,sh*span/sw,pad,y,sw,sh);
    g.drawImage(img,left*k,top*k,span*k,sh*span/sw*k,pad+sw+gap,y,sw,sh);
    label('Outlines   /   Auto-Data.net      ·      正面与侧面各自等比投影。照片使用整车估算机位。',pad,1131,19,500,'#536a7d');
  }
  function ortho(){
    start(2432,1414,'#fff');
    title('四视图校核   /   统一按比例投影，保留线稿与实车尺寸差异',2432);
    for(const [key,[yaw,pitch,ru,rv,rs]] of Object.entries(refs)){
      const img=blueprints[key],wide=key==='top'||key==='side',top=key==='top';
      const width=wide?1620:754,height=top?694:536,x=wide?788:16,y=top||key==='rear'?678:95;
      const s=311,u=wide?767:377,v=top?347:508;
      g.save();g.beginPath();g.rect(x,y,width,height);g.clip();
      g.drawImage(img,x+u-ru*s/rs,y+v-rv*s/rs,img.width*s/rs,img.height*s/rs);
      g.globalCompositeOperation='multiply';g.globalAlpha=.5;
      g.drawImage(project({width,height,yaw,pitch,u,v,s,tone:0x74a3bb}),x,y,width,height);
      g.restore();
    }
  }
  window.capture=({kind},ext)=>{
    if(kind==='family')family();
    else if(kind==='registration')registration();
    else if(kind==='front')front();
    else if(kind==='grille')grille();
    else if(kind==='rear')rear();
    else if(kind==='ortho')ortho();
    else if(['match','compare','overlay'].includes(kind))photoBoard(kind==='compare',kind==='overlay');
    else spins(kind==='light',kind==='simplify');
    return board.toDataURL(ext==='jpg'?'image/jpeg':'image/png',.96).split(',')[1];
  };
  return {current:now.count,...Object.fromEntries(Object.entries(earlier).map(([key,v])=>[key,v.count]))};
}
