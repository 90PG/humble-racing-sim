import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {marks,shops,build}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {marks:WELLINGTON_LANDMARKS,shops:WELLINGTON_SHOPS,build:buildWellingtonLandmarks}')(T,(_,make)=>make());
const map=JSON.parse(gunzipSync(read('data/wellington.gz')));
const hive=marks.find(m=>m.n==='蜂巢大厦');
const sites=marks.filter(m=>['新西兰上诉法院','新西兰国家图书馆'].includes(m.n));
const root=new T.Group();
build({root,terrain:()=>0,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);

test('Parliament precinct meshes replace the mapped footprints',()=>{
  assert.equal(sites.length,2);
  for(const m of [hive,...sites]){
    for(const [x,z] of m.blocks)assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
    const mesh=root.getObjectByName(m.n);
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  }
});

test('Beehive western offices, flagstaff and double-height arcade',()=>{
  const mesh=root.getObjectByName(hive.n);
  const bounds=new T.Box3().setFromObject(mesh);
  assert.ok(hive.blocks.some(([x,z])=>x===-37&&z===-896));
  assert.equal(bounds.min.x,-43.5);
  assert.equal(bounds.max.y,72);
  for(let i=0;i<30;i++){
    // Shoot inwards under the overhang, alternating piers and open bays.
    for(const offset of [0,.5]){
      const a=(i+offset)*Math.PI/15;
      const p=new T.Vector3(hive.x+28*Math.sin(a),10,hive.z+28*Math.cos(a));
      const hit=new T.Raycaster(p,new T.Vector3(-Math.sin(a),0,-Math.cos(a))).intersectObject(mesh,false)[0];
      assert.ok(hit);
      assert.ok(offset?hit.distance>4:hit.distance<2);
    }
  }
});

test('Te Puna link spans Guthrie Street with overhead clearance',()=>{
  const mesh=root.getObjectByName('新西兰国家图书馆');
  for(const x of [197,198.7,200.4]){
    const ray=new T.Raycaster(new T.Vector3(x,12.4,-1096),new T.Vector3(0,1,0));
    const hit=ray.intersectObject(mesh,false)[0];
    assert.ok(hit?.distance>7&&hit.distance<9);
  }
});

test('each precinct landmark has one pin and an approach on its frontage road',()=>{
  for(const m of [hive,...sites]){
    assert.equal([...marks,...shops].filter(p=>p.n===m.n).length,1);
    const street=m===hive?'Bowen Street':'Molesworth Street';
    let distance=Infinity;
    for(const [,name,,,,,,points] of map.roads){
      if(map.names[name]!==street)continue;
      for(let i=4;i<points.length;i+=4){
        const x=points[i-4],z=points[i-3],dx=points[i]-x,dz=points[i+1]-z;
        const u=m.driveX-x,v=m.driveZ-z;
        const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)));
        distance=Math.min(distance,Math.hypot(u-t*dx,v-t*dz));
      }
    }
    assert.ok(distance<.1,m.n+' '+distance);
  }
});

test('neighbouring buildings preserve the gaps on both sides of Aitken Street',()=>{
  const names=['Kate Sheppard Apartments and Backbencher','Justice Centre','New Zealand Rugby House','St Paul’s Square'];
  const neighbours=shops.filter(m=>names.includes(m.n));
  const precinct=new T.Group();
  build({root:precinct,shops:neighbours,terrain:()=>0,toWorld:(x,z)=>({x,z,yaw:0})});
  precinct.updateMatrixWorld(true);
  const bounds=names.map(name=>{
    const m=neighbours.find(s=>s.n===name),mesh=precinct.getObjectByName(name);
    for(const [x,z] of m.blocks){
      assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
      assert.equal([...marks,...shops].filter(s=>s.blocks?.some(([u,v])=>u===x&&v===z)).length,1);
    }
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    return new T.Box3().setFromObject(mesh);
  });
  const [apartments,justice,rugby,tower]=bounds;
  const court=new T.Box3().setFromObject(root.getObjectByName('新西兰上诉法院'));
  assert.ok(apartments.min.z>court.max.z+3&&apartments.max.z< -978);
  assert.ok(justice.min.x>court.max.x+18&&justice.min.z> -1057&&justice.max.z< -978);
  for(const block of [rugby,tower])assert.ok(block.max.z< -1144&&block.min.z> -1223);
});

test('Justice Centre keeps the inn clear and St Paul’s Square has a walkable entrance',()=>{
  const justice=shops.find(m=>m.n==='Justice Centre'),square=shops.find(m=>m.n==='St Paul’s Square');
  const group=new T.Group();
  build({root:group,shops:[justice,square],terrain:()=>0,toWorld:(x,z)=>({x,z,yaw:0})});
  group.updateMatrixWorld(true);
  const up=(mesh,x,y,z)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,1,0))
    .intersectObject(mesh,false)[0]?.distance??Infinity;
  const wing=group.getObjectByName(justice.n);
  assert.ok(justice.blocks.some(([x,z])=>x===259&&z===-1042));
  // The inn is a separate 20 × 15 m building, centred on (263,-988).
  for(const x of [253,263,273])for(const z of [-995.5,-988,-980.5])
    assert.equal(up(wing,x,0,z),Infinity);
  const entrance=group.getObjectByName(square.n);
  for(const z of [-44.9,-43,-42,-41]){
    const p=entrance.localToWorld(new T.Vector3(-1.5,3.08,z));
    const clearance=up(entrance,p.x,p.y,p.z);
    assert.ok(clearance>3&&clearance<4);
  }
});

test('Te Rua meets the library bridge and the Thistle Inn fits beside the Justice Centre',()=>{
  const names=['Te Rua Archives New Zealand','The Thistle Inn','Justice Centre'];
  const nearby=shops.filter(s=>names.includes(s.n));
  const group=new T.Group();
  build({root:group,shops:nearby,terrain:()=>0,toWorld:(x,z)=>({x,z,yaw:0})});
  group.updateMatrixWorld(true);
  const [archive,inn,justice]=names.map(n=>group.getObjectByName(n));
  for(const mesh of [archive,inn]){
    const site=nearby.find(s=>s.n===mesh.name);
    assert.ok(map.buildings.some(([x,z])=>site.x===x&&site.z===z));
    assert.deepEqual(site.blocks,[[site.x,site.z]]);
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  }
  const library=group.getObjectByName('新西兰国家图书馆');
  const underside=(mesh,x,z)=>new T.Raycaster(new T.Vector3(x,12.4,z),new T.Vector3(0,1,0))
    .intersectObject(mesh,false)[0]?.distance??Infinity;
  for(const z of [-1099,-1096,-1093]){
    assert.ok(underside(library,203.25,z)<9&&underside(archive,203.25,z)<9);
    assert.equal(underside(archive,200.4,z),Infinity);
  }
  const a=new T.Box3().setFromObject(archive),b=new T.Box3().setFromObject(inn);
  assert.ok(a.max.z< -1068&&a.max.x<275);
  assert.ok(b.max.z< -978&&b.max.x<274);
  for(const x of [254,263,272])for(const z of [-995,-988,-981]){
    assert.equal(underside(justice,x,z),Infinity);
  }
  // The raised pavement extends beyond the walls. Sample the pitched roof
  // and lower courtyard roof independently from above.
  const height=x=>30-new T.Raycaster(new T.Vector3(x,30,-988),new T.Vector3(0,-1,0))
    .intersectObject(inn,false)[0].distance;
  assert.ok(height(265)>17&&height(265)<19);
  assert.ok(height(257)>11&&height(257)<13);
});
