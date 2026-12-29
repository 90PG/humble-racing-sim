// Fit the terrain triangles to the final road perimeter. Keep the coarse
// grid away from roads and the same vertex/index buffers for tyre queries.
// All coordinates other than incoming survey edges are local to one tile.
const EPS=1e-6;
// Allow for independent Float32 rounding of a patch and its shared rim.
const GAP=.005;
// A 2.5 m grid triangle split 8 × 8 is already down to ~31 cm. Beyond
// that density use the exact plane check below to lower interior supports.
const FINE_FACES=8*8;
const onBorder=(p,width)=>p.x<EPS||p.z<EPS||p.x>width-EPS||p.z>width-EPS;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const cross=(a,b,x,z)=>(b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x);
const area=(a,b,c)=>cross(a,b,c.x,c.z);

// Points on a shared diagonal split both triangles. Insert in perimeter
// order, then bisect any intervening diagonals along the measured segment.
// This retains all earlier constraints, even in a very acute corner.
function split(faces,p){
  for(let k=faces.length-1;k>=0;k--){
    const [a,b,c]=faces[k];
    const d=cross(a,b,p.x,p.z),e=cross(b,c,p.x,p.z),f=cross(c,a,p.x,p.z);
    if(Math.min(d,e,f)<-1e-8)continue;
    const n=faces.length;
    if(d>1e-8)faces.push([a,b,p]);
    if(e>1e-8)faces.push([b,c,p]);
    if(f>1e-8)faces.push([c,a,p]);
    if(faces.length>n)faces[k]=faces.pop();
  }
}

function constrain(faces,a,b,point){
  const hits=[];
  for(const f of faces){
    for(let i=0;i<3;i++){
      const c=f[i],d=f[(i+1)%3];
      if(c===a||d===a||c===b||d===b||c.id>=d.id)continue;
      const u=area(c,d,a),v=area(c,d,b);
      if(u*v>=0)continue;
      const h=area(a,b,c),j=area(a,b,d);
      if(h*j>=0)continue;
      const t=u/(u-v);
      if(t<EPS||t>1-EPS)continue;
      hits.push(point(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y),a.z+t*(b.z-a.z)));
    }
  }
  for(const p of hits)split(faces,p);
}

// A hill junction can change grade *inside* one grid triangle. The
// difference of two triangle planes is linear. Its maximum occurs at a
// vertex of their projected intersection, including edge/edge crossings.
function breaches(faces,group,fix){
  if(!group)return;
  for(const tri of faces){
    const [a,b,c]=tri;
    const high=Math.max(a.y,b.y,c.y);
    for(const f of group){
      if(high<=f.low-GAP||Math.max(a.x,b.x,c.x)<f.x0||Math.min(a.x,b.x,c.x)>f.x1||
         Math.max(a.z,b.z,c.z)<f.z0||Math.min(a.z,b.z,c.z)>f.z1)continue;
      let poly=tri;
      for(let side=0;side<3;side++){
        const dx=side===0?f.du:side===1?f.eu:-f.du-f.eu;
        const dz=side===0?f.dv:side===1?f.ev:-f.dv-f.ev;
        const origin=side===2?1:0;
        let last=poly[poly.length-1],lo=(last.x-f.ax)*dx+(last.z-f.az)*dz+origin;
        const next=[];
        for(const p of poly){
          const hi=(p.x-f.ax)*dx+(p.z-f.az)*dz+origin;
          if((hi<0)!==(lo<0)){
            const t=lo/(lo-hi);
            next.push({x:last.x+t*(p.x-last.x),z:last.z+t*(p.z-last.z),y:last.y+t*(p.y-last.y)});
          }
          if(hi>=0)next.push(p);
          last=p;lo=hi;
        }
        if(!next.length){poly=null;break}
        poly=next;
      }
      if(!poly)continue;
      for(const p of poly){
        const x=p.x-f.ax,z=p.z-f.az;
        const y=f.ay+f.by*(x*f.du+z*f.dv)+f.cy*(x*f.eu+z*f.ev);
        if(p.y>y-.0014)fix(p,y-GAP,tri);
      }
    }
  }
}

