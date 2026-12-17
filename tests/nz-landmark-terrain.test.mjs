import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nzLandmarkTerrain,unpackLandmarkGrid} from '../src/js/world/terrain/nz-landmark-terrain.mjs';

const read=file=>fs.readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const data=new Function(read('data/nz-landmark-dem.js')+';return NZ_LANDMARK_DEM')();
const survey=nzLandmarkTerrain(data);
const tile=(x,z)=>survey.fine(Math.floor(x/160),Math.floor(z/160));

test('Castlepoint retains a level tower foundation, cliffs and ocean from the car park',()=>{
  const {x,z,driveX,driveZ}=new Function(read('js/world/062-nz-landmarks.js')+
    ';return NZ_EXTRA_LANDMARKS.find(m=>m.model==="castlepointlighthouse")')();
  const y=(u,v)=>survey.terrain(u,v,24.32);
  assert.ok(tile(x,z)&&tile(driveX,driveZ));
  assert.ok(Math.abs(y(x,z)-31.39)<.03);
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20;
    assert.ok(Math.abs(y(x+3.9*Math.cos(a),z+3.9*Math.sin(a))-31.4)<.001);
  }
  assert.ok(y(x+10,z+10)<28.2);
  assert.ok(y(x+165,z)<0);
  assert.ok(y(x+550,z)<0);
  assert.ok(y(driveX,driveZ)>0&&y(driveX,driveZ)<3);
  const wanted=new Set();
  survey.want(driveX,driveZ,(i,j)=>wanted.add([i,j].join()));
  assert.ok(wanted.has([Math.floor(x/160),Math.floor(z/160)].join()));
  assert.ok(wanted.size>=9&&wanted.size<=13);
  survey.want(0,0,()=>assert.fail('a distant landmark must not pin any streamed tiles'));
});

test('the native intertidal beach supports Moeraki instead of sinking it into the seabed',()=>{
  const {x,z}=data.find(g=>g.n==='摩拉基大圆石');
  const h=survey.terrain(x,z,10);
  assert.ok(h>-.4&&h<.05,String(h));
});

test('long coastal lines of sight keep the summit and intervening surveyed tiles loaded',()=>{
  const sites=new Function(read('js/world/062-nz-landmarks.js')+';return NZ_EXTRA_LANDMARKS')();
  for(const {x,z,n} of survey.coasts){
    const {driveX=x,driveZ=z}=sites.find(s=>s.n===n);
    const wanted=new Set();
    survey.want(driveX,driveZ,(i,j)=>wanted.add([i,j].join()));
    for(let k=0;k<=100;k++){
      const u=driveX+(x-driveX)*k/100,v=driveZ+(z-driveZ)*k/100;
      assert.ok(tile(u,v),n);
      if(Math.hypot(u-driveX,v-driveZ)>392)
        assert.ok(wanted.has([Math.floor(u/160),Math.floor(v/160)].join()),n);
    }
  }
});

test('native landmark grids are aligned, finite and anchored at each model',()=>{
  const names=new Set();
  for(const s of data){
    assert.ok(!names.has(s.n));
    names.add(s.n);
    const [l,t,r,b]=s.bounds;
    assert.equal(s.step,2.5);
    assert.equal(s.nx,1+(r-l)/s.step);
    assert.equal(s.nz,1+(b-t)/s.step);
    const heights=unpackLandmarkGrid(s.data,new Int16Array(s.nx*s.nz));
    assert.ok(heights.every(y=>y>-2000&&y<10000),s.n);
    assert.ok(tile(s.x,s.z));
    const h=survey.terrain(s.x,s.z,9999);
    assert.ok(h>-10&&h<1000,s.n+' '+h);
    if(s.offshore){
      assert.ok(s.sea.length);
      const [,,w,d,mask]=s.offshore;
      const wet=unpackLandmarkGrid(mask,new Uint8Array(w*d));
      assert.ok(wet.includes(255)&&wet.includes(0),s.n);
    }
  }
  // Huka Falls and the Church of the Good Shepherd use the scenic DEM.
  // Mākara Peak has a separate LINZ survey covering the whole trail network.
  // Every other selectable site must have its own local survey.
  const sites=new Function(read('js/world/062-nz-landmarks.js')+'\n'+read('js/world/062-wellington-landmarks.js')+
    ';return [...NZ_EXTRA_LANDMARKS,...WELLINGTON_LANDMARKS]')();
  assert.deepEqual(names,new Set(sites.filter(m=>!['hukafalls','churchofthegoodshepherd','makarapeak'].includes(m.model)).map(m=>m.n)));
  assert.equal(survey.coasts.length,6);
  assert.equal(survey.terrain(286074,-312050,337.4),337.4);
  assert.equal(survey.terrain(-185605,281200,715.2),715.2);
  assert.equal(survey.terrain(245673,-93653,219.8),219.8);
  assert.ok(Math.abs(survey.terrain(259662,-115300,0)-96.4)<.5);
});

