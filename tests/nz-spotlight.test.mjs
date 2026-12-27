import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {build,shops}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {build:buildWellingtonLandmarks,shops:WELLINGTON_SHOPS}')(T,(_,make)=>make());

test('Spotlight replaces the Kaiwharawhara shop and faces Hutt Road',()=>{
  const root=new T.Group();
  build({root,shops,terrain:()=>5,toWorld:(x,z)=>({x,z,yaw:0})});
  const store=root.getObjectByName('Spotlight Wellington');
  const blocks=JSON.parse(gunzipSync(read('data/wellington.gz'))).buildings;
  const [[x,z]]=shops[0].blocks;
  assert.deepEqual(blocks.find(b=>b[0]===x&&b[1]===z).slice(2,5),[42,52,9]);
  assert.deepEqual(store.position.toArray(),[x,5,z]);
  const road=new T.Vector3(1052,5,-2943).sub(store.position).normalize();
  assert.ok(store.getWorldDirection(new T.Vector3()).dot(road)>.99);
  const g=store.geometry;
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
  g.computeBoundingBox();
  const size=g.boundingBox.getSize(new T.Vector3());
  assert.ok(size.x>52&&size.x<54&&size.z>42&&size.z<43);
  assert.ok(g.boundingBox.max.y<11&&g.boundingBox.min.y<0);
});

test('Hutt Road north has four replacement footprints for five frontages',()=>{
  const root=new T.Group();
  build({root,shops,terrain:()=>5,toWorld:(x,z)=>({x,z,yaw:0})});
  const blocks=JSON.parse(gunzipSync(read('data/wellington.gz'))).buildings;
  const expected=[
    ['Animates & La Cloche',1139,-3053,38,42],
    ['BestStart Kaiwharawhara',1400,-3302,28,24],
    ['Active Explorers Kaiwharawhara',1429,-3332,40,35],
    ['PlaceMakers Kaiwharawhara',1625,-3471,102,42]
  ];
  for(const [name,x,z,width,depth] of expected){
    const store=root.getObjectByName(name);
    const [[u,v]]=shops.find(m=>m.n===name).blocks;
    assert.equal(blocks.filter(b=>b[0]===u&&b[1]===v).length,1);
    const direction=new T.Vector3(x,5,z).sub(store.position).normalize();
    assert.ok(store.getWorldDirection(new T.Vector3()).dot(direction)>.75,name);
    const g=store.geometry;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite),name);
    g.computeBoundingBox();
    const size=g.boundingBox.getSize(new T.Vector3());
    assert.ok(Math.abs(size.x-width)<3&&Math.abs(size.z-depth)<4,name);
  }
});

test('BestStart keeps the L-shaped building separate from the sheltered play yard',()=>{
  const store=shops.find(m=>m.n==='BestStart Kaiwharawhara');
  const parts=[];
  store.model((g,c,x=0,y=0,z=0)=>{
    g.computeBoundingBox();
    parts.push(g.boundingBox.translate(new T.Vector3(x,y,z)));
  },(x,y,z,w,h,d,c)=>parts.push(new T.Box3().setFromCenterAndSize(
    new T.Vector3(x,y,z),new T.Vector3(w,h,d))));
  const [wall]=parts;
  assert.ok(Math.abs(wall.max.x-wall.min.x-21.6)<.01);
  assert.ok(parts.some(b=>b.min.x>10&&b.max.x>16&&b.min.y>2.5));
  assert.ok(parts.every(b=>b.max.z<14));
});

