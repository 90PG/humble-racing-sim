import {trafficLimit,SPEEDING_FACTOR} from './traffic-speed.mjs';
import {trailers,trackTrailer} from '../../simulation/vehicle-dynamics/articulation.mjs';
import {commercialDimensions} from '../../simulation/vehicle-dynamics/commercial-dimensions.mjs';
import {motorcycles} from '../../simulation/vehicle-dynamics/motorcycles.mjs';
// Work only on the loaded navigation graph. The dense lane samples belong to
// this short rolling route, never to the shared track or the player's nav.
const span=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const mix=(a,b,k)=>a+(b-a)*k;

// Directional turn masks and the road mesh may come from different map
// revisions. Reserve the oncoming lanes before choosing a turn lane.
function laneMasks(traffic,road,dir){
  const masks=traffic.lanes?.(road.id,dir);
  if(road.oneway||!road.lanes)return masks;
  const n=road.lanes,opposite=traffic.lanes?.(road.id,-dir);
  const base=Math.max(1,Math.floor(n/2));
  if(!masks&&!opposite)return;
  const theirs=opposite?.length??Math.max(1,n-masks.length);
  const collision=masks&&opposite&&masks.length+theirs>n;
  const count=Math.min(masks?.length??base,collision?base:Math.max(1,n-theirs));
  if(!masks)return count===base?undefined:Array(count).fill(7);
  return count===masks.length?masks:masks.slice(0,count);
}

export function trafficEdge(track,from,dir){
  const {samples,roads,streets}=track,a=samples[from],road=roads[a.road];
  const to=from+dir;
  if(track.reports?.segments.get(Math.min(from,to))?.closed)return;
  if(to<road._start||to>road._end||dir<0&&road.oneway||road.rank>=8||road.id>=1e10)return;
  const posted=streets.traffic.limit(road.id,dir);
  const lanes=laneMasks(streets.traffic,road,dir);
  if(posted<0||lanes&&!lanes.some(Boolean))return;
  const b=samples[to],w=Math.min(a.w,b.w);
  if(w<2.75||!road.oneway&&w<4.6)return;
  const length=span(a.p,b.p);
  if(length<.02||Math.abs(a.p.y-b.p.y)>length*.45+.4)return;
  const limit=posted||(road.rank>=7?15:road.rank>=5?30:50);
  return {from,to,dir,road,length,limit,posted,lanes,
    fx:(b.p.x-a.p.x)/length,fz:(b.p.z-a.p.z)/length};
}

