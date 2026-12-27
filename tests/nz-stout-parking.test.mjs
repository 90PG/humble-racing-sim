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
const names=['Primeparking · 9 Stout Street','Missions to Seamen','17 Whitmore Street'];
const sites=shops.filter(s=>names.includes(s.n));
const root=new T.Group();
build({root,shops:sites,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);

test('Stout Street car park, mission and Whitmore offices have distinct replacements and the surveyed skyline',()=>{
  assert.equal(sites.length,names.length);
  for(const site of sites){
    for(const [x,z] of site.blocks){
      assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
      assert.equal([...shops,...marks].filter(m=>m.blocks?.some(([a,b])=>a===x&&b===z)).length,1);
    }
    const geometry=root.getObjectByName(site.n).geometry;
    geometry.computeBoundingBox();
    assert.ok(Math.abs(geometry.boundingBox.max.y-[26.27,17.6,40.85][names.indexOf(site.n)])<.25);
    for(const attr of Object.values(geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  }
});


const site=sites.find(s=>s.parkingContact),base=site.datumY,angle=site.yaw*Math.PI/180;
const garage=site.parkingContact(site,angle,base);
const point=(x,z)=>[site.x+Math.cos(angle)*x+Math.sin(angle)*z,site.z-Math.sin(angle)*x+Math.cos(angle)*z];
const height=(x,z,ref)=>garage.height(...point(x,z),ref);

test('Stout entrance to roof, parking bay and back using vehicle contacts',async()=>{
  const {createCollisions}=await import('../src/js/simulation/collision-system/160-collision.mjs');
  const collisions=createCollisions({track:{}},{});
  collisions.obstacles.push(...garage.obstacles);
  collisions.indexObstacles();
  const path=[];
  function line(x,z,u,v){
    const count=Math.ceil(Math.hypot(u-x,v-z)*5);
    for(let i=0;i<=count;i++)path.push([x+(u-x)*i/count,z+(v-z)*i/count]);
  }
  function arc(x,z,r,start,end){
    for(let i=0;i<=128;i++){
      const t=start+(end-start)*i/128;
      path.push([x+r*Math.cos(t),z+r*Math.sin(t)]);
    }
  }

  line(34,-8,34,3);
  arc(28,3,6,0,Math.PI/2);
  line(28,9,23.5,9);
  arc(23.5,14,5,-Math.PI/2,-Math.PI);
  for(let level=1;level<=6;level++){
    line(18.5,14,18.5,35);
    arc(13.5,35,5,0,Math.PI);
    if(level===6)break;
    line(8.5,35,8.5,12);
    arc(13.5,12,5,Math.PI,2*Math.PI);
    line(18.5,12,18.5,14);
  }
  line(8.5,35,8.5,26);
  arc(3.5,26,5,0,-Math.PI/2);
  for(const route of [path,path.slice().reverse()]){
    let ref=route===path?base:base+18.6;
    for(let i=0;i<route.length;i++){
      const [u,v]=route[i],[x,z]=point(u,v);
      const [a,b]=point(...route[Math.max(0,i-1)]),[c,d]=point(...route[Math.min(route.length-1,i+1)]);
      const len=Math.hypot(c-a,d-b),y=height(u,v,ref);
      assert.ok(Math.abs(y-ref)<.04,'floor step at '+[u,v]);
      ref=y;
      const car={position:{x,y,z},spec:{tw:1.7,bodyLength:4.9,mass:1600},
        rb:{p:[x,y,z],v:[0,0,0],w:[0,0,0],q:[0,0,0,1],I:[900,1800,900]}};
      collisions.resolveVehicleContacts(car,(c-a)/len,(d-b)/len);
      assert.ok(Math.hypot(car.position.x-x,car.position.z-z)<1e-6,'collision at '+[u,v,y]);
    }

    assert.ok(Math.abs(ref-base-(route===path?18.6:0))<.01);
  }
});

test('all Stout ramps have visible tyre support and headroom, including the roof exit',()=>{
  const mesh=root.getObjectByName(site.n);
  for(let i=0;i<6;i++)for(let z=14;z<34;z+=2){
    const y=base+3.1*(i+(z-13)/21);
    for(const x of [17.65,19.35]){
      const [u,v]=point(x,z);
      assert.ok(Math.abs(height(x,z,y)-y)<1e-5);
      const origin=new T.Vector3(u,y+.4,v);
      const floor=new T.Raycaster(origin,new T.Vector3(0,-1,0)).intersectObject(mesh,false)[0];
      assert.ok(Math.abs(floor?.distance-.4)<.002);
      const above=new T.Raycaster(origin,new T.Vector3(0,1,0)).intersectObject(mesh,false)[0];
      assert.ok(!above||above.distance>1.85);
    }
  }
});

test('Stout driveway connects to the mapped road at street grade',()=>{
  const [u,v]=point(34,-8);
  const road=map.roads.find(r=>map.names[r[1]]==='Stout Street'&&r.at(-1)[0]<0);
  const p=road.at(-1);
  let distance=Infinity,grade;
  for(let i=4;i<p.length;i+=4){
    const x=p[i-4],z=p[i-3],dx=p[i]-x,dz=p[i+1]-z;
    const t=Math.max(0,Math.min(1,((u-x)*dx+(v-z)*dz)/(dx*dx+dz*dz)));
    const d=Math.hypot(u-x-t*dx,v-z-t*dz);
    if(d<distance){distance=d;grade=p[i-2]+t*(p[i+2]-p[i-2]);}
  }
  assert.ok(distance<road[2]/2+3);
  assert.ok(Math.abs(grade-height(34,-8,grade))<.1);
});
