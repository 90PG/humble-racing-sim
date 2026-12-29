// Keep audited edits independent of tile membership, compression and OSM IDs.
// Match the full packed way, then compare only the affected NZP1 controls.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {profileHeight} from '../src/js/world/road-network/nz-hill-profiles.mjs';

const audit=new URL('../reference/nz-road-audits/',import.meta.url);
const read=name=>JSON.parse(fs.readFileSync(new URL(name,audit)));
export function readOverrides(){
  const list=read('overrides.json');
  if(list.version!==1)throw Error('Unknown NZ override format');
  const ids=new Set(list.pending.map(r=>r.way));
  for(const r of list.profiles){
    const {way,first,controls,beforeMm:a,afterMm:b}=r;
    if(ids.has(way)||r.confidence!=='reviewed'||!Number.isInteger(first)||first<0||
       first+a.length>controls||a.length<3||a.length!==b.length||
       a[0]!==b[0]||a.at(-1)!==b.at(-1)||!r.gameXZ?.length||
       [...a,...b].some(v=>!Number.isSafeInteger(v)||v%10)||
       b.some((v,i)=>i&&Math.abs(v-b[i-1])>.325*r.lengthCm*10/(controls-1))||
       r.pin&&!(r.pin[0]>=0&&r.pin[0]<r.pin[1]&&r.pin[1]<=r.lengthCm*.01))
      throw Error('Invalid NZ override '+way);
    ids.add(way);
    const raw=fs.readFileSync(new URL(r.survey,audit));
    const survey=JSON.parse(raw);
    if(createHash('sha256').update(raw).digest('hex')!==r.surveySha256||
       survey.way!==way||Math.round(survey.roadLengthMetres*100)!==r.lengthCm)
      throw Error('Unmatched survey '+way);
    r.samples=survey.samples.filter(s=>s[2]!==false);
  }
  return list;
}

// Packed graph keys are renumbered between imports. Their locations matter.
function orientation(r,[,,width,structure,rank,oneway,lanes,p]){
  const n=r.gameXZ.length;
  if(structure||rank!==r.rank||width!==r.width||oneway!==r.oneway||lanes!==r.lanes||p.length!==4*n)return 0;
  for(const dir of [1,-1]){
    if(dir===-1&&oneway)continue;
    if(r.gameXZ.every(([x,z],i)=>{
      const k=4*(dir>0?i:n-1-i);
      return p[k]===x&&p[k+1]===z&&p[k+2]===0&&!!p[k+3]===r.junctions.includes(i);
    }))return dir;
  }
  return 0;
}

function match(r,roads,index){
  const src=index[r.sheet];
  if(!r.demETag||src?.etags?.[0]!==r.demETag||
     JSON.stringify((src?.updates||[]).map(p=>[p.key,p.x,p.y,p.etag]))!==JSON.stringify(r.updates))
    return {reason:'survey-changed'};
  let found;
  for(const row of roads){
    const dir=orientation(r,row);
    if(!dir){
      if(row[0]===r.way)return {reason:'geometry-changed'};
      continue;
    }
    if(found)return {reason:'ambiguous'};
    found={way:row[0],dir};
  }
  return found||{reason:'missing-or-split'};
}

function compare(r,p,dir){
  const n=r.controls,offset=i=>6+(dir>0?i:n-1-i);
  const start=r.gameXZ.at(dir>0?0:-1),end=r.gameXZ.at(dir>0?-1:0);
  if(p.length!==6+n||p[5]!==r.lengthCm||p[4]||p[0]!==start[0]||p[1]!==start[1]||
     p[2]!==end[0]||p[3]!==end[1])return 'profile-geometry-changed';
  const equal=values=>values.every((v,i)=>p[offset(r.first+i)]===v);
  if(equal(r.afterMm))return 'present';
  if(equal(r.beforeMm)){
    r.afterMm.forEach((v,i)=>{p[offset(r.first+i)]=v});
    return 'applied';
  }
  // A new fit can already follow the observations. Never replace a changed
  // profile, even when it still disagrees with the audit.
  if(r.samples.length&&r.samples.every(([d,y])=>{
    const u=d*100/r.lengthCm;
    return Math.abs(profileHeight(p,dir>0?u:1-u)-y)<.5;
  }))return 'resolved';
  return 'heights-changed';
}

export function planOverrides(list,index,loadRegion){
  const report=[],targets=new Map(),regions=new Map();
  for(const r of list.profiles){
    if(!regions.has(r.region))regions.set(r.region,loadRegion(r.region));
    const roads=regions.get(r.region);
    const {way,dir,reason}=roads?match(r,roads,index):{reason:'region-unavailable'};
    const status={sourceWay:r.way,region:r.region,way,dir,state:'review',reason:reason||'profile-missing'};
    report.push(status);
    if(!way)continue;
    if(targets.has(way))throw Error('Conflicting NZ overrides '+way);
    targets.set(way,{r,dir,status});
  }
  return {report,pending:list.pending.length,apply(region,rows){
    let changed=false;
    const pins=[];
    for(const [way,{r,dir,status}] of targets){
      if(region!==r.region||!rows.has(way))continue;
      const result=compare(r,rows.get(way),dir);
      if(!['applied','present','resolved'].includes(result)){status.reason=result;continue}
      status.state=result;
      delete status.reason;
      if(result==='applied')changed=true;
      if(result!=='resolved'&&r.pin){
        const [lo,hi]=r.pin,length=r.lengthCm*.01;
        pins.push(dir>0?[way,lo,hi]:[way,length-hi,length-lo]);
      }
    }
    return {changed,pins};
  }};
}
