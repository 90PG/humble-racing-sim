import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import proj4 from 'proj4';
import {nzFuelIndex} from '../src/js/world/nz-fuel.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const T=new Function('window',read('src/vendor/three.js')+';return window.THREE')({});
const {shops,frontages,donald}=new Function('T',read('src/js/world/170-props-kit.js')+'\n'+read('src/js/world/062-wellington-landmarks.js')+
  ';return {donald:WELLINGTON_SHOPS.filter(m=>KARORI_DONALD.includes(m)),shops:WELLINGTON_SHOPS.filter(m=>KARORI_RETAIL.includes(m)),frontages:WELLINGTON_SHOPS.filter(m=>KARORI_FRONTAGES.includes(m))}')(T);
const city=JSON.parse(gunzipSync(read('src/data/wellington.gz')));
const project=proj4('+proj=utm +zone=60 +south +datum=WGS84',
  '+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m');
const down=new T.Vector3(0,-1,0);
function model(site){
  const root=new T.Group();
  function add(g,c,x=0,y=0,z=0){
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
    mesh.position.set(x,y,z);
    root.add(mesh);
  }
  site.model(add,(x,y,z,w,h,d,c)=>add(new T.BoxGeometry(w,h,d),c,x,y,z));
  root.updateMatrixWorld(true);
  return (x,z)=>new T.Raycaster(new T.Vector3(x,20,z),down).intersectObject(root,true)[0]?.point.y;
}

test('Karori retail replaces the correct city buildings and preserves the mall parking aisle',()=>{
  assert.equal(shops.length,4);
  for(const shop of shops)for(const [x,z] of shop.blocks)
    assert.ok(city.buildings.some(b=>b[0]===x&&b[1]===z),shop.n);
  const mall=shops.find(s=>s.n.includes('Mall'));
  assert.ok(['NEW WORLD','Woolworths'].every(text=>mall.signs.some(s=>s.text===text)));
  const height=model(mall);
  assert.ok(height(-25,-30)>6&&height(-25,-30)<7);
  for(let z=-28;z<16;z+=2)assert.equal(height(39,z),undefined);
  const four=model(shops.find(s=>s.n.includes('Four Square')));
  assert.ok(four(.5,1)>5.3);
  assert.equal(four(.5,-11),undefined);
});

test('each Karori fuel roof serves four pumps clear of storefronts and driveways',()=>{
  const fuel=nzFuelIndex(JSON.parse(gunzipSync(read('maps/nz-fuel.gz'))));
  for(const brand of ['BP','Mobil']){
    const site=shops.find(m=>m.n.startsWith(brand)),height=model(site);
    const [east,north]=project.forward([313781.06982+site.x,5427052.79588-site.z]);
    const angle=site.yaw*Math.PI/180-.0483,c=Math.cos(angle),s=Math.sin(angle);
    const roofs=fuel.nearCanopies(east,-north,18).filter(r=>r.brand===brand);
    assert.equal(roofs.length,1);
    const {pumps,columns}=roofs[0].layout;
    assert.equal(pumps.length,4);
    for(const p of [...columns,...pumps]){
      const x=c*(p.x-east)-s*(p.z+north),z=s*(p.x-east)+c*(p.z+north);
      assert.equal(height(x,z),undefined,brand+' obstruction at '+[x,z]);
      if(brand==='Mobil')assert.ok(z> -9.25&&z< -2.6);
      else assert.ok(x> -9&&x<6&&z>1&&z<15);
    }
    if(brand==='Mobil'){
      for(let x=-16;x<19;x++)assert.equal(height(x,-11.4),undefined);
      assert.ok(height(-6,24)>3.5);
    }else for(let z=-14;z<22;z++)assert.equal(height(-14,z),undefined);
  }
});

test('Karori street frontages replace distinct buildings and keep the road open',()=>{
  const masks=new Set(shops.flatMap(s=>s.blocks.map(String)));
  const buildings=new Set(city.buildings.map(b=>String(b.slice(0,2))));
  assert.equal(frontages.length,5);
  for(const site of frontages){
    for(const block of site.blocks){
      assert.ok(buildings.has(String(block))&&!masks.has(String(block)),site.n);
      masks.add(String(block));
    }
    const height=model(site);
    const roadZ={'Corfu Seafoods':19,'Karori Road 270–274':28,'Karori Road 260–268':18,
      'Karori Library and Recreation Centre':-18,'Karori Road villas':-32}[site.n];
    for(let x=-90;x<35;x+=2)for(const offset of [-5,0,5])assert.equal(height(x,roadZ+offset),undefined,site.n);
  }
  const corfu=frontages.find(s=>s.n==='Corfu Seafoods');
  const height=model(corfu);
  assert.ok(height(7,6)>8&&height(7,6)<8.3);
  assert.ok(height(7,11)>3&&height(7,11)<3.6);
  assert.equal(height(11,10),undefined);
  assert.deepEqual(corfu.signs.filter(s=>s.text===corfu.n).map(s=>s.yaw||0).sort(),[0,Math.PI/2]);
});

test('Donald Street follows the surveyed pool pitch and leaves school and residential courts open',()=>{
  const masks=new Set([...shops,...frontages].flatMap(s=>s.blocks.map(String)));
  const buildings=new Set(city.buildings.map(b=>String(b.slice(0,2))));
  assert.equal(donald.length,15);
  for(const site of donald)for(const block of site.blocks){
    assert.ok(buildings.has(String(block))&&!masks.has(String(block)),site.n);
    masks.add(String(block));
  }
  const school=model(donald.find(s=>s.n==='Karori Normal School'));
  const pool=model(donald.find(s=>s.n==='Karori Pool'));
  const homes=model(donald.find(s=>s.n==='Karori courtyard residences'));
  for(const [x,z] of [[8,21],[9,-22],[45,-16],[1,54]])assert.equal(school(x,z),undefined);
  assert.ok(Math.abs(school(-15,30)-8.1)<.5);
  assert.ok(Math.abs(school(28,-20)-10.5)<.2);
  for(const [x,h] of [[-12,175.1],[0,177.1],[12,179.1]])assert.ok(Math.abs(pool(x,0)+171-h)<.3);
  assert.ok(Math.abs(pool(6.55,32.31)+171-170.3)<.2);
  assert.equal(homes(-1,29),undefined);
  assert.equal(homes(-2,0),undefined);
});
