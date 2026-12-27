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
const names=['147 Lambton Quay','Petherick Tower','Public Trust Building'];
const sites=shops.filter(s=>names.includes(s.n));
const root=new T.Group();
build({root,shops:sites,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);
test('Lambton Quay buildings replace only existing, uniquely assigned blocks',()=>{
  assert.equal(sites.length,3);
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
  for(const [i,height] of [63,47,32.39].entries()){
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
