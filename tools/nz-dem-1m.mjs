// Native LINZ NZ DEM 1 m COG windows, pinned to the national overview index.
import fs from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {fromArrayBuffer} from 'geotiff';
import proj4 from 'proj4';
import Lerc from 'lerc';
import {BLOCK,blockAt,demBlocks,demUrl,gridPoint} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {fetchRange} from '../src/js/world/terrain/nz-dem-source.mjs';

const project=proj4('+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',
  '+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m');
const xy=(x,z)=>project.forward([x,-z]);

// Collection order is intentionally oldest to newest. A window may meet
// different flights in a different order when its input roads are reversed.
export function nativeHeight(sources,e,n){
  for(let k=sources.length-1;k>=0;k--){
    const source=sources[k];
    const u=e-source.west,v=source.north-n;
    if(u<0||v<0||u>=source.width||v>=source.height)continue;
    const i=u%BLOCK+(v%BLOCK)*BLOCK;
    const b=source.tiles.get(Math.floor(v/BLOCK)*source.columns+Math.floor(u/BLOCK));
    const value=b?.pixels[0][i];
    if(b&&(!b.mask||b.mask[i])&&value>=-200&&value<=4000)return value;
  }
  return NaN;
}

export function demReader(index,{offline=false,cache='.map-cache/road-dem/native',
  persist=true,reuse=0,stats={},concurrency=6,project=xy,fetchBlock=fetchRange}={}){
  const sheets=new Map(),recent=new Map();
  if(persist)fs.mkdirSync(cache,{recursive:true});
  Object.assign(stats,{downloaded:0,requests:0,diskHits:0,memoryHits:0,peakBlocks:0});
  async function read(sheet,key,offset,size,region){
    const etag=region?.etag||index[sheet].etags[0],file=cache+'/'+etag.replaceAll('"','')+'_'+key;
    const url=region?'https://nz-elevation.s3-ap-southeast-2.amazonaws.com/'+region.key:demUrl(sheet,false);
    if(fs.existsSync(file)&&fs.statSync(file).size===size){
      stats.diskHits++;
      return Uint8Array.from(fs.readFileSync(file)).buffer;
    }
    if(offline)throw Error('Missing cached 1 m DEM '+sheet+' '+key+' (run without --offline)');
    for(let i=0;i<4;i++){
      try{
        if(i)await delay(500*2**(i-1));
        const data=await fetchBlock(url,[offset,size],etag);
        stats.downloaded+=size;
        stats.requests++;
        if(!persist)return data;
        const tmp=file+'.'+process.pid+'.tmp';
        fs.writeFileSync(tmp,new Uint8Array(data));
        fs.renameSync(tmp,file);
        return data;
      }catch(e){if(i===3)throw Error('DEM '+sheet+' '+key+': '+e.message,{cause:e})}
    }
  }
  async function header(sheet,region){
    const id=region?.key||sheet;
    if(sheets.has(id))return sheets.get(id);
    const bytes=await read(sheet,'header',0,region?16384:65536,region);
    const image=await (await fromArrayBuffer(bytes)).getImage();
    const [west,,,north]=image.getBoundingBox(),d=image.getFileDirectory();
    const width=region?4800:24000,height=region?7200:36000;
    if(image.getGeoKeys().ProjectedCSTypeGeoKey!==2193||image.getGDALNoData()!==-9999||
      image.getWidth()!==width||image.getHeight()!==height||image.getTileWidth()!==BLOCK||
      image.getTileHeight()!==BLOCK||d.getValue('Compression')!==34887||
      blockAt(...gridPoint(west+1,north-1)).sheet!==sheet)throw Error('Unexpected 1 m DEM '+sheet);
    const source={west,north,width,height,region,columns:Math.ceil(width/BLOCK),
      offsets:await d.loadValue('TileOffsets'),lengths:await d.loadValue('TileByteCounts')};
    sheets.set(id,source);
    return source;
  }
  // Request the union of all native tiles. Include adjacent sheets for
  // bilinear interpolation across boundaries and the short last tile.
  return async function window(points){
    const wanted=new Map();
    for(const [x,z,r] of points){
      const [e,n]=project(x,z),radius=r+3;
      for(const {sheet} of demBlocks(...gridPoint(e,n),radius)){
        if(!index[sheet])continue;
        if(!wanted.has(sheet))wanted.set(sheet,new Map());
        const layers=wanted.get(sheet);
        const [gu,gv]=gridPoint(e,n);
        const block=blockAt(gu,gv);
        const u0=(gu-block.u+block.index%6*BLOCK)*8,v0=(gv-block.v+Math.floor(block.index/6)*BLOCK)*8;
        for(const region of [null,...index[sheet].updates||[]]){
          if(!region&&!index[sheet].etags[0])continue;
          if(region&&block.sheet===sheet&&(region.x*8>u0+radius||region.y*8>v0+radius||
             region.x*8+4800<u0-radius||region.y*8+7200<v0-radius))continue;
          if(!layers.has(region))layers.set(region,{...await header(sheet,region),tiles:new Map()});
          const {west,north,tiles,lengths,columns,width,height}=layers.get(region);
          const u=e-west,v=north-n;
          for(let j=Math.floor(Math.max(0,v-radius)/BLOCK);j*BLOCK<Math.min(height,v+radius);j++){
            for(let i=Math.floor(Math.max(0,u-radius)/BLOCK);i*BLOCK<Math.min(width,u+radius);i++){
              const k=j*columns+i;
              if(lengths[k])tiles.set(k,null);
            }
          }
        }
      }
    }
    const tasks=[];
    let count=0;
    for(const [sheet,layers] of wanted)for(const {tiles,lengths,offsets,region} of layers.values())for(const key of tiles.keys()){
      count++;
      const id=(region?.key||sheet)+'/'+key;
      if(recent.has(id)){
        const tile=recent.get(id);
        recent.delete(id);
        recent.set(id,tile);
        tiles.set(key,tile);
        stats.memoryHits++;
        continue;
      }
      tasks.push(async()=>{
        const data=await read(sheet,key,offsets[key],lengths[key],region);
        const tile=Lerc.decode(data);
        if(tile.width!==BLOCK||tile.height!==BLOCK||tile.pixels.length!==1)throw Error('Unexpected DEM tile '+key);
        tiles.set(key,tile);
        if(reuse){
          recent.set(id,tile);
          if(recent.size>reuse)recent.delete(recent.keys().next().value);
        }
      });
    }
    async function worker(){while(tasks.length)await tasks.shift()()}
    stats.peakBlocks=Math.max(stats.peakBlocks,count);
    await Promise.all(Array.from({length:concurrency},worker));
    const ordered=new Map();
    for(const [sheet,layers] of wanted){
      ordered.set(sheet,[null,...index[sheet].updates||[]].map(p=>layers.get(p)).filter(Boolean));
    }
    function pixel(e,n){
      const layers=ordered.get(blockAt(...gridPoint(e+.5,n-.5)).sheet);
      return layers?nativeHeight(layers,e,n):NaN;
    }
    return (x,z)=>{
      const [e,n]=project(x,z),u=e-.5,v=n+.5,i=Math.floor(u),j=Math.ceil(v),f=u-i,g=j-v;
      return (1-f)*((1-g)*pixel(i,j)+g*pixel(i,j-1))+f*((1-g)*pixel(i+1,j)+g*pixel(i+1,j-1));
    };
  };
}
