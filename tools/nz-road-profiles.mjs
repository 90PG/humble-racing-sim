// node tools/nz-road-profiles.mjs [--offline] [--region auckland] [--check]
// Reconstruct a whole way before fitting. All disk writes below are small
// derivatives. Nothing here modifies the regional OSM or DEM source packs.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {gzipSync,gunzipSync} from 'node:zlib';
import {collect,readRoads,regions,digest,demPath,packPath,atomicWrite,
  planCells,loadCell,reassemble} from './nz-road-samples.mjs';
import {fit} from './nz-road-fit.mjs';
import {readOverrides,planOverrides} from './nz-road-overrides.mjs';
import {gradeProfile} from '../src/js/world/road-network/nz-road-grades.mjs';
import {currentInputs,readManifest,verifyProfiles,out,manifest} from './nz-road-profile-files.mjs';
import {blockAt,gridPoint,BLOCK,MISSING,demRevision} from '../src/js/world/terrain/nz-dem-grid.mjs';
import proj4 from 'proj4';

const project=proj4('+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',
  '+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m');

// Use the version-matched eight metre grid for long intervals without
// bare earth. Short gaps across culverts can use the spline directly.
export function overview(index,dir='maps/nz-dem8'){
  const cache=new Map();
  function pixel(u,v){
    const b=blockAt(u,v),sheet=index[b.sheet];
    if(!sheet?.tiles[b.index])return;
    const name=path.join(dir,b.key+'.gz');
    let a=cache.get(b.key);
    if(!a){
      if(!fs.existsSync(name)||!fs.existsSync(name+'.rev')||
         fs.readFileSync(name+'.rev','utf8')!==demRevision(b.index,sheet))return;
      a=gunzipSync(fs.readFileSync(name),{maxOutputLength:BLOCK*BLOCK*2});
      if(a.length!==BLOCK*BLOCK*2)throw Error('Bad overview '+b.key);
      cache.set(b.key,a);
      if(cache.size>32)cache.delete(cache.keys().next().value);
    }
    const h=a.readInt16LE(2*(u-b.u+BLOCK*(v-b.v)));
    if(h!==MISSING)return 1000+h*.1;
  }
  return (x,z)=>{
    const [u,v]=gridPoint(...project.forward([x,-z]));
    const i=Math.floor(u-.5),j=Math.floor(v-.5),a=u-.5-i,b=v-.5-j;
    let sum=0,total=0;
    for(let dy=0;dy<=1;dy++)for(let dx=0;dx<=1;dx++){
      const h=pixel(i+dx,j+dy);
      if(h==null)continue;
      const weight=(dx?a:1-a)*(dy?b:1-b);
      sum+=h*weight;total+=weight;
    }
    if(total>.5)return sum/total;
  };
}

export function fitWay(way,coarse,stats){
  const {points:p,length,n,rank,distances:d,samples:h}=way;
  let valid=0,first=n+1,last=-1;
  for(let i=0;i<=n;i++)if(Number.isFinite(h[i])){
    valid++;first=Math.min(first,i);last=i;
  }
  stats.native+=valid;
  let j=1;
  for(let i=0;i<=n;){
    if(Number.isFinite(h[i])){i++;continue}
    let end=i+1;
    while(end<=n&&!Number.isFinite(h[end]))end++;
    if(i>0&&end<=n&&end-i<=36){i=end;continue}
    // Long gaps can be contour-only country. Leave a gap between coarse
    // cells and the high-resolution stations to blend their approach.
    const begin=i+(i>0?8:0),finish=end-(end<=n?8:0);
    for(let k=begin;k<finish;k++){
      const s=k*length/n;
      while(j<d.length-1&&d[j]<s)j++;
      const t=(s-d[j-1])/(d[j]-d[j-1]||1),a=4*j;
      const y=coarse(p[a-4]+t*(p[a]-p[a-4]),p[a-3]+t*(p[a+1]-p[a-3]));
      if(!Number.isFinite(y))continue;
      h[k]=y;valid++;stats.overview++;
      first=Math.min(first,k);last=Math.max(last,k);
    }
    i=end;
  }
  if(valid<2||first>20||n-last>20)return;
  // A short missing interval can be interpolated. Never extrapolate the
  // pavement across a large region with no local source.
  let gap=0;
  for(const v of h){
    if(Number.isFinite(v))gap=0;
    else if(++gap>64)return;
  }
  const m=Math.ceil(length/4);
  const spline=fit(h,rank<3?7:5);
  const distance=Float64Array.from({length:m+1},(_,k)=>length*k/m);
  const y=Float64Array.from(distance,(_,k)=>spline(n*k/m));
  const max=[.095,.14,.16,.18,.20][rank]??.27;
  if(!y.every(v=>Number.isFinite(v)&&v>=-200&&v<=4000)||
     Math.abs(y[0]-y[m])>length*max+.06)return;
  const leveled=gradeProfile(distance,y,max);
  const row=new Int32Array(m+7);
  row.set([p[0],p[1],p.at(-4),p.at(-3),0,Math.round(length*100)]);
  for(let k=0;k<=m;k++)row[6+k]=Math.round(leveled[k]*100)*10;
  return row;
}

