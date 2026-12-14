// Native LINZ NZ DEM 1 m COG windows, pinned to the national overview index.
import fs from 'node:fs';
import {fromArrayBuffer} from 'geotiff';
import proj4 from 'proj4';
import Lerc from 'lerc';
import {BLOCK,blockAt,demBlocks,demUrl,gridPoint} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {fetchRange} from '../src/js/world/terrain/nz-dem-source.mjs';

const project=proj4('+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',
  '+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m');
const xy=(x,z)=>project.forward([x,-z]);
const columns=Math.ceil(24000/BLOCK);

export function demReader(index,{offline=false,cache='.map-cache/road-dem/native'}={}){
  const sheets=new Map();
  fs.mkdirSync(cache,{recursive:true});
  async function read(sheet,key,offset,size){
    const etag=index[sheet].etags[0],file=cache+'/'+etag.replaceAll('"','')+'_'+key;
    if(fs.existsSync(file)&&fs.statSync(file).size===size)return Uint8Array.from(fs.readFileSync(file)).buffer;
    if(offline)throw Error('Missing cached 1 m DEM '+sheet+' '+key+' (run without --offline)');
    for(let i=0;i<4;i++){
      try{
        const data=await fetchRange(demUrl(sheet,false),[offset,size],etag);
        const tmp=file+'.'+process.pid+'.tmp';
        fs.writeFileSync(tmp,new Uint8Array(data));
        fs.renameSync(tmp,file);
        return data;
      }catch(e){if(i===3)throw Error('DEM '+sheet+' '+key+': '+e.message,{cause:e})}
    }
  }
  async function header(sheet){
    if(sheets.has(sheet))return sheets.get(sheet);
    const bytes=await read(sheet,'header',0,65536);
    const image=await (await fromArrayBuffer(bytes)).getImage();
    const [west,,,north]=image.getBoundingBox(),d=image.getFileDirectory();
    if(image.getGeoKeys().ProjectedCSTypeGeoKey!==2193||image.getGDALNoData()!==-9999||
      image.getWidth()!==24000||image.getHeight()!==36000||image.getTileWidth()!==BLOCK||
      image.getTileHeight()!==BLOCK||d.getValue('Compression')!==34887||
      blockAt(...gridPoint(west+1,north-1)).sheet!==sheet)throw Error('Unexpected 1 m DEM '+sheet);
    const source={west,north,offsets:await d.loadValue('TileOffsets'),lengths:await d.loadValue('TileByteCounts')};
    sheets.set(sheet,source);
    return source;
  }
  // Request the union of all native tiles. Include adjacent sheets for
  // bilinear interpolation across boundaries and the short last tile.
  return async function window(points){
    const wanted=new Map();
    for(const [x,z,r] of points){
      const [e,n]=xy(x,z),radius=r+3;
      for(const {sheet} of demBlocks(...gridPoint(e,n),radius)){
        if(!index[sheet]?.etags[0])continue;
        if(!wanted.has(sheet))wanted.set(sheet,{...await header(sheet),tiles:new Map()});
        const {west,north,tiles,lengths}=wanted.get(sheet);
        const u=e-west,v=north-n;
        for(let j=Math.floor(Math.max(0,v-radius)/BLOCK);j*BLOCK<Math.min(36000,v+radius);j++){
          for(let i=Math.floor(Math.max(0,u-radius)/BLOCK);i*BLOCK<Math.min(24000,u+radius);i++){
            const k=j*columns+i;
            if(lengths[k])tiles.set(k,null);
          }
        }
      }
    }
    const tasks=[];
    for(const [sheet,{tiles,lengths,offsets}] of wanted)for(const key of tiles.keys()){
      tasks.push(async()=>{
        const data=await read(sheet,key,offsets[key],lengths[key]);
        const tile=Lerc.decode(data);
        if(tile.width!==BLOCK||tile.height!==BLOCK||tile.pixels.length!==1)throw Error('Unexpected DEM tile '+key);
        tiles.set(key,tile);
      });
    }
    async function worker(){while(tasks.length)await tasks.shift()()}
    await Promise.all(Array.from({length:6},worker));
    function pixel(e,n){
      const source=wanted.get(blockAt(...gridPoint(e+.5,n-.5)).sheet);
      if(!source)return NaN;
      const u=e-source.west,v=source.north-n,i=u%BLOCK+(v%BLOCK)*BLOCK;
      const b=source.tiles.get(Math.floor(v/BLOCK)*columns+Math.floor(u/BLOCK));
      const value=b?.pixels[0][i];
      return b&&(!b.mask||b.mask[i])&&value>=-200&&value<=4000?value:NaN;
    }
    return (x,z)=>{
      const [e,n]=xy(x,z),u=e-.5,v=n+.5,i=Math.floor(u),j=Math.ceil(v),f=u-i,g=j-v;
      return (1-f)*((1-g)*pixel(i,j)+g*pixel(i,j-1))+f*((1-g)*pixel(i+1,j)+g*pixel(i+1,j-1));
    };
  };
}