test('Continental Cars displays stock BMW and MINI models clear of the entrance and roadway',async()=>{
  const runtime=await import('../src/js/application/runtime.mjs');
  const {bindThree}=await import('../src/js/presentation/three-renderer/three-context.mjs');
  const {createCarObject}=await import('../src/js/presentation/three-renderer/car-object.mjs');
  bindThree(T);
  const game=new runtime.GameContext();
  game.scene=new T.Scene();
  const {CAR_SPECS,resetPowertrain}=game.simulation;
  const {makeCar}=createCarObject({game,settings:game.settings,CAR_ORDER:runtime.CAR_ORDER,
    CAR_SPECS,resetPowertrain,carColorOf:()=>0xffffff,contactShadow:()=>new T.Texture()});
  const displayModels={};
  for(const id of ['m3g80','f56','x6mf96','x7g07','f60jcw','e46m3','e46330ci','e90323','e60m5','e82135i','e87120i','r53','r56','gti7','gt86','fit14','cl7'])displayModels[id]=makeCar(id,true).models[id];
  const {render,stores,ready}=new Function('T','asset','RallyRuntime','CAR_SHAPES',read('js/world/170-props-kit.js')+'\n'+
    read('js/world/062-wellington-landmarks.js')+';return {render:buildWellingtonLandmarks,stores:WELLINGTON_SHOPS,ready:wellingtonDealerReady}')(
      T,(_,make)=>make(),runtime,runtime.CAR_SHAPES);
  const root=new T.Group();
  const angle=-134*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const slope=(x,z)=>.018*x-.024*z;
  const yardSurface=(x,z)=>3+slope(c*(x-1207)-s*(z+3076),s*(x-1207)+c*(z+3076));
  render({root,shops:stores,yardSurface,terrain:()=>3,toWorld:(x,z)=>({x,z,yaw:0})});
  const dealer=root.getObjectByName('Continental Cars BMW & Wellington MINI Garage');
  assert.ok(!dealer.children.some(o=>o.isLOD));
  ready(root,displayModels);
  ready(root,displayModels);
  assert.equal(dealer.children.filter(o=>o.isLOD).length,1);
  dealer.position.set(0,0,0);dealer.rotation.y=0;root.updateMatrixWorld(true);
  const pavement=dealer.getObjectByName('Hutt Road forecourt');
  for(const z of [21.9,21.3,18,0,-18]){
    const hit=new T.Raycaster(new T.Vector3(32,5,z),new T.Vector3(0,-1,0)).intersectObject(pavement)[0];
    assert.ok(Math.abs(hit.point.y-slope(32,z)-.012)<1e-5);
  }
  const cars=dealer.children.find(o=>o.isLOD).levels[0].object.children;
  assert.equal(cars.length,30);
  const showroom=cars.slice(24).map(car=>car.name.split(' · ')[1]);
  assert.ok(showroom.includes('x6mf96'));
  assert.ok(showroom.every(id=>['x6mf96','x7g07','m3g80','f60jcw','f56'].includes(id)));
  const used=cars.slice(0,24).map(car=>car.name.split(' · ')[1]);
  assert.ok(used.includes('e46m3'));
  const tradeCount=used.filter(id=>['gti7','gt86','fit14','cl7'].includes(id)).length;
  assert.ok(tradeCount===1||tradeCount===2);
  const boxes=cars.map(car=>new T.Box3().setFromObject(car,true));
  for(const [i,b] of boxes.entries()){
    const car=cars[i],{x,y,z}=car.position;
    if(i<24){
      assert.ok(Math.abs(y-slope(x,z)-.022)<1e-5);
      const up=new T.Vector3(0,1,0).applyQuaternion(car.quaternion);
      assert.ok(up.distanceTo(new T.Vector3(-.018,1,.024).normalize())<1e-5);
    }else assert.ok(Math.abs(b.min.y-.24)<.08,car.name);
    assert.ok(b.max.z<26.4&&b.min.z> -21);
    if(i>=2&&i<24){
      // The aisle moves west where the showroom steps back.
      const front=b.max.z>0;
      if(i<13)assert.ok(b.min.x>(front?24.8:21.1)&&b.max.x<(front?30.2:26.6));
      else assert.ok(b.min.x>(front?35:33.8)&&b.max.x<41+.09*b.min.z);
    }
    assert.ok(b.max.z<21||b.min.z>21.45||b.min.x>25);
    assert.ok(b.max.x< -3||b.min.x>3);
    assert.ok(boxes.slice(i+1).every(other=>!b.intersectsBox(other)));
  }
});