test('local detail fades once, ignores missing land and leaves unrelated terrain unchanged',()=>{
  const grid={x:5,z:5,nx:5,nz:5,bounds:[0,0,10,10],step:2.5,blend:5};
  // 18 observations at 5.5 m, one missing, then six at 5.5 m.
  grid.data=Buffer.from([191+55,16,255,0,128,255,55,0,4]).toString('base64');
  const {terrain}=nzLandmarkTerrain([grid,grid]);
  assert.equal(terrain(2.5,2.5,3.5),4.5);
  assert.equal(terrain(5.1,5.1,3.5),3.5);
  assert.equal(terrain(10,6,3.5),3.5);
  assert.equal(terrain(-1,6,3.5),3.5);
  assert.ok(Math.abs(terrain(.001,5,3.5)-3.5)<1e-6);
});

test('all five coastal tower pads follow measured heights with a smooth return to the cliffs',()=>{
  const towers=data.filter(s=>s.pad);
  assert.equal(towers.length,5);
  const raw=nzLandmarkTerrain(towers.map(({pad,...site})=>site));
  const tileCode=read('js/world/streaming/212-stream-tile.js');
  const tileHeight=new Function(tileCode.slice(tileCode.indexOf('function tileSurfaceHeight('),
    tileCode.indexOf('function tileUnload('))+';return tileSurfaceHeight;')();
  for(const {x,z,n,step,pad:[inner,outer,y]} of towers){
    assert.ok(Math.abs(raw.terrain(x,z,-999)-y)<1,n);
    const radius=n==='城堡角灯塔'?3.9:n==='雷因加角灯塔'?5:n==='努盖特角灯塔'?2.1:3;
    const div=10,x0=Math.floor(x/step-5)*step,z0=Math.floor(z/step-5)*step;
    const grid={x0,z0,div,cell:step,h:Float32Array.from({length:121},(_,i)=>
      survey.terrain(x0+i%11*step,z0+Math.floor(i/11)*step,-999))};
    for(let j=0;j<128;j++){
      const dx=Math.cos(j*Math.PI/64),dz=Math.sin(j*Math.PI/64);
      assert.ok(Math.abs(tileHeight(grid,x+radius*dx,z+radius*dz)-y)<.001,n);
      const height=(d,model=survey)=>model.terrain(x+d*dx,z+d*dz,-999);
      assert.ok(Math.abs(height(inner-.01)-y)<.001,n);
      assert.ok(Math.abs(height(outer)-height(outer,raw))<.001,n);
      assert.ok(Math.abs(height(outer-.01)-height(outer-.01,raw))<.002,n);
    }
  }
});

test('truncated landmark grids cannot silently turn a cliff into sea level',()=>{
  const decode=bytes=>unpackLandmarkGrid(Buffer.from(bytes).toString('base64'),new Int16Array(2));
  assert.throws(()=>decode([255,3]),/Truncated/);
  assert.throws(()=>decode([2]),/length/);
  assert.throws(()=>decode([0]),/length/);
  assert.deepEqual([...decode([255,244,255,204])],[-12,1]);
});

test('a tower foundation does not change the road datum or touch the shoulder',()=>{
  const tower={...data.find(s=>s.n==='因弗卡吉尔水塔'),footing:6.6};
  const {x,z}=tower;
  const model=nzLandmarkTerrain([tower]);
  const level=model.terrain(x,z,12);
  assert.equal(model.foundation(x,z,12,Infinity),level);
  assert.equal(model.foundation(x+2,z-3,12,4),level);
  for(const distance of [-1,0,1,1.1])assert.equal(model.foundation(x,z,12,distance),12);
  const bank=model.foundation(x,z,12,2.1);
  assert.ok(bank>12&&bank<level);
  assert.equal(model.foundation(x+18,z,12,Infinity),12);
  assert.equal(model.terrain(x,z,12),level);
  assert.equal(model.foundation(0,0,20,Infinity),20);
});

