import {readTerrain,surveyPoint} from './sources.mjs';

// Outside the trail corridors most elevation deltas and canopy cells are
// constant. Escape byte 255 as a run too so literal bytes remain unambiguous.
function encodeGrid(bytes){
  const packed=[];
  for(let i=0;i<bytes.length;){
    const v=bytes[i];
    let n=1;
    while(n<255&&bytes[i+n]===v)n++;
    if(v===255||n>=4)packed.push(255,n,v);
    else for(let j=0;j<n;j++)packed.push(v);
    i+=n;
  }
  return Buffer.from(packed).toString('base64');
}

// Resample the 1 m survey onto the engine's fine tile lattice. Limit the
// correction to a corridor around the park. The outer 60 m fades out into
// the normal country terrain so no rectangular edge can appear in Karori.
export async function packTerrain(ground,directory,samples,full=false){
  const step=2.5,block=8;
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];
  for(const p of samples){
    bounds[0]=Math.min(bounds[0],p.x/100);bounds[1]=Math.min(bounds[1],p.z/100);
    bounds[2]=Math.max(bounds[2],p.x/100);bounds[3]=Math.max(bounds[3],p.z/100);
  }
  const [x,z,right,bottom]=bounds.map((v,i)=>{
    if(full)return i<2?Math.floor((v-50)/160)*160-20:Math.ceil((v+50)/160)*160+20;
    return (i<2?Math.floor((v-120)/20):Math.ceil((v+120)/20))*20;
  });
  const w=1+(right-x)/step,h=1+(bottom-z)/step;
  const cols=(w-1)/block+1,rows=(h-1)/block+1;
  const mask=Buffer.alloc(cols*rows);
  if(!full)for(const p of samples){
    const u=(p.x/100-x)/20,v=(p.z/100-z)/20;
    for(let j=Math.floor(v)-4;j<=Math.ceil(v)+4;j++)for(let i=Math.floor(u)-4;i<=Math.ceil(u)+4;i++){
      const d=Math.hypot(i-u,j-v)*20,k=j*cols+i;
      mask[k]=Math.max(mask[k],Math.min(255,Math.round((90-d)*255/60)));
    }
  }
  // Standalone models include a one-tile landscape margin around each
  // occupied tile, without pulling in the entire city between the ridges.
  const footprint=full?new Set():null;
  if(full)for(const p of samples){
    const ix=Math.floor(p.x/16000),iz=Math.floor(p.z/16000);
    for(let u=ix-1;u<=ix+1;u++)for(let v=iz-1;v<=iz+1;v++){
      const i=(u*160-x)/20,j=(v*160-z)/20,key=u+','+v;
      if(i<1||j<1||i+8>=cols-1||j+8>=rows-1||footprint.has(key))continue;
      footprint.add(key);
      for(let k=j;k<=j+8;k++)mask.fill(255,k*cols+i,k*cols+i+9);
    }
  }
  // Store only occupied 20 m cells. Each has a one-sample shared edge so
  // bilinear queries never need a neighbouring cell or a city-sized array.
  const cells=[];
  for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const k=j*cols+i;
    if(mask[k]||mask[k+1]||mask[k+cols]||mask[k+cols+1])cells.push([x+i*20,z+j*20]);
  }
  const dem=Buffer.alloc(cells.length*(block+1)**2*3);
  let offset=0;
  for(const [x0,z0] of cells)for(let j=0;j<=block;j++){
    let previous=0;
    for(let i=0;i<=block;i++){
      const elev=Math.round(20*ground(surveyPoint([x0+i*step,z0+j*step]),true));
      const delta=elev-previous;
      if(delta>=-127&&delta<=127)dem[offset++]=delta+127;
      else {dem[offset++]=255;dem[offset++]=elev&255;dem[offset++]=elev>>8}
      previous=elev;
    }
  }
  const terrain={x,z,w,h,step,block,weight:mask.toString('base64'),footprint:full?[...footprint]:undefined,
    sparse:true,rle:true,data:encodeGrid(dem.subarray(0,offset))};
  const surface=await readTerrain(directory,true,true);
  const cover=Buffer.alloc(cells.length*(block/2+1)**2);
  let next=0;
  for(const [x0,z0] of cells)for(let j=0;j<=block;j+=2)for(let i=0;i<=block;i+=2){
    const [e,n]=surveyPoint([x0+i*step,z0+j*step]);
    const values=[[e,n],[e-1.45,n-1.45],[e+1.45,n-1.45],[e-1.45,n+1.45],[e+1.45,n+1.45]]
      .map(q=>surface(q,true)-ground(q,true)).sort((a,b)=>a-b);
    cover[next++]=Math.max(0,Math.min(120,Math.round(values[2]*4)));
  }
  terrain.cover=encodeGrid(cover);
  return {terrain,bounds};
}
