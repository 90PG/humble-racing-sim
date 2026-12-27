// LINZ observations are world x,z in metres. Clip every stripe to the
// actual asphalt faces. Interpolating the y coordinate while clipping makes
// all new vertices coplanar with wheel contact, even on a banked junction.
function cut(poly,nx,nz,x,z){
  let a=poly.at(-1),d=(a[0]-x)*nx+(a[2]-z)*nz;
  const out=[];
  for(const b of poly){
    const s=(b[0]-x)*nx+(b[2]-z)*nz;
    if((d>=0)!==(s>=0)){
      const f=d/(d-s);
      out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]);
    }
    if(s>=0)out.push(b);
    a=b;d=s;
  }
  return out;
}

function ribbon(line){
  const result=[];
  if(!(line[1]>=70&&line[2]>=6&&line[2]<=80))return result;
  const radius=line[2]/200;
  let prior;
  for(let i=4;i+3<line.length;i+=2){
    const x=line[i],z=line[i+1],u=line[i+2],v=line[i+3];
    const length=Math.hypot(u-x,v-z);
    if(!(length>.015))continue;
    const dx=(u-x)/length,dz=(v-z)/length;
    const current={x,z,u,v,dx,dz,radius,left:[dx,dz],right:[-dx,-dz]};
    // Consecutive pieces end at the same angle bisector, never two
    // overlapping rectangular caps.
    if(prior&&prior.dx*dx+prior.dz*dz>.3){
      current.left=[dx+prior.dx,dz+prior.dz];
      prior.right=[-current.left[0],-current.left[1]];
    }
    result.push(current);
    prior=current;
  }
  return result;
}

export function paintOnTriangle(face,segment){
  const {x,z,u,v,dx,dz,left,right,radius}=segment;
  let poly=cut(face,...left,x,z);
  if(poly.length<3)return [];
  poly=cut(poly,...right,u,v);
  if(poly.length<3)return [];
  poly=cut(poly,-dz,dx,x+dz*radius,z-dx*radius);
  if(poly.length<3)return [];
  return cut(poly,dz,-dx,x-dz*radius,z+dx*radius);
}

export function nzRoadPaint(index){
  const cache=new WeakMap(),pos=[],color=[];
  const white=[.81,.795,.72],yellow=[.98,.62,.035];
  let junctionFaces=0;
  function face(positions,i,j,k,owners,patch=false){
    i*=3;j*=3;k*=3;
    const x=(positions[i]+positions[j]+positions[k])/3;
    const z=(positions[i+2]+positions[j+2]+positions[k+2])/3;
    const radius=Math.sqrt(Math.max(...[i,j,k].map(v=>(positions[v]-x)**2+(positions[v+2]-z)**2)))+.35;
    let tri;
    for(const line of index.markings(x,z,radius)){
      if(patch?!owners.has(line[0]):line[0]!==owners)continue;
      if(!cache.has(line))cache.set(line,ribbon(line));
      for(const part of cache.get(line)){
        if(x+radius<Math.min(part.x,part.u)||x-radius>Math.max(part.x,part.u)||
           z+radius<Math.min(part.z,part.v)||z-radius>Math.max(part.z,part.v))continue;
        tri??=[i,j,k].map(v=>positions.slice(v,v+3));
        const p=paintOnTriangle(tri,part);
        for(let m=2;m<p.length;m++){
          const a=p[0],b=p[m-1],c=p[m];
          if(Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))<1e-6)continue;
          if(patch)junctionFaces++;
          for(const v of [a,b,c]){
            pos.push(v[0],v[1]+.006,v[2]);
            color.push(...(line[3]?yellow:white));
          }
        }
      }
    }
  }
  // The strip is triangulated A-C-B, B-C-D. Intersect its diagonal
  // as well as both cross-sections so the line stays flush on a grade.
  function rightEdge(vertices,k,width){
    const at=i=>vertices.slice(3*(k+i),3*(k+i)+3);
    const a=at(0),b=at(1),c=at(2),d=at(3);
    const fraction=(p,q)=>width/Math.max(width,Math.hypot(q[0]-p[0],q[2]-p[2]));
    const f=fraction(a,b),g=fraction(c,d);
    const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
    const start=mix(a,b,f),end=mix(c,d,g),join=mix(c,b,g/(1-f+g));
    for(const v of [a,c,start,start,c,join,join,c,end]){
      pos.push(v[0],v[1]+.006,v[2]);
      color.push(...white);
    }
  }
  return {face,rightEdge,pos,color,get junctionFaces(){return junctionFaces}};
}
