import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {shops,build,bpDriveThrough}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {shops:WELLINGTON_SHOPS,build:buildWellingtonLandmarks,bpDriveThrough}')(T,(_,make)=>make());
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

test('BP Wakefield clears a 4.8 × 2 m car from the Cable approach to the Wakefield exit',()=>{
  const names=['BP Connect – Wakefield','Cable Street – Lightplan','181 Wakefield Street'];
  const scene=new T.Group();
  build({root:scene,shops:shops.filter(s=>names.includes(s.n)),terrain:()=>2});
  scene.updateMatrixWorld(true);
  const bp=scene.getObjectByName(names[0]),local=bp.matrixWorld.clone().invert();
  const lane=bp.getObjectByName('BP Wakefield drive-through');
  const obstacles=names.map(name=>{
    const obj=scene.getObjectByName(name);
    const geometry=obj.geometry.clone().applyMatrix4(local.clone().multiply(obj.matrixWorld));
    const p=geometry.attributes.position,index=geometry.index,triangles=[];
    const point=i=>new T.Vector3().fromBufferAttribute(p,index?index.getX(i):i);
    for(let i=0;i<(index?.count??p.count);i+=3){
      const t=new T.Triangle(point(i),point(i+1),point(i+2));
      if(Math.min(t.a.y,t.b.y,t.c.y)<2.1)triangles.push(t);
    }
    return {name,triangles};
  });
  assert.deepEqual(bpDriveThrough[0],[-13.2,-21.2]);
  assert.deepEqual(bpDriveThrough.at(-1),[-13.2,23.3]);
  const route=new T.CatmullRomCurve3(bpDriveThrough.map(([x,z])=>new T.Vector3(x,0,z)));
  const car=new T.Box3(new T.Vector3(-1,.08,-2.4),new T.Vector3(1,2.1,2.4));
  const down=new T.Vector3(0,-1,0),tri=new T.Triangle();
  for(let i=0;i<=400;i++){
    const p=route.getPointAt(i/400),dir=route.getTangentAt(i/400);
    const pose=new T.Matrix4().makeRotationY(Math.atan2(dir.x,dir.z)).setPosition(p);
    const inverse=pose.clone().invert();
    for(const {name,triangles} of obstacles)for(const t of triangles){
      tri.copy(t);
      for(const v of [tri.a,tri.b,tri.c])v.applyMatrix4(inverse);
      if(car.intersectsTriangle(tri))assert.fail(name+' blocks BP lane at '+p.toArray());
    }
    if(i>12&&i<388&&i%4===0)for(const x of [-.86,.86]){
      const ray=new T.Raycaster(bp.localToWorld(new T.Vector3(x,2,0).applyMatrix4(pose)),down);
      assert.ok(ray.intersectObject(lane,false).length,'missing pavement at '+p.toArray());
    }
  }
});