function exitChoices(track,edge){
  const {samples,junctionBySample,streets}=track;
  const group=junctionBySample.get(edge.to);
  if(!group){
    const next=trafficEdge(track,edge.to,edge.dir);
    return next?[{next,total:1}]:[];
  }
  const point=samples[edge.to].p,choices=[];
  let total=0,arms=0,width=0,skew=0;
  for(const i of group){
    const s=samples[i],road=track.roads[s.road];
    const incoming=samples[edge.to].section;
    const merge=incoming?.parent===i,split=s.section?.parent===edge.to;
    if(Math.abs(s.p.y-point.y)>1.3||!merge&&!split&&span(s.p,point)>4)continue;
    width=Math.max(width,Math.min(9,s.w*.5));
    arms+=Number(i>road._start)+Number(i<road._end);
    for(const dir of [1,-1]){
      if(i===edge.to&&dir===-edge.dir)continue;
      const next=trafficEdge(track,i,dir);
      if(!next||next.to===edge.from||!streets.traffic.allows(edge.road.id,road.id,point,edge.via))continue;
      const dot=edge.fx*next.fx+edge.fz*next.fz;
      // On an oblique intersection the edge of the outgoing carriageway
      // reaches well upstream. Reserve space for a waiting car's corner.
      if(dot<-.4&&dot>-.93&&!road.roundabout&&road!==edge.road){
        const sin=Math.abs(edge.fx*next.fz-edge.fz*next.fx);
        const offset=Math.max(0,samples[edge.to].w*.5-1.5);
        skew=Math.max(skew,(s.w*.5-(offset+1)*dot)/sin);
      }
      if(dot<-.66)continue;
      const intent=dot>.91?2:edge.fz*next.fx>edge.fx*next.fz?1:4;
      if(edge.lanes&&!edge.lanes.some(mask=>mask&intent))continue;
      // Prefer through traffic, but let side streets and roundabout exits see traffic too.
      const weight=(.4+Math.max(0,dot)**3*2)/(1+Math.max(0,road.rank-edge.road.rank));
      const factor=track.reports?.segments.get(Math.min(next.from,next.to))?.factor??1;
      total+=(edge.road.roundabout&&!road.roundabout?2.3:weight)*factor;
      choices.push({next,total,dot,laneShift:merge?incoming.laneBase:split?-s.section.laneBase:undefined});
    }
  }
  for(const choice of choices){
    const {next,dot}=choice;
    if(arms>2){
      const cross=edge.fz*next.fx-edge.fx*next.fz;
      choice.node={id:group[0],point,width,turn:dot>.91?0:Math.sign(cross),
        skew:dot>.91&&!next.road.roundabout?Math.max(0,Math.min(4,skew-width)):0,
        // An acute right turn runs alongside the opposing exit for several
        // metres before the two centrelines cross. Keep the nose upstream.
        setback:cross<0&&dot>.5&&dot<=.91?(width+1)/-cross-width+1:0,
        entering:!edge.road.roundabout&&!!next.road.roundabout,
        leaving:!!edge.road.roundabout&&!next.road.roundabout,
        circulating:!!edge.road.roundabout,rank:edge.road.rank,
        fx:edge.fx,fz:edge.fz};
    }
  }
  return choices;
}
function chooseNext(track,edge,random){
  const choices=exitChoices(track,edge);
  if(!choices.length)return;
  if(!track.junctionBySample.has(edge.to))return choices[0].next;
  const n=random()*choices.at(-1).total;
  const {next,laneShift,node}=choices.find(c=>n<c.total)||choices.at(-1);
  edge.laneShift=laneShift;
  if(node)edge.node=node;
  return next;
}

// Project a directional control onto its original road before mapping onto
// the offset lane. Subtracting the lateral offset as distance biases bends.
export function trafficStation(edge,x,z,tolerance=3){
  const dx=x-edge.origin.x,dz=z-edge.origin.z,d=dx*edge.fx+dz*edge.fz;
  if(d<-.4||d>edge.length+.4||Math.abs(dx*edge.fz-dz*edge.fx)>tolerance)return Infinity;
  return mix(edge.start,edge.end,Math.min(1,Math.max(0,d/edge.length)));
}

