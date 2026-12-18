import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {joinScenicAccess} from '../src/js/world/road-network/scenic-access.mjs';

const data=fs.readFileSync(new URL('../src/data/nz-huka.js',import.meta.url),'utf8');
const [site]=new Function(data+';return NZ_SCENIC_ACCESS;')();
const [x,z]=site.lanes[0][0];
const terrain=()=>361.03;
const row=(id,points,rank=4,structure=0)=>[id,0,6.8,structure,rank,0,2,points];
const join=roads=>joinScenicAccess(site,roads,[site.road],new Set(),terrain);

test('a split or reversed approach and remapped junction still own the scenic driveway',()=>{
  for(const pts of [[x,z,0,87,x,z-15,0,0],[x,z-15,0,0,x,z,0,87]]){
    const roads=[row(555,pts)];
    assert(join(roads));
    assert.equal(roads[1][7][3],87);
    assert.equal(roads.length,1+site.lanes.length);
    assert.equal(roads[1][7].at(-1),roads[2][7][3]);
    assert.equal(roads[2][7].at(-1),roads.at(-1)[7].at(-1));
  }
});

test('a simplified main road gets a local junction without changing the cached source',()=>{
  const host=row(111,[x+1,z-22,0,9,x+1,z+20,0,15]);
  const original=structuredClone(host);
  for(let rebuild=0;rebuild<3;rebuild++){
    const roads=[host];
    assert(join(roads));
    assert.deepEqual(roads[0][7].slice(4,8),[x+1,z,0,site.id]);
    assert.deepEqual(roads[1][7].slice(0,4),[x+1,z,361.03,site.id]);
    assert.deepEqual(host,original);
  }
});

test('the authored lot replaces generated service lanes and leaves other roads alone',()=>{
  const p=[x,z,0,1,x+30,z-50,0,2],auto=row(100,p,6),bridge=row(101,p,6,1);
  const crossing=row(102,[x,z,0,1,x+140,z-65,0,3],6);
  const roads=[row(site.approach,[x,z,0,1,x,z-20,0,4]),auto,bridge,crossing];
  assert(join(roads));
  assert(!roads.includes(auto));
  assert(roads.includes(bridge)&&roads.includes(crossing));
  assert(join(roads));
  assert.equal(roads.filter(r=>r.scenic).length,site.lanes.length);
});

test('a distant or elevated approach never creates an isolated scenic road',()=>{
  for(const host of [row(site.approach,[x-15,z-10,0,5,x-15,z+10,0,6]),
                     row(site.approach,[x,z,0,5,x,z+10,0,6],4,1)]){
    const roads=[host];
    assert(!join(roads));
    assert.deepEqual(roads,[host]);
  }
});
