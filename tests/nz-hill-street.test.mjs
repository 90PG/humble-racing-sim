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
const schools=shops.filter(m=>['Sacred Heart Cathedral School',"St Mary's College Wellington"].includes(m.n));
const root=new T.Group();
build({root,shops:schools,terrain:()=>0,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);
const church=root.getObjectByName('圣心主教座堂');
const college=root.getObjectByName("St Mary's College Wellington");
const primary=root.getObjectByName('Sacred Heart Cathedral School');
const up=(mesh,x,y,z)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,1,0))
  .intersectObject(mesh,false)[0]?.distance??Infinity;

test('Hill Street buildings have finite geometry and unique campus replacements',()=>{
  assert.equal(schools.length,2);
  for(const s of schools)for(const [x,z] of s.blocks){
    assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
    assert.equal([...shops,...marks].filter(m=>m.blocks?.some(([a,b])=>a===x&&b===z)).length,1);
  }
  for(const mesh of [church,primary,college])
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
});

test('six east portico columns flank open bays and the pediment stays above the steps',()=>{
  const bounds=new T.Box3().setFromObject(church);
  assert.ok(bounds.min.x> -101.3&&bounds.max.x< -60&&bounds.max.z< -1071);
  for(let i=0;i<6;i++){
    const z=-1087.65+i*2.4;
    assert.ok(up(church,-62.82,33.9,z)<8.8);
    if(i<5)assert.ok(up(church,-62.82,33.9,z+1.2)>8.9);
  }
});

test('college bridge spans an open court and campus meshes clear adjoining roads',()=>{
  const headroom=up(college,-51,31.9,-1220);
  assert.ok(headroom>3&&headroom<3.5);
  const roads=new Set(['Hill Street','Hawkestone Street','Guildford Terrace','Eccleston Hill']);
  const meshes=[church,primary,college];
  const boxes=meshes.map(m=>new T.Box3().setFromObject(m));
  const seen=new Set();
  for(const [,name,width,,,,,p] of map.roads){
    if(!roads.has(map.names[name]))continue;
    for(let i=4;i<p.length;i+=4){
      const dx=p[i]-p[i-4],dz=p[i+1]-p[i-3],len=Math.hypot(dx,dz);
      for(let j=0;j<len;j+=1.5){
        const x=p[i-4]+j*dx/len,z=p[i-3]+j*dz/len;
        if(x< -130||x>35||z< -1300||z> -1060)continue;
        seen.add(map.names[name]);
        for(const offset of [-width/2,0,width/2]){
          const a=x+offset*dz/len,b=z-offset*dx/len;
          for(const [k,box] of boxes.entries()){
            if(a<box.min.x||a>box.max.x||b<box.min.z||b>box.max.z)continue;
            assert.equal(up(meshes[k],a,0,b),Infinity,map.names[name]);
          }
        }
      }
    }
  }
  assert.deepEqual(seen,roads);
});

test('the school playing surface clears the high west edge of the surveyed court',()=>{
  for(const [x,z,y] of [[-87,-1144,35.2],[-78,-1140,35],[-68,-1136,34.8]]){
    const hit=new T.Raycaster(new T.Vector3(x,37,z),new T.Vector3(0,-1,0)).intersectObject(primary,false)[0];
    assert.ok(hit&&hit.point.y>y&&hit.point.y<y+1);
  }
});
