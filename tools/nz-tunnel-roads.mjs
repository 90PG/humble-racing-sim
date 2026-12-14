// Trace exposed approaches in the source packs, before any in-game grading.
// OSM node keys are pack-local. Never join keys from neighbouring exports.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';

const read=file=>fs.readFileSync(file,'utf8');
const source=read('src/js/world/road-network/061-japan.js');
const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad('))+'return nationDecodePack;')();
const passages=new Function(read('src/data/nz-road-tags.js')+';return NZ_BUILDING_PASSAGES;')();
const regions=JSON.parse(read('tools/nz-regions.json')).prefectures;
const point=(r,i)=>[r[7][i],r[7][i+1]];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

function trace(names,joins,tunnel,end,limit){
  const path=[],seen=new Set([tunnel]);
  let road=tunnel,k=end,p=point(road,k),previous=point(road,k? k-4:4),run=0;
  while(run<limit){
    const choices=[],node=road[7][k+3];
    for(const [next,i] of joins.get(node)||[]){
      if(seen.has(next)||next[3]<0||next[3]>1||passages.has(next[0]))continue;
      for(const dir of [-4,4]){
        if(i+dir<0||i+dir>=next[7].length)continue;
        const q=point(next,i+dir);
        const dot=((q[0]-p[0])*(p[0]-previous[0])+(q[1]-p[1])*(p[1]-previous[1]))/
          (distance(q,p)*distance(p,previous)||1);
        const same=names[next[1]]&&names[next[1]]===names[road[1]];
        if(dot<(same?-.5:.25))continue;
        choices.push({next,i,dir,score:dot+(same?.55:0)-Math.abs(next[4]-road[4])*.18});
      }
    }
    choices.sort((a,b)=>b.score-a.score);
    if(!choices.length||choices[1]&&choices[0].score-choices[1].score<.18)break;
    const {next,i,dir}=choices[0];
    seen.add(next);
    road=next;
    const points=[p];
    for(k=i+dir;k>=0&&k<road[7].length;k+=dir){
      const q=point(road,k),d=distance(q,p);
      if(d>0){
        previous=p;p=q;run+=d;points.push(p);
      }
      if(k===0||k===road[7].length-4)break;
    }
    if(points.length<2)break;
    path.push({id:road[0],deck:road[3]===1,width:road[2],points});
  }
  return {path,run};
}

export function findTunnels(pack,limit=3200){
  const {roads,names}=pack;
  const bores=roads.filter(r=>r[3]===-1&&!passages.has(r[0]));
  if(!bores.length)return [];
  const joins=new Map();
  for(const r of roads){
    const pts=r[7];
    for(let k=0;k<pts.length;k+=4){
      const node=pts[k+3];
      if(!node)continue;
      if(!joins.has(node))joins.set(node,[]);
      joins.get(node).push([r,k]);
    }
  }
  const results=[];
  for(const bore of bores){
    const pts=bore[7],line=[];
    for(let k=0;k<pts.length;k+=4)line.push(point(bore,k));
    const ends=[];
    for(const k of [0,pts.length-4]){
      if(joins.get(pts[k+3])?.some(([r])=>r!==bore&&r[3]===-1&&!passages.has(r[0])))continue;
      const [x,z]=point(bore,k);
      ends.push({x,z,...trace(names,joins,bore,k,limit)});
    }
    results.push({id:bore[0],name:names[bore[1]],line,ends});
  }
  return results;
}

export function nationalTunnels(){
  const found=new Map(),measured=new Set();
  const gzip=new Function(read('src/data/wellington.js')+';return WELLINGTON_MAP_GZIP;')();
  const city=JSON.parse(gunzipSync(Buffer.from([gzip].flat().join(''),'base64')));
  if(city.roadElevation==='datum')for(const road of city.roads)measured.add(road[0]);
  for(const {id} of regions){
    const file='maps/nz-'+id+'.gz';
    if(!fs.existsSync(file))throw Error('Missing region '+id);
    const data=gunzipSync(fs.readFileSync(file));
    const pack=decode(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
    for(const key of Object.keys(pack.survey?.profiles||{}))measured.add(+key);
    for(const bore of findTunnels(pack)){
      const prev=found.get(bore.id);
      const reach=b=>b.ends.reduce((s,e)=>s+e.run,0);
      if(!prev||bore.ends.length<prev.ends.length||bore.ends.length===prev.ends.length&&reach(bore)>reach(prev))
        found.set(bore.id,bore);
    }
  }
  return [...found.values()].filter(t=>!measured.has(t.id)).sort((a,b)=>a.id-b.id);
}
