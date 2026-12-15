// Independent, site-sized LINZ terrain surveys. The national road generator
// does not depend on this tool or read its scratch directory.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import proj4 from 'proj4';
import {demReader} from './nz-dem-1m.mjs';
import {unpackLandmarkGrid} from '../src/js/world/terrain/nz-landmark-terrain.mjs';
import {blockAt,demBlocks,gridPoint,BLOCK,demRevision} from '../src/js/world/terrain/nz-dem-grid.mjs';

const root='.map-cache/nz-landmarks';
const index=JSON.parse(fs.readFileSync('src/data/nz-dem-index.json'));
const sha=data=>createHash('sha256').update(data).digest('hex');
const world=JSON.parse(fs.readFileSync('tools/nz-regions.json')).projection.proj;
const project=proj4(world,'+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m');
const step=2.5;

function pack(values){
  const bytes=[];
  let prev=0;
  for(let i=0;i<values.length;){
    const h=values[i++],delta=h-prev;
    if(!delta){
      const start=i;
      while(i-start<127&&values[i]===prev)i++;
      bytes.push(i-start);
    }else if(Math.abs(delta)<=63)bytes.push(delta+191);
    else bytes.push(255,h&255,h>>8&255);
    prev=h;
  }
  const text=Buffer.from(bytes).toString('base64');
  const check=unpackLandmarkGrid(text,new Int16Array(values.length));
  if(check.some((h,i)=>h!==values[i]))throw Error('Landmark grid did not round trip');
  return text;
}

// Interpolate small voids only where the mapped land is close to measured
// land. A large hole must remain available to the base map.
function fillShore(pixels,wet,nx,nz,step){
  const points=[],reach=Math.floor(20/step);
  const water=i=>wet[i>>3]&(128>>(i%8));
  for(let i=0;i<pixels.length;i++){
    if(pixels[i]!==-32768)continue;
    const x=i%nx,z=Math.floor(i/nx);
    let near=Infinity,nearest;
    for(let j=Math.max(0,z-reach);j<=Math.min(nz-1,z+reach);j++){
      for(let k=Math.max(0,x-reach);k<=Math.min(nx-1,x+reach);k++){
        const p=j*nx+k,d=(k-x)**2+(j-z)**2;
        if(d<near&&d<=reach**2&&pixels[p]!==-32768&&!water(p)){
          near=d;
          nearest=pixels[p];
        }
      }
    }
    if(nearest===undefined)continue;
    const neighbours=[];
    if(x)neighbours.push(i-1);
    if(x+1<nx)neighbours.push(i+1);
    if(z)neighbours.push(i-nx);
    if(z+1<nz)neighbours.push(i+nx);
    points.push({i,nearest,neighbours});
  }
  // Discrete harmonic interpolation with the original elevations fixed.
  const heights=Float64Array.from(pixels);
  for(const {i,nearest} of points)heights[i]=nearest;
  for(let k=0;k<200;k++){
    let change=0;
    for(const {i,neighbours} of points){
      let count=0,sum=0;
      for(const p of neighbours)if(heights[p]!==-32768){sum+=heights[p];count++}
      if(!count)continue;
      change=Math.max(change,Math.abs(sum/count-heights[i]));
      heights[i]=sum/count;
    }
    if(change<.001)break;
  }
  for(const {i} of points)pixels[i]=Math.round(heights[i]);
  return points.length;
}

