import {trafficEdge} from './traffic-route.mjs';
import {BUS_LINES} from './traffic-schedule.mjs';
import {cruiseSpeed} from './traffic-speed.mjs';

// Keep one immutable address catalogue per round. Replay the catalogue
// through the new spatial index instead of keeping stale sample numbers.
export function roomAddresses(round){
  const records=[],keys=new Set(),termini=new Set(BUS_LINES.flatMap(line=>line.ends));
  let next=0;
  function register(token,region,rows){
    if(token!==round)return 0;
    const before=records.length;
    for(const {street,x,z,hn,terminus=false} of rows){
      if(!Number.isFinite(x+z)||!street)continue;
      const key=region+'\0'+street+'\0'+(terminus?'end':(hn??''))+','+x+','+z;
      if(keys.has(key))continue;
      keys.add(key);
      records.push({region,street,x,z,terminus:terminus&&termini.has(street)});
    }
    return records.length-before;
  }
  function consume(budget,add){
    while(next<records.length&&budget-->0)add(records[next++]);
  }
  consume.rewind=()=>{next=0};
  return {register,consume,get size(){return records.length},get round(){return round},
    reset(token){round=token;next=records.length=0;keys.clear()}};
}

export function trafficReplica(round){
  const cars=[],rendered=[];
  return {role:'replica',round,cars,population:cars,rendered,
    apply(token,rows){
      if(token!==round)return false;
      const previous=new Map(cars.map(c=>[c.id,c]));
      cars.length=0;
      for(const row of rows){
        const old=previous.get(row.id);
        cars.push(old&&old.generation===row.generation?Object.assign(old,row):{...row});
      }
      return true;
    },
    selectVisible(intersects){
      rendered.length=0;
      for(const row of cars)if(intersects(row))rendered.push(row);
    },
    tick(){}};
}

const roadAt=(tr,i)=>tr.roadOf?.[i]??tr.samples[i].road;
function coords(tr,i){
  const p=tr.positions,k=i*4;
  return p?{x:p[k],y:p[k+1],z:p[k+2]}:tr.samples[i].p;
}
function keyOf(tr,r){
  const a=coords(tr,r._start),b=coords(tr,r._end);
  return [r.id,r.structure,Math.round(a.x),Math.round(a.z),Math.round(b.x),Math.round(b.z)].join('/');
}

// A single read-only navigation graph. Detailed samples remain lazy, and
// each way is owned once even where two physics windows overlap.
export function trafficGraph(tracks){
  if(!tracks.length)throw Error('Missing traffic windows');
  if(tracks.length===1)return tracks[0];
  const roads=[],sources=[],maps=[],seen=new Map(),junctionBySample=new Map(),signalStops=new Map();
  const reports={segments:new Map()};
  let size=0;
  for(const tr of tracks){
    const map=new Int32Array(tr.roads.length).fill(-1);
    maps.push(map);
    for(const [i,road] of tr.roads.entries()){
      const key=keyOf(tr,road);
      if(seen.has(key)){map[i]=seen.get(key);continue}
      seen.set(key,roads.length);
      map[i]=roads.length;
      const count=road._end-road._start+1;
      sources.push({tr,road,map});
      roads.push({...road,_ri:roads.length,_start:size,_end:size+count-1});
      size+=count;
    }
  }
  const positions=new Float64Array(size*4),roadOf=new Uint32Array(size);
  for(const [ri,r] of roads.entries()){
    const {tr,road}=sources[ri];
    roadOf.fill(ri,r._start,r._end+1);
    if(tr.positions)positions.set(tr.positions.subarray(road._start*4,(road._end+1)*4),r._start*4);
    else for(let j=0;j<=r._end-r._start;j++){
      const p=tr.samples[road._start+j].p;
      positions.set([p.x,p.y,p.z,j],(r._start+j)*4);
    }
  }
  function remap(tr,map,i){
    const ri=roadAt(tr,i),road=tr.roads[ri],r=roads[map[ri]];
    if(r._end-r._start===road._end-road._start)return r._start+i-road._start;
    const f=(i-road._start)/(road._end-road._start||1);
    return r._start+Math.round(f*(r._end-r._start));
  }
  const heads=new Set();
  for(const [k,tr] of tracks.entries()){
    const map=maps[k];
    for(const [i,group] of tr.junctionBySample){
      if(group[0]!==i)continue;
      const shared=new Set();
      for(const g of group){
        const j=remap(tr,map,g);
        shared.add(j);
        for(const other of junctionBySample.get(j)||[])shared.add(other);
      }
      const merged=[...shared].sort((a,b)=>a-b);
      for(const j of merged)junctionBySample.set(j,merged);
    }
    for(const [way,list] of tr.signalStops||[]){
      if(!signalStops.has(way))signalStops.set(way,new Set());
      for(const head of list){
        const id=[way,head.id,head.phase,head.fx>0,head.fz>0].join('/');
        if(heads.has(id))continue;
        heads.add(id);signalStops.get(way).add(head);
      }
    }
    for(const [i,value] of tr.reports?.segments||[])reports.segments.set(remap(tr,map,i),value);
  }
  const samples=new Proxy({length:size},{get(target,key){
    if(typeof key==='symbol'||key in target)return target[key];
    const i=Number(key),ri=roadOf[i];
    if(ri==null)return;
    const {tr,road,map}=sources[ri];
    const s=tr.samples[road._start+i-roads[ri]._start];
    const section=s.section?.parent!=null?{...s.section,parent:remap(tr,map,s.section.parent)}:s.section;
    return {p:s.p,road:ri,lanes:s.lanes,w:s.w,section,t:s.t};
  }});
  const temp=[];
  function samplesNear(x,z,r,out=[]){
    out.length=0;
    for(const [k,tr] of tracks.entries()){
      for(const i of tr.samplesNear(x,z,r,temp)){
        const ri=maps[k][roadAt(tr,i)];
        if(sources[ri].tr===tr)out.push(remap(tr,maps[k],i));
      }
    }
    return out;
  }
  return {samples,roads,positions,roadOf,samplesNear,signalStops,reports,junctionBySample,
    cityId:tracks[0].cityId,nation:tracks[0].nation,streets:tracks[0].streets};
}

