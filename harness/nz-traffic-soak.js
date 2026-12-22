#!/usr/bin/env node
'use strict';
// node harness/nz-traffic-soak.js [firstSeed] [rounds] [outputDirectory]
// Each round visits all regions. Every third round starts on dense streets.
// Four busy urban drives follow the regional rounds. Each game gets a fresh process so map packs and physics state are isolated.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const regions=require('../tools/nz-regions.json').prefectures;
const cars='r1 cf450sr mt03 c6z06 sv650 zx820rr monkey125 mc22 vstrom650 gsxr750 r1 c6z06 cf450sr mt03 sv650 r1'.split(' ');
const weather=['rain','wet','dry','rain','cloudy'];
const first=Number(process.argv[2]??624001),rounds=Number(process.argv[3]??3);
if(!Number.isSafeInteger(first)||!Number.isSafeInteger(rounds)||rounds<1)throw Error('Invalid seed or rounds');
const dir=process.argv[4];
if(dir)fs.mkdirSync(dir,{recursive:true});
const encountered=new Set();
for(let i=0;i<rounds*regions.length;i++){
  const round=Math.floor(i/regions.length),region=regions[i%regions.length].id;
  drive(region,first+i,cars[(i+4*Math.floor(round/2))%cars.length],weather[i%weather.length],round%3===2);
}
// With the default seed, the Southland rain drive exercises both a tight
// turn past a yielding car and a bus sweeping across a split road.
const busy=first+rounds*regions.length;
drive('northland',busy,'gti7','rain',true,true);
drive('auckland',busy+1,'prado14','cloudy',true,true);
drive('southland',busy+15,'dc5','rain',true,true);
drive('southland',busy+31,'dc5','cloudy',true,true);
console.error('Regions without NPCs within 45 m:',regions.map(r=>r.id).filter(id=>!encountered.has(id)));

function drive(region,seed,car,mode,urban,heavy=false){
  const args=[path.join(__dirname,'roam-soak.js'),'--drive','--quiet','--region',region,
    '--seed',String(seed),'--car',car,'--weather',mode];
  if(urban)args.push('--urban');
  if(heavy)args.push('--traffic','busy');
  if(dir)args.push('--json',path.join(dir,seed+'.json'));
  const run=spawnSync(process.execPath,args,{encoding:'utf8',stdio:['ignore','pipe','inherit']});
  if(run.error)throw run.error;
  const line=run.stdout.trim().split('\n').at(-1);
  if(line)console.log(line);
  if(run.status!==0||!line){
    console.error('Failed:',process.execPath,...args);
    process.exitCode=1;
  }
  if(line&&JSON.parse(line).near>0)encountered.add(region);
}
