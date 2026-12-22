// Compile deterministic time-indexed route fragments from a road graph.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

// Read the same versioned graph as the optional resident service. Reject
// malformed inputs before creating files or entering a bounded route search.
function validateGraph(graph){
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  if(graph?.version!==1||!Array.isArray(graph.edges)||!graph.edges.length||
    !Array.isArray(graph.turnChains)||!Array.isArray(graph.busRoutes)||
    !Array.isArray(graph.freightRoutes)||!Array.isArray(graph.commutes)||
    !integer(graph.commuteWaves))throw Error('Invalid graph header');
  for(const [i,e] of graph.edges.entries()){
    if(e?.id!==i||!integer(e.from)||!integer(e.to)||!Number.isSafeInteger(e.way)||
      ![e.x,e.z,e.endX,e.endZ].every(v=>Number.isFinite(v)&&Math.abs(v)<1e9)||
      ![e.length,e.speed,e.layer].every(Number.isFinite)||e.length<=0||e.speed<=0||
      !['urban','suburban','rural'].includes(e.zone)||
      e.blockedWays!=null&&(!Array.isArray(e.blockedWays)||!e.blockedWays.every(Number.isSafeInteger)))
      throw Error('Invalid edge '+i);
  }
  for(const chain of graph.turnChains){
    if(!Array.isArray(chain)||chain.length<3||![0,1,false,true].includes(chain[0])||
      !chain.slice(1).every(Number.isSafeInteger))throw Error('Invalid turn restriction');
  }
  const route=ids=>Array.isArray(ids)&&ids.length>0&&ids.every(i=>integer(i)&&i<graph.edges.length);
  for(const r of [...graph.busRoutes,...graph.freightRoutes]){
    if(!route(r?.edges)||!Array.isArray(r.departures)||
      r.departures.some((n,i)=>!Number.isFinite(n)||n<0||i>0&&n<=r.departures[i-1])||
      r.stops!=null&&(!Array.isArray(r.stops)||r.stops.some(n=>!integer(n)||n>=r.edges.length)))
      throw Error('Invalid scheduled route');
  }
  for(const r of graph.commutes){
    if(!route(r?.out)||!route(r.back)||!Number.isFinite(r.depart)||!Number.isFinite(r.returnAt))
      throw Error('Invalid commute');
  }
}

