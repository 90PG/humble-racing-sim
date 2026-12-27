import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {build,shops}=new Function('T','asset',read('js/world/170-props-kit.js')+
  read('js/world/062-wellington-landmarks.js')+
  ';return {build:buildWellingtonLandmarks,shops:WELLINGTON_SHOPS}')(T,(_,make)=>make());

test('Cable car joins the terminals, clears Everton Terrace and recesses only the visible lane',()=>{
  const root=new T.Group(),lotBeds=[];
  const terrain=x=>x<-700?121:x<-350?53:2.2;
  build({root,shops,lotBeds,terrain,toWorld:(x,z)=>({x,z,yaw:0}),landmarkTerrain:{support(){}}});
  root.updateMatrixWorld();
  const track=root.getObjectByName('Wellington Cable Car · Kelburn – Lambton');
  const lower=root.getObjectByName('Lambton Cable Car Station');
  assert.ok(track.geometry.attributes.position.array.every(Number.isFinite));
  assert.equal(lower.position.y,2.2);
  const bounds=new T.Box3().setFromObject(track);
  assert.ok(bounds.intersectsBox(new T.Box3().setFromObject(lower)));
  assert.ok(bounds.intersectsBox(new T.Box3().setFromObject(root.getObjectByName('惠灵顿缆车顶站'))));
  const ray=new T.Raycaster(new T.Vector3(-407,52.5,-181),new T.Vector3(0,1,0));
  const hit=ray.intersectObject(track)[0];
  assert.ok(hit.distance>4.5&&hit.distance<9);
  const ground=new Float32Array([0,6,0,0,6,2,2,6,0]);
  let rendered=ground;
  for(const bed of lotBeds)rendered=bed(-105,-249,160,rendered,[0,1,2])??rendered;
  assert.ok(rendered[1]<2.34);
  assert.equal(ground[1],6);
});
