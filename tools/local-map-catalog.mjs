// The build is the trust anchor. A selected folder/ZIP cannot supply its own
// content hashes. Only map data belongs here, never scripts, URLs or saves.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {demRevision} from '../src/js/world/terrain/nz-dem-grid.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export function mapCatalog(){
  const entries=new Map();
  function add(path,bytes){
    if(!/^data\/(?:[\w-]+\/)*[\w-]+\.gz(?:\.part\d+)?$/.test(path))
      throw Error('Not a map asset: '+path);
    entries.set(path.slice(5),[bytes.length,hash(bytes)]);
  }
  // Offline bakes store one digest and source revision per block. Keeping
  // valid rows independently allows a map update to invalidate just one sheet.
  function addOverview(dir,index){
    if(!fs.existsSync(dir))return;
    const file=join(dir,'index.json');
    const baked=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')).files:{};
    for(const [sheet,source] of Object.entries(index)){
      for(const tile of Object.keys(source.tiles)){
        const key=sheet+'-'+tile,path='dem8/'+key+'.gz';
        if(entries.has(path))continue;
        const filename=join(dir,key+'.gz'),pair=baked?.[key];
        const revision=demRevision(Number(tile),source);
        if(Array.isArray(pair)&&/^[a-f0-9]{64}$/.test(pair[0])&&pair[1]===revision){
          const length=fs.statSync(filename,{throwIfNoEntry:false})?.size||0;
          entries.set(path,[length,pair[0]]);
        }else if(fs.existsSync(filename)&&fs.existsSync(filename+'.rev')&&
            fs.readFileSync(filename+'.rev','utf8')===revision){
          // An individual window bake need not have a nationwide index.
          add('data/'+path,fs.readFileSync(filename));
        }
      }
    }
  }
  function emit(write){
    if(!entries.size)return '';
    const path='data/local-map-index.gz';
    const files=Object.fromEntries([...entries].sort(([a],[b])=>a<b?-1:a>b?1:0));
    const bytes=gzipSync(JSON.stringify({version:1,files}));
    const sha=hash(bytes);
    write(path,bytes);
    return 'window.LOCAL_MAP_INDEX='+JSON.stringify({url:path+'?v='+sha.slice(0,12),sha})+';\n';
  }
  return {add,addOverview,emit};
}
