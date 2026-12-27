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
const names=['147 Lambton Quay','Petherick Tower','Public Trust Building',
  'State Insurance Building','Departmental Building','NTT Tower','Midland Park'];
const sites=shops.filter(s=>names.includes(s.n));
const root=new T.Group();
build({root,shops:sites,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);
test('Lambton Quay buildings replace only existing, uniquely assigned blocks',()=>{
  assert.equal(sites.length,names.length);
  for(const s of sites){
    for(const [x,z] of s.blocks){
      assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
      assert.equal([...shops,...marks].filter(m=>m.blocks?.some(([a,b])=>a===x&&b===z)).length,1);
    }
    root.getObjectByName(s.n).traverse(m=>{
      for(const attr of Object.values(m.geometry?.attributes??{}))assert.ok(attr.array.every(Number.isFinite));
    });
  }
});

test('Lambton Quay roof levels and Stout Street wing follow the LINZ surface',()=>{
  for(const [i,height] of [63,47,32.39,46,39.1,88].entries()){
    const geo=root.getObjectByName(names[i]).geometry;
    geo.computeBoundingBox();
    assert.ok(Math.abs(geo.boundingBox.max.y-height)<.2);
    if(i===2){
      assert.ok(geo.boundingBox.min.z < -21);
      assert.ok(geo.boundingBox.max.z < 7);
      assert.ok(geo.boundingBox.max.x > 26);
    }
  }
});

test('Esri roof control points match the city grid to within 1.5 m',()=>{
  // Orthophoto crop starts at (-45,-645), 5 px/m. Compare the actual roof
  // vertices after rotation so a shifted podium cannot drag the tower with it.
  function check(index,y,pixels){
    const mesh=root.getObjectByName(names[index]),pos=mesh.geometry.attributes.position;
    const points=[];
    for(let i=0;i<pos.count;i++){
      if(Math.abs(pos.getY(i)-y)>.05)continue;
      points.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld));
    }
    for(const [u,v] of pixels){
      const error=Math.min(...points.map(p=>Math.hypot(p.x+45-u/5,p.z+645-v/5)));
      assert.ok(error<1.5,names[index]+' roof error '+error);
    }
  }
  check(0,56,[[224,507],[316,542],[283,649],[182,615]]);
  check(1,39,[[369,558],[448,588],[397,713],[317,684]]);
  check(2,32.39,[[147,241]]);
});

test('Stout frontages, park amenities and NTT podium clear the mapped carriageways',()=>{
  const edges=[];
  for(const road of map.roads){
    const p=road.at(-1);
    for(let i=4;i<p.length;i+=4){
      const x=p[i-4],z=p[i-3],dx=p[i]-x,dz=p[i+1]-z;
      if(Math.abs(x)>130||Math.abs(z+525)>140||!(dx||dz))continue;
      edges.push({x,z,dx,dz,r:road[2]/2});
    }
  }
  assert.ok(edges.length>0);
  for(const name of names.slice(3)){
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

test('Stout Street roof returns, NTT crown and park fountain align with the aerial survey',()=>{
  // 5 px/m World Imagery crops. Roof edges can lean away from the street
  // baseline, so check the footprint and the upper roof separately.
  function near(name,y,x,z,tolerance){
    const mesh=root.getObjectByName(name),p=mesh.geometry.attributes.position;
    let distance=Infinity;
    for(let i=0;i<p.count;i++){
      if(Math.abs(p.getY(i)-y)>.25)continue;
      const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
      distance=Math.min(distance,Math.hypot(v.x-x,v.z-z));
    }
    assert.ok(distance<tolerance,name+' survey residual '+distance);
  }
  near('State Insurance Building',40,-14,-557,2);
  near('State Insurance Building',40,8,-545,2);
  near('Departmental Building',27,4,-582,2);
  near('Departmental Building',27,52,-617,2);
  near('NTT Tower',88,35,-456,1.5);
  near('Midland Park',.97,10.56,-467.77,2);
  assert.ok(root.getObjectByName('Midland Park footpath'));
});

test('State Insurance meets the 147 podium but leaves the upper return exposed',()=>{
  const state=root.getObjectByName('State Insurance Building');
  const podium=root.getObjectByName('147 Lambton Quay');
  const pos=state.geometry.attributes.position;
  const local=new T.Matrix4().copy(podium.matrixWorld).invert().multiply(state.matrixWorld);
  const seam=[];
  for(let i=0;i<pos.count;i++){
    const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(local);
    if(Math.abs(v.y-14)<.15&&Math.abs(v.z+28)<.06)seam.push(v.x);
    if(v.y>16&&v.x>=0&&v.x<10)assert.ok(v.z < -27);
  }
  assert.ok(Math.min(...seam)<-12.9&&Math.max(...seam)>10);
});
