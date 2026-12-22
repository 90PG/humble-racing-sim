import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as runtime from '../src/js/application/runtime.mjs';
import {scanJunctions} from '../harness/nz-junction-scan.js';

const read=path=>fs.readFileSync(new URL('../src/'+path+'.js',import.meta.url),'utf8');
const T=new Function('window',read('vendor/three')+';return window.THREE')({});
const ground=read('js/world/terrain/130-ground');
const api=new Function('T','RallyRuntime',[
  'const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;',
  read('js/world/road-network/059-openworld-track'),
  read('js/world/road-network/061-junctions'),
  read('js/world/road-network/061-city'),
  ground.slice(ground.indexOf('function triH('),ground.indexOf('function roadTri(')),
  'return {citySamples,cityIntersectionHeight,cityRoadHeight,cityOuterHalfWidth,cityShoulderDrop};'
].join('\n'))(T,runtime);

// Positions are [east, south, height]. Only the explicit node lists below
// connect ways, even when more than one surface uses the same coordinates.
function build(lines,nodes,{structures=[],grades=null,nz=true}={}){
  const roadOf=[],positions=[],junctionBySample=new Map();
  const roads=lines.map((points,id)=>{
    const start=roadOf.length;
    let length=0;
    for(const [x,z,y] of points){
      if(roadOf.length>start)length+=Math.hypot(x-positions.at(-4),z-positions.at(-2));
      positions.push(x,y,z,length);
      roadOf.push(id);
    }
    return {id,_start:start,_end:roadOf.length-1,w:6.8,structure:structures[id]??0};
  });
  for(const group of nodes)for(const i of group)junctionBySample.set(i,group);
  const samples=api.citySamples(positions,roadOf,new Int16Array(roadOf.length),roads,
    junctionBySample,grades,null,nz?{}:null);
  return {roads,samples,junctionBySample,roadOf};
}

test('an ungraded fork stays on one surface through a short reversed way',()=>{
  const lines=[
    [[-40,0,0],[-20,0,0],[0,0,0],[20,0,0],[40,0,0]],
    [[0,0,0],[8,1,.8]],
    [[36,21,2.6],[28,14,2.2],[16,4,1.6],[8,1,.8]],
    [[0,0,0],[20,0,4]],
    [[0,0,0],[20,0,-4]],
    [[8,-20,6],[8,20,6]]
  ];
  const nodes=[[2,5,11,13],[6,10]],structures=[0,0,0,1,-1,0];
  const raw=build(lines,nodes,{structures,nz:false});
  assert(scanJunctions(raw,api).issues.some(q=>q.type==='strip'&&!q.verge));
  const t=build(lines,nodes,{structures}),S=t.samples,p=S[2].patch;
  assert(p?.complex);
  assert.equal(S[5].patch,p);
  assert.equal(S[9].patch,p);
  assert.deepEqual([...p.roadIds],[0,1,2]);
  for(const i of [0,11,13,15])assert.equal(S[i].patch,undefined);
  assert.equal(p.prepare(-Infinity),false);
  assert(Number.isFinite(api.cityIntersectionHeight(p,9,1,-Infinity,Infinity,true)));
  assert.equal(p.prepare(-Infinity),true);
  assert.deepEqual(scanJunctions(t,api).issues,[]);
});

test('an aligned way boundary shares crossfall even if only one side has a grade',()=>{
  const lines=[[[-25,0,0],[0,0,1]],[[25,0,2],[0,0,1]]];
  const grades=new Map([[1,{weight:1,distance:5,plane:{gx:0,gz:.1}}]]);
  const raw=build(lines,[[1,3]],{grades,nz:false});
  assert.equal(scanJunctions(raw,api).issues[0].type,'cut');
  const t=build(lines,[[1,3]],{grades});
  assert.equal(t.samples[0].patch,undefined);
  for(const i of [1,3])assert.equal(api.cityRoadHeight(t.samples[i],0,3),1.3);
  assert.deepEqual(scanJunctions(t,api).issues,[]);
});

