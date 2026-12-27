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
    ['0305','eaee70e0efd93880fb038bae24d7db86fe88591a1637c69ca1c2275b5382de52'],
    ['0403','4aa420df5d7a79d6ca41879e7326f2d782c56537cb9fbfd317cc09315a6258a0'],
    ['0104','b11c16634e3be3bfb8ffa0120db79e82514b41dcbb4e9db45ef64c2d45ec68cb'],
    ['0204','e0c7b916477d321171e998744d41d836df5855ad59a6cd65dd72db9419793416'],
    ['0304','76b8a56043917e51210c9d7ca81f610e8d8ae33b6e972c56419efba9fe388a63'],
    ['0203','beed559489fe9bfa0230ba510037aa33dd83efae5fce25b5401e8edc398ecb9a'],
    ['0303','32998b43da5a06e2fb4e5d6c290523b324513777dc0aec4c9729a0418ca74703']
  ]:[
    ['0305','afb9c155c8d2d89586d455c77a095bf46d29016957484c22a04c87ec4c9bb734'],
    ['0403','5df50cae6f4f2e9eb64353361f073aab46ba1e38a9a7d763eb032d660dd4ff6a'],
    ['0104','f7c6301469408af1503851cf8bd752f4ca690f868ea34352159d9ccfe1c06ec5'],
    ['0204','273591186b4b9597cc1d6e2a21e3fa1120525d1da6647c232a20cd1d0eb27a6a'],
    ['0304','2fae65e5fed54304d717909f0c363759834f3d7994da1d101ea79b123f172179'],
    ['0203','cdcfe0630b42720f4d1f3a12231c54ccc74341c42569410acce999bb4aede8c1'],
    ['0303','9cda7644276a20bad91f7e7ea4dd147561d56106640482f4771df4e19b2748de']
  ];
  // Earlier 1 m regional survey fills holes, including the Red Rocks coast.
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
  if(regional)hashes.push(['region_0302',surface?
    'ffa181fc5ee2ee471e49849b313af080131e47dc818112fe50ba76e41ffc0982':
    '893345a7ca432f778071666b19fc05b4dbfc8ab544283e116eeb1aa4f5963f14']);
  if(regional)hashes.push(['region_0304',surface?
    'cfaf6daa96246a969528a294c043dd0073eaf04326e1fd5e89f44d7d5a750408':
    '34d32b92adbdca15d10d2958f131f766a5a68852db8baf382bc255fcc9573d3f']);
  if(regional)hashes.push(['region_0305',surface?
    '3bf6e66c1db7af1789a412378e12ea01070fbd849289b3f3e6b266e278c1fed0':
    '0c051f9be2f5a9c15b30df3754f3ef02c169712d8863d43d7f6bcb0927c9be5d']);
  if(regional)hashes.push(['region_0403',surface?
    '308a28199666de8a3c4a9884b205afd0f61c2965f6a6e6a1881d9d542708a595':
    'd6f42db63a6f04dfce988801593bf6fa88c64076627008e8cd0fd1def5681a6f']);
  if(regional)hashes.push(['region_BP31_0505',surface?
    '5fd19a8f7c1ca6d7968b6fe5ff0aa25569276824bf0ecf31a88e3387a779b7ee':
    'd5cda65d98f78c85ed7d03f128d5936dd3bc1c7f11c838f4366f14ce107d7a83']);
  if(regional)hashes.push(['region_BP32_0501',surface?
    '6e51ee09234e1850f034167ae4fd732a61e9572554564c318f408a4a01223e26':
    '4a50add17a4cc4243dfc60ab380930c8fc1f41f800c9725af121dd72031c0c24']);
  if(regional)hashes.push(['region_BP32_0502',surface?
    'c50d1a494dc4e5ff7f7ef11be28b2a8366c47e5854ecdc03c417443bfe84def4':
    '66e3255cea4b814d83c8049e88e7a675ecfa58d25653c88946af151a5b844b4c']);
  if(regional)hashes.push(['region_BQ31_0105',surface?
    'f24147d205202defcc10850224b385880625c588d0bc5d6a620d854fac27f7bd':
    'd3c9ab95ea8a9ceaf31089bbe5b9f31ddd600db7c1517cd65edef29a94c4a0de']);
  if(regional)hashes.push(['region_BQ32_0101',surface?
    '64fb6cab688b8ac36f5abe024e21719f6af9bee293b0adb0cb0ebfa0c0eeb426':
    '7168295a210dc842d1a286cdc7c90172808eeca53dd912d62c16dd541c9ff8ef']);
  if(regional)hashes.push(['region_BQ32_0102',surface?
    '3590661952caa782ae602f9eba9728776072546473ec4f7628588625a1bb6423':
    'cd103e4591652bad3a684599a370498ae489e7637ac6a7ee4c448afe75293f71']);
  if(regional)hashes.push(['region_BQ32_0201',surface?
    '6617b081bb20c51b24c0637072b2cc0bb39972e559e122335803564d9afaeaca':
    '941c3951bb8b82386e4e2548bec86a78e52ccfcf142fb6c35445366b3d820b91']);
  if(regional)hashes.push(['region_BQ32_0202',surface?
    '4c04fc67abd2195de1cd32dd315b9d5d53061c38b3968f7132630b32e598fd23':
    '7d2dca3b2f3c09c952e0786bacc241b0895494f7af249d26009326d34544607f']);
  for(const [sheet,hash] of hashes){
    const path=sheet.startsWith('region_B')?directory+'/'+sheet.slice(7)+(surface?'_dsm.tiff':'_dem.tiff'):
      sheet.startsWith('region')?directory+'/'+sheet+(surface?'_dsm.tiff':'_dem.tiff'):
      directory+(surface?'/dsm_':'/')+'BQ31_10000_'+sheet+'.tiff';
    if(digest(path)!==hash)throw Error('Check LINZ Wellington sheet '+path);
    const file=await fromFile(path);
    try{
      const image=await file.getImage(),[x,n]=image.getOrigin();
      const [h]=await image.readRasters();
      tiles.push({regional:sheet.startsWith('region'),x,n,h,w:image.getWidth(),rows:image.getHeight()});
    }finally{await file.close()}
  }
  const fallback=new Set();
  function value(x,n,coast){
    for(const t of tiles){
      const u=x-t.x,v=t.n-n-1;
      if(u>=0&&u<t.w&&v>=0&&v<t.rows){
        const y=t.h[v*t.w+u];
        if(y>-20&&y<(surface?700:550)){
          if(t.regional&&!coast)fallback.add(x+','+n);
          return y;
        }
      }
    }
    // Open water outside the coastal survey. Never substitute this for a route station.
    if(coast&&n<5423000)return 0;
    throw Error('Missing ground at '+[x,n]);
  }
  const sample=([x,n],coast=false)=>{
    const a=Math.floor(x-.5),b=Math.floor(n-.5),u=x-.5-a,v=n-.5-b;
    return ((1-u)*value(a,b,coast)+u*value(a+1,b,coast))*(1-v)+
           ((1-u)*value(a,b+1,coast)+u*value(a+1,b+1,coast))*v;
  };
  sample.fallback=fallback;
  return sample;
}
