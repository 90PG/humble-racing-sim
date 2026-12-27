// OSM can describe both the podium and the towers of one building.
// Produce only the visible parts of each wall and roof. Neighbouring
// tiles can arrive in either order, so keep the small active set indexed.
import {willisFace,willisShop} from './willis-frontages.mjs';
import ClipperLib from 'clipper-lib';
const {Clipper,PolyTree,PolyType,ClipType,PolyFillType}=ClipperLib;
const snap=.145; // precision of the two independent decimetre rings
const scale=1000;
const clamp=t=>Math.max(0,Math.min(1,t));
const dot=(x,z,u,v)=>x*u+z*v;
const key=(i,j)=>i*131072+j;
const bin=v=>Math.floor(v/36);
function bins(b,visit){
  for(let i=bin(b.x0-snap);i<=bin(b.x1+snap);i++)
    for(let j=bin(b.z0-snap);j<=bin(b.z1+snap);j++)visit(key(i,j));
}

function inside(p,x,z){
  let odd=false;
  for(const e of p.edges){
    if((e.z>z)!==(e.bz>z)&&x<e.x+(z-e.z)*e.dx/e.dz)odd=!odd;
  }
  return odd;
}

function prepare(b){
  const {x,z,points}=b;
  b.x0=b.z0=Infinity;b.x1=b.z1=-Infinity;
  b.neighbours=new Set();
  b.edges=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],q=points[(i+1)%points.length];
    const dx=q.x-a.x,dz=q.y-a.y,length=Math.hypot(dx,dz);
    b.x0=Math.min(b.x0,x+a.x);b.x1=Math.max(b.x1,x+a.x);
    b.z0=Math.min(b.z0,z+a.y);b.z1=Math.max(b.z1,z+a.y);
    if(length>.0001)b.edges.push({front:b.fronts?.[i],x:x+a.x,z:z+a.y,bx:x+q.x,bz:z+q.y,
      dx,dz,length,u:dx/length,v:dz/length});
  }
  return b;
}

const precedes=(a,b)=>(a.top-b.top||a.x-b.x||a.z-b.z||a.chunk.x0-b.chunk.x0||
  a.chunk.z0-b.chunk.z0||a.order-b.order||a.chunk.seq-b.chunk.seq)<0;
const overlap=(a,b)=>a.x0<=b.x1+snap&&a.x1>=b.x0-snap&&a.z0<=b.z1+snap&&a.z1>=b.z0-snap&&
  a.bottom<b.top&&b.bottom<a.top;

// Intersect a facade's horizontal axis with every neighbour. Quantised
// podiums often deviate from the tower by +/-5 cm across a 20 m wall.
// Treat this entire common run as one face, not as two crossing slivers.
function spans(b,e,emit){
  if(!b.neighbours.size){emit(0,1,b.bottom,b.top);return}
  const cuts=[0,1],masks=[];
  for(const other of b.neighbours){
    if(Math.max(e.x,e.bx)<other.x0-snap||Math.min(e.x,e.bx)>other.x1+snap||
       Math.max(e.z,e.bz)<other.z0-snap||Math.min(e.z,e.bz)>other.z1+snap)continue;
    const common=[];
    for(const f of other.edges){
      const ax=f.x-e.x,az=f.z-e.z;
      const cos=dot(e.u,e.v,f.u,f.v),sin=e.u*f.v-e.v*f.u;
      const offset=e.u*az-e.v*ax,along=e.u*ax+e.v*az;
      if(Math.abs(sin)<.036){
        const left=Math.max(0,Math.min(along,along+cos*f.length));
        const right=Math.min(e.length,Math.max(along,along+cos*f.length));
        if(right-left>.04&&Math.max(Math.abs(offset+(left-along)*sin/cos),
             Math.abs(offset+(right-along)*sin/cos))<=snap){
          const lo=left/e.length,hi=right/e.length;
          common.push({lo,hi,hidden:cos<0||precedes(other,b)});
          cuts.push(lo,hi);
          continue;
        }
      }
      if(Math.abs(sin)<1e-9)continue;
      const s=-offset/sin;
      if(s>=0&&s<=f.length)cuts.push(clamp((along+s*cos)/e.length));
    }
    masks.push({other,common});
  }
  if(!masks.length){emit(0,1,b.bottom,b.top);return}
  cuts.sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],c=cuts[i],mid=(a+c)*.5;
    if((c-a)*e.length<.0001)continue;
    let segments=[[b.bottom,b.top]];
    for(const {other,common} of masks){
      const side=common.find(r=>mid>=r.lo&&mid<=r.hi);
      if(!(side?side.hidden:inside(other,e.x+mid*e.dx,e.z+mid*e.dz)))continue;
      const next=[];
      for(const [lo,hi] of segments){
        if(other.bottom>lo+.001)next.push([lo,Math.min(hi,other.bottom)]);
        if(other.top<hi-.001)next.push([Math.max(lo,other.top),hi]);
      }
      segments=next;
      if(!segments.length)break;
    }
    for(const [lo,hi] of segments)emit(a,c,lo,hi);
  }
}

