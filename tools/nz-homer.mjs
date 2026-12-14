// Extract the exposed approaches at Homer Tunnel from the original 1 m
// LINZ NZ DEM (CC BY 4.0). Only request source blocks intersecting the site.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fromArrayBuffer} from 'geotiff';
import proj4 from 'proj4';
import Lerc from 'lerc';
import {demUrl} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {fetchRange} from '../src/js/world/terrain/nz-dem-source.mjs';
const cache='.map-cache/road-dem/homer';
fs.mkdirSync(cache,{recursive:true});
const transform=proj4('+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',
  '+proj=tmerc +lat_0=0 +lon_0=173 +k=0.9996 +x_0=1600000 +y_0=10000000 +ellps=GRS80 +units=m');
const sheet='CB08',url=demUrl(sheet,false);
const etag=JSON.parse(fs.readFileSync('src/data/nz-dem-index.json','utf8'))[sheet].etags[0];
const blocks=new Map();
async function read(key,off,size){
  const path=cache+'/'+etag.replaceAll('"','')+'_'+key;
  if(fs.existsSync(path))return Uint8Array.from(fs.readFileSync(path)).buffer;
  for(let i=0;i<4;i++){
    try{
      const data=await fetchRange(url,[off,size],etag);
      fs.writeFileSync(path,new Uint8Array(data));
      return data;
    }catch(e){if(i===3)throw e}
  }
}
const image=await (await fromArrayBuffer(await read('header',0,65536))).getImage();
const [west,,,north]=image.getBoundingBox();
const d=image.getFileDirectory(),offsets=await d.loadValue('TileOffsets'),lengths=await d.loadValue('TileByteCounts');
const cols=Math.ceil(image.getWidth()/512);
const tasks=[];
for(let y=27;y<=30;y++)for(let x=40;x<=46;x++)tasks.push(y*cols+x);
async function worker(){
  while(tasks.length){
    const i=tasks.shift();
    if(!lengths[i])continue;
    const data=await read(i,offsets[i],lengths[i]);
    blocks.set(i,Lerc.decode(data));
  }
}
await Promise.all(Array.from({length:6},worker));
function pixel(x,y){
  const b=blocks.get(Math.floor(y/512)*cols+Math.floor(x/512));
  const i=y%512*512+x%512;
  return b&&(!b.mask||b.mask[i])&&b.pixels[0][i]>-9999?b.pixels[0][i]:NaN;
}
export function height(x,z){
  const [e,n]=transform.forward([x,-z]);
  const u=e-west-.5,v=north-n-.5,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j;
  return (1-f)*((1-g)*pixel(i,j)+g*pixel(i,j+1))+f*((1-g)*pixel(i+1,j)+g*pixel(i+1,j+1));
}
if(process.argv.includes('--profile')){
  for(const [x,z,dx,dz] of [[-381490,374166,-.81,-.58],[-380266,374255,1,0]]){
    console.log('portal',x,z);
    for(let i=-16;i<=72;i+=2){
      const h=[-6,-3,-1,0,1,3,6].map(k=>height(x+i*dx+k*dz,z+i*dz-k*dx).toFixed(2));
      console.log(i,h.join(' '));
    }
  }
}

function grid(x0,z0,w,h,step,blend){
  const nx=w/step+1,nz=h/step+1,pixels=Buffer.alloc(nx*nz*2);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const y=height(x0+i*step,z0+j*step);
    if(!Number.isFinite(y))throw Error('Missing ground '+[i,j]);
    pixels.writeInt16LE(Math.round((y-900)*20),2*(j*nx+i));
  }
  return {elevGrid:[x0,z0,step,nx,nz,900,20],blend,elevData:pixels.toString('base64').match(/.{1,4096}/g)};
}

