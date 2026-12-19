import {regionDistance} from '../streaming/region-distance.mjs';

const EPSILON = 1e-8;

function boundaryDistance(outline, x, z) {
  let nearest = Infinity;
  for (const ring of outline) {
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const dx = ring[i] - ring[j], dz = ring[i + 1] - ring[j + 1];
      const t = Math.max(0, Math.min(1,
        ((x - ring[j]) * dx + (z - ring[j + 1]) * dz) / (dx * dx + dz * dz || 1)));
      nearest = Math.min(nearest, Math.hypot(x - ring[j] - dx * t, z - ring[j + 1] - dz * t));
    }
  }
  return nearest;
}

// A room may only evaluate an authoritative, loaded road layer. The boundary
// band lets the driving controller brake without flipping on coordinate noise.
export function roadRegionStatus(outline, position, {ready, layer, margin = .5}) {
  if (!ready || !Number.isFinite(layer) || !outline?.length ||
      !Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return 'waiting';
  const {x, z} = position;
  if (boundaryDistance(outline, x, z) <= margin) return 'boundary';
  return regionDistance(outline, x, z) === 0 ? 'inside' : 'outside';
}

// Keep the original segment number and fractions for stable road references.
// Sampling only the endpoints would allow a route through a concave cutout.
export function clipRoadToRegion(outline, points) {
  const parts = [];
  if (!outline?.length || !points?.every(p => p?.length === 2 && p.every(Number.isFinite))) return parts;
  for (let segment = 0; segment + 1 < points.length; segment++) {
    const [x, z] = points[segment];
    const dx = points[segment + 1][0] - x, dz = points[segment + 1][1] - z;
    const cuts = [0, 1];
    for (const ring of outline) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const ex = ring[i] - ring[j], ez = ring[i + 1] - ring[j + 1];
        const cross = dx * ez - dz * ex;
        if (Math.abs(cross) <= EPSILON) continue;
        const ax = ring[j] - x, az = ring[j + 1] - z;
        const t = (ax * ez - az * ex) / cross;
        const u = (ax * dz - az * dx) / cross;
        if (t > 0 && t < 1 && u >= -EPSILON && u <= 1 + EPSILON) cuts.push(t);
      }
    }
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const from = cuts[i - 1], to = cuts[i];
      if (to - from <= EPSILON) continue;
      const middle = (from + to) / 2;
      if (regionDistance(outline, x + dx * middle, z + dz * middle) > EPSILON) continue;
      const previous = parts.at(-1);
      if (previous?.segment === segment && Math.abs(previous.to - from) <= EPSILON) {
        previous.to = to;
        previous.end = [x + dx * to, z + dz * to];
      } else {
        parts.push({segment, from, to, start:[x + dx * from, z + dz * from], end:[x + dx * to, z + dz * to]});
      }
    }
  }
  return parts;
}

export function roadRouteInRegion(outline, points) {
  if (!points || points.length < 2) return false;
  const parts = clipRoadToRegion(outline, points);
  return parts.length === points.length - 1 &&
    parts.every((part, index) => part.segment === index && part.from === 0 && part.to === 1);
}

// Use the same station ownership and junction groups as cityNavSteps. Checking
// every intervening station prevents an anchor shortcut across a concave edge.
export function roadRegionNeighbours(track, outline, index) {
  const {positions, roads, junctionBySample} = track;
  const owner = i => track.roadOf ? track.roadOf[i] : track.samples[i]?.road;
  const road = roads[owner(index)];
  if (!road || !Number.isFinite(road.structure)) return [];
  const point = i => [positions[i * 4], positions[i * 4 + 2]];
  if (roadRegionStatus(outline, {x:point(index)[0],z:point(index)[1]},
    {ready:true,layer:road.structure,margin:0}) === 'outside') return [];
  const neighbours = [];
  for (const direction of [-1, 1]) {
    if (direction < 0 && road.oneway) continue;
    const next = index + direction;
    if (next < road._start || next > road._end) continue;
    if (roadRouteInRegion(outline, [point(index), point(next)])) neighbours.push(next);
  }
  for (const next of junctionBySample?.get(index) || []) {
    if (next === index) continue;
    const other = roads[owner(next)];
    if (!other || !Number.isFinite(other.structure) ||
      Math.abs(positions[index * 4 + 1] - positions[next * 4 + 1]) > 1.3) continue;
    if (roadRouteInRegion(outline, [point(index), point(next)])) neighbours.push(next);
  }
  return [...new Set(neighbours)];
}

