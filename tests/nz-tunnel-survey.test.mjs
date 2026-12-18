import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findTunnels,motorwayApproaches} from '../tools/nz-tunnel-roads.mjs';
import {stations,measureApproach,motorwayProfile} from '../tools/nz-tunnel-fit.mjs';

const road=(id,type,pts,name=0)=>[id,name,7,type,2,0,2,pts];
const graph=[
  road(100,-1,[0,0,0,1,120,0,0,2]),
  road(101,0,[0,0,0,1,-90,0,0,3]),
  road(102,0,[206,0,0,4,120,0,0,2]),
  road(103,1,[206,0,0,4,223,0,0,5]),
  road(104,0,[223,0,0,5,360,0,0,6]),
  road(105,0,[206,0,0,4,210,60,0,7],1)
];
const extract=roads=>findTunnels({roads,names:['Road','Branch']});

test('a long unmeasurable bridge retains the continuous motorway approach up to exposed pavement',()=>{
  const path=[{id:1,points:[[0,0],[300,0]],width:8},{id:2,points:[[300,0],[600,0]],deck:true,width:8}];
  const samples=stations({path},Infinity);
  const fit=motorwayProfile(samples,(x,z)=>x<300?10+x*.04:-50);
  assert.ok(fit.profile.at(-1).d>270&&fit.profile.at(-1).d<=285);
  assert.ok(fit.profile.every(p=>!p.deck&&Math.abs(p.h-(10+p.x*.04))<.001));
  assert.equal(motorwayProfile(samples,()=>NaN),null);
});

test('motorway survey follows the same mainline past an off-ramp and a terminal bridge',()=>{
  const link=(id,name,x,a,y,b,deck=0)=>[id,name,7.4,deck,0,id===2?0:1,2,[x,0,0,a,y,0,0,b]];
  const roads=[link(1,0,-50,10,0,11),link(2,1,50,12,0,11),link(3,4,50,12,65,13,1),
    link(4,3,65,13,200,14),link(5,3,200,14,400,15),link(6,2,0,11,60,16)];
  const names=['SH1 / Motorway','Motorway / SH1','Exit','Next road','SSH1 / Motorway'];
  const trace=rows=>motorwayApproaches({roads:rows,names},new Set([1]));
  const [route]=trace(roads);
  assert.deepEqual(route.path.map(p=>p.id),[2,3,4]);
  assert.deepEqual(route.path[0].points,[[0,0],[50,0]]);
  assert.deepEqual(trace(roads.toReversed()),[route]);
  assert.deepEqual(trace(roads.filter(r=>r[0]!==2)),[]);
  const controls=stations(route,Infinity);
  assert.deepEqual(controls.filter(p=>p.node).map(p=>p.node),[11,12,12,13,13,14]);
});

test('trace an unnamed bore in both directions, over split ways and a reversed approach',()=>{
  const [bore]=extract(graph);
  assert.deepEqual(bore.ends.map(e=>e.path.map(p=>p.id)),[[101],[102,103,104]]);
  assert.deepEqual(extract(graph.toReversed()),[bore]);
  const connected=extract([graph[0],road(190,-1,[120,0,0,2,225,0,0,9])]);
  assert.deepEqual(connected.map(b=>b.ends.map(e=>e.x)),[[0],[225]]);
});

test('reject ambiguous forks and do not treat a bridge riverbed or a skew roof as pavement',()=>{
  const [ambiguous]=extract([...graph,road(108,0,[120,0,0,2,150,1,0,7])]);
  assert.equal(ambiguous.ends[1].path.length,0);
  const [bore]=extract(graph);
  const approach=stations(bore.ends[1],230);
  for(const roof of [0,8,32]){
    const h=(x,z)=>x-120<roof?951+z:x>206&&x<223?712:935-(x-120)*.089;
    const fit=measureApproach(approach,h);
    assert(fit.first>=roof);
    assert(Math.abs(fit.height-935)<.001);
    assert(Math.abs(fit.slope+.089)<.0001);
    assert(fit.profile.some(s=>s.deck));
    for(const p of fit.profile)assert(Math.abs(p.h-(935-.089*p.d))<.005);
  }
});

test('missing samples and implausibly steep terrain do not become measured portals',()=>{
  const path=stations(extract(graph)[0].ends[1],210);
  assert.equal(measureApproach(path,()=>NaN),null);
  assert.equal(measureApproach(path,x=>1000-x*.55),null);
  assert.equal(measureApproach(path,(x,z)=>700+z*.4),null);
  assert.deepEqual(measureApproach(path,x=>400+x*.04),measureApproach(path,x=>400+x*.04));
});
