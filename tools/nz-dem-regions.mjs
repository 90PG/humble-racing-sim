// The national 1 m mosaic can lag an individual regional flight. Compare
// acquisition dates per NZTopo10 sheet, then fetch only intersecting overview blocks.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fromArrayBuffer} from 'geotiff';
import {setTimeout as delay} from 'node:timers/promises';
import {BLOCK,demUrl,gridPoint,blockAt} from '../src/js/world/terrain/nz-dem-grid.mjs';

const cache='.map-cache/road-dem/stac/',base='https://nz-elevation.s3-ap-southeast-2.amazonaws.com/';
const checksum=b=>'1220'+createHash('sha256').update(b).digest('hex');
const year=name=>Number(name.match(/_(?:\d{4}-)?(\d{4})$/)?.[1]||0);
const tilePattern=/^([A-Z]{2}\d{2})_10000_0([1-5])0([1-5])$/;
async function each(items,fn){
  let cursor=0;
  async function worker(){
    while(cursor<items.length){
      const item=items[cursor++];
      for(let n=0;n<4;n++)try{await fn(item);break}
      catch(e){if(n===3)throw e;await delay(700*2**n)}
    }
  }
  await Promise.all(Array.from({length:6},worker));
}

function save(file,buf){
  fs.mkdirSync(file.slice(0,file.lastIndexOf('/')),{recursive:true});
  const tmp=file+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,buf);fs.renameSync(tmp,file);
}

async function metadata(key,hash,force){
  const file=cache+key;
  if(fs.existsSync(file)&&!force){
    const buf=fs.readFileSync(file);
    if(!hash||checksum(buf)===hash)return JSON.parse(buf);
  }
  const res=await fetch(base+key,{signal:AbortSignal.timeout(35000)});
  if(!res.ok)throw Error(key+' '+res.status);
  const body=Buffer.from(await res.arrayBuffer());
  if(hash&&checksum(body)!==hash)throw Error('STAC digest mismatch '+key);
  const data=JSON.parse(body);
  save(file,body);
  return data;
}

export async function nationalSources(index,{offline=false,refresh=false}={}){
  const sources={};
  await each(Object.keys(index).filter(sheet=>index[sheet].etags[0]),async sheet=>{
    const key=demUrl(sheet,false).slice(base.length).replace('.tiff','.json');
    const item=offline?JSON.parse(fs.readFileSync(cache+key)):await metadata(key,null,refresh);
    if(item.id!==sheet||!item.links?.length)throw Error('Unexpected STAC '+sheet);
    for(const {rel,href} of item.links){
      if(rel!=='derived_from')continue;
      const tile=href.split('/').at(-1).replace('.json','');
      if(tilePattern.test(tile))(sources[tile]??=[]).push(href.split('/')[4]);
    }
  });
  for(const names of Object.values(sources))names.sort();
  return sources;
}

export function newerSheet(tile,name,sources,completed=new Map()){
  const dates=sources[tile]||[];
  const end=id=>completed.get(id)||Date.UTC(year(id),11,31);
  return end(name)>Math.max(0,...dates.map(end));
}

