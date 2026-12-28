// node docs/checks.mjs [7127ad09 Three.js group JSON] [pre-spoiler-fix group JSON]
// When omitted, both baselines are read from their frozen projections and CSV.
// Playwright is only needed to regenerate the pictures, not to open them.
import {createRequire} from 'node:module';
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {GameContext,CAR_SHAPES,CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';
import {measure,measureDetails,measureWing,partsOf,views,detailViews,wingViews,checkFraming} from './measure.mjs';

const dir=fileURLToPath(new URL('../',import.meta.url));
const three=join(dir,'../../../src/vendor/three.js');
const T=new Function('window',read(three,'utf8')+';return window.THREE')({});
bindThree(T);
const game=new GameContext();
game.scene=new T.Scene();
const {CAR_SPECS,resetPowertrain,applySpec}=game.simulation;
applySpec('tour01');
const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER,CAR_SPECS,resetPowertrain,
  carColorOf:(id,part)=>part==='rim'?CAR_SHAPES[id].rimColor:CAR_SPECS[id].paintColor,
  contactShadow:()=>new T.Texture()});
const {shell,wheelsGroup}=makeCar('tour01',false).models.tour01;
const group=new T.Group();
group.add(shell,wheelsGroup);
group.updateMatrixWorld(true);
const current=group.toJSON();
const [prev,preWing]=process.argv.slice(2,4).map(file=>JSON.parse(read(file)));
const oldGroup=prev?new T.ObjectLoader().parse(prev):null;
const priorWing=preWing?new T.ObjectLoader().parse(preWing):null;
checkFraming(shell,wheelsGroup);
if(oldGroup)checkFraming(...oldGroup.children);
if(priorWing)checkFraming(...priorWing.children);
const parts=partsOf(shell),counts=Object.fromEntries(Object.entries(parts).map(([name,v])=>[name,v.length/3]));
for(const key in parts)assert.equal(CAR_SHAPES.tour01.mesh[key].length,parts[key].length,key);
assert.equal(Object.values(counts).reduce((a,b)=>a+b),800);
console.log(counts);
const review=[...views,...detailViews.filter(v=>v.detail),...wingViews];
assert.equal(new Set(review.map(v=>v.id)).size,review.length,'duplicate projection');
const pixelGroups=new Set(review.filter(v=>v.pose).map(v=>v.group));
const fullBody=shell=>[...measure(shell),...measureDetails(shell)];
const results=[...fullBody(shell),...measureWing(shell)];
const priorBody=oldGroup?fullBody(oldGroup.children[0]):[];
const oldWing=priorWing?measureWing(priorWing.children[0]):[];
const sampleKey=({group,line,edge,target})=>[group,line,edge,target].join(',');
const prior=new Map([...priorBody,...oldWing].map(row=>[sampleKey(row),row]));
const csv=join(dir,'docs/measurements.csv');
const header='group,scan_px,edge,source_px,old_px,new_px,old_signed_error,new_signed_error,unit,baseline';
assert.equal(prior.size,priorBody.length+oldWing.length,'ambiguous archived sample');
assert.equal(new Set(results.map(sampleKey)).size,results.length,'ambiguous sample');
const frozen=new Map();
if(!oldGroup||!priorWing){
  for(const text of read(csv,'utf8').trim().split('\n').slice(1)){
    const row=text.split(',');
    frozen.set(row.slice(0,4).join(','),row);
  }
}
const rows=results.map(({group,line,edge,target,value,delta})=>{
  const key=sampleKey({group,line,edge,target}),saved=frozen.get(key);
  const old=prior.get(key);
  const baseline=group.startsWith('wing-')?'pre-wing-fix':'7127ad09';
  const unit=pixelGroups.has(group)||group.startsWith('photo-')?'px':'mm';
  if(!old){
    assert.ok(saved,'no old measurement for '+key);
    assert.equal(saved[9],baseline);
    assert.equal(saved[8],unit);
  }
  return [key,old?old.value.toFixed(2):saved[4],value.toFixed(2),old?old.delta.toFixed(2):saved[6],
    delta.toFixed(2),unit,baseline].join(',');
});
write(csv,[header,...rows,''].join('\n'));
for(const [label,values] of Object.entries(Object.groupBy(rows.map(s=>s.split(',')),a=>a[0]))){
  const stats=i=>{
    const errs=values.map(r=>Math.abs(+r[i]));
    return [errs.reduce((m,v)=>m+v)/errs.length,Math.max(...errs)].map(x=>x.toFixed(1)).join('/');
  };
  console.log(label,values.length,stats(6),'→',stats(7),values[0][8]);
}
if(process.env.MEASURE_ONLY)process.exit(0);

