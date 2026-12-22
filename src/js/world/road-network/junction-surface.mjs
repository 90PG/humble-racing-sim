// The ordinary junction solver needs a separate, clear cross-section for
// every arm. Short links, acute intersections and roundabouts may not have
// one. Clip their connected strips together in a local, metric coordinate frame.
import ClipperLib from 'clipper-lib';

const SCALE=10000;
const {Clipper,PolyTree,PolyType,PolyFillType,ClipType}=ClipperLib;
const clamp=(v,lo,hi)=>Math.min(Math.max(v,lo),hi);
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const point=(x,z)=>({X:Math.round(x*SCALE),Y:Math.round(z*SCALE)});
const metric=p=>({x:p.X/SCALE,z:p.Y/SCALE});

function clip(paths,subtract,output=new PolyTree()){
  const engine=new Clipper();
  // Dissolve coincident strip edges before splitting touching contours.
  // StrictlySimple on raw quads can leave a cut across an entire lane.
  engine.StrictlySimple=output instanceof PolyTree;
  engine.PreserveCollinear=true;
  engine.AddPaths(paths,PolyType.ptSubject,true);
  if(subtract)engine.AddPaths(subtract,PolyType.ptClip,true);
  const fill=PolyFillType.pftNonZero;
  engine.Execute(subtract?ClipType.ctDifference:ClipType.ctUnion,output,fill,fill);
  return output;
}

function* polygons(tree){
  for(const node of tree.Childs()){
    yield [node.Contour(),...node.Childs().map(h=>h.Contour())];
    for(const hole of node.Childs())yield* polygons(hole);
  }
}