// Pick once per continuous approach, using the actual outgoing movement.
// Keep the centre lane of an untagged odd-width two-way road unassigned.
function chooseLanes(edges,random){
  let preference=edges[0].preference;
  const runs=[];
  for(let i=0;i<edges.length;){
    const e=edges[i];
    let end=i;
    while(end+1<edges.length&&!edges[end].node&&edges[end+1].road===e.road)end++;
    const turn=edges[end].node?.turn||0,mask=turn>0?1:turn<0?4:2;
    const n=e.road.lanes||1;
    const count=e.lanes?.length??(e.road.oneway?n:Math.max(1,Math.floor(n/2)));
    const choices=[];
    for(let j=0;j<Math.min(n,count);j++)if(!e.lanes||e.lanes[j]&mask)choices.push(j);
    if(!choices.length&&e.lanes)for(let j=0;j<Math.min(n,count);j++)if(e.lanes[j])choices.push(j);
    if(preference==null&&choices.length>1)preference=random();
    const entry=edges[i-1]?.node;
    const previous=runs.at(-1)?.lane;
    const incoming=previous==null?null:previous+(edges[i-1].laneShift??0);
    // Do not move out of a marked approach lane for a preference on
    // the outgoing road. Enter the nearest compatible exit lane.
    let lane=turn>0?choices[0]:turn<0?choices.at(-1):
      choices[Math.floor((preference||0)*choices.length)];
    if(incoming!=null&&choices.length&&(entry||edges[i-1].laneShift!=null||Math.abs(incoming-lane)>1)){
      lane=choices.reduce((a,b)=>Math.abs(incoming-a)<=Math.abs(incoming-b)?a:b);
    }
    runs.push({i,end,choices,turn,lane:edges[i].lane??lane??0});
    for(let j=i;j<=end;j++)edges[j].preference=preference;
    i=end+1;
  }
  // Plan the approach before the lane markings become restrictive. Avoid
  // weaving back to a preferred lane on each short, straight continuation.
  for(let k=runs.length-2;k>=0;k--){
    const run=runs[k],next=runs[k+1];
    if(run.turn||run.choices.length<2||edges[run.i].lane!=null)continue;
    const before=edges[run.end],after=edges[next.i];
    if(before.fx*after.fx+before.fz*after.fz<.91)continue;
    // A merge adds lanes on one side. Keep the approach lane and
    // translate its index, even when the exit has a different count.
    if(before.laneShift!=null&&before.road.lanes<after.road.lanes)continue;
    const dist=j=>Math.abs(j+(before.laneShift??0)-next.lane);
    run.lane=run.choices.reduce((a,b)=>dist(a)<=dist(b)?a:b);
    run.planned=next.planned||!!next.turn||next.choices.length===1;
  }
  for(const run of runs){
    const entry=edges[run.i-1];
    // Match the turning lane on an unrestricted exit. Respect an earlier
    // choice when a downstream turn already requires a different lane.
    if(entry?.node?.turn&&run.choices.length>1&&!run.turn&&!run.planned){
      run.lane=entry.node.turn>0?run.choices[0]:run.choices.at(-1);
    }
    for(let j=run.i;j<=run.end;j++)edges[j].lane??=run.lane;
  }
}

// Move into an added lane after it opens, or leave a disappearing lane
// before it ends. Interpolate by metres, including duplicate graph nodes.
function blendLanes(samples,edges,track){
  const changes=[];
  for(let i=1;i<edges.length;i++){
    const a=edges[i-1],b=edges[i];
    if(a.lane===b.lane||a.node||a.laneShift!=null)continue;
    const forward=b.road.lanes>a.road.lanes;
    const dir=forward?1:-1,side=forward?b:a;
    const from=forward?b.first:a.last;
    // Finish moving across before the queue's stop line. Otherwise a
    // red light freezes successive vehicles diagonally across two lanes.
    let extent=25;
    if(forward)for(const h of track.signalStops?.get(b.road.id)||[]){
      if(h.walk||b.fx*h.fx+b.fz*h.fz<.7)continue;
      const p=samples[from].p,stop=(h.sx-p.x)*b.fx+(h.sz-p.z)*b.fz;
      if(stop>0)extent=Math.min(extent,Math.max(13,stop-3));
    }
    let to=from;
    for(let j=from+dir;j>=0&&j<samples.length;j+=dir){
      const s=samples[j];
      if(s.road!==samples[from].road||s.lane!==side.lane)break;
      to=j;
      if(Math.abs(s.dist-samples[from].dist)>=extent)break;
    }
    const run=samples[to].dist-samples[from].dist;
    if(!run)continue;
    changes.push({from:Math.min(from,to),to:Math.max(from,to),
      turn:Math.sign(a.lane-b.lane),steps:Math.abs(a.lane-b.lane)});
    for(let j=from;j!==to;j+=dir){
      const t=(samples[j].dist-samples[from].dist)/run;
      samples[j].lane=mix(forward?a.lane:b.lane,side.lane,t*t*(3-2*t));
    }
  }
  return changes;
}