function roof(b,T,emit){
  const higher=[];
  for(const q of b.neighbours)if(q.top>b.top||q.top===b.top&&precedes(q,b))higher.push(q);
  if(!higher.length){emit(b.points,[]);return}
  const path=q=>q.points.map(p=>({X:Math.round((p.x+q.x-b.x)*scale),Y:Math.round((p.y+q.z-b.z)*scale)}));
  const engine=new Clipper(),tree=new PolyTree(),fill=PolyFillType.pftNonZero;
  engine.StrictlySimple=true;
  engine.AddPath(path(b),PolyType.ptSubject,true);
  for(const q of higher)engine.AddPath(path(q),PolyType.ptClip,true);
  engine.Execute(ClipType.ctDifference,tree,fill,fill);
  const ring=node=>node.Contour().map(v=>new T.Vector2(v.X/scale,v.Y/scale));
  function visit(node){
    for(const part of node.Childs()){
      emit(ring(part),part.Childs().map(ring));
      for(const hole of part.Childs())visit(hole);
    }
  }
  visit(tree);
}

// Use the solid-colour roof branch for trim, in the same indexed tile mesh.
// All lengths are measured along the exposed span, not its bounding box.
function shopTrim(b,e,a,c,lo,hi,depth,kind,pitch,pos,uv,style,rgb,idx,x0,z0){
  const width=(c-a)*e.length;
  if(width<1.2)return;
  const pale=[187,170,138],steel=[36,49,59],stone=[126,117,99];
  const trim=kind===1?steel:kind===2?pale:stone;
  const fascia=[[10,29,28],[57,11,13],[12,19,30],[82,42,12],[17,37,51]][Math.floor(b.seed*5)%5];
  const x=e.x+e.dx*a-x0,z=e.z+e.dz*a-z0;
  function strip(left,right,base,height,inset,out,color){
    const n=pos.length/3;
    for(const d of [out,inset])for(const y of [base,base+height])for(const s of [left,right]){
      pos.push(x+e.u*s-e.v*d,y,z+e.v*s+e.u*d);
      uv.push(0,0);style.push(0,0);rgb.push(...color);
    }
    idx.push(n,n+1,n+2,n+2,n+1,n+3, n+2,n+3,n+6,n+6,n+3,n+7,
      n+4,n+5,n,n,n+5,n+1, n+4,n,n+6,n+6,n,n+2, n+1,n+5,n+3,n+3,n+5,n+7);
  }
  const profile=willisFace(e);
  if(profile&&width>=2.8&&lo<=b.y+.1&&hi-b.y>=5.5&&hi===b.top){
    willisShop(profile,width,b.y,lo,hi,Math.max(.23,depth),strip);
    return;
  }
  if(hi===b.top&&hi-lo>.6){
    strip(0,width,hi-.31,.31,0,.14,trim);
    if(kind===2)strip(0,width,hi-.54,.09,0,.21,pale);
  }
  if(!depth||width<2.8)return;
  const sill=b.y+Math.min(pitch-.13,(b.top-b.y)*.87);
  if(lo>b.y+.2||hi<sill+.28||sill-b.y<2.5)return;
  const bays=Math.max(1,Math.round(width/(kind===1?5.2:3.8)));
  for(let i=0;i<=bays;i++){
    const mid=.1+(width-.2)*i/bays;
    strip(mid-.1,mid+.1,lo,sill-lo,0,.07,steel);
  }
  strip(0,width,sill,.26,0,depth,fascia);
  if(depth>.45)strip(0,width,sill+.19,.06,depth,depth+.03,trim);
  // Recessed-looking double doors, transom and a pair of brass pulls.
  if(width>5&&depth>.45){
    const center=width*(b.seed<.5?.5:bays-.5)/bays;
    const base=b.y-.06;
    strip(center-.91,center+.91,base,2.58,0,.09,steel);
    strip(center-.8,center+.8,base+.12,2.31,.09,.11,[5,12,17]);
    strip(center-.04,center+.04,base+.12,2.31,.11,.14,steel);
    strip(center-.22,center+.22,base+1,.075,.14,.19,[166,107,46]);
  }
  if(kind===1&&hi-sill>7){
    for(let i=0;i<=bays;i++){
      const mid=.12+(width-.24)*i/bays;
      strip(mid-.09,mid+.09,sill+.26,hi-sill-.57,0,.11,steel);
    }
  }else if(kind===2&&hi-sill>3){
    strip(0,width,sill+.27,.12,0,.16,pale);
  }
}