function hull(points){
  points.sort((a,b)=>a.X-b.X||a.Y-b.Y);
  const half=order=>{
    const out=[];
    for(const p of order){
      while(out.length>=2){
        const a=out.at(-2),b=out.at(-1);
        if((b.X-a.X)*(p.Y-a.Y)>(b.Y-a.Y)*(p.X-a.X))break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(points),...half(points.reverse())];
}

// Keep all surveyed approaches and round reentrant corners towards the
// unpaved area. Never round away an approach or close an island.
function roundedFootprint(strips,ends,endEdges){
  // Keep the original coverage as well as the rounded corners. Feed only
  // dissolved rings to the strict union, never the shared cross-sections:
  // separate polygons would solve different heights along the same seam.
  const outlines=clip(strips,null,[]);
  const result=[];
  for(const path of outlines){
    const rounded=[];
    for(let i=0;i<path.length;i++){
      const a=metric(path[(i+path.length-1)%path.length]),b=metric(path[i]),c=metric(path[(i+1)%path.length]);
      const u=Math.sqrt(distance2(a,b)),v=Math.sqrt(distance2(b,c));
      if(u<.32||v<.32||cross(a,b,c)>-.16*u*v||ends.some(p=>distance2(p,b)<.01)){
        rounded.push(path[i]);continue;
      }
      let d=Math.min(2.3,.45*u,.45*v);
      // A re-entrant corner can sit in the middle of the next strip's
      // cut. Keep the fillet on this side of every open cross-section.
      for(const [l,r] of endEdges){
        const x=r.x-l.x,z=r.z-l.z;
        const t=clamp(((b.x-l.x)*x+(b.z-l.z)*z)/(x*x+z*z||1),0,1);
        if(Math.hypot(b.x-l.x-x*t,b.z-l.z-z*t)<d+.25){d=0;break}
      }
      if(d<.12){rounded.push(path[i]);continue}
      for(let j=0;j<=5;j++){
        const f=j/5,s=(1-f)**2*d/u,t=f*f*d/v;
        rounded.push(point(b.x+(a.x-b.x)*s+(c.x-b.x)*t,b.z+(a.z-b.z)*s+(c.z-b.z)*t));
      }
    }
    result.push(rounded);
  }
  return outlines.concat(result);
}

function sampleSurface(p,segments,ends,priorities){
  // Endpoints have to agree exactly with the first untrimmed strip.
  for(const e of ends){
    if(distance2(e,p)<1e-7)return {y:e.y,fixed:true,locked:e.locked};
  }
  // A clipped contour may add vertices inside the finishing edge.
  // They belong to the same straight cross-section as its two ends.
  for(let i=0;i<ends.length;i+=2){
    const a=ends[i],b=ends[i+1],dx=b.x-a.x,dz=b.z-a.z;
    const t=((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1);
    if(t>0&&t<1&&(p.x-a.x-dx*t)**2+(p.z-a.z-dz*t)**2<4e-8)
      return {y:a.y+(b.y-a.y)*t,fixed:true,locked:a.locked};
  }
  let sum=0,w=0;
  for(const [a,b] of segments){
    const dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz;
    const f=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(d||1),0,1);
    const x=p.x-a.x-dx*f,z=p.z-a.z-dz*f;
    const weight=1/(.7+x*x+z*z)**2;
    sum+=weight*(a.y+(b.y-a.y)*f+x*(a.gx+(b.gx-a.gx)*f)+z*(a.gz+(b.gz-a.gz)*f));
    w+=weight;
  }
  let y=sum/w,best=0,target=y;
  for(const c of priorities){
    const dx=p.x-c.x,dz=p.z-c.z,t=dx*c.tx+dz*c.tz,v=(dz*c.tx-dx*c.tz)*c.side;
    const excess=Math.max(0,Math.abs(v)-c.half);
    const weight=clamp((c.span+3-Math.abs(t))/3,0,1)*clamp(1-excess/4,0,1);
    if(weight<=best)continue;
    best=weight;
    const plane=c.y+c.gx*dx+c.gz*dz;
    // The minor approach can start climbing once outside the carriageway.
    // Bound the climb by distance to that edge, not to the centreline.
    target=plane+clamp(y-plane,-.22*excess,.22*excess);
  }
  return {y:y+(target-y)*best,fixed:false};
}

// Remove only doubled-back spikes. Collinear points along the shared
// pavement edge can carry different elevations and must remain pinned.
function trimSpikes(path){
  const out=path.slice();
  for(let i=0;i<out.length&&out.length>=3;i++){
    const a=out[(i+out.length-1)%out.length],b=out[i],c=out[(i+1)%out.length];
    const x=b.X-a.X,z=b.Y-a.Y,u=c.X-b.X,v=c.Y-b.Y;
    if(x*u+z*v>0||Math.abs(x*v-z*u)>2*Math.max(Math.hypot(x,z),Math.hypot(u,v)))continue;
    out.splice(i,1);
    i=Math.max(-1,i-2);
  }
  return out;
}

function* triangulate(poly,shape,controls){
  const points=poly.flat().map(metric);
  const rings=poly.map(path=>path.map(v=>new shape.Vector2(v.X,v.Y)));
  const faces=shape.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
  for(const face of faces)if(cross(...face.map(i=>points[i]))<0)face.reverse();
  // The boundary alone can span an entire curved or hilly street. Add its
  // centreline as height controls and improve very thin ear triangles.
  let visited=0;
  for(const p of controls){
    if(faces.length>128&&++visited%32===0)yield;
    for(let i=0;i<faces.length;i++){
      const [a,b,c]=faces[i],u=points[a],v=points[b],w=points[c];
      if(cross(u,v,p)<.001||cross(v,w,p)<.001||cross(w,u,p)<.001)continue;
      const j=points.push({x:p.x,z:p.z,station:p.y!=null})-1;
      faces[i]=[a,b,j];faces.push([b,c,j],[c,a,j]);break;
    }
  }
  // Flip only internal diagonals, preserving the clipping polygon and holes.
  // A long chain of dense, almost collinear stations may need more
  // flips than a small junction. Yield between passes on larger meshes.
  for(let pass=0;pass<96;pass++){
    if(faces.length>128&&pass%4===0)yield;
    let changed=false;
    const edges=new Map(),used=new Set();
    for(let i=0;i<faces.length;i++){
      const f=faces[i];
      for(let j=0;j<3;j++){
        const a=f[j],b=f[(j+1)%3],c=f[(j+2)%3];
        const pair=edges.get(b*points.length+a);
        if(!pair){edges.set(a*points.length+b,[i,c]);continue}
        const [other,d]=pair;
        if(used.has(other))continue;
        const A=points[a],B=points[b],C=points[c],D=points[d];
        if(cross(C,D,B)<1e-6||cross(D,C,A)<1e-6)continue;
        const cot=(u,v,w)=>((u.x-w.x)*(v.x-w.x)+(u.z-w.z)*(v.z-w.z))/cross(u,v,w);
        if(cot(A,B,C)+cot(B,A,D)>=-1e-7)continue;
        faces[i]=[c,d,b];faces[other]=[d,c,a];used.add(i);used.add(other);changed=true;break;
      }
    }
    if(!changed)break;
  }
  return {points,faces};
}

// Project conflicting crossfalls onto a common grade, with exact boundary
// heights at the incident strips. The corrections act on mesh vertices only.
function* relax(points,faces){
  const constraints=[];
  for(const f of faces){
    const [a,b,c]=f.map(i=>points[i]),area=cross(a,b,c);
    if(area<1e-8)continue;
    constraints.push([a,b,c,b.z-c.z,c.z-a.z,a.z-b.z,c.x-b.x,a.x-c.x,b.x-a.x,area*.28]);
  }
  // Resolve steep kerbs before displacing the centreline used for wheel
  // height references. Release station constraints before the strip ends,
  // whose corrections also have to propagate to the adjoining road.
  // Fixed cuts can slow convergence. Allow more iterations for these
  // outliers and slice the work even for small, steep intersections.
  for(let n=0;n<8192;n++){
    let moved=false;
    const endWeight=n<32 ? 0 : n<96 ? .12 : 1;
    const mobility=p=>p.locked ? 0 : p.fixed ? endWeight : n<32&&p.station ? .12 : 1;
    for(const [a,b,c,ax,bx,cx,az,bz,cz,limit] of constraints){
      const x=ax*a.y+bx*b.y+cx*c.y,z=az*a.y+bz*b.y+cz*c.y,d=Math.hypot(x,z);
      if(d<=limit*1.001||a.locked&&b.locked&&c.locked)continue;
      // Even if all three ends are fixed in the first pass, revisit the
      // face when the strip offsets are allowed to move.
      moved=true;
      const u=ax*x+az*z,v=bx*x+bz*z,w=cx*x+cz*z;
      const du=u*mobility(a),dv=v*mobility(b),dw=w*mobility(c);
      const denom=du*u+dv*v+dw*w;
      if(denom<1e-24)continue;
      const f=Math.min(d*(d-limit)/denom,.12/Math.max(Math.abs(du),Math.abs(dv),Math.abs(dw)));
      a.y-=f*du;b.y-=f*dv;c.y-=f*dw;
    }
    if(!moved)break;
    if(constraints.length>96?(n&15)===15:(n&127)===127)yield;
  }
}

export function junctionSurface(...args){
  const work=junctionSurfaceSteps(...args);
  for(;;){
    const result=work.next();
    if(result.done)return result.value;
  }
}

export function* junctionSurfaceSteps(indices,samples,groups,verges,shape,width,drop){
  const {p:center,patch}=samples[indices[0]];
  const sections=new Map(),segments=[],ends=[],endEdges=[];
  const lanes=[],outer=[],nodes=new Map(),covered=new Set(indices),circle=[];
  const through=new Map();
  function read(i){
    if(sections.has(i))return sections.get(i);
    const s=samples[i],g=s.grade;
    if(g?.plane.priority&&groups.has(i)){
      const p=g.plane;
      through.set(p,{gx:p.gx,gz:p.gz,...p.priority,x:p.x-center.x,y:p.y-center.y,z:p.z-center.z});
    }
    const a={x:s.p.x-center.x,z:s.p.z-center.z,y:s.p.y-center.y,
      gx:g?g.weight*g.plane.gx:0,gz:g?g.weight*g.plane.gz:0};
    const group=groups.get(i);
    // The untrimmed half of a through road is an open edge even if
    // another arm at that node belongs to this patch.
    const start=!covered.has(i-1),finish=!covered.has(i);
    const throughRoad=group&&s.road!=null&&samples[i-1]?.road===s.road&&samples[i+1]?.road===s.road;
    const end=(start||finish)&&(throughRoad||
      !group?.some(k=>k!==i&&(covered.has(k)||covered.has(k-1))));
    // An independent neighbouring mesh must see the exact same edge.
    // A free strip can instead inherit the corrections made by relax().
    const peer=end&&group?.length===2?(group[0]===i?group[1]:group[0]):null;
    const shared=peer!=null&&patch&&samples[peer].boundary===patch;
    const locked=!!(end&&(group&&!shared||finish&&s.patch||
      start&&samples[i-1]?.road===s.road&&samples[i-1]?.patch));
    const pair=(extra)=>[-1,1].map(side=>{
      const shoulder=s.section?.inner===side?s.section.shoulder:
        Math.min(verges.get(2*i+(side>0?1:0))??width,(side<0?s.leftVerge:s.rightVerge)??s.verge??width);
      const d=(s.w*.5+(extra?shoulder:0))*side;
      const dx=s.r.x*d,dz=s.r.z*d;
      const p=point(a.x+dx,a.z+dz);
      if(end){
        const y=a.y+a.gx*dx+a.gz*dz-(extra?drop*clamp(shoulder/width,0,1):0);
        ends.push({...metric(p),y,extra,i,side,locked,peer:shared?peer:null});
      }
      return p;
    });
    a.lane=pair(false);a.out=pair(true);
    if(end)endEdges.push(a.out.map(metric));
    if(group){
      if(!nodes.has(group))nodes.set(group,[]);
      nodes.get(group).push(a);
    }
    sections.set(i,a);return a;
  }
  for(const i of indices){
    const a=read(i),b=read(i+1);
    segments.push([a,b]);
    if(samples[i].roundabout)circle.push([a,b]);
    lanes.push(hull([...a.lane,...b.lane]));
    outer.push(hull([...a.out,...b.out]));
  }
  for(const list of nodes.values())if(list.length>1){
    lanes.push(hull(list.flatMap(s=>s.lane)));
    outer.push(hull(list.flatMap(s=>s.out)));
  }
  yield;
  const rounded=roundedFootprint(lanes,ends,endEdges);
  yield;
  const carriageway=clip(rounded);
  const asphaltPaths=Clipper.PolyTreeToPaths(carriageway);
  yield;
  const outside=roundedFootprint(outer,ends,endEdges);
  yield;
  const envelope=clip(outside.concat(asphaltPaths));
  yield;
  const margins=clip(Clipper.PolyTreeToPaths(envelope),asphaltPaths);
  yield;
  // At strip ends Clipper may return a hole sharing whole edges with its
  // outer ring. Earcut requires disjoint rings. Re-union the signed paths
  // to cancel those zero-width edges before triangulating the shoulders.
  const shoulders=clip(Clipper.PolyTreeToPaths(margins));
  yield;
  const asphalt=[],shoulder=[],kerbUV=[],sides=[],profile=new Map();
  const priorities=[...through.values()];
  const controls=[...sections.values()];
  for(const c of priorities){
    for(let d=-c.span;d<=c.span+.001;d+=2){
      const v=c.half*c.side;
      const x=c.x+d*c.tx-v*c.tz,z=c.z+d*c.tz+v*c.tx;
      if(!controls.some(p=>(p.x-x)**2+(p.z-z)**2<.16))controls.push({x,z});
    }
  }
  const key=p=>Math.round(p.x*SCALE)+','+Math.round(p.z*SCALE);
  function emit(target,a,b,c){
    // Test the actual Float32 vertices. Nearly collinear clipping remnants
    // can change winding after conversion, even in the local frame.
    const f=Math.fround;
    const dx=f(b.x)-f(a.x),dz=f(b.z)-f(a.z),ux=f(c.x)-f(a.x),uz=f(c.z)-f(a.z);
    const det=dx*uz-dz*ux;
    if(Math.abs(det)<1e-8||Math.abs(det)<.0002*Math.max(Math.hypot(dx,dz),Math.hypot(ux,uz),Math.hypot(dx-ux,dz-uz)))return;
    for(const p of det<0?[a,b,c]:[a,c,b]){
      target.push(p.x,p.y,p.z);
      if(target===shoulder)kerbUV.push(p.u,p.v);
    }
  }
  for(const poly of polygons(carriageway)){
    const {points,faces}=yield* triangulate(poly,shape,controls);
    const pins=ends.filter(p=>!p.extra);
    for(const p of points)Object.assign(p,sampleSurface(p,segments,pins,priorities));
    yield;
    yield* relax(points,faces);
    for(const p of points)profile.set(key(p),p.y);
    for(const [a,b,c] of faces)emit(asphalt,points[a],points[b],points[c]);
    yield;
  }
  const offsets=new Map();
  function offset(i,side,delta){
    if(!offsets.has(i))offsets.set(i,[0,0]);
    offsets.get(i)[side>0?1:0]=delta;
  }
  for(const e of ends){
    if(e.extra)continue;
    const delta=(profile.get(key(e))??e.y)-e.y;
    if(Math.abs(delta)<1e-6)continue;
    offset(e.i,e.side,delta);
    if(e.peer!=null){
      const a=samples[e.i].r,b=samples[e.peer].r;
      offset(e.peer,a.x*b.x+a.z*b.z>0?e.side:-e.side,delta);
    }
  }
  for(const e of ends)if(e.extra&&offsets.has(e.i))e.y+=offsets.get(e.i)[e.side>0?1:0];
  const boundary=[];
  for(const path of asphaltPaths)for(let i=0;i<path.length;i++){
    const a=metric(path[i]),b=metric(path[(i+1)%path.length]);
    const h=profile.get(key(a)),k=profile.get(key(b));
    if(h!=null&&k!=null)boundary.push([a,b,h,k]);
  }
  function edgeHeight(p){
    const value=profile.get(key(p));
    if(value!=null)return value;
    let nearest=width*width;
    for(const [a,b,h,k] of boundary){
      if(p.x<Math.min(a.x,b.x)-width||p.x>Math.max(a.x,b.x)+width||
        p.z<Math.min(a.z,b.z)-width||p.z>Math.max(a.z,b.z)+width)continue;
      const dx=b.x-a.x,dz=b.z-a.z;
      const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
      const d=(a.x+t*dx-p.x)**2+(a.z+t*dz-p.z)**2;
      if(d<4e-8)return h+(k-h)*t;
      nearest=Math.min(nearest,d);
    }
    p.crossfall=drop*Math.sqrt(nearest)/width;
  }
  function verge(p){
    const h=edgeHeight(p);
    const y=sampleSurface(p,segments,ends,priorities);
    p.y=h??(y.fixed?y.y:y.y-p.crossfall);
    p.u=h==null?1:0;p.v=(p.x+p.z)/4.5;
    return p;
  }
  for(const poly of polygons(shoulders)){
    // Clipping the wider strip against the pinned end of the pavement can
    // leave a doubled-back edge just one integer unit off the same line.
    const cleaned=poly.map(trimSpikes);
    if(cleaned[0].length<3)continue;
    const {points,faces}=yield* triangulate(cleaned.filter(path=>path.length>=3),shape,[]);
    points.forEach(verge);
    for(const [a,b,c] of faces)emit(shoulder,points[a],points[b],points[c]);
    yield;
  }
  // Fill only holes encircled by the mapped circulating lanes. A splitter
  // between exits or a gap in an incomplete loop must retain its terrain.
  const island=[],rimFaces=[],odd=new Set();
  for(const edge of circle)for(const p of edge){
    const id=key(p);
    if(odd.has(id))odd.delete(id);else odd.add(id);
  }
  const insideRing=p=>{
    if(odd.size)return false;
    let inside=false;
    for(const [a,b] of circle)if((a.z>p.z)!==(b.z>p.z)&&p.x<a.x+(b.x-a.x)*(p.z-a.z)/(b.z-a.z))inside=!inside;
    return inside;
  };
  for(const poly of polygons(envelope))for(const [index,path] of poly.entries()){
    const ring=path.map(q=>verge(metric(q)));
    if(index&&circle.length>=3&&ring.every(insideRing)){
      const offset=new ClipperLib.ClipperOffset(2,.02*SCALE);
      offset.AddPath(path.slice().reverse(),ClipperLib.JoinType.jtRound,ClipperLib.EndType.etClosedPolygon);
      const inset=[];
      offset.Execute(inset,-.24*SCALE);
      function* fill(paths,target){
        for(const part of paths){
          const {points,faces}=yield* triangulate(part,shape,[]);
          for(const p of points){
            verge(p);
            if(!rim.has(key(p)))p.y+=.115;
          }
          for(const [a,b,c] of faces)emit(target,points[a],points[b],points[c]);
        }
      }
      const rim=new Set(ring.map(key));
      yield* fill(polygons(clip([path],inset)),rimFaces);
      if(inset.length)yield* fill(polygons(clip(inset)),island);
      continue;
    }
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      // The cut across a continuing road is never a retaining wall.
      if(endEdges.some(([u,v])=>Math.abs(cross(u,v,a))<.003&&Math.abs(cross(u,v,b))<.003))continue;
      sides.push(center.x+a.x,center.y+a.y,center.z+a.z,center.x+b.x,center.y+b.y,center.z+b.z);
    }
  }
  return {center,offsets,asphalt:new Float32Array(asphalt),shoulder:new Float32Array(shoulder),
    kerbUV:new Float32Array(kerbUV),sides:new Float64Array(sides),rimCount:rimFaces.length/3,
    island:island.length||rimFaces.length?new Float32Array(rimFaces.concat(island)):null};
}
