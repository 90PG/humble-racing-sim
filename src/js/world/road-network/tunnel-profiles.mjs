// Reconstruct an unmeasured tunnel between its exposed endpoints. The
// source offset follows the ground above the road and dips inside short
// ways. Join degree-two fragments in either direction before interpolation.
function interpolateBores(P,levels,owners,roads,joins){
  const seen=new Set();
  function continuation(k){
    const group=joins.get(k);
    if(group?.length!==2)return;
    const j=group[0]===k?group[1]:group[0],r=roads[owners[j]];
    if(!r.mappedTunnel||r.datum||seen.has(r)||j!==r._start&&j!==r._end)return;
    return j;
  }
  function walk(k){
    const indices=[];
    while(k!=null){
      const r=roads[owners[k]],dir=k===r._start?1:-1;
      seen.add(r);
      const last=dir===1?r._end:r._start;
      for(let j=k;j!==last;j+=dir)indices.push(j);
      indices.push(last);
      k=continuation(last);
    }
    return indices;
  }
  for(const r of roads){
    if(!r.mappedTunnel||r.datum||seen.has(r))continue;
    const forward=walk(r._start),backward=walk(continuation(r._start));
    const chain=backward.reverse().concat(forward);
    let start=0;
    for(let i=1;i<chain.length;i++){
      const k=chain[i];
      if(i!==chain.length-1&&(!joins.has(k)||joins.get(k).every(j=>j===k||j===chain[i+1]||j===chain[i-1])))continue;
      const distance=j=>owners[chain[j]]===owners[chain[j-1]]
        ?Math.abs(P[4*chain[j]+3]-P[4*chain[j-1]+3]):0;
      let run=0;
      for(let j=start+1;j<=i;j++)run+=distance(j);
      const lo=P[4*chain[start]+1],hi=P[4*k+1];
      let d=0;
      for(let j=start+1;j<i&&run>.01;j++){
        d+=distance(j);
        const q=chain[j],y=lo+(hi-lo)*(d/run);
        levels[q]=Math.max(-32768,Math.min(32767,levels[q]+Math.round((y-P[q*4+1])*100)));
        P[q*4+1]=y;
      }
      start=i;
    }
  }
}

// Carry the surveyed entrance height along exposed roads. On a branch all
// copies of the junction receive the same correction. Never change a deck,
// another surveyed approach, or a second tunnel reached by walking the graph.
function applyPortalSurvey(P,levels,owners,roads,joins,survey,lift){
  const changes=new Map(),road=k=>roads[owners[k]];
  for(const bore of roads){
    if(!bore.mappedTunnel||bore.datum)continue;
    for(const start of [bore._start,bore._end]){
      const fit=survey.approach(P[4*start],P[4*start+2]);
      if(!fit)continue;
      const reach=60;
      const queue=[[start,0]],seen=new Map();
      for(let i=0;i<queue.length;i++){
        const [k,d]=queue[i];
        if(d>=reach||d>=(seen.get(k)??Infinity))continue;
        const group=joins.get(k)||[k];
        if(group.some(j=>j!==start&&(road(j).structure!==0||road(j).datum)))continue;
        const t=Math.max(0,(d-14)/(reach-14)),weight=1-t*t*(3-2*t);
        for(const j of group){
          seen.set(j,d);
          const delta=fit.height+lift+(fit.slope||0)*d-P[4*j+1];
          const grade=Math.max(Math.abs(fit.slope||0),bore.incline||0);
          if((changes.get(j)?.distance??Infinity)>d)changes.set(j,{weight,delta,distance:d,grade});
          if(j===start)continue;
          const r=road(j);
          for(const n of [j-1,j+1])if(n>=r._start&&n<=r._end){
            queue.push([n,d+Math.abs(P[4*n+3]-P[4*j+3])]);
          }
        }
      }
    }
  }
  for(const [k,{weight,delta}] of changes){
    P[4*k+1]+=weight*delta;
    levels[k]+=Math.round(weight*delta*100);
  }
  return changes;
}

