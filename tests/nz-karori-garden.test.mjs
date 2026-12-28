import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {build,marks}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {build:buildKaroriGarden,marks:WELLINGTON_LANDMARKS.concat(WELLINGTON_SHOPS)}')(T,(_,make)=>make());

test('Karori garden follows the road grade without a map landmark',()=>{
  const root=new T.Group(),lotBeds=[];
  const toWorld=(x,z)=>{
    assert.ok(Math.hypot(x+1984.68,z+960.08)<.1);
    return {x:163357,z:-22937,yaw:-.066};
  };
  build({root,toWorld,lotBeds,yardSurface:(x,z)=>136.7-.01*(z+22937)});
  root.updateMatrixWorld(true);
  const site=root.children[0];
  assert.ok(!marks.some(m=>m.n===site.name||Math.hypot(m.x+1984.68,m.z+960.08)<5));
  const [bed]=lotBeds;
  assert.equal(bed.clearTree(163357,-22937),true);
  assert.equal(bed.clearTree(163348,-22937),false);
  const at=(x,z)=>new T.Raycaster(site.localToWorld(new T.Vector3(x,10,z)),new T.Vector3(0,-1,0))
    .intersectObject(site,true)[0]?.point.y;
  for(const z of [-32,-22,0,21,32])assert.ok(Math.abs(at(0,z)-(136.7-.01*z))<.05);
  assert.ok(at(7.615,0)>137);
  const raw=new Float32Array([0,138,0,0,138,2,2,138,0]);
  const visible=bed(163356,-22938,2,raw,[0,1,2]);
  assert.ok(visible[1]<at(0,0)-.024);
  assert.equal(raw[1],138);
});

test('garden edges descend into the hillside without lowering the road or cutting their own toes',()=>{
  const root=new T.Group(),lotBeds=[];
  const terrain=(x,z)=>136.7-.01*z-.38*Math.max(0,x-7);
  build({root,toWorld:()=>({x:0,z:0,yaw:-.066}),lotBeds,yardSurface:terrain});
  root.updateMatrixWorld(true);
  const site=root.children[0];
  const height=(x,z)=>new T.Raycaster(new T.Vector3(x,150,z),new T.Vector3(0,-1,0))
    .intersectObject(site,true)[0]?.point.y;
  for(const [x,z] of [[9.88,0],[-6.49,10],[.44,39.15],[-6,-42.15],[1.92,38.5]]){
    const y=height(x,z);
    assert.ok(Number.isFinite(y)&&y<terrain(x,z),String([x,z,y]));
    const raw=new Float32Array([0,140,0,0,140,.05,.05,140,0]);
    const cut=lotBeds[0](x,z,.05,raw,[0,1,2]);
    assert.deepEqual(cut??raw,raw);
  }
  assert.equal(height(-7,0),undefined);
  assert.equal(height(-5.7,37),undefined);
  assert.ok(height(-6.45,-38)<height(-6.1,-38));
  assert.ok(height(-6.45,0)<height(-6.1,0));
});
