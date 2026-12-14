// Optional offline cache. Arguments are NZTM metres E,N[,radius] or --all.
import fs from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {setTimeout as delay} from 'node:timers/promises';
import {gridPoint,demBlocks,blockAt,BLOCK,COLS,ROWS} from '../src/js/world/terrain/nz-dem-grid.mjs';
import {readDemBlock} from '../src/js/world/terrain/nz-dem-source.mjs';

const index=JSON.parse(fs.readFileSync('src/data/nz-dem-index.json','utf8'));
const out='maps/nz-dem8';
fs.mkdirSync(out,{recursive:true});
const blocks=new Map(),args=process.argv.slice(2);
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
  for(const arg of args){
    const [e,n,r=2500]=arg.split(',').map(Number);
    if(![e,n,r].every(Number.isFinite)||r<0||r>80000)throw Error('Invalid NZTM window');
    for(const b of demBlocks(...gridPoint(e,n),r))if(index[b.sheet]?.tiles[b.index])blocks.set(b.key,b);
  }
}
const queue=[...blocks.values()];
let done=0,errors=0;
console.log('Blocks',queue.length);
async function worker(){
  while(queue.length){
    const b=queue.shift(),file=out+'/'+b.key+'.gz';
    const source=index[b.sheet],version=JSON.stringify(source.etags);
    if(fs.existsSync(file)&&fs.existsSync(file+'.rev')&&fs.readFileSync(file+'.rev','utf8')===version&&
       gunzipSync(fs.readFileSync(file)).length===BLOCK*BLOCK*2){done++;continue}
    for(let attempt=0;attempt<4;attempt++){
      try{
        const {data,lidar,fallback}=await readDemBlock(b,source);
        const bytes=gzipSync(Buffer.from(data.buffer),{level:6});
        fs.writeFileSync(file+'.tmp',bytes);
        fs.renameSync(file+'.tmp',file);
        fs.writeFileSync(file+'.rev',version);
        console.log(++done,b.key,bytes.length,lidar,fallback,b.width*b.height-lidar-fallback);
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
