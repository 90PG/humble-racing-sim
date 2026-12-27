import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {build,marks}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {build:buildWellingtonLandmarks,marks:WELLINGTON_SHOPS.concat(WELLINGTON_LANDMARKS)}')(T,(_,make)=>make());
const map=JSON.parse(gunzipSync(read('data/wellington.gz')));
const root=new T.Group(),names=['惠灵顿区域医院','Te Wao Nui 儿童医院','Grace Neill Block'];
build({root,shops:marks.filter(s=>s.n===names[2]),terrain:()=>18,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);
const campus=names.map(n=>root.getObjectByName(n));
test('Newtown hospital replaces nine surveyed footprints and steps up to the two roof pads',()=>{
  const keys=marks.filter(m=>names.includes(m.n)).flatMap(m=>m.blocks);
  assert.equal(new Set(keys.map(String)).size,9);
  for(const [x,z] of keys)assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
  for(const [i,x,z,h] of [[0,1,-41,33],[0,58,91,49],[1,24,0,15],[2,1,0,47]]){
    const mesh=campus[i],eye=mesh.localToWorld(new T.Vector3(x,80,z));
    const ray=new T.Raycaster(eye,new T.Vector3(0,-1,0));
    assert.ok(Math.abs(ray.intersectObject(mesh,false)[0].point.y-mesh.position.y-h)<1);
  }
});

test('Hospital drop-offs, roundabouts and Riddiford frontage have vehicle clearance',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0),0,3.2);
  let samples=0;
  for(const [,,,,,,,p] of map.roads)for(let j=4;j<p.length;j+=4){
    if(p[j]<180||p[j]>410||p[j+1]<2300||p[j+1]>2660)continue;
    const dx=p[j]-p[j-4],dz=p[j+1]-p[j-3],len=Math.hypot(dx,dz);
    for(let t=0;t<len;t+=2)for(const side of [-1,0,1]){
      const x=p[j-4]+(dx*t+side*dz)/len,z=p[j-3]+(dz*t-side*dx)/len;
      if(x<200||x>385||z<2320||z>2620)continue;
      ray.ray.origin.set(x,p[j-2]+(p[j+2]-p[j-2])*t/len+.45,z);
      assert.equal(ray.intersectObjects(campus,false).length,0,'lane at '+[x,z]);
      samples++;
    }
  }
  assert.ok(samples>900);
});

test('Te Wao Nui bridge reaches the main podium above the driveway',()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(let z=15;z<=64;z++){
    ray.ray.origin.copy(campus[1].localToWorld(new T.Vector3(36,35,z)));
    const hit=ray.intersectObjects(campus,false)[0];
    assert.ok(hit&&hit.point.y>=27,'bridge at '+z);
    if(z===64)assert.equal(hit.object.name,names[0]);
  }
});