// NZP1 encodes the change in grade, in centimetres per station. A long
// steady climb then costs almost nothing. Keep endpoints to reject
// clipped, re-oriented and changed geometries in the game.
export function encodeProfileTile(entries){
  const bytes=[78,90,80,49];
  function write(v){
    if(!Number.isSafeInteger(v)||v<0)throw Error('Invalid road control');
    while(v>=128){bytes.push(128+(v%128));v=Math.floor(v/128)}
    bytes.push(v);
  }
  const signed=v=>write(v<0?-2*v-1:2*v);
  write(entries.length);
  let id=0,x=0,z=0;
  for(const [key,p] of entries.slice().sort((a,b)=>a[0]-b[0])){
    write(key-id);id=key;signed(p[0]-x);signed(p[1]-z);x=p[0];z=p[1];
    signed(p[2]-x);signed(p[3]-z);write(p[5]);write(p.length-6);
    signed(p[6]/10);
    let slope=0;
    for(let k=7;k<p.length;k++){
      const delta=(p[k]-p[k-1])/10;
      signed(delta-slope);slope=delta;
    }
  }
  return Buffer.from(bytes);
}

function exportRows(id,ways,coarse){
  const stats={ways:ways.length,generated:0,metres:0,covered:0,native:0,overview:0,controls:0,bytes:0,
    stations:0,nativeWays:0,interpolatedWays:0,mixedWays:0,overviewWays:0};
  const bins=new Map(),tiles=[];
  for(const way of ways){
    stats.metres+=way.length;
    stats.stations+=way.n+1;
    const before=stats.native,coarseBefore=stats.overview;
    const p=fitWay(way,coarse,stats);
    way.samples=null;
    if(!p)continue;
    if(stats.native-before===way.n+1)stats.nativeWays++;
    else if(stats.native===before)stats.overviewWays++;
    else if(stats.overview===coarseBefore)stats.interpolatedWays++;
    else stats.mixedWays++;
    stats.generated++;stats.covered+=way.length;stats.controls+=p.length-6;
    const tile=Math.floor(p[0]/20000)+','+Math.floor(p[1]/20000);
    let bin=bins.get(tile);
    if(!bin||bin.size>110000){
      bin={b:[Infinity,Infinity,-Infinity,-Infinity],size:0,entries:[]};
      bins.set(tile,bin);
      tiles.push(bin);
    }
    const {b}=bin,points=way.points;
    for(let j=0;j<points.length;j+=4){
      b[0]=Math.min(b[0],points[j]);b[1]=Math.min(b[1],points[j+1]);
      b[2]=Math.max(b[2],points[j]);b[3]=Math.max(b[3],points[j+1]);
    }
    bin.size+=p.length-6;
    bin.entries.push([way.id,p]);
  }
  const chunks=[];
  for(const {entries,b} of tiles){
    const buffer=encodeProfileTile(entries);
    const gz=gzipSync(buffer,{level:9});
    const hash=digest(gz),file=path.join(out,hash+'.gz');
    if(!fs.existsSync(file)||!fs.readFileSync(file).equals(gz))atomicWrite(file,gz);
    chunks.push({hash,b});
    stats.bytes+=gz.length;
  }
  stats.metres=Math.round(stats.metres);stats.covered=Math.round(stats.covered);
  if(!stats.generated)throw Error('No usable profiles in '+id);
  return {stats,chunks};
}

