// Reproduce the BU24 gravel-road correction from the audited LINZ transects.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {gradeProfile} from '../src/js/world/road-network/nz-road-grades.mjs';
import {installAuditedProfile} from './nz-install-audited-profile.mjs';

const digest=data=>createHash('sha256').update(data).digest('hex');
export function repairGravelProfile(p,samples){
  if(digest(p)!=='ce0de6ffa02e1315c8f3d95c950bbea0fe3c9aa970232801fcfe94fca7c30307')
    throw Error('Unexpected original profile');
  if(digest(JSON.stringify(samples))!=='e0911262a42a736020dbbcea93742232e6562ca54f36bdd0f4500c5dc37e8bed')
    throw Error('Unexpected BU24 survey');
  const first=53,step=p[5]*.01/(p.length-7),next=p.slice();
  // Sample chainages were rounded separately from NZP1. Use only accepted
  // transects and interpolate by distance to the exact control stations.
  const valid=samples.filter(s=>s[2]),d=samples.map((_,i)=>step*i);
  const h=d.map((offset,i)=>{
    if(!i || i===d.length-1)return p[6+first+i]*.001;
    const station=first*step+offset;
    const k=valid.findIndex(([x])=>x>=station);
    const [a,y]=valid[k-1],[b,z]=valid[k];
    return y+(z-y)*(station-a)/(b-a);
  });
  // Leave headroom for centimetre rounding and runtime cubic interpolation.
  const fitted=gradeProfile(d,h,.315);
  for(let i=1;i<fitted.length-1;i++){
    const y=(fitted[i-1]+2*fitted[i]+fitted[i+1])/4;
    next[6+first+i]=Math.round(y*100)*10;
  }
  return next;
}

export function install(){
  return installAuditedProfile({
    region:'marlborough',way:812293672,source:'LINZ BU24 1m DEM/DSM',
    originalChunk:'2b542a3cda0bfaaac4be10ec042ec33f65ff2267860501ddba3dd9d2d9749fc2',
    repair:repairGravelProfile
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(install());
