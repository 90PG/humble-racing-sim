import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import proj4 from 'proj4';

const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const T=new Function('window',read('src/vendor/three.js')+';return window.THREE')({});
const {build,rows,interchange,render,kelburn,buildKarori}=new Function('T','asset',read('src/js/world/170-props-kit.js')+'\n'+
  read('src/js/world/062-wellington-landmarks.js')+
  ';return {buildKarori:buildKaroriCollege,kelburn:WELLINGTON_KELBURN,build:buildWellingtonCampus,rows:WELLINGTON_CAMPUS,render:buildWellingtonLandmarks,interchange:WELLINGTON_SHOPS.find(s=>s.n==="Lambton Interchange")}')(T,(_,make)=>make());

test('Victoria campus meshes have finite facades, downhill footings and separate podiums',()=>{
  const root=new T.Group();
  build({root,toWorld:(x,z)=>({x,z,yaw:0}),terrain:(x,z)=>100+.23*x-.08*z});
  assert.equal(root.children.length,62);
  assert.equal(new Set(root.children.map(m=>m.name)).size,rows.length);
  for(const mesh of root.children){
    const g=mesh.geometry;
    g.computeBoundingBox();
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite),mesh.name);
    assert.ok(g.boundingBox.min.y<=-1&&g.boundingBox.max.y>=3,mesh.name);
  }
  const tower=root.getObjectByName('VUW · Rutherford House').geometry;
  const law=root.getObjectByName('VUW · Law School Lecture Theatres').geometry;
  assert.ok(Math.abs(tower.boundingBox.max.y-55.78)<.02);
  assert.ok(Math.abs(law.boundingBox.max.y-12.285)<.02);

  // Rotated Esri aerials at 5 px/m. Check separate roof outlines, so moving
  // the teaching wing cannot silently move the original high-rise with it.
  function survey(g,y,origin,corners){
    const pos=g.attributes.position,points=[];
    for(let i=0;i<pos.count;i++){
      if(Math.abs(pos.getY(i)-y)>.04)continue;
      points.push(new T.Vector3().fromBufferAttribute(pos,i).applyAxisAngle(new T.Vector3(0,1,0),-.639));
    }
    for(const [u,v] of corners){
      const error=Math.min(...points.map(p=>Math.hypot(p.x-(u-origin)/5,p.z-(v-origin)/5)));
      assert.ok(error<1.6,'Pipitea roof at '+y+' m, corner error '+error);
    }
  }
  survey(tower,48.32,300,[[216,185],[389,132],[427,256],[257,310]]);
  survey(tower,22.29,300,[[249,348],[473,249],[490,290],[268,405]]);
  survey(law,4.825,160,[[71,164],[115,87],[204,87],[247,164],[204,240],[115,240]]);
});

test('Each campus mask matches both the city pack and the detailed NZ footprint',()=>{
  const city=JSON.parse(gunzipSync(read('src/data/wellington.gz'))).buildings;
  const detail=Object.values(JSON.parse(gunzipSync(read('maps/nz-detail-wellington.gz'))).tiles).flatMap(t=>t[0]);
  const projection=proj4('+proj=utm +zone=60 +south +datum=WGS84',
    '+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m');
  for(const mark of kelburn.filter(m=>m.detailBlocks)){
    for(const [x,z] of mark.detailBlocks){
      const [east,north]=projection.forward([313781.06982+x,5427052.79588-z]);
      assert.equal(detail.filter(([u,v])=>Math.abs(u-east)<1.6&&Math.abs(v+north)<1.6).length,1,mark.n);
      assert.equal(city.filter(([u,v])=>Math.abs(u-x)<1.6&&Math.abs(v-z)<1.6).length,mark.blocks.length,mark.n);
    }
  }
  const masks=rows.map(([,name,,,,,point])=>[name,point]);
  for(const point of interchange.blocks)masks.push([interchange.n,point]);
  for(const [name,[x,z]] of masks){
    assert.ok(city.some(([u,v])=>u===x&&v===z),name);
    const [east,north]=projection.forward([313781.06982+x,5427052.79588-z]);
    assert.ok(detail.some(([u,v])=>Math.abs(u-east)<1.6&&Math.abs(v+north)<1.6),name);
  }
});

test('Kelburn Parade sees Ngā Mokopuna in front of the retained wharenui',()=>{
  const {render,marks}=new Function('T','asset',read('src/js/world/170-props-kit.js')+'\n'+
    read('src/js/world/062-wellington-landmarks.js')+
    ';return {render:buildWellingtonLandmarks,marks:WELLINGTON_MARAE}')(T,(_,make)=>make());
  const projection=proj4('+proj=utm +zone=60 +south +datum=WGS84',
    '+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m');
  function toWorld(u,v){
    const [x,n]=projection.forward([313781.06982+u,5427052.79588-v]);
    return {x,z:-n,yaw:-.0483};
  }
  const root=new T.Group();
  render({root,campus:true,toWorld,terrain:()=>98});
  root.updateMatrixWorld(true);
  assert.ok(root.getObjectByName('VUW · Karori (former campus)'));
  const [front,hall]=marks.map(m=>root.getObjectByName(m.n));
  const ray=new T.Raycaster(new T.Vector3(164579,101,-21613),
    new T.Vector3(-.92,0,-.39).normalize());
  const hit=ray.intersectObjects([front,hall])[0];
  assert.equal(hit.object,front);
  assert.ok(hit.distance>5&&hit.distance<16);
  const {roads,buildings}=JSON.parse(gunzipSync(read('src/data/wellington.gz')));
  assert.ok(buildings.some(([x,z])=>x===-732&&z===272));
  const route=roads.find(r=>r[0]===828764767);
  const points=route[7];
  front.geometry.computeBoundingBox();
  const bounds=front.geometry.boundingBox;
  for(let i=0;i<points.length;i+=4){
    const {x,z}=toWorld(points[i],points[i+1]);
    const local=front.worldToLocal(new T.Vector3(x,points[i+2],z));
    assert.ok(local.z-bounds.max.z>route[2]/2,'canopy clears both travel lanes');
  }
  assert.ok(bounds.max.y>14&&bounds.max.y<16);
  assert.ok(hall.position.distanceTo(front.position)>20);
});

