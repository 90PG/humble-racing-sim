import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {repairGravelProfile} from '../tools/nz-fix-steep-812293672.mjs';
import {profileHeight} from '../src/js/world/road-network/nz-hill-profiles.mjs';
import {applyRoadProfiles} from '../src/js/world/road-network/nz-profile-tiles.mjs';
import {fitNzRoadGrades,reconcileNzGrades} from '../src/js/world/road-network/nz-road-grades.mjs';

const {original,samples,gameXZ,way,roadLengthMetres:length}=JSON.parse(fs.readFileSync('reference/nz-road-audits/812293672.json'));
const p=Int32Array.from(original),n=p.length-7;
test('BU24 keeps both boundaries, rejects changed inputs and improves accepted samples',()=>{
  const q=repairGravelProfile(p,samples);
  assert.throws(()=>repairGravelProfile(q,samples),/original/);
  assert.throws(()=>repairGravelProfile(p,samples.slice(1)),/survey/);
  assert.deepEqual(q.slice(0,60),p.slice(0,60));
  assert.equal(q.at(-1),p.at(-1));
  samples.forEach(([d],i)=>assert.ok(Math.abs(d-(53+i)*length/n)<.09));
  const valid=samples.filter(s=>s[2]);
  assert.equal(valid.length,78);
  const rms=row=>Math.sqrt(valid.reduce((sum,[d,h])=>sum+(profileHeight(row,d/length)-h)**2,0)/valid.length);
  assert.ok(rms(p)>4 && rms(q)<1.3);
  let prev=profileHeight(q,0);
  for(let i=1;i<=100*n;i++){
    const y=profileHeight(q,i/(100*n));
    assert.ok(y>=prev && (y-prev)*100*n/length<.32);
    prev=y;
  }
});

test('BU24 survives runtime fitting in both directions without a special survey flag',()=>{
  const q=repairGravelProfile(p,samples);
  for(const reverse of [false,true])for(const spacing of [2.5,19]){
    const vertices=reverse?gameXZ.slice().reverse():gameXZ;
    const points=[vertices[0]];
    for(let i=1;i<vertices.length;i++){
      const [a,b]=vertices[i-1],[x,z]=vertices[i];
      const steps=Math.ceil(Math.hypot(x-a,z-b)/spacing);
      for(let k=1;k<=steps;k++)points.push([a+(x-a)*k/steps,b+(z-b)*k/steps]);
    }
    const end=points.length-1,P=new Float64Array(points.length*4);
    const levels=new Int16Array(points.length),owners=new Uint32Array(points.length);
    const roads=[{id:way,rank:5,structure:0,_start:0,_end:end,anchors:[]}],joins=new Map();
    let distance=0;
    points.forEach(([x,z],i)=>{
      if(i)distance+=Math.hypot(x-points[i-1][0],z-points[i-1][1]);
      P.set([x,0,z,distance],i*4);
    });
    assert.ok(Math.abs(distance-length)<.01);
    [...applyRoadProfiles(new Map([[way,q]]),P,levels,owners,roads,joins)];
    fitNzRoadGrades(P,owners,roads,joins);
    [...reconcileNzGrades(P,owners,roads,joins,levels)];
    for(let i=0;i<=end;i++){
      const u=P[4*i+3]/distance;
      assert.ok(Math.abs(P[4*i+1]-profileHeight(q,reverse?1-u:u))<.001);
    }
  }
});