// Offsetting a tight inside bend by more than its radius folds the lane
// backwards. Join the straight parts at their tangent intersection instead.
function unfoldTurns(points,samples,edges){
  let last=-1;
  for(let i=0;i+1<edges.length;i++){
    const a=edges[i],b=edges[i+1];
    if(!a.node?.turn||a.road.roundabout||b.road.roundabout)continue;
    const cross=a.fx*b.fz-a.fz*b.fx;
    if(Math.abs(cross)<.4)continue;
    const at=samples[a.last].dist;
    // An adjacent junction on the same road can be closer than the
    // tangent window. Neither anchor may pass through that junction.
    const radius=Math.max(9,a.node.width+5);
    let lo=i,hi=i+1;
    while(lo>0&&!edges[lo-1].node&&edges[lo-1].road===a.road&&at-samples[edges[lo].first].dist<radius)lo--;
    while(hi+1<edges.length&&!edges[hi].node&&edges[hi+1].road===b.road&&samples[edges[hi].last].dist-at<radius)hi++;
    const min=Math.max(last,edges[lo].first),max=edges[hi].last;
    if(min>=a.last)continue;
    let start=a.last,end=b.first,fold=false;
    while(start>min&&at-samples[start].dist<6)start--;
    while(end<max&&samples[end].dist-at<6)end++;
    for(let j=start;j<end;j++){
      const p=points[j],q=points[j+1];
      if((q.x-p.x)*(a.fx+b.fx)+(q.z-p.z)*(a.fz+b.fz)<-.01){fold=true;break}
    }
    if(!fold)continue;
    while(start>min&&at-samples[start].dist<radius)start--;
    while(end<max&&samples[end].dist-at<radius)end++;
    const p=points[start],q=points[end],dx=q.x-p.x,dz=q.z-p.z;
    const u=(dx*b.fz-dz*b.fx)/cross,v=(a.fx*dz-a.fz*dx)/cross;
    if(u<1||v<1||u>radius*1.6||v>radius*1.6)continue;
    const x=p.x+a.fx*u,z=p.z+a.fz*u;
    const length=samples[end].dist-samples[start].dist;
    for(let j=start+1;j<end;j++){
      const t=(samples[j].dist-samples[start].dist)/length,s=1-t;
      points[j].x=p.x*s*s+2*x*s*t+q.x*t*t;
      points[j].z=p.z*s*s+2*z*s*t+q.z*t*t;
    }
    last=end;
  }
}

// The next trip can choose another lane on the very same road. Keep the
// occupied pose at the seam and join the new lane gradually. Build stations,
// turn controls and speed caps from the joined points, not the old geometry.
function continueLane(points,samples,changes,{x,y,z,fx,fz}){
  const dx=x-points[0].x,dy=y-points[0].y,dz=z-points[0].z;
  const side=dz*fx-dx*fz;
  const length=Math.min(35,Math.max(8,7*Math.abs(side)));
  const smooth=t=>t*t*(3-2*t);
  let end=0;
  for(;end<points.length;end++){
    const p=points[end],d=samples[end].dist;
    if(d>=length)break;
    const shift=1-smooth(d/length);
    // Keep the incoming tangent through the first axle sample. Limiting
    // this to the first few metres keeps the next bend in the route.
    const bend=smooth(Math.max(0,Math.min(1,(d-1.6)/5)));
    p.x=mix(x+fx*d,p.x+dx*shift,bend);
    p.z=mix(z+fz*d,p.z+dz*shift,bend);
    p.y+=dy*shift;
  }
  if(Math.abs(side)>=1.5){
    // Use the ordinary gap reservation, including the car alongside us.
    changes.unshift({from:0,to:Math.min(end,points.length-1),turn:Math.sign(side),
      steps:Math.max(1,Math.round(Math.abs(side)/3.5))});
  }
}

