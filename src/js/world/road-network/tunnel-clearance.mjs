// At a tight inside bend the extended verge can fold back across a neighbouring
// section. A half-plane intersection needs a convex outline even in that case.
function convexSection(points){
  const cross=([x,z],[u,v],[a,b])=>(u-x)*(b-z)-(v-z)*(a-x);
  if(points.every((p,i)=>cross(p,points[(i+1)%4],points[(i+2)%4])>0))return points;
  function half(order){
    const chain=[];
    for(const p of order){
      while(chain.length>1&&cross(chain.at(-2),chain.at(-1),p)<=0)chain.pop();
      chain.push(p);
    }
    chain.pop();
    return chain;
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  return half(points).concat(half(points.reverse()));
}

// Convex swept section in world coordinates. Adjacent spans share end planes.
// Store offsets relative to a station to retain precision in national maps.
export function tunnelEnvelope(a,b,halfA,halfB,roof,lead,trail){
  const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,run=Math.hypot(dx,dz);
  if(run<.01)return null;
  const tx=dx/run,tz=dz/run,grade=(b.p.y-a.p.y)/run;
  const angle=Math.abs(a.r.x*tx+a.r.z*tz)*halfA+Math.abs(b.r.x*tx+b.r.z*tz)*halfB;
  const reach=Math.max(halfA,halfB)+Math.max(lead,trail);
  const edge=(s,half,side,along)=>[s.p.x+s.r.x*half*side+tx*along,s.p.z+s.r.z*half*side+tz*along];
  const ring=convexSection([edge(a,halfA,-1,-lead),edge(a,halfA,1,-lead),edge(b,halfB,1,trail),edge(b,halfB,-1,trail)]);
  if(ring.length<3)return null;
  const planes=ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length];
    const length=Math.hypot(u-x,v-z),nx=(z-v)/length,nz=(u-x)/length;
    return p=>nx*(p[0]-x)+nz*(p[2]-z);
  });
  const level=p=>p[1]-a.p.y-grade*((p[0]-a.p.x)*tx+(p[2]-a.p.z)*tz);
  const margin=.1+Math.abs(grade)*angle;
  planes.push(p=>level(p)+margin,p=>roof+margin-level(p));
  const pad=margin+Math.abs(grade)*reach;
  return {planes,x0:Math.min(a.p.x,b.p.x)-reach,x1:Math.max(a.p.x,b.p.x)+reach,
    z0:Math.min(a.p.z,b.p.z)-reach,z1:Math.max(a.p.z,b.p.z)+reach,
    y0:Math.min(a.p.y,b.p.y)-pad,y1:Math.max(a.p.y,b.p.y)+roof+pad};
}

// Distances are in metres. A portal and its approach share an end plane,
// but evaluating it at national coordinates can give either sign for zero.
const PLANE_EPSILON=1e-7;

// Subtract the union one convex volume at a time. At each plane the outside
// fragment survives and only the inside continues to the next plane.
function subtract(face,planes,output){
  const mark=output.length;
  let inside=face;
  for(const distance of planes){
    const distances=inside.map(p=>{
      const d=distance(p);
      return Math.abs(d)<=PLANE_EPSILON?0:d;
    });
    // Merely touching the cut (including a coplanar face) removes no area.
    // Undo any splits already made for the other planes of this volume.
    if(!distances.some(d=>d>0)){
      output.length=mark;
      output.push(face);
      return;
    }
    if(!distances.some(d=>d<0))continue;
    const next=[],outside=[];
    let a=inside.at(-1),da=distances.at(-1);
    for(let j=0;j<inside.length;j++){
      const b=inside[j],db=distances[j];
      if(da*db<0){
        const u=da/(da-db);
        const p=a.map((v,i)=>v+u*(b[i]-v));
        next.push(p);outside.push(p);
      }
      if(db>=0)next.push(b);
      if(db<=0)outside.push(b);
      a=b;da=db;
    }
    output.push(outside);
    inside=next;
  }
}

// Reuse the indexed input for unchanged faces. A terrain tile has a fixed
// Float32 grid and appends its extra vertices separately, after clipping.
export function clipTunnelFace(cuts,pos,idx,extra,a,b,c){
  const ax=pos[3*a],ay=pos[3*a+1],az=pos[3*a+2];
  const bx=pos[3*b],by=pos[3*b+1],bz=pos[3*b+2];
  const cx=pos[3*c],cy=pos[3*c+1],cz=pos[3*c+2];
  const x0=Math.min(ax,bx,cx),x1=Math.max(ax,bx,cx),z0=Math.min(az,bz,cz),z1=Math.max(az,bz,cz);
  const y0=Math.min(ay,by,cy),y1=Math.max(ay,by,cy);
  let pieces,original;
  for(const cut of cuts){
    if(cut.x0>x1||cut.x1<x0||cut.z0>z1||cut.z1<z0||cut.y0>y1||cut.y1<y0)continue;
    if(!pieces){
      original=[[ax,ay,az],[bx,by,bz],[cx,cy,cz]];
      pieces=[original];
    }
    const next=[];
    for(const face of pieces)subtract(face,cut.planes,next);
    pieces=next;
    if(!pieces.length)break;
  }
  if(!pieces||pieces.length===1&&pieces[0]===original){
    idx.push(a,b,c);
    return false;
  }
  for(const face of pieces){
    const start=(extra===pos?pos.length:pos.length+extra.length)/3;
    for(const p of face)extra.push(...p);
    for(let k=2;k<face.length;k++)idx.push(start,start+k-1,start+k);
  }
  return true;
}