export function roadBoundaryPlan(outline, points, junctions, options) {
  const waiting = {state:'waiting', speedLimit:0};
  const start = points?.[0];
  if (!start || roadRegionStatus(outline, {x:start[0],z:start[1]}, options) === 'waiting') return waiting;
  const parts = clipRoadToRegion(outline, points);
  let exitDistance = 0;
  for (let segment = 0; segment + 1 < points.length; segment++) {
    const part = parts.find(item => item.segment === segment && item.from === 0);
    if (!part) break;
    const length = Math.hypot(points[segment + 1][0] - points[segment][0], points[segment + 1][1] - points[segment][1]);
    exitDistance += length * part.to;
    if (part.to < 1) break;
    if (segment === points.length - 2) return {state:'inside'};
  }
  const legal = junctions.filter(junction => junction.canTurn && Number.isFinite(junction.distance) &&
    junction.distance >= 0 && junction.distance < exitDistance &&
    roadRegionStatus(outline, junction, options) === 'inside').sort((a, b) => a.distance - b.distance);
  if (legal.length < 2) return waiting;
  const turnaround = legal.at(-1), warning = legal.at(-2);
  const deceleration = options.deceleration ?? 2;
  if (!(deceleration > 0) || !Number.isFinite(deceleration)) return waiting;
  return {state:'turnaround', warning, turnaround, exitDistance,
    speedLimit:Math.sqrt(2 * deceleration * turnaround.distance)};
}

// An A* edge may skip many stations. Check intermediate points and the
// whole connecting segment even when both ends belong to the same region.
const routeChecks=new WeakMap();
export function roadLinkInRegion(outline,track,a,b,other=track){
  if(!outline?.length)return false;
  const P=track.positions,Q=other.positions;
  const road=(tr,i)=>tr.roads[tr.roadOf?.[i]??tr.samples[i]?.road];
  const start=road(track,a),end=road(other,b);
  if(!Number.isFinite(start?.structure)||!Number.isFinite(end?.structure))return false;
  if(track!==other){
    // routeLinks identifies the same OSM vertex in the two maps. Coarse
    // terrain and survey elevation can differ by tens of metres. Switching
    // the planning graph here never changes the physical contact surface.
    const x=P[a*4],z=P[a*4+2],u=Q[b*4],v=Q[b*4+2];
    return start.id!=null&&start.id===end.id&&start.structure===end.structure&&
      Math.hypot(x-u,z-v)<=1&&roadRouteInRegion(outline,[[x,z],[u,v]]);
  }
  if(start!==end){
    if(Math.abs(P[a*4+1]-Q[b*4+1])>1.3)return false;
    if(!track.junctionBySample.get(a)?.includes(b))return false;
    const p={x:P[a*4],z:P[a*4+2]};
    if(track.streets?.traffic?.allows?.(start.id,end.id,p)===false)return false;
    return roadRouteInRegion(outline,[[p.x,p.z],[Q[b*4],Q[b*4+2]]]);
  }
  if(start.oneway&&b<a)return false;
  let cache=routeChecks.get(track);
  if(cache?.outline!==outline){
    cache={outline,segments:new Map()};
    routeChecks.set(track,cache);
  }
  const lo=Math.min(a,b),hi=Math.max(a,b);
  const key=lo*(P.length/4)+hi;
  if(cache.segments.has(key))return cache.segments.get(key);
  const points=[];
  let length=0;
  for(let i=lo;i<=hi;i++){
    const x=P[i*4],z=P[i*4+2];
    if(i>lo)length+=Math.hypot(x-P[i*4-4],z-P[i*4-2]);
    points.push([x,z]);
  }
  const [x,z]=points[0];
  const safe=regionDistance(outline,x,z)===0&&
    (boundaryDistance(outline,x,z)>length||roadRouteInRegion(outline,points));
  cache.segments.set(key,safe);
  return safe;
}

const waiting=()=>({state:'waiting',speedLimit:0});
const planar=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

