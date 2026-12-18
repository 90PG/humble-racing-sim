// Rebuild from the raw regional road graph and versioned LINZ tiles. No
// rendered map, previous fit or manually authored scenery is an input.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {nationalRoads} from './nz-tunnel-roads.mjs';
import {stations,measureApproach,motorwayProfile} from './nz-tunnel-fit.mjs';
import {demReader} from './nz-dem-1m.mjs';
import {surveyFingerprint,surveyCurrent} from './nz-survey-inputs.mjs';

const offline=process.argv.includes('--offline'),check=process.argv.includes('--check');
const file='src/data/nz-portal-survey.js';
const inputs=surveyFingerprint();
if(process.argv.includes('--ensure')&&surveyCurrent(inputs)){
  console.log('Tunnel survey matches the current road graph and DEM index.');
  process.exit(0);
}
const index=JSON.parse(fs.readFileSync('src/data/nz-dem-index.json'));
const read=demReader(index,{offline});
const step=2.5,side=97,radius=(side-1)*step/2;
const round=x=>+x.toFixed(2);
const grids=[],portals=[],profiles={},inclines={},report=[];
const centres=new Map();
const {bores,motorways}=nationalRoads();

function planGrid(x,z){
  // Every point in a 160 m tile has at least 40 m of survey beyond it.
  const cx=Math.round(x/160)*160,cz=Math.round(z/160)*160;
  centres.set(cx+','+cz,[cx,cz]);
}

async function groundGrid(x,z){
  const ground=await read([[x,z,radius*Math.SQRT2]]);
  const h=Buffer.alloc(side*side*2),mask=Buffer.alloc(side*side,255);
  let valid=0;
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const k=i+j*side,v=ground(x-radius+i*step,z-radius+j*step);
    if(!Number.isFinite(v)){mask[k]=0;continue}
    h.writeInt16LE(Math.round(v*10),k*2);valid++;
  }
  if(!valid)return;
  if(valid<mask.length){
    // Keep the entire interpolation footprint clear of no-data and fade
    // over four further cells. A missing cell must never read as sea level.
    for(let n=0;n<5;n++){
      const src=Buffer.from(mask);
      for(let k=0;k<src.length;k++){
        const i=k%side;
        const nearest=Math.min(i?src[k-1]:255,i+1<side?src[k+1]:255,src[k-side]??255,src[k+side]??255);
        mask[k]=Math.min(src[k],nearest+(n<2?0:64));
      }
    }
  }
  grids.push([x,z,h.toString('base64'),valid===mask.length?null:mask.toString('base64')]);
}

async function approach(end){
  const {x,z}=end;
  planGrid(x,z);
  let path=stations(end,210);
  const sample=async p=>read([[x,z,80],...p.filter((_,i)=>i%20===0).map(s=>[s.x,s.z,90])]);
  const h=await sample(path);
  let fit=measureApproach(path,h);
  if(!fit)return {reason:!path.length?'junction':!Number.isFinite(h(x,z))?'missing DEM':'crossfall or grade'};
  // Follow long mountain grades through bends and short bridges. Stop on
  // a weak fit; grade checks below also guard the join to the ordinary DEM.
  const last=fit.profile.at(-1);
  if(last.d>150&&Math.abs(last.h-fit.height)/last.d>.07&&end.run>last.d){
    path=stations(end,Math.min(end.run,5000));
    fit=measureApproach(path,await sample(path))||fit;
  }
  return fit;
}

const junctionEnds=new Map(),motorwayReport=[];
function addProfile(fit,region){
  const points=fit.profile,run=points.at(-1).d;
  if(run<70)return;
  // Use real samples for the full slope. Fade out before a fork or the
  // limit of reliable stations. Keep the last control on each short way.
  for(const p of points)planGrid(p.x,p.z);
  const byId=Map.groupBy(points,p=>p.id);
  for(const [id,rows] of byId){
    if(rows.length<2)continue;
    const fragment=rows.map(p=>[round(p.x),round(p.z),round(p.h),+Math.min(1,(run-p.d)/Math.min(90,run*.5)).toFixed(4)]);
    for(const i of [0,rows.length-1]){
      if(!rows[i].node||fragment[i][3]!==1)continue;
      const key=region+':'+rows[i].node;
      if(!junctionEnds.has(key))junctionEnds.set(key,[]);
      junctionEnds.get(key).push(fragment[i]);
    }
    // Separate entrances may share a road. Do not create a chord between
    // fragments that were sampled from opposite ends of the same way.
    if(profiles[id])profiles[id].push(null,...fragment);
    else profiles[id]=fragment;
  }
}

