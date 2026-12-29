// Replace a single audited NZP1 row without rebuilding any other road.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {decodeProfileTile} from '../src/js/world/road-network/nz-profile-tiles.mjs';
import {encodeProfileTile} from './nz-road-profiles.mjs';
import {out,manifest,readManifest,verifyProfiles} from './nz-road-profile-files.mjs';

const digest=b=>createHash('sha256').update(b).digest('hex');
export function installAuditedProfile({region,way,source,originalChunk,repair}){
  const m=readManifest(),pack=m?.regions?.[region];
  if(!pack)throw Error('Missing road profiles for '+region);
  const previous=m.provenance?.repairs?.find(r=>r.way===way);
  if(previous){
    if(previous.originalChunk!==originalChunk||!pack.chunks.some(c=>c.hash===previous.replacementChunk))
      throw Error('Unexpected installed repair for '+way);
    verifyProfiles(m);
    return 'already installed';
  }
  const chunk=pack.chunks.find(c=>c.hash===originalChunk);
  if(!chunk)throw Error('Original source tile not found');
  const original=fs.readFileSync(path.join(out,originalChunk+'.gz'));
  if(digest(original)!==originalChunk)throw Error('Source tile hash mismatch');
  const entries=decodeProfileTile(gunzipSync(original)),row=entries.get(way);
  if(!row)throw Error('Road profile missing');
  const survey='reference/nz-road-audits/'+way+'.json';
  const data=JSON.parse(fs.readFileSync(new URL('../'+survey,import.meta.url)));
  if(data.way!==way)throw Error('Unexpected survey');
  entries.set(way,repair(row,data.samples));
  const gz=gzipSync(encodeProfileTile([...entries]),{level:9}),sha=digest(gz),file=path.join(out,sha+'.gz');
  if(!fs.existsSync(file)){fs.writeFileSync(file+'.tmp',gz);fs.renameSync(file+'.tmp',file)}
  chunk.hash=sha;
  pack.stats.bytes+=gz.length-original.length;
  m.provenance??={};
  m.provenance.repairs??=[];
  m.provenance.repairs.push({way,source,originalChunk,replacementChunk:sha,survey});
  verifyProfiles(m);
  fs.writeFileSync(manifest+'.tmp',JSON.stringify(m)+'\n');
  fs.renameSync(manifest+'.tmp',manifest);
  return {way,original:originalChunk,replacement:sha};
}