async function overview({path,tile,link,x,y,sheet}){
  const item=await metadata(path+tile+'.json',link['file:checksum']);
  const image=item.assets.visual;
  if(image.href!=='./'+tile+'.tiff'||!/^1220[a-f0-9]{64}$/.test(image['file:checksum']))
    throw Error('Invalid regional DEM '+tile);
  const key=path+tile+'.tiff';
  const file=cache+image['file:checksum']+'.overview';
  if(fs.existsSync(file))return JSON.parse(fs.readFileSync(file));
  const res=await fetch(base+key,{headers:{Range:'bytes=0-16383'},signal:AbortSignal.timeout(30000)});
  const etag=res.headers.get('etag'),signature=res.headers.get('x-amz-meta-multihash');
  if(res.status!==206||!res.headers.get('content-range')?.startsWith('bytes 0-16383/')||
     !etag||signature&&signature!==image['file:checksum']){
    await res.body.cancel();
    throw Error('Unverified regional range '+key+' '+res.status);
  }
  if(!signature){
    const original=await fetch(base+key,{headers:{'If-Match':etag},signal:AbortSignal.timeout(90000)});
    if(!original.ok||checksum(Buffer.from(await original.arrayBuffer()))!==image['file:checksum'])
      throw Error('Regional DEM checksum mismatch '+key);
  }
  const tif=await fromArrayBuffer(await res.arrayBuffer()),baseImage=await tif.getImage(),im=await tif.getImage(3);
  const [west,,,north]=baseImage.getBoundingBox(),d=im.getFileDirectory();
  const [u,v]=gridPoint(west,north),ref=blockAt(u+.1,v+.1);
  if(ref.sheet!==sheet||ref.u-ref.index%6*BLOCK+x!==u||ref.v-Math.floor(ref.index/6)*BLOCK+y!==v||
     baseImage.getGeoKeys().ProjectedCSTypeGeoKey!==2193||baseImage.getGDALNoData()!==-9999||
     im.getWidth()!==600||im.getHeight()!==900||im.getTileWidth()!==BLOCK||im.getTileHeight()!==BLOCK||
     d.getValue('Compression')!==34887||String(d.getValue('LercParameters'))!=='4,0')
    throw Error('Unexpected regional DEM format '+key);
  const offsets=await d.loadValue('TileOffsets'),sizes=await d.loadValue('TileByteCounts');
  const info={key,etag,x,y,ranges:[...sizes].map((n,i)=>n?[offsets[i],n]:null)};
  save(file,JSON.stringify(info));
  return info;
}

export async function regionalUpdates(index,refresh){
  const sources=await nationalSources(index,{refresh});
  const root=await metadata('catalog.json',null,refresh),choices=[];
  const collections=root.links.filter(l=>l.rel==='child'&&
    /^\.\/[\w-]+\/[\w-]+_\d{4}(?:-\d{4})?\/dem_1m\/2193\/collection\.json$/.test(l.href));
  if(!collections.length)throw Error('Missing LINZ regional collections');
  const completed=new Map(),flights=[];
  await each(collections,async l=>{
    const key=l.href.slice(2),path=key.slice(0,-'collection.json'.length),name=path.split('/')[1];
    const data=await metadata(key,l['file:checksum']);
    if(data.license!=='CC-BY-4.0'||data.gsd!==1)return;
    // Directory names are stable even when a multi-year flight is
    // extended. The STAC acquisition interval reflects the extension.
    const end=Math.max(...(data.extent.temporal?.interval||[]).map(r=>Date.parse(r[1])).filter(Number.isFinite));
    completed.set(name,Number.isFinite(end)?end:Date.UTC(year(name),11,31));
    flights.push({name,data,path});
  });
  for(const {name,data,path} of flights){
    for(const link of data.links){
      if(link.rel!=='item')continue;
      const tile=link.href.slice(2,-5),m=tilePattern.exec(tile);
      if(!m||!index[m[1]]||!newerSheet(tile,name,sources,completed))continue;
      const sheet=m[1],x=(m[3]-1)*600,y=(m[2]-1)*900;
      if(!Object.keys(index[sheet].tiles).some(k=>{
        const u=k%6*BLOCK,v=Math.floor(k/6)*BLOCK;
        return x<u+BLOCK&&x+600>u&&y<v+BLOCK&&y+900>v;
      }))continue;
      choices.push({path,name,link,tile,sheet,x,y});
    }
  }
  choices.sort((a,b)=>completed.get(a.name)-completed.get(b.name)||a.path.localeCompare(b.path)||a.tile.localeCompare(b.tile));
  await each(choices,async c=>{c.info=await overview(c)});
  for(const {sheet,info} of choices)(index[sheet].updates??=[]).push(info);
  console.log({collections:collections.length,updates:choices.length,flights:[...new Set(choices.map(c=>c.name))]});
}
