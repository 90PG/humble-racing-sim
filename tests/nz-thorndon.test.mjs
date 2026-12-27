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
const names=['New World Thorndon','Thorndon Pool','High Commission of India'];
const sites=shops.filter(s=>names.includes(s.n));
const root=new T.Group();
build({root,shops:sites,terrain:()=>18.35,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);
test('Thorndon lots replace only existing, uniquely assigned blocks',()=>{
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
test('Thorndon pool has a continuous 30m water surface along Murphy Street',()=>{
  const pool=root.getObjectByName(names[1]);
  for(const z of [-14.95,0,14.95]){
    const start=pool.localToWorld(new T.Vector3(1,5,z));
    const hit=new T.Raycaster(start,new T.Vector3(0,-1,0)).intersectObject(pool,false)[0];
    assert.ok(Math.abs(hit.distance-4.93)<.001);
  }
});
test('Pipitea and Little Pipitea stay clear of the mission and supermarket parking',()=>{
  const store=root.getObjectByName(names[0]),mission=root.getObjectByName(names[2]);
  assert.ok(new T.Box3().setFromObject(store).max.z< -1283);
  const bounds=new T.Box3().setFromObject(mission);
  assert.ok(bounds.min.z> -1279&&bounds.max.z< -1232);
  const lot=sites.find(s=>s.n===store.name).lot;
  for(const [,,x,z] of lot.cars())assert.ok(lot.clear(x,z));
});
