import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import proj4 from 'proj4';

const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const T=new Function('window',read('src/vendor/three.js')+';return window.THREE')({});
const {build,rows}=new Function('T','asset',read('src/js/world/170-props-kit.js')+'\n'+
  read('src/js/world/062-wellington-landmarks.js')+
  ';return {build:buildWellingtonCampus,rows:WELLINGTON_CAMPUS}')(T,(_,make)=>make());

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
  assert.ok(Math.abs(tower.boundingBox.max.y-48.32)<.01);
  assert.ok(tower.attributes.position.array.includes(12));
});

test('Each campus mask matches both the city pack and the detailed NZ footprint',()=>{
  const city=JSON.parse(gunzipSync(read('src/data/wellington.gz'))).buildings;
  const detail=Object.values(JSON.parse(gunzipSync(read('maps/nz-detail-wellington.gz'))).tiles).flatMap(t=>t[0]);
  const projection=proj4('+proj=utm +zone=60 +south +datum=WGS84',
    '+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m');
  for(const [,name,,,,,[x,z]] of rows){
    assert.ok(city.some(([u,v])=>u===x&&v===z),name);
    const [east,north]=projection.forward([313781.06982+x,5427052.79588-z]);
    assert.ok(detail.some(([u,v])=>Math.abs(u-east)<1.6&&Math.abs(v+north)<1.6),name);
  }
});