for(const bore of bores){
  const fits=[];
  for(const end of bore.ends){
    const fit=await approach(end);
    fits.push(fit);
    report.push({id:bore.id,name:bore.name,x:end.x,z:end.z,...(fit.reason?{reason:fit.reason}:
      {height:round(fit.height),slope:+fit.slope.toFixed(5),first:round(fit.first),metres:round(fit.profile.at(-1).d)})});
  }
  let length=0;
  for(let i=1;i<bore.line.length;i++){
    const [x,z]=bore.line[i-1],[u,v]=bore.line[i];
    length+=Math.hypot(x-u,z-v);
  }
  const paired=fits.length===2&&fits.every(f=>!f.reason)&&length>0;
  const grade=paired?Math.abs(fits[0].height-fits[1].height)/length:0;
  if(grade>.18){
    for(const row of report.slice(-2))row.reason='incompatible bore grade';
    continue;
  }
  for(const [i,fit] of fits.entries()){
    if(fit.reason)continue;
    const {x,z}=bore.ends[i];
    portals.push([x,z,round(fit.height),+fit.slope.toFixed(5)]);
    addProfile(fit,bore.region);
  }
  if(paired)inclines[bore.id]=Math.ceil(grade*1000)/1000;
}
// Cover the outside part of the shared way with native ground before
// stitching. Its city half already carries measured pavement heights.
for(const route of motorways){
  const points=stations(route,Infinity);
  const result={region:route.region,name:route.name,ways:route.path.map(p=>p.id),
    metres:round(points.at(-1).d),decks:route.path.filter(p=>p.deck).length};
  motorwayReport.push(result);
  // A bare-earth DEM can descend into the underpass several metres
  // before the mapped abutment. Fit across it from exposed pavement.
  const ground=await read(points.filter((_,i)=>i%20===0).map(p=>[p.x,p.z,100]));
  const fit=motorwayProfile(points,ground,route.anchor);
  if(!fit){
    result.reason='incomplete pavement or grade';
    continue;
  }
  result.used=round(fit.profile.at(-1).d);
  result.usedDecks=new Set(fit.profile.filter(p=>p.deck&&route.path.some(q=>q.id===p.id&&q.deck)).map(p=>p.id)).size;
  const p=route.boundary;
  for(let i=0;i<p.length;i+=4)planGrid(p[i],p[i+1]);
  addProfile(fit,route.region);
}
// Independent approaches can meet at one mapped junction. Reconcile only
// fully supported controls within survey noise, never a crossing at grade
// separation. Fragment delimiters and partially blended ends stay intact.
for(const group of junctionEnds.values()){
  if(group.length<2)continue;
  const heights=group.map(p=>p[2]).sort((a,b)=>a-b);
  if(heights.at(-1)-heights[0]>.12)continue;
  for(const p of group)p[2]=heights[heights.length>>1];
}
for(const [x,z] of centres.values())await groundGrid(x,z);
if(!portals.length||!grids.length||!report.length)throw Error('No usable tunnel survey');
const data={step,side,blend:40,grids,portals,profiles,inclines};
fs.writeFileSync('src/data/nz-portal-grids.gz', (await import('node:zlib')).gzipSync(JSON.stringify(data.grids),{level:9}));
const text='// Generated by tools/nz-tunnel-survey.mjs. LINZ NZ DEM 1 m (CC BY 4.0) and OSM.\n'+
  '// Inputs '+inputs+'\nconst NZ_PORTAL_SURVEY='+JSON.stringify({...data,grids:[]}).replaceAll('],[[','],\n[[').replaceAll('],"','],\n"').replaceAll('],["','],\n["').replaceAll('null],[','null],\n[')+';\n';
if(inputs!==surveyFingerprint())throw Error('Map inputs changed during survey');
if(check){
  if(fs.readFileSync(file,'utf8')!==text)throw Error('Outdated tunnel measurements');
}else{
  const tmp=file+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,text);
  fs.renameSync(tmp,file);
}
fs.writeFileSync('.map-cache/road-dem/tunnel-report.json',JSON.stringify(report,null,2)+'\n');
fs.writeFileSync('.map-cache/road-dem/motorway-report.json',JSON.stringify(motorwayReport,null,2)+'\n');
console.log({motorways:motorways.length,accepted:motorwayReport.filter(row=>!row.reason).length});
console.log({bores:bores.length,ends:report.length,measured:portals.length,grids:grids.length,profiles:Object.keys(profiles).length,
  reasons:Object.fromEntries([...Map.groupBy(report.filter(r=>r.reason),r=>r.reason)].map(([r,a])=>[r,a.length])),
  sha256:createHash('sha256').update(text).digest('hex')});