export function laneGeometry(track,edges,lanePath,random,continuing){
  chooseLanes(edges,random);
  const samples=[],indices=[];
  const {roads,streets}=track;
  let dist=0;
  for(const e of edges){
    const a=track.samples[e.from],b=track.samples[e.to];
    e.origin=a.p;
    const n=Math.ceil(e.length/3.5);
    e.first=samples.length;
    for(let j=0;j<=n;j++){
      const k=j/n;
      indices.push(samples.length);
      samples.push({road:a.road,w:mix(a.w,b.w,k),lanes:mix(a.lanes,b.lanes,k),
        section:j===0?a.section:j===n?b.section:undefined,
        lane:e.lane,dist:dist+k*e.length,
        p:{x:mix(a.p.x,b.p.x,k),y:mix(a.p.y,b.p.y,k),z:mix(a.p.z,b.p.z,k)}});
    }
    e.last=samples.length-1;dist+=e.length;
  }
  const changes=blendLanes(samples,edges,track);
  const points=lanePath(indices,samples,roads,track.cityId);
  unfoldTurns(points,samples,edges);
  if(continuing)continueLane(points,samples,changes,continuing);
  let length=0;
  const nodes=[],signs=[];
  for(const e of edges){
    e.start=length;
    for(let j=e.first;j<=e.last;j++){
      const p=points[j];
      if(j>0)length+=span(points[j-1],p);
      p.at=length;
      p.edge=e;
    }
    e.end=length;
    if(e.node){
      const p=points[e.last],o=e.node.point;
      const offset=Math.abs((p.x-o.x)*e.fz-(p.z-o.z)*e.fx);
      nodes.push({...e.node,at:length,edge:e,offset});
    }
    for(const h of streets.traffic.stops.get(e.road.id)||[]){
      if(h.dir&&e.dir!==h.dir)continue;
      const at=trafficStation(e,h.x,h.z,4.5);
      if(!Number.isFinite(at)||signs.some(s=>s.h===h&&Math.abs(s.at-at)<1))continue;
      signs.push({at,h});
    }
  }
  for(const node of nodes){
    const sign=signs.findLast(s=>s.at<=node.at+.5&&s.at>=node.at-24);
    if(sign)node.sign=sign;
    if(node.entering)node.exit=nodes.find(n=>n.at>node.at&&n.leaving)?.at;
  }
  // A backward pass propagates the next curve, lower limit or dead end. The
  // local cap is still checked at the exact boundary in the simulation.
  let cap=0,fastCap=0,safetyCap=0;
  for(let i=points.length-1;i>=0;i--){
    const p=points[i],q=points[i+1],e=p.edge;
    const ds=q?q.at-p.at:0;
    const limit=Math.min(e.limit/3.6,e.road.roundabout?6.1:Infinity);
    cap=Math.min(limit,Math.sqrt(cap*cap+5*ds));
    fastCap=Math.min(e.road.roundabout?limit:limit*SPEEDING_FACTOR,Math.sqrt(fastCap*fastCap+5*ds));
    safetyCap=Math.min(e.road.roundabout?limit:Infinity,Math.sqrt(safetyCap*safetyCap+5*ds));
    if(i>0&&q&&ds>.02){
      let k=i-1;
      while(k>0&&points[k].at>=p.at-.02)k--;
      const a=points[k],u=p.at-a.at;
      if(u>.02){
        const dot=((p.x-a.x)*(q.x-p.x)+(p.z-a.z)*(q.z-p.z))/(ds*u);
        const bend=Math.acos(Math.max(-1,Math.min(1,dot)));
        if(bend>.01){
          const curve=Math.max(2.4,Math.sqrt(2.4*(u+ds)*.5/bend));
          cap=Math.min(cap,curve);fastCap=Math.min(fastCap,curve);safetyCap=Math.min(safetyCap,curve);
        }
      }
    }
    p.cap=cap;p.fastCap=fastCap;p.safetyCap=safetyCap;
  }
  for(const change of changes){
    change.start=points[change.from].at;
    change.end=points[change.to].at;
  }
  return {edges,points,nodes,signs,length,changes};
}

