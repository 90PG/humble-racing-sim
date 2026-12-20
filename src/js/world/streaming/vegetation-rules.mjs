export function polygonClearance(x,z,rings,cx=0,cz=0){
  let inside=false,best=Infinity;
  for(const ring of rings){
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const ax=cx+ring[i],az=cz+ring[i+1],bx=cx+ring[j],bz=cz+ring[j+1];
      const dx=bx-ax,dz=bz-az,length=dx*dx+dz*dz;
      const t=length?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/length)):0;
      const ex=ax+dx*t-x,ez=az+dz*t-z;
      best=Math.min(best,ex*ex+ez*ez);
      if((az>z)!==(bz>z)&&x<ax+dx*(z-az)/(bz-az))inside=!inside;
    }
  }
  return (inside?-1:1)*Math.sqrt(best);
}

export function insideRotatedBox(x,z,box,margin=0){
  const [bx,bz,w,d,,angle=0]=box,c=Math.cos(angle),s=Math.sin(angle),dx=x-bx,dz=z-bz;
  return Math.abs(dx*c-dz*s)<=w*.5+margin&&Math.abs(dx*s+dz*c)<=d*.5+margin;
}

export function landTreeDensity(id,edge,clump){
  const base=id===1?.68:id===3?.34:id===8?.16:0;
  if(!base)return 0;
  const t=Math.max(0,Math.min(1,edge/18)),fringe=.4+.6*t*t*(3-2*t);
  return base*fringe*(id===3?1:.65+.7*clump);
}
