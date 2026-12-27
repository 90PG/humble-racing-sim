import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {build,shops}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {build:buildWellingtonLandmarks,shops:WELLINGTON_SHOPS}')(T,(_,make)=>make());
const map=JSON.parse(gunzipSync(read('data/wellington.gz')));
const names=['Te Matapihi – Wellington Central Library','City Gallery Wellington',
  'Wellington Town Hall','Te Ngākau Civic Square','Capital E – City to Sea Bridge'];
const root=new T.Group();
const precinct=shops.filter(s=>names.includes(s.n));
build({root,shops:precinct,terrain:()=>1.5,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);
const bridge=root.getObjectByName(names[4]);
function overhead(mesh,x,y,z){
  const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,1,0));
  return ray.intersectObject(mesh,false)[0]?.distance??Infinity;
}

test('Civic Square replaces the five city blocks with finite merged geometry',()=>{
  assert.equal(precinct.length,5);
  for(const site of precinct){
    const mesh=root.getObjectByName(site.n);
    assert.equal(mesh.position.y,site.datumY);
    for(const [x,z] of site.blocks)assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z),site.n);
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),site.n);
  }
});

test('both Jervois Quay carriageways pass under the bridge clear of frames and braces',()=>{
  const ways=new Set();
  for(const [id,name,width,,,,,p] of map.roads){
    if(map.names[name]!=='Jervois Quay')continue;
    for(let i=4;i<p.length;i+=4){
      const [x,z,y,u,v,h]=[p[i-4],p[i-3],p[i-2],p[i],p[i+1],p[i+2]];
      const len=Math.hypot(u-x,v-z);
      for(let station=243;station<=255;station++){
        const t=(station-z)/(v-z);
        if(!(t>=0&&t<=1))continue;
        ways.add(id);
        for(let j=-5;j<=5;j++){
          const d=width*j/10;
          const gap=overhead(bridge,x+t*(u-x)+d*(v-z)/len,y+t*(h-y),station-d*(u-x)/len);
          assert.ok(gap>5&&gap<7,'way '+id+' z='+station+' lateral='+d+' gap='+gap);
        }
      }
    }
  }
  assert.equal(ways.size,2);
});

test('the plaza stair reaches Capital E and the deck continues to the lagoon landing',()=>{
  const ray=new T.Raycaster();
  let last=3.45;
  for(let i=0;i<=338;i++){
    const p=bridge.localToWorld(new T.Vector3(-62.4+i*.25,8,1.5));
    ray.set(p,new T.Vector3(0,-1,0));
    const y=ray.intersectObject(bridge,false)[0]?.point.y;
    assert.ok(Math.abs(y-last)<.22,'step '+i+' from '+last+' to '+y);
    last=y;
  }
  assert.ok(Math.abs(last-8.2)<.05);
});

test('Jervois footpaths flank the carriageways and the bridge deck excludes procedural trees',()=>{
  const walk=bridge.getObjectByName(bridge.name+' footpath');
  const p=walk.geometry.attributes.position;
  const sides=new Set();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i);
    sides.add(Math.sign(x));
    assert.ok(Math.abs(x)>12.25&&Math.abs(x)<15.13);
  }
  assert.equal(sides.size,2);
  const {clearTree}=precinct.find(m=>m.n===bridge.name);
  assert.ok(clearTree(-17,-10)&&clearTree(0,0));
  assert.ok(!clearTree(-70,0)&&!clearTree(0,43));
});

test('Frank Kitts Park clears trees locally and leaves Jervois Quay open',()=>{
  const park=shops.find(s=>s.n==='Frank Kitts Park'),scene=new T.Group(),lotBeds=[];
  build({root:scene,shops:[park],terrain:()=>1.55,toWorld:(x,z)=>({x,z,yaw:0}),lotBeds});
  scene.updateMatrixWorld(true);
  const bed=lotBeds.find(b=>b.clearTree?.(park.x,park.z));
  assert.ok(bed);
  assert.equal(bed.clearTree(park.x-60,park.z),false);
  const mesh=scene.getObjectByName(park.n),p=mesh.geometry.attributes.position;
  const v=new T.Vector3(),near=new T.Vector3(),lanes=[];
  for(const [,name,width,,,,,points] of map.roads){
    if(map.names[name]!=='Jervois Quay')continue;
    const point=i=>new T.Vector3(points[i],0,points[i+1]);
    for(let i=4;i<points.length;i+=4)
      lanes.push([new T.Line3(point(i-4),point(i)),width/2]);
  }
  assert.ok(lanes.length);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
    assert.ok(Number.isFinite(v.lengthSq()));
    if(v.y>6)continue;
    v.y=0;
    for(const [line,r] of lanes){
      line.closestPointToPoint(v,true,near);
      assert.ok(v.distanceTo(near)>r);
    }
  }
});
