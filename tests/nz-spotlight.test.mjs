import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {build,shops,landmarks,gradedLot}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {build:buildWellingtonLandmarks,shops:WELLINGTON_SHOPS,landmarks:WELLINGTON_LANDMARKS,gradedLot:wellingtonGradedLot}')(T,(_,make)=>make());

test('Spotlight replaces the Kaiwharawhara shop and faces Hutt Road',()=>{
  const root=new T.Group();
  build({root,shops,terrain:()=>5,toWorld:(x,z)=>({x,z,yaw:0})});
  const store=root.getObjectByName('Spotlight Wellington');
  const blocks=JSON.parse(gunzipSync(read('data/wellington.gz'))).buildings;
  const [[x,z]]=shops.find(site=>site.n==='Spotlight Wellington').blocks;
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
  assert.equal(terraces.length,7);
  for(const shop of terraces){
    const store=root.getObjectByName(shop.n),stock=shop.lot.cars();
    assert.equal(store.children.filter(c=>c.isLOD).length,1);
    assert.equal(store.children.filter(c=>c.material?.transparent).length,shop.showroom.panes.length);
    const cars=store.children.find(c=>c.isLOD).levels[0].object.children;
    assert.equal(cars.length,stock.length,shop.n);
    store.position.set(0,0,0);store.rotation.y=0;root.updateMatrixWorld(true);
    // Adjacent diagonal cars can share an axis-aligned bounding box corner.
    // Project the actual geometry onto both cars' longitudinal and lateral axes.
    function separated(a,b){
      for(const car of [a,b])for(const axis of [new T.Vector3(1,0,0),new T.Vector3(0,0,1)]){
        axis.applyQuaternion(car.quaternion);
        const extent=obj=>{
          let lo=Infinity,hi=-Infinity;
          const point=new T.Vector3();
          obj.traverse(mesh=>{
            const p=mesh.geometry?.attributes.position;
            if(!p)return;
            for(let j=0;j<p.count;j++){
              const d=point.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld).dot(axis);
              lo=Math.min(lo,d);hi=Math.max(hi,d);
            }
          });
          return [lo,hi];
        };
        const [l,r]=extent(a),[x,y]=extent(b);
        if(r<x||y<l)return true;
      }
      return false;
    }
    const boxes=[];
    for(const [i,car] of cars.entries()){
      const [id,,x,z,,indoor,deck]=stock[i];
      assert.equal(car.name,'Display · '+id);
      assert.ok(shop.lot.clear(x,z));
      assert.ok(Math.abs(car.position.y-(indoor?.25:(deck??store.yardGrade(x,z))+.01))<1e-5);
      const b=new T.Box3().setFromObject(car,true);
      assert.ok(!b.isEmpty());
      for(const [j,other] of boxes.entries())if(b.intersectsBox(other))assert.ok(separated(car,cars[j]),shop.n+' overlap '+i+' and '+j);
      boxes.push(b);
      if(shop.showroom.halls){
        const halls=shop.showroom.halls;
        if(indoor)assert.ok(halls.some(([l,r,a,d])=>b.min.x>l&&b.max.x<r&&b.min.z>a&&b.max.z<d),id+' crosses glazing');
        else assert.ok(halls.every(([l,r,a,d])=>b.max.x<l||b.min.x>r||b.max.z<a||b.min.z>d),id+' in showroom');
        continue;
      }
      const hall=shop.showroom.secondHall;
      const {outline,rear}=hall&&x>=hall.outline[0][0]?hall:shop.showroom;
      const xs=[b.min.x,b.max.x,...outline.map(p=>p[0]).filter(u=>u>b.min.x&&u<b.max.x)];
      if(indoor)assert.ok(b.min.x>outline[0][0]&&b.max.x<outline.at(-1)[0]&&b.min.z>rear+.4,shop.n+' '+id);
      for(const u of xs)for(let k=1;k<outline.length;k++){
        const [a,v]=outline[k-1],[d,w]=outline[k];
        if(u<a||u>d||a===d)continue;
        const face=v+(w-v)*(u-a)/(d-a);
        assert.ok(indoor?b.max.z<face:b.min.z>face,shop.n+' glass '+id);
      }
    }
  }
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
  // The corner has a dedicated model with its primary axis facing Tory.
  const corner=shops.find(s=>s.n==='聚港轩 · Dragons Chinese Restaurant');
  assert.equal(fronts.length+1,34);
  assert.deepEqual(shops.filter(s=>s.blocks?.some(([x,z])=>x===465&&z===733)),[corner]);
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
  assert.equal(lotBeds.length,landmarks.concat(shops).filter(s=>s.lot||s.pavement||s.bed).length);
  for(const [name,u,v] of [['Hutt Road forecourt',32,0],['Chaffers car park',10,55],['Old Bank footpath',0,6]]){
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

test('parking grade eases metre-scale steps but pins the perimeter, road contacts and unpaved gaps',()=>{
  const paint=strip=>{
    strip(-9,9,-9,9,0x686868);
    strip(-9,9,10,15,0x686868);
    strip(-.05,.05,-9,9,0xffffff,.015);
  };
  const lot={name:'Step test',paint};
  const store=new T.Mesh(),input=(x,z)=>.02*z+(x<0?0:.34);
  gradedLot(store,(x,z,p)=>{
    if(z===6)p.fixed=true;
    return input(x,z);
  },lot,[],true);
  const grade=store.yardGrade;
  for(const z of [-9,6,9,10,15])for(let x=-9;x<=9;x++)
    assert.ok(Math.abs(grade(x,z)-input(x,z)-.012)<1e-6,'moved edge or crossover '+[x,z]);
  const dx=(grade(1,0)-grade(-1,0))/2;
  assert.ok(dx>0&&dx<.1);
  for(const x of [-1.3,1.3])for(const z of [-.8,.8])
    assert.ok(Math.abs(grade(x,z)-grade(0,0)-dx*x-.02*z)<.04,'wheel misses asphalt');
});

test('each outdoor lot separates terrain, asphalt and markings at national coordinates',()=>{
  for(const {n,lot,yaw=0} of landmarks.concat(shops).filter(s=>s.lot)){
    const store=new T.Mesh(),beds=[];
    store.position.set(165000,3,-22000);
    store.rotation.y=yaw*Math.PI/180+.03;
    const sample=lot.flat?()=>3.004:(x,z)=>3+.13*Math.sin(x)*Math.cos(z);
    const yard=gradedLot(store,sample,lot,beds,true);
    const [base,paint]=yard.geometry.groups;
    assert.equal(beds.length,1,n);
    assert.ok(base.count>0&&paint.count>0&&paint.start===base.count,n);
    assert.equal(paint.start+paint.count,yard.geometry.attributes.position.count,n);
    const [asphalt,lines]=yard.material;
    assert.ok(asphalt.depthTest&&lines.depthTest&&asphalt.polygonOffset&&lines.polygonOffset,n);
    assert.ok(lines.polygonOffsetUnits<asphalt.polygonOffsetUnits&&asphalt.polygonOffsetUnits<0,n);
    assert.equal(store.material.polygonOffset,false,n);
    // Probe the visible bed below each outdoor car with a raised, sloping tile.
    // Deck parking has its own slab, ramp and collision tests.
    for(const [,,x,z,,indoor,deck] of lot.cars()){
      if(indoor||deck!=null)continue;
      const p=store.localToWorld(new T.Vector3(x,store.yardGrade(x,z),z));
      const raw=new Float32Array([0,4,0,0,4.1,2.5,2.5,4.2,0,2.5,4.3,2.5]);
      const indices=[0,1,2,2,1,3];
      const recess=()=>beds[0](p.x-1,p.z-1,2.5,raw,indices);
      const visible=recess();
      assert.ok(visible&&.2*visible[1]+.4*visible[4]+.4*visible[7]<=p.y-.0249,n+' '+[x,z]);
      assert.equal(raw[1],4,n);
      assert.deepEqual(recess(),visible,n+' reload');
    }
  }
});

test('declared lots cover the lobby and keep paint on the same sloping triangles',()=>{
  const root=new T.Group(),lotBeds=[];
  const lots=landmarks.concat(shops).filter(s=>s.lot);
  build({root,shops:shops.filter(s=>s.lot),lotBeds,terrain:()=>3,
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

test('Dragons faces Tory Street and its canopy clears the roadway',()=>{
  const store=shops.find(s=>s.n==='聚港轩 · Dragons Chinese Restaurant');
  assert.ok(store.signs.some(sign=>sign.text==='聚港轩'));
  const {buildings,roads,names}=JSON.parse(gunzipSync(read('data/wellington.gz')));
  assert.deepEqual(buildings.find(b=>b[0]===store.x&&b[1]===store.z).slice(2,5),[48,20,9]);
  const root=new T.Group();
  build({root,shops:[store],terrain:()=>0});
  const mesh=root.getObjectByName(store.n);
  mesh.geometry.computeBoundingBox();
  const {min,max}=mesh.geometry.boundingBox;
  assert.ok(max.y>12&&min.y<0);
  for(const name of ['Tory Street','Courtenay Place']){
    const side=name==='Tory Street';
    const normal=new T.Vector3(side?0:1,0,side?1:0).applyQuaternion(mesh.quaternion);
    const street=roads.filter(r=>names[r[1]]===name);
    for(const u of side?[min.x,-19.95,0,max.x]:[min.z,0,max.z]){
      const p=mesh.localToWorld(new T.Vector3(side?u:max.x,0,side?max.z:u));
      let nearest=Infinity,dot;
      for(const [,,width,,,,,pts] of street)for(let i=4;i<pts.length;i+=4){
        const line=new T.Line3(new T.Vector3(pts[i-4],0,pts[i-3]),new T.Vector3(pts[i],0,pts[i+1]));
        const v=line.closestPointToPoint(p,true,new T.Vector3()).sub(p);
        assert.ok(v.length()>width/2,name+' gap '+(v.length()-width/2));
        if(v.length()<nearest){
          nearest=v.length();
          dot=v.normalize().dot(normal);
        }
      }
      assert.ok(nearest<(side?10:20)&&dot>.85,name+' distance '+nearest+' dot '+dot);
    }
  }
});

test('Terrace dealers and Old Bank precinct clear the adjoining streets',()=>{
  const root=new T.Group(),sites=shops.filter(s=>s.showroom||/^(Public Trust ·|JacksonStone ·|Perpetual Guardian ·|MLC ·)/.test(s.n)||s.n==="Old Bank Arcade"||s.n.includes("Quay ·")||s.n.startsWith("8 Willis Street")||s.n.startsWith("Aon Centre")||s.n.startsWith("Wilson Parking")||s.n.startsWith("Westpac ·"));
  const {buildings,roads,names}=JSON.parse(gunzipSync(read('data/wellington.gz')));
  build({root,shops:sites,terrain:()=>0});
  for(const site of sites){
    const store=root.getObjectByName(site.n);
    for(const [x,z] of site.blocks){
      assert.ok(buildings.some(b=>b[0]===x&&b[1]===z));
      assert.equal(shops.filter(s=>s.blocks?.some(b=>b[0]===x&&b[1]===z)).length,1);
    }
    const edges=[];
    for(const [,,width,,,,,p] of roads.filter(r=>names[r[1]]))for(let i=4;i<p.length;i+=4){
      const a=new T.Vector3(p[i-4],0,p[i-3]),b=new T.Vector3(p[i],0,p[i+1]);
      const line=new T.Line3(a,b);
      if(line.closestPointToPoint(store.position,true,new T.Vector3()).distanceTo(store.position)<55)
        edges.push([line,width]);
    }
    let gap=Infinity;
    const seen=new Set(),v=new T.Vector3();
    for(const mesh of site.lot?[store,store.getObjectByName(site.lot.name)]:[store]){
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const key=p.getX(i)+','+p.getZ(i);
        if(seen.has(key))continue;
        seen.add(key);
        const pt=store.localToWorld(new T.Vector3(p.getX(i),0,p.getZ(i))).setY(0);
        for(const [line,width] of edges)
          gap=Math.min(gap,line.closestPointToPoint(pt,true,v).distanceTo(pt)-width/2);
      }
    }
    assert.ok(gap>0&&gap<6,site.n+' gap '+gap);
  }
});

test('Armstrong showrooms face the shared yard and Gazley separates its two halls',()=>{
  const audi=shops.find(s=>s.n.includes('66 Cambridge Terrace'));
  const benz=shops.find(s=>s.n.includes('75 Cambridge Terrace'));
  assert.deepEqual(audi.blocks,[[442,1253],[439,1284],[419,1275],[396,1256],[373,1244]]);
  const rings=audi.signs.find(s=>s.text==='Audi');
  const porsche=audi.signs.find(s=>s.text.includes('P O R S C H E'));
  assert.ok(rings.z>0&&rings.x>3&&Math.abs(rings.yaw-Math.PI/2)<.001);
  assert.ok(porsche.z< -13&&porsche.x>0&&porsche.yaw===0);
  assert.ok(audi.lot.cars().some(([id,,u,v,yaw,inside])=>inside&&id==='sq7'&&u> -13&&v>0&&yaw===90));
  assert.ok(audi.lot.cars().some(([id,,u,v,,inside])=>inside&&id==='taycan'&&u>0&&v< -13));
  assert.ok(audi.lot.cars().some(([, ,u,v])=>u< -40&&v< -55));
  assert.ok(audi.lot.cars().every(([, ,u,v])=>u< -40||v< -29||v> -24));
  assert.ok(benz.showroom.outline.every(([u])=>u<0));
  assert.ok(benz.signs.some(s=>s.text==='Mercedes-Benz'&&s.x>0&&s.z< -10));
  assert.ok(audi.signs.some(s=>s.text==='Service Reception'&&s.x< -44));
  assert.ok(audi.signs.some(s=>s.text==='VOLVO'&&s.z<0));
  assert.ok(benz.signs.some(s=>s.text==='BUS'&&s.z>28));
  assert.ok(benz.signs.some(s=>s.text==='Wellington'&&s.x>15));
  assert.ok(benz.lot.cars().filter(([,,,,,inside])=>inside).every(([id,,u])=>u<0?id==='evo3':id==='saloon03'));
  assert.ok(benz.lot.cars().some(([id,,u,,,inside])=>inside&&id==='saloon03'&&u>0));
  assert.ok(benz.lot.cars().filter(([,,u,,,inside])=>!inside&&u>0).length>=15);
});

test('Kent Terrace shops face west with their display yards to the north',()=>{
  const toyota=shops.find(s=>s.n.includes('54 Kent Terrace'));
  const honda=shops.find(s=>s.n.includes('65 Kent Terrace'));
  const baic=shops.find(s=>s.n.includes('BAIC'));
  assert.ok(toyota.z<honda.z && honda.z<baic.z);
  for(const site of [toyota,honda,baic]){
    const yaw=site.yaw*Math.PI/180;
    // World X points east, Z south. Local +Z faces the road and -X the yard.
    assert.ok(Math.sin(yaw)<-.85);
    assert.ok(Math.cos(yaw)<0);
  }
});

test('Honda keeps the Kent driveway between the diagonal stock and the curved glass',()=>{
  const cars=shops.find(s=>s.n.includes('65 Kent Terrace')).lot.cars().filter(c=>!c[5]);
  assert.ok(cars.some(([,,u,v,a])=>u<-25&&v>22&&a<0));
  assert.ok(cars.some(([,,u,v,a])=>u<-25&&v>7&&v<20&&a>0&&a<45));
  assert.ok(cars.some(([,,u,v])=>u>0&&v<-28));
  for(const [,,u,v] of cars){
    if(v>11)assert.ok(u<=-20||u>=-13);
    if(v>2)assert.ok(Math.hypot(u-16,v-2)>28.4);
  }
});

test('Victoria Street rooftop cars stay inside the staggered decks and diagonal parapet',()=>{
  const cars=shops.find(s=>s.n.startsWith('Wilson Parking')).deckCars();
  const roofs=new Set([14,15.4,6.4]);
  for(const [,,,,,,h] of cars)roofs.delete(h);
  assert.equal(roofs.size,0);
  for(const [,,x,z,degrees,,h] of cars){
    if(![14,15.4,6.4].includes(h))continue;
    const a=degrees*Math.PI/180;
    for(const u of [-1,1])for(const v of [-2.5,2.5]){
      const X=x+u*Math.cos(a)+v*Math.sin(a),Z=z-u*Math.sin(a)+v*Math.cos(a);
      assert.ok(Z>-25.85&&Z<25.1);
      if(h===6.4)assert.ok(X>2&&X<2+(Z+24)*25/41&&X<14+(25-Z)*13/8);
      else if(h===14)assert.ok(X>-31.2&&X<-15);
      else assert.ok(X>-15&&X<1.7);
    }
  }
});

test('Aon tower beams, uprights and braces share one connected frame',()=>{
  const frame=new Function('T',read('js/world/062-wellington-landmarks.js')+
    ';return wellingtonAonFrame(3.76)')(T);
  const edges=Array.from({length:frame.attributes.position.count},()=>new Set());
  const index=frame.index.array;
  for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
    const a=index[i+j],b=index[i+(j+1)%3];
    assert.notEqual(a,b);
    assert.ok(!edges[a].has(b),'overlapping edge');
    edges[a].add(b);
  }
  const seen=new Set([0]);
  for(const v of seen)for(const next of edges[v])seen.add(next);
  assert.equal(seen.size,edges.length);
  frame.dispose();
});

test('Willis retail replaces four parcels with the optician north of the recessed bank',()=>{
  const shop=shops.find(s=>s.n.includes('Oscar Wylee'));
  const blocks=JSON.parse(gunzipSync(read('data/wellington.gz'))).buildings;
  assert.equal(shop.blocks.length,4);
  for(const [x,z] of shop.blocks)assert.ok(blocks.some(([a,b])=>a===x&&b===z));
  const root=new T.Group();
  build({root,shops:[shop],terrain:()=>3});
  const store=root.getObjectByName(shop.n);
  store.updateMatrixWorld();
  const at=name=>{
    const sign=shop.signs.find(s=>s.text===name);
    return store.localToWorld(new T.Vector3(sign.x,sign.y,sign.z));
  };
  assert.ok(at('laserclinics').z<at('OSCAR WYLEE').z);
  assert.ok(at('OSCAR WYLEE').z<at('ANZ').z);
  assert.ok(at('ANZ').z<at('Spark').z);
  assert.ok(store.geometry.attributes.position.array.every(Number.isFinite));
});

test('Willis west frontage replaces ten distinct parcels through the Majestic tower',()=>{
  const west=shops.filter(s=>/Macarthy Buildings|Metro and Press Hall|Majestic Centre · 100 Willis/.test(s.n));
  assert.equal(west.length,3);
  const blocks=JSON.parse(gunzipSync(read('data/wellington.gz'))).buildings;
  const masks=west.flatMap(s=>s.blocks);
  assert.equal(new Set(masks.map(String)).size,10);
  for(const [x,z] of masks)assert.ok(blocks.some(([a,b])=>a===x&&b===z));
  const root=new T.Group();
  build({root,shops:west,terrain:()=>3});
  for(const s of west){
    const mesh=root.getObjectByName(s.n);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    mesh.geometry.computeBoundingBox();
    const bounds=mesh.geometry.boundingBox;
    assert.ok(bounds.max.z<0,s.n);
    if(s.n.startsWith('Majestic')){
      assert.ok(bounds.max.y>110);
      const pos=mesh.geometry.attributes.position;
      const frontEdge=(low,high)=>{
        let front=-Infinity;
        for(let i=0;i<pos.count;i++){
          if(pos.getY(i)>low&&pos.getY(i)<high)front=Math.max(front,pos.getZ(i));
        }
        return front;
      };
      const front=frontEdge(80,108);
      assert.ok(front>-25&&front<-17,'upper tower setback from Willis Street');
      assert.ok(frontEdge(114,117)>front+6,'crown rods project beyond the cylinder');
      assert.ok(frontEdge(32,42)>frontEdge(26,31)+2,'projecting lower balconies');
    }else if(s.n.includes('Macarthy')){
      assert.ok(bounds.max.y>52&&bounds.max.y<56);
    }else{
      assert.ok(bounds.max.y>28&&bounds.max.y<31);
    }
  }
});

test('Maison Cabriole steps back behind the Tory frontage and keeps cars north of the stairs',()=>{
  const site=shops.find(s=>s.n==='Maison Cabriole Apartments');
  const root=new T.Group();
  build({root,shops:[site],terrain:()=>2});
  const {geometry}=root.getObjectByName(site.n);
  const p=geometry.attributes.position;
  let front=0,rear=0;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    if(x>3)front=Math.max(front,y);
    if(x<0)rear=Math.max(rear,y);
    assert.ok(x<17,'keep the Tory footpath clear');
  }
  assert.ok(front>9&&front<11&&rear>27&&rear<29);
  for(const [,,x,z] of site.deckCars())assert.ok(z<-14&&z>-56&&x<12);
});

test('Kaiwharawhara junction keeps the showroom, pump house and shed on their own sides of the road',()=>{
  const root=new T.Group();
  const names=['Tile Space Kaiwharawhara','Kaiwharawhara Waterworks','Wellington Fireplace Studio'];
  const sites=names.map(name=>shops.find(s=>s.n===name));
  const blocks=JSON.parse(gunzipSync(read('data/wellington.gz'))).buildings;
  assert.equal(sites.flatMap(s=>s.blocks).length,5);
  for(const [x,z] of sites.flatMap(s=>s.blocks)){
    assert.ok(blocks.some(b=>b[0]===x&&b[1]===z));
    assert.equal(shops.filter(s=>s.blocks.some(b=>b[0]===x&&b[1]===z)).length,1);
  }
  build({root,shops:sites,terrain:()=>2.6,toWorld:(x,z)=>({x,z,yaw:0})});
  const [tile,water,fire]=names.map(n=>root.getObjectByName(n));
  root.updateMatrixWorld();
  for(const mesh of [tile,water,fire]){
    const p=mesh.geometry.attributes.position;
    let top=0;
    for(let i=0;i<p.count;i++){
      const point=tile.worldToLocal(mesh.localToWorld(new T.Vector3().fromBufferAttribute(p,i)));
      assert.ok(mesh===tile?point.z>8:point.z< -8);
      assert.ok(point.x<31);
      if(mesh!==tile||(point.x> -8&&point.z>15))top=Math.max(top,point.y+tile.position.y);
    }
    // Roof elevations above sea level, clear of the showroom gable and flagpoles.
    if(mesh===tile)assert.ok(top>11.3&&top<12.5);
    if(mesh===water)assert.ok(top>6.5&&top<7.6);
    if(mesh===fire)assert.ok(top>12.5&&top<13.7);
  }
});

test('aerial parking layouts keep the Tile Space aisle, Reading hatching and Tory cross aisles clear',()=>{
  const tile=shops.find(s=>s.n==='Tile Space Kaiwharawhara').lot;
  const bays=tile.cars();
  assert.deepEqual(new Set(bays.map(c=>c[4])),new Set([90,55]));
  for(const [,,x,z,yaw] of bays){
    assert.ok(tile.clear(x,z));
    assert.ok(yaw===90?x<16&&z>30:x>20&&z<28);
  }
  const reading=shops.find(s=>s.lot?.name==='Reading Wakefield parking').lot;
  for(const [,,x,z] of reading.cars())if(z< -85)assert.ok(x< -5);
  const tory=shops.find(s=>s.n==='Maison Cabriole Apartments').deckCars();
  assert.equal(new Set(tory.filter(c=>c[2]<10).map(c=>c[3])).size,4);
  for(const [,,x,z,yaw] of tory){
    if(x>10)assert.equal(Math.abs(yaw),90);
    else assert.ok(yaw%180===0&&Math.abs(z+35)>4);
  }
});

test('gravel path shoulders meet the grade and sink below the surrounding grass',()=>{
  const store=new T.Mesh(),beds=[];
  const paint=strip=>strip(-1,1,0,1,0x958d78,0,(u,v)=>[1.7*u,20*v]);
  const yard=gradedLot(store,(x,z)=>.1*z,{name:'Path',paint},beds,true);
  const p=yard.children[0].geometry.attributes.position;
  for(const side of [-1,1]){
    let seam=0,toe=0;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),dy=p.getY(i)-store.yardGrade(x,z);
      if(Math.abs(side*x-1.7)<1e-5){assert.ok(Math.abs(dy)<1e-5);seam++}
      if(Math.abs(side*x-2.16)<1e-5){assert.ok(dy<-.37);toe++}
    }
    assert.ok(seam&&toe);
  }
  const raw=new Float32Array([0,1,0,0,1.1,1,1,1,0]);
  const bed=beds[0](0,10,1,raw,[0,1,2]);
  assert.ok(store.yardGrade(0,10)-bed[1]>.069);
});