test('sloping sites support the rotated building footprint without changing the roof or the road',()=>{
  const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
  const {city,build}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
    read('js/world/062-wellington-landmarks.js')+
    ';return {city:WELLINGTON_LANDMARKS,build:buildWellingtonLandmarks}')(T,(_,make)=>make());
  const root=new T.Group();
  const options={
    root,landmarkTerrain:survey,terrain:(x,z)=>survey.terrain(x,z,0),
    toWorld(u,v){
      const mark=city.find(m=>m.x===u&&m.z===v);
      const {x,z}=data.find(g=>g.n===mark.n);
      return {x,z,yaw:-.0483};
    }
  };
  build(options);
  const station=root.getObjectByName('惠灵顿缆车顶站');
  station.geometry.computeBoundingBox();
  const {min,max}=station.geometry.boundingBox;
  assert.ok(Math.abs(max.y-11)<.001);
  assert.ok(min.y< -5&&min.y> -8);
  station.updateMatrixWorld();
  for(const x of [-13,13])for(const z of [-7,7]){
    const p=station.localToWorld(new T.Vector3(x,min.y,z));
    assert.ok(p.y<options.terrain(p.x,p.z));
  }
  const old=root.getObjectByName('旧政府大楼');
  assert.ok(old.position.y>1.9&&old.position.y<2.1);
  assert.ok(options.terrain(old.position.x,old.position.z)<.4);
  for(const object of root.children){
    assert.ok(object.geometry.attributes.position.array.every(Number.isFinite),object.name);
    object.geometry.dispose();object.material.dispose();
  }
});

test('a translated clocktower replaces its matching pack placeholder without hiding neighbours',()=>{
  const source=read('js/world/road-network/061-japan.js');
  const features=new Function(read('js/world/062-nz-landmarks.js')+'\n'+
    'const cfg={extraLandmarks:()=>NZ_EXTRA_LANDMARKS};'+
    source.slice(source.indexOf('  function windowFeatures('),source.indexOf('  function commit(built,'))+
    ';return windowFeatures')();
  const {landmarks}=features({overlayLandmarks:[],pois:[
    ['Greymouth Clocktower',-130523,106724,14,14,60,0,'tower'],
    ['Nearby tower',-130522,106724,14,14,60,0,'tower'],
    ['Nearby station',-130523,106724,10,8,12,0,'station']
  ]});
  const towers=landmarks.filter(m=>m.kind==='tower'&&m.x===-130523&&m.z===106724);
  assert.equal(towers.length,1);
  assert.equal(towers[0].model,'regionaltower');
  assert.equal(towers[0].h,13);
  assert.equal(landmarks.filter(m=>m.n.startsWith('Nearby')).length,2);
});

test('landmark starts use the recorded parking point or nearest road even on residential streets',()=>{
  const source=read('js/world/road-network/061-japan.js');
  const marks=new Function(read('js/world/062-nz-landmarks.js')+';return NZ_EXTRA_LANDMARKS')();
  const start=new Function('cityNearest','citySpawnNear',
    source.slice(source.indexOf('function nzStartNearLandmark('),source.indexOf('function citySpawnNear('))+
    ';return nzStartNearLandmark')((x,z)=>{
      if(x===288316&&z===-60809)return {index:11,distance:0};
      if(x===0&&z===0)return {index:12,distance:10};
      if(x===72287&&z===99331)return {index:15,distance:0};
      return {index:13,distance:256};
    },()=>({index:14,distance:685}));
  assert.equal(start(288656.2,-61035,false,marks),11);
  assert.equal(start(72268,99344,false,marks),15);
  assert.equal(start(72538,102252,false,marks),14);
  assert.equal(start(70000,100000,true,marks),13);
  assert.equal(start(70000,100000,false,marks),14);
  assert.equal(start(0,0,false,marks),12);
});
