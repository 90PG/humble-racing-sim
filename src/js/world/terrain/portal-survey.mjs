// All windows share one projected, north-aligned grid. Overlapping windows
// differ only in their distance to the nearest edge or missing cell.
export function portalSurvey({step,side,grids,portals,blend}){
  const radius=(side-1)*step/2,span=2*radius,bins=new Map(),anchors=new Map();
  const key=(x,z)=>Math.floor(x/span)*8192+Math.floor(z/span);
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  for(const [x,z,height,slope] of portals)anchors.set(x+','+z,{height,slope});
  for(const [x,z,data,confidence] of grids){
    const grid={x,z,data,confidence};
    for(const dx of [-radius,radius])for(const dz of [-radius,radius]){
      const id=key(x+dx,z+dz);
      if(!bins.has(id))bins.set(id,[]);
      bins.get(id).push(grid);
    }
  }
  function terrain(x,z,base){
    const candidates=bins.get(key(x,z));
    if(!candidates)return base;
    let best=0,height=base;
    for(const grid of candidates){
      const dx=x-grid.x,dz=z-grid.z,edge=radius-Math.max(Math.abs(dx),Math.abs(dz));
      if(edge<=0)continue;
      const t=Math.min(1,edge/(blend||radius*.75));
      let weight=t*t*(3-2*t);
      if(weight<=best)continue;
      const u=(dx+radius)/step,v=(dz+radius)/step;
      const i=Math.floor(u),j=Math.floor(v),p=j*side+i,a=u-i,b=v-j;
      const at=h=>(1-b)*((1-a)*h[p]+a*h[p+1])+b*((1-a)*h[p+side]+a*h[p+side+1]);
      if(grid.confidence)weight*=at(grid.mask??=bytes(grid.confidence))/255;
      if(weight<=best)continue;
      const y=at(grid.heights??=new Int16Array(bytes(grid.data).buffer))*.1;
      if(!Number.isFinite(y))continue;
      best=weight;height=y;
    }
    return base+best*(height-base);
  }
  return {terrain,approach:(x,z)=>anchors.get(x+','+z)};
}