function landmarks(){
  const source=name=>fs.readFileSync('src/js/world/'+name+'.js','utf8');
  const [extra,city]=new Function(source('062-nz-landmarks')+'\n'+source('062-wellington-landmarks')+
      '\nreturn [NZ_EXTRA_LANDMARKS,WELLINGTON_LANDMARKS]')();
  const config=source('road-network/061-wellington');
  const utm=new Function('return '+config.match(/utm:({[^}]+})/)[1])();
  const toGame=proj4('+proj=utm +zone='+utm.zone+' +south +ellps=WGS84 +units=m',world);
  const sites=[...extra];
  for(const [region,names] of [['otago',['Dunedin','Larnach Castle']],['auckland',['Eden Park']]]){
    const data=gunzipSync(fs.readFileSync('maps/nz-'+region+'.gz'));
    const {pois}=JSON.parse(data.subarray(12,12+data.readUInt32LE(8)));
    for(const name of names){
      const [n,x,z,rx,rz]=pois.find(row=>row[0]===name);
      sites.push({n,x,z,rx,rz});
    }
  }
  for(const {n,x,z,rx,rz} of city){
    const [e,s]=toGame.forward([utm.easting+x,utm.northing-z]);
    sites.push({n,x:e,z:-s,rx,rz});
  }
  return sites.map(({n,x,z,rx=0,rz=0,h,model,style,streamBridge,driveX=x,driveZ=z})=>{
    const existing=['hukafalls','churchofthegoodshepherd'].includes(model);
    const coast=['castlepointlighthouse','capereingalighthouse','moerakiboulders'].includes(model)
      ||style==='stripe'||style==='light';
    const radius=coast?220:streamBridge?240:Math.max(100,Math.max(rx,rz)+55);
    const lower=a=>Math.floor((a-radius)/step)*step,upper=a=>Math.ceil((a+radius)/step)*step;
    const bounds=model==='castlepointlighthouse'?[288100,-61360,288960,-60560]:
      [lower(Math.min(x,driveX)),lower(Math.min(z,driveZ)),upper(Math.max(x,driveX)),upper(Math.max(z,driveZ))];
    const id=model==='castlepointlighthouse'?'castlepoint':Math.round(x)+'_'+Math.round(z);
    const baseRadius=model==='castlepointlighthouse'?3.9:model==='capereingalighthouse'?5:
      style==='light'||style==='stripe'?(h<12?2.1:3):0;
    const footing=model==='regionaltower'&&!coast?
      (style==='water'?6.6:style==='keep'?4.6:Math.SQRT2*2.5):0;
    return {id,n,x,z,bounds,step,blend:coast?80:36,coast,existing,baseRadius,footing};
  }).sort((a,b)=>Number(b.id==='castlepoint')-Number(a.id==='castlepoint')||Number(b.coast)-Number(a.coast));
}

async function survey(site){
  const {bounds:[left,top,right,bottom],step,id,x,z}=site;
  const nx=(right-left)/step+1,nz=(bottom-top)/step+1;
  if(!Number.isInteger(nx)||!Number.isInteger(nz))throw Error('Misaligned grid '+id);
  const centreX=(left+right)/2,centreZ=(top+bottom)/2,radius=Math.hypot(right-left,bottom-top)/2+4;
  const sheets=[...new Set(demBlocks(...gridPoint(...project.forward([centreX,-centreZ])),radius+3).map(b=>b.sheet))];
  const sources=sheets.filter(s=>index[s]).map(s=>[s,index[s].etags[0],...(index[s].updates||[]).map(p=>p.etag)]);
  const input=sha(JSON.stringify([1,site.bounds,step,sources]));
  const target=root+'/'+id+'.json';
  if(fs.existsSync(target)){
    const old=JSON.parse(fs.readFileSync(target));
    if(old.input===input&&sha(Buffer.from(old.data,'base64'))===old.sha256)return old;
  }
  if(process.argv.includes('--offline'))throw Error('Missing survey '+id);
  const cache=fs.mkdtempSync(root+'/raw-');
  try{
    const read=demReader(index,{cache});
    const sample=await read([[centreX,centreZ,radius]]);
    const pixels=Buffer.alloc(nx*nz*2);
    let missing=0,min=Infinity,max=-Infinity;
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const h=sample(left+i*step,top+j*step);
      if(Number.isFinite(h)){min=Math.min(min,h);max=Math.max(max,h)}
      else missing++;
      pixels.writeInt16LE(Number.isFinite(h)?Math.round(h*10):-32768,(j*nx+i)*2);
    }
    const centre=sample(x,z);
    if(!Number.isFinite(centre))throw Error('Missing centre '+id);
    const row={...site,input,sources,nx,nz,missing,min,max,centre,sha256:sha(pixels)};
    const tmp=cache+'/derived.json';
    fs.writeFileSync(tmp,JSON.stringify({...row,data:pixels.toString('base64')}));
    const check=JSON.parse(fs.readFileSync(tmp));
    if(sha(Buffer.from(check.data,'base64'))!==row.sha256)throw Error('Invalid survey '+id);
    fs.renameSync(tmp,target);
    console.log(site.n,id,centre.toFixed(2),missing+'/'+(nx*nz),sources.map(s=>s[0]));
    return check;
  }finally{
    fs.rmSync(cache,{recursive:true,force:true});
  }
}

