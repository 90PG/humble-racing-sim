// Registry outlines are disjoint exterior rings in the game's metre grid.
// The bounding box alone can reach far across a bay or a neighbouring region.
export function regionDistance(rings,x,z){
  let best=Infinity;
  for(const ring of rings){
    let inside=false;
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
      const ax=ring[j],az=ring[j+1],dx=ring[i]-ax,dz=ring[i+1]-az;
      if((az>z)!==(ring[i+1]>z)&&x<ax+dx*(z-az)/dz)inside=!inside;
      const px=x-ax,pz=z-az;
      const t=Math.max(0,Math.min(1,(px*dx+pz*dz)/(dx*dx+dz*dz||1)));
      best=Math.min(best,(px-t*dx)**2+(pz-t*dz)**2);
    }
    if(inside)return 0;
  }
  return Math.sqrt(best);
}
