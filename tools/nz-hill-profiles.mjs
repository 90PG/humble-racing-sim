// Bake the drivable profile independently of the streaming terrain window.
// node tools/nz-hill-profiles.mjs [--offline] [--check]
import fs from 'node:fs';
import {observation,fit} from './nz-road-fit.mjs';
import {gunzipSync} from 'node:zlib';
import {demReader} from './nz-dem-1m.mjs';

const source=fs.readFileSync('src/js/world/road-network/061-japan.js','utf8');
const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad('))+'return nationDecodePack;')();
const index=JSON.parse(fs.readFileSync('src/data/nz-dem-index.json'));
const read=demReader(index,{offline:process.argv.includes('--offline')});
const sites=[
  {region:'wellington',names:['State Highway 2'],start:97179887,end:298983130,
    box:[196100,-45000,211000,-39000],scale:7},
  {region:'auckland',names:['Piha Road','Seaview Road'],start:39460646,end:661188800,
    box:[148500,-507000,158200,-502000],scale:5}
];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

// Follow connected OSM endpoints across reversed ways, keeping the two
// one-way bridge alignments on the Featherston side independent.
function routes({region,names,start,end,box:[x0,z0,x1,z1]}){
  const bytes=gunzipSync(fs.readFileSync('maps/nz-'+region+'.gz'));
  const pack=decode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  const remaining=new Map();
  for(const [id,label,,structure,,oneway,,p] of pack.roads){
    if(!names.includes(pack.names[label])||p[0]<x0||p[0]>x1||p[1]<z0||p[1]>z1)continue;
    const points=[];
    for(let i=0;i<p.length;i+=4)points.push(p.slice(i,i+4));
    remaining.set(id,{id,structure,oneway,points});
  }
  function follow(first){
    const path=[];
    let node=first;
    while(true){
      const choices=[...remaining.values()].filter(r=>r.points[0][3]===node||
        !r.oneway&&r.points.at(-1)[3]===node);
      if(!choices.length)break;
      // After the split rejoins, continue on the two-way road.
      const next=choices.length===1?choices:choices.filter(r=>!r.oneway);
      if(!node||next.length!==1)throw Error('Ambiguous junction '+node);
      const r=next[0];
      r.reverse=r.points[0][3]!==node;
      remaining.delete(r.id);
      path.push(r);
      node=r.points.at(r.reverse?0:-1)[3];
    }
    return path;
  }
  const main=follow(remaining.get(start).points[0][3]);
  if(main.at(-1)?.id!==end)throw Error('Incomplete route '+region);
  if(!remaining.size)return [main];
  const branch=follow(main.findLast(r=>r.oneway)?.points.at(-1)[3]);
  if(!branch.length||remaining.size)throw Error('Disconnected ways '+region);
  return [main,branch];
}

// Extra gaps confirmed with LINZ NZ DSM 1 m. Distances follow the original
// way direction. The bare-earth DEM here contains the channel underneath.
const gaps=new Map([[97179887,[853,894]],[117527063,[98,113]]]);
const profiles={};
function survey(path,height,scale,anchors){
  const observations=[],spans=[];
  let d=0;
  for(const r of path){
    const points=r.reverse?r.points.slice().reverse():r.points;
    const start=d;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],run=distance(a,b);
      const nx=(b[1]-a[1])/run,nz=(a[0]-b[0])/run;
      while(observations.length<d+run){
        const s=observations.length-d;
        observations.push(observation(height,a[0]-nz*s,a[1]+nx*s,nx,nz));
      }
      d+=run;
    }
    spans.push({r,start,end:d});
  }
  for(const {r,start,end} of spans){
    const gap=gaps.get(r.id);
    if(!gap&&!r.structure)continue;
    const [from,to]=r.structure?[start-7,end+7]:gap.map(v=>r.reverse?end-v:start+v).sort((a,b)=>a-b);
    observations.fill(null,Math.max(0,Math.floor(from)),Math.ceil(to));
  }
  const at=fit(observations,scale);
  for(const {r,start,end} of spans){
    const a=r.points[0],b=r.points.at(-1),length=end-start,n=Math.ceil(length/4);
    const h=Array.from({length:n+1},(_,k)=>at(r.reverse?end-length*k/n:start+length*k/n));
    for(const [key,i] of [[a[3],0],[b[3],n]]){
      if(anchors.has(key)){
        const correction=anchors.get(key)-h[i];
        for(let k=0;k<=n;k++){
          const t=Math.min(1,length*Math.abs(i-k)/n/40);
          h[k]+=correction*(1-t*t*(3-2*t));
        }
      }else anchors.set(key,h[i]);
    }
    const grade=Math.max(...h.slice(1).map((v,i)=>Math.abs(v-h[i])*n/length));
    if(!(grade<.18))throw Error('Inspect grade '+r.id+' '+grade);
    profiles[r.id]=[a[0],a[1],b[0],b[1],r.structure,Math.round(length*100),...h.map(y=>Math.round(y*1000))];
  }
  console.log(path.length+' ways, '+d.toFixed(1)+' m, '+observations.filter(Number.isFinite).length+' exposed stations');
}

for(const site of sites){
  const paths=routes(site),windows=[],anchors=new Map();
  for(const r of paths.flat())for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],n=Math.ceil(distance(a,b)/25);
    for(let j=0;j<=n;j++)windows.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,25]);
  }
  const height=await read(windows);
  for(const path of paths)survey(path,height,site.scale,anchors);
}
const file='src/data/nz-hill-profiles.js';
const text='// Generated by tools/nz-hill-profiles.mjs. Toitū Te Whenua LINZ NZ DEM 1 m, CC BY 4.0. © OpenStreetMap contributors, ODbL.\n'+
  'const NZ_HILL_PROFILES={\n'+Object.entries(profiles).map(([id,row])=>id+':'+JSON.stringify(row)).join(',\n')+'\n};\n';
if(process.argv.includes('--check')){
  if(fs.readFileSync(file,'utf8')!==text)throw Error('Stale '+file);
}else fs.writeFileSync(file,text);
