import ClipperLib from 'clipper-lib';

const {Clipper,ClipperOffset,ClipType,PolyType,PolyFillType,JoinType,EndType}=ClipperLib;
const scale=100;
const point=(x,z)=>({X:Math.round(x*scale),Y:Math.round(z*scale)});

// SKPV channel widths are encoded in half-metres. Index the full width
// across tile boundaries, including segments with neither endpoint nearby.
export function channelIndex(lines,size,key){
  const bins=new Map();
  for(const [type,width,p] of lines){
    if(type||!width)continue;
    const radius=width*.25;
    for(let i=0;i+3<p.length;i+=2){
      const x=p[i],z=p[i+1],u=p[i+2],v=p[i+3];
      if(x===u&&z===v)continue;
      const line={x,z,u,v,radius};
      for(let a=Math.floor((Math.min(x,u)-radius)/size);a<=Math.floor((Math.max(x,u)+radius)/size);a++){
        for(let b=Math.floor((Math.min(z,v)-radius)/size);b<=Math.floor((Math.max(z,v)+radius)/size);b++){
          const bin=key(a,b);
          if(!bins.has(bin))bins.set(bin,[]);
          bins.get(bin).push(line);
        }
      }
    }
  }
  return bins;
}

function clip(paths,masks,mode){
  if(!paths.length)return [];
  const engine=new Clipper(),out=[],fill=PolyFillType.pftNonZero;
  engine.StrictlySimple=true;
  engine.AddPaths(paths,PolyType.ptSubject,true);
  if(masks.length)engine.AddPaths(masks,PolyType.ptClip,true);
  engine.Execute(mode,out,fill,fill);
  return out;
}

// Keep shared knots, round bends and confluences in a single layer. A
// surveyed water polygon owns its entire outline, including dry islands.
export function waterMask(tile,faces,lines,roads){
  const {x0,z0,cell,div}=tile,size=cell*div;
  const rect=[[point(0,0),point(size,0),point(size,size),point(0,size)]];
  const ring=(p,outer=true)=>{
    const path=[];
    for(let i=0;i<p.length;i+=2)path.push(point(p[i]-x0,p[i+1]-z0));
    if(Clipper.Orientation(path)!==outer)path.reverse();
    return path;
  };
  const areas=[],banks=[],buffers=new Map();
  for(const face of faces){
    const outer=ring(face[1]);
    areas.push(outer);banks.push(outer);
    for(let k=2;k<face.length;k++)areas.push(ring(face[k],false));
  }
  for(const {x,z,u,v,radius} of lines){
    if(!buffers.has(radius))buffers.set(radius,new ClipperOffset(2,.06*scale));
    buffers.get(radius).AddPath([point(x-x0,z-z0),point(u-x0,v-z0)],JoinType.jtRound,EndType.etOpenRound);
  }
  const channels=[];
  for(const [r,buffer] of buffers){
    const paths=[];
    buffer.Execute(paths,r*scale);
    channels.push(...paths);
  }
  const strips=clip(channels,rect,ClipType.ctIntersection);
  const shapes=clip(areas,rect,ClipType.ctIntersection);
  const masks=roads.map(p=>ring(p));
  return [clip(shapes,masks,ClipType.ctDifference),
    clip(strips,banks.concat(masks),ClipType.ctDifference)];
}

// A stream centreline often runs along the side of a coarse DEM valley.
// Sample the low bank along the channel, shared by all neighbouring tiles.
// The cap hides the uphill part of the estimated strip behind the bank.
function bankProfile(line,ground){
  const {x,z,u,v,radius}=line,dx=u-x,dz=v-z,d=Math.hypot(dx,dz);
  const n=Math.ceil(d/4),rx=dz/d*radius*.8,rz=-dx/d*radius*.8;
  const levels=[];
  for(let i=0;i<=n;i++){
    const px=x+dx*i/n,pz=z+dz*i/n;
    levels.push(Math.min(ground(px,pz),ground(px+rx,pz+rz),ground(px-rx,pz-rz))+.14);
  }
  return (px,pz)=>{
    const t=Math.max(0,Math.min(1,((px-x)*dx+(pz-z)*dz)/(d*d)));
    const distance=Math.hypot(px-x-t*dx,pz-z-t*dz);
    if(distance>radius+.05)return Infinity;
    const i=Math.min(n-1,Math.floor(t*n));
    return levels[i]+(t*n-i)*(levels[i+1]-levels[i]);
  };
}

