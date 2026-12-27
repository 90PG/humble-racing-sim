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

const supermarket=sites.find(s=>s.n===names[0]);
const base=supermarket.datumY,origin={x:105555,z:-23205},yaw=.47;
const garage=supermarket.parkingContact(origin,yaw,base);
function point(x,z){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [origin.x+c*x+s*z,origin.z+c*z-s*x];
}
const height=(x,z,ref)=>garage.height(...point(x,z),ref);
test('Thorndon two levels stay distinct from street to street and camera clears ceiling',()=>{
  for(let x=-47;x<26;x++)assert.equal(height(x,53,base),base);
  for(let x=-33;x<=35;x++)assert.ok(Math.abs(height(x,72.5,13.8)-13.8)<1e-6);
  assert.equal(height(0,72.5,base),base);
  const [x,z]=point(0,72.5);
  assert.ok(garage.cameraDistance({x,z,y:15},{x:0,y:6,z:0},6,.2)<3);
});

test('Both directions on Thorndon bend keep wheel contact on visible triangles and clear the rails',()=>{
  const store=root.getObjectByName(names[0]);
  for(const direction of [1,-1]){
    let ref=direction===1?base:13.8;
    for(let i=0;i<=480;i++){
      const t=(direction===1?i:480-i)/480*(24+8*Math.PI)-12;
      const a=Math.max(0,Math.min(Math.PI,t/8)),dx=Math.cos(a),dz=-Math.sin(a);
      const x=36+8*Math.sin(a)+Math.min(t,0)-Math.max(0,t-8*Math.PI),z=45+8*Math.cos(a);
      const y=height(x,z,ref);
      assert.ok(Math.abs(y-ref)<.03,[x,z,y,ref].join());
      ref=y;
      for(const f of [-1.4,1.4])for(const r of [-.85,.85]){
        const u=x+dx*f-dz*r,v=z+dz*f+dx*r;
        const wheel=height(u,v,y);
        assert.ok(Math.abs(wheel-y)<.34);
        if(i%12===0){
          const p=store.localToWorld(new T.Vector3(u,wheel-base+.4,v));
          const hit=new T.Raycaster(p,new T.Vector3(0,-1,0)).intersectObject(store,false)[0];
          assert.ok(Math.abs(hit?.distance-.4)<.002,[u,v,wheel,hit?.distance].join());
        }
      }
      const [px,pz]=point(x,z);
      for(const o of garage.obstacles){
        const {rail:h}=o;
        if(o.y>y+1.6||o.y+h.height<y-.75)continue;
        const u=px-o.x,v=pz-o.z;
        const k=Math.max(-1,Math.min(1,(u*h.x+v*h.z)/(h.x*h.x+h.z*h.z)));
        assert.ok(Math.hypot(u-h.x*k,v-h.z*k)>1.3+o.r);
      }
    }
    assert.ok(Math.abs(ref-(direction===1?13.8:base))<.001);
  }
});

test('Thorndon garage excavates the lower aisle and ramp without dropping the upper entry',()=>{
  const bed=supermarket.lot.bed(root.getObjectByName(names[0]));
  for(const [x,z,y] of [[0,72.5,13.8],[44,45,base-2.275],[-46,53,base]]){
    const pos=[0,19,0,0,19,1,1,19,0];
    const cut=bed(156+x-.25,-1379+z-.25,2,pos,[0,1,2]);
    assert.ok(cut[1]<y&&cut[1]>y-.3);
  }
});

test('Starfish faces the upper entrance and leaves the driveway and basement clear',()=>{
  const store=root.getObjectByName(names[0]);
  const signs=supermarket.signs.filter(s=>s.text==='Starfish');
  assert.deepEqual(signs.map(s=>s.yaw),[Math.PI/2,Math.PI]);
  const roof=new T.Raycaster(store.localToWorld(new T.Vector3(-40.8,12,62.2)),new T.Vector3(0,-1,0));
  assert.ok(roof.intersectObject(store,false)[0].distance<4.2);
  for(let x=-46;x<=-30;x++){
    const [px,pz]=point(x,53);
    assert.equal(garage.height(px,pz,base),base);
    for(const o of garage.obstacles){
      if(o.y+o.rail.height<base-.8)continue;
      const {x:u,z:v}=o.rail,a=px-o.x,b=pz-o.z;
      const t=Math.max(-1,Math.min(1,(a*u+b*v)/(u*u+v*v)));
      assert.ok(Math.hypot(a-t*u,b-t*v)-o.r>3);
    }
  }
  assert.ok(Math.abs(height(-36,61,13.8)-13.8)<1e-6);
});

test('Molesworth to Murphy and back clears both decks with the game collision solver',async()=>{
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
  line(-48.2,53,36,53);
  arc(36,45,8,Math.PI/2,-Math.PI/2);
  line(36,37,-26,37);
  arc(-26,44,7,-Math.PI/2,-Math.PI);
  line(-33,44,-33,65.5);
  arc(-26,65.5,7,Math.PI,Math.PI/2);
  line(-26,72.5,35,72.5);
  const crossing=[];
  for(let z=53;z<85;z+=.2)crossing.push([-2,z]);
  for(const route of [path,path.slice().reverse(),crossing]){
    let ref=route[0][0]===35?13.8:base;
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
  }
});

test('Both garage thresholds meet mapped road edges within 15 cm vertically',()=>{
  const roads=map.roads.map(([,id,width,,,,,p])=>{
    const points=[];
    for(let i=0;i<p.length;i+=4)points.push(p.slice(i,i+3));
    return {name:map.names[id],width,points};
  });
  const east=roads.find(r=>r.points.some(([x,z])=>Math.hypot(x-190.2,z+1306.5)<.1));
  assert.ok(east.points.some(([x,z])=>roads.some(r=>r.name==='Murphy Street'&&
    r.points.some(([a,b])=>Math.hypot(a-x,b-z)<.1))));
  for(const [u,v,links] of [[-48.2,53,roads.filter(r=>r.name==='Molesworth Street')],[35,72.5,[east]]]){
    const x=supermarket.x+u,z=supermarket.z+v;
    assert.ok(links.some(({width,points})=>points.slice(1).some(([a,b,h],i)=>{
      const [p,q,y]=points[i],dx=a-p,dz=b-q;
      const t=Math.max(0,Math.min(1,((x-p)*dx+(z-q)*dz)/(dx*dx+dz*dz)));
      const grade=y+(h-y)*t;
      return Math.hypot(x-p-dx*t,z-q-dz*t)<=width/2&&Math.abs(height(u,v,grade)-grade)<.15;
    })));
  }
});
