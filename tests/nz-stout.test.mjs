import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {marks,shops,build}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {marks:WELLINGTON_LANDMARKS,shops:WELLINGTON_SHOPS,build:buildWellingtonLandmarks}')(T,(_,make)=>make());
const map=JSON.parse(gunzipSync(read('data/wellington.gz')));
const names=['Wellington District Court','The Old Bailey','Public Trust Building','Supreme Court of New Zealand',
  'Wellington Central Telephone Exchange','Stout Street Shelter',
  'Wellesley Club','Seabridge House','Featherston · Cortado Cafe','109 Featherston Street'];
const sites=shops.filter(s=>names.includes(s.n));
const root=new T.Group();
build({root,shops:sites,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);

test('Stout and Ballance buildings have distinct replacements and the surveyed skyline',()=>{
  assert.equal(sites.length,names.length);
  for(const site of sites){
    for(const [x,z] of site.blocks){
      assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
      assert.equal([...shops,...marks].filter(m=>m.blocks?.some(([a,b])=>a===x&&b===z)).length,1);
    }
    const geometry=root.getObjectByName(site.n).geometry;
    geometry.computeBoundingBox();
    assert.ok(Math.abs(geometry.boundingBox.max.y-[35.8,54,32.39,16.28,41.57,3.29,19.8,44.5,34.7,53][names.indexOf(site.n)])<.25);
    for(const attr of Object.values(geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  }
});

test('corner steps, kerb parking, portico and pub awnings clear the mapped carriageways',()=>{
  const edges=[];
  for(const road of map.roads){
    const p=road.at(-1);
    for(let i=4;i<p.length;i+=4){
      const x=p[i-4],z=p[i-3],dx=p[i]-x,dz=p[i+1]-z;
      if(Math.abs(x)>270||Math.abs(z+650)>200||!(dx||dz))continue;
      edges.push({x,z,dx,dz,r:road[2]/2});
    }
  }
  assert.ok(edges.length>0);
  for(const name of [...names,'Ballance kerb parking']){
    const mesh=root.getObjectByName(name),pos=mesh.geometry.attributes.position;
    let clearance=Infinity;
    for(let i=0;i<pos.count;i++){
      if(pos.getY(i)>5)continue;
      const point=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      for(const {x,z,dx,dz,r} of edges){
        const a=point.x-x,b=point.z-z;
        const t=Math.max(0,Math.min(1,(a*dx+b*dz)/(dx*dx+dz*dz)));
        clearance=Math.min(clearance,Math.hypot(a-t*dx,b-t*dz)-r);
      }
    }
    assert.ok(Number.isFinite(clearance)&&clearance>0,name+' clearance '+clearance);
  }
});

test('Supreme Court screen corners and Old High Court portico align with the aerial survey',()=>{
  // Esri World Imagery at 5 px/m, Wellington grid origin (-25,-770).
  const mesh=root.getObjectByName('Supreme Court of New Zealand');
  const pos=mesh.geometry.attributes.position;
  const corners=[[149,233],[320,108],[450,279],[276,404]];
  const screen=[],portico=[];
  for(let i=0;i<pos.count;i++){
    const p=new T.Vector3().fromBufferAttribute(pos,i);
    if(p.y>14&&p.z<-19)screen.push(p.applyMatrix4(mesh.matrixWorld));
    else if(p.y>12&&p.z>29)portico.push(p.applyMatrix4(mesh.matrixWorld));
  }
  for(const [points,targets] of [[screen,corners],[portico,[[480,568],[548,516]]]]){
    for(const [u,v] of targets){
      const error=Math.min(...points.map(p=>Math.hypot(p.x+25-u/5,p.z+770-v/5)));
      assert.ok(error<1.6,'roof corner error '+error);
    }
  }
});

test('Whitmore slab and Stout extension keep separate roof elevations and leave the east tip open',()=>{
  const pos=root.getObjectByName('Wellington Central Telephone Exchange').geometry.attributes.position;
  // Esri aerial centred on (165,-679), rotated 36.61 degrees at 5 pixels/m.
  for(const [u,v,y] of [[145,210,35.97],[229,392,35.97],[370,210,28.83],[403,282,28.83]]){
    let error=Infinity;
    for(let i=0;i<pos.count;i++){
      if(Math.abs(pos.getY(i)-y)>.03)continue;
      error=Math.min(error,Math.hypot(pos.getX(i)-(u-300)/5,pos.getZ(i)-(v-300)/5));
    }
    assert.ok(error<1.2,'roof corner error '+error);
  }
  for(let i=0;i<pos.count;i++)if(pos.getX(i)>25)assert.ok(pos.getY(i)<11);
});

test('exchange has an open corner bay and a sloping canopy over the east shop',()=>{
  const geometry=root.getObjectByName('Wellington Central Telephone Exchange').geometry;
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const hit=(x,y,z,dy,dz)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,dy,dz))
    .intersectObject(mesh)[0].point;
  assert.ok(hit(-28,2,-22,0,1).z>-12);
  assert.ok(hit(-26,14,-22,0,1).z<-18.5);
  const inner=hit(21.5,8,-8,-1,0),outer=hit(24,8,-8,-1,0);
  assert.ok(inner.y>5&&outer.y>3&&outer.y<4);
});

test('Ballance kerb spaces follow the aerial rows and preserve the tree gaps',()=>{
  const lot=sites.find(site=>site.n==='Wellesley Club').lot;
  const stock=lot.cars();
  const positions=()=>lot.cars().map(row=>row.slice(2,5));
  assert.deepEqual(positions(),stock.map(row=>row.slice(2,5)));
  const rows=new Set();
  for(const [x,z,yaw] of positions()){
    if(yaw===64){
      assert.equal(x,34);
      assert.ok(z<=-2||z>=6);
      rows.add(z<0?'north':'south');
    }else if(yaw===-24){
      assert.equal(z,45.2);
      assert.ok(x<=-9||x>=6);
      rows.add('Maginnity angled');
    }else{
      assert.equal(yaw,90);
      assert.ok(z===33||z===-36);
      rows.add(z);
    }
  }
  assert.equal(rows.size,5);
});
