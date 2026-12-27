import {nzRoadBed} from '../../src/js/world/terrain/nz-road-bed.mjs';

export function extents({x,z,w,h,step,footprint}){
  // Standalone views have one full block of real samples beyond each edge.
  const west=x+20,east=x+(w-1)*step-20,north=z+20,south=z+(h-1)*step-20;
  return {west,north,east,south,footprint,ox:(west+east)/2,oz:(north+south)/2};
}

// A continuous colour field across tile boundaries. Canopy height controls
// the mix of dark bush and lighter ridges. No aerial image is baked in.
function paint(dem,x,y,z,color){
  const cover=dem.cover(x,z)??0;
  const mix=Math.min(1,Math.sqrt(cover*.105));
  const value=.84+.2*(y-80)/360+.052*Math.sin(x*.051+z*.024)+
    .038*Math.sin(x*.125-z*.097)+.07*Math.sin(x*7+z*13);
  color.push(value*(.243-.202*mix),value*(.287-.172*mix),value*(.118-.044*mix));
}

export function landTile(park,ix,iz,detail=true){
  const x0=ix*160,z0=iz*160,cell=detail?2.5:5,div=160/cell,d=div+1;
  const h=new Float32Array(d*d),terrain=park.dem.height;
  const adjust=detail&&park.tile(ix,iz).length;
  for(let j=0;j<d;j++)for(let i=0;i<d;i++){
    const x=x0+i*cell,z=z0+j*cell,y=terrain(x,z);
    if(!Number.isFinite(y))throw Error('Missing elevation at '+[x,z]);
    h[j*d+i]=adjust?park.bedHeight(x,z,y):y;
  }
  let bed=null;
  if(adjust){
    const op=nzRoadBed({x0,z0,cell,div,h,terrain});
    park.bed(ix,iz,op);
    bed=op.finish();
  }
  const pos=[],index=[],color=[];
  function add(x,y,z){
    pos.push(x,y,z);
    paint(park.dem,x+x0,y,z+z0,color);
  }
  for(let j=0;j<d;j++)for(let i=0;i<d;i++)add(i*cell,h[j*d+i],j*cell);
  if(bed)for(const p of bed.extra)add(p.x,p.y,p.z);
  for(let j=0;j<div;j++)for(let i=0;i<div;i++){
    const a=j*d+i,b=a+d;
    const u=bed?.spans.get(a*2),v=bed?.spans.get(a*2+1);
    if(u)index.push(...u);else index.push(a,b,a+1);
    if(v)index.push(...v);else index.push(b,b+1,a+1);
  }
  if(bed)for(let i=0;i<bed.sides.length;i+=12){
    const k=pos.length/3;
    for(let l=i;l<i+12;l+=3){
      pos.push(bed.sides[l]-x0,bed.sides[l+1],bed.sides[l+2]-z0);
      color.push(.19,.126,.072);
    }
    index.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  return {pos,index,color,x0,z0};
}

export function* tiles(bounds){
  if(bounds.footprint){
    for(const key of bounds.footprint)yield key.split(',').map(Number);
    return;
  }
  for(let ix=bounds.west/160;ix<bounds.east/160;ix++){
    for(let iz=bounds.north/160;iz<bounds.south/160;iz++){
      yield [ix,iz];
    }
  }
}