const {chromium}=createRequire(import.meta.url)('playwright');
const checks=join(dir,'checks'),layers=join(checks,'layers');
mkdirSync(layers,{recursive:true});
const uri=path=>'data:image/'+(path.endsWith('.jpg')?'jpeg':'png')+';base64,'+read(path).toString('base64');
const png=(path,url)=>write(path,Buffer.from(url.split(',')[1],'base64'));
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e));
  await page.addScriptTag({path:three});
  await page.evaluate(init,{prev,preWing,current});
  const atlas={};
  for(const view of review){
    const {id,box,source,archived,group}=view;
    const opts={...view,src:uri(join(dir,source))};
    const cache=join(layers,'model-before-'+id+'.png');
    const gameCache=join(layers,'model-before-game-'+id+'.png');
    if(!(view.wing?preWing:prev)){
      opts.old=uri(cache);
      opts.oldGame=uri(gameCache);
    }
    console.log(id);
    const result=await page.evaluate(makePanel,opts);
    if(result.before)png(cache,result.before);
    if(result.oldGame)png(gameCache,result.oldGame);
    png(join(layers,'model-now-'+id+'.png'),result.now);
    png(join(layers,'model-now-game-'+id+'.png'),result.newGame);
    const readings=archived?[]:rows.map(row=>row.split(',')).filter(row=>row[0]===group);
    const points=readings.map(([,line,edge,target])=>edge==='left'||edge==='right'?[+target,+line]:[+line,+target]);
    const mae=i=>readings.length?(readings.reduce((n,row)=>n+Math.abs(+row[i]),0)/readings.length).toFixed(1):null;
    atlas[id]={box,source,w:result.w,h:result.h,photo:!!view.pose,points,errors:[mae(6),mae(7)]};
  }
  const entries=Object.entries(atlas).map(([id,view])=>'  '+JSON.stringify(id)+': '+JSON.stringify(view));
  write(join(layers,'layout.js'),'// Generated by docs/checks.mjs\nwindow.views = {\n'+entries.join(',\n')+'\n};\n');
  // The 1998 feature car has an aftermarket kit. Preserve the photographs
  // on the contact sheet without assigning them a camera or scanlines.
  const aero=['bonnet','doors','rear-quarter','deck'].map(id=>uri(join(dir,'photos','cs-1998-aero-'+id+'.jpg')));
  const lightCache=join(layers,'model-before-windscreens.png');
  const pages=await page.evaluate(compose,{atlas,aero,oldGlass:prev?null:uri(lightCache),
    sideViews:views.filter(v=>v.key==='side')});
  if(pages.oldGlass){
    png(lightCache,pages.oldGlass);
    delete pages.oldGlass;
  }
  for(const [name,data] of Object.entries(pages))png(join(checks,'model-'+name+'.png'),data);
}finally{await browser.close()}

function init({prev,preWing,current}){
  const T=THREE,rad=Math.PI/180;
  const load=json=>{
    const g=new T.ObjectLoader().parse(json),s=new T.Scene();
    const [body,wheels]=g.children;
    g.visible=body.visible=wheels.visible=true;
    const lamp=new T.DirectionalLight(0xfff7ec,1.7);
    lamp.position.set(4,8,5);
    const fill=new T.DirectionalLight(0xb7daff,.66);
    fill.position.set(-2,3,-6);
    s.add(g,new T.HemisphereLight(0xffffff,0xc6c8c6,1.55),lamp,fill);
    const all=[],materials=new Map();
    const add=(o,i)=>{
      if(!o.isMesh)return;
      if(!materials.has(i))materials.set(i,new T.MeshBasicMaterial({color:new T.Color(i/16,0,0)}));
      all.push([o,o.material,materials.get(i)]);
    };
    // Merge only the *labels* of contiguous painted panels. The depth test
    // on the unmodified game geometry determines every visible edge.
    let index=0;
    body.children.forEach(obj=>{
      if(obj.name==='Metal trim')return add(obj,8);
      if(obj.name==='Fog lamps')return add(obj,3);
      if(obj.isGroup&&obj.name==='Factory rear wing'){
        add(obj.children[0],6);
        add(obj.children[1],3);
      }else add(obj,[1,9,1,1,2,7,4,7,3,3,5,6][index++]);
    });
    wheels.traverse(o=>add(o,10));
    return {s,all,lamp,wing:body.getObjectByName('Factory rear wing')};
  };
  const r=new T.WebGLRenderer({antialias:false,alpha:true,preserveDrawingBuffer:true});
  const ctx=(w,h)=>{
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    const g=c.getContext('2d',{willReadFrequently:true});
    g.imageSmoothingQuality='high';
    return g;
  };
  function camera({key,axes,box,pose}){
    const [x,y,w,h]=box;
    if(pose){
      const [a,b,d,f,cx,cy,roll]=pose;
      const c=new T.PerspectiveCamera(2*Math.atan(h/(2*f))/rad,w/h,.1,100);
      c.position.set(d*Math.sin(a*rad)*Math.cos(b*rad),.7+d*Math.sin(b*rad),d*Math.cos(a*rad)*Math.cos(b*rad)-.175);
      c.lookAt(0,.7,-.175);
      c.rotateZ(roll*rad);
      c.setViewOffset(w,h,x+w/2-cx,y+h/2-cy,w,h);
      return c;
    }
    const [u,v,k]=axes;
    const c=new T.OrthographicCamera((x-u)/k,(x+w-u)/k,(v-y)/k,(v-y-h)/k,.1,100);
    c.position.set(...{side:[10,0,0],top:[0,10,0],front:[0,0,10],rear:[0,0,-10]}[key]);
    if(key==='top')c.up.set(-1,0,0);
    c.lookAt(0,0,0);
    return c;
  }
  function render(model,cam,w,h,ink,{withWing=true,detail=false}={}){
    const {all,wing,s}=model;
    wing.visible=withWing;
    for(const [mesh,surface,id] of all)mesh.material=ink?id:surface;
    const W=w*2,H=h*2;
    r.setSize(W,H);r.setClearColor(0,0);r.render(s,cam);
    const out=ctx(w,h);
    if(!ink){
      out.drawImage(r.domElement,0,0,w,h);
      return out.canvas;
    }
    const z=ctx(W,H);
    z.drawImage(r.domElement,0,0);
    const pixels=z.getImageData(0,0,W,H),buf=pixels.data;
    const id=new Uint8Array(W*H);
    for(let i=0;i<id.length;i++)id[i]=buf[i*4];
    buf.fill(0);
    // A uniform stroke surrounds both sides of material and silhouette edges.
    // Reject cropped projections, especially the roof in the two end views.
    const t=w>2000?3:2;
    for(let i=0;i<id.length;i++){
      if(!detail&&id[i]&&(i%W<=t||i%W>=W-t||i<W*t||i>=W*(H-t)))throw Error('Projection extends beyond panel '+[i%W,Math.floor(i/W),W,H]);
      if(i%W<t||i%W>=W-t||i<W*t||i>=W*(H-t))continue;
      if(id[i]===id[i-t]&&id[i]===id[i+t]&&id[i]===id[i-W*t]&&id[i]===id[i+W*t])continue;
      buf[4*i]=ink[0];buf[4*i+1]=ink[1];buf[4*i+2]=ink[2];buf[4*i+3]=255;
    }
    z.putImageData(pixels,0,0);
    out.drawImage(z.canvas,0,0,w,h);
    return out.canvas;
  }
  window.state={ctx,camera,render,past:prev?load(prev):null,preWing:preWing?load(preWing):null,car:load(current),imgs:{},rad};
}