test('Kelburn has pitched roofs, clear road space below the bridge and an open shelter',()=>{
  const {render,marks}=new Function('T','asset',read('src/js/world/170-props-kit.js')+'\n'+
    read('src/js/world/062-wellington-landmarks.js')+
    ';return {render:buildWellingtonLandmarks,marks:WELLINGTON_KELBURN}')(T,(_,make)=>make());
  const root=new T.Group();
  render({root,campus:true,toWorld:(x,z)=>({x,z,yaw:0}),terrain:()=>0});
  root.updateMatrixWorld(true);
  const houses=marks.filter(m=>m.detailBlocks);
  assert.equal(houses.length,16);
  const peaks=houses.filter(m=>m.x===-750).map(m=>{
    const bounds=new T.Box3().setFromObject(root.getObjectByName(m.n));
    assert.ok(bounds.max.x< -743);
    return Math.round(bounds.max.y*10);
  });
  assert.deepEqual(peaks,[1227,1218,1203,1193]);
  const [bridge,,shelter]=marks.map(m=>root.getObjectByName(m.n));
  assert.ok(new T.Box3().setFromObject(bridge).min.y>5.5);
  const ray=new T.Raycaster(shelter.position.clone(),new T.Vector3(0,1,0));
  assert.ok(ray.intersectObject(shelter)[0].distance>3);
  const home=root.getObjectByName('VUW · KP10');
  assert.ok(new T.Box3().setFromObject(home).max.y>rows.find(r=>r[1]==='KP10')[4]*3.05+1);
});

test('Pipitea bus platforms leave the centre of the loop and the street clear',()=>{
  const root=new T.Group();
  render({root,shops:[interchange],toWorld:(x,z)=>({x,z,yaw:0}),terrain:()=>0});
  const stop=root.getObjectByName(interchange.n);
  stop.geometry.computeBoundingBox();
  assert.ok(stop.geometry.boundingBox.max.y<7);
  stop.updateMatrixWorld();
  // Two bus lanes flanking the central passenger island in survey coordinates.
  for(const z of [-21,-9])for(let x=-8;x<=15;x+=2){
    const origin=stop.localToWorld(new T.Vector3(x,8,z));
    const ray=new T.Raycaster(origin,new T.Vector3(0,-1,0));
    assert.equal(ray.intersectObject(stop).length,0);
  }
});

test('Kelburn Parade rooftop plant follows the street datum on a slope',()=>{
  const root=new T.Group(),terrain=(x,z)=>94+.09*(z-245)-.04*(x+677);
  build({root,toWorld:(x,z)=>({x,z,yaw:0}),terrain});
  for(const [name,x,z,peak] of [
    ['New Kirk Building',-677,245,31.9],
    ['Easterfield Building',-692,307,34],
    ['Maclaurin Building',-717,355,12.7],
    ['Te Toki A Rata Building',-728,390,16.2]
  ]){
    const bounds=new T.Box3().setFromObject(root.getObjectByName('VUW · '+name));
    assert.ok(Math.abs(bounds.max.y-terrain(x,z)-peak)<.03,name);
  }
});

test('former Karori campus retains three surveyed roof profiles and a clear Donald Street',()=>{
  const root=new T.Group(),lotBeds=[];
  const toWorld=(x,z)=>({x,z,yaw:0});
  buildKarori({root,toWorld,lotBeds,yardSurface:(x,z)=>177+.08*(x+2810)});
  root.updateMatrixWorld(true);
  const site=root.children[0],down=new T.Vector3(0,-1,0);
  for(const mesh of site.children){
    mesh.geometry.computeBoundingBox();
    const {min,max}=mesh.geometry.boundingBox;
    assert.ok(min.x>=-45&&max.x<=46&&min.z>=-57&&max.z<32,mesh.name);
    for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite),mesh.name);
  }
  function hit(x,z){
    return new T.Raycaster(site.localToWorld(new T.Vector3(x,30,z)),down).intersectObject(site,true)[0];
  }
  for(const [name,x,z,level] of [
    ['Allen Ward VC Hall',26,4,184.9],['Allen Ward VC Hall',39,4,186.1],
    ['Tennant Block',8,-31,181.2],['Tennant Block',20,-31,182.3],
    ['Oldershaw · Octagon',-28,-48,180.9]
  ]){
    const ray=hit(x,z);
    assert.equal(ray.object.name,name);
    assert.ok(Math.abs(ray.point.y-level)<.25,name+' '+ray.point.y);
  }
  assert.equal(hit(-42,6),undefined);
  assert.equal(lotBeds.length,1);
  assert.equal(lotBeds[0].clearTree(site.position.x,site.position.z),false);
  const {roads,names}=JSON.parse(gunzipSync(read('src/data/wellington.gz')));
  let samples=0;
  for(const road of roads.filter(r=>names[r[1]]==='Donald Street')){
    const points=road[7];
    for(let i=0;i<points.length;i+=4){
      const v=site.worldToLocal(new T.Vector3(points[i],points[i+2],points[i+1]));
      if(v.z< -55||v.z>15)continue;
      samples++;
      assert.equal(hit(v.x-road[2]/2,v.z),undefined,'obstructed lane at '+v.z);
    }
  }
  assert.ok(samples>1);
});
