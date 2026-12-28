// node tools/export-makara-model.mjs [raster directory] [output directory]
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {makaraTrails} from '../src/js/world/terrain/makara-trails.mjs';
import {extents} from './makara/model.mjs';
import {packTerrain} from './makara/terrain.mjs';
import {readTerrain,read} from './makara/sources.mjs';
import {writeGlb} from './makara/glb.mjs';
import {writeGeoJson} from './makara/geojson.mjs';

const [rasters='.map-cache/makara',out='.map-cache/makara-model']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const file=name=>path.join(out,name);
fs.mkdirSync(out,{recursive:true});
const audit=read('coverage.json');
const data=JSON.parse(fs.readFileSync('src/data/nz-makara.js','utf8').split('const NZ_MAKARA=')[1].trim().slice(0,-1));
data.terrain=JSON.parse(fs.readFileSync('src/data/nz-makara-terrain.js','utf8').split('Object.assign(NZ_MAKARA,{terrain:')[1].trim().slice(0,-2));
if(data.version!==2)throw Error('First rebuild src/data/nz-makara.js');
const hints=makaraTrails(data).segments.flatMap(({a,b})=>[a,b].map(p=>({
  x:Math.round(p.x*100),z:Math.round(p.z*100)
})));
const ground=await readTerrain(rasters,false,true);
data.terrain=(await packTerrain(ground,rasters,hints,true)).terrain;
const bounds=extents(data.terrain);
console.log('Landscape bounds in game metres',{...bounds,footprint:bounds.footprint.length});
// Offline exports have no street layer. Include the road links here.
for(const route of data.routes)if(route.paved)route.offlineRoad=true;
const park=makaraTrails(data);
for(const {a,b} of park.segments){
  for(const p of [a,b])if(park.dem.weight(p.x,p.z)<.999)throw Error('Clipped route station '+JSON.stringify(p));
}
if(!process.argv.includes('--html-only')){
  writeGlb(file('Makara-Peak.glb'),park,bounds,audit);
  writeGeoJson(file('Makara-Peak.geojson'),park,audit);
}
if(!process.argv.includes('--glb-only')){
  const bundle=await build({entryPoints:['tools/makara/viewer.mjs'],bundle:true,write:false,
    format:'iife',minify:true,charset:'utf8',target:'es2022'});
  const three=fs.readFileSync('src/vendor/three.js','utf8');
  const source=[three,'const PARK='+JSON.stringify(data)+';',bundle.outputFiles[0].text].join('\n');
  const template=fs.readFileSync('tools/makara/viewer.html','utf8');
  const html=template.replace('<!-- INLINE -->',()=>'<script>'+source.replace(/<\/script/gi,'<\\/script')+'</script>');
  fs.writeFileSync(file('index.html'),html);
  console.log('Offline preview',file('index.html'),Buffer.byteLength(html),'bytes');
}
