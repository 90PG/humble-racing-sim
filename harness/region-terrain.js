// node harness/region-terrain.js — checks packed height units, layer precedence and projection round trips.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),zlib=require('zlib');
const js=fs.readFileSync('src/js/world/road-network/061-japan.js','utf8');
const city=fs.readFileSync('src/js/world/road-network/061-city.js','utf8');
const slice=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const N={resident:[],packs:new Map(),cityOverlays:[],key:'japan'};
const ctx={N,window:{},TextDecoder,atob,clamp:(x,a,b)=>Math.min(b,Math.max(x,a)),
  lerp:(a,b,t)=>a+(b-a)*t,smooth:t=>t*t*(3-2*t),JAPAN_TERRAIN_BLEND:1500};
vm.runInNewContext([
  slice('function nationGeoToAeqd','function nationAeqdToGeo'),
  slice('function nationAeqdToGeo','\n}')+'\n}',
  slice('function nationDecodeRoads','// —— SKPV'),
  slice('function int16Grid','  N.activeCityOverlays='),
  slice('function refreshLayers','  // 联络线解析'),
  city.slice(city.indexOf('function makeCityApi'),city.indexOf('const cityGroundTmp'))
].join('\n'),ctx);
for(const [lon,lat,lon0,lat0] of [[139.767,35.681,137.5,36.5],[174.776,-41.288,172.8,-41.5]]){
  const frame={lon0,lat0},xy=ctx.nationGeoToAeqd(lon,lat,frame);
  const [a,b]=ctx.nationAeqdToGeo(...xy,frame);
  assert(Math.abs(lon-a)<1e-8&&Math.abs(lat-b)<1e-8);
}
for(const [id,step] of [['tokyo',40],['osaka',180]]){
  const raw=zlib.gunzipSync(fs.readFileSync('maps/jp-dem-'+id+'.gz'));
  const pack=ctx.nationPackLoad(Uint8Array.from(raw).buffer);
  const [x,z,s,n,m,base,scale=1]=pack.elevGrid;
  assert.equal(s,step);assert.equal(n*m,pack._elev16.length);
  N.packs.set(id,pack);N.resident=[id];ctx.refreshLayers();
  for(let j=50;j<m-50;j+=29)for(let i=50;i<n-50;i+=31){
    const y=base+pack._elev16[j*n+i]/scale;
    assert(Math.abs(N.terrain(x+i*s,z+j*s)-y)<1e-6);
  }
}
const field=(step,h)=>({elevGrid:[-5000,-5000,step,101,101,0],_elev16:new Int16Array(10201).fill(h)});
N.packs.set('a',field(180,40));N.packs.set('b',field(100,60));
ctx.window.CORRIDOR_sample=()=>({h:80,edge:200});
for(const order of [['a','b'],['b','a']]){
  N.resident=order;ctx.refreshLayers();assert.equal(N.terrain(0,0),60);
}
N.key='nz';assert.equal(N.terrain(0,0),80);
const api=ctx.makeCityApi({elevGrid:[-2000,-2000,4000,2,2,3,10],elevData:Buffer.from(new Int16Array(4).fill(12).buffer).toString('base64')});
assert(Math.abs(api.terrain(0,0)-1.2)<1e-9);
N.cityOverlays=[{api,config:{absoluteElevation:true,region:'a'},data:{terrainOffset:0,elevationBounds:api.elevWin(),grid:{sample:(x,z)=>({x,z})}}}];
assert(Math.abs(N.terrain(0,0)-4.2)<1e-9);
assert.equal(N.terrain(2001,0),80);
console.log('Japan DEM, NZ LiDAR and overlap checks passed');
