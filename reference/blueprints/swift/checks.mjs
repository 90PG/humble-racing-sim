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
  function view(w,h,{angle,pitch=0,roll=0,distance,span,dx=0,dy=0,center=[0,.76,0]},[x,y,width,height]=[0,0,w,h]){
    const a=T.MathUtils.degToRad(angle),p=T.MathUtils.degToRad(pitch);
    const camera=distance
      ?new T.PerspectiveCamera(2*Math.atan(.5*span*h/w/distance)*180/Math.PI,w/h,.05,100)
      :new T.OrthographicCamera(-span/2,span/2,span*h/(2*w),-span*h/(2*w),.05,100);
    camera.position.set(...center).addScaledVector(new T.Vector3(Math.sin(a)*Math.cos(p),Math.sin(p),
      Math.cos(a)*Math.cos(p)),distance||8);
    if(pitch===90)camera.up.set(-1,0,0);
    camera.lookAt(...center);
    if(roll)camera.rotateZ(T.MathUtils.degToRad(roll));
    camera.setViewOffset(w,h,x-dx,y-dy,width,height);
    return camera;
  }
  function project(scene,ctx,left,top,w,h,settings,contact=false){
    const camera=view(w,h,settings);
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

  {
    const ss=car.code==='ZC31S',c=layer(440,476,true);
    const [x,y,d]=ss?[216,146,278]:[268,246,89];
    c.drawImage(assets.rim,x-d/2,y-d/2,d,d,0,18,220,220);
    c.fillStyle="#22262b";c.fillRect(220,18,220,220);
    project(current,c,220,18,220,220,{angle:ss?114:44,pitch:0,span:ss?.52:.51,center:[ss?.81:.805,.301,1.195]});
    c.font='bold 11px system-ui';c.fillStyle='#26384a';c.fillText(car.code+'   原厂宣传图',7,13);c.fillText('游戏原装轮毂',228,13);
    // The side shots show the openings head-on. They are adjacent-year
    // references, so keep the launch image above for trim identification.
    const [cx,cy,crop]=ss?[116,328,96]:[209,504,142];
    c.drawImage(assets['photo-side'],cx-crop/2,cy-crop/2,crop,crop,0,256,220,220);
    c.fillStyle='#22262b';c.fillRect(220,256,220,220);
    project(current,c,220,256,220,220,{angle:90,span:ss?.523:.506,center:[.8,.301,1.195]});
    c.fillStyle='#26384a';
    c.fillText(ss?'2006 Sport 侧照':'2005 同代 VVT 侧照',7,251);
    c.fillText('游戏轮面正视',228,251);
    save('model-rim',c);
    const detail=layer(480,240);
    detail.fillStyle='#24282b';detail.fillRect(0,0,480,240);
    for(const [i,angle] of [90,128].entries()){
      project(current,detail,i*240,0,240,240,{angle,span:.245,center:[ss?.804:.798,.301,1.195]});
    }
    save('model-hub',detail);
    if(ss){
      const pair=layer(540,291,true);
      pair.fillStyle='#223648';pair.font='bold 11px system-ui';
      pair.fillText('ZC31S   原厂轮毂特写',9,15);
      pair.fillText('游戏原装轮毂',280,15);
      pair.drawImage(assets.rim,156,86,120,120,0,21,270,270);
      project(current,pair,270,21,270,270,{angle:114,span:.225,center:[.784,.3005,1.195]});
      save('model-roots',pair);
      const fork=layer(480,211,true);
      fork.fillStyle='#223648';fork.font='bold 11px system-ui';
      fork.fillText('ZC31S   原厂宽辐根部',9,15);
      fork.fillText('游戏原装轮毂',250,15);
      fork.drawImage(assets.rim,216,123,60,47.5,0,21,240,190);
      fork.drawImage(pair.canvas,810,208.5,270,213.75,240,21,240,190);
      save('model-fork',fork);
    }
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
  const pair=layer(1144,1100,true);
  pair.fillStyle='#172c3c';pair.font='bold 23px system-ui, "PingFang SC", sans-serif';
  pair.fillText(car.name+'   /   '+car.code,20,34);
  pair.fillText('实车',20,80);
  pair.fillText('游戏模型    '+faces+' 面',592,80);
  pair.fillText('后窗上沿与尾灯',20,765);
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
      if(i!==1){
        const x=20+286*i;
        pair.drawImage(img,0,0,w*source,h*source,x,top-30,w*ratio,h*ratio);
        if(name==='rear'){
          const left=car.id==='city13'?130:40;
          pair.drawImage(img,left*source,10*source,244*source,135*source,x,782,546,302);
        }
      }
    }
  }
  board.fillStyle='#dfe6ea';board.fillRect(25,471,1690,1);board.fillRect(25,774,1690,1);
  label('前斜照来自铃木数字档案，后斜照来自 Goo-net。机位按轮心和轮胎尺寸估算，前后两版模型使用相同的投影。',31,803,16,'#4e606d',450);
  label('面数为原厂车身，不含轮组。',1490,803,15,'#4e606d',450);
  if(haveOld)save('model-comparison',board);
  save('model-photo',pair);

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
  // Render the stock car through a sub-window of the original 450 x 225
  // frame. No scaling, rotation or fitting of the lamp in isolation.
  const {tail}=car;
  const [x,y,w,h]=tail.crop, factor=6;
  const zoom=layer(w*factor,h*factor,true);
  const camera=view(450,225,tail.camera??car.rear,tail.crop);
  current.traverse(p=>{if(p.userData.tag==='paint')p.material.color.set(tail.paint)});
  renderer.setSize(zoom.canvas.width,zoom.canvas.height);
  renderer.render(current,camera);
  zoom.drawImage(renderer.domElement,0,0,w*factor,h*factor);
  save('model-tail-current',zoom);
  if(assets.beforeTail){
    const before=assets.beforeTail;
    if(before.width!==zoom.canvas.width||before.height!==zoom.canvas.height)throw Error('Different lamp crops');
    const width=w*factor,height=h*factor;
    const sheet=layer(3*width+96,height+152,true);
    const text=(s,x,y,size,colour='#132e43',weight=600)=>{
      sheet.font=weight+' '+size+'px system-ui, "PingFang SC", sans-serif';
      sheet.fillStyle=colour;sheet.fillText(s,x,y);
    };
    text(car.name+'  /  '+car.code,24,41,29);
    text(car.year+'  日规五门    ·    '+(car.id==='city13'?'左':'右')+'后灯',3*width-174,39,20,'#496179',500);
    for(const [i,name] of ['实车','修前','修后'].entries()){
      const left=24+i*(width+24);
      sheet.fillStyle=i===2?'#e1f4ee':'#edf2f6';
      sheet.fillRect(left,62,width,44);
      text(name,left+15,92,21,i===2?'#09654e':'#213747');
      if(!i)sheet.drawImage(assets['photo-rear'],x,y,w,h,left,106,width,height);
      else sheet.drawImage(i===1?before:zoom.canvas,left,106,width,height);
    }
    text('Goo-net 后斜照   ·   原图等比放大，模型使用同一估算机位。'+
      (car.id==='city13'?'两版模型均用原厂丝缎银，便于辨认红色灯罩。':''),24,height+136,17,'#496179',500);
    save('model-taillight',sheet);

    // Compare actual visible lens pixels, including any occlusion by the shell.
    // Both crops use light, non-red paint and the same single red tail material.
    const guide=layer(width,height);
    guide.beginPath();
    for(const [u,v] of tail.trace)guide.lineTo((u-x)*factor,(v-y)*factor);
    guide.closePath();guide.fill();
    const pixels=ctx=>ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data;
    const reference=pixels(guide);
    const plot=layer(2*width+72,height+157,true);
    const title=(s,left,top,size,colour='#132e43',weight=600)=>{
      plot.fillStyle=colour;
      plot.font=weight+' '+size+'px system-ui, "PingFang SC", sans-serif';
      plot.fillText(s,left,top);
    };
    title(car.name+'  /  '+car.code,24,42,28);
    title('实车照片上的模型轮廓',width*2-161,40,19,'#496179',500);
    for(const [i,img] of [before,zoom.canvas].entries()){
      const left=24+i*(width+24),top=106;
      const c=layer(width,height);
      c.drawImage(img,0,0,width,height);
      const data=pixels(c),{width:cols,height:rows}=c.canvas;
      let overlap=0,union=0;
      const inner=[],outer=[];
      // This rear three-quarter projection has one continuous span per row.
      for(let v=0;v<rows;v++){
        let lo=cols,hi=-1;
        for(let u=0;u<cols;u++){
          const k=(v*cols+u)*4;
          const lens=data[k]>170&&data[k]-data[k+1]>105&&data[k+2]<175;
          const ref=reference[k+3]>=128;
          if(lens||ref)union++;
          if(lens&&ref)overlap++;
          if(lens){lo=Math.min(lo,u);hi=u}
        }
        if(hi>=lo){
          inner.push([lo/scale,v/scale]);
          outer.push([(hi+1)/scale,v/scale]);
        }
      }
      if(!inner.length)throw Error('No visible lamp in '+car.code);
      plot.fillStyle=i?'#e1f4ee':'#edf2f6';
      plot.fillRect(left,62,width,44);
      title(i?'修后':'修前',left+15,92,21,i?'#09654e':'#213747');
      title('轮廓重合约 '+Math.round(100*overlap/union)+'%',left+width-155,91,18,'#42576b',500);
      plot.drawImage(assets['photo-rear'],x,y,w,h,left,top,width,height);
      plot.beginPath();
      for(const [u,v] of [...inner,...outer.reverse()])plot.lineTo(left+u,top+v);
      plot.closePath();plot.lineJoin='round';
      plot.lineWidth=3.5;plot.strokeStyle='#0a3145aa';plot.stroke();
      plot.lineWidth=1.8;plot.strokeStyle='#59fafb';plot.stroke();
    }
    title('青线为模型外沿。重合率按模型与实车手描区域的交集除以并集估算，仅代表此机位。',24,height+138,17,'#496179',500);
    save('model-tail-outline',plot);
  }
  // Same model in two distinct cameras. Match the side photo in perspective,
  // then use the drawing's axle scale for the orthographic overlay.
  const profile=car.profile;
  const photo=assets['photo-side'];
  const dw=440,dh=484;
  const blueprint=views.side;
  const sideCamera={angle:90,span:assets.side.width*blueprint.mm/blueprint.px/1000,
    center:[0,0,0],dx:blueprint.origin[0]-assets.side.width/2,dy:blueprint.origin[1]-assets.side.height/2};
  const profileViews=[[photo,profile.camera,profile.crop],[assets.side,sideCamera,[743,3,220,242]]];
  const pairSide=layer(dw,2*dh),referenceSide=layer(dw,2*dh,true);
  for(const [i,[img,settings,crop]] of profileViews.entries()){
    const [,,cw,ch]=crop;
    if(cw*dh!==ch*dw)throw Error('Side view aspect mismatch');
    referenceSide.drawImage(img,...crop,0,i*dh,dw,dh);
    const side=view(img.width,img.height,settings,crop);
    current.traverse(p=>{if(p.userData.tag==='paint')p.material.color.set(i?car.paint:profile.paint)});
    renderer.setSize(dw*scale,dh*scale);
    renderer.render(current,side);
    pairSide.drawImage(renderer.domElement,0,i*dh,dw,dh);
  }
  save('model-profile-current',pairSide);
  save('model-profile-reference',referenceSide);
  if(assets.beforeProfile){
    if(assets.beforeProfile.width!==pairSide.canvas.width||assets.beforeProfile.height!==pairSide.canvas.height)
      throw Error('Different backlight crops');
    const board=layer(3*dw+96,2*dh+203,true);
    const title=(s,x,y,size,color='#132e43',weight=600)=>{
      board.font=weight+' '+size+'px system-ui, "PingFang SC", sans-serif';
      board.fillStyle=color;board.fillText(s,x,y);
    };
    title(car.name+'  /  '+car.code,24,43,29);
    title('后窗、尾灯与尾门侧影',3*dw-144,41,20,'#496179',500);
    for(const i of profileViews.keys()){
      const y=64+i*(dh+56);
      for(const [j,name] of (i?['共用五门线稿','修前叠图','修后叠图']:['实车侧照','修前','修后']).entries()){
        const left=24+j*(dw+24);
        board.fillStyle=j===2?'#e1f4ee':'#edf2f6';
        board.fillRect(left,y,dw,44);
        title(name,left+15,y+30,21,j===2?'#09654e':'#213747');
        const place=img=>board.drawImage(img,0,i*dh*scale,dw*scale,dh*scale,left,y+44,dw,dh);
        if(!j||i)place(referenceSide.canvas);
        board.globalAlpha=i?.56:1;
        if(j)place(j===1?assets.beforeProfile:pairSide.canvas);
        board.globalAlpha=1;
      }
    }
    title(profile.source+'。上排按轮心与轮胎外径估算机位，下排以轴距对齐。线稿内的门缝和分色不属于模型。',24,2*dh+189,17,'#496179',500);
    save('model-profile',board);
  }
  current.traverse(p=>{if(p.userData.tag==='paint')p.material.color.set(tail.paint)});
  // Examine the rear corners with the key light on opposite sides.
  const angles=layer(1680,900,true);
  for(let row=0;row<2;row++){
    if(row)for(const lamp of current.children.filter(o=>o.isDirectionalLight)){
      lamp.position.applyAxisAngle(new T.Vector3(0,1,0),Math.PI*.72);
    }
    for(const [i,angle] of [145,180,-145].entries()){
      project(current,angles,560*i,row*450,560,450,
        {angle,pitch:5,distance:6,span:2.42,center:[0,.85,-1.47]});
    }
  }
  save('model-tail-angles',angles);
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
    file('photo-side','photos/'+car.profile.photo);
    if(existsSync(new URL('checks/model-profile-before.png',base)))file('beforeProfile','checks/model-profile-before.png');
    file('photo-front','photos/launch-'+car.year+'.jpg');
    file('rim',car.code==='ZC31S'?'photos/wheel-2005.jpg':'photos/launch-2004.jpg');
    file('photo-rear','photos/rear-'+car.year+'.jpg');
    for(const key of ['front','rear']){
      const path='checks/model-previous-'+key+'.png';
      if(!oldScenes&&existsSync(new URL(path,base)))file('previous-'+key,path);
    }
    if(existsSync(new URL('checks/model-tail-before.png',base)))file('beforeTail','checks/model-tail-before.png');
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
