import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readOverrides,planOverrides} from '../tools/nz-road-overrides.mjs';
import {readManifest,out} from '../tools/nz-road-profile-files.mjs';
import {publishProfiles,encodeProfileTile} from '../tools/nz-road-profiles.mjs';
import {profileWindow} from '../src/js/world/road-network/nz-profile-tiles.mjs';
import {repairGravelProfile} from '../tools/nz-fix-steep-812293672.mjs';

function fixture(no=20,reverse=false){
  const list=readOverrides(),r=list.profiles.find(x=>x.no===no);
  list.profiles=[r];
  const line=r.gameXZ.map(([x,z],i)=>[x,z,0,r.junctions.includes(i)?55+i:0]);
  if(reverse)line.reverse();
  const roads=[[r.way,0,r.width,0,r.rank,r.oneway,r.lanes,line.flat()]];
  const index={[r.sheet]:{etags:[r.demETag]}};
  const p=new Int32Array(6+r.controls);
  p.set([...line[0].slice(0,2),...line.at(-1).slice(0,2),0,r.lengthCm]);
  const at=i=>6+(reverse?r.controls-1-i:i);
  r.beforeMm.forEach((v,i)=>p[at(i+r.first)]=v);
  const run=()=>{
    const plan=planOverrides(list,index,()=>roads);
    const result=plan.apply(r.region,new Map([[roads[0][0],p]]));
    return {...result,...plan.report[0]};
  };
  return {list,r,p,at,roads,index,run};
}

test('only reviewed overrides can write and the BU24 values reproduce the survey fit',()=>{
  const {r,p,run,list}=fixture();
  assert.equal(list.pending.length,23);
  assert.equal(list.pending.filter(x=>x.kind==='alignment').length,13);
  const {original,samples}=JSON.parse(fs.readFileSync('reference/nz-road-audits/'+r.survey));
  p.set(original);
  assert.equal(run().state,'applied');
  assert.deepEqual(p,repairGravelProfile(Int32Array.from(original),samples));
  assert.equal(run().changed,false);
  assert.equal(run().state,'present');
});

test('an unambiguous re-ID works in either direction and pins only the correct tile',async()=>{
  for(const reverse of [false,true]){
    const {r,p,at,roads,run}=fixture(23,reverse);
    const id=roads[0][0]=33;
    p[at(3)]=123450;
    const result=run();
    assert.equal(result.state,'applied');
    assert.equal(result.dir,reverse?-1:1);
    assert.equal(p[at(3)],123450);
    r.afterMm.forEach((v,i)=>assert.equal(p[at(r.first+i)],v));
    const get=profileWindow([{b:[0,0,1,1],url:'ok',pins:result.pins},{b:[10,10,11,11],url:'old'}],
      async()=>encodeProfileTile([[id,p]]));
    const interval=(await get(0,0,1)).get(id).surveyedInterval;
    assert.deepEqual(interval,reverse?[r.lengthCm*.01-852,r.lengthCm*.01-340]:[340,852]);
    assert.equal((await get(10,10,1)).get(id).surveyedInterval,undefined);
  }
});

test('new junctions, ambiguous matches, changed data and splits never overwrite the new map',()=>{
  for(const change of [
    ({roads})=>roads[0][7][7]=987,
    ({roads})=>roads[0][7][4]++,
    ({roads})=>roads[0][7].splice(4,4),
    ({roads})=>roads.push([37,...roads[0].slice(1)]),
    ({roads})=>roads[0][3]=1,
    ({r,index})=>index[r.sheet].etags[0]='different',
    ({r,index})=>index[r.sheet].updates=[{etag:'new'}],
    ({p})=>p[5]++,
    ({p})=>p[80]+=10
  ]){
    const f=fixture();
    change(f);
    const before=f.p.slice(),result=f.run();
    assert.equal(result.state,'review');
    assert.equal(result.changed,false);
    assert.deepEqual(result.pins,[]);
    assert.deepEqual(f.p,before);
  }
});

test('a new fit following the measured heights is left alone',()=>{
  const {r,p,run}=fixture();
  const {samples}=JSON.parse(fs.readFileSync('reference/nz-road-audits/'+r.survey));
  samples.forEach(([,h],i)=>p[59+i]=Math.round(h*100)*10);
  const before=p.slice();
  assert.equal(run().state,'resolved');
  assert.deepEqual(p,before);
});

const manifest=readManifest();
const repairs=manifest?.provenance?.repairs;
test('offline replay from the two uncorrected imported tiles reproduces both installed tiles',{
  skip:repairs?.length!==2||repairs.some(r=>!fs.existsSync(out+'/'+r.originalChunk+'.gz'))
},()=>{
  const m=structuredClone(manifest);
  for(const r of repairs){
    const pack=Object.values(m.regions).find(t=>t.chunks.some(c=>c.hash===r.replacementChunk));
    pack.chunks.find(c=>c.hash===r.replacementChunk).hash=r.originalChunk;
    const size=h=>fs.statSync(out+'/'+h+'.gz').size;
    pack.stats.bytes+=size(r.originalChunk)-size(r.replacementChunk);
  }
  delete m.provenance.repairs;
  const changed=[];
  const {tiles,summary}=publishProfiles(m,(url,gz,file)=>{
    if(file)return;
    const repair=repairs.find(r=>url.includes(r.replacementChunk.slice(0,24)));
    assert.ok(repair);
    assert.deepEqual(gz,fs.readFileSync(out+'/'+repair.replacementChunk+'.gz'));
    changed.push(repair.way);
  });
  assert.equal(changed.length,2);
  assert.ok(summary.profiles.every(x=>x.state==='applied'));
  assert.deepEqual(tiles.flatMap(t=>t.pins||[]),[[810653629,340,852]]);
});
