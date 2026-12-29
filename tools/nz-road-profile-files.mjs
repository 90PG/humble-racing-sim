import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decodeProfileTile} from '../src/js/world/road-network/nz-profile-tiles.mjs';

const digest=b=>createHash('sha256').update(b).digest('hex');
const root=fileURLToPath(new URL('../',import.meta.url));
export const out=path.join(root,'maps/nz-road-profiles');
export const manifest=path.join(out,'index.json');
const regions=JSON.parse(fs.readFileSync(path.join(root,'tools/nz-regions.json'))).prefectures.map(r=>r.id);

export function currentInputs(){
  const hash=file=>digest(fs.readFileSync(path.join(root,file)));
  return digest(JSON.stringify([hash('src/data/nz-dem-index.json'),...regions.map(id=>hash('maps/nz-'+id+'.gz'))]));
}

// The manifest is the commit point. A stopped run leaves the last
// published survey available until its replacement has been checked.
export function readManifest(){
  if(!fs.existsSync(manifest))return;
  const m=JSON.parse(fs.readFileSync(manifest));
  if(m.format!=='NZP1'||!m.regions||!Object.keys(m.regions).length||
    Object.keys(m.regions).some(id=>!regions.includes(id)))throw Error('Invalid road profile manifest');
  return m;
}
export function verifyProfiles(m,emit,overlay){
  if(m.inputs!==currentInputs())throw Error('Road profile inputs changed. Run node tools/nz-road-profiles.mjs');
  const urls=[],ids=new Set();
  for(const [id,{chunks,stats}] of Object.entries(m.regions)){
    let count=0,controls=0,size=0;
    for(const {hash,b} of chunks){
      if(!/^[0-9a-f]{64}$/.test(hash)||b?.length!==4||!b.every(Number.isFinite))throw Error('Invalid road profile tile');
      const file=path.join(out,hash+'.gz'),gz=fs.readFileSync(file);
      if(digest(gz)!==hash)throw Error('Damaged profile tile '+hash);
      size+=gz.length;
      const rows=decodeProfileTile(gunzipSync(gz,{maxOutputLength:8000000}));
      for(const [way,row] of rows){
        if(ids.has(way))throw Error('Duplicate road profile '+way);
        ids.add(way);count++;controls+=row.length-6;
      }
      // Validate source bytes and totals before publishing any derived tile.
      const {bytes,pins}=overlay?.(id,rows)||{};
      if(emit){
        const url='data/profiles/'+(bytes?digest(bytes):hash).slice(0,24)+'.gz';
        emit(url,bytes||gz,bytes?null:file);
        urls.push(pins?.length?{b,url,pins}:{b,url});
      }
    }
    if(count!==stats.generated||controls!==stats.controls||size!==stats.bytes)
      throw Error('Incorrect profile totals '+id);
    if(stats.stations!=null&&(stats.native+stats.overview>stats.stations||
       stats.nativeWays+stats.interpolatedWays+stats.mixedWays+stats.overviewWays!==count))
      throw Error('Incorrect profile source totals '+id);
  }
  return urls;
}