async function makePanel({key,id,box,src,pose,axes,old,oldGame,detail=false,wing=false}){
  const {ctx,camera,render,car,imgs}=state;
  const past=wing?state.preWing:state.past;
  const decode=async url=>{const pic=new Image();pic.src=url;await pic.decode();return pic};
  const cam=camera({key,axes,box,pose}),[x,y,width,height]=box;
  const w=detail?1520:pose?(key==='tour-front'?2430:width<=1000?1440:1800):1560,h=Math.round(w*height/width);
  const ref=ctx(w,h);
  ref.fillStyle='#fff';ref.fillRect(0,0,w,h);
  const image=await decode(src),k=w/width;
  ref.drawImage(image,-x*k,-y*k,image.width*k,image.height*k);
  const before=past?render(past,cam,w,h,pose?[45,246,255]:[0,106,203],{detail}).toDataURL():old;
  const now=render(car,cam,w,h,pose?[255,228,18]:[223,33,67],{detail});
  const values={w,h,now:now.toDataURL()};
  if(past)values.before=before;
  // Use the same PNG decoding and scaling path with or without the old scene.
  const set=imgs[id]={ref:ref.canvas,before:await decode(before),now:await decode(values.now)};
  if(past)values.oldGame=render(past,cam,w,h,null).toDataURL();
  values.newGame=render(car,cam,w,h,null).toDataURL();
  if(pose){
    set.oldGame=await decode(values.oldGame??oldGame);
    set.newGame=await decode(values.newGame);
  }
  return values;
}

