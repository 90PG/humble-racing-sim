import {readTerrain,surveyPoint} from './sources.mjs';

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
  // Wellington City 2025 has a rectangular nodata area southeast of Koru.
  // Clip at whole tile edges 135 m clear of the closest station. Never
  // interpolate across the survey limit or drape a trail over fake ground.
  const cut=full?{x:160000,z:-20160}:undefined;
  if(full)for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    if(x+i*20<=cut.x||z+j*20<=cut.z)mask[j*cols+i]=255;
  }
  function active(i,j){
    const row=Math.min(rows-2,Math.floor(j/block)),col=Math.min(cols-2,Math.floor(i/block));
    const k=row*cols+col;
    return mask[k]||mask[k+1]||mask[k+cols]||mask[k+cols+1];
  }
  const dem=[];
  for(let j=0;j<h;j++){
    let previous=0;
    for(let i=0;i<w;i++){
      const elev=active(i,j)?Math.round(20*ground(surveyPoint([x+i*step,z+j*step]))):0;
      const delta=elev-previous;
      if(delta>=-127&&delta<=127)dem.push(delta+127);
      else dem.push(255,elev&255,elev>>8);
      previous=elev;
    }
  }
  const terrain={x,z,w,h,step,block,cut,weight:mask.toString('base64'),data:Buffer.from(dem).toString('base64')};
  // A robust 5 m cover height from the same epoch. Median samples reject
  // isolated power lines. This is canopy evidence, not a survey of individual trees.
  const surface=await readTerrain(directory,true);
  const cover=Buffer.alloc(((w-1)/2+1)*((h-1)/2+1));
  let next=0;
  for(let j=0;j<h;j+=2)for(let i=0;i<w;i+=2){
    if(active(i,j)){
      const [e,n]=surveyPoint([x+i*step,z+j*step]);
      const values=[[e,n],[e-1.45,n-1.45],[e+1.45,n-1.45],[e-1.45,n+1.45],[e+1.45,n+1.45]]
        .map(q=>surface(q)-ground(q)).sort((a,b)=>a-b);
      cover[next]=Math.max(0,Math.min(120,Math.round(values[2]*4)));
    }
    next++;
  }
  terrain.cover=cover.toString('base64');
  return {terrain,bounds};
}
