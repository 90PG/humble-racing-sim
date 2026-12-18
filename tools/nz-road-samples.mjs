// Extract only the pavement observations. The raw COG ranges stay in
// memory. Fit whole ways later, so no derivative resets at a tile edge.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import proj4 from 'proj4';
import {demReader} from './nz-dem-1m.mjs';
import {observation} from './nz-road-fit.mjs';
import {gridPoint,demBlocks} from '../src/js/world/terrain/nz-dem-grid.mjs';

const source=fs.readFileSync(new URL('../src/js/world/road-network/061-japan.js',import.meta.url),'utf8');
const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad('))+'return nationDecodePack;')();
const transform=proj4('+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',
  '+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m');
const xy=(x,z)=>transform.forward([x,-z]);
export const sampleDir='.map-cache/nz-road-samples';
export const digest=b=>createHash('sha256').update(b).digest('hex');
export const regions=JSON.parse(fs.readFileSync(new URL('nz-regions.json',import.meta.url))).prefectures.map(r=>r.id);
export const demPath='src/data/nz-dem-index.json';
export const packPath=id=>'maps/nz-'+id+'.gz';
const identity=(x,y)=>[x,y];
const invalid=-2147483648;

// Keep all OSM vertices of a way and its actual direction. Regional
// packs can share a way but number its graph nodes differently.
export function readRoads(bytes,seen=new Set()){
  const raw=gunzipSync(bytes);
  const {roads}=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
  return roads.filter(([id,,,structure])=>{
    if(structure||seen.has(id))return false;
    seen.add(id);
    return true;
  });
}

export function planCells(roads,step=3072){
  const cells=new Map(),ways=[];
  for(const [id,,width,,rank,,,points] of roads){
    const distances=new Float64Array(points.length/4);
    for(let j=1;j<distances.length;j++){
      const i=j*4;
      distances[j]=distances[j-1]+Math.hypot(points[i]-points[i-4],points[i+1]-points[i-3]);
    }
    const length=distances.at(-1);
    if(!(length>0))continue;
    const n=Math.ceil(length);
    const way={id,width,rank,points,distances,length,n};
    ways.push(way);
    let last;
    for(let j=1;j<distances.length;j++){
      const d=distances[j]-distances[j-1];
      if(!d)continue;
      const k=j*4,x=points[k-4],z=points[k-3];
      const dx=(points[k]-x)/d,dz=(points[k+1]-z)/d;
      const end=distances[j]===length?n+1:Math.ceil(distances[j]*n/length);
      for(let i=Math.ceil(distances[j-1]*n/length);i<end;){
        const u=length*i/n-distances[j-1];
        const ix=Math.floor((x+dx*u)/step),iz=Math.floor((z+dz*u)/step);
        const key=ix+'_'+iz;
        let cell=cells.get(key);
        if(!cell){
          cell={key,ix,iz,step,count:0,runs:[]};
          cells.set(key,cell);
        }
        // Recheck the cell every 24 m at most. A small halo covers both
        // sides of the cross-section, even along a short final segment.
        const next=Math.min(i+24,end);
        if(last?.cell===cell&&last.j===j)last.end=next;
        else{
          last={way,j,first:i,end:next,cell};
          cell.runs.push(last);
        }
        cell.count+=next-i;
        i=next;
      }
    }
  }
  return {ways,cells:[...cells.values()].sort((a,b)=>a.iz-b.iz||(a.iz%2?b.ix-a.ix:a.ix-b.ix))};
}

// Project both ends of short spans, including the transverse unit vector.
// This avoids doing a full coordinate transformation per LiDAR pixel.
function* spans(cell){
  for(const {way,j,first,end} of cell.runs){
    const {width,points:p,distances:s,length,n}=way;
    const d=s[j]-s[j-1],k=j*4,dx=(p[k]-p[k-4])/d,dz=(p[k+1]-p[k-3])/d;
    for(let i=first;i<end;i+=24){
      const count=Math.min(24,end-i),t=length*i/n-s[j-1];
      const x=p[k-4]+dx*t,z=p[k-3]+dz*t;
      const [e,y]=xy(x,z),[u,v]=xy(x+dx*24*length/n,z+dz*24*length/n);
      const [a,b]=xy(x+dz,z-dx);
      yield {e,y,de:(u-e)/24,dy:(v-y)/24,nx:a-e,ny:b-y,count,width};
    }
  }
}

export async function observeCell(cell,read){
  const windows=[];
  for(const {e,y,de,dy,count} of spans(cell)){
    const middle=(count-1)/2;
    windows.push([e+middle*de,y+middle*dy,Math.ceil(Math.hypot(middle,14)*1.02)]);
  }
  const height=await read(windows);
  const result=new Int32Array(cell.count);
  let k=0;
  for(const {e,y,de,dy,nx,ny,count,width} of spans(cell)){
    const scale=Math.min(1,Math.max(.55,width/4));
    for(let i=0;i<count;i++){
      const h=observation(height,e+i*de,y+i*dy,nx*scale,ny*scale);
      result[k++]=Number.isFinite(h)?Math.round(h*100):invalid;
    }
  }
  return result;
}

export function sampleKey(cell,demHash){
  const hash=createHash('sha256').update('road-samples-1/'+demHash);
  for(const {way,j,first,end} of cell.runs){
    const {id,width,points:p,distances,length,n}=way,k=j*4;
    hash.update([id,width,length,n,distances[j-1],p[k-4],p[k-3],p[k],p[k+1],first,end].join(',')+';');
  }
  return hash.digest();
}

// A checkpoint holds centimetre deltas along the road. Missing returns
// have a dedicated code. Gzip verifies CRC and the key pins all inputs.
export function checkpoint(key,values){
  const payload=Buffer.allocUnsafe(32+values.length*4);
  key.copy(payload);
  let pos=32,last=0;
  for(const v of values){
    const delta=v===invalid?invalid:v-last;
    if(v!==invalid)last=v;
    if(delta===invalid)payload[pos++]=128;
    else if(delta>=-126&&delta<=127)payload.writeInt8(delta,pos++);
    else{
      payload[pos++]=129;
      payload.writeIntLE(delta,pos,3);
      pos+=3;
    }
  }
  return gzipSync(payload.subarray(0,pos));
}
export function restore(bytes,key,count){
  const b=gunzipSync(bytes,{maxOutputLength:32+4*count});
  if(!b.subarray(0,32).equals(key))throw Error('Source changed');
  const values=new Int32Array(count);
  let pos=32,last=0;
  for(let i=0;i<count;i++){
    let delta=b.readInt8(pos++);
    if(delta===-128){values[i]=invalid;continue}
    if(delta===-127){delta=b.readIntLE(pos,3);pos+=3}
    last+=delta;
    if(last< -20000||last>400000)throw Error('Invalid elevation');
    values[i]=last;
  }
  if(pos!==b.length)throw Error('Extra observations');
  return values;
}

export function reassemble(cell,values){
  let pos=0;
  for(const {way,first,end} of cell.runs){
    way.samples??=new Float64Array(way.n+1);
    for(let i=first;i<end;i++){
      const h=values[pos++];
      way.samples[i]=h===invalid?NaN:h*.01;
    }
  }
  if(pos!==values.length)throw Error('Mismatched tile '+cell.key);
}

export function atomicWrite(file,data){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+'.'+process.pid+'.tmp';
  try{
    fs.writeFileSync(tmp,data);
    fs.renameSync(tmp,file);
  }finally{fs.rmSync(tmp,{force:true})}
}
export const sampleFile=(region,cell)=>path.join(sampleDir,region,cell.key+'.gz');
// A flight updated on the other island must not invalidate this tile.
// The halo covers the last 24 m span, lateral search and bilinear taps.
export function cellRevision(cell,index){
  const {ix,iz,step}=cell;
  const centre=xy((ix+.5)*step,(iz+.5)*step);
  const sheets=new Set(demBlocks(...gridPoint(...centre),step*.73+50).map(b=>b.sheet));
  return digest(JSON.stringify([...sheets].sort().map(id=>{
    const src=index[id];
    return [id,src?.etags[0],src?.updates?.map(p=>[p.key,p.x,p.y,p.etag])];
  })));
}
export function loadCell(region,cell,index,demHash){
  const file=sampleFile(region,cell),gz=fs.readFileSync(file);
  const key=sampleKey(cell,cellRevision(cell,index));
  try{return restore(gz,key,cell.count)}
  catch(e){
    if(e.message!=='Source changed')throw e;
    // Upgrade the original, whole-index checkpoints only when that
    // complete fingerprint still matches. Never reuse stale pixels.
    const values=restore(gz,sampleKey(cell,demHash),cell.count);
    atomicWrite(file,checkpoint(key,values));
    return values;
  }
}

export async function collect({offline=false,limit=Infinity,region,concurrency=6}={}){
  const raw=fs.readFileSync(demPath),demHash=digest(raw),stats={};
  const index=JSON.parse(raw);
  const read=demReader(index,{offline,persist:false,reuse:96,project:identity,stats,concurrency});
  const seen=new Set();
  let completed=0,reused=0,total=0,bytes=0;
  const report=()=>({completed,reused,total,bytes,...stats});
  for(const id of regions){
    const roads=readRoads(fs.readFileSync(packPath(id)),seen);
    if(region&&region!==id)continue;
    const {cells}=planCells(roads);
    for(const [i,cell] of cells.entries()){
      const file=sampleFile(id,cell);
      if(fs.existsSync(file)){
        let cached;
        try{cached=loadCell(id,cell,index,demHash)}catch(e){console.warn('Rebuild',file,e.message)}
        if(cached){reused++;bytes+=fs.statSync(file).size;total+=cell.count;continue}
      }
      if(completed===limit)return report();
      const values=await observeCell(cell,read);
      const gz=checkpoint(sampleKey(cell,cellRevision(cell,index)),values);
      atomicWrite(file,gz);
      total+=cell.count;
      bytes+=gz.length;
      if(++completed%50===0||i===cells.length-1)
        console.log(id,i+1+'/'+cells.length,completed,'new',reused,'reused',
          Math.round(stats.downloaded/1e6),'MB read',Math.round(bytes/1e6),'MB saved');
    }
  }
  return report();
}
async function main(){
  const {values:v}=parseArgs({options:{offline:{type:'boolean'},region:{type:'string'},
    limit:{type:'string'},jobs:{type:'string',default:'6'}}});
  const limit=v.limit==null?Infinity:Number(v.limit),concurrency=Number(v.jobs);
  if(v.region!=null&&!regions.includes(v.region))throw Error('Unknown region');
  if(v.limit!=null&&(!Number.isSafeInteger(limit)||limit<1))throw Error('Invalid --limit');
  if(!Number.isInteger(concurrency)||concurrency<1||concurrency>12)throw Error('Use --jobs 1..12');
  console.log(await collect({offline:v.offline,region:v.region,limit,concurrency}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e);process.exitCode=1});
