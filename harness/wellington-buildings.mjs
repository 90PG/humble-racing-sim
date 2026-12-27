// Read-only inventory of the Wellington HD layer. See tools/wellington-buildings.md.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {overlaps} from './wellington-overlaps.mjs';
import proj4 from 'proj4';

const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const unpack=path=>JSON.parse(gunzipSync(read(path)));
const T=new Function('window',read('src/vendor/three.js')+';return window.THREE')({});
const replaces=new Function(read('src/js/world/road-network/061-city.js')+';return cityLandmarkReplaces')();
const {build,landmarks,shops,campus,marae,kelburn}=new Function('T','asset',
  read('src/js/world/170-props-kit.js')+'\n'+read('src/js/world/062-wellington-landmarks.js')+
  `;return {build:buildWellingtonLandmarks,landmarks:WELLINGTON_LANDMARKS,shops:WELLINGTON_SHOPS,
    campus:WELLINGTON_CAMPUS,marae:WELLINGTON_MARAE,kelburn:WELLINGTON_KELBURN}`)(T,(_,make)=>make());
const groups={landmarks,shops,campus:campus.map(([,name,x,z,,,block])=>({
  n:'VUW · '+name,x,z,blocks:[block]
})),marae,kelburn};

const city=unpack('src/data/wellington.gz').buildings;
const detail=process.argv.includes('--detail')?
  Object.values(unpack('maps/nz-detail-wellington.gz').tiles).flatMap(tile=>tile[0]):null;
// Same UTM 60S origin as nationOverlay in 061-wellington.js.
const project=detail&&proj4('+proj=utm +zone=60 +south +datum=WGS84',JSON.parse(read('tools/nz-regions.json')).projection.proj);
function hits(rows,point){
  const mask={blocks:[point]};
  return rows.filter(([x,z])=>replaces(mask,x,z));
}

const root=new T.Group();
build({root,shops,campus:true,terrain:()=>2,toWorld:(x,z)=>({x,z,yaw:0})});
if(process.argv.includes('--overlaps')){
  const meshes=Object.values(groups).flat().map(({n})=>{
    const mesh=root.getObjectByName(n);
    assert(mesh?.geometry,'Missing geometry for '+n);
    return mesh;
  });
  const rows=overlaps(meshes);
  console.log(meshes.length,'models,',rows.length,'projected overlaps for review');
  console.table(rows);
}else inventory();

function inventory(){
const names=new Set(),owners=new Map(),records=[],issues=[];
const features=['datumY','signs','pavement','lot','bed','parkingContact'];
for(const [group,marks] of Object.entries(groups)){
  for(const mark of marks){
    const {n,x,z,blocks=[]}=mark;
    assert(!names.has(n),'Duplicate model name '+n);
    names.add(n);
    const geometry=root.getObjectByName(n)?.geometry;
    assert(geometry?.attributes.position.count,'Missing geometry for '+n);
    for(const attr of Object.values(geometry.attributes))assert(attr.array.every(Number.isFinite),n);
    const triangles=(geometry.index??geometry.attributes.position).count/3;
    const signs=[...new Set(mark.signs?.map(s=>s.text))].join(' | ');
    records.push({group,n,x,z,triangles,blocks,signs,features:features.filter(k=>mark[k]!=null)});
    for(const [bx,bz] of blocks){
      const matches=hits(city,[bx,bz]);
      assert.equal(matches.length,1,n+' city matches at '+[bx,bz]);
      const [row]=matches;
      assert(!owners.has(row),n+' shares a city block with '+owners.get(row));
      owners.set(row,n);
      if(detail){
        const [east,north]=project.forward([313781.0698224985+bx,5427052.795877879-bz]);
        const count=hits(detail,[east,-north]).length;
        if(count!==1)issues.push({n,bx,bz,count});
      }
    }
  }
}
if(process.argv.includes('--list')){
  console.log('group\tname\tx\tz\ttriangles\tblocks\tfeatures\tsigns');
  for(const r of records)console.log([r.group,r.n,r.x,r.z,r.triangles,r.blocks.join(' '),r.features.join(' '),r.signs].join('\t'));
}else{
  function summary(rows){
    const sizes=rows.map(r=>r.triangles).sort((a,b)=>a-b);
    const mid=Math.floor(sizes.length/2);
    return {entries:rows.length,blocks:rows.flatMap(r=>r.blocks).length,
      triangles:sizes.reduce((a,b)=>a+b,0),median:(sizes[mid]+sizes[Math.floor((sizes.length-1)/2)])/2};
  }
  console.table(Object.keys(groups).map(group=>({group,...summary(records.filter(r=>r.group===group))}))
    .concat({group:'total',...summary(records)}));
  console.log('Entries by feature',Object.fromEntries(features.map(k=>[k,records.filter(r=>r.features.includes(k)).length])));
}
if(detail){
  const report=process.argv.includes('--list')?new console.Console(process.stderr):console;
  report.log('Detail centres with exactly one match:',owners.size-issues.length,'/',owners.size);
  if(issues.length)report.table(issues);
}
}