// Terrain above an underpass cannot measure the road below. Constrain the
// inferred profile only at independent crossings, before building any meshes.
export function fitTunnelProfiles(P,levels,owners,roads,joins,nearby,cover,slab,survey=null,lift=.16){
  const adjusted=survey&&applyPortalSurvey(P,levels,owners,roads,joins,survey,lift);
  interpolateBores(P,levels,owners,roads,joins);
  const gradeLimit=r=>Math.max(r.rank<=2?.075:.11,r.incline||0);
  const at=(k,axis,t)=>P[4*k+axis]+t*(P[4*k+4+axis]-P[4*k+axis]);
  const y=k=>P[4*k+1],d=k=>P[4*k+3],road=k=>roads[owners[k]];
  // A measured steep approach may legitimately exceed the default for
  // its road class. Keep that evidence local to the fitted spans.
  const riseBetween=(a,b,r)=>Math.abs(d(a)-d(b))*Math.max(gradeLimit(r),
    r.structure===0?adjusted?.get(a)?.grade||0:0,r.structure===0?adjusted?.get(b)?.grade||0:0);
  const limits=new Map(),queue=[],candidates=[];
  function limit(k,h){
    if(h>=(limits.get(k)??y(k))-.0001)return;
    limits.set(k,h);
    queue.push(k);
  }
  if(adjusted)for(const k of adjusted.keys()){
    const r=road(k);
    if(r.structure!==0)continue;
    for(const j of [k-1,k+1])if(j>=r._start&&j<=r._end){
      const rise=riseBetween(k,j,r);
      limit(k,y(j)+rise);
      limit(j,y(k)+rise);
    }
  }
  for(const bore of roads){
    if(!bore.mappedTunnel)continue;
    const headroom=bore.clearance==null?cover:bore.clearance+.45;
    const links=new Set(),frontier=bore.anchors.map(k=>[k,0]),visited=new Map();
    // A short connector may end at a junction still inside the portal
    // cross-section. Its other arms share this level just like the first
    // link. Only exempt the connected spans, not the whole intersecting way.
    for(let n=0;n<frontier.length;n++){
      const [k,run]=frontier[n];
      if(run>(bore.w*.5+5)||run>=(visited.get(k)??Infinity))continue;
      for(const j of joins.get(k)||[k]){
        visited.set(j,run);
        const r=road(j);
        if(r.structure!==0)continue;
        for(const p of [j-1,j+1]){
          if(p<r._start||p>r._end)continue;
          links.add(Math.min(j,p));
          frontier.push([p,run+Math.abs(d(j)-d(p))]);
        }
      }
    }
    for(let i=bore._start;i<bore._end;i++){
      if(!bore.datum){
        // A coarse hillside grid can also put one portal too high. Carry
        // the correction out to the connecting road like a clearance cap.
        const rise=(d(i+1)-d(i))*gradeLimit(bore);
        limit(i,y(i+1)+rise);
        limit(i+1,y(i)+rise);
      }
      const a=4*i,dx=P[a+4]-P[a],dz=P[a+6]-P[a+2];
      const run=Math.hypot(dx,dz);
      if(run<.01)continue;
      nearby(i,candidates);
      for(const j of candidates){
        const over=road(j);
        if(over.structure<0||j>=over._end||over.openApproach)continue;
        const b=4*j,ex=P[b+4]-P[b],ez=P[b+6]-P[b+2],span=Math.hypot(ex,ez);
        const det=dx*ez-dz*ex;
        if(span<.01)continue;
        const roof=headroom+(over.structure===1?slab:0);
        const cos=(dx*ex+dz*ez)/(run*span),sin=Math.abs(det)/(run*span);
        const grade=(y(j+1)-y(j))/span;
        // A surface lane can cover an underground ramp for its entire
        // length without a single centreline intersection. Test the swept
        // widths as well. The same-level exit must never lower its own bore.
        if(!links.has(j)){
          for(const k of [i,i+1]){
            const x=P[4*k]-P[b],z=P[4*k+2]-P[b+2];
            const along=(x*ex+z*ez)/span,across=Math.abs(x*ez-z*ex)/span;
            const reach=(bore.w*.5+.12)*sin;
            if(along< -reach||along>span+reach||across>over.w*.5+1.1+Math.abs(cos)*(bore.w*.5+.12))continue;
            const u=Math.min(span,Math.max(0,along-Math.sign(grade)*reach));
            limit(k,y(j)+grade*u-roof);
          }
        }
        if(sin<.1)continue;
        const x=P[b]-P[a],z=P[b+2]-P[a+2];
        const u=(x*ez-z*ex)/det,v=(x*dz-z*dx)/det;
        if(u<0||v<0||u>1||v>1)continue;
        const s=at(i,3,u);
        // A shared node is an entrance or an exit, never an overpass.
        if(s<.1||d(bore._end)-s<.1||bore.anchors.some(k=>
          Math.abs(d(k)-s)<.2&&joins.get(k)?.some(n=>road(n)===over)))continue;
        const h=at(j,1,v)-roof;
        const extent=(over.w*.5+1.1+Math.abs(cos)*(bore.w*.5+1.1))/sin;
        // Keep the whole skew crossing clear, including the outer shoulders.
        const cap=k=>limit(k,h+grade*cos*(d(k)-s)-Math.abs(grade*sin)*(bore.w*.5+1.1));
        for(let k=i;k>=bore._start;k--){cap(k);if(d(k)<=s-extent)break}
        for(let k=i+1;k<=bore._end;k++){cap(k);if(d(k)>=s+extent)break}
      }
    }
  }
  // Propagate only excess grade. Zero-length graph edges keep approaches
  // and branches at exactly the same height on both sides of a way split.
  for(let n=0;n<queue.length;n++){
    const k=queue[n],r=road(k),h=limits.get(k);
    if(k>r._start)limit(k-1,h+riseBetween(k,k-1,r));
    if(k<r._end)limit(k+1,h+riseBetween(k,k+1,r));
    for(const j of joins.get(k)||[])limit(j,h);
  }
  // Round the grade changes without raising a constrained station or
  // displacing a shared node. Outside the affected run use the source grade.
  for(const [k,h] of limits){
    const r=road(k);
    let next=h;
    if(k>r._start&&k<r._end&&!joins.has(k)){
      const a=d(k)-d(k-1),b=d(k+1)-d(k);
      if(a+b>.01){
        const chord=((limits.get(k-1)??y(k-1))*b+(limits.get(k+1)??y(k+1))*a)/(a+b);
        next=Math.min(h,(chord+h)*.5);
      }
    }
    levels[k]+=Math.round((next-y(k))*100);
    P[4*k+1]=next;
  }
}
