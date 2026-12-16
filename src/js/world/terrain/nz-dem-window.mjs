import {BLOCK,DEM_STEP,MISSING,demBlocks,gridPoint} from './nz-dem-grid.mjs';

const RADIUS=3200,INNER=2400,MOVE=1250,FADE=24;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);

// Copy actual source cells, including the short border blocks. Neighbours
// share the same bilinear footprint, also across Topo50 sheet boundaries.
export function demRaster(u,v,blocks,half,fade){
  const left=Math.floor(u)-half,top=Math.floor(v)-half,size=half*2+1;
  const pixels=new Int16Array(size*size).fill(MISSING);
  for(const b of blocks){
    const dx=b.u-left,dy=b.v-top,x0=Math.max(0,-dx),x1=Math.min(b.width,size-dx);
    if(x0>=x1)continue;
    for(let y=Math.max(0,-dy);y<Math.min(b.height,size-dy);y++){
      const row=b.data.subarray(y*BLOCK+x0,y*BLOCK+x1),offset=(dy+y)*size+dx+x0;
      if(!b.overlay)pixels.set(row,offset);
      else for(let i=0;i<row.length;i++)if(row[i]!==MISSING)pixels[offset+i]=row[i];
    }
  }
  // Distance to the nearest hole. Fade only beside genuine gaps or the
  // outside of this window. Never interpolate -32768 into valid ground.
  const distance=new Uint8Array(pixels.length);
  for(let i=size+1;i<pixels.length-size;i++)if(i%size&&i%size!==size-1&&pixels[i]!==MISSING)
    distance[i]=Math.min(fade+1,distance[i-1]+1,distance[i-size]+1);
  for(let i=pixels.length-size-1;i>=size;i--)if(distance[i])
    distance[i]=Math.min(distance[i],distance[i+1]+1,distance[i+size]+1);
  return {left,top,size,pixels,distance};
}

export function demLookup(x,z,project,raster,scale,radius,inner,fade){
  const {left,top,size,pixels,distance}=raster;
  // Project a small world-aligned lattice once, keeping trigonometry out of
  // the road build and the terrain vertex loop.
  const step=512,ax=Math.floor((x-radius)/step)*step,az=Math.floor((z-radius)/step)*step;
  const count=Math.ceil(radius*2/step)+2;
  const U=new Float64Array(count*count),V=new Float64Array(count*count);
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
    const [a,b]=gridPoint(...project(ax+i*step,az+j*step));
    U[j*count+i]=a*scale-left-.5;V[j*count+i]=b*scale-top-.5;
  }
  function sample(px,pz,base){
    const r2=(px-x)**2+(pz-z)**2;
    if(r2>=radius*radius)return base;
    const gx=(px-ax)/step,gz=(pz-az)/step,i=Math.floor(gx),j=Math.floor(gz);
    const k=i+j*count,f=gx-i,g=gz-j;
    const a=mix(mix(U[k],U[k+1],f),mix(U[k+count],U[k+count+1],f),g);
    const b=mix(mix(V[k],V[k+1],f),mix(V[k+count],V[k+count+1],f),g);
    if(a<0||b<0||a>=size-1||b>=size-1)return base;
    const l=Math.floor(a),m=Math.floor(b),p=l+m*size;
    const edge=mix(mix(distance[p],distance[p+1],a-l),mix(distance[p+size],distance[p+size+1],a-l),b-m);
    if(edge<=1||!distance[p]||!distance[p+1]||!distance[p+size]||!distance[p+size+1])return base;
    const h=1000+.1*mix(mix(pixels[p],pixels[p+1],a-l),mix(pixels[p+size],pixels[p+size+1],a-l),b-m);
    const t=r2<=inner*inner?1:(radius-Math.sqrt(r2))/(radius-inner);
    return mix(base,h,smooth(t)*smooth((edge-1)/fade));
  }
  return sample;
}

export function demSurface(x,z,project,blocks){
  const raster=demRaster(...gridPoint(...project(x,z)),blocks,Math.ceil(RADIUS*1.02/DEM_STEP)+2,FADE);
  const sample=demLookup(x,z,project,raster,1,RADIUS,INNER,FADE);
  return {x,z,sample,keys:blocks.map(b=>b.key)};
}

// Loads produce immutable, detached snapshots. A cancelled teleport can warm
// the cache, but only the matching road build may publish its snapshot.
export function nzDemWindow(index,project,load,now=Date.now){
  const cache=new Map(),pending=new Map(),retry=new Map();
  function get(block){
    const {key,sheet}=block;
    if(cache.has(key)){
      const cached=cache.get(key);
      cache.delete(key);cache.set(key,cached);return cached;
    }
    if(pending.has(key))return pending.get(key);
    if(retry.get(key)>now())return null;
    const job=Promise.resolve().then(()=>load(block,index[sheet])).then(data=>{
      if(!(data instanceof Int16Array)||data.length!==BLOCK*BLOCK)throw Error('Invalid elevation block '+key);
      cache.set(key,data);
      if(cache.size>24)cache.delete(cache.keys().next().value);
      retry.delete(key);
      return data;
    }).catch(e=>{
      retry.set(key,now()+60000);
      console.warn('NZ DEM',key,e.message);
      return null;
    }).finally(()=>pending.delete(key));
    pending.set(key,job);
    return job;
  }
  async function prepare(x,z){
    const [u,v]=gridPoint(...project(x,z));
    const blocks=demBlocks(u,v,RADIUS*1.02+16).filter(b=>index[b.sheet]?.tiles[b.index]);
    blocks.sort((a,b)=>Math.hypot(a.u+a.width/2-u,a.v+a.height/2-v)-Math.hypot(b.u+b.width/2-u,b.v+b.height/2-v));
    const loaded=await Promise.all(blocks.map(async b=>({...b,data:await get(b)})));
    const ready=loaded.filter(b=>b.data);
    const surface=ready.length?demSurface(x,z,project,ready):{x,z,keys:[],sample:(_x,_z,base)=>base};
    // Moving to an overlapping window must not postpone a missed tile's
    // retry. A concurrent load may already have removed its deadline.
    surface.retryAt=Infinity;
    for(const b of loaded)if(!b.data)
      surface.retryAt=Math.min(surface.retryAt,retry.get(b.key)??now());
    return surface;
  }
  return {prepare,moved:(surface,x,z)=>!surface||Math.hypot(surface.x-x,surface.z-z)>MOVE||surface.retryAt<=now()};
}
