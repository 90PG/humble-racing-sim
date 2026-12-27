import test from 'node:test';
import proj4 from 'proj4';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url));
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const {marks,shops,build,rows}=new Function('T','asset',read('js/world/170-props-kit.js')+'\n'+
  read('js/world/062-wellington-landmarks.js')+
  ';return {rows:CUBA_RETAIL_ROWS,marks:WELLINGTON_LANDMARKS,shops:WELLINGTON_SHOPS,build:buildWellingtonLandmarks}')(T,(_,make)=>make());
const map=JSON.parse(gunzipSync(read('data/wellington.gz')));
const roofs=new Map([['Hallenstein Brothers Cuba',12.53],['Scopa Cuba',13.39],
  ['Cuba Mall West Corner',20.56],['Bristol Court Cuba',7.18]]);
const sites=shops.filter(s=>roofs.has(s.n));
const root=new T.Group();
build({root,shops:sites,terrain:()=>9.67,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);

test('Cuba and Ghuznee replace six existing parcels once',()=>{
  assert.equal(sites.length,4);
  const blocks=sites.flatMap(s=>s.blocks);
  assert.equal(new Set(blocks.map(String)).size,6);
  for(const [x,z] of blocks){
    assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z));
    assert.equal([...shops,...marks].filter(m=>m.blocks?.some(([i,j])=>i===x&&j===z)).length,1);
  }
});

test('Cuba roof steps and both street corridors remain clear',()=>{
  const point=new T.Vector3();
  for(const [name,height] of roofs){
    const mesh=root.getObjectByName(name),geo=mesh.geometry;
    geo.computeBoundingBox();
    assert.ok(Math.abs(geo.boundingBox.max.y-height)<.12,name);
    for(let i=0;i<geo.attributes.position.count;i++){
      point.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(mesh.matrixWorld);
      const x=point.x+20.5,z=point.z-752.1;
      assert.ok(Math.abs(.931*x+.366*z)>5&&Math.abs(.931*z-.366*x)>4.3,name);
    }
  }
});

test('mall furniture stays north of Ghuznee with clear paths either side',()=>{
  const entry=shops.find(s=>s.n==='Cuba Mall Entrance');
  assert.deepEqual(entry.blocks,[]);
  build({root,shops:[entry],terrain:()=>9.67,toWorld:(x,z)=>({x,z,yaw:0})});
  const pos=root.getObjectByName(entry.n).geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const lateral=Math.abs(pos.getX(i));
    assert.ok(lateral<1.9||lateral>3);
    assert.ok(entry.z-752.1+pos.getZ(i)<-6.5);
  }
});

const lowerHeights=new Map([['James Smiths Corner',23.6],['BNZ Te Aro Branch',23.66],
  ['Dixon Optical Corner',6.97],['Barkers Cuba Mall',13.39],
  ['The Oaks Cuba Mall',12.15],['Taco Bell Cuba Mall',8.32],
  ['Gordons Cuba Corner',27],['Anvil House',34.52],
  ['Pringle Avenue Glass Tower',34.95],['Cin Cin Lower Cuba',32.9],
  ['Kennedy Building',18.74],['Lower Cuba Shoemaker',14.78],['Edisons and Lower Cuba Arcade',26.4]]);
