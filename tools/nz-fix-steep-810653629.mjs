// Correct the audited section of an existing NZP1 profile. The source
// profile and 1 m samples are pinned so a different map cannot be altered.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {gradeProfile} from '../src/js/world/road-network/nz-road-grades.mjs';
import {decodeProfileTile} from '../src/js/world/road-network/nz-profile-tiles.mjs';
import {encodeProfileTile} from './nz-road-profiles.mjs';
import {out,manifest,readManifest,verifyProfiles} from './nz-road-profile-files.mjs';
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
  const m=readManifest();if(!m?.regions?.waikato)throw Error('Waikato road profiles are not installed');
  if(m.provenance?.repairs?.some(r=>r.way===ID)){verifyProfiles(m);return 'already installed'}
  const chunk=m.regions.waikato.chunks.find(c=>c.hash===ORIGINAL);if(!chunk)throw Error('Original source tile not found');
  const original=fs.readFileSync(path.join(out,ORIGINAL+'.gz'));if(digest(original)!==ORIGINAL)throw Error('Source tile hash mismatch');
  const entries=decodeProfileTile(gunzipSync(original));const row=entries.get(ID);if(!row)throw Error('Road profile missing');
  const survey=JSON.parse(fs.readFileSync(new URL('../reference/nz-road-audits/810653629.json',import.meta.url)));
  if(survey.way!==ID)throw Error('Unexpected survey');entries.set(ID,repairSteepProfile(row,survey.samples));
  const gz=gzipSync(encodeProfileTile([...entries]),{level:9}),sha=digest(gz),file=path.join(out,sha+'.gz');
  if(!fs.existsSync(file)){fs.writeFileSync(file+'.tmp',gz);fs.renameSync(file+'.tmp',file)}
  chunk.hash=sha;m.regions.waikato.stats.bytes+=gz.length-original.length;
  m.provenance??={};m.provenance.repairs??=[];m.provenance.repairs.push({way:ID,source:'LINZ BH32 1m DEM',originalChunk:ORIGINAL,replacementChunk:sha,survey:'reference/nz-road-audits/810653629.json'});
  verifyProfiles(m);fs.writeFileSync(manifest+'.tmp',JSON.stringify(m)+'\n');fs.renameSync(manifest+'.tmp',manifest);
  return {way:ID,original:ORIGINAL,replacement:sha};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(install());
