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
export async function readTerrain(directory,surface=false,regional=false){
  const tiles=[];
  const hashes=surface?[
    ['0104','b11c16634e3be3bfb8ffa0120db79e82514b41dcbb4e9db45ef64c2d45ec68cb'],
    ['0204','e0c7b916477d321171e998744d41d836df5855ad59a6cd65dd72db9419793416'],
    ['0304','76b8a56043917e51210c9d7ca81f610e8d8ae33b6e972c56419efba9fe388a63'],
    ['0203','beed559489fe9bfa0230ba510037aa33dd83efae5fce25b5401e8edc398ecb9a'],
    ['0303','32998b43da5a06e2fb4e5d6c290523b324513777dc0aec4c9729a0418ca74703']
  ]:[
    ['0104','f7c6301469408af1503851cf8bd752f4ca690f868ea34352159d9ccfe1c06ec5'],
    ['0204','273591186b4b9597cc1d6e2a21e3fa1120525d1da6647c232a20cd1d0eb27a6a'],
    ['0304','2fae65e5fed54304d717909f0c363759834f3d7994da1d101ea79b123f172179'],
    ['0203','cdcfe0630b42720f4d1f3a12231c54ccc74341c42569410acce999bb4aede8c1'],
    ['0303','9cda7644276a20bad91f7e7ea4dd147561d56106640482f4771df4e19b2748de']
  ];
  // Last resort for landscape pixels only. Profiles require 2025 coverage.
  if(regional)hashes.push(['region',surface?
    '8666e0939892d326fac402c512f4377940b963eb09b0aed735cc87fc6d52ba0b':
    '4cbc3ae4c658a3b5c886ac47a2d2844dd9876b8e1bd7853a9f39090a677a296a']);
  if(regional)hashes.push(['region_0104',surface?
    '8e18a8bb43737cd93b89c53aebbdc539d637af557d647b3900c3f650ea5169fc':
    'eb167649a12595353f871391b2904748201c5323f72f03dd81e902d8c1d1e04b']);
  if(regional)hashes.push(['region_0203',surface?
    '8bbb4d83aaa0c9382f223158516fb179f10c8d93aa62f8ef6ddc4dc556ba6bc6':
    '91edcc9c51cfc3caaa425ed1e9f9f3f40f30bd7f0b8184512e6b2ac18f5cbc43']);
  if(regional)hashes.push(['region_0204',surface?
    'e5d2367f46db8e19c9fcc39d87f5ebf7df8d1306ec0fbee117844404c33428c5':
    'dbf8ec3b753ae5a004273a930ac589066cc0a56d365a1b38309fba29353cc6a2']);
  for(const [sheet,hash] of hashes){
    const path=sheet.startsWith('region')?directory+'/'+sheet+(surface?'_dsm.tiff':'_dem.tiff'):
      directory+(surface?'/dsm_':'/')+'BQ31_10000_'+sheet+'.tiff';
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
        if(y>0&&y<(surface?700:500))return y;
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
