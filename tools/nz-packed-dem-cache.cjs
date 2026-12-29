#!/usr/bin/env node
'use strict';
// A range cache for versioned LINZ cloud-optimized GeoTIFFs. SQLite stores
// compressed source ranges in one indexed file, so exFAT does not waste a
// 128 KiB allocation unit for each range. No raster values are recompressed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {fromCustomClient,fromArrayBuffer,writeArrayBuffer}=require('geotiff');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class PackedCache{
  constructor(file,{offline=false}={}){
    fs.mkdirSync(path.dirname(file),{recursive:true});this.offline=offline;
    this.db=new DatabaseSync(file);this.db.exec(`PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=30000;
      CREATE TABLE IF NOT EXISTS sources(url TEXT PRIMARY KEY,etag TEXT NOT NULL,size INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS ranges(url TEXT NOT NULL,etag TEXT NOT NULL,start INTEGER NOT NULL,requested INTEGER NOT NULL,data BLOB NOT NULL,sha256 TEXT NOT NULL,PRIMARY KEY(url,etag,start,requested));`);
    this.getSource=this.db.prepare('SELECT etag,size FROM sources WHERE url=?');
    this.setSource=this.db.prepare('INSERT INTO sources(url,etag,size) VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET etag=excluded.etag,size=excluded.size');
    this.getRange=this.db.prepare('SELECT data,sha256 FROM ranges WHERE url=? AND etag=? AND start=? AND requested=?');
    this.setRange=this.db.prepare('INSERT OR REPLACE INTO ranges(url,etag,start,requested,data,sha256) VALUES(?,?,?,?,?,?)');
    this.inflight=new Map();this.hits=0;this.downloaded=0;this.requests=0;
  }
  async source(url){
    if(this.offline){const s=this.getSource.get(url);if(!s)throw Error('Source is not cached: '+url);return s}
    let last;for(let n=0;n<4;n++){try{const r=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HEAD '+r.status);const etag=r.headers.get('etag'),size=Number(r.headers.get('content-length'));if(!etag||!Number.isSafeInteger(size)||size<=0)throw Error('Missing source version or size');this.setSource.run(url,etag,size);return {etag,size}}catch(e){last=e;if(n<3)await sleep(1000*2**n)}}throw last;
  }
  async range(url,source,start,requested){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(requested)||start<0||requested<=0||start>=source.size)throw Error('Invalid range');
    const key=JSON.stringify([url,source.etag,start,requested]),cached=this.getRange.get(url,source.etag,start,requested);
    if(cached){const bytes=Buffer.from(cached.data);if(hash(bytes)!==cached.sha256)throw Error('Corrupt cached range '+key);this.hits++;return bytes}
    if(this.offline)throw Error('Range is not cached: '+key);
    if(this.inflight.has(key))return this.inflight.get(key);
    const task=(async()=>{let last;for(let n=0;n<4;n++){try{
      const end=Math.min(source.size-1,start+requested-1),r=await fetch(url,{headers:{Range:`bytes=${start}-${end}`,'If-Match':source.etag},signal:AbortSignal.timeout(45000)});
      if(r.status!==206||r.headers.get('etag')!==source.etag||r.headers.get('content-range')!==`bytes ${start}-${end}/${source.size}`)throw Error('Source version or range changed: '+r.status);
      const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length!==end-start+1)throw Error('Short range');
      this.setRange.run(url,source.etag,start,requested,bytes,hash(bytes));this.downloaded+=bytes.length;this.requests++;return bytes;
    }catch(e){last=e;if(n<3)await sleep(1000*2**n)}}throw last})().finally(()=>this.inflight.delete(key));
    this.inflight.set(key,task);return task;
  }
  async open(url){
    const source=await this.source(url),cache=this;
    const client={url,async request({headers={}}={}){
      const m=/^bytes=(\d+)-(\d+)$/.exec(headers.Range||headers.range||'');if(!m)throw Error('Only single byte ranges are supported');
      const start=Number(m[1]),requested=Number(m[2])-start+1,bytes=await cache.range(url,source,start,requested),end=start+bytes.length-1;
      return {ok:true,status:206,getHeader(name){return {'content-range':`bytes ${start}-${end}/${source.size}`,'content-type':'application/octet-stream',etag:source.etag}[name.toLowerCase()]},async getData(){return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)}};
    }};
    return {tiff:await fromCustomClient(client,{allowFullFile:false,blockSize:65536,cacheSize:32}),source};
  }
  close(){this.db.close()}
}
async function crop(cache,url,bbox,file){
  const {tiff,source}=await cache.open(url);try{
    const im=await tiff.getImage(),[west,south,east,north]=im.getBoundingBox();
    if(im.getGeoKeys().ProjectedCSTypeGeoKey!==2193||im.getResolution()[0]!==1||im.getResolution()[1]!==-1)throw Error('Unexpected projection or resolution');
    const [e0,n0,e1,n1]=bbox,l=Math.max(e0,west),r=Math.min(e1,east),b=Math.max(n0,south),t=Math.min(n1,north);
    if(l>=r||b>=t)return null;
    const x0=Math.floor(l-west),x1=Math.ceil(r-west),y0=Math.floor(north-t),y1=Math.ceil(north-b),w=x1-x0,h=y1-y0;
    const data=await im.readRasters({window:[x0,y0,x1,y1],interleave:true});
    const meta={width:w,height:h,ModelPixelScale:[1,1,0],ModelTiepoint:[0,0,0,west+x0,north-y0,0],ProjectedCSTypeGeoKey:2193,GTRasterTypeGeoKey:1,GTModelTypeGeoKey:1,GDAL_NODATA:'-9999'};
    const bytes=Buffer.from(await writeArrayBuffer(data,meta));const check=await (await fromArrayBuffer(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))).getImage();
    const box=check.getBoundingBox();if(check.getGeoKeys().ProjectedCSTypeGeoKey!==2193||box[0]!==west+x0||box[3]!==north-y0)throw Error('Crop metadata mismatch');
    const probe=await check.readRasters({window:[0,0,Math.min(8,w),Math.min(8,h)],interleave:true});
    for(let j=0;j<Math.min(8,h);j++)for(let i=0;i<Math.min(8,w);i++)if(Math.abs(probe[j*Math.min(8,w)+i]-data[j*w+i])>.001)throw Error('Crop raster mismatch');
    fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,bytes);fs.renameSync(tmp,file);
    let valid=0;for(const v of data)if(Number.isFinite(v)&&v!==-9999)valid++;
    return {url,etag:source.etag,file,window:[x0,y0,x1,y1],bbox:box,width:w,height:h,validPixels:valid,bytes:bytes.length,sha256:hash(bytes)};
  }finally{await tiff.close()}
}
async function main(){
  const [command,first,second,third,...rest]=process.argv.slice(2);
  let plan,dest,planPath,flags;
  if(command==='crop-plan'&&first&&second){planPath=first;dest=second;flags=[third,...rest].filter(Boolean);plan=JSON.parse(fs.readFileSync(first))}
  else if(command==='crop-bbox'&&first&&second&&third){
    const bbox=second.split(',').map(Number),[e0,n0,e1,n1]=bbox;
    if(bbox.length!==4||!bbox.every(Number.isFinite)||e0>=e1||n0>=n1||!/^[a-zA-Z0-9_-]+$/.test(first))throw Error('Invalid site name or NZTM bounding box');
    const letters='ABCDEFGHJKLMNPQRSTUVWXYZ',sheets=[];
    for(let row=Math.floor((5442000-n1)/36000);row<=Math.floor((5442000-n0)/36000);row++){
      const letter=letters.length+letters.indexOf('Q')+row;
      for(let col=Math.floor((e0-1732000)/24000);col<=Math.floor((e1-1732000)/24000);col++){
        const sheet=letters[Math.floor(letter/letters.length)]+letters[letter%letters.length]+String(31+col).padStart(2,'0');
        if(!/^[A-Z]{2}\d{2}$/.test(sheet))throw Error('Bounding box outside supported grid');
        sheets.push(sheet);
      }
    }
    plan={sites:[{way:first,region:'custom',bbox,sheets}]};planPath='bbox:'+bbox.join(',');dest=third;flags=rest;
  }else throw Error('Usage: crop-plan PLAN DEST [--offline] or crop-bbox NAME E0,N0,E1,N1 DEST [--offline]');
  const cache=new PackedCache(path.join(dest,'cache.sqlite'),{offline:flags.includes('--offline')}),results=[],errors=[];
  try{for(const site of plan.sites){try{const files=[];for(const sheet of site.sheets)for(const kind of ['dem','dsm']){
    const url=`https://nz-elevation.s3-ap-southeast-2.amazonaws.com/new-zealand/new-zealand/${kind}_1m/2193/${sheet}.tiff`;
    const cropId=hash(Buffer.from(JSON.stringify(site.bbox))).slice(0,16);
    const file=path.join(dest,'crops',String(site.way),cropId,kind+'-'+sheet+'.tif');const result=await crop(cache,url,site.bbox,file);if(result)files.push({...result,kind,sheet});
  }if(!files.some(x=>x.kind==='dem')||!files.some(x=>x.kind==='dsm'))throw Error('Missing DEM or DSM');
  results.push({way:site.way,region:site.region,segment:site.segment,files});console.log(JSON.stringify({way:site.way,status:'done',hits:cache.hits,downloaded:cache.downloaded}));
  }catch(e){errors.push({way:site.way,error:e.message});console.error(JSON.stringify(errors.at(-1)))} }
  const manifest={projection:'EPSG:2193',plan:planPath,generated:new Date().toISOString(),results,errors},directory=path.join(dest,'manifests');fs.mkdirSync(directory,{recursive:true});
  const output=path.join(directory,hash(Buffer.from(JSON.stringify(plan))).slice(0,16)+'.json'),tmp=output+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(manifest,null,2));fs.renameSync(tmp,output);console.log(JSON.stringify({sites:results.length,errors:errors.length,hits:cache.hits,downloaded:cache.downloaded,requests:cache.requests,manifest:output}));if(errors.length)process.exitCode=1;
  }finally{cache.close()}
}
if(require.main===module)main().catch(e=>{console.error(e.stack);process.exitCode=1});
module.exports={PackedCache,crop};
