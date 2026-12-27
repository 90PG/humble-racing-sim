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
  const terraces=shops.filter(s=>s.showroom);
  const stockIds=terraces.flatMap(s=>s.lot.cars().map(row=>row[0]));
  for(const id of [...new Set(stockIds),'m3g80','f56','x6mf96','x7g07','f60jcw','e46m3','e46330ci','e90323','e60m5','e82135i','e87120i','r53','r56','gti7','gt86','fit14','cl7','fit08','fit20','nhw20','hybrid12','crv'])displayModels[id]=makeCar(id,true).models[id];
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
  const supermarket=root.getObjectByName('New World Wellington City');
  const clear=stores.find(s=>s.n===supermarket.name).lot.clear;
  const parking=supermarket.children.filter(o=>o.isLOD);
  assert.equal(parking.length,1);
  const parked=parking[0].levels[0].object.children;
  assert.ok(parked.length>=28&&parked.length<=36);
  const occupied=new Set();
  for(const car of parked){
    const {x,y,z}=car.position;
    const yaw=11.7*Math.PI/180;
    const u=(x+13.5)*Math.cos(yaw)-(z-71.9)*Math.sin(yaw);
    const v=(x+13.5)*Math.sin(yaw)+(z-71.9)*Math.cos(yaw);
    assert.ok([-18.65,-13.35,-2.65,2.65].some(row=>Math.abs(row-v)<.001));
    assert.ok(clear(x,z));
    assert.ok(u<17||u>22);
    assert.ok(Math.abs(v)>10||u<16||u>27);
    assert.ok(Math.abs(y-supermarket.yardGrade(x,z)-.01)<1e-5);
    occupied.add(x+','+z);
  }
  assert.equal(occupied.size,parked.length);
  const pavement=dealer.getObjectByName('Hutt Road forecourt');
  for(const z of [21.9,21.3,18,0,-18]){
    const hit=new T.Raycaster(new T.Vector3(32,5,z),new T.Vector3(0,-1,0)).intersectObject(pavement)[0];
    assert.ok(Math.abs(hit.point.y-slope(32,z)-.012)<1e-5);
  }
  const cars=dealer.children.find(o=>o.isLOD).levels[0].object.children;
  assert.equal(cars.length,30);
  for(const car of [...parked,...cars]){
    const id=car.name.split(' · ')[1];
    const palette=CAR_SPECS[id].paintOptions.map(p=>p.hex.toLowerCase());
    const body=car.children.find(mesh=>mesh.material.roughness===.3);
    assert.ok(palette.includes('#'+body.material.color.getHexString()),id);
    assert.deepEqual(palette.map((_,i)=>runtime.parkedCarPaint(id,(i+.5)/palette.length).toLowerCase()),palette);
  }
  const showroom=cars.slice(24).map(car=>car.name.split(' · ')[1]);
  assert.ok(showroom.includes('x6mf96'));
  assert.ok(showroom.every(id=>['x6mf96','x7g07','m3g80','f60jcw','f56'].includes(id)));
  const used=cars.slice(0,24).map(car=>car.name.split(' · ')[1]);
  assert.ok(used.includes('e46m3'));
  const tradeCount=used.filter(id=>['gti7','gt86','fit14','cl7','fit08','fit20','nhw20','hybrid12','crv'].includes(id)).length;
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

test('Courtenay Place storefronts face the street and keep awnings outside the traffic lanes',()=>{
  const {buildings,roads,names}=JSON.parse(gunzipSync(read('data/wellington.gz')));
  const street=roads.filter(r=>names[r[1]]==='Courtenay Place');
  const fronts=shops.filter(s=>s.courtenay);
  assert.equal(fronts.length,34);
  const root=new T.Group();
  build({root,shops,terrain:()=>0});
  for(const store of fronts){
    assert.ok(buildings.some(([x,z])=>x===store.x&&z===store.z));
    assert.ok(store.x!==350||store.z!==668);
    const mesh=root.getObjectByName(store.n);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(!store.signs);
    mesh.geometry.computeBoundingBox();
    const {min,max}=mesh.geometry.boundingBox;
    for(const x of [min.x,0,max.x]){
      const p=mesh.localToWorld(new T.Vector3(x,0,max.z));
      let gap=Infinity,dot;
      for(const [,,width,,,,,pts] of street)for(let i=4;i<pts.length;i+=4){
        const a=new T.Vector3(pts[i-4],0,pts[i-3]),b=new T.Vector3(pts[i],0,pts[i+1]);
        const v=new T.Line3(a,b).closestPointToPoint(p,true,new T.Vector3()).sub(p);
        if(v.length()-width/2<gap){
          gap=v.length()-width/2;
          dot=v.normalize().dot(mesh.getWorldDirection(new T.Vector3()));
        }
      }
      assert.ok(dot>.85&&gap>0,store.n+' gap '+gap+' dot '+dot);
    }
  }
});