function contourAt({x,z}){
  const [u,v]=gridPoint(...project.forward([x,-z])),b=blockAt(u,v);
  const path='.map-cache/road-dem/coverage/'+b.key+'.gz';
  const rev='maps/nz-dem8/'+b.key+'.gz.rev';
  return fs.existsSync(path)&&fs.existsSync(rev)&&
    fs.readFileSync(rev,'utf8')===demRevision(b.index,index[b.sheet])&&
    gunzipSync(fs.readFileSync(path))[(Math.floor(v)-b.v)*BLOCK+Math.floor(u)-b.u]===2;
}

fs.mkdirSync(root,{recursive:true});
const sites=landmarks();
fs.writeFileSync(root+'/sites.json',JSON.stringify(sites,null,2));
const failures=[],surveys=[],contours=[];
for(const site of sites){
  if(site.existing)continue;
  if(contourAt(site)){contours.push(site.n);continue}
  try{surveys.push({...await survey(site),...site})}
  catch(e){console.error(site.n,e);failures.push(site.id)}
}
if(failures.length)throw Error('Missing surveys '+failures);
const python=process.env.PYTHON||'.map-cache/nz-survey-build/bin/python';
execFileSync(python,['tools/nz_landmark_coast.py'],{stdio:'inherit'});
const {coasts,osm}=JSON.parse(fs.readFileSync(root+'/coasts.json'));
const grids=[],audit=[];
for(const site of surveys){
  const {id,n,x,z,nx,nz,step,blend,centre,bounds,missing,sources}=site;
  const raw=Buffer.from(site.data,'base64');
  const grid={n,x,z,bounds,step,blend,nx,nz};
  if(site.footing)grid.footing=site.footing;
  if(raw.length!==nx*nz*2)throw Error('Wrong grid size '+n);
  const pixels=Int16Array.from({length:nx*nz},(_,i)=>raw.readInt16LE(2*i));
  let holes=missing,interpolated=0;
  if(site.coast){
    const {sea,mask,offshore}=coasts[id];
    const wet=Buffer.from(mask,'base64');
    grid.sea=sea;
    grid.offshore=[...offshore.slice(0,4),pack(Buffer.from(offshore[4],'base64'))];
    for(let i=0;i<nx*nz;i++)if(wet[i>>3]&(128>>(i%8))){
      const h=pixels[i];
      // Preserve surveyed intertidal rock and sand, including low-tide
      // elevations just below sea level. Only fill absent ocean returns.
      if(h===-32768){
        holes--;
        pixels[i]=-12;
      }
    }
    if(holes)interpolated=fillShore(pixels,wet,nx,nz,step);
    holes-=interpolated;
    if(site.baseRadius){
      // A triangle touching the footing can use a vertex one grid diagonal
      // farther out. Keep all three supports level, then ease into the cliff.
      const inner=site.baseRadius+Math.SQRT2*step;
      grid.pad=[inner,inner+2*step,Math.round(centre*10)/10];
    }
  }
  grid.data=pack(pixels);
  grids.push(grid);
  audit.push({n,x,z,bounds,step,centre,missing,interpolated,holes,sources,sha256:sha(pixels)});
}
const text='// Derived by tools/nz-landmark-dem.mjs. LINZ NZ DEM 1 m, CC BY 4.0. Coastlines © OpenStreetMap contributors, ODbL.\n'
  +'const NZ_LANDMARK_DEM=[\n'+grids.map(g=>JSON.stringify(g)).join(',\n')+'\n];\n';
const file='src/data/nz-landmark-dem.js';
if(process.argv.includes('--check')){
  if(fs.readFileSync(file,'utf8')!==text)throw Error('Landmark terrain is out of date');
}else{
  fs.writeFileSync(file+'.tmp',text);
  fs.renameSync(file+'.tmp',file);
}
fs.writeFileSync(root+'/audit.json',JSON.stringify({osm,grids:audit,contours},null,2));
console.log('Landmarks',sites.length,'new grids',grids.length,'existing scenic sites',sites.filter(s=>s.existing).length,
            'contours',contours);
