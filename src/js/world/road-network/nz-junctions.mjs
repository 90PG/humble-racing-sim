// Finish the graph-connected footprint after adjacent junctions have been
// combined. A trim that was clear of its own arms can now end inside a
// different arm of the same patch. Use the swept cross-sections, not the
// distance between the road centres.
function edge(s,k,side,verges,width){
  const extra=!width?0:s.section?.inner===side?s.section.shoulder:
    Math.min(verges.get(2*k+Number(side>0))??width,(side<0?s.leftVerge:s.rightVerge)??s.verge??width);
  const d=(s.w*.5+extra)*side;
  return {x:s.p.x+s.r.x*d,z:s.p.z+s.r.z*d};
}

function span(S,i,verges,width){
  const a=S[i],b=S[i+1];
  const l=edge(a,i,-1,verges,width),r=edge(a,i,1,verges,width);
  const u=edge(b,i+1,-1,verges,width),v=edge(b,i+1,1,verges,width);
  return {i,points:[l,r,u,v],x0:Math.min(l.x,r.x,u.x,v.x),x1:Math.max(l.x,r.x,u.x,v.x),
    z0:Math.min(l.z,r.z,u.z,v.z),z1:Math.max(l.z,r.z,u.z,v.z)};
}

// Test all possible hull edges: the inner edge can fold back on a short
// bend. A shared end edge (zero area) must not propagate down a street.
function separated(a,b){
  for(let i=0;i<3;i++)for(let j=i+1;j<4;j++){
    const x=a[j].z-a[i].z,z=a[i].x-a[j].x;
    if(x===0&&z===0)continue;
    let lo=Infinity,hi=-Infinity,min=Infinity,max=-Infinity;
    for(let k=0;k<4;k++){
      const p=a[k].x*x+a[k].z*z,q=b[k].x*x+b[k].z*z;
      lo=Math.min(lo,p);hi=Math.max(hi,p);min=Math.min(min,q);max=Math.max(max,q);
    }
    if(Math.min(hi-min,max-lo)<=.0002*Math.hypot(x,z))return true;
  }
  return false;
}
function overlap(a,b){
  return a.x1>b.x0&&a.x0<b.x1&&a.z1>b.z0&&a.z0<b.z1&&
    !separated(a.points,b.points)&&!separated(b.points,a.points);
}

// Along a hillside, nearby arms can only have room for a narrow verge.
// Look for a separating line on the long sides of the paved strips.
function clearance(a,b){
  let best=-Infinity;
  for(let n=0;n<2;n++){
    const u=a[n],v=a[n+2],x=v.z-u.z,z=u.x-v.x;
    const len=Math.hypot(x,z);
    if(len<.001)continue;
    const scale=(n===0?-1:1)/len;
    let gap=Infinity;
    for(const q of b)gap=Math.min(gap,((q.x-u.x)*x+(q.z-u.z)*z)*scale);
    best=Math.max(best,gap);
  }
  return best;
}

function crossSlope(s){
  const g=s.grade;
  return g?g.weight*(g.plane.gx*s.r.x+g.plane.gz*s.r.z):0;
}

// Compare the end of one cut to the closest point on the other. Keep
// some headroom under the mesh solver's 28% maximum for crossfall.
function crowded(a,b,limit){
  const dx=a.p.x-b.p.x,dz=a.p.z-b.p.z;
  const reach=(a.w+b.w)*.5+limit;
  if(dx*dx+dz*dz>reach*reach)return false;
  const dy=a.p.y-b.p.y;
  for(const d of [-a.w*.5,a.w*.5]){
    const x=dx+a.r.x*d,z=dz+a.r.z*d;
    const t=Math.max(-b.w*.5,Math.min(b.w*.5,x*b.r.x+z*b.r.z));
    const gap=Math.hypot(x-b.r.x*t,z-b.r.z*t);
    if(gap<.005&&Math.abs(dy)>.002)return true;
    if(gap<limit&&Math.abs(dy+crossSlope(a)*d-crossSlope(b)*t)>.25*gap+.002)return true;
  }
  return false;
}