// Save way, direction, layer, metric chainage and the centreline needed to
// move between windows. No old sample, road object or junction index survives.
export function journeyFor(track,trip){
  const spans=[],points=new Float64Array((trip.edges.length+1)*4);
  let distance=0;
  for(const [i,e] of trip.edges.entries()){
    let s=spans.at(-1);
    if(!s||s.way!==e.road.id||s.dir!==e.dir||s.node||s.layer!==e.road.structure||
      s.limit!==e.limit||s.roundabout!==!!e.road.roundabout){
      s={way:e.road.id,dir:e.dir,layer:e.road.structure,limit:e.limit,roundabout:!!e.road.roundabout,start:distance,first:i};
      spans.push(s);
    }
    const p=coords(track,e.from);
    points.set([p.x,p.y,p.z,distance],4*i);
    if(e.node){
      const {id,point,...flags}=e.node;
      s.node=flags;
    }
    e.meter=distance;
    distance+=e.length;
    s.end=distance;s.last=i+1;
  }
  const p=coords(track,trip.edges.at(-1).to);
  points.set([p.x,p.y,p.z,distance],points.length-4);
  return {spans,points,length:distance};
}

export function advanceJourney(c,dt,serviceTravel){
  const {points:p,spans,length}=c.journey;
  const s=spans.find(s=>s.end>c.mileage);
  if(!s)return false;
  c.speed=Math.min(c.speed+2*dt,cruiseSpeed(c,s.limit,s.roundabout));
  c.mileage+=serviceTravel?serviceTravel(c,dt*c.speed):dt*c.speed;
  if(c.mileage>=length)return false;
  if(c.mileage>=s.end){
    const next=spans.find(span=>span.end>c.mileage);
    if(!next)return false;
    c.speed=Math.min(c.speed,cruiseSpeed(c,next.limit,next.roundabout));
  }
  let i=c.station??0;
  while(i&&p[4*i+3]>c.mileage)i--;
  while(p[4*i+7]<=c.mileage)i++;
  c.station=i;
  const k=4*i,t=(c.mileage-p[k+3])/(p[k+7]-p[k+3]);
  c.x=p[k]+t*(p[k+4]-p[k]);c.y=p[k+1]+t*(p[k+5]-p[k+1]);c.z=p[k+2]+t*(p[k+6]-p[k+2]);
  c.yaw=Math.atan2(p[k+4]-p[k],p[k+6]-p[k+2]);
  return true;
}

export function bindJourney(c,track,nearby){
  const {points:p,spans,length}=c.journey,edges=[];
  const near=[];
  function lookup(s,station){
    const k=station*4,x=p[k],z=p[k+2];
    let best=Infinity,index;
    for(const i of nearby(x,z,15,near,track)){
      const road=track.roads[roadAt(track,i)];
      if(road.id!==s.way||road.structure!==s.layer)continue;
      const q=coords(track,i);
      const d=(q.x-x)**2+(q.z-z)**2;
      if(d<best){index=i;best=d}
    }
    return index;
  }
  let first=spans.findIndex(s=>s.end>c.mileage);
  if(first<0)return false;
  // Preserve approach geometry if the start is still loaded.
  while(first>0&&lookup(spans[first-1],spans[first-1].first)!=null)first--;
  let bound=0;
  for(let k=first;k<spans.length;k++){
    const s=spans[k],a=lookup(s,s.first),b=lookup(s,s.last);
    if(a==null||b==null||(b-a)*s.dir<=0)break;
    const start=edges.length;
    let meters=0;
    for(let i=a;i!==b;i+=s.dir){
      const e=trafficEdge(track,i,s.dir);
      if(!e||e.road.id!==s.way){edges.length=start;break}
      e.meter=meters;e.index=edges.length;
      meters+=e.length;edges.push(e);
    }
    if(edges.length===start)break;
    const ratio=(s.end-s.start)/meters;
    for(let i=start;i<edges.length;i++){
      edges[i].meter=s.start+ratio*edges[i].meter;
      edges[i].scale=ratio;
    }
    const last=edges.at(-1);
    if(s.node){
      const group=track.junctionBySample.get(b);
      last.node={...s.node,id:group?.[0]??b,point:coords(track,b)};
    }
    bound=s.end;
  }
  if(!edges.length||bound<=c.mileage)return false;
  c.trip={edges,length:bound,partial:bound<length-.001};
  c.origin=edges[0].from;c.destination=edges.at(-1).to;
  c.index=edges.findLastIndex(e=>e.meter<=c.mileage);
  const e=edges[c.index];
  c.offset=(c.mileage-e.meter)/(e.scale||1);
  return true;
}