const lowerSites=shops.filter(s=>lowerHeights.has(s.n));
build({root,shops:lowerSites,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
root.updateMatrixWorld(true);

test('Lower Cuba replaces individual lots and keeps the surveyed roof steps',()=>{
  assert.equal(lowerSites.length,lowerHeights.size);
  const detail=Object.values(JSON.parse(gunzipSync(read('../maps/nz-detail-wellington.gz'))).tiles).flatMap(t=>t[0]);
  const projection=proj4('+proj=utm +zone=60 +south +datum=WGS84',
    '+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m');
  let cityCount=0,detailCount=0;
  for(const site of lowerSites){
    for(const [x,z] of site.blocks){
      const city=map.buildings.some(b=>b[0]===x&&b[1]===z);
      const [e,n]=projection.forward([313781.06982+x,5427052.79588-z]);
      const national=detail.some(([u,v])=>Math.abs(u-e)<1.6&&Math.abs(v+n)<1.6);
      assert.ok(city||national,site.n);
      cityCount+=Number(city);
      detailCount+=Number(national);
      assert.equal([...shops,...marks].filter(m=>m.blocks?.some(([i,j])=>i===x&&j===z)).length,1);
    }
    const geo=root.getObjectByName(site.n).geometry;
    geo.computeBoundingBox();
    assert.ok(Math.abs(geo.boundingBox.max.y-lowerHeights.get(site.n))<.15,site.n+' '+geo.boundingBox.max.y);
  }
  assert.equal(cityCount,19);
  assert.equal(detailCount,19);
});

const corners=['Logan Brown National Bank','Flying Burrito Brothers Cuba','Kisa 191 Cuba','Morgans Buildings Ombra'].map(n=>shops.find(s=>s.n===n));
const additions=[...corners,...rows];
const upperRoot=new T.Group();
build({root:upperRoot,shops:additions,terrain:()=>0,toWorld:(x,z)=>({x,z,yaw:0})});
upperRoot.updateMatrixWorld(true);

test('Vivian corners and Cuba shops replace 72 distinct parcels',()=>{
  assert.equal(additions.length,72);
  const national=Object.values(JSON.parse(gunzipSync(read('../maps/nz-detail-wellington.gz'))).tiles).flatMap(t=>t[0]);
  const projection=proj4('+proj=utm +zone=60 +south +datum=WGS84',
    '+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m');
  for(const site of additions){
    const [[x,z]]=site.blocks;
    const [e,n]=projection.forward([313781.06982+x,5427052.79588-z]);
    assert.ok(national.some(([a,b])=>Math.hypot(a-e,b+n)<1.6),site.n);
    if(Number.isInteger(x))assert.ok(map.buildings.some(b=>b[0]===x&&b[1]===z),site.n);
    assert.equal([...marks,...shops].filter(m=>m.blocks?.some(([a,b])=>a===x&&b===z)).length,1);
    const geo=upperRoot.getObjectByName(site.n).geometry;
    geo.computeBoundingBox();
    const h=geo.boundingBox.max.y;
    assert.ok(h>4&&h<27,site.n);
    if(corners.includes(site))assert.ok(Math.abs(h-[14,18.8,12.6,12.7][corners.indexOf(site)])<.3,site.n);
  }
});

test('Cuba awnings and walls leave cross streets clear',()=>{
  const lines=[];
  for(const road of map.roads){
    if(!['Cuba Street','Wakefield Street','Pringle Avenue','Opera House Lane','Manners Street','Dixon Street','Vivian Street','Garrett Street','Swan Lane','Abel Smith Street','Karo Drive','Tonks Grove','Arthur Street','Webb Street'].includes(map.names[road[1]]))continue;
    const p=road[7];
    for(let i=4;i<p.length;i+=4){
      if(Math.abs((p[i]-126.2)*.93+(p[i+1]-382.6)*.366)>110)continue;
      lines.push([p[i-4],p[i-3],p[i]-p[i-4],p[i+1]-p[i-3],road[2]/2]);
    }
  }
  assert.ok(lines.length>10);
  const point=new T.Vector3();
  for(const site of [...lowerSites,...additions]){
    const mesh=(additions.includes(site)?upperRoot:root).getObjectByName(site.n),pos=mesh.geometry.attributes.position;
    const nearby=lines.filter(([x,z,dx,dz])=>Math.hypot(x-site.x,z-site.z)<85+Math.hypot(dx,dz));
    let gap=Infinity;
    for(let i=0;i<pos.count;i++){
      if(pos.getY(i)>5)continue;
      point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      for(const [x,z,dx,dz,r] of nearby){
        const a=point.x-x,b=point.z-z;
        const t=Math.min(1,Math.max(0,(a*dx+b*dz)/(dx*dx+dz*dz)));
        gap=Math.min(gap,Math.hypot(a-t*dx,b-t*dz)-r);
      }
    }
    assert.ok(gap>.25,site.n+' clearance '+gap);
  }
});

test('Dixon crossing has six flush stripes and no furniture in the travel lane',()=>{
  const site=shops.find(s=>s.n==='Dixon Rainbow Crossing');
  const group=new T.Group();
  build({root:group,shops:[site],terrain:()=>6.01,toWorld:(x,z)=>({x,z,yaw:0})});
  const mesh=group.getObjectByName(site.n);
  const {position,color}=mesh.geometry.attributes;
  const stripes=new Set();
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    assert.ok(Number.isFinite(x+y+z));
    if(Math.abs(z)>2.53)continue;
    assert.ok(y<.13);
    if(Math.abs(z)<2.5){
      assert.ok(Math.abs(y+.006*x-.096)<.01);
      stripes.add([color.getX(i),color.getY(i),color.getZ(i)].join());
    }
  }
  assert.equal(stripes.size,6);
});

test('Bucket Fountain fits its documented envelope inside Cuba Mall',()=>{
  const site=shops.find(s=>s.n==='Cuba Mall Bucket Fountain');
  const group=new T.Group();
  build({root:group,shops:[site],terrain:()=>8,toWorld:(x,z)=>({x,z,yaw:0})});
  const geo=group.getObjectByName(site.n).geometry;
  geo.computeBoundingBox();
  const {min,max}=geo.boundingBox;
  assert.ok(Math.abs(max.y-7.5)<.02);
  assert.ok(Math.abs(max.z-min.z-13.28)<.01);
  assert.ok(Math.abs(max.x-min.x-5)<.01);
  assert.ok(Math.hypot(site.x-24.18,site.z-639.05)<1);
});
