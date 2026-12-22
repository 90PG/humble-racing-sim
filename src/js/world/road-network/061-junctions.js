// Trim the incident strips at a common perimeter. Only connected at-grade
// arms with a shared plane join here. Bridge decks and lane splits have
// their own cross-sections and must never be joined by proximity.
function cityIntersectionPatches(samples,roads,groups){
  return cityIntersectionSteps(samples,roads,groups).next().value;
}
function* cityIntersectionSteps(samples,roads,groups,due,nz=false){
  const patches=new Map(),verges=new Map(),complex=[],continuations=new Map();
  for(const [k,group] of groups){
    if(due?.())yield;
    if(k!==group[0]||group.length<2)continue;
    const origin=samples[k];
    if(!origin.grade)continue;
    const roundabout=group.some(i=>samples[i].roundabout);
    const scenic=group.some(i=>roads[samples[i].road].scenic);
    if(group.some(i=>{
      const s=samples[i],r=roads[s.road];
      return (!r.datum&&!roundabout&&!scenic&&!origin.grade.plane?.local)||r.structure!==0||s.deck||s.section||s.p.distanceToSquared(origin.p)>.001;
    }))continue;
    const arms=[];
    for(const i of group){
      const s=samples[i],rd=roads[s.road];
      for(const dir of [-1,1]){
        if(i+dir<rd._start||i+dir>rd._end)continue;
        const next=samples[i+dir].p;
        arms.push({i,dir,rd,end:i,d:0,angle:Math.atan2(next.z-s.p.z,next.x-s.p.x)});
      }
    }
    if(arms.length<2)continue;
    if(!roundabout&&arms.length===2&&Math.abs(samples[arms[0].i].t.dot(samples[arms[1].i].t))>.999999&&
       Math.abs(samples[arms[0].i].w-samples[arms[1].i].w)<.002&&Math.cos(arms[0].angle-arms[1].angle)<-.85){
      // A straight street can change OSM way inside a wider intersection.
      // Let that intersection reach its perimeter across the way boundary.
      continuations.set(arms[0].i,arms[1]);
      continuations.set(arms[1].i,arms[0]);
      continue;
    }
    arms.sort((a,b)=>a.angle-b.angle);
    const acute=arms.some((a,i)=>Math.cos(a.angle-arms[(i+1)%arms.length].angle)>.55);
    const patch=!roundabout&&!acute&&!origin.grade.plane?.priority&&arms.length>=3&&arms.length<=5&&cityIntersectionPatch(origin,arms,samples,groups,patches,verges);
    if(!patch){complex.push(arms);continue}
    patch.roadIds=new Set(arms.map(a=>a.rd.id));
    for(const a of arms)for(let i=a.i;i!==a.end;i+=a.dir){
      const segment=Math.min(i,i+a.dir);
      patches.set(segment,patch);
      patch.owner=Math.min(patch.owner,segment);
    }
  }
  if(complex.length||nz)yield* cityComplexJunctions(complex,samples,groups,patches,verges,roads,due,continuations,nz);
  return {patches,verges};
}

// After a bend, the inner edge of a fork can run through the middle of
// another arm even when both tips are clear of one another. Only inspect
// the connected arms up to the next junction or change of structure.
function cityForkClearance(tips,S,groups,verges){
  const limits=new Map();
  for(const {a} of tips){
    let k=a.i;
    while(!groups.has(k)||k===a.i){
      const j=k+a.dir;
      if(j<a.rd._start||j>a.rd._end||S[j].section||S[j].deck||
        Math.abs(S[j].length-S[a.i].length)>40)break;
      k=j;
    }
    limits.set(a,k);
  }
  function narrow(i,side,gap){
    const key=2*i+(side>0?1:0);
    const width=Math.max(0,(gap-.08)*.46);
    verges.set(key,Math.min(width,verges.get(key)??CITY_SHOULDER_WIDTH));
  }
  for(const tip of tips)for(const {a:b} of tips){
    const a=tip.a;
    if(a===b||a.rd.roundabout||b.rd.roundabout)continue;
    for(let i=tip.k;(i-limits.get(a))*a.dir<=0;i+=a.dir){
      const s=S[i];
      let near=false;
      for(let k=b.i;k!==limits.get(b);k+=b.dir){
        const u=S[k],v=S[k+b.dir],dx=v.p.x-u.p.x,dz=v.p.z-u.p.z;
        const len=Math.hypot(dx,dz);
        if(len<.01||a.dir*(s.t.x*dx+s.t.z*dz)<.55*len)continue;
        const side=(u.p.x-s.p.x)*s.r.x+(u.p.z-s.p.z)*s.r.z>0?1:-1;
        const x=s.p.x-u.p.x+side*s.r.x*s.w*.5,z=s.p.z-u.p.z+side*s.r.z*s.w*.5;
        const f=(x*dx+z*dz)/(len*len);
        if(f<0||f>1)continue;
        const gap=Math.abs(x*dz-z*dx)/len-(u.w+f*(v.w-u.w))*.5;
        if(gap>=2*CITY_SHOULDER_WIDTH+.1)continue;
        near=true;
        if(gap<.03)tip.until=i+a.dir;
        (tip.parallel??=new Set()).add(b);
        narrow(i,side,gap);
        const facing=(x*dz-z*dx)*b.dir>0?1:-1;
        narrow(k,facing,gap);narrow(k+b.dir,facing,gap);
      }
      if(!near)break;
    }
  }
}

