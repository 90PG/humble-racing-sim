// Sparse, world-aligned DEM overrides, independent of road and building packs.
const key=(i,j)=>i*32768+j;
const smooth=t=>t*t*(3-2*t);
const missing=-32768;
// Repeated samples, small signed deltas and absolute 16-bit exceptions.
export function unpackLandmarkGrid(text,out){
  const raw=atob(text);
  let n=0,y=0;
  for(let i=0;i<raw.length;){
    const code=raw.charCodeAt(i++);
    if(code<128){
      out.fill(y,n,n+code+1);
      n+=code+1;
    }else{
      if(code===255){
        if(i+2>raw.length)throw Error('Truncated landmark height');
        y=(raw.charCodeAt(i++)|raw.charCodeAt(i++)<<8)<<16>>16;
      }else y+=code-191;
      out[n++]=y;
    }
  }
  if(n!==out.length)throw Error('Invalid landmark grid length');
  return out;
}
function sample(grid,width,u,v){
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,p=j*width+i;
  const h=grid[p],x=grid[p+1],z=grid[p+width],q=grid[p+width+1];
  if(h===missing||x===missing||z===missing||q===missing)return NaN;
  return (h*(1-a)+x*a)*(1-b)+(z*(1-a)+q*a)*b;
}

export function nzLandmarkTerrain(grids,tile=160){
  const bins=new Map(),fine=new Set(),coasts=[];
  function index(site,left,top,right,bottom,close){
    for(let i=Math.floor(left/tile);i<Math.ceil(right/tile);i++){
      for(let j=Math.floor(top/tile);j<Math.ceil(bottom/tile);j++){
        const id=key(i,j);
        if(close)fine.add(id);
        if(!bins.has(id))bins.set(id,[]);
        if(!bins.get(id).includes(site))bins.get(id).push(site);
      }
    }
  }
  for(const data of grids){
    const site={...data};
    if(site.offshore){
      const [x,z,nx,nz]=site.offshore;
      coasts.push(site);
      index(site,x,z,x+(nx-1)*20,z+(nz-1)*20,false);
    }
    index(site,...site.bounds,true);
  }
  function terrain(x,z,base){
    const nearby=bins.get(key(Math.floor(x/tile),Math.floor(z/tile)));
    if(!nearby)return base;
    let weight=0,height=base;
    for(const site of nearby){
      const [l,t,r,b]=site.bounds;
      const edge=Math.min(x-l,r-x,z-t,b-z);
      if(site.offshore){
        const [x0,z0,nx,nz,mask]=site.offshore;
        const u=(x-x0)/20,v=(z-z0)/20;
        if(u>=0&&u<nx-1&&v>=0&&v<nz-1){
          const sea=sample(site.mask??=unpackLandmarkGrid(mask,new Uint8Array(nx*nz)),nx,u,v)/255;
          base+=Math.min(0,-1.2-base)*sea;
        }
      }
      if(edge<=0)continue;
      // All overlapping surveys share a sampling lattice. Blend against
      // the base just once, using the most interior valid observation.
      const w=smooth(Math.min(1,edge/site.blend));
      if(w<=weight)continue;
      const h=sample(site.heights??=unpackLandmarkGrid(site.data,new Int16Array(site.nx*site.nz)),site.nx,
        (x-l)/site.step,(z-t)/site.step);
      if(!Number.isFinite(h))continue;
      height=h*.1;weight=w;
      if(site.pad){
        const [inner,outer,level]=site.pad;
        const u=Math.min(1,Math.max(0,(Math.hypot(x-site.x,z-site.z)-inner)/(outer-inner)));
        height=level+(height-level)*smooth(u);
      }
    }
    return base+(height-base)*weight;
  }
  // Apply a small tower foundation after verge grading. Do not feed the
  // pad back into the road elevation or move any pavement controls.
  function foundation(x,z,height,roadDistance){
    if(roadDistance<=1.1)return height;
    const nearby=bins.get(key(Math.floor(x/tile),Math.floor(z/tile)));
    if(!nearby)return height;
    for(const site of nearby){
      if(!site.footing)continue;
      const distance=Math.hypot(x-site.x,z-site.z)-site.footing;
      if(distance>=7.5)continue;
      const level=site.level??=terrain(site.x,site.z,height);
      const weight=smooth(Math.min(1,(roadDistance-1.1)/2))*
        smooth(Math.min(1,(7.5-distance)/5));
      return height+(level-height)*weight;
    }
    return height;
  }
  // The terrain under a building can fall several metres across its footprint.
  // Extend just the base of each upright solid before it enters the mesh cache.
  // Model rotation is already baked into NZ parts, but Wellington uses mesh yaw.
  function support(parts,x,z,level,yaw=0){
    const nearby=bins.get(key(Math.floor(x/tile),Math.floor(z/tile)));
    const site=nearby?.find(s=>!s.offshore&&Math.hypot(s.x-x,s.z-z)<.1);
    if(!site)return;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const [geo,,matrix] of parts){
      if(geo.type!=='BoxGeometry'&&geo.type!=='CylinderGeometry')continue;
      const p=geo.getAttribute('position'),m=matrix.elements;
      let bottom=Infinity;
      for(let i=0;i<p.count;i++)bottom=Math.min(bottom,p.getY(i)+m[13]);
      if(Math.abs(bottom)>.001)continue;
      const base=i=>Math.abs(p.getY(i)+m[13]-bottom)<.001;
      let low=level;
      const idx=geo.index?.array;
      for(let k=0;k<(idx?.length??p.count);k+=3){
        for(let j=0;j<3;j++){
          const a=k+j,b=k+(j+1)%3,i=idx?idx[a]:a,q=idx?idx[b]:b;
          if(!base(i)||!base(q))continue;
          const u=m[12]+p.getX(i),v=m[14]+p.getZ(i);
          const dx=p.getX(q)-p.getX(i),dz=p.getZ(q)-p.getZ(i);
          const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/site.step));
          for(let t=0;t<=steps;t++){
            const du=u+dx*t/steps,dv=v+dz*t/steps;
            low=Math.min(low,terrain(x+c*du+s*dv,z+c*dv-s*du,level));
          }
        }
      }
      // Allow half a terrain cell for triangle interpolation and verge cuts.
      const y=low-level-site.step/2-m[13];
      for(let i=0;i<p.count;i++)if(base(i))p.setY(i,y);
    }
  }
  // A coastal landmark can be visible from its car park beyond the
  // quality-dependent road window. Keep the summit and its neighbours.
  function want(cx,cz,add){
    for(const site of coasts){
      if((site.x-cx)**2+(site.z-cz)**2>900**2)continue;
      const i=Math.floor(site.x/tile),j=Math.floor(site.z/tile);
      for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)add(u,v);
      // Keep a continuous sight line across a long headland on low quality.
      // Only request extra tiles inside a surveyed landmark footprint.
      const steps=Math.ceil(Math.hypot(site.x-cx,site.z-cz)/(tile/4));
      for(let k=1;k<steps;k++){
        const u=Math.floor((cx+(site.x-cx)*k/steps)/tile);
        const v=Math.floor((cz+(site.z-cz)*k/steps)/tile);
        if(fine.has(key(u,v)))add(u,v);
      }
    }
  }
  return {terrain,foundation,support,want,coasts,fine:(i,j)=>fine.has(key(i,j))};
}
