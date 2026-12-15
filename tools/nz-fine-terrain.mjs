// Bake one or more independent 1 m blocks from the pinned LINZ COGs.
// node tools/nz-fine-terrain.mjs --around -39.849238 175.812339 [--radius 250]
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import proj4 from 'proj4';
import {demReader} from './nz-dem-1m.mjs';
import {CORE,BORDER,SIZE,VOID,fineName} from '../src/js/world/terrain/nz-fine-terrain.mjs';

const options=process.argv.slice(2);
let lat,lon,radius=0,output='maps',publish,offline=false,check=false;
while(options.length){
  const flag=options.shift();
  if(flag==='--around'){lat=Number(options.shift());lon=Number(options.shift())}
  else if(flag==='--radius')radius=Number(options.shift());
  else if(flag==='--output')output=path.resolve(options.shift());
  else if(flag==='--publish')publish=path.resolve(options.shift());
  else if(flag==='--offline')offline=true;
  else if(flag==='--check')check=true;
  else throw Error('Unknown option '+flag);
}
if(!(lat>=-48&&lat<=-33&&lon>=165&&lon<=180&&radius>=0&&radius<=5000))
  throw Error('Expected --around LAT LON in New Zealand and optional --radius 0..5000 metres');
const [x,north]=proj4('EPSG:4326','+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m',[lon,lat]);
const z=-north,read=demReader(JSON.parse(fs.readFileSync('src/data/nz-dem-index.json')),{offline});
const digest=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,12);
function install(file,bytes){
  if(fs.existsSync(file)&&fs.readFileSync(file).equals(bytes))return;
  if(check)throw Error('Missing or outdated '+file);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const tmp=file+'.'+process.pid+'.tmp';
  try{fs.writeFileSync(tmp,bytes);fs.renameSync(tmp,file)}
  finally{fs.rmSync(tmp,{force:true})}
}
const updates={};
const pattern=/window\.CITY_WEB_PACKS=(\{[^\n]*?\});\n/g;
const html=publish&&fs.readFileSync(path.join(publish,'index.html'),'utf8');
if(publish){
  const matches=[...html.matchAll(pattern)];
  if(matches.length!==1||!html.includes('nz-fine-')||!JSON.parse(matches[0][1])['nz-trunk'])
    throw Error('Build an NZ preview with fine terrain support before publishing tiles');
}
for(let i=Math.floor((x-radius)/CORE);i<=Math.floor((x+radius)/CORE);i++){
  for(let j=Math.floor((z-radius)/CORE);j<=Math.floor((z+radius)/CORE);j++){
    const ax=i*CORE,az=j*CORE;
    if(Math.hypot(Math.max(ax-x,x-ax-CORE,0),Math.max(az-z,z-az-CORE,0))>radius)continue;
    const name=fineName(i,j);
    const sample=await read([[ax+CORE/2,az+CORE/2,Math.ceil(Math.SQRT2*(CORE/2+BORDER))+4]]);
    const raw=Buffer.alloc(16+2*SIZE*SIZE);
    raw.write('NZF1');raw.writeInt32LE(i,4);raw.writeInt32LE(j,8);raw.writeUInt32LE(SIZE,12);
    let valid=0;
    for(let b=0;b<SIZE;b++)for(let a=0;a<SIZE;a++){
      const y=sample(ax+a-BORDER,az+b-BORDER);
      const v=Number.isFinite(y)?Math.round((y-1000)*10):VOID;
      if(v!==VOID)valid++;
      raw.writeInt16LE(v,16+2*(b*SIZE+a));
    }
    if(!valid)throw Error('No native 1 m DEM for '+name+' (keeping previous block)');
    const bytes=gzipSync(raw,{level:9});
    install(path.join(output,name+'.gz'),bytes);
    if(publish){
      const relative='data/'+name+'.gz';
      updates[name]=relative+'?v='+digest(bytes);
      install(path.join(publish,relative),bytes);
    }
    console.log(name,digest(bytes),bytes.length+' bytes',valid+'/'+SIZE**2);
  }
}
// Match the regular build's content-addressed URLs. Only publish the
// directory entry once every requested file has been written successfully.
if(publish){
  const result=html.replace(pattern,(_,data)=>{
    const packs=JSON.parse(data);
    for(const [key,url] of Object.entries(updates))packs[key]=url;
    const sorted=Object.fromEntries(Object.keys(packs).sort().map(key=>[key,packs[key]]));
    return 'window.CITY_WEB_PACKS='+JSON.stringify(sorted)+';\n';
  });
  install(path.join(publish,'index.html'),Buffer.from(result));
}