export const addressEdgeLimit=1024;
export function planTrip(track,start,dir,random,retained=[],goal=550,stops,budget){
  const edges=retained.slice();
  const visited=new Set();
  let length=edges.reduce((sum,e)=>sum+e.length,0);
  let next=edges.length?chooseNext(track,edges.at(-1),random):trafficEdge(track,start,dir);
  let arrival=0,arrivalLength=0,clearance=0;
  // Bound planning work by graph complexity, independent of road spacing.
  const edgeLimit=stops?addressEdgeLimit:360;
  while(next&&edges.length<edgeLimit&&(length<goal||stops&&!arrival)){
    if(budget)budget.remaining--;
    const prev=edges.at(-1);
    if(prev)next.via=prev.road.id===next.road.id?prev.via:[...(prev.via||[]),prev.road.id].slice(-4);
    edges.push(next);
    length+=next.length;
    if(stops){
      if(next.node)clearance=next.node.width+7;
      clearance-=next.length;
      if(length>=80&&clearance<=0&&next.to!==start&&stops.has(next.to)&&!track.junctionBySample.has(next.to)){
        arrival=edges.length;
        arrivalLength=length;
      }
    }
    if(length>=goal&&(!stops||arrival)||edges.length===edgeLimit)break;
    const group=track.junctionBySample.get(next.to);
    if(group){
      // A short loop can put the same trip into its own entry queue.
      // End at the next destination instead of driving laps indefinitely.
      if(visited.has(group[0]))break;
      visited.add(group[0]);
    }
    next=chooseNext(track,next,random);
  }
  if(stops){
    if(!arrival)return null;
    edges.length=arrival;
    return {edges,length:arrivalLength,deadEnd:false};
  }
  const deadEnd=length<goal&&edges.length<360;
  // Do not end inside a junction, including the first few metres of
  // its exit. A truncated turn has neither a valid tangent nor room for
  // the last vehicle to leave the intersection.
  let margin=0;
  while(edges.length>retained.length){
    const edge=edges.at(-1);
    if(track.junctionBySample.has(edge.to))margin=Math.max(margin,(edge.node?.width??5)+7);
    if(margin<=0){
      let back=0;
      for(let i=edges.length-1;i>=retained.length&&back<12;i--){
        const e=edges[i];
        if(e.node&&back<e.node.width+3){margin=back+e.node.width+7;break}
        back+=e.length;
      }
      if(margin<=0)break;
    }
    margin-=edge.length;
    length-=edge.length;
    edges.pop();
  }
  if(!edges.length)return null;
  return {edges,length,deadEnd};
}

export function trafficRoute(track,start,dir,lanePath,random,retained=[]){
  const trip=planTrip(track,start,dir,random,retained);
  if(!trip)return null;
  const route=laneGeometry(track,trip.edges,lanePath,random);
  route.deadEnd=trip.deadEnd;
  return route;
}

export function pathIndex(path,at,i=0){
  const points=path.points;
  while(i>0&&points[i].at>at)i--;
  while(i<points.length-2&&points[i+1].at<=at)i++;
  return i;
}

// A cab and the car behind its semitrailer can be on the same steep
// street with their origins several metres apart vertically. Compare at
// the occupied part of the lane, without increasing the deck tolerance.
export function trafficSameLevel(a,b,tolerance){
  if(Math.abs(a.y-b.y)<=tolerance)return true;
  return trailerAtLevel(a,b,tolerance)||trailerAtLevel(b,a,tolerance);
}
function trailerAtLevel(truck,other,tolerance){
  if(!truck.trailer||!truck.path||!truck.rearLength)return false;
  const behind=(truck.x-other.x)*truck.fx+(truck.z-other.z)*truck.fz;
  if(behind<=0)return false;
  const at=truck.at-Math.min(behind,truck.rearLength);
  const points=truck.path.points;
  const i=pathIndex(truck.path,at,truck.ptr),p=points[i],q=points[i+1];
  // The trailer can extend past the first lane point on promotion.
  const height=p.y+(q.y-p.y)*(at-p.at)/(q.at-p.at||1);
  return Math.abs(height-other.y)<=tolerance;
}