test('New World replaces the supermarket and its Chaffers lot follows the street grade',()=>{
  const root=new T.Group(),terrain=(x,z)=>4+.02*x-.01*z;
  build({root,shops,terrain});
  const store=root.getObjectByName('New World Wellington City');
  const blocks=JSON.parse(gunzipSync(read('data/wellington.gz'))).buildings;
  assert.ok(blocks.some(([x,z,w,d])=>x===store.position.x&&z===store.position.z&&w===73&&d===73));
  const lot=store.getObjectByName('Chaffers car park');
  const attr=lot.geometry.attributes.position;
  for(let i=0;i<attr.count;i+=13){
    const p=lot.localToWorld(new T.Vector3().fromBufferAttribute(attr,i));
    const lift=p.y-terrain(p.x,p.z);
    assert.ok(lift>0&&lift<.04);
  }
  assert.ok(store.getWorldDirection(new T.Vector3()).dot(new T.Vector3(-.84,0,-.54))>.99);
});

test('parking pavement overrides protruding terrain without moving driving heights',()=>{
  const root=new T.Group(),lotBeds=[];
  build({root,shops,lotBeds,terrain:()=>3,toWorld:(x,z)=>({x:x+165000,z:z-22000,yaw:.03})});
  assert.equal(lotBeds.length,2);
  for(const [name,u,v] of [['Hutt Road forecourt',32,0],['Chaffers car park',10,55]]){
    const lot=root.getObjectByName(name),p=lot.localToWorld(new T.Vector3(u,0,v));
    const vertices=new Float32Array([0,3.32,0,0,3.15,2.5,2.5,3.09,0,2.5,3.2,2.5,90,4,90,91,4,90,90,4,91]);
    let visible=vertices;
    for(const recess of lotBeds){
      assert.equal(recess(0,0,160,vertices,[]),undefined);
      visible=recess(p.x-1,p.z-1,160,visible,[0,1,2,2,1,3,4,5,6])??visible;
    }
    assert.ok(vertices[1]>3.31);
    for(const k of [1,4,7,10])assert.ok(visible[k]<3, name);
    assert.deepEqual(visible.slice(12),vertices.slice(12));
  }
});

test('declared lots cover the lobby and keep paint on the same sloping triangles',()=>{
  const root=new T.Group(),lotBeds=[];
  const lots=shops.filter(s=>s.lot);
  build({root,shops:lots,lotBeds,terrain:()=>3,
    yardSurface:(x,z)=>3+.17*Math.sin(x*1.6)*Math.cos(z*1.3)});
  assert.equal(lotBeds.length,lots.length);
  for(const {n,lot} of lots){
    const store=root.getObjectByName(n),yard=store.getObjectByName(lot.name);
    const p=yard.geometry.attributes.position;
    let painted=0;
    for(let i=0;i<p.count;i+=3){
      const center=new T.Vector3();
      for(let j=0;j<3;j++)center.add(new T.Vector3().fromBufferAttribute(p,i+j));
      center.divideScalar(3);
      const lift=center.y-store.yardGrade(center.x,center.z);
      if(Math.abs(lift)<1e-5)continue;
      assert.ok(lift>.0129&&lift<.0181,n+' '+lift);
      painted++;
    }
    assert.ok(painted>0);
  }
  const yard=root.getObjectByName('Chaffers car park');
  for(const [x,z] of [[-25,36.8],[-22,38],[-12,35.8],[34,35]]){
    const ray=new T.Raycaster(yard.localToWorld(new T.Vector3(x,5,z)),new T.Vector3(0,-1,0));
    assert.ok(ray.intersectObject(yard).length,'uncovered entrance '+[x,z]);
  }
});