export function buildWellingtonTrips(graphPath,outDir){
  if(typeof graphPath!=='string'||!graphPath||typeof outDir!=='string'||!outDir)
    throw TypeError('graphPath and outDir are required');
  if(existsSync(outDir)&&(!lstatSync(outDir).isDirectory()||readdirSync(outDir).length))
    throw Error('Output directory must be empty');
  const input=readFileSync(graphPath);
  const graph=JSON.parse(gunzipSync(input));
  validateGraph(graph);
  const {edges}=graph;
  mkdirSync(outDir,{recursive:true});
  const out=[], rev=new Int32Array(edges.length).fill(-1);
  const tileSize=1000, tiles=new Map(), stats={tileSize,routes:0,slots:0,visits:0,coverage:0,signalCount:0};
  const coverage=new Uint8Array(edges.length);
  let random=0x37C0411;
  const rand=()=>(random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296;
  for(const e of edges)(out[e.from]??=[]).push(e.id);
  for(const e of edges)for(const other of out[e.to]??[])if(edges[other].to===e.from&&edges[other].way===e.way){rev[e.id]=other;break}
  const rules=new Map();
  const maxHistory=Math.max(0,...graph.turnChains.map(chain=>chain.length-2));
  for(const [only,...chain] of graph.turnChains){
    if(!rules.has(chain[0]))rules.set(chain[0],[]);
    rules.get(chain[0]).push({only,chain});
  }
  function legal(ids){
    let seen=[];
    for(let i=0;i<ids.length;i++){
      const e=edges[ids[i]],prev=i&&edges[ids[i-1]];
      if(i&&(prev.to!==e.from||prev.blockedWays?.includes(e.way)))return false;
      if(e.way===seen.at(-1))continue;
      for(let j=0;j<seen.length;j++){
        const checks=rules.get(seen[j]);
        if(!checks)continue;
        const n=seen.length-j;let forced=false,allowed=false;
        for(const {only,chain} of checks){
          if(n>=chain.length||!seen.slice(j).every((w,k)=>chain[k]===w))continue;
          if(only){forced=true;allowed||=chain[n]===e.way}
          else if(n===chain.length-1&&chain[n]===e.way)return false;
        }
        if(forced&&!allowed)return false;
      }
      seen.push(e.way);if(seen.length>maxHistory)seen.shift();
    }
    return true;
  }
  function reverse(ids){return ids.map(i=>rev[i]).reverse()}
  function walk(start,goal){
    const ids=[start],seen=new Set([edges[start].from]); let len=edges[start].length;
    for(let step=0;len<goal&&step<480;step++){
      const e=edges[ids.at(-1)]; seen.add(e.to);
      const next=(out[e.to]??[]).filter(i=>!seen.has(edges[i].to)&&!e.blockedWays?.includes(edges[i].way));
      if(!next.length)break;
      let which,best=Infinity;
      for(const i of next){
        const r=edges[i],dot=((r.endX-r.x)*(e.endX-e.x)+(r.endZ-r.z)*(e.endZ-e.z))/(e.length*r.length);
        const weight=(r.way===e.way?3:1)*(.65+.65*Math.max(-.7,dot))*(r.speed>=18?1.4:1);
        const score=-Math.log(1-rand())/weight;
        if(score<best){which=i;best=score}
      }
      ids.push(which);len+=edges[which].length;
    }
    return len>=Math.min(850,goal*.7)&&legal(ids)?ids:null;
  }
  // Search for a directed return; reject the candidate if its full turn history is illegal.
  function returnVia(start,end,maxDistance){
    if(start===end)return null;
    const q=[],cost=new Map(),parent=new Map();
    const target=edges[end];
    function push(id,d,p){
      if(d>maxDistance||d>=(cost.get(id)??Infinity))return;
      cost.set(id,d);parent.set(id,p);
      const e=edges[id],f=d+Math.hypot(e.endX-target.endX,e.endZ-target.endZ);
      let i=q.length;
      while(i&&q[(i-1)>>1][0]>f){q[i]=q[(i-1)>>1];i=(i-1)>>1}
      q[i]=[f,id,d];
    }
    function pop(){
      const a=q[0],v=q.pop();
      if(q.length){
        let i=0;
        while(2*i+1<q.length){
          let j=2*i+1;if(j+1<q.length&&q[j+1][0]<q[j][0])j++;
          if(q[j][0]>=v[0])break;
          q[i]=q[j];i=j;
        }
        q[i]=v;
      }
      return a;
    }
    // End at the original departure node. The previous curb stop separates trips.
    for(const n of out[edges[start].to]??[])push(n,edges[n].length,-1);
    let count=0;
    while(q.length&&count++<3800){
      const [,id,d]=pop();if(cost.get(id)!==d)continue;
      const e=edges[id];
      if(e.to===target.from){
        const list=[];
        for(let u=id;u!==-1;u=parent.get(u))list.push(u);
        list.reverse();return legal(list)?list:null;
      }
      for(const n of out[e.to]??[]){
        const a=edges[n];if(a.to!==e.from&&!e.blockedWays?.includes(a.way))push(n,d+a.length,id);
      }
    }
    return null;
  }
  function timetable(ids,stops=[]){
    assert(legal(ids));
    const rows=[];let t=0;
    for(const [j,i] of ids.entries()){
      const e=edges[i],dwell=j&&stops.includes(j)?10_000:0;
      // A deterministic free-flow baseline. Live queues belong to the room.
      const dt=Math.ceil(e.length*1000/Math.max(2,e.speed));
      rows.push([i,t,t+dwell,t+dwell+dt]);t+=dwell+dt;
    }
    return {rows,duration:t};
  }
  function writeRoute(plan,meta){
    const rid=stats.routes++,frags=new Map();
    for(const [i,start,go,end] of plan.rows){
      const e=edges[i];coverage[i]=1;
      for(let x=Math.floor(Math.min(e.x,e.endX)/tileSize);x<=Math.floor(Math.max(e.x,e.endX)/tileSize);x++)
        for(let z=Math.floor(Math.min(e.z,e.endZ)/tileSize);z<=Math.floor(Math.max(e.z,e.endZ)/tileSize);z++){
          const id=x+','+z;
          let tile=tiles.get(id);
          if(!tile)tiles.set(id,tile={id,edges:[],frags:[],lookup:new Map()});
          let ei=tile.lookup.get(i);
          if(ei===undefined){
            tile.lookup.set(i,ei=tile.edges.length);
            tile.edges.push([e.x,e.z,e.endX,e.endZ,e.way,e.layer,i]);
            if(e.signal)stats.signalCount++;
          }
          let frag=frags.get(id);
          if(!frag){frags.set(id,frag=[]);tile.frags.push([rid,plan.duration,meta,frag])}
          frag.push(start,go,end,ei);stats.visits++;
        }
    }
  }
  let seq=0;
  for(const [type,routes,pool] of [['bus',graph.busRoutes,4],['freight',graph.freightRoutes,2]]){
    for(const r of routes){
      writeRoute(timetable(r.edges,r.stops),[type,seq,r.line??r.type,r.direction??'',pool,r.departures]);seq+=pool;
    }
  }
  const waves=graph.commuteWaves;
  for(const [idx,p] of graph.commutes.entries()){
    for(const [leg,ids] of [[0,p.out],[1,p.back]])writeRoute(timetable(ids),['commute',seq+idx,leg,p.depart,p.returnAt,waves,graph.commutes.length]);
  }
  seq+=graph.commutes.length*waves;stats.scheduled=seq;
  let attempts=0,flipped=0;
  while(seq<8192&&attempts++<100000){
    // Keep the first two thirds demand-weighted so motorways remain active.
    // For the rest, prefer an unvisited approach without forcing an illegal turn.
    let origin=edges[Math.floor(rand()*edges.length)];
    if(seq>=stats.scheduled+Math.ceil((8192-stats.scheduled)*2/3)){
      for(let n=0;coverage[origin.id]&&n<24;n++)origin=edges[Math.floor(rand()*edges.length)];
    }
    const lengthWeight=Math.min(1,Math.max(.19,origin.length/22));
    const demandWeight=origin.speed>=19?1:origin.zone==='urban'?.76:origin.zone==='suburban'?.58:.28;
    if(rand()>lengthWeight*demandWeight)continue;
    const ids=walk(origin.id,1500+rand()*4400);
    if(!ids)continue;
    let back=reverse(ids);
    if(back.includes(-1)||!legal(back)){
      back=returnVia(ids.at(-1),origin.id,9000);
      if(!back)continue;
      flipped++;
    }
    const a=timetable(ids),b=timetable(back);
    const longest=Math.max(a.duration,b.duration);
    if(longest>600000)continue;
    const period=Math.ceil((longest*1.25+25000)/1000);
    for(const [leg,p] of [[0,a],[1,b]])writeRoute(p,['ordinary',seq,leg,origin.zone,period]);
    seq++;
  }
  assert.equal(seq,8192);
  stats.slots=seq;stats.attempts=attempts;stats.detours=flipped;stats.coverage=coverage.reduce((a,b)=>a+b,0);
  // Directed kilometres are a coverage diagnostic. They are not a claim
  // that every mapped road is legal, reachable or equally well travelled.
  stats.byRoad={};
  for(const e of edges){
    for(const key of ['all',e.zone,'layer'+e.layer,...(e.speed>=80/3.6?['highway']:[])]){
      const row=stats.byRoad[key]??={total:0,covered:0,meters:0,coveredMeters:0};
      row.total++;
      row.meters+=e.length;
      if(coverage[e.id]){row.covered++;row.coveredMeters+=e.length}
    }
  }
  for(const row of Object.values(stats.byRoad)){
    row.meters=Math.round(row.meters);
    row.coveredMeters=Math.round(row.coveredMeters);
  }
  mkdirSync(join(outDir,'tiles'),{recursive:true});
  let bytes=0,largest=0;
  const files={};
  function writeFragment(name,value){
    const packed=gzipSync(JSON.stringify(value),{level:6});
    files[name]=[packed.length,createHash('sha256').update(packed).digest('hex')];
    writeFileSync(join(outDir,name),packed);
    return packed.length;
  }
  const sizes=[];
  for(const [id,tile] of tiles){
    delete tile.lookup;
    const size=writeFragment('tiles/'+id+'.gz',tile);
    bytes+=size;largest=Math.max(largest,size);
    sizes.push(size);
  }
  stats.bytes=bytes;stats.tiles=tiles.size;stats.largest=largest;stats.p95Tile=sizes.sort((a,b)=>a-b)[Math.ceil(sizes.length*.95)-1];
  const routes=[...graph.busRoutes,...graph.freightRoutes,...graph.commutes.flatMap(p=>[{edges:p.out},{edges:p.back}])];
  mkdirSync(join(outDir,'anchors'),{recursive:true});
  let anchorBytes=0;
  for(const [rid,route] of routes.entries()){
    const anchors=[];
    let d=0,next=230;
    // Reuse the exact departure and dwell offsets encoded in the spatial tiles.
    const {rows}=timetable(route.edges,route.stops);
    for(const [j,[id,,,t]] of rows.entries()){
      const e=edges[id];
      d+=e.length;
      const stop=!!route.stops?.includes(j+1),terminal=j===route.edges.length-1;
      if(stop||terminal||d>=next){
        anchors.push({index:j,way:e.way,x:e.endX,z:e.endZ,layer:e.layer,t,stop,terminal});
        next=d+240;
      }
    }
    anchorBytes+=writeFragment('anchors/'+rid+'.gz',anchors);
  }
  const list={version:1,graphSha256:createHash('sha256').update(input).digest('hex'),
    tiles:[...tiles.keys()].sort(),anchors:routes.length,files,stats:{...stats,anchorBytes}};
  writeFileSync(join(outDir,'list.json'),JSON.stringify(list));
  return list;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  if(process.argv.length!==4){
    console.error('Usage: node tools/build-wellington-trips.mjs <graph.gz> <outDir>');
    process.exitCode=1;
  }else{
    const {version,graphSha256,stats}=buildWellingtonTrips(process.argv[2],process.argv[3]);
    console.log(JSON.stringify({version,graphSha256,stats}));
  }
}