// Keep the route station, signs and junctions in the original lane's frame.
// The lateral curve starts and ends tangent to the lane, including mid-pass
// window rebuilds. Its slope converts travel along the curve to lane metres.
export function passingSlope(pass,at){
  const d=at-pass.start;
  if(d<=0||d>=pass.end||d>=pass.out&&d<=pass.back)return 0;
  const span=d<pass.out?pass.out:pass.end-pass.back;
  const t=(d<pass.out?d:pass.end-d)/span;
  return (d<pass.out?1:-1)*pass.shift*6*t*(1-t)/span;
}

export function trafficPose(car){
  const {path,at}=car;
  const i=car.ptr=pathIndex(path,at,car.ptr),a=path.points[i],b=path.points[i+1];
  const f=Math.min(1,Math.max(0,(at-a.at)/(b.at-a.at||1)));
  car.x=mix(a.x,b.x,f);
  car.z=mix(a.z,b.z,f);
  car.y=mix(a.y,b.y,f);
  const pointAt=d=>{
    const k=pathIndex(path,d,i),p=path.points[k],q=path.points[k+1];
    const t=Math.min(1,Math.max(0,(d-p.at)/(q.at-p.at||1)));
    return {x:mix(p.x,q.x,t),y:mix(p.y,q.y,t),z:mix(p.z,q.z,t)};
  };
  // A short centre tangent swings both ends of a rigid truck across the
  // opposing lane on a bend. Fit its axle chord, keeping the route station
  // unchanged. A tractor still uses the separate articulated hitch model.
  const rig=trailers[car.type];
  const halfBase=rig?0:(commercialDimensions[car.type]?.base||0)/2000;
  const reach=halfBase<=1.6?1.6:Math.max(1.6,Math.min(halfBase,at-path.points[0].at,path.points.at(-1).at-at));
  const lo=pointAt(at-reach),hi=pointAt(at+reach);
  car.yaw=Math.atan2(hi.x-lo.x,hi.z-lo.z);
  car.pitch=Math.atan2(lo.y-hi.y,span(lo,hi));
  car.fx=Math.sin(car.yaw);car.fz=Math.cos(car.yaw);
  if(reach>1.6){
    // Apply just the lateral component. Bound the correction at a tight
    // corner so an axle spanning two streets cannot cut across the kerb.
    const dx=(lo.x+hi.x)*.5-car.x,dz=(lo.z+hi.z)*.5-car.z;
    const side=Math.max(-.25,Math.min(.25,dx*car.fz-dz*car.fx));
    car.x+=side*car.fz;car.z-=side*car.fx;
  }
  const pass=car.overtake,laneX=car.x,laneZ=car.z;
  if(pass){
    const d=at-pass.start;
    const t=Math.max(0,Math.min(1,d/pass.out,(pass.end-d)/(pass.end-pass.back)));
    const shift=pass.shift*t*t*(3-2*t);
    car.x+=car.fz*shift;
    car.z-=car.fx*shift;
    car.yaw+=Math.atan(passingSlope(pass,at));
    car.fx=Math.sin(car.yaw);car.fz=Math.cos(car.yaw);
  }
  if(car.impact){car.x+=car.impact.x;car.z+=car.impact.z}
  car.edge=a.edge;car.limit=a.edge.limit;
  car.speed=Math.min(car.speed,trafficLimit(car,car.limit,a.edge.road?.roundabout));
  if(rig)car.trailer=trackTrailer(car.trailer,rig,car.x,car.z,car.yaw);
  if(motorcycles[car.type]){
    const run=Math.max(.1,span(lo,hi));
    // A constant offset alongside the other car is still a straight line.
    // Use the change in heading to bank into and out of the passing lane.
    let curve=2*((hi.x+lo.x-2*laneX)*car.fz-(hi.z+lo.z-2*laneZ)*car.fx)/(run*run*.5);
    if(pass)curve+=(Math.atan(passingSlope(pass,at+reach))-Math.atan(passingSlope(pass,at-reach)))/run;
    car.bank=-Math.atan(Math.max(-.8,Math.min(.8,curve*car.speed**2/9.81)));
  }
}

