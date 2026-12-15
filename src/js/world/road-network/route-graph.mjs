import {roadSeconds} from './route-time.mjs';

// Geometry for planning only. The driving window owns pavement, lane
// samples, collisions and terrain. Keep the original vertices outside it.
export function routeGraph(rows,names,elevation,tagRoad){
  let count=0;
  for(const row of rows)count+=row[7].length/4;
  const positions=new Float32Array(4*count),roadOf=new Uint32Array(count);
  const groups=new Map(),junctionBySample=new Map(),roads=[],byWay=new Map();
  let i=0;
  for(const row of rows){
    const [id,name,w,structure,rank,oneway,lanes,points]=row;
    const road={id,label:names[name],w,structure,rank,oneway,lanes,_start:i,_end:i+points.length/4-1,anchors:[]};
    tagRoad?.(road);
    const ri=roads.length;
    roads.push(road);
    byWay.set(id,road);
    let distance=0;
    for(let k=0;k<points.length;k+=4,i++){
      const x=points[k],z=points[k+1],key=points[k+3],p=i*4;
      if(k)distance+=Math.hypot(x-points[k-4],z-points[k-3]);
      positions[p]=x;
      positions[p+1]=row.scenic?points[k+2]:elevation(x,z)+(road.passage?0:points[k+2]);
      positions[p+2]=z;
      positions[p+3]=distance;
      roadOf[i]=ri;
      if(!key)continue;
      road.anchors.push(i);
      // Keys belong to one export. A reused key at another coordinate
      // cannot connect two ways, even when their projections are close.
      const group=groups.get(key);
      if(!group)groups.set(key,[i]);
      else if(positions[group[0]*4]===x&&positions[group[0]*4+2]===z)group.push(i);
    }
  }
  for(const group of groups.values())if(group.length>1)for(const j of group)junctionBySample.set(j,group);
  return {nation:'nz',positions,roadOf,roads,byWay,junctionBySample};
}

// Local packs and the national export number their junctions independently.
// Change graphs along an identical OSM way at a shared vertex, never by
// matching a key or snapping a nearby road across an overpass.
export function routeLinks(local,trunk,reverse=false,allow=null){
  const links=new Map(),a=local.positions,b=trunk.positions;
  for(const road of local.roads){
    const other=trunk.byWay.get(road.id);
    if(!other||road.structure!==other.structure)continue;
    let j=other._start;
    for(const i of [road._start,...road.anchors,road._end]){
      const x=a[i*4],z=a[i*4+2];
      if(allow&&!allow(x,z))continue;
      for(let k=j;k<=other._end;k++){
        if(x!==b[k*4]||z!==b[k*4+2]){
          // Projected city survey vs integer national coordinates. Allow
          // rounding only at corresponding ends in the same way direction.
          if(!(i===road._start&&k===other._start||i===road._end&&k===other._end)||
            (x-b[k*4])**2+(z-b[k*4+2])**2>1)continue;
        }
        if(reverse)links.set(k,i);
        else links.set(i,k);
        j=k;
        break;
      }
    }
  }
  return links;
}

// The map picker projects onto a segment, which may be hundreds of metres
// long on the open road. Retain that position for the final partial edge.
export function routeDestination(graph,x,z,y=null){
  const P=graph.positions;
  let best=Infinity,hit=null;
  for(const road of graph.roads){
    for(let i=road._start;i<road._end;i++){
      const k=i*4,dx=P[k+4]-P[k],dz=P[k+6]-P[k+2];
      const t=Math.max(0,Math.min(1,((x-P[k])*dx+(z-P[k+2])*dz)/(dx*dx+dz*dz||1)));
      const px=P[k]+t*dx,pz=P[k+2]+t*dz,py=P[k+1]+t*(P[k+5]-P[k+1]);
      const d=(x-px)**2+(z-pz)**2,score=d+(y==null?0:16*(y-py)**2);
      if(score>=best)continue;
      best=score;
      hit={road,index:t<.5?i:i+1,other:t<.5?i+1:i,x:px,z:pz,distance:Math.sqrt(d)};
    }
  }
  return hit;
}

export function routeContinuation(layers,paths,hit){
  const points=[];
  const traffic=layers[0].track?.streets?.traffic;
  let distance=0,seconds=0,finalDir=hit.other-hit.index;
  function append(x,z,road,dir){
    const p=points.at(-1);
    if(p){
      if(p.x===x&&p.z===z)return;
      const step=Math.hypot(x-p.x,z-p.z);
      distance+=step;
      seconds+=roadSeconds(step,road,dir,traffic);
    }
    points.push({x,z});
  }
  for(let l=1;l<layers.length;l++){
    const {positions:P,roadOf,roads,junctionBySample}=layers[l].track,path=paths[l];
    const add=(i,dir=1)=>append(P[4*i],P[4*i+2],roads[roadOf[i]],dir);
    add(path[0]);
    for(let k=1;k<path.length;k++){
      const i=path[k-1],j=path[k];
      if(roadOf[i]!==roadOf[j]||junctionBySample.get(i)?.includes(j)){add(j);continue}
      const dir=Math.sign(j-i);
      for(let a=i;a!==j;){
        a+=dir;
        if(l===layers.length-1&&k===path.length-1&&a===j&&a-dir===hit.other){
          finalDir=dir;
          break;
        }
        add(a,dir);
      }
    }
  }
  append(hit.x,hit.z,hit.road,finalDir);
  return {points,distance,seconds,way:hit.road.id,label:hit.road.label};
}
