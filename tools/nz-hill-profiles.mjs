// Bake the drivable profile independently of the streaming terrain window.
// node tools/nz-hill-profiles.mjs [--offline] [--check]
import fs from 'node:fs';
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

// A cutting can be several metres off the mapped centre on a tight turn.
// Prefer the nearest four-metre strip with plausible road crossfall.
// Use the middle three returns so a ditch at one edge has little leverage.
function observation(height,x,z,nx,nz){
  const h=i=>height(x+nx*i,z+nz*i);
  const strip=[h(-2),h(-1),h(0),h(1),h(2)];
  let best=Infinity,value;
  function consider(offset){
    const relief=Math.max(...strip)-Math.min(...strip);
    if(!(relief<=.65))return;
    const score=Math.max(0,relief-.35)+.045*Math.abs(offset);
    if(score>=best)return;
    best=score;
    value=(strip[1]+strip[2]+strip[3])/3;
  }
  consider(0);
  if(best>0){
    const initial=strip.slice();
    for(const side of [-1,1]){
      strip.splice(0,5,...initial);
      for(let i=1;i<=12&&.045*i<best;i++){
        if(side<0){strip.pop();strip.unshift(h(-2-i))}
        else{strip.shift();strip.push(h(2+i))}
        consider(side*i);
      }
    }
  }
  return value;
}

// Robust smoothing spline on a 1 m lattice. Penalising second differences
// leaves a constant climb intact. Missing observations have zero weight, so
// the gradients of both approaches carry over a bridge or a short gap.
// W + scale^4 D2' D2 has only two off-diagonals on either side.
function fit(observations,scale){
  const n=observations.length,penalty=scale**4;
  let y;
  for(let pass=0;pass<5;pass++){
    const a=new Float64Array(n),b=new Float64Array(n),c=new Float64Array(n),rhs=new Float64Array(n);
    for(let i=0;i<n;i++){
      const h=observations[i];
      if(h!=null){
        const w=y?Math.min(1,.10/Math.max(.001,Math.abs(y[i]-h))):1;
        a[i]+=w;rhs[i]=w*h;
      }
      if(i>=2){
        a[i-2]+=penalty;a[i-1]+=4*penalty;a[i]+=penalty;
        b[i-1]-=2*penalty;b[i]-=2*penalty;c[i]+=penalty;
      }
    }
    for(let i=0;i<n;i++){
      if(i+1<n){
        const t=b[i+1]/a[i];
        a[i+1]-=t*b[i+1];rhs[i+1]-=t*rhs[i];
      }
      if(i+2<n){
        const t=c[i+2]/a[i];
        a[i+2]-=t*c[i+2];b[i+2]-=t*b[i+1];rhs[i+2]-=t*rhs[i];
      }
    }
    y=new Float64Array(n+2);
    for(let i=n-1;i>=0;i--)y[i]=(rhs[i]-(b[i+1]||0)*y[i+1]-(c[i+2]||0)*y[i+2])/a[i];
  }
  return d=>{
    const i=Math.min(n-2,Math.floor(d));
    return y[i]+(d-i)*(y[i+1]-y[i]);
  };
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