// Share strips where neighbouring intersections meet. Ownership follows the
// actual graph, never a proximity query across different levels.
function* cityComplexJunctions(junctions,S,groups,patches,verges,roads,due,continuations,nz){
  const claim=new Map(),existing=new Map();
  for(const [i,patch] of patches){
    if(!existing.has(patch))existing.set(patch,[]);
    existing.get(patch).push(i);
  }
  for(const arms of junctions){
    if(due?.())yield;
    const spans=new Set(),tips=[];
    for(const arm of arms){
      let a=arm;
      if(a.rd.roundabout){
        for(let i=a.rd._start;i<a.rd._end;i++)spans.add(i);
        continue;
      }
      let length=8;
      for(const b of arms){
        if(a===b)continue;
        const distance=(S[a.i].w+S[b.i].w)*.5+2*CITY_SHOULDER_WIDTH+1;
        length=Math.max(length,S[b.i].w*.5+3,Math.min(26,distance/Math.max(.1,2*Math.abs(Math.sin((a.angle-b.angle)*.5)))));
      }
      // Do not turn a steep hairpin into a ramp across the hillside.
      if(arms.length===2)length=Math.min(length,Math.max(7,S[a.i].w*1.25));
      let k=a.i,covered=0;
      for(;;){
        const j=k+a.dir,i=Math.min(k,j);
        if(j<a.rd._start||j>a.rd._end)break;
        // A slip lane can have an ordinary junction at its far end.
        // Continue along its fully separated, unpinned tail. Stop before
        // the splitter taper, shared pavement or any other graph node.
        const section=S[j].section;
        if(section&&!(section.inner&&section.taper===1&&section.tx==null&&
          section.y==null&&!groups.has(j)&&!S[j].deck&&!a.rd.structure&&!a.rd.boreApproach)){
          // A short splitter can run up to the very next station. Share
          // its first cross-section instead of leaving the exit untrimmed.
          if(k===a.i&&arms.some(arm=>arm.rd.roundabout)&&!S[k].section&&!patches.has(i))spans.add(i);
          break;
        }
        if(patches.has(i)){
          for(const segment of existing.get(patches.get(i)))spans.add(segment);
          break;
        }
        spans.add(i);
        const run=covered+Math.abs(S[j].length-S[a.i].length);
        if(groups.has(j)){
          const next=continuations.get(j);
          if(!next||!(run>covered&&run<length)||S[j].section||S[next.i].section)break;
          a=next;k=a.i;covered=run;
          continue;
        }
        k=j;
        if(run>=length){
          // Never end a patch across the other half of a divided street.
          if(run<40&&(S[j].leftVerge===0||S[j].rightVerge===0))continue;
          tips.push({a,k:j});
          break;
        }
      }
    }
    // At a winding fork the initial bearings can separate while the
    // outside edges still overlap. Keep walking both approaches until
    // their end edges have room to absorb the measured height difference.
    if(arms.length>2&&tips.length>1)cityForkClearance(tips,S,groups,verges);
    for(let pass=0;pass<10;pass++){
      if(arms.length===2)break;
      const extend=new Set();
      for(const tip of tips)if((tip.until-tip.k)*tip.a.dir>0)extend.add(tip);
      for(const tip of tips)for(const other of tips){
        if(tip===other||tip.parallel?.has(other.a)||other.parallel?.has(tip.a))continue;
        const a=S[tip.k],b=S[other.k],dx=a.p.x-b.p.x,dz=a.p.z-b.p.z;
        const reach=(a.w+b.w)*.5+2*CITY_SHOULDER_WIDTH+Math.abs(a.p.y-b.p.y)*4;
        if(dx*dx+dz*dz>=reach*reach)continue;
        for(const side of [-1,1])for(const opposite of [-1,1]){
          const x=dx+side*a.w*.5*a.r.x-opposite*b.w*.5*b.r.x;
          const z=dz+side*a.w*.5*a.r.z-opposite*b.w*.5*b.r.z;
          if(Math.hypot(x,z)<2*CITY_SHOULDER_WIDTH+Math.abs(a.p.y-b.p.y)*4)extend.add(tip);
        }
      }
      if(!extend.size)break;
      let advanced=false;
      for(const tip of extend){
        const {a,k}=tip,j=k+a.dir,i=Math.min(k,j);
        if(j<a.rd._start||j>a.rd._end||groups.has(k)||S[j].section||S[j].deck||
           Math.abs(S[j].length-S[a.i].length)>40)continue;
        if(patches.has(i)){
          for(const segment of existing.get(patches.get(i)))spans.add(segment);
          continue;
        }
        spans.add(i);tip.k=j;advanced=true;
      }
      if(!advanced)break;
    }
    if(!spans.size)continue;
    const adjacent=new Set();
    for(const i of spans)if(claim.has(i))adjacent.add(claim.get(i));
    for(const prior of adjacent)for(const i of prior)spans.add(i);
    for(const i of spans)claim.set(i,spans);
  }
  if(nz)yield* RallyRuntime.closeNzJunctions(S,roads,groups,claim,existing,verges,CITY_SHOULDER_WIDTH,due);
  for(const spans of new Set(claim.values())){
    if(due?.())yield;
    const ids=[...spans].sort((a,b)=>a-b);
    // Only tessellate a complex junction when drawing or driving on it.
    // All segment owners then use the same cached contact triangles.
    const patch={owner:ids[0],center:S[ids[0]].p,complex:true,roadIds:new Set(ids.map(i=>roads[S[i].road].id))};
    // Streamers share one iterator. A synchronous wheel query can drain
    // it first, and a paused tile will then reuse that exact result.
    let mesh,work;
    patch.prepare=deadline=>{
      if(mesh)return true;
      work??=RallyRuntime.junctionSurfaceSteps(ids,S,groups,verges,T,CITY_SHOULDER_WIDTH,CITY_SHOULDER_DROP);
      do{
        const result=work.next();
        if(result.done){mesh=result.value;work=null;return true}
      }while(deadline===Infinity||performance.now()<deadline);
      return false;
    };
    for(const key of ['asphalt','shoulder','kerbUV','sides','offsets','island','rimCount']){
      Object.defineProperty(patch,key,{get(){
        if(!mesh)patch.prepare(Infinity);
        return mesh[key];
      }});
    }
    for(const i of ids)patches.set(i,patch);
  }
}

