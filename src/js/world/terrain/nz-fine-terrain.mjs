// Optional 1 m LINZ terrain in the same x/z frame as the driving window.
// Neighbouring blocks share their border and 32 metres of context. A block
// can therefore be added or removed without creating a vertical step.
export const CORE=512, BORDER=32, SIZE=CORE+2*BORDER+1, VOID=-32768;
export const fineName=(i,j)=>'nz-fine-'+(4096+i)+'-'+(4096+j);
const smooth=t=>t*t*(3-2*t);
const key=(i,j)=>i*16384+j;

export function fineBlock(i,j,buffer){
  const header=new DataView(buffer);
  if(buffer.byteLength!==16+2*SIZE*SIZE||header.getUint32(0)!==0x4e5a4631||
     header.getInt32(4,true)!==i||header.getInt32(8,true)!==j||header.getUint32(12,true)!==SIZE)
    throw new Error('Invalid NZF1 block '+fineName(i,j));
  const grid=new Int16Array(buffer,16);
  // A hole must taper on both sides even inside an otherwise complete tile.
  const fade=new Uint8Array(grid.length);
  for(let n=0;n<grid.length;n++)if(grid[n]!==VOID)
    fade[n]=Math.min(BORDER+1,n%SIZE+1,1+(fade[n-SIZE]||0),1+(fade[n-1]||0));
  for(let n=grid.length-1;n>=0;n--)if(fade[n])
    fade[n]=Math.min(fade[n],SIZE-n%SIZE,1+(fade[n+SIZE]||0),1+(fade[n+1]||0));
  return {grid,fade,x:i*CORE-BORDER,z:j*CORE-BORDER};
}

export function fineSample(tiles,x,z,base){
  // Two neighbouring blocks may have been published from different
  // revisions. Blend their overlapping halos, even at a shared core edge.
  let best=0,total=0,sum=0;
  for(let i=Math.floor((x-BORDER)/CORE);i<=Math.floor((x+BORDER)/CORE);i++){
    for(let j=Math.floor((z-BORDER)/CORE);j<=Math.floor((z+BORDER)/CORE);j++){
      const tile=tiles.get(key(i,j));
      if(!tile)continue;
      const u=x-tile.x,v=z-tile.z,a=Math.floor(u),b=Math.floor(v);
      if(a<0||b<0||a>=SIZE-1||b>=SIZE-1)continue;
      const p=a+b*SIZE,q=p+SIZE,f=u-a,g=v-b,{grid,fade}=tile;
      if(!fade[p]||!fade[p+1]||!fade[q]||!fade[q+1])continue;
      const at=r=>(1-g)*((1-f)*r[p]+f*r[p+1])+g*((1-f)*r[q]+f*r[q+1]);
      const weight=smooth(Math.min(1,(at(fade)-1)/BORDER));
      if(!weight)continue;
      sum+=weight*(1000+at(grid)*.1);
      total+=weight;
      best=Math.max(best,weight);
    }
  }
  return total?base+(sum/total-base)*best:base;
}

export function localTerrain(coarse,manifest,read){
  const available=new Map();
  for(const [name,url] of Object.entries(manifest||{})){
    const m=/^nz-fine-(\d+)-(\d+)$/.exec(name);
    if(m&&typeof url==='string')available.set(key(+m[1]-4096,+m[2]-4096),url);
  }
  if(!available.size)return coarse;
  const cache=new Map(),pending=new Map();
  function load(i,j,url){
    const id=key(i,j);
    if(cache.has(id)){
      const tile=cache.get(id);
      cache.delete(id);cache.set(id,tile);
      return Promise.resolve(tile);
    }
    if(pending.has(id))return pending.get(id);
    const job=Promise.resolve().then(()=>read(url)).then(bytes=>{
      const tile=fineBlock(i,j,bytes);
      cache.set(id,tile);
      if(cache.size>36)cache.delete(cache.keys().next().value);
      return tile;
    }).catch(error=>{
      console.warn('NZ 1 m DEM',fineName(i,j),error);
      return null;
    }).finally(()=>pending.delete(id));
    pending.set(id,job);
    return job;
  }
  async function prepare(x,z){
    const tiles=new Map(),tasks=[],radius=3200+BORDER;
    for(let i=Math.floor((x-radius)/CORE);i<=Math.floor((x+radius)/CORE);i++){
      for(let j=Math.floor((z-radius)/CORE);j<=Math.floor((z+radius)/CORE);j++){
        const id=key(i,j),url=available.get(id);
        if(!url)continue;
        const dx=Math.max(i*CORE-x,x-(i+1)*CORE,0),dz=Math.max(j*CORE-z,z-(j+1)*CORE,0);
        if(dx*dx+dz*dz<=(3200+BORDER*Math.SQRT2)**2)tasks.push(load(i,j,url).then(t=>[id,t]));
      }
    }
    const [surface,...results]=await Promise.all([coarse.prepare(x,z),...tasks]);
    // Use scan order for the published keys regardless of network timing.
    for(const [id,tile] of results)if(tile)tiles.set(id,tile);
    if(!tiles.size)return surface;
    return {...surface,keys:surface.keys.concat([...tiles.keys()].map(id=>available.get(id))),
      sample(px,pz,base){
        const y=surface.sample(px,pz,base);
        const d2=(px-x)**2+(pz-z)**2;
        if(d2>=3200**2)return y;
        const h=fineSample(tiles,px,pz,y);
        return d2<2400**2?h:y+(h-y)*smooth((3200-Math.sqrt(d2))/800);
      }};
  }
  return {...coarse,prepare};
}
