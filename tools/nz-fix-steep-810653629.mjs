// Correct the audited section of an existing NZP1 profile. The source
// profile and 1 m samples are pinned so a different map cannot be altered.
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {gradeProfile} from '../src/js/world/road-network/nz-road-grades.mjs';
import {installAuditedProfile} from './nz-install-audited-profile.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const ID=810653629,ORIGINAL='2aa9d8e0cf74770b5540565732820a23b535cf72f867bfc738f85ca9cd439518';
const rowHash='7d8810ab15f8694a19c14cb284b9b10798e9ef844abf758b59c4564726d644d6';
export function repairSteepProfile(p,samples){
  if(digest(Buffer.from(p.buffer,p.byteOffset,p.byteLength))!==rowHash)throw Error('Unexpected original profile');
  const [first,last]=[samples[0][0],samples.at(-1)[0]],d=samples.map(([x])=>x-first),h=samples.map(([,y])=>y);
  if(first!==340||last!==852||samples.length!==65||samples.some(([x,y],i)=>x!==first+8*i||!Number.isFinite(y)))throw Error('Unexpected DEM observations');
  const fitted=gradeProfile(d,h,.32),next=p.slice(),n=p.length-7,length=p[5]*.01;
  for(let j=0;j<=n;j++){
    const station=length*j/n;if(station<=first||station>=last)continue;
    const u=(station-first)/8,k=Math.min(fitted.length-2,Math.floor(u)),v=u-k;
    const y=fitted[k]*(1-v)+fitted[k+1]*v;
    // Preserve the original approach across a short transition at each end.
    const q=Math.min(1,(station-first)/24,(last-station)/24),weight=q*q*(3-2*q);
    next[6+j]=Math.round((p[6+j]*(1-weight)+1000*y*weight)/10)*10;
  }
  return next;
}
export function install(){
  return installAuditedProfile({region:'waikato',way:ID,source:'LINZ BH32 1m DEM',originalChunk:ORIGINAL,repair:repairSteepProfile});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(install());
