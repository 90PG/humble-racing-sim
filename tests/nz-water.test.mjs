import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {channelIndex,waterSurface} from '../src/js/world/terrain/water-surface.mjs';

const three=fs.readFileSync(new URL('../src/vendor/three.js',import.meta.url),'utf8');
const T=new Function('window',three+';return window.THREE')({});
const key=(x,z)=>x+','+z;
const rect=(x,z,u,v)=>[x,z,u,z,u,v,x,v];
const tile=(x0=0,bed=()=>0)=>({x0,z0:0,cell:2,div:8,
  h:Array.from({length:81},(_,i)=>bed(x0+2*(i%9),2*Math.floor(i/9)))});

function hit(g,x,z){
  const ray=new T.Ray(new T.Vector3(x,100,z),new T.Vector3(0,-1,0));
  for(let i=0;i<g.length;i+=9){
    const triangle=[0,3,6].map(k=>new T.Vector3().fromArray(g,k+i));
    const p=ray.intersectTriangle(...triangle,true,new T.Vector3());
    if(p)return p.y;
  }
}
function area(g){
  let a=0;
  for(let i=0;i<g.length;i+=9)
    a+=((g[i+6]-g[i])*(g[i+5]-g[i+2])-(g[i+8]-g[i+2])*(g[i+3]-g[i]))/2;
  return a;
}
test('SKPV strips join across tiles without duplicate water, and exclude the road footprint',()=>{
  const lines=channelIndex([[0,8,[-12,8,26,8]],[0,8,[26,8,-12,8]],[1,8,[8,0,8,16]]],16,key);
  const bed=(x,z)=>.05*x;
  const strip=waterSurface(tile(0,bed),[],lines.get('0,0'),[rect(4,0,6,16)],T,bed);
  assert.ok(Math.abs(area(strip)-56)<.01);
  assert.equal(hit(strip,5,8),undefined);
  const bridge=waterSurface(tile(0,bed),[],lines.get('0,0'),[],T,bed);
  assert.ok(Math.abs(area(bridge)-64)<.01);
  assert.ok(Math.abs(hit(bridge,5,8)-.295)<1e-5);
  const next=waterSurface(tile(16,bed),[],lines.get('1,0'),[],T,bed);
  assert.ok(Math.abs(hit(next,0,8)-hit(strip,16,8))<1e-5);
});
test('mapped banks suppress the inferred channel through islands and preserve cut openings',()=>{
  const t=tile(),face=[0,rect(2,2,14,14),rect(6,6,10,10)];
  const lines=channelIndex([[0,8,[-4,8,20,8]]],16,key).get('0,0');
  const wet=()=>waterSurface(t,[face],lines,[],T,()=>0);
  const v=wet();
  assert.ok(Math.abs(area(v)-144)<.01);
  assert.equal(hit(v,8,8),undefined);
  assert.ok(hit(v,4.5,4.5)>0);
  t.openings=new Uint8Array(81);t.openings[20]=1;
  assert.equal(hit(wet(),4.5,4.5),undefined);
});
test('water follows the bed through a bend without climbing the steep bank',()=>{
  const channels=channelIndex([[0,8,[-4,6,9,6,9,18]]],16,key).get('0,0');
  const bed=(_,z)=>Math.max(0,6-z);
  const g=waterSurface(tile(0,bed),[],channels,[],T,bed);
  assert.ok(hit(g,9.5,6.5)>0);
  assert.ok(hit(g,9,12)>0);
  assert.ok(hit(g,3,4.5)<.2);
  for(let i=0;i<g.length;i+=3)assert.ok(g[i+1]<=bed(g[i],g[i+2])+.046);
});
