// National game coordinates are east, down-map south. LINZ and WCC are NZTM.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fromFile} from 'geotiff';
import proj4 from 'proj4';

const nztm='+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m';
const world=proj4(nztm,'+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m');
export const wgs=proj4('WGS84',nztm);
export const gamePoint=xy=>{const [x,n]=world.forward(xy);return [x,-n]};
export const surveyPoint=([x,z])=>world.inverse([x,-z]);
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
export const length=points=>points.slice(1).reduce((sum,p,i)=>sum+distance(points[i],p),0);
export const read=file=>JSON.parse(fs.readFileSync('reference/makara-peak/'+file,'utf8'));
const digest=path=>createHash('sha256').update(fs.readFileSync(path)).digest('hex');
export function sources(){
  if(digest('reference/makara-peak/wcc-tracks.json')!=='6c28b123ea4014053e3780bd071686c1b728ae497fb5e6d38310cf4afde3198f')
    throw Error('Review source part numbers and station indices before replacing the WCC snapshot.');
  const {features,spatialReference}=read('wcc-tracks.json');
  if(spatialReference.wkid!==2193)throw Error('Expected NZTM2000');
  const council=new Map(features.map(f=>[f.attributes.OBJECTID,f]));
  const osm=Object.fromEntries(Object.entries(read('osm.json').ways).map(([id,g])=>[id,g.map(q=>wgs.forward(q))]));
  return {council,osm};
}

// Pixel-centred bilinear interpolation, including samples on the sheet seam.
export async function readTerrain(directory,surface=false){
  const tiles=[];
  const hashes=surface?[
    ['0203','beed559489fe9bfa0230ba510037aa33dd83efae5fce25b5401e8edc398ecb9a'],
    ['0303','32998b43da5a06e2fb4e5d6c290523b324513777dc0aec4c9729a0418ca74703']
  ]:[
    ['0203','cdcfe0630b42720f4d1f3a12231c54ccc74341c42569410acce999bb4aede8c1'],
    ['0303','9cda7644276a20bad91f7e7ea4dd147561d56106640482f4771df4e19b2748de']
  ];
  for(const [sheet,hash] of hashes){
    const path=directory+(surface?'/dsm_':'/')+'BQ31_10000_'+sheet+'.tiff';
    if(digest(path)!==hash)throw Error('Check LINZ Wellington City 2025 sheet '+path);
    const file=await fromFile(path);
    try{
      const image=await file.getImage(),[x,n]=image.getOrigin();
      const [h]=await image.readRasters();
      tiles.push({x,n,h,w:image.getWidth(),rows:image.getHeight()});
    }finally{await file.close()}
  }
  function value(x,n){
    for(const t of tiles){
      const u=x-t.x,v=t.n-n-1;
      if(u>=0&&u<t.w&&v>=0&&v<t.rows){
        const y=t.h[v*t.w+u];
        if(y>0&&y<500)return y;
      }
    }
    throw Error('Missing ground at '+[x,n]);
  }
  return ([x,n])=>{
    const a=Math.floor(x-.5),b=Math.floor(n-.5),u=x-.5-a,v=n-.5-b;
    return ((1-u)*value(a,b)+u*value(a+1,b))*(1-v)+
           ((1-u)*value(a,b+1)+u*value(a+1,b+1))*v;
  };
}