// claim maps each covered strip (station i to i+1) to its entire patch.
// Only graph neighbours can extend that patch. No global proximity joins.
export function* closeNzJunctions(S,roads,groups,claim,existing,verges,width,due){
  // Simple intersections keep their cheaper analytic mesh unless another
  // footprint actually reaches them.
  const simple=new Set();
  for(const indices of existing.values()){
    if(claim.has(indices[0]))continue;
    const spans=new Set(indices);
    for(const i of spans)claim.set(i,spans);
    simple.add(spans);
  }

  function add(set,i){
    let other=claim.get(i);
    if(other===set)return set;
    simple.delete(set);
    if(other){
      simple.delete(other);
      if(other.size>set.size)[set,other]=[other,set];
      for(const k of other){set.add(k);claim.set(k,set)}
    }else{
      set.add(i);claim.set(i,set);
    }
    return set;
  }

  // Compare against the original outside edges. Applying one shoulder
  // reduction early can hide a second conflict at the other end.
  const cache=new Map(),limits=new Map();
  function box(i){
    let entry=cache.get(i);
    if(!entry)cache.set(i,entry=span(S,i,verges,width));
    return entry;
  }
  function narrow(i,j,gap){
    const a=S[j].p,b=S[j+1].p;
    for(const k of [i,i+1]){
      const s=S[k],side=(a.x+b.x-2*s.p.x)*s.r.x+(a.z+b.z-2*s.p.z)*s.r.z>0?1:-1;
      const key=2*k+Number(side>0),room=Math.max(0,gap*.45-.02);
      if(room>=width)continue;
      limits.set(key,Math.min(room,limits.get(key)??width));
    }
    simple.delete(claim.get(i));
  }
  function clash(i,j,a,b){
    if(!overlap(a,b))return false;
    if(S[i].road!==S[j].road||Math.abs(i-j)>1){
      const x=span(S,i,verges,0),z=span(S,j,verges,0);
      if(overlap(x,z))return true;
      const l=x.points,r=z.points;
      const gap=Math.max(clearance(l,r),clearance(r,l));
      if(gap>=-.0001){
        narrow(i,j,gap);narrow(j,i,gap);
        return false;
      }
    }
    return true;
  }

  // Leave one road width behind the cut to clear the last graph node.
  function clearRun(k,dir,road){
    const start=S[k];
    for(let j=k;Math.abs(S[j].length-start.length)<start.w;j-=dir){
      if(groups.has(j)||j-dir<road._start||j-dir>road._end||!claim.has(Math.min(j,j-dir)))return false;
    }
    return true;
  }
  // Parallel arms on a hillside can keep climbing at different rates.
  // Walk the facing verges without extending the patch along both ways.
  function divided(i,k,j,l){
    if(claim.has(i)||claim.has(j))return false;
    const di=i===k?1:-1,dj=j===l?1:-1;
    const left=roads[S[k].road],right=roads[S[l].road];
    if(!clearRun(k,di,left)||!clearRun(l,dj,right))return false;
    let separate=false;
    while(i>=left._start&&i<left._end&&j>=right._start&&j<right._end){
      const a=S[k],b=S[l];
      if((a.r.x*b.r.x+a.r.z*b.r.z)*di*dj<.96)break;
      const lane=span(S,i,verges,0).points,other=span(S,j,verges,0).points;
      const gap=Math.max(clearance(lane,other),clearance(other,lane));
      if(gap<.01)break;
      separate=true;
      if(gap>=2*width)break;
      narrow(i,j,gap);narrow(j,i,gap);
      const p=S[k+di].p,q=S[l+dj].p;
      const ahead=di*((p.x-q.x)*a.t.x+(p.z-q.z)*a.t.z);
      // Advance the shorter arm first on roads with unequal station spacing.
      if(ahead<.05){k+=di;i+=di}
      if(ahead>-.05){l+=dj;j+=dj}
      if(groups.has(k)||groups.has(l)||claim.has(i)||claim.has(j))break;
    }
    return separate;
  }

  // Coarse NZ roads may not have a survey plane at all. A shared graph
  // node still has to carry vehicles between its at-grade approaches.
  for(const [k,group] of groups){
    if(k!==group[0])continue;
    if(due?.())yield;
    const arms=[];
    for(const j of group){
      const s=S[j],rd=roads[s.road];
      if(rd.structure||s.deck||s.section)continue;
      for(const d of [-1,1]){
        const i=Math.min(j,j+d);
        if(i<rd._start||i>=rd._end||S[j+d].deck)continue;
        arms.push(i);
      }
    }
    if(arms.length<2)continue;
    const first=claim.get(arms[0]);
    if(first&&arms.every(i=>claim.get(i)===first))continue;
    if(arms.length===2&&!overlap(span(S,arms[0],verges,width),span(S,arms[1],verges,width)))continue;
    let set=new Set();
    for(const i of arms)set=add(set,i);
  }

  // An approach can continue under a different way number before
  // reaching the edge of the neighbouring carriageway.
  function boundary(set){
    const ends=new Map();
    for(const i of set)for(const k of [i,i+1]){
      const group=groups.get(k);
      if(!group&&set.has(k===i?i-1:i+1))continue;
      for(const j of group||[k]){
        const s=S[j],rd=roads[s.road];
        if(rd.structure||group&&s.deck)continue;
        if(j>rd._start&&!set.has(j-1))ends.set(j-1,j);
        if(j<rd._end&&!set.has(j))ends.set(j,j);
      }
    }
    return ends;
  }

  function* expand(queue,dirty=new Set()){
    for(const initial of queue){
      if(due?.())yield;
      cache.clear();
      queue.delete(initial);
      let set=initial;
      if(claim.get(set.values().next().value)!==set)continue;

      function conflicts(j){
        const next=box(j);
        for(const k of set)if(clash(j,k,next,box(k)))return true;
        return false;
      }
      function intersects(j){
        if(conflicts(j))return true;
        const neighbour=claim.get(j);
        if(neighbour)for(const i of neighbour)if(i!==j&&conflicts(i))return true;
        return false;
      }
      let changed,touched=dirty.delete(initial);
      do{
        changed=false;
        const candidates=boundary(set);
        // Ends shared with a second patch cannot move independently.
        // Leave room to blend crossfalls, even for an edge-only contact.
        for(const [j,k] of candidates)for(const [u,v] of candidates){
          if(j<=u||k===v||set.has(j)||set.has(u))continue;
          // Free strips inherit offsets. Check a longer blending distance
          // only where two other patches already pin the cuts.
          const a=S[k],b=S[v],limit=claim.has(j)&&claim.has(u)?24:3;
          if(!crowded(a,b,limit)&&!crowded(b,a,limit))continue;
          if(divided(j,k,u,v))continue;
          set=add(add(set,j),u);
          changed=true;
        }
        for(const j of candidates.keys()){
          if(set.has(j)||!intersects(j))continue;
          set=add(set,j);
          changed=true;
        }
        if(changed){
          touched=true;
          if(due?.())yield;
        }else if(touched){
          // A new neighbour can turn a previously free cut into a fixed
          // boundary. Recheck only the patches sharing those cuts.
          for(const j of candidates.keys()){
            const other=claim.get(j);
            if(other)queue.add(other);
          }
        }
      }while(changed);
    }
  }
  yield* expand(new Set(claim.values()));
  const dirty=new Set();
  // A neighbouring junction can reach this one through a short
  // link, or a fork can wind back across an earlier approach.
  for(const [k,group] of groups){
    if(k!==group[0])continue;
    if(due?.())yield;
    const parts=new Set();
    for(const at of group){
      const start=S[at],rd=roads[start.road];
      if(rd.structure||start.deck)continue;
      for(const d of [-1,1]){
        for(let j=at;j+d>=rd._start&&j+d<=rd._end;j+=d){
          if(j!==at&&(groups.has(j)||Math.abs(S[j].length-start.length)>40))break;
          if(S[j+d].deck)break;
          const i=Math.min(j,j+d);
          parts.add(claim.get(i)||i);
        }
      }
    }
    if(parts.size<2)continue;
    // Sweep the outside bounds once. Dense streets can revisit a large
    // patch through several different arms of the same junction.
    const boxes=[];
    for(const part of parts){
      if(typeof part==='number')boxes.push(span(S,part,verges,width));
      else for(const i of part)boxes.push(span(S,i,verges,width));
    }
    boxes.sort((a,b)=>a.x0-b.x0);
    for(let n=0;n<boxes.length;n++){
      const a=boxes[n];
      if(n%128===127&&due?.())yield;
      for(let m=n+1;m<boxes.length;m++){
        const b=boxes[m];
        if(b.x0>=a.x1)break;
        if(a.z1<=b.z0||a.z0>=b.z1)continue;
        const set=claim.get(a.i);
        if(set&&set===claim.get(b.i))continue;
        if(clash(a.i,b.i,a,b))dirty.add(add(set||add(new Set(),a.i),b.i));
      }
    }
  }
  // Where an approach has a fitted common cross-section, keep the
  // shared part of both split lanes in the same mesh. Otherwise a
  // rounded edge can enter the strip that still uses the pinned height.
  for(const [k,group] of groups){
    if(k!==group[0]||!group.some(i=>S[i].section?.taper===0))continue;
    if(due?.())yield;
    const stems=[];
    for(const at of group){
      const rd=roads[S[at].road];
      for(const d of [-1,1]){
        for(let i=at;i+d>=rd._start&&i+d<=rd._end;i+=d){
          const j=Math.min(i,i+d);
          if(rd.structure||S[i].deck||S[i+d].deck)break;
          if(i!==at&&(!S[i].section||S[i].section.y==null||groups.has(i)))break;
          stems.push(j);
        }
      }
    }
    const start=stems.find(i=>claim.has(i));
    if(start==null)continue;
    let set=claim.get(start);
    for(const j of stems)set=add(set,j);
    dirty.add(set);
  }
  yield* expand(new Set(dirty),dirty);
  // A reverse way may carry the same outside edge under the opposite
  // side number. One uncapped endpoint would still enter the node hull.
  function cap(i,side,room){
    const key=2*i+Number(side>0),section=S[i].section;
    if(section?.inner===side)section.shoulder=Math.min(section.shoulder,room);
    else verges.set(key,Math.min(room,verges.get(key)??width));
  }
  for(const [key,room] of limits){
    if(due?.())yield;
    const i=Math.floor(key/2),side=key%2?1:-1;
    cap(i,side,room);
    for(const j of groups.get(i)||[]){
      if(j===i)continue;
      const a=S[i],b=S[j],dot=a.r.x*b.r.x+a.r.z*b.r.z;
      if(!roads[b.road].structure&&Math.abs(dot)>.999999&&
         Math.abs(a.w-b.w)<.002&&a.p.distanceToSquared(b.p)<.001)cap(j,dot<0?-side:side,room);
    }
  }
  for(const spans of simple)for(const i of spans)claim.delete(i);
}
