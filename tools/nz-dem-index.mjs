// Index the 8 m LERC ranges used by every class of road in the regional packs.
// No pixel payloads, service credentials or proprietary tile server required.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {setTimeout as delay} from 'node:timers/promises';
import {fromArrayBuffer} from 'geotiff';
import proj4 from 'proj4';
import {regionalUpdates} from './nz-dem-regions.mjs';
import {blockAt,demBlocks,demUrl,gridPoint,BLOCK,COLS,ROWS} from '../src/js/world/terrain/nz-dem-grid.mjs';

const cache='.map-cache/road-dem/headers';
fs.mkdirSync(cache,{recursive:true});
const transform=proj4('+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',
  '+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m');
const read=file=>fs.readFileSync(file,'utf8');
const source=read('src/js/world/road-network/061-japan.js');
const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad('))+'return nationDecodePack;')();
const regions=JSON.parse(read('tools/nz-regions.json')).prefectures;
const sheets=new Map(),seen=new Set();
const audit=process.argv.includes('--audit')?JSON.parse(read('src/data/nz-dem-index.json')):null;
const uncovered=new Set();
let controls=0,lidarControls=0,contourControls=0;
let metres=0;
function include(x,z){
  const [u,v]=gridPoint(...transform.forward([x,-z]));
  if(audit){
    const b=blockAt(u,v),ranges=audit[b.sheet]?.tiles[b.index];
    controls++;
    if(ranges?.[0])lidarControls++;
    else if(ranges?.[1])contourControls++;
    else uncovered.add(b.key);
    return;
  }
  for(const b of demBlocks(u,v,1600)){
    if(!sheets.has(b.sheet))sheets.set(b.sheet,new Set());
    sheets.get(b.sheet).add(b.index);
  }
}
for(const {id} of regions){
  const bytes=gunzipSync(fs.readFileSync('maps/nz-'+id+'.gz'));
  for(const [way,,,,,,,pts] of decode(Uint8Array.from(bytes).buffer).roads){
    if(seen.has(way))continue;
    seen.add(way);
    // At most 400 m between controls, including across long rural segments.
    let next=0;
    for(let i=4;i<pts.length;i+=4){
      const x=pts[i-4],z=pts[i-3],dx=pts[i]-x,dz=pts[i+1]-z,d=Math.hypot(dx,dz);
      for(;next<d;next+=audit?8:400)include(x+dx*next/d,z+dz*next/d);
      next-=d;metres+=d;
    }
    include(pts.at(-4),pts.at(-3));
  }
}
if(audit){
  const missing=controls-lidarControls-contourControls;
  console.log({ways:seen.size,km:metres/1000,controls,lidarControls,contourControls,missing,uncovered:[...uncovered]});
  process.exit(missing?1:0);
}
console.log({ways:seen.size,km:metres/1000,sheets:sheets.size,blocks:[...sheets.values()].reduce((n,set)=>n+set.size,0)});

async function header(sheet,contour){
  const file=cache+'/'+sheet+(contour?'-contour':'')+'.json';
  if(fs.existsSync(file)&&!process.argv.includes('--refresh'))return JSON.parse(read(file));
  const size=contour?8192:65536;
  const res=await fetch(demUrl(sheet,contour),{headers:{Range:'bytes=0-'+(size-1)},signal:AbortSignal.timeout(30000)});
  if(res.status===404){await res.body.cancel();return null}
  if(res.status!==206||!res.headers.get('content-range')?.startsWith('bytes 0-'+(size-1)+'/')){
    await res.body.cancel();
    throw Error(sheet+' invalid range '+res.status);
  }
  const tiff=await fromArrayBuffer(await res.arrayBuffer()),base=await tiff.getImage();
  const im=await tiff.getImage(contour?0:3),d=im.getFileDirectory();
  const [west,,,north]=base.getBoundingBox();
  const ref=blockAt(...gridPoint(west+1,north-1));
  if(base.getGeoKeys().ProjectedCSTypeGeoKey!==2193||ref.sheet!==sheet||base.getGDALNoData()!==-9999||
      im.getWidth()!==COLS||im.getHeight()!==ROWS||im.getTileWidth()!==BLOCK||im.getTileHeight()!==BLOCK||
      d.getValue('Compression')!==34887||String(d.getValue('LercParameters'))!=='4,0')throw Error('Unexpected LINZ format '+sheet);
  const offsets=await d.loadValue('TileOffsets'),lengths=await d.loadValue('TileByteCounts');
  const data={etag:res.headers.get('etag'),offsets:[...offsets],lengths:[...lengths]};
  fs.writeFileSync(file,JSON.stringify(data));
  return data;
}
const names=[...sheets.keys()].sort();
const tasks=names.flatMap(name=>[false,true].map(c=>[name,c]));
const results=new Map(),failed=[];
let count=0;
async function worker(){
  while(tasks.length){
    const [name,c]=tasks.shift();
    for(let attempt=0;attempt<4;attempt++){
      try{
        const data=await header(name,c);
        if(!results.has(name))results.set(name,[null,null]);
        results.get(name)[Number(c)]=data;
        break;
      }catch(e){
        if(attempt===3){console.error(name,c,e.message);failed.push([name,c])}
        else await delay(700*2**attempt);
      }
    }
    if(++count%50===0)console.log(count,name,c);
  }
}
await Promise.all(Array.from({length:8},worker));
if(failed.length)throw Error('Failed to index '+failed.length+' sources');
const index={};
let lidar=0,contours=0,empty=0;
for(const name of [...sheets.keys()].sort()){
  const sources=results.get(name),tiles={};
  for(const i of [...sheets.get(name)].sort((a,b)=>a-b)){
    const ranges=sources.map(s=>s?.lengths[i]?[s.offsets[i],s.lengths[i]]:null);
    if(ranges[0])lidar++;
    else if(ranges[1])contours++;
    else{empty++;continue}
    tiles[i]=ranges;
  }
  if(Object.keys(tiles).length)index[name]={etags:sources.map(s=>s?.etag),tiles};
}
await regionalUpdates(index,process.argv.includes('--refresh'));
fs.writeFileSync('src/data/nz-dem-index.json.tmp','{\n'+Object.entries(index)
  .map(([key,value])=>JSON.stringify(key)+':'+JSON.stringify(value)).join(',\n')+'\n}\n');
fs.renameSync('src/data/nz-dem-index.json.tmp','src/data/nz-dem-index.json');
console.log({lidar,contours,empty});
