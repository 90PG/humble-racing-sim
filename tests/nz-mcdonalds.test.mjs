import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {shops,build}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {shops:WELLINGTON_SHOPS,build:buildWellingtonLandmarks}')(T,(_,make)=>make());
const map=JSON.parse(gunzipSync(read('data/wellington.gz')));
const sites=shops.filter(s=>s.signs?.some(sign=>sign.text==='McDonald’s'));
const root=new T.Group();
build({root,shops:sites,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);

test('Wellington McDonald’s frontages have distinct mapped footprints',()=>{
  assert.equal(sites.length,7);
  for(const site of sites){
    for(const [x,z] of site.blocks){
      assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
      assert.equal(shops.filter(m=>m.blocks?.some(([a,b])=>a===x&&b===z)).length,1);
    }
    const mesh=root.getObjectByName(site.n);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite),site.n);
    const {x,y,z,yaw}=site.signs.find(s=>s.text==='McDonald’s');
    const origin=mesh.localToWorld(new T.Vector3(x,y,z));
    const dir=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)).applyQuaternion(mesh.quaternion);
    const hit=new T.Raycaster(origin.clone().addScaledVector(dir,2),dir.negate()).intersectObject(mesh,false)[0];
    assert.ok(hit&&hit.distance>2&&hit.distance<2.55,site.n+' '+hit?.distance);
  }
});

test('McDonald’s drive-throughs and entrances stay clear of the adjoining roads',()=>{
  for(const site of sites){
    const mesh=root.getObjectByName(site.n);
    const near=[];
    for(const [,id,width,,,,,p] of map.roads){
      if(map.names[id]==='Road')continue;
      for(let i=4;i<p.length;i+=4){
        const x=p[i-4],z=p[i-3],dx=p[i]-x,dz=p[i+1]-z;
        if(!(dx||dz)||Math.hypot(x-site.x,z-site.z)>100+Math.hypot(dx,dz))continue;
        near.push({x,z,dx,dz,r:width/2,name:map.names[id]});
      }
    }
    assert.ok(near.length,site.n);
    let clearance=Infinity,street;
    for(const obj of site.lot?[mesh,mesh.getObjectByName(site.lot.name)]:[mesh]){
      const pos=obj.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        if(pos.getY(i)>4.5)continue;
        const point=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld);
        for(const {x,z,dx,dz,r,name} of near){
          const a=point.x-x,b=point.z-z;
          const t=Math.max(0,Math.min(1,(a*dx+b*dz)/(dx*dx+dz*dz)));
          const dist=Math.hypot(a-t*dx,b-t*dz)-r;
          if(dist<clearance){clearance=dist;street=name;}
        }
      }
    }
    assert.ok(clearance>0,site.n+' '+street+' '+clearance);
  }
});

test('roof levels and kerb rows follow the DSM and aerial reference',()=>{
  const roof=new Map([['Lambton Quay',34.5],['Manners Street',11.5],['Bunny Street Corner',63],
    ['Basin Reserve',6.27],['Newtown',5.72],['Johnsonville',7.4]]);
  for(const site of sites){
    const name=site.n.replace('McDonald’s · ','');
    if(!roof.has(name))continue;
    const pos=root.getObjectByName(site.n).geometry.attributes.position;
    let top=-Infinity;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      // Compare the roof and mechanical plant without freestanding signs.
      if((name==='Johnsonville'&&z< -11)||(name==='Basin Reserve'&&x>17)||(name==='Newtown'&&x>11.5))continue;
      top=Math.max(top,pos.getY(i));
    }
    assert.ok(Math.abs(top-roof.get(name))<.15,name+' roof '+top);
    if(!site.lot)continue;
    const rows=site.lot.cars().map(car=>car[3]);
    const expected={'Basin Reserve':[-19.45,19.45],Newtown:[-29.6,17.25,25.2],Johnsonville:[]};
    assert.deepEqual([...new Set(rows)].sort((a,b)=>a-b),expected[name]);
  }
});