// A fresh bake and an imported NZP1 pack take the same path. The base
// manifest remains usable on its own, including after retiring an override.
export function publishProfiles(m,emit){
  const root=new URL('../',import.meta.url);
  const read=file=>fs.readFileSync(new URL(file,root));
  const plan=planOverrides(readOverrides(),JSON.parse(read(demPath)),id=>
    m.regions[id]?readRoads(read(packPath(id))):null);
  const tiles=verifyProfiles(m,emit,(id,rows)=>{
    const {changed,pins}=plan.apply(id,rows);
    if(!changed)return {pins};
    const bytes=gzipSync(encodeProfileTile([...rows]),{level:9});
    return {bytes,pins};
  });
  const summary={profiles:plan.report,pending:plan.pending};
  for(const r of plan.report)if(r.state==='review')
    console.warn('NZ road override needs review',r.sourceWay,r.reason);
  return {tiles,summary};
}

export function bake(region){
  const inputs=currentInputs(),previous=readManifest();
  const raw=fs.readFileSync(demPath),demHash=digest(raw),index=JSON.parse(raw),coarse=overview(index);
  const next={format:'NZP1',inputs,regions:{}};
  if(region&&previous?.inputs===inputs)Object.assign(next.regions,previous.regions);
  const seen=new Set();
  for(const id of regions){
    const roads=readRoads(fs.readFileSync(packPath(id)),seen);
    // A region-only rebuild must not silently remove earlier regions
    // after a source change. Revalidate them from their local cells.
    if(region&&region!==id&&(next.regions[id]||!previous?.regions[id]))continue;
    const {ways,cells}=planCells(roads);
    for(const cell of cells){
      try{reassemble(cell,loadCell(id,cell,index,demHash))}
      catch(e){throw Error('Run node tools/nz-road-samples.mjs --region '+id+' to refresh '+id+'/'+cell.key,{cause:e})}
    }
    next.regions[id]=exportRows(id,ways,coarse);
    console.log(id,JSON.stringify(next.regions[id].stats));
  }
  next.overrideAudit=publishProfiles(next).summary;
  console.log('NZ overrides',next.overrideAudit);
  atomicWrite(manifest,JSON.stringify(next)+'\n');
  return next;
}

function totals(m){
  const result={};
  for(const {stats} of Object.values(m.regions))for(const [key,v] of Object.entries(stats))
    result[key]=(result[key]||0)+v;
  return result;
}

export async function main(){
  const {values:v}=parseArgs({options:{offline:{type:'boolean'},region:{type:'string'},
    check:{type:'boolean'},'audit-overrides':{type:'boolean'},jobs:{type:'string',default:'6'},'from-samples':{type:'boolean'}}});
  if(v.region!=null&&!regions.includes(v.region))throw Error('Unknown region');
  const concurrency=Number(v.jobs);
  if(!Number.isInteger(concurrency)||concurrency<1||concurrency>12)throw Error('Use --jobs 1..12');
  if(v['audit-overrides']){
    const m=readManifest();
    if(!m)throw Error('No NZ road profiles installed');
    console.log(JSON.stringify(publishProfiles(m).summary,null,2));
    return;
  }
  if(v.check){
    const m=readManifest();
    if(!m||(v.region?!m.regions[v.region]:regions.some(id=>!m.regions[id])))throw Error('Incomplete NZ road profiles');
    console.log('NZ overrides',publishProfiles(m).summary);
    console.log(totals(m));
    return;
  }
  if(!v['from-samples'])console.log(await collect({offline:v.offline,region:v.region,concurrency}));
  console.log(totals(bake(v.region)));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e);process.exitCode=1});
