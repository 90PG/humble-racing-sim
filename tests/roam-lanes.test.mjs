import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/js/world/road-network/060-roam-nav.js',import.meta.url),'utf8');
const plan=vm.runInNewContext(source+'\nroamLanePath',{window:{}});
const road={w:7,lanes:2};
const straight=[0,3,6,9,12].map(z=>({road:0,p:{x:0,y:1,z}}));

test('opposing routes keep left relative to travel, Beijing keeps right',()=>{
  for(const dir of [1,-1]){
    const route=dir>0?[0,1,2,3,4]:[4,3,2,1,0];
    for(const city of ['wellington','japan','nz','beijing']){
      const line=plan(route,straight,[road],city);
      assert.ok(line.every(p=>p.x===(city==='beijing'?-dir:dir)*1.75));
    }
  }
  assert.ok(straight.every(s=>s.p.x===0));
});

test('single lanes and narrow roads stay centered, multilane uses outer lane',()=>{
  for(const [w,lanes,oneway,x] of [[5,1,1,0],[4,2,0,0],[14,4,0,5.25],[7,2,1,1.75]]){
    assert.ok(plan([0,1,2,3,4],straight,[{w,lanes,oneway}]).every(p=>p.x===x));
  }
});

test('junction duplicates coincide and turns exit in the correct lane',()=>{
  for(const dir of [1,-1]){
    const samples=straight.concat(straight.map(({p})=>({road:1,p:{x:dir*p.z,y:1,z:12}})));
    const path=plan(samples.map((_,i)=>i),samples,[road,road]);
    assert.deepEqual(path[4],path[5]);
    assert.equal(path.at(-1).z,12-dir*1.75);
    assert.ok(dir*path[4].x>0);
    assert.ok(path.every(p=>Number.isFinite(p.x+p.z)));
  }
});

test('a steep left turn into a single lane has a common target for both ways',()=>{
  const roads=[{w:6.8,lanes:2},{w:3.6,lanes:1}];
  const samples=Array.from({length:14},(_,i)=>{
    const n=i<7?0:1,d=n?(i-7)*5:(i-6)*5;
    return {...roads[n],road:n,p:{x:n?d:0,y:d*.19,z:n?0:d}};
  });
  const route=samples.map((_,i)=>i);
  const ordinary=plan(route,samples,roads,'nz');
  const hill=plan(route,samples,roads,'nz',true);
  assert.deepEqual(hill[6],hill[7]);
  assert.equal(hill[6].x,0);
  assert.equal(hill[6].z,0);
  assert.deepEqual(hill[0],ordinary[0]);
  assert.ok(ordinary[6].x>0);
  const flat=samples.map(s=>({...s,p:{...s.p,y:0}}));
  assert.deepEqual(plan(route,flat,roads,'nz',true),plan(route,flat,roads,'nz'));
});

test('a flat inside hairpin keeps a usable approach and exit across duplicate nodes',()=>{
  const roads=[road,road];
  const samples=Array.from({length:18},(_,i)=>{
    const n=Number(i>=9),d=(i-8-n)*3;
    return {...road,road:n,p:{x:n?.6*d:0,y:0,z:n?-.8*d:d}};
  });
  const route=samples.map((_,i)=>i);
  const lane=plan(route,samples,roads,'nz',true);
  assert.deepEqual(lane[8],lane[9]);
  assert.ok(lane[8].z-lane[7].z>1.5);
  assert.ok(.6*(lane[10].x-lane[9].x)-.8*(lane[10].z-lane[9].z)>1.5);
  assert.equal(lane[0].x,1.75);
  assert.deepEqual(lane.at(-1),plan(route,samples,roads,'nz').at(-1));
  roads[1]={...road,structure:'bridge'};
  assert.deepEqual(plan(route,samples,roads,'nz',true),plan(route,samples,roads,'nz'));
});