function cityIntersectionPatch(origin,arms,S,groups,patches,verges){
  const center=origin.p;
  const edge=(s,side,w)=>{
    const p=s.p.clone().addScaledVector(s.r,side*w);
    p.y=cityRoadHeight(s,p.x,p.z);
    return p;
  };
  const advance=a=>{
    const k=a.end+a.dir;
    if(k<a.rd._start||k>a.rd._end||patches.has(Math.min(a.end,k))||groups.has(k))return false;
    const s=S[k],d=Math.hypot(s.p.x-center.x,s.p.z-center.z);
    if(s.section||d<=a.d+.05||d>Math.max(23,s.w*2.5))return false;
    a.end=k;a.d=d;a.s=s;
    a.lo=edge(s,a.dir,s.w*.5);
    a.hi=edge(s,-a.dir,s.w*.5);
    return true;
  };
  const cross=(p,q)=>(p.x-center.x)*(q.z-center.z)-(p.z-center.z)*(q.x-center.x);
  for(const a of arms)while(a.d<Math.max(4,S[a.i].w*.55))if(!advance(a))return;
  // Trim only until there is room for a kerb. On an acute turn the two
  // shoulders taper independently while the carriageways pull apart.
  for(let i=0;i<arms.length;i++){
    const a=arms[i],b=arms[(i+1)%arms.length];
    const angle=(b.angle-a.angle+2*Math.PI)%(2*Math.PI);
    if(angle<.38||angle>Math.PI*1.24)return;
    if(angle>Math.PI*.85)continue;
    if(angle>=Math.PI/3&&angle<Math.PI*.82){
      // A narrow side street must first clear the full width of the other
      // carriageway, including the outside lane of a multi-lane road.
      const clear=(u,v)=>{
        const side=u===a?u.hi:u.lo;
        return Math.abs(cross(v.s.p,side))/v.d-v.s.w*.5;
      };
      while(clear(a,b)<CITY_SHOULDER_WIDTH+1.25||clear(b,a)<CITY_SHOULDER_WIDTH+1.25){
        if(!advance(clear(a,b)<clear(b,a)?a:b))return;
      }
    }
    const opening=angle<Math.PI/3?.65:2*CITY_SHOULDER_WIDTH+.2;
    while(cross(a.hi,b.lo)<opening*Math.max(a.d,b.d)){
      if(!advance(a.d<b.d?a:b))return;
    }
    // Give a steep inside kerb enough length to absorb the grade change.
    for(let retry=0;retry<3;retry++){
      const p=a.hi,q=b.lo;
      if(Math.abs(p.y-q.y)<.22*Math.hypot(p.x-q.x,p.z-q.z))break;
      const farther=a.d>b.d?a:b;
      if(!advance(farther))return;
    }
  }
  const boundary=[],asphalt=[],shoulder=[],sides=[],tapers=[],kerbUV=[];
  const triangle=(list,a,b,c)=>{
    for(const p of [a,b,c])list.push(p.x-center.x,p.y-center.y,p.z-center.z);
  };
  for(const [i,a] of arms.entries()){
    const b=arms[(i+1)%arms.length],p=a.hi,q=b.lo;
    const gap=cross(p,q)/Math.max(a.d,b.d);
    if(gap<=0)return;
    const narrow=gap<2*CITY_SHOULDER_WIDTH+.2;
    const width=narrow?clamp((gap-.12)*.45,.12,CITY_SHOULDER_WIDTH):CITY_SHOULDER_WIDTH;
    // At an overhanging inside corner, taper the kerb to a point.
    const outgoing=(s,side)=>side*((q.x-p.x)*s.r.z-(q.z-p.z)*s.r.x);
    const available=(s,side)=>Math.min(width,(side<0?s.leftVerge:s.rightVerge)??CITY_SHOULDER_WIDTH);
    const w0=outgoing(a.s,-a.dir)>=0?0:available(a.s,-a.dir);
    const w1=outgoing(b.s,b.dir)>=0?0:available(b.s,b.dir);
    if(w0<CITY_SHOULDER_WIDTH)tapers.push([a,-a.dir,b,w0]);
    if(w1<CITY_SHOULDER_WIDTH)tapers.push([b,b.dir,a,w1]);
    const A=a.s.p,B=b.s.p;
    const outside=(arm,side,width)=>{
      const v=edge(arm.s,side,arm.s.w*.5+width);
      v.y-=cityShoulderDrop(width);
      return v;
    };
    const u0=outside(a,-a.dir,w0),u1=outside(b,b.dir,w1);
    const arc=[p],verge=[u0];
    const area=(o,u,v)=>(u.x-o.x)*(v.z-o.z)-(u.z-o.z)*(v.x-o.x);
    const span=Math.hypot(q.x-p.x,q.z-p.z);
    // Bound the curve by the original edges of both incident strips.
    // Depth is measured perpendicular to the chord from p to q.
    if(span<.2)return;
    const tx=(q.x-p.x)/span,tz=(q.z-p.z)/span;
    const bound=(arm,side,from,sign)=>{
      let slope=2.5;
      for(let k=arm.end-arm.dir;k!==arm.i-arm.dir;k-=arm.dir){
        const s=S[k],v=edge(s,side,s.w*.5);
        const x=v.x-from.x,z=v.z-from.z;
        const along=(x*tx+z*tz)*sign,depth=z*tx-x*tz;
        if(along>.01)slope=Math.min(slope,depth/along);
      }
      return slope;
    };
    const m=bound(a,-a.dir,p,1),n=bound(b,b.dir,q,-1);
    // The interpolated offsets already give a full verge on straight
    // continuations. Fill only the loss from rotating the kerb normals.
    const projection=-(outgoing(a.s,-a.dir)+outgoing(b.s,b.dir))/(2*span);
    const extra=w0&&w1?width*clamp(1-projection,0,1):width*.25;
    let distance=0,run=0;
    const along=[0],station=[0];
    for(let j=1;j<=6;j++){
      const t=j/6;
      const da=m*span*t,db=n*span*(1-t);
      // Blend the two tangent limits without cutting across either lane.
      // On an outside turn, bound the bulge near the ends of the curve.
      const depth=da>0&&db>0?da*db/(da+db):Math.max(Math.min(da,db),-Math.min(2,span*.15)*4*t*(1-t));
      const here=p.clone().lerp(q,t);
      here.x-=tz*depth;here.z+=tx*depth;
      const outside=u0.clone().lerp(u1,t);
      const outerDepth=depth-extra*4*t*(1-t);
      outside.x-=tz*outerDepth;outside.z+=tx*outerDepth;
      run+=Math.hypot(outside.x-verge[j-1].x,outside.z-verge[j-1].z);
      along.push(run);verge.push(outside);
      const last=arc[j-1];
      distance+=Math.hypot(here.x-last.x,here.z-last.z);
      station.push(distance);arc.push(here);
    }
    if(run<.1||distance<.1)return;
    for(let j=1;j<=6;j++){
      const here=arc[j];
      here.y=lerp(p.y,q.y,station[j]/distance);
      verge[j].y=lerp(u0.y,u1.y,along[j]/run);
      boundary.push(arc[j-1],here);
      const prev=arc[j-1],left=verge[j-1],right=verge[j];
      if(j===6&&!w1||j===1&&!w0){
        const point=j===6?left:right;
        if(area(prev,here,point)>=-.0001)return;
        triangle(shoulder,prev,here,point);
        kerbUV.push(0,station[j-1]/4.5,0,station[j]/4.5,1,station[j===6?j-1:j]/4.5);
        sides.push(left.x,left.y,left.z,right.x,right.y,right.z);
        continue;
      }
      const forward=Math.max(area(prev,here,left),area(left,here,right));
      const reverse=Math.max(area(prev,here,right),area(prev,right,left));
      if(Math.min(forward,reverse)>=-.0001)return;
      const prevV=station[j-1]/4.5,nextV=station[j]/4.5;
      if(forward<=reverse){
        kerbUV.push(0,prevV,0,nextV,1,prevV,1,prevV,0,nextV,1,nextV);
        triangle(shoulder,prev,here,left);triangle(shoulder,left,here,right);
      }else{
        triangle(shoulder,prev,here,right);triangle(shoulder,prev,right,left);
        kerbUV.push(0,prevV,0,nextV,1,nextV,0,prevV,1,nextV,1,prevV);
      }
      sides.push(left.x,left.y,left.z,right.x,right.y,right.z);
    }
    // Choose contiguous fans from the two approach centres and the common
    // node. Minimise the steepest gradient, penalising skinny triangles.
    const cost=(o,u,v)=>{
      const det=area(o,u,v);
      if(det<=.001)return Infinity;
      const dx=u.x-o.x,dz=u.z-o.z,ex=v.x-o.x,ez=v.z-o.z,dy=u.y-o.y,ey=v.y-o.y;
      const gx=dy*ez-ey*dz,gz=dx*ey-ex*dy;
      return (gx*gx+gz*gz+.000004*(dx*dx+dz*dz+ex*ex+ez*ez)**2)/(det*det);
    };
    const left=[0],right=[],fan=[];
    right[6]=0;
    for(let j=0;j<6;j++){
      left[j+1]=Math.max(left[j],cost(A,arc[j],arc[j+1]));
      right[5-j]=Math.max(right[6-j],cost(B,arc[5-j],arc[6-j]));
      fan.push(cost(center,arc[j],arc[j+1]));
    }
    let best=Infinity,lo,hi;
    for(let j=0;j<=6;j++){
      let score=Math.max(left[j],cost(center,A,arc[j]));
      for(let k=j;k<=6;k++){
        const total=Math.max(score,right[k],cost(center,arc[k],B));
        if(total<best){best=total;lo=j;hi=k}
        if(k<6)score=Math.max(score,fan[k]);
      }
    }
    if(best>.30**2)return;
    triangle(asphalt,center,arc[lo],A);triangle(asphalt,center,B,arc[hi]);
    for(let j=1;j<=6;j++)triangle(asphalt,j<=lo?A:j>hi?B:center,arc[j],arc[j-1]);
  }
  // Any boundary entering the original travel lanes would cut a strip
  // short. Intersect each corner segment with the inset carriageway quads.
  const cutsLane=(l,r,u,v)=>{
    const poly=[l,r,u,v];
    for(let k=0;k<4;k++){
      const a=poly[k],b=poly[(k+1)%4],c=poly[(k+2)%4];
      if((b.x-a.x)*(c.z-a.z)>=(b.z-a.z)*(c.x-a.x))return true;
    }
    for(let j=0;j<boundary.length;j+=2){
      const p=boundary[j],q=boundary[j+1];
      let lo=0,hi=1;
      for(let k=0;k<4&&lo<hi;k++){
        const a=poly[k],b=poly[(k+1)%4];
        const dx=b.x-a.x,dz=b.z-a.z;
        const d0=dx*(p.z-a.z)-dz*(p.x-a.x),d1=dx*(q.z-a.z)-dz*(q.x-a.x);
        if(d0>=0&&d1>=0){hi=0;break}
        if(d0>=0)lo=Math.max(lo,d0/(d0-d1));
        if(d1>=0)hi=Math.min(hi,d0/(d0-d1));
      }
      if(hi>lo+.0001)return true;
    }
    return false;
  };
  for(const a of arms)for(let j=a.i;j!==a.end;j+=a.dir){
    const k=Math.min(j,j+a.dir),s=S[k],t=S[k+1],h=s.w*.5-.02,w=t.w*.5-.02;
    if(cutsLane(edge(s,-1,h),edge(t,-1,w),edge(t,1,w),edge(s,1,h)))return;
  }
  for(const [arm,side,other,width] of tapers){
    // Limit both inside verges to half the available space until they
    // can return to full width. Never write through another junction.
    for(let k=arm.end;k>=arm.rd._start&&k<=arm.rd._end;k+=arm.dir){
      const s=S[k];
      if(s.section||groups.has(k)||Math.abs(s.length-arm.s.length)>24)break;
      const p=edge(s,side,s.w*.5);
      let space=k===arm.end?width:CITY_SHOULDER_WIDTH;
      for(let l=other.i;l+other.dir>=other.rd._start&&l+other.dir<=other.rd._end;l+=other.dir){
        const a=S[l],b=S[l+other.dir];
        if(l!==other.i&&groups.has(l)||Math.abs(a.length-other.s.length)>32)break;
        const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
        const f=clamp(((p.x-a.p.x)*dx+(p.z-a.p.z)*dz)/(dx*dx+dz*dz||1),0,1);
        const distance=Math.hypot(p.x-a.p.x-dx*f,p.z-a.p.z-dz*f)-lerp(a.w,b.w,f)*.5;
        if(k!==arm.end)space=Math.min(space,Math.max(.08,(distance-.12)*.45));
      }
      if(space>=CITY_SHOULDER_WIDTH)break;
      const key=2*k+(side>0?1:0);
      verges.set(key,Math.min(space,verges.get(key)??CITY_SHOULDER_WIDTH));
    }
  }
  return {owner:Infinity,center,asphalt:new Float32Array(asphalt),shoulder:new Float32Array(shoulder),
    sides:new Float64Array(sides),kerbUV:new Float32Array(kerbUV)};
}

function cityIntersectionHeight(patch,x,z,h,cap,asphaltOnly=false){
  x-=patch.center.x;z-=patch.center.z;
  const layers=asphaltOnly?[patch.asphalt]:[patch.asphalt,patch.shoulder,patch.island];
  for(const values of layers){
    if(!values)continue;
    for(let i=0;i<values.length;i+=9){
      const t=triH(x,z,values[i],values[i+1],values[i+2],values[i+3],values[i+4],
        values[i+5],values[i+6],values[i+7],values[i+8]);
      if(t!==-Infinity){
        const y=patch.center.y+t;
        return y>h&&y<=cap?y:h;
      }
    }
  }
  return h;
}