// Walk along the real, directed carriageway. OSM splits a highway many
// times at bridge ends, changes of speed limit and administrative borders.
export function createRoadBoundary(track,outline){
  const {positions:P,roads,junctionBySample}=track;
  const road=i=>roads[track.roadOf?.[i]??track.samples?.[i]?.road];
  const point=i=>({x:P[4*i],y:P[4*i+1],z:P[4*i+2]});
  const valid=(i,r)=>i>=r._start&&i<=r._end;
  const previous=new WeakMap();
  function direction(i,dir){
    const r=road(i),p=point(i);
    const ahead=valid(i+dir,r),q=point(i+(ahead?dir:-dir));
    const length=planar(p,q);
    if(!(length>.001))return null;
    return {x:(q.x-p.x)/length*(ahead?1:-1),z:(q.z-p.z)/length*(ahead?1:-1)};
  }
  function branches(i,dir,backwards){
    const at=point(i),from=road(i),forward=direction(i,dir);
    const options=[];
    for(const j of junctionBySample?.get(i)||[]){
      const to=road(j),q=point(j);
      if(i===j||!Number.isFinite(to?.structure)||Math.abs(at.y-q.y)>1.3||planar(at,q)>4)continue;
      if(track.streets?.traffic?.allows?.(backwards?to.id:from.id,backwards?from.id:to.id,at)===false)continue;
      for(const d of [-1,1]){
        if(!valid(j+d,to)||to.oneway&&(backwards?d>0:d<0))continue;
        const face=direction(j,d);
        if(!face||!forward)continue;
        const dot=face.x*forward.x+face.z*forward.z;
        options.push({j,d,to,dot,same:to.id===from.id||!!to.label&&to.label===from.label});
      }
    }
    return options.sort((a,b)=>Number(b.same)-Number(a.same)||b.dot-a.dot||a.to.id-b.to.id);
  }
  function sidePose(branch,space){
    const {j,d,to}=branch;
    if(to.structure!==0||to.oneway||to.roundabout||to.rank<=2||to.w<4.6)return;
    let remaining=space;
    for(let k=j;valid(k+d,to);k+=d){
      const p=point(k),q=point(k+d),len=planar(p,q);
      if(k!==j&&junctionBySample.has(k))return;
      if(!roadLinkInRegion(outline,track,k,k+d))return;
      if(len<remaining){remaining-=len;continue}
      const fx=(q.x-p.x)/len,fz=(q.z-p.z)/len;
      const offset=Math.min(to.w*.25,to.w*.5-1.25);
      const pos={x:p.x+fx*remaining+fz*offset,y:p.y+(q.y-p.y)*remaining/len,z:p.z+fz*remaining-fx*offset};
      if(roadRegionStatus(outline,pos,{ready:true,layer:0,margin:space})!=='inside')return;
      return {index:remaining<len*.5?k:k+d,point:pos,yaw:Math.atan2(fx,fz),way:to.id};
    }
  }
  function trace(start,dir,initial,space,backwards=false){
    let i=start,distance=initial,clear=0;
    const turns=[],visited=new Set();
    while(distance<4500&&!visited.has(i)){
      visited.add(i);
      const r=road(i),p=point(i);
      if(!Number.isFinite(r?.structure))return {turns,unknown:true};
      const next=i+dir;
      const arms=branches(i,dir,backwards);
      const onward=valid(next,r)?null:arms.find(o=>o.dot>.45&&(o.same||o.to.rank===r.rank));
      if(r.structure===0&&!r.roundabout){
        for(const arm of arms){
          if(arm===onward||arm.same)continue;
          const pose=sidePose(arm,space);
          if(!pose)continue;
          turns.push({index:i,way:arm.to.id,name:arm.to.label,pose,...p,distance});
          break;
        }
      }
      if(backwards&&turns.length)return {turns};
      if(!valid(next,r)){
        if(!onward)break;
        i=onward.j;dir=onward.d;
        continue;
      }
      const q=point(next),len=planar(p,q);
      if(clear<=len){
        clear=boundaryDistance(outline,p.x,p.z);
        if(clear<=len){
          const clipped=clipRoadToRegion(outline,[[p.x,p.z],[q.x,q.z]]);
          const until=clipped[0]?.from===0?clipped[0].to:0;
          if(until<1)return {turns,exitDistance:distance+until*len};
        }
      }
      clear-=len;
      distance+=len;i=next;
    }
    return {turns};
  }
  function inspect(car,{ready,free}={}){
    const i=car.trackIndex,r=road(i),pos=car.position;
    if(!Number.isFinite(r?.structure)||!ready?.(pos,i)||!outline?.length||
      !Number.isFinite(pos.x+pos.z+car.yaw))return waiting();
    const speed=Math.abs(car.speed),front=(car.spec?.bodyLength??4.6)/2;
    const clearance=boundaryDistance(outline,pos.x,pos.z);
    const outside=regionDistance(outline,pos.x,pos.z)>.5;
    if(clearance>4500&&!outside)return {state:'inside'};
    const f=direction(i,1);
    if(!f)return waiting();
    const dir=(Math.sin(car.yaw)*f.x+Math.cos(car.yaw)*f.z)*(car.speed<-.2?-1:1)<0?-1:1;
    const p=point(i),offset=((p.x-pos.x)*f.x+(p.z-pos.z)*f.z)*dir;
    const space=Math.max(12,front+7);
    let plan=previous.get(car);
    if(!plan||plan.i!==i||plan.dir!==dir||plan.space!==space){
      const ahead=trace(i,dir,0,space);
      const turns=ahead.turns;
      if((ahead.exitDistance!=null||outside||clearance<=front+1)&&turns.length<2){
        const prior=trace(i,-dir,0,space,true).turns[0];
        if(prior&&prior.index!==turns[0]?.index)turns.unshift({...prior,distance:-prior.distance});
      }
      plan={...ahead,i,dir,space};previous.set(car,plan);
    }
    const exitDistance=plan.exitDistance==null?Infinity:plan.exitDistance+offset;
    const stopMargin=front+2.75;
    if(!outside&&!Number.isFinite(exitDistance)){
      // A coast or a neighbouring district can be closer than the stopping
      // distance for kilometres. Use the traced road for aligned traffic.
      // For a departure from the road, test the actual heading (including
      // reverse) instead of treating a lateral edge as a crossing.
      const horizon=stopMargin+speed*speed/5+speed*.35;
      if(clearance>horizon)return {state:'inside'};
      const sign=car.speed<-.2?-1:1;
      const vx=Math.sin(car.yaw)*sign,vz=Math.cos(car.yaw)*sign;
      const lateral=Math.abs((pos.x-p.x)*f.z-(pos.z-p.z)*f.x);
      const aligned=lateral<=(r.w||0)/2&&dir*(f.x*vx+f.z*vz)>.985;
      const look=aligned?Math.min(horizon,front+speed*.35):horizon;
      if(clearance>look||roadRouteInRegion(outline,[[pos.x,pos.z],[pos.x+vx*look,pos.z+vz*look]]))
        return {state:'inside'};
    }
    const turn=plan.turns.at(-1),warning=plan.turns.at(-2);
    if(!turn||plan.unknown)return waiting();
    const remaining=outside?0:Math.max(0,turn.distance+offset-stopMargin);
    const speedLimit=remaining<.7?0:Math.sqrt(2*2.5*remaining);
    const base={warning,turnaround:turn,exitDistance,remaining,speedLimit};
    if(remaining<.7&&speed<.35){
      const pose=turn.pose;
      return ready(pose.point,pose.index)&&free?.(pose,car)
        ?{...base,state:'return',pose}:{...base,state:'waiting',speedLimit:0};
    }
    const braking=remaining<=Math.max(12,speed*speed/5+speed*.4);
    return {...base,state:braking?'brake':warning&&warning.distance+offset>120?'approach':'warn'};
  }
  return {inspect,track,outline};
}

export function boundaryControls(input,plan,speed){
  if(!plan||!Number.isFinite(plan.speedLimit)||Math.abs(speed)<plan.speedLimit-.4)return input;
  const brake=plan.speedLimit<1?1:Math.min(1,.32+Math.max(0,Math.abs(speed)-plan.speedLimit)*.15);
  return {...input,throttle:0,throttleTarget:0,brake:Math.max(input.brake||0,brake),
    reverseRequest:false,handbrake:plan.speedLimit<1&&Math.abs(speed)<.4};
}
