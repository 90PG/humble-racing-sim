import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const rings=vm.runInNewContext(
  readFileSync(new URL('../src/data/nz-map-land.js',import.meta.url),'utf8')+'\nNZ_MAP_LAND'
);

function isLand(lat,lon){
  const rad=Math.PI/180,phi=lat*rad,origin=-41.5*rad,delta=(lon-172.8)*rad;
  const angle=Math.acos(Math.sin(origin)*Math.sin(phi)+Math.cos(origin)*Math.cos(phi)*Math.cos(delta));
  const scale=6378137*angle/Math.sin(angle);
  const x=scale*Math.cos(phi)*Math.sin(delta);
  const z=-scale*(Math.cos(origin)*Math.sin(phi)-Math.sin(origin)*Math.cos(phi)*Math.cos(delta));
  let inside=false;
  for(const ring of rings){
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const ax=ring[i],az=ring[i+1],bx=ring[j],bz=ring[j+1];
      if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
    }
  }
  return inside;
}

test('National land has finite exterior and interior coastline rings',()=>{
  assert.ok(rings.length>10);
  for(const ring of rings){
    assert.ok(ring.length>=6&&ring.length%2===0);
    assert.ok(ring.every(Number.isFinite));
  }
});

test('Wellington Harbour and Cook Strait remain sea, including at regional scale',()=>{
  assert.equal(isLand(-41.26,174.85),false,'Wellington Harbour');
  assert.equal(isLand(-41.32,174.49),false,'Cook Strait');
  assert.equal(isLand(-41.2587,174.8667),true,'Matiu/Somes Island');
  assert.equal(isLand(-41.28655,174.77564),true,'Wellington CBD');
  assert.equal(isLand(-41.21,174.91),true,'Lower Hutt');
});

test('National land includes both main islands and Stewart Island',()=>{
  assert.equal(isLand(-36.87,174.76),true,'Auckland');
  assert.equal(isLand(-43.53,172.63),true,'Christchurch');
  assert.equal(isLand(-46.9,167.9),true,'Stewart Island');
});