function survey(){
  const source=fs.readFileSync('src/js/world/road-network/061-japan.js','utf8');
  const decode=new Function(source.slice(source.indexOf('function nationDecodeRoads('),
    source.indexOf('function nationPackLoad('))+'return nationDecodePack;')();
  const pack=decode(Uint8Array.from(gunzipSync(fs.readFileSync('maps/nz-southland.gz'))).buffer);
  const tunnel=pack.roads.find(r=>r[0]===24765236);
  const profiles={};
  function approach(east,stop){
    const name=east?'Te Anau Milford Highway':'Milford Sound Highway';
    const route=[],stations=[];
    let node=tunnel[7].at(east?3:-1),previous=tunnel,run=0;
    while(previous[0]!==stop){
      const matches=pack.roads.filter(r=>r!==previous&&pack.names[r[1]]===name&&
        (r[7][3]===node||r[7].at(-1)===node));
      if(matches.length!==1||route.length>100)throw Error('Changed highway at '+node);
      const way=matches[0],pts=way[7],forward=pts[3]===node,first=Math.max(0,stations.length-1);
      for(let k=forward?0:pts.length-4;k>=0&&k<pts.length;k+=forward?4:-4){
        const x=pts[k],z=pts[k+1],p=stations.at(-1);
        if(!p){stations.push({x,z,d:0});continue}
        const dx=x-p.x,dz=z-p.z,l=Math.hypot(dx,dz),steps=Math.ceil(l/4);
        for(let i=1;i<=steps;i++){
          const f=i/steps;
          stations.push({x:p.x+f*dx,z:p.z+f*dz,d:run+l*f,deck:way[3]===1});
        }
        run+=l;
      }
      node=pts.at(forward?-1:3);
      route.push({id:way[0],first,last:stations.length-1});
      previous=way;
    }
    // Exclude the portal roof and the riverbed beneath each mapped deck.
    // The first exposed pavement is 4 m past the west face and 34 m east.
    const samples=stations.filter(s=>s.d>=(east?34:4)&&!s.deck);
    for(const s of samples){
      s.y=height(s.x,s.z);
      if(!Number.isFinite(s.y))throw Error('Missing road survey '+s.d);
    }
    for(const s of stations){
      // A distance-weighted line fit spans way boundaries and short bridges.
      // Reject isolated returns on the cut bank using the first fit.
      const sigma=east&&s.d<40?22:12;
      const neighbours=samples.filter(p=>Math.abs(p.d-s.d)<=4*sigma);
      let a=0,b=0;
      for(let pass=0;pass<2;pass++){
        let sw=0,sx=0,sy=0,sxx=0,sxy=0;
        for(const p of neighbours){
          const d=p.d-s.d,residual=Math.abs(p.y-a-b*d);
          const w=Math.exp(-.5*(d/sigma)**2)*(pass?Math.min(1,.3/(residual||1e-6)):1);
          sw+=w;sx+=w*d;sy+=w*p.y;sxx+=w*d*d;sxy+=w*d*p.y;
        }
        b=(sw*sxy-sx*sy)/(sw*sxx-sx*sx);
        a=(sy-b*sx)/sw;
      }
      if(!Number.isFinite(a))throw Error('Insufficient road controls '+s.d);
      s.h=a;
    }
    for(const {id,first,last} of route){
      profiles[id]=stations.slice(first,last+1).map(s=>[+s.x.toFixed(2),+s.z.toFixed(2),
        +s.h.toFixed(2),+Math.min(1,(run-s.d)/90).toFixed(4)]);
    }
    const first=stations[0];
    console.log({name,ways:route.length,metres:run,portal:first.h});
    return [first.x,first.z,+first.h.toFixed(2),1];
  }
  const east=approach(true,1312758239),west=approach(false,1361387189);
  profiles[tunnel[0]]=[east,west];
  const grade=Math.abs(east[2]-west[2])/Math.hypot(east[0]-west[0],east[1]-west[1]);
  return {profiles,inclines:{[tunnel[0]]:Math.ceil(grade*1000)/1000}};
}
if(process.argv.includes('--build')){
  const data={...survey(),grids:[
    grid(-382850,373100,1600,1300,2.5,145),
    grid(-380450,374040,560,440,2.5,105)
  ]};
  const text='// Generated by tools/nz-homer.mjs --build. Toitu Te Whenua LINZ, NZ DEM 1m, CC BY 4.0.\n'+
    '// '+url+' '+etag+'\n// Exposed SH94 surveyed from above. Inside the bore the grade is inferred.\n'+
    'const NZ_HOMER='+JSON.stringify(data).replaceAll('],"','],\n"').replaceAll('","','",\n"')+';\n';
  fs.writeFileSync('src/data/nz-homer.js',text);
}