// A bounded directed search for a known destination. It uses the same
// restrictions, lane masks and turn metadata as an ordinary lane driver.
// The caller can spread expansion across ticks without sharing a search
// budget with unrelated departures.
export function directedTrafficTrip(track,starts,destinations,{limit=45000,minLength=80,approach=null}={}){
  const targets=new Set(destinations);
  const goals=destinations.map(i=>track.samples[i].p);
  const best=new Map(),queue=[];
  let expansions=0,done=false;
  const key=e=>2*e.from+Number(e.dir>0);
  function push(edge,prev,via){
    if(!edge)return;
    const g=(prev?.g||0)+edge.length*(edge.road.rank>5?1.4:1)+(via?.node?.turn?8:0);
    if((best.get(key(edge))??Infinity)<=g)return;
    best.set(key(edge),g);
    const p=track.samples[edge.to].p;
    let d=Infinity;
    for(const goal of goals)d=Math.min(d,span(p,goal));
    const row={edge,prev,via,g,f:g+d};
    let i=queue.length;
    while(i>0){
      const parent=(i-1)>>1;
      if(queue[parent].f<=row.f)break;
      queue[i]=queue[parent];i=parent;
    }
    queue[i]=row;
  }
  function pop(){
    const head=queue[0],last=queue.pop();
    if(!queue.length)return head;
    let i=0;
    while(2*i+1<queue.length){
      let j=2*i+1;
      if(j+1<queue.length&&queue[j+1].f<queue[j].f)j++;
      if(queue[j].f>=last.f)break;
      queue[i]=queue[j];i=j;
    }
    queue[i]=last;
    return head;
  }
  // A driver already on an approach must respect its lane and turn restrictions.
  if(approach){
    const edge=trafficEdge(track,approach.from,approach.dir);
    if(edge){
      edge.via=approach.via;
      if(edge.lanes&&approach.lane!=null)edge.lanes=edge.lanes.map((mask,i)=>i===approach.lane?mask:0);
      push(edge);
    }
  }else for(const start of starts){
    // A junction can store one sample per arm at the same physical node.
    // A reroute beginning exactly at that node must seed every arm because
    // there is no incoming edge from which to discover its siblings.
    const group=track.junctionBySample.get(start)??[start];
    for(const origin of group)for(const dir of [1,-1])push(trafficEdge(track,origin,dir));
  }
  function run(budget){
    while(!done&&queue.length&&expansions<limit){
      if(budget.remaining<=0)return;
      const row=pop(),e=row.edge;
      if(best.get(key(e))!==row.g)continue;
      expansions++;budget.remaining--;
      if(targets.has(e.to)&&row.g>=minLength){
        const edges=[];
        let length=0;
        for(let node=row;node;node=node.prev){
          const edge=node.edge;
          if(node.prev){
            node.prev.edge.laneShift=node.via.laneShift;
            if(node.via.node)node.prev.edge.node=node.via.node;
          }
          edges.push(edge);
          length+=edge.length;
        }
        done=true;
        return {edges:edges.reverse(),length,deadEnd:false};
      }
      for(const via of exitChoices(track,e)){
        const next=via.next;
        next.via=e.road.id===next.road.id?e.via:[...(e.via||[]),e.road.id].slice(-4);
        push(next,row,via);
      }
    }
    done=true;
    return null;
  }
  return {run,get expansions(){return expansions}};
}
