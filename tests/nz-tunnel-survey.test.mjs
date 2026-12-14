import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findTunnels} from '../tools/nz-tunnel-roads.mjs';
import {stations,measureApproach} from '../tools/nz-tunnel-fit.mjs';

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
