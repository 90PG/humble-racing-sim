const fs=require('node:fs'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync('src/'+file,'utf8');
const T=new Function('window',read('vendor/three.js')+';return window.THREE')({});
const geo=read('js/world/road-network/061-japan.js');
const game={track:{nation:'nz',samples:[{p:{x:176350,z:-30785}}]},
  car:{trackIndex:0,refY:4.8,position:{x:176381,z:-30816}}};
const root=new T.Group();
const api=new Function('T','game','stream',`
const TILE=160,tileKey=(i,j)=>i*16384+j,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const tileHeightAt=()=>4.8,tileSurfaceHeight=()=>4.8,cityGroundHeight=()=>4.8,asset=(k,f)=>f(),t=k=>k;
${read('data/nz.js').match(/const NZ_AEQ=.*?;/)[0]}
${geo.slice(geo.indexOf('function nationGeoToAeqd'),geo.indexOf('function nationAeqdToGeo'))}
${read('data/nz-path-works.js')}
${read('js/world/streaming/211-path-works.js')}
return {nzWorksLabel,buildNzWorks,nzWorksNear};
`)(T,game,{tileRoot:root});
assert.equal(api.nzWorksLabel(),'minimap.cycleWorks');
game.car.refY=11;
assert.equal(api.nzWorksLabel(),'');
game.car.refY=4.8;
const segments=api.nzWorksNear(176381,-30816);
for(const id of [1452810522,650364132])assert(segments.some(s=>s.way.id===id));
const path=segments.find(s=>s.way.id===650364132);
game.car.position={x:path.a,z:path.b};
assert.equal(api.nzWorksLabel(),'minimap.pathWorks');
const tile={x0:Math.floor(176381/160)*160,z0:Math.floor(-30816/160)*160,meshes:[],geos:[]};
api.buildNzWorks(tile);
assert.equal(root.children.length,1);
const attrs=tile.geos[0].attributes;
assert.equal(attrs.position.count,attrs.color.count);
assert(attrs.position.array.every(Number.isFinite));
tile.geos[0].computeBoundingBox();
assert(tile.geos[0].boundingBox.max.y>5.75);
game.track.nation='japan';
assert.equal(api.nzWorksLabel(),'');
console.log('Melling path works OK',attrs.position.count,'vertices');