export function geometry(T,chunk){
  const {x0,z0,rows}=chunk;
  const pos=[],uv=[],style=[],rgb=[],idx=[];
  for(const b of rows){
    const {top,y,seed,wall,tint}=b,h=top-y;
    const kind=!b.precinct?0:h>=24||b.precinct==='quay'&&h>15?1:
      b.precinct==='cuba'||b.precinct==='manners'||b.precinct==='courtenay'&&seed<.65?2:3;
    const bayPitch=kind===1?2.8:kind===2?3.6:2.75+seed*1.45;
    const floorPitch=kind?3.65:3.0+(seed*13.7%1)*1.15;
    const floors=Math.max(1,Math.round(h/floorPitch));
    // Upper byte of the floor attribute selects the commercial facade.
    // Zero remains reserved for solid trim and roof colours.

    const variant=Math.round(seed*65535);
    const vertex=(x,height,z,u,v,roof)=>{
      const color=roof?tint:wall;
      pos.push(x-x0,height,z-z0);uv.push(u,v);style.push(variant,roof?0:floors+kind*256);
      rgb.push(Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255));
    };
    for(const e of b.edges)spans(b,e,(a,c,lo,hi)=>{
      const n=pos.length/3,bays=Math.max(1,Math.round(e.length/bayPitch));
      const v=(f,H)=>vertex(e.x+e.dx*f,H,e.z+e.dz*f,f*bays,(H-y)*floors/h,0);
      v(a,lo);v(c,lo);v(a,hi);v(c,hi);
      idx.push(n,n+1,n+2,n+2,n+1,n+3);
      if(kind)shopTrim(b,e,a,c,lo,hi,e.front,kind,h/floors,pos,uv,style,rgb,idx,x0,z0);
    });
    roof(b,T,(ring,holes)=>{
      const n=pos.length/3;
      const faces=T.ShapeUtils.triangulateShape(ring,holes);
      for(const p of ring)vertex(b.x+p.x,top,b.z+p.y,0,0,1);
      for(const hole of holes)for(const p of hole)vertex(b.x+p.x,top,b.z+p.y,0,0,1);
      for(const [i,j,k] of faces)idx.push(n+i,n+k,n+j);
    });
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('facade',new T.Uint16BufferAttribute(style,2));
  g.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true));
  g.setIndex(idx);
  return g;
}

export function nzBuildings(T,submit){
  const grid=new Map();
  let seq=0;
  function refresh(dirty){
    for(const chunk of dirty){
      const version=++chunk.version;
      const job=submit?.(chunk);
      if(!job){chunk.replace(geometry(T,chunk));continue}
      job.then(({attributes,index})=>{
        if(version!==chunk.version)return;
        const g=new T.BufferGeometry();
        for(const [key,{array,itemSize,normalized}] of Object.entries(attributes))
          g.setAttribute(key,new T.BufferAttribute(array,itemSize,normalized));
        g.setIndex(new T.BufferAttribute(index,1));
        chunk.replace(g);
      },()=>{
        if(version===chunk.version)chunk.replace(geometry(T,chunk));
      });
    }
  }
  function attach(x0,z0,rows,replace){
    const chunk={x0,z0,rows,replace,seq:seq++,version:0};
    const dirty=new Set([chunk]);
    for(const [order,b] of rows.entries()){
      prepare(b);
      b.chunk=chunk;b.order=order;
      bins(b,k=>{
        let set=grid.get(k);
        if(!set)grid.set(k,set=new Set());
        for(const other of set){
          if(!overlap(b,other)||b.neighbours.has(other))continue;
          b.neighbours.add(other);other.neighbours.add(b);dirty.add(other.chunk);
        }
        set.add(b);
      });
    }
    refresh(dirty);dirty.clear();
    return (discard=false)=>{
      chunk.version++;
      for(const b of rows){
        bins(b,k=>{
          const set=grid.get(k);
          set.delete(b);
          if(!set.size)grid.delete(k);
        });
        for(const other of b.neighbours){
          other.neighbours.delete(b);
          if(other.chunk!==chunk)dirty.add(other.chunk);
        }
      }
      if(!discard)refresh(dirty);
      dirty.clear();
    };
  }
  return {attach};
}
