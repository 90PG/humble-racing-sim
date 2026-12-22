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
const sameName=(a,b)=>a&&b&&(a===b||a.split(' / ').some(alias=>alias&&b.split(' / ').includes(alias)));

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
        const same=sameName(names[next[1]],names[road[1]]);
        if(dot<(same?-.5:.25))continue;
        // 对向车道在隧道口共节点的匝道/短链会与真延续方向几乎共线（dot 打平）。
        // 洞口延续必然接相近宽度的路（Terrace 隧道 11m → 7.4m 主线 vs 3.9m 链条），
        // 宽度差打分只在原本「歧义即断」的场合起裁决作用，单候选路径不变。
        choices.push({next,i,dir,score:dot+(same?.55:0)-Math.abs(next[4]-road[4])*.18-Math.abs(next[2]-road[2])*.06});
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
    path.push({id:road[0],deck:road[3]===1,width:road[2],points,nodes:[node,road[7][k+3]]});
  }
  return {path,run};
}

function roadJoins(roads){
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
  return joins;
}

export function findTunnels(pack,limit=3200){
  const {roads,names}=pack;
  const bores=roads.filter(r=>r[3]===-1&&!passages.has(r[0]));
  if(!bores.length)return [];
  const joins=roadJoins(roads),results=[];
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

// Trace both carriageways out from the last city-surveyed way. Include
// the far approach when a bridge ends exactly at the road name change.
export function motorwayApproaches({roads,names,survey},measured){
  // A short link may lack the one-way flag. Trust connected centrelines
  // with the same bilingual name in either order.
  const main=roads.filter(r=>r[4]===0&&r[3]>=0);
  if(!main.some(r=>measured.has(r[0])))return [];
  const labels=names.map(n=>n?.split(/\s*\/\s*/).sort().join(' / '));
  const byId=new Map(main.map(r=>[r[0],labels[r[1]]]));
  const joins=roadJoins(main),paths=[];
  for(const r of main){
    const name=byId.get(r[0]);
    if(!name||name==='匝道'||!measured.has(r[0]))continue;
    for(const end of [0,r[7].length-4]){
      const key=r[7][end+3];
      if(!joins.get(key)?.some(([q])=>sameName(byId.get(q[0]),name)&&!measured.has(q[0])))continue;
      const {path}=trace(labels,joins,r,end,10000);
      const parts=[];
      for(const part of path){
        if(measured.has(part.id))break;
        if(!sameName(byId.get(part.id),name)){
          if(parts.at(-1)?.deck&&!part.deck)parts.push(part);
          break;
        }
        parts.push(part);
      }
      if(parts.length){
        const anchor=survey?.profiles[r[0]]?.find(p=>p[0]===r[7][end]&&p[1]===r[7][end+1]);
        paths.push({name,path:parts,boundary:r[7],anchor:anchor?.[2]});
      }
    }
  }
  return paths;
}

export function nationalRoads(){
  const found=new Map(),measured=new Set(),motorways=[];
  const gzip=fs.readFileSync('src/data/wellington.gz');
  const city=JSON.parse(gunzipSync(gzip));
  if(city.roadElevation==='datum')for(const road of city.roads){
    // A datum fit is a surface measurement. Tunnels never see the LiDAR
    // surface, so they must stay surveyable even when the city maps them
    // (the Terrace Tunnel used to fall through here and lose its portals).
    if(road[3]>=0)measured.add(road[0]);
  }
  for(const {id} of regions){
    const file='maps/nz-'+id+'.gz';
    if(!fs.existsSync(file))throw Error('Missing region '+id);
    const data=gunzipSync(fs.readFileSync(file));
    const pack=decode(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
    // Region packs overlap. Start only from the region that owns each
    // high-resolution survey, not every copy of the same OSM way.
    const local=new Set(Object.keys(pack.survey?.profiles||{}).map(Number));
    const cityOwned=id==='wellington'&&city.roadElevation==='datum';
    if(cityOwned){
      const cityTunnels=new Set(city.roads.filter(r=>r[3]<0).map(r=>r[0]));
      for(const row of city.roads)local.add(row[0]);
      for(const key of local)if(!cityTunnels.has(key))measured.add(key);
    }else for(const key of local)measured.add(key);
    for(const route of motorwayApproaches(pack,local))motorways.push({...route,region:id});
    for(const bore of findTunnels(pack)){
      const prev=found.get(bore.id);
      const reach=b=>b.ends.reduce((s,e)=>s+e.run,0);
      if(!prev||bore.ends.length<prev.ends.length||bore.ends.length===prev.ends.length&&reach(bore)>reach(prev))
        found.set(bore.id,{...bore,region:id});
    }
  }
  const bores=[...found.values()].filter(t=>!measured.has(t.id)).sort((a,b)=>a.id-b.id);
  return {bores,motorways};
}
