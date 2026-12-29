// Optional offline cache. Arguments are NZTM metres E,N[,radius] or --all.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {setTimeout as delay} from 'node:timers/promises';
import {gridPoint,demBlocks,blockAt,BLOCK,COLS,ROWS,demRevision} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {readDemBlock} from '../src/js/world/terrain/nz-dem-source.mjs';

const rawIndex=fs.readFileSync('src/data/nz-dem-index.json');
const index=JSON.parse(rawIndex);
const digest=data=>createHash('sha256').update(data).digest('hex');
const out='maps/nz-dem8',masks='.map-cache/road-dem/coverage';
fs.mkdirSync(out,{recursive:true});
fs.mkdirSync(masks,{recursive:true});
const blocks=new Map(),args=process.argv.slice(2),offline=args.includes('--offline');
// The browser pack only needs heights. The separate road audit also needs
// a source coverage mask, which is not distributed with the terrain pack.
const coverageRequired=args.includes('--coverage');
if(args.includes('--all')){
  for(let y=-26;y<21;y++)for(let x=-30;x<=20;x++){
    const sheet=blockAt(x*COLS,y*ROWS).sheet;
    for(const i of Object.keys(index[sheet]?.tiles||{})){
      const b=blockAt(x*COLS+i%6*BLOCK,y*ROWS+Math.floor(i/6)*BLOCK);
      blocks.set(b.key,b);
    }
  }
}else{
  if(!args.length)throw Error('Specify E,N[,radius] or --all');
  for(const arg of args.filter(a=>a!=='--offline'&&a!=='--coverage')){
    const [e,n,r=2500]=arg.split(',').map(Number);
    if(![e,n,r].every(Number.isFinite)||r<0||r>80000)throw Error('Invalid NZTM window');
    for(const b of demBlocks(...gridPoint(e,n),r))if(index[b.sheet]?.tiles[b.index])blocks.set(b.key,b);
  }
}
const queue=[...blocks.values()];
let done=0,errors=0;
console.log('Blocks',queue.length);
function valid(file,size,block){
  if(!fs.existsSync(file))return false;
  try{
    const bytes=fs.readFileSync(file);
    if(gunzipSync(bytes,{maxOutputLength:size}).length!==size)return false;
    if(block)block.sha256=digest(bytes);
    return true;
  }
  catch(error){
    if(['Z_DATA_ERROR','Z_BUF_ERROR','ERR_BUFFER_TOO_LARGE'].includes(error.code))return false;
    throw error;
  }
}
async function worker(){
  while(queue.length){
    const b=queue.shift(),file=out+'/'+b.key+'.gz';
    const source=index[b.sheet],version=demRevision(b.index,source);
    const mask=masks+'/'+b.key+'.gz';
    if(fs.existsSync(file+'.rev')&&fs.readFileSync(file+'.rev','utf8')===version&&
       valid(file,BLOCK*BLOCK*2,b)&&(!coverageRequired||valid(mask,BLOCK*BLOCK))){done++;continue}
    if(offline)throw Error('Missing or stale offline block '+b.key);
    for(let attempt=0;attempt<4;attempt++){
      try{
        const coverage=new Uint8Array(BLOCK*BLOCK);
        const {data,lidar,fallback}=await readDemBlock(b,source,undefined,coverage);
        const bytes=gzipSync(Buffer.from(data.buffer),{level:6});
        b.sha256=digest(bytes);
        fs.writeFileSync(mask+'.tmp',gzipSync(coverage));
        fs.writeFileSync(file+'.tmp',bytes);
        fs.writeFileSync(file+'.rev.tmp',version);
        fs.rmSync(file+'.rev',{force:true});
        fs.renameSync(mask+'.tmp',mask);
        fs.renameSync(file+'.tmp',file);
        fs.renameSync(file+'.rev.tmp',file+'.rev');
        if(++done%100===0||!args.includes('--all'))console.log(done,b.key,bytes.length,lidar,fallback,b.width*b.height-lidar-fallback);
        break;
      }catch(e){
        if(attempt===3){errors++;console.error(b.key,e.message)}
        else await delay(800*2**attempt);
      }
    }
  }
}
await Promise.all(Array.from({length:6},worker));
console.log({done,errors});
if(errors)process.exitCode=1;
else if(args.includes('--all')){
  const files={};
  for(const [key,b] of blocks)files[key]=[b.sha256,demRevision(b.index,index[b.sheet])];
  fs.writeFileSync(out+'/index.json.tmp',JSON.stringify({source:digest(rawIndex),files}));
  fs.renameSync(out+'/index.json.tmp',out+'/index.json');
}