test('parallel fork arms keep their lanes and narrow only the facing verges',()=>{
  const lines=[
    [[0,0,0],[10,0,0],[20,0,0],[30,0,0],[40,0,0],[50,0,0]],
    [[0,0,0],[8,5,.7],[16,7.4,1.7],[26,7.4,3],[36,7.4,4],[48,7.4,5]]
  ];
  const t=build(lines,[[0,6]]),S=t.samples;
  assert.equal(S[3].w,6.8);
  assert.equal(S[9].w,6.8);
  assert.equal(S[3].patch,undefined);
  assert.equal(S[9].patch,undefined);
  assert(api.cityOuterHalfWidth(S[3],-1)+api.cityOuterHalfWidth(S[9],1)<7.4);
  assert.equal(api.cityOuterHalfWidth(S[3],1),4.5);
  assert.equal(api.cityOuterHalfWidth(S[9],-1),4.5);
  assert.deepEqual(scanJunctions(t,api).issues,[]);
});

test('a grade correction reaches the far side of a reversed way at a bridge abutment',()=>{
  const lines=[
    [[0,0,0],[7,-6,1.44],[17,-15,3.7],[27,-24,5.09]],
    [[32,-19,3.15],[20,-11.5,2.26],[8,-4,.71],[0,0,0]],
    [[0,0,0],[-4,4,-.69],[-12,12,-1.3]],
    [[38,-35,5.87],[27,-24,5.09]],
    [[32,-19,3.15],[42,-26,4.16]]
  ];
  const t=build(lines,[[0,7,8],[3,12],[4,13]],{structures:[0,0,0,1,1]});
  const S=t.samples,p=S[0].patch;
  assert.equal(p,S[4].patch);
  for(const [i,j] of [[3,12],[4,13]]){
    assert.equal(S[j].patch,undefined);
    assert.equal(S[j].boundary,p);
    assert.deepEqual(p.offsets.get(j),[...p.offsets.get(i)].reverse());
    for(const d of [-3,0,3]){
      const a=S[i],x=a.p.x+d*a.r.x,z=a.p.z+d*a.r.z;
      assert(Math.abs(api.cityRoadHeight(S[j],x,z)-api.cityRoadHeight(a,x,z))<.001);
    }
  }
  assert.deepEqual(scanJunctions(t,api).issues,[]);
});

test('a long climbing fork leaves the junction before the two road levels diverge',()=>{
  const lines=[0,1].map(arm=>Array.from({length:52},(_,i)=>[10*i,i?7.3*arm:0,arm*i*.5]));
  const t=build(lines,[[0,52]]),S=t.samples;
  assert(S[0].patch&&S[0].patch===S[52].patch);
  for(let i=3;i<51;i++){
    const a=S[i],b=S[i+52];
    assert(!a.patch&&!b.patch);
    assert.equal(b.p.y-a.p.y,i*.5);
    assert(api.cityOuterHalfWidth(a,-1)+api.cityOuterHalfWidth(b,1)<7.3);
  }
  assert.deepEqual(scanJunctions(t,api).issues,[]);
});

test('revisiting an evicted station restores its road and the same junction mesh',()=>{
  const longRoad=Array.from({length:30000},(_,i)=>[100+i*5,50,3]);
  const {samples:S}=build([
    [[-10,0,0],[0,0,0],[10,0,0]],
    [[0,0,0],[10,6,.4],[20,12,.8]],
    longRoad
  ],[[1,3]]);
  const patch=S[1].patch;
  assert(patch?.complex);
  const y=api.cityIntersectionHeight(patch,0,0,-Infinity,Infinity,true);
  assert(Number.isFinite(y));
  for(let i=6;i<S.length;i++)assert.equal(S[i].road,2);
  for(const i of [1,3,0,5,6,S.length-1,1]){
    assert.equal(S[i].road,i<3?0:i<6?1:2);
    assert.equal(S[i].index,i);
  }
  assert.equal(S[1].patch,patch);
  assert.equal(S[3].patch,patch);
  assert.equal(api.cityIntersectionHeight(S[1].patch,0,0,-Infinity,Infinity,true),y);
});