// Clip to each actual terrain triangle, never interpolate across a road cut,
// a tunnel opening, or the diagonal between the two sides of a valley.
function slice(poly,axis,bound,sign){
  const out=[];
  if(!poly.length)return out;
  const value=p=>(axis===2?p[0]+p[1]:p[axis])-bound;
  let a=poly.at(-1),da=value(a)*sign;
  for(const b of poly){
    const db=value(b)*sign;
    if(da*db<0){
      const t=da/(da-db);
      out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
    }
    if(db>=0)out.push(b);
    a=b;da=db;
  }
  return out;
}

export function waterSurface(tile,faces,lines,roads,T,ground,mask){
  const [areas,streams]=mask??waterMask(tile,faces,lines,roads);
  if(!areas.length&&!streams.length)return null;
  const {cell,div,h,openings}=tile,stride=div+1,vertices=[];
  const profiles=streams.length?lines.map(line=>line.profile??=bankProfile(line,ground)):[];
  let channel=false;
  function emit(poly,a,x,z,upper){
    if(poly.length<3||(openings?.[a]&(upper?2:1)))return;
    const b=a+stride;
    const level=([px,pz])=>{
      const u=px-x,v=pz-z;
      const bed=upper?h[b]*(1-u)+h[a+1]*(1-v)+h[b+1]*(u+v-1)
        :h[a]*(1-u-v)+h[a+1]*u+h[b]*v;
      let y=bed+.045;
      if(channel)for(const profile of profiles)y=Math.min(y,profile(tile.x0+px*cell,tile.z0+pz*cell));
      return [px*cell,y,pz*cell];
    };
    const first=level(poly[0]);
    let last=level(poly[1]);
    for(let i=2;i<poly.length;i++){
      const p=level(poly[i]);
      const area=(last[0]-first[0])*(p[2]-first[2])-(last[2]-first[2])*(p[0]-first[0]);
      if(Math.abs(area)>1e-6)vertices.push(...first,...(area>0?p:last),...(area>0?last:p));
      last=p;
    }
  }
  const vectors=path=>path.map(p=>new T.Vector2(p.X/scale/cell,p.Y/scale/cell));
  for(const paths of [areas,streams]){
    channel=paths===streams;
    const holes=paths.filter(p=>!Clipper.Orientation(p));
    for(const path of paths){
      if(!Clipper.Orientation(path))continue;
      const outer=vectors(path),inner=holes.filter(h=>Clipper.PointInPolygon(h[0],path)===1).map(vectors);
      const indices=T.ShapeUtils.triangulateShape(outer,inner);
      const points=outer.concat(...inner).map(p=>[p.x,p.y]);
      for(const tri of indices){
        const polygon=tri.map(i=>points[i]);
        const rows=polygon.map(p=>p[1]);
        for(let z=Math.floor(Math.min(...rows));z<Math.max(...rows)&&z<div;z++){
          const strip=slice(slice(polygon,1,z,1),1,z+1,-1);
          if(strip.length<3)continue;
          const columns=strip.map(p=>p[0]);
          for(let x=Math.floor(Math.min(...columns));x<Math.max(...columns)&&x<div;x++){
            const square=slice(slice(strip,0,x,1),0,x+1,-1),a=z*stride+x;
            emit(slice(square,2,x+z+1,-1),a,x,z,false);
            emit(slice(square,2,x+z+1,1),a,x,z,true);
          }
        }
      }
    }
  }
  return vertices.length?new Float32Array(vertices):null;
}
