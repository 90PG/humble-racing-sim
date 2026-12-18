// Audit actual 8 m pixels, not just the availability of a COG range.
// A STAC source is a candidate for a 1:10k sheet, not an exact flight
// date at every pixel. Retain the complete provenance for spot checks.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import proj4 from 'proj4';
import {BLOCK,blockAt,gridPoint,demRevision} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {nationalSources} from './nz-dem-regions.mjs';

const root='.map-cache/road-dem',offline=process.argv.includes('--offline');
const read=file=>fs.readFileSync(file,'utf8');
const index=JSON.parse(read('src/data/nz-dem-index.json'));
const source=read('src/js/world/road-network/061-japan.js');
const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad('))+'return nationDecodePack;')();
const regions=JSON.parse(read('tools/nz-regions.json')).prefectures;
const project=proj4('+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',
  '+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m');
const sources=await nationalSources(index,{offline});
const updateHits={};
const cache=new Map(),seen=new Set(),visited=new Set(),missing=new Set();
function raster(block){
  const {key,sheet}=block;
  if(cache.has(key)){
    const item=cache.get(key);
    cache.delete(key);cache.set(key,item);
    return item;
  }
  const path='maps/nz-dem8/'+key+'.gz';
  if(!index[sheet]?.tiles[block.index])return null;
  if(read(path+'.rev')!==demRevision(block.index,index[sheet]))throw Error('Outdated '+key);
  const mask=gunzipSync(fs.readFileSync(root+'/coverage/'+key+'.gz'));
  const raw=gunzipSync(fs.readFileSync(path));
  if(mask.length!==BLOCK**2||raw.length!==2*mask.length)throw Error('Damaged '+key);
  const item={mask,height:new Int16Array(raw.buffer,raw.byteOffset,mask.length)};
  cache.set(key,item);visited.add(key);
  if(cache.size>256)cache.delete(cache.keys().next().value);
  return item;
}
function summary(){return {ways:0,metres:0,lidar:0,contour:0,missing:0}}
const national=summary(),packs={},slopes=[],gaps=[],roadTiles=new Map();
// Keep every fallback point, including small holes in an otherwise
// surveyed tile. Three little-endian doubles per station in NZTM2000.
const contourFile=root+'/contour-samples.bin',fd=fs.openSync(contourFile+'.tmp','w');
const chunk=Buffer.allocUnsafe(24*8192);
let used=0;
function recordContour(e,n,way){
  chunk.writeDoubleLE(e,used);
  chunk.writeDoubleLE(n,used+8);
  chunk.writeDoubleLE(way,used+16);
  used+=24;
  if(used===chunk.length){fs.writeFileSync(fd,chunk);used=0}
}
for(const {id,origin} of regions){
  const {roads,names}=decode(Uint8Array.from(gunzipSync(fs.readFileSync('maps/nz-'+id+'.gz'))).buffer);
  const region=packs[id]=summary();
  const [e0,n0]=proj4('EPSG:4326','+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m',origin);
  let nearest=Infinity;
  for(const [way,name,,structure,rank,,,points] of roads){
    const first=!seen.has(way);
    seen.add(way);
    region.ways++;
    if(first)national.ways++;
    let next=0,run=0,peak=0,location,gap=0,example;
    const ring=new Float64Array(5).fill(NaN);
    let count=0;
    function sample(x,z,last){
      const [e,n]=project.forward([x,-z]);
      const [u,v]=gridPoint(e,n),b=blockAt(u,v),a=raster(b);
      const i=Math.floor(u-b.u)+BLOCK*Math.floor(v-b.v);
      const value=a?.mask[i]||0;
      // One actual road point per 480 x 720 m survey tile. Prefer the
      // highest road class, then the point nearest the tile centre.
      if(first&&structure>=0){
        const x=Math.floor(u/60),y=Math.floor(-v/90),key=x*10000+y;
        const score=rank+((u/60-x-.5)**2+(-v/90-y-.5)**2);
        const old=roadTiles.get(key);
        if(!old||score<old.score)roadTiles.set(key,{score,row:[x,y,way,+e.toFixed(3),+n.toFixed(3),rank,structure,Math.min(3,value)]});
      }
      const update=value>=3?index[b.sheet].updates[value-3].key.split('/')[1]:null;
      if(update&&first)updateHits[update]=(updateHits[update]||0)+1;
      const type=!value?'missing':value===2?'contour':'lidar';
      if(first&&value===2)recordContour(e,n,way);
      region[type]++;
      if(first)national[type]++;
      if(!value){missing.add(b.key);gap++;example??=[x,z]}
      const h=value?1000+a.height[i]*.1:NaN;
      if(first&&!structure&&!last&&rank<=2){
        const rise=Math.abs(h-ring[count%5]);
        if(rise>peak){peak=rise;location=[x,z]}
        ring[count++%5]=h;
      }
      const d=(e-e0)**2+(n-n0)**2;
      if(d<nearest&&!structure&&rank<=4&&type==='lidar'){
        nearest=d;
        const row=Math.floor((v-Math.floor(v/4500)*4500)/900)+1;
        const col=Math.floor((u-Math.floor(u/3000)*3000)/600)+1;
        const tile=b.sheet+'_10000_0'+row+'0'+col;
        region.sample={way,road:names[name],x:+x.toFixed(2),z:+z.toFixed(2),block:b.key,
          height:+h.toFixed(1),tile,sources:update?[update]:sources[tile]||[]};
      }
    }
    for(let i=4;i<points.length;i+=4){
      const x=points[i-4],z=points[i-3],dx=points[i]-x,dz=points[i+1]-z,d=Math.hypot(dx,dz);
      for(;next<d;next+=8)sample(x+dx*next/d,z+dz*next/d,false);
      next-=d;run+=d;
    }
    sample(points.at(-4),points.at(-3),true);
    region.metres+=run;
    if(first)national.metres+=run;
    if(peak>40*(rank===0?.11:.18))slopes.push({way,road:names[name],rank,metres:Math.round(run),
      x:Math.round(location[0]),z:Math.round(location[1]),grade:+(peak/40).toFixed(4)});
    if(first&&gap)gaps.push({way,road:names[name],structure,gap,x:Math.round(example[0]),z:Math.round(example[1])});
  }
  region.metres=Math.round(region.metres);
  console.log(id,region.ways,region.lidar,region.contour,region.missing,region.sample?.sources);
}
national.metres=Math.round(national.metres);
fs.writeFileSync(fd,chunk.subarray(0,used));
fs.closeSync(fd);
fs.renameSync(contourFile+'.tmp',contourFile);
slopes.sort((a,b)=>b.grade-a.grade);
const report={step:8,national,packs,blocks:visited.size,missingBlocks:[...missing],gaps,slopes,updateHits,
  roadTiles:roadTiles.size,
  sourceTiles:Object.fromEntries(Object.keys(sources).sort().map(k=>[k,sources[k]]))};
fs.writeFileSync(root+'/road-coverage.json',JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(root+'/road-tiles.json.tmp',JSON.stringify([...roadTiles.values()].map(t=>t.row)));
fs.renameSync(root+'/road-tiles.json.tmp',root+'/road-tiles.json');
console.log({...national,blocks:visited.size,steep:slopes.length,updateHits,report:root+'/road-coverage.json'});
if(national.missing)throw Error('Missing road terrain pixels, see road-coverage.json');
