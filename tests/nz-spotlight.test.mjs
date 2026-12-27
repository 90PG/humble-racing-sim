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
