// Use the same Three.js assembly, perspective and light rig as DC2/DC5.
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {checkBody} from './dc5-checks.mjs';
import {referenceShell} from './gc8-reference.mjs';

// Only the two sedans share the 1999–2000 four-view plate.
export const sedan={
  profiles:[
    {ref:2,yaw:90,pitch:0,u:1265,v:866,scale:1490/2.52,crop:[-32,-108,2694,1103]},
    {ref:3,yaw:90,pitch:90,u:1298.86,v:575,scale:2565/4.35,crop:[-10,-22,2684,1212]}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:567,v:874,scale:997/1.69,crop:[-69,-32,1272,953]},
    {ref:1,yaw:180,pitch:0,u:564,v:868,scale:988/1.69,crop:[-66,-33,1260,945]}
  ]
};

export function checkGC8(id,base,config){
  const {launch}=config;
  return checkBody(id,base,{
    viewScale:158,blue:0x245399,
    compare:id==='gc8sti'?{gc8wrx:'gc8wrx',gc8r:'gc8r'}:{},
    references,
    renderComparisons:args=>renderComparisons(args,config),
    details:{
      wheels:{w:460,h:400,views:[
        {yaw:62,pitch:4,aim:[.765,.365,1.26],scale:470,sun:42,color:launch},
        {yaw:106,pitch:3,aim:[.765,.365,-1.26],scale:470,sun:131,color:0xefece4}]},
      corners:{w:750,h:345,views:[
        {yaw:39,pitch:7,scale:355,aim:[.12,.54,1.93],sun:12,color:launch},
        {yaw:133,pitch:5,scale:360,aim:[.18,.77,-1.94],sun:177,color:launch},
        {yaw:62,pitch:14,scale:346,aim:[.30,.54,1.58],sun:98,color:0xcbd4d9},
        {yaw:115,pitch:15,scale:335,aim:[.34,.80,-1.62],sun:46,color:0xcbd4d9}]},
      side:{n:1,w:1410,h:540,views:[
        {yaw:90,pitch:0,scale:312,sun:54,color:0xb8c5d2},
        {yaw:-90,pitch:6,scale:312,sun:-145,color:launch}]}
    },
    ...config
  });
}

// The local export includes indexed reference surfaces in metres. Their
// materials, textures, lighting and camera never enter the comparison.
function references({T,out,paint}){
  const file=join(out,'gc8-references.json');
  if(!existsSync(file))return {};
  const {colors,refs}=JSON.parse(readFileSync(file));
  return Object.fromEntries(Object.entries(refs).map(([name,{parts}])=>{
    const {shell,coat}=referenceShell(T,parts,colors,paint);
    return [name+'GLB',{model:shell.toJSON(),ids:{paint:coat.uuid}}];
  }));
}

async function renderComparisons({save,comparisons},config){
  const prior=comparisons.detailBefore?'detailBefore':comparisons.before?'before':null;
  const color=0xbccbd8;
  // Keep the exact GLB registration, including differences in tyre height.
  const comparison=async(name,sources,labels,angles,w,h)=>{
    const cols=[...sources,...(prior?[[prior,'标定前']]:[]),['current','实装']];
    await save(name,{w,h,n:cols.length,columns:cols.map(([,title])=>title),labels,
      views:angles.flatMap(angle=>cols.map(([model])=>({color,...angle,model})))});
  };
  if(comparisons.typeRGLB){
    const refs=[['typeRGLB','Mona x Supercars  ·  Type R']];
    await comparison('reference',refs,['前斜','后斜','车侧'],[
      {yaw:35,pitch:8,scale:128,sun:1},{yaw:144,pitch:9,scale:128,sun:102},
      {yaw:90,pitch:0,scale:128,sun:46}
    ],596,282);
    await comparison('widths',refs,['前杠','后杠','灯角','后肩'],[
      {yaw:90,pitch:90,roll:90,aim:[0,0,1.73],scale:303,sun:74},
      {yaw:90,pitch:90,roll:-90,aim:[0,0,-1.81],scale:303,sun:117},
      {yaw:49,pitch:10,aim:[.39,.545,1.78],scale:406,sun:4},
      {yaw:119,pitch:14,aim:[.36,.712,-1.77],scale:410,sun:168}
    ],563,306);
  }
  if(comparisons.wrx96GLB){
    await comparison('sedan',[['wrx96GLB','Mac CGI  ·  WRX 1996']],['四门','窗框'],[
      {yaw:90,pitch:0,scale:128,sun:63},{yaw:75,pitch:4,scale:230,aim:[.57,.981,-.24],sun:41}
    ],596,296);
  }
  if(prior){
    const rows=[...config.profiles,...config.studio];
    await save('registration',{kind:'trace',w:910,h:470,labels:['侧视','俯视','前斜','后斜'],
      columns:['标定前','实装'],views:rows.flatMap(v=>[{...v,model:prior},v])});
  }
  if(comparisons.gc8r){
    const cars=[['current',0xf1d36e],['gc8r',0x28497a],['gc8wrx',0xb2b9c0]];
    const angles=[{yaw:36,pitch:9,sun:71},{yaw:141,pitch:11,sun:166},{yaw:90,pitch:1,sun:50}];
    await save('family',{w:594,h:273,n:3,columns:['STi VI   ·   4 DOOR','Type R STi VI   ·   2 DOOR','WRX   ·   4 DOOR'],
      labels:['GC8   /   前斜','GC8   /   后斜','GC8   /   车侧'],
      views:angles.flatMap(v=>cars.map(([model,color])=>({model,color,scale:126,...v})))});
  }
}