// Pin ordinary ground, but never raise it through a nearby lower road or
// the lip of a tunnel. A genuine split level still needs a retaining face.
export function nzRoadBed({x0,z0,div,cell,h,portals,terrain}){
  const width=div*cell,d=div+1,grid=d*d;
  const lines=[],ceilings=new Map(),edges=new Map(),refined=new Map(),points=new Map(),nodes=[];
  // A parallel lower road can depress the coarse grid by several
  // metres. Reconnect a high edge only when the ungraded DEM supports
  // it. Keep real drops, structures and tunnel masks independent.
  function bank(x,z,top,base){
    if(top-base<=1.5)return base-top<=.6;
    if(!terrain||top-base>4.5)return false;
    return Math.abs(terrain(x+x0,z+z0)-top)<=1.5;
  }
  const edge=(ax,ay,az,bx,by,bz)=>{
    ax-=x0;bx-=x0;az-=z0;bz-=z0;
    const reach=cell;
    if(Math.max(ax,bx)<-reach||Math.min(ax,bx)>width+reach||
       Math.max(az,bz)<-reach||Math.min(az,bz)>width+reach)return;
    const dx=bx-ax,dz=bz-az,length2=dx*dx+dz*dz;
    if(length2<1e-10)return;
    const line={ax,ay,az,dx,dy:by-ay,dz,length2};
    lines.push(line);
    const margin=.7;
    const i0=Math.max(0,Math.floor((Math.min(ax,bx)-margin)/cell));
    const i1=Math.min(div-1,Math.floor((Math.max(ax,bx)+margin)/cell));
    const j0=Math.max(0,Math.floor((Math.min(az,bz)-margin)/cell));
    const j1=Math.min(div-1,Math.floor((Math.max(az,bz)+margin)/cell));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const k=j*d+i;
      let group=edges.get(k);
      if(!group)edges.set(k,group=[]);
      group.push(line);
    }
  };
  const face=(ax,ay,az,bx,by,bz,cx,cy,cz)=>{
    ax-=x0;bx-=x0;cx-=x0;az-=z0;bz-=z0;cz-=z0;
    const xMin=Math.max(0,Math.floor(Math.min(ax,bx,cx)/cell-EPS));
    const xMax=Math.min(div-1,Math.floor(Math.max(ax,bx,cx)/cell+EPS));
    const zMin=Math.max(0,Math.floor(Math.min(az,bz,cz)/cell-EPS));
    const zMax=Math.min(div-1,Math.floor(Math.max(az,bz,cz)/cell+EPS));
    if(xMin>xMax||zMin>zMax)return;
    const dx=bx-ax,dz=bz-az,ex=cx-ax,ez=cz-az,det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-8)return;
    const plane={ax,az,ay,low:Math.min(ay,by,cy),x0:Math.min(ax,bx,cx),x1:Math.max(ax,bx,cx),
      z0:Math.min(az,bz,cz),z1:Math.max(az,bz,cz),du:ez/det,dv:-ex/det,eu:-dz/det,ev:dx/det,by:by-ay,cy:cy-ay};
    for(let j=zMin;j<=zMax;j++)for(let i=xMin;i<=xMax;i++){
      const k=j*d+i;
      let group=ceilings.get(k);
      if(!group)ceilings.set(k,group=[]);
      group.push(plane);
    }
  };
  function limit(x,z){
    const i=clamp(Math.floor(x/cell),0,div-1),j=clamp(Math.floor(z/cell),0,div-1);
    const group=ceilings.get(j*d+i);
    let y=Infinity;
    if(group)for(const f of group){
      const a=x-f.ax,b=z-f.az,u=a*f.du+b*f.dv,v=a*f.eu+b*f.ev;
      if(u>=-EPS&&v>=-EPS&&u+v<=1+EPS)y=Math.min(y,f.ay+f.by*u+f.cy*v);
    }
    return y;
  }
  // A small space between divergent shoulders can fit only a short bank.
  // Clamp a higher verge as the two approach. This also protects a lower
  // road when corners cross between two consecutive grid intersections.
  function supportLimit(x,z,y){
    const k=clamp(Math.floor(z/cell),0,div-1)*d+clamp(Math.floor(x/cell),0,div-1);
    for(const e of edges.get(k)||[]){
      const dx=x-e.ax,dz=z-e.az;
      const t=clamp((dx*e.dx+dz*e.dz)/e.length2,0,1);
      const grade=e.ay+t*e.dy;
      if(grade>=y)continue;
      const dist2=(dx-t*e.dx)**2+(dz-t*e.dz)**2;
      if(dist2<.49){
        const distance=Math.sqrt(dist2);
        y=Math.min(y,grade+distance/(1-dist2/.49));
      }
    }
    return y;
  }
  function vertex(i){
    return nodes[i]??={id:i,x:i%d*cell,z:Math.floor(i/d)*cell,y:h[i]};
  }
  const extra=[];
  function point(x,y,z){
    const i=Math.round(x/cell),j=Math.round(z/cell);
    if(Math.abs(x-i*cell)<EPS&&Math.abs(z-j*cell)<EPS){
      const p=vertex(j*d+i);
      p.y=h[p.id]=Math.min(p.y,y);
      return p;
    }
    const key=Math.round(x*1e5)*1e8+Math.round(z*1e5);
    let p=points.get(key);
    if(p){p.y=Math.min(p.y,y);return p}
    p={id:grid+extra.length,x,z,y};
    points.set(key,p);extra.push(p);
    return p;
  }
  function section(a,b){
    if(a===b)return;
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    const col=clamp(Math.floor(x/cell),0,div-1),row=clamp(Math.floor(z/cell),0,div-1);
    const k=row*d+col,bit=x+z<=(row+col+1)*cell?1:2;
    const segment=part(k,bit);
    segment.pins.add(a);segment.pins.add(b);segment.links.push([a,b]);
  }
  function part(k,bit){
    const id=k*2+bit-1;
    let part=refined.get(id);
    if(!part){
      const t=bit===1?[k,k+1,k+d]:[k+d,k+1,k+d+1];
      refined.set(id,part={faces:[t.map(vertex)],pins:new Set(),links:[]});
    }
    return part;
  }
  // Split the other half of any shared edge too, including edges along
  // tile boundaries. A T-junction here would leave a diagonal hairline.
  function share(p,touched){
    if(p.id<grid)return;
    const u=p.x/cell,v=p.z/cell;
    for(let i=Math.max(0,Math.floor(u-EPS));i<=Math.min(div-1,Math.floor(u+EPS));i++){
      for(let j=Math.max(0,Math.floor(v-EPS));j<=Math.min(div-1,Math.floor(v+EPS));j++){
        const a=j*d+i,s=u+v-i-j;
        for(let bit=1;bit<=2;bit++){
          if(bit===1?s>1+EPS:s<1-EPS)continue;
          const t=part(a,bit);
          if(t.pins.has(p))continue;
          t.pins.add(p);
          if(touched){split(t.faces,p);touched.set(2*a+bit-1,t)}
        }
      }
    }
  }
  // Move the first row of off-road vertices with the edge. Otherwise even
  // a tiny shim cut from a grid corner could carry the entire old step.
  function support(){
    const grades=new Map();
    for(const {ax,ay,az,dx,dy,dz,length2} of lines){
      const i0=Math.max(0,Math.ceil((Math.min(ax,ax+dx)-cell)/cell));
      const i1=Math.min(div,Math.floor((Math.max(ax,ax+dx)+cell)/cell));
      const j0=Math.max(0,Math.ceil((Math.min(az,az+dz)-cell)/cell));
      const j1=Math.min(div,Math.floor((Math.max(az,az+dz)+cell)/cell));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const k=j*d+i,u=i*cell-ax,v=j*cell-az;
        if(portals?.[k]&123)continue;
        const t=clamp((u*dx+v*dz)/length2,0,1);
        const dist2=(u-t*dx)**2+(v-t*dz)**2;
        if(dist2>=cell*cell)continue;
        const prev=grades.get(k),y=ay+dy*t;
        if(prev&&(prev.dist2<dist2-1e-8||prev.dist2<dist2+1e-8&&prev.y<=y))continue;
        grades.set(k,{y,dist2});
      }
    }
    for(const [k,{y,dist2}] of grades){
      const x=k%d*cell,z=Math.floor(k/d)*cell,road=limit(x,z);
      if(!bank(x,z,y,h[k]))continue;
      const distance=Math.sqrt(dist2);
      // An upper deck may cover the foot of a lower road's embankment.
      // Only a face at this grade or lower can obstruct that transition.
      if(road<=y+2.2&&distance>EPS)continue;
      const blend=clamp(distance/cell,0,1);
      const to=supportLimit(x,z,Math.min(road,y))-GAP;
      h[k]=to+(h[k]-to)*blend*blend*(3-2*blend);
    }
  }
  const walls=[];
  function trace({ax,ay,az,dx,dy,dz}){
    let lo=0,hi=1;
    for(const [a,b] of [[ax,dx],[az,dz]]){
      if(Math.abs(b)<1e-10){if(a<0||a>width)return;continue}
      const u=-a/b,v=(width-a)/b;
      lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
    }
    if(hi<lo-1e-9)return;
    const stops=[lo,hi];
    for(const [a,b] of [[ax,dx],[az,dz],[ax+az,dx+dz]]){
      const p=a+b*lo,q=a+b*hi;
      for(let k=Math.floor(Math.min(p,q)/cell)+1;k*cell<Math.max(p,q);k++)stops.push((k*cell-a)/b);
    }
    stops.sort((a,b)=>a-b);
    let last,top;
    for(const t of stops){
      const x=clamp(ax+t*dx,0,width),z=clamp(az+t*dz,0,width),y=ay+t*dy;
      if(last&&Math.abs(last.x-x)+Math.abs(last.z-z)<EPS)continue;
      const u=x/cell,v=z/cell,i=Math.min(div-1,Math.floor(u)),j=Math.min(div-1,Math.floor(v));
      const k=j*d+i,m=u-i,n=v-j;
      const base=m+n<=1?h[k]*(1-m-n)+m*h[k+1]+n*h[k+d]:
        h[k+d]*(1-m)+h[k+1]*(1-n)+h[k+d+1]*(m+n-1);
      // Only vertices contributing to this interpolation own the mask.
      // In particular, both tiles see the same two flags at a tile seam.
      const mask=portals?
        (1-m-n>EPS?portals[k]:0)|(Math.min(m,1-n)>EPS?portals[k+1]:0)|
        (Math.min(n,1-m)>EPS?portals[k+d]:0)|(m+n-1>EPS?portals[k+d+1]:0):0;
      let bed=supportLimit(x,z,Math.min(y,limit(x,z)))-GAP;
      if((mask&123)&&Math.abs(bed-base)>.12||!bank(x,z,bed,base))bed=base;
      const p=point(x,bed,z);
      share(p);
      if(last&&last!==p){
        section(last,p);
        if((x<width||last.x<width)&&(z<width||last.z<width))walls.push([last,top,p,y]);
      }
      last=p;top=y;
    }
  }
  // A steep bank or a very acute triangle can concentrate the whole
  // slope at the edge. Insert a short transition on exposed ground only.
  function soften(){
    const support=new Map();
    for(const {faces,links} of refined.values())for(const [a,b] of links){
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      if(len<.04||Math.abs(b.y-a.y)>.4*len)continue;
      for(const tri of faces){
        if(!tri.includes(a)||!tri.includes(b))continue;
        const c=tri.find(p=>p!==a&&p!==b);
        const normal=area(a,b,c)/len;
        const t=((c.x-a.x)*dx+(c.z-a.z)*dz)/(len*len);
        const drop=a.y+(b.y-a.y)*t-c.y;
        if(drop<Math.abs(normal)*.5||drop>4.5)continue;
        // Split both incident sides at the same normal distance. Placing
        // just one support inside a thin triangle leaves two steep tips.
        const f=Math.min(.35,.15/Math.abs(normal),.23/drop),reach=Math.abs(normal)*f;
        if(reach<.012)continue;
        for(const v of [a,b]){
          const x=v.x+f*(c.x-v.x),z=v.z+f*(c.z-v.z),base=v.y+f*(c.y-v.y);
          if(x<=EPS||z<=EPS||x>=width-EPS||z>=width-EPS)continue;
          const y=base+f*drop;
          if(limit(x,z)<y+.06)continue;
          const target=supportLimit(x,z,y+GAP-.14*reach)-GAP;
          if(target-base<.006||target-base>.25)continue;
          const p=point(x,target,z);
          if(p.id>=grid)support.set(p.id,p);
        }
      }
    }
    const touched=new Map();
    for(const p of support.values())share(p,touched);
  }
  function finish(needsTerrain){
    if(!lines.length&&!ceilings.size)return null;
    if(lines.length)support();
    for(const line of lines)trace(line);
    // All DEM requests happen in support and trace. The worker discards
    // this pass when heights are missing, so skip triangulating it.
    if(needsTerrain?.())return null;
    for(const {faces,pins,links} of refined.values()){
      for(const p of pins)if(p.id>=grid)split(faces,p);
      if(pins.size>2)for(const [a,b] of links)constrain(faces,a,b,point);
    }
    soften();
    // Intersections introduced by constrained triangulation must respect
    // the lower pavement too, even when both original endpoints were safe.
    for(const p of extra)p.y=Math.min(p.y,limit(p.x,p.z)-GAP);
    // Also inspect the uncut grid. A hill can cross the road entirely
    // inside a cell, and raising a vertex affects up to six triangles.
    // Only allocate new geometry for the cells with an actual intrusion.
    for(const [k,group] of ceilings){
      const high=Math.max(h[k],h[k+1],h[k+d],h[k+d+1]);
      if(!group.some(f=>f.low<high+.002))continue;
      for(let bit=1;bit<=2;bit++){
        if(refined.has(2*k+bit-1))continue;
        const tri=bit===1?[k,k+1,k+d]:[k+d,k+1,k+d+1];
        breaches([tri.map(vertex)],group,()=>part(k,bit));
      }
    }
    // A tile containing only a deck or a strip interior has no kerb
    // constraints. Keep it untouched unless a face actually cuts the DEM.
    if(!refined.size&&!walls.length)return null;
    // Add a support at the breach instead of depressing an entire road
    // edge. A new grid-edge support must split the adjacent triangle too.
    let touched=refined;
    for(let pass=0;pass<3;pass++){
      const pending=new Map();
      const add=(v,y)=>{
        const p=point(v.x,y,v.z);
        if(p.id<grid)return;
        pending.set(p.id,p);
      };
      for(const [k,part] of touched){
        const group=ceilings.get(k>>1);
        if(!group)continue;
        // On banked trails each new diagonal can cross dozens of strip
        // faces. Keep the first pass and every pavement constraint. Once
        // dense, only refine triangles pinned to a shared tile border.
        const faces=pass&&part.faces.length>=FINE_FACES
          ?part.faces.filter(tri=>tri.some(p=>onBorder(p,width))):part.faces;
        breaches(faces,group,add);
      }
      if(!pending.size)break;
      touched=new Map();
      for(const p of pending.values())share(p,touched);
    }
    // Final checks use the same tile-local coordinates as the GPU. In
    // narrow wedges rounding can switch which plane covers a kerb vertex.
    for(const p of extra){p.x=Math.fround(p.x);p.z=Math.fround(p.z)}
    // Two sub-centimetre slivers can quantise to the same point. If
    // splitting did not resolve one of them, lower only the contributing
    // vertices. Shared tile borders stay on the common survey profile.
    for(const [k,group] of refined){
      breaches(group.faces,ceilings.get(k>>1),(v,y,tri)=>{
        const [a,b,c]=tri,det=area(a,b,c);
        if(det<1e-9)return;
        const weights=[area(b,c,v)/det,area(c,a,v)/det,area(a,b,v)/det];
        let sum=0;
        for(let j=0;j<3;j++){
          const p=tri[j];
          if(onBorder(p,width))weights[j]=0;
          sum+=weights[j]**2;
        }
        if(sum<.01)return;
        for(let j=0;j<3;j++){
          const p=tri[j];
          p.y-=Math.max(0,weights[j])*(v.y-y)/sum;
          if(p.id<grid)h[p.id]=p.y;
        }
      });
    }
    const spans=new Map();
    for(const [k,{faces}] of refined){
      const indices=[];
      for(const [a,b,c] of faces)if(area(a,b,c)>1e-8)indices.push(a.id,c.id,b.id);
      spans.set(k,indices);
    }
    const sides=[];
    for(const [a,ay,b,by] of walls){
      if(Math.max(ay-a.y,by-b.y)<.035)continue;
      sides.push(x0+a.x,ay,z0+a.z,x0+a.x,Math.min(a.y,ay)-.03,z0+a.z,
                 x0+b.x,by,z0+b.z,x0+b.x,Math.min(b.y,by)-.03,z0+b.z);
    }
    return {extra,spans,sides};
  }
  return {edge,face,finish};
}

// Refined triangles are a small subset of the grid. Index just those
// offsets in the final render buffers, including any portal clipping.
export function nzBedHeight(positions,indices,ranges,x,z,id,base){
  const range=ranges.get(id);
  if(!range)return base;
  for(let i=range[0];i<range[1];i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,ax=positions[a],az=positions[a+2];
    const dx=positions[b]-ax,dz=positions[b+2]-az,ex=positions[c]-ax,ez=positions[c+2]-az;
    const det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-10)continue;
    const u=((x-ax)*ez-(z-az)*ex)/det,v=((z-az)*dx-(x-ax)*dz)/det;
    if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)return positions[a+1]*(1-u-v)+positions[b+1]*u+positions[c+1]*v;
  }
  return base;
}