async function compose({atlas,sideViews,aero,oldGlass}){
  const {ctx,render,car,imgs,rad}=window.state,pages={};
  const T=THREE,navy='#15283b',gray='#536779',blue='#006acb',red='#df2143';
  const label=(g,s,x,y,sz=28,color=navy,weight=540)=>{
    g.fillStyle=color;
    g.font=weight+' '+sz+'px system-ui,"PingFang SC",sans-serif';
    g.fillText(s,x,y);
  };
  const rect=(g,c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const sheet=(w,h,title,sub)=>{
    const g=ctx(w,h);
    rect(g,'#eef2f5',0,0,w,h);
    rect(g,navy,0,0,w,138);
    label(g,title,46,65,42,'#fff',650);
    label(g,sub,47,110,24,'#c7d7e5');
    return g;
  };
  const finish=(id,g)=>{pages[id]=g.canvas.toDataURL();g.canvas.width=0};
  const fit=(g,im,x,y,w,h)=>{
    const k=Math.min(w/im.width,h/im.height);
    g.drawImage(im,x+(w-k*im.width)/2,y+(h-k*im.height)/2,k*im.width,k*im.height);
  };
  const ink=(g,set,key,x,y,w,h,photo=false)=>{
    g.save();
    if(!photo)g.globalAlpha=.81;
    fit(g,set.ref,x,y,w,h);
    g.globalAlpha=.96;
    if(photo){g.shadowBlur=2.6;g.shadowColor='#09121b'}
    fit(g,set[key],x,y,w,h);
    g.restore();
  };
  function ortho(old){
    const subtitle=old?'深色为无翼旧线稿，按轴距换算车高约 1320 mm，标称 1400 mm。两版模型均装翼，原图等比保留。'
      :'丰田 1998 型录第 21 页为无翼 Avante G。两版模型均装翼，同一视图使用相同的比例和原点。';
    const g=sheet(2240,2520,'JZX100   /   '+(old?'1996 线稿复核':'1998 型录四视对照'),subtitle);
    for(const [i,key] of ['before','now'].entries()){
      const x=36+i*1094;
      rect(g,i?red:blue,x,185,48,6);
      label(g,i?'本次   800 面':'上版   800 面',x+66,199,34,i?red:blue,640);
      let y=228;
      for(const [view,h] of [['side',396],['top',476],['front',648],['rear',680]]){
        const set=imgs[(old?'old_':'')+view];
        rect(g,'white',x,y,1074,h);
        ink(g,set,key,x+6,y+4,1062,h-8);
        y+=h+18;
      }
    }
    finish(old?'overlay-1996':'overlay',g);
  }
  ortho(false);
  ortho(true);
  // Both scans use the same pixel scale on this sheet. Align only the axle
  // midpoint and ground. The measured roof is not used for registration.
  const scale=sheet(1790,1360,'JZX100   /   两张侧视图为什么对不上','两张图都用 2730 mm 轴距定标，轮心横坐标和地面位置一致。红线是同一台带翼模型，蓝色虚线标出 1400 mm。');
  for(const [i,id] of ['old_side','side'].entries()){
    const {box:[x,y,w,h],axes:[u,v,k]}=sideViews.find(view=>view.id===id);
    const ground=650+590*i,origin=728,px=.293,s=px*1000/k;
    const refY=i?100:104,height=Math.round((v-refY)*1000/k),top=ground-px*1400;
    label(scale,i?'丰田 1998 型录    /    第 21 页 Avante G':'1996 线稿    /    图上标注 1400 mm',34,ground-452,31,navy,630);
    rect(scale,'white',30,ground-435,1730,490);
    scale.save();
    scale.beginPath();scale.rect(30,ground-435,1462,448);scale.clip();
    for(const key of ['ref','now']){
      scale.globalAlpha=key==='ref'?.82:1;
      scale.drawImage(imgs[id][key],origin+(x-u)*s,ground+(y-v)*s,w*s,h*s);
    }
    scale.restore();
    rect(scale,gray,55,ground,1440,1.7);
    for(const z of [-1365,1365]){
      const axle=origin+px*z;
      rect(scale,blue,axle-1,ground-122,2,159);
      rect(scale,blue,axle-15,ground-316*px,30,2);
    }
    rect(scale,blue,origin-1365*px,ground+27,2730*px,1.7);
    rect(scale,'white',origin-74,ground+13,148,39);
    label(scale,'2730 mm',origin-57,ground+36,23,blue,610);
    scale.save();scale.strokeStyle=blue;scale.lineWidth=2;scale.setLineDash([12,9]);
    scale.beginPath();scale.moveTo(55,top);scale.lineTo(1496,top);scale.stroke();
    scale.restore();
    const roof=ground-(v-refY)*s;
    rect(scale,navy,920,roof,561,1.8);
    rect(scale,navy,1479,Math.min(roof,top),2,Math.abs(roof-top)+1);
    label(scale,'按轴距换算',1518,ground-353,25,gray);
    label(scale,'约 '+height+' mm',1516,ground-298,33,navy,640);
    label(scale,'与标称值相差',1518,ground-204,25,gray);
    label(scale,'约 '+Math.abs(1400-height)+' mm',1516,ground-150,33,navy,640);
  }
  label(scale,'车高由原图车顶到地面的距离换算。两张底图都没画尾翼，保险杠和门槛的差异需要另看实车。',34,1337,24,gray);
  finish('scale',scale);
  const photos=['tour-front','rear-tourer','frontWhite'];
  const fg='#ffe412',bg='#2df6ff',slate='#304356';
  const overlay=sheet(2800,2100,'JZX100   /   Tourer V 实车轮廓','按每张照片估算机位，新旧两版共用。上两排来自丰田 1998 型录，第 3 页跨页装订线保留。下排来自 Car Sensor。');
  for(const [i,key] of ['before','now'].entries()){
    const x=32+1380*i;
    rect(overlay,slate,x,170,1356,74);
    rect(overlay,i?fg:bg,x+29,205,44,5);
    label(overlay,i?'本次   800 面':'上版   800 面',x+94,219,32,i?fg:bg,620);
    let y=249;
    for(const id of photos){
      const set=imgs[id],h=1356*set.ref.height/set.ref.width;
      rect(overlay,'#fff',x,y,1356,h);
      ink(overlay,set,key,x,y,1356,h,true);
      y+=h+22;
    }
  }
  finish('photo-overlay',overlay);
  const materialBg=(g,x,y,w,h)=>{
    const fill=g.createLinearGradient(0,y,0,y+h);
    fill.addColorStop(0,'#3c5261');fill.addColorStop(1,'#1e303e');
    rect(g,fill,x,y,w,h);
  };
  const printGame=(g,set,key,x,y,w,h)=>{
    materialBg(g,x,y,w,h);
    fit(g,set[key],x,y,w,h);
  };
  // Show the same camera and crop in each column. A small error on one
  // photographed feature says nothing about parts outside that feature.
  function comparison(name,title,subtitle,items,w=920){
    const rows=items.map(([id,text])=>{
      const {ref}=imgs[id];
      return {id,text,h:Math.round(w*ref.height/ref.width)};
    });
    const g=sheet(2*w+84,234+rows.reduce((a,r)=>a+r.h+83,0),title,subtitle);
    const photo=atlas[rows[0].id].photo;
    for(const i of [0,1]){
      const x=32+i*(w+20),c=photo?(i?fg:bg):(i?red:blue);
      rect(g,photo?slate:'#fff',x,159,w,61);
      rect(g,c,x+24,186,41,6);
      label(g,i?'本次   /   800 面':'上版  7127ad09   /   800 面',x+86,200,28,c,640);
    }
    let y=220;
    for(const {id,text,h} of rows){
      const {points,errors}=atlas[id];
      label(g,text,32,y+44,28,navy,640);
      label(g,points.length+' 点平均绝对偏差    '+errors[0]+'  →  '+errors[1]+(photo?' px':' mm'),w+52,y+44,26,gray);
      for(const [i,key] of ['before','now'].entries()){
        const x=32+i*(w+20);
        rect(g,'#fff',x,y+61,w,h);
        ink(g,imgs[id],key,x,y+61,w,h,photo);
      }
      y+=h+83;
    }
    finish(name,g);
  }
  comparison('shared','JZX100   /   2.5 Avante G 与 Tourer S 实拍',
    '上缘、侧窗、机盖外缘、前挡和灯罩按各图原始像素测量。图中模型都保留 Tourer V 尾翼，保险杠、尾翼和轮组不计入读数。',
    [['av-side','Avante G   /   侧面与窗线'],['s-side','Tourer S   /   侧面与窗线'],
     ['av-front','Avante G   /   前挡、机盖与大灯'],['s-front','Tourer S   /   前挡、机盖与大灯']]);
  comparison('catalog','JZX100   /   丰田 1998 型录中的三款 2.5 车型',
    '同一张照片用同一机位。前斜量上缘、前挡和灯罩，后斜量上缘、侧窗和后挡。保留车高偏差和不同配置的尾翼差异。',
    [['s-catalog','第 16 页   /   Tourer S'],['av-catalog','第 17 页   /   Avante'],['avg-catalog','第 17 页   /   Avante G']],1120);
  comparison('corners','JZX100   /   原厂尺寸图局部',
    '丰田型录第 21 页，3.0 Avante G。与四视图共用定标，局部只放大显示。毫米数由原图比例换算。',
    [['side-nose','侧视   /   车头与前杠'],['top-nose','俯视   /   车头包角'],
     ['front-lights','正视   /   灯罩、中网和雾灯口'],['rear-lights','后视   /   尾灯轮廓']],742);
  comparison('fascia','JZX100   /   Tourer V 灯罩与中网',
    '正前照来自 AE-Trading，仅测灯罩和中网。前后斜照来自丰田型录第 3、16 页，正后照取自 BE FORWARD BF74927。',
    [['ae-nose','正前   /   灯罩与中网'],['tour-head','前斜   /   灯罩包角'],
     ['tour-tail','后斜   /   近侧尾灯'],['bf-tail','正后   /   两侧尾灯']]);
  comparison('bumper','JZX100   /   Tourer V 前后保险杠',
    '前斜照同时保留低机位的丰田型录和高机位的 BF74927 实拍。各图只用一个整车机位，深色开口与杠底按可见边界取样。',
    [['bf-front','正前   /   灯、格栅与杠底'],['bf-quarter','高位前斜   /   车头与车身上缘'],
     ['tour-bumper','低位前斜   /   杠角与雾灯口'],['tour-slots','低位前斜   /   两道进气口与下唇'],
     ['bf-bumper','正后   /   杠角与下缘'],['tour-rear-bumper','后斜   /   侧缘与杠底'],['bf-side','侧面   /   前后悬']]);
  comparison('glass','JZX100   /   Tourer V 座舱',
    '丰田型录第 3、16 页。核对三面玻璃和镜壳。黄色为本次模型，照片中的 B 柱和窗框饰条未建模。',
    [['tour-glass','前挡与 A 柱'],['tour-side-glass','前斜   /   侧窗'],
     ['tour-back-glass','后斜   /   侧窗与后挡'],['tour-mirror','近侧镜壳']]);
  // Compare the other trims without ink hiding the edges of the game mesh.
  function pairs(name,title,subtitle,heading,items){
    const width=1050;
    const height=id=>Math.round(width*imgs[id].ref.height/imgs[id].ref.width);
    const body=sheet(2*width+84,233+items.reduce((h,[id])=>h+height(id)+79,0),title,subtitle);
    label(body,heading,32,193,32,navy,640);
    label(body,'Tourer V    /    本次 800 面',width+52,193,32,navy,640);
    let y=218;
    for(const [id,text,source] of items){
      const h=height(id);
      label(body,text,32,y+35,28,navy,610);
      label(body,source,width+52,y+35,25,gray);
      fit(body,imgs[id].ref,32,y+53,width,h);
      printGame(body,imgs[id],'newGame',width+52,y+53,width,h);
      y+=h+79;
    }
    finish(name,body);
  }
  pairs('trims','JZX100   /   同代车身对照',
    '左列为实车，右列为同机位的游戏模型。不同版本只对照共用车身，右列保留 Tourer V 的灯、前后杠、尾翼和轮组。','同代实车',[
    ['av-side','2.5 Avante G　侧面','BE FORWARD  BF90859'],
    ['s-front','2.5 Tourer S　正面','BE FORWARD  BF84227'],
    ['av-catalog','2.5 Avante　前斜','丰田型录第 17 页'],
    ['avg-catalog','2.5 Avante G　后斜','丰田型录第 17 页']
  ]);
  pairs('tourer','JZX100   /   Tourer V 实车四角度',
    '同一台 1999 年 Tourer V 的四张原图。右列按各张照片估算机位，保留游戏原厂轮组和单色灯罩。实车换过轮圈。','BE FORWARD    /    BF74927',[
    ['full-bf-front','正前','机盖、前灯、中网与前杠开口'],
    ['full-bf-quarter','前斜','机盖折面、前挡与前杠包角'],
    ['full-bf-side','侧面','前后悬、车顶与侧窗'],
    ['full-bf-tail','正后','尾翼、尾灯与后杠']
  ]);
  // Fixed crops expressed in the original, unscaled full-photo pixels.
  // Both game columns come from the same camera as the outline layers.
  const crops=[
    ['green-fl','01   机盖筋线和灯角','BF845000   /   左前斜，前唇为加装件',[50,90,496,262]],
    ['jc-front','02   中网、双进气口和雾灯','Japanese Classics  6891   /   正前',[65,255,870,290]],
    ['jc-left','03   侧窗、把手和轮拱','Japanese Classics  6891   /   左侧，实车换过轮圈',[8,152,984,372]],
    ['bf-rr','04   后翼子板和尾灯包角','BF74927   /   右后斜',[18,55,492,382]],
    ['jc-rear','05   牌照凹槽、后杠和尾管','Japanese Classics  6891   /   正后',[73,103,854,467]]
  ];
  const column=700,pitch=column+18;
  const revision=sheet(3*pitch+46,229+crops.reduce((n,[,,,[,,w,h]])=>n+Math.round(column*h/w)+79,0),
    'Toyota Chaser   /   JZX100 Tourer V     1998',
    '每排用同一张整车照片估算机位，三列等比裁切。两版模型使用相同车漆、光照和原厂轮组。');
  for(const [i,text] of ['实车','上版   7127ad09   /   800 面','本次   /   800 面'].entries()){
    label(revision,text,32+pitch*i,192,32,[navy,blue,red][i],650);
  }
  let rowY=206;
  for(const [id,title,ref,[u,v,w,h]] of crops){
    const height=Math.round(column*h/w),set=imgs[id],k=set.ref.width/atlas[id].box[2];
    label(revision,title,32,rowY+40,27,navy,640);
    label(revision,ref,32+pitch,rowY+40,25,gray);
    for(const [i,key] of ['ref','oldGame','newGame'].entries()){
      const x=32+i*pitch,y=rowY+57;
      if(i)materialBg(revision,x,y,column,height);
      revision.drawImage(set[key],u*k,v*k,w*k,h*k,x,y,column,height);
    }
    rowY+=height+79;
  }
  finish('revision',revision);

  const gallery=sheet(2100,2460,'JZX100   /   新增实车参考     19 张',
    '按车辆分组，保留原图比例。前三组有同机位叠图，最后一组只参考门窗、机盖和无遮挡的厢盖。');
  const archive=await Promise.all(aero.map(async src=>{
    const image=new Image();image.src=src;await image.decode();return image;
  }));
  const strips=[
    ['Japanese Classics  6891    /    2000 Tourer V，换装 17 英寸轮圈',
      ['jc-fl','jc-front','jc-fr','jc-left'],['左前斜','正前','右前斜','左侧']],
    ['Japanese Classics  6891    /    低机位看尾翼、尾灯和尾管',
      ['jc-rl','jc-rear','jc-rr','jc-right'],['左后斜','正后','右后斜','右侧']],
    ['BE FORWARD  BF74927    /    1999 Tourer V，补齐同车的另外四个方向',
      ['bf-fr','bf-right','bf-rl','bf-rr'],['右前斜','右侧','左后斜','右后斜']],
    ['BE FORWARD  BF845000    /    2000 Tourer V，深色反光有助于辨认折线',
      ['green-fl','green-side','green-rl'],['左前斜','左侧','左后斜']],
    ['Car Sensor    /    1998 年 5MT 改装车，保留套件和车高差异',
      archive,['机盖','前后车门','后侧围','无翼厢盖']]
  ];
  for(const [row,[title,shots,captions]] of strips.entries()){
    const y=154+460*row;
    label(gallery,title,32,y+31,27,navy,630);
    for(const [i,src] of shots.entries()){
      const x=32+514*i;
      rect(gallery,'white',x,y+50,494,390);
      fit(gallery,typeof src==='string'?imgs[src].ref:src,x,y+50,494,344);
      label(gallery,captions[i],x+15,y+426,24,gray,590);
    }
    if(shots.length===3){
      const x=32+514*3;
      rect(gallery,navy,x,y+50,494,390);
      for(const [i,line] of ['取点范围','机盖、灯罩、侧窗和后挡','排除加装前唇、侧裙和后包角'].entries()){
        label(gallery,line,x+26,y+187+i*53,i?23:30,i?'#c7d7e5':'white',i?500:650);
      }
    }
  }
  finish('references',gallery);

  // Keep the full frames together so the two sides can be compared
  // without having to change the angle or zoom level in the viewer.
  const angles=sheet(2660,2160,'Chaser Tourer V   /   同一辆车的八个角度',
    '每组左侧为 Japanese Classics 6891 实拍，右侧为游戏原厂装配。实车为 2000 年 4AT，已换 17 英寸轮圈。模型保留 1998 年 5MT 的 16 英寸轮组。');
  const facing=[
    ['jc-front','正前'],['jc-rear','正后'],['jc-fl','左前斜'],['jc-fr','右前斜'],
    ['jc-left','左侧'],['jc-right','右侧'],['jc-rl','左后斜'],['jc-rr','右后斜']
  ];
  for(const [i,[id,text]] of facing.entries()){
    const x=24+1332*(i%2),y=144+500*Math.floor(i/2);
    const {points,errors}=atlas[id];
    label(angles,text+'    /    实车',x,y+41,28,navy,630);
    label(angles,'游戏    /    '+points.length+' 点平均绝对偏差  '+errors[1]+' px',x+652,y+41,26,gray,580);
    fit(angles,imgs[id].ref,x,y+55,640,428);
    printGame(angles,imgs[id],'newGame',x+652,y+55,640,428);
  }
  finish('eight-angles',angles);

  const wing=sheet(2048,1666,'JZX100   /   Tourer V 原厂尾翼','每列取自同一张整车照，两版共用机位和裁框。黄色为本次模型的可见边界。下方列出翼面上下缘的平均绝对偏差。');
  const keys=['ref','oldGame','newGame','now'];
  for(const [j,title] of ['型录原图','修翼前','本次','叠图'].entries()){
    label(wing,title,32,376+338*j,30,[navy,blue,red,navy][j],650);
    label(wing,['1998 日规','44 面翼','52 面翼','本次轮廓'][j],32,414+338*j,23,gray);
  }
  for(const [i,id] of ['wing-rear-tourer','wing-tour-front'].entries()){
    const x=192+i*922,set=imgs[id],w=902,h=w*135/380;
    label(wing,i?'前斜   /   丰田型录第 3 页':'后斜   /   丰田型录第 16 页',x,192,30,navy,640);
    for(const [j,key] of keys.entries()){
      const y=214+j*338;
      if(j===0)fit(wing,set.ref,x,y,w,h);
      else if(j===3)ink(wing,set,key,x,y,w,h,true);
      else printGame(wing,set,key,x,y,w,h);
    }
    const {points,errors}=atlas[id];
    label(wing,points.length+' 个点    ·    修翼前 '+errors[0]+' px    →    本次 '+errors[1]+' px',x,1615,27,navy,590);
  }
  finish('wing',wing);
  const frame=sheet(2600,1870,'JZX100   /   前后斜视对照','上排为丰田 1998 型录第 3、16 页。中排为上版车身，下排为本次。两版均装原厂尾翼，同机位、同车漆、同光照。');
  for(const [i,id] of photos.slice(0,2).entries()){
    const x=34+1276*i,set=imgs[id];
    for(const [j,key] of ['ref','oldGame','newGame'].entries()){
      const y=158+j*565;
      label(frame,['Tourer V  ·  '+(i?'后斜':'前斜'),'上版   800 面','本次   800 面'][j],x,y+37,30,[navy,blue,red][j],620);
      if(j)printGame(frame,set,key,x,y+55,1254,490);
      else fit(frame,set.ref,x,y+55,1254,490);
    }
  }
  finish('frame',frame);
  const set=imgs['tour-front'];
  const pair=sheet(1750,1520,'Toyota Chaser   /   JZX100   Tourer V','丰田 1998 型录第 3 页与游戏装配   ·   估算前斜 47°   ·   车身含原厂尾翼 800 三角面');
  fit(pair,set.ref,24,162,1702,665);
  printGame(pair,set,'newGame',24,839,1702,665);
  finish('pair',pair);
  const zoom=sheet(2360,2210,'JZX100   /   车头与车尾局部','同一组实车对照的局部放大。上排为原图，中排为上版车身投影，下排为本次投影。');
  for(const [i,id] of photos.slice(0,2).entries()){
    const x=32+i*1158,src=imgs[id];
    const [u,v,w,h]=i?[905,85,562,325]:[0,315,1064,615];
    const k=i?src.ref.width/1480:src.ref.width/2790;
    for(const [j,key] of ['ref','before','now'].entries()){
      const y=165+680*j;
      zoom.drawImage(src.ref,u*k,v*k,w*k,h*k,x,y,1138,1138*h/w);
      if(j){
        zoom.save();
        zoom.shadowBlur=3;zoom.shadowColor='#0c1825';
        zoom.drawImage(src[key],u*k,v*k,w*k,h*k,x,y,1138,1138*h/w);
        zoom.restore();
      }
    }
  }
  finish('zoom',zoom);
  const games=sheet(2460,2030,'Toyota Chaser   /   JZX100   Tourer V','游戏原厂装配   ·   车壳 748 面   +   可拆尾翼 52 面（含制动灯）   ·   原厂轮组另计');
  const views=[
    [28,166,1190,566,56,7,5.33],[1242,166,1190,566,134,8,5.24],
    [28,756,1190,588,90,0,5.32],[1242,756,1190,588,90,90,5.32],
    [28,1368,1190,632,0,0,3.13],[1242,1368,1190,632,180,0,3.13]
  ];
  for(const [x,y,w,h,a,b,span] of views){
    const cy=b===90?0:.7;
    const cam=new T.OrthographicCamera(-span/2,span/2,span*h/(2*w),-span*h/(2*w),.1,100);
    if(b===90){
      cam.up.set(-1,0,0);
      cam.position.set(0,10,-.1375);
    }else cam.position.set(10*Math.sin(a*rad),cy+10*Math.tan(b*rad),10*Math.cos(a*rad)-.1375);
    cam.lookAt(0,cy,-.1375);
    materialBg(games,x,y,w,h);
    fit(games,render(car,cam,w,h,null),x,y,w,h);
  }
  finish('views',games);
  const mounts=sheet(2100,1392,'JZX100   /   原厂尾翼与拆翼状态','左列为原厂装配。右列在同一车壳上拆下尾翼和制动灯，保留厢盖和两侧尾灯。');
  for(const [i,withWing] of [true,false].entries()){
    const x=32+i*1028;
    label(mounts,withWing?'原厂装翼   ·   800 面':'游戏拆翼   ·   748 面',x,196,30,navy,630);
    for(const [j,[a,b]] of [[132,10],[93,4],[180,63]].entries()){
      const w=1008,h=370,y=216+382*j,s=2.61;
      const cam=new T.OrthographicCamera(-s/2,s/2,s*h/(2*w),-s*h/(2*w),.1,100);
      cam.position.set(10*Math.sin(a*rad),1+10*Math.tan(b*rad),10*Math.cos(a*rad)-2.19);
      cam.lookAt(0,1,-2.19);
      materialBg(mounts,x,y,w,h);
      fit(mounts,render(car,cam,w,h,null,{withWing}),x,y,w,h);
    }
  }
  finish('mounts',mounts);
  const light=sheet(2460,1470,'JZX100   /   后翼子板与厢盖','左右后斜视图。上排从车头方向打光，下排从车尾方向打光。');
  for(const [i,a] of [-130,130].entries()){
    for(const [j,z] of [5,-5].entries()){
      const cam=new T.OrthographicCamera(-2.61,2.61,1.365,-1.365,.1,100);
      cam.position.set(10*Math.sin(a*rad),2.3,10*Math.cos(a*rad)-.1375);
      cam.lookAt(0,.7,-.1375);
      car.lamp.position.set(5*Math.sign(a),3,z);
      const x=28+i*1214,y=166+j*650;
      materialBg(light,x,y,1190,622);
      fit(light,render(car,cam,1190,622,null),x,y,1190,622);
    }
  }
  finish('rear-light',light);
  // Sweep a bright reflection across both screens. Aim the key light
  // at the same surface orientation in both versions of each view.
  const w=998,h=366,step=h+16;
  const shots=[[25,13,.045,1],[-36,20,-.13,1],[154,11,.04,-1],[-149,15,-.14,-1]];
  const screens=model=>{
    const g=ctx(w,step*shots.length-16);
    for(const [i,[yaw,pitch,nx,sign]] of shots.entries()){
      const cam=new T.OrthographicCamera(-1.14,1.14,1.14*h/w,-1.14*h/w,.1,40);
      const target=new T.Vector3(0,1.138,sign>0?.59:-1.49);
      const eye=new T.Vector3(Math.sin(yaw*rad),Math.tan(pitch*rad),Math.cos(yaw*rad)).normalize();
      cam.position.copy(target).addScaledVector(eye,10);
      cam.lookAt(target);
      const normal=new T.Vector3(nx,1,sign>0?.46:-.43).normalize();
      model.lamp.position.copy(normal).multiplyScalar(2*eye.dot(normal)).sub(eye).multiplyScalar(8);
      model.lamp.intensity=2;
      materialBg(g,0,i*step,w,h);
      g.drawImage(render(model,cam,w,h,null),0,i*step);
    }
    return g.canvas;
  };
  let previous;
  if(state.past){
    previous=screens(state.past);
    pages.oldGlass=previous.toDataURL();
  }else{
    previous=new Image();previous.src=oldGlass;await previous.decode();
  }
  const reflections=sheet(2*w+84,step*shots.length+248,'JZX100   /   前后风挡反光',
    '上两排为前挡，下两排为后挡。每排共用机位和光源方向，观察亮带经过玻璃中部和边缘时的连续性。');
  for(const [i,im] of [previous,screens(car)].entries()){
    const x=32+i*(w+20);
    label(reflections,i?'本次':'上版   7127ad09',x,194,31,i?red:blue,630);
    reflections.drawImage(im,x,222);
  }
  finish('windscreens',reflections);
  return pages;
}
