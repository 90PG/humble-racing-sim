import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {gzipSync,gunzipSync} from 'node:zlib';
import {encodeHeightGrid,packCityTerrain,packMakaraTerrain,packPortalGrids} from '../tools/nz-terrain-pack.mjs';
import {decodeHeightGrid} from '../src/js/world/terrain/height-grid.mjs';
import {makaraGrid} from '../src/js/world/terrain/makara-grid.mjs';
import {makaraTrails} from '../src/js/world/terrain/makara-trails.mjs';
import {loadHeightGrid} from '../src/js/infrastructure/asset-loader/height-grid.mjs';
import {bundle} from '../tools/bundle-runtime.js';
import {portalHeights,portalSurvey} from '../src/js/world/terrain/portal-survey.mjs';

const read=file=>fs.readFileSync(new URL('../src/'+file,import.meta.url));
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const jsonSize=obj=>gzipSync(JSON.stringify(obj)).length;

test('NZH1 round-trips flat tiles, steep edges, missing cells and nonidentical shared borders',()=>{
  const options={links:[0,1,4,5],overlap:2};
  for(const a of [new Int16Array(4*12).fill(-32768),
    Int16Array.from({length:4*12},(_,i)=>[-32768,32767,-128,127,-127,0,9][i%7]),
    Uint8Array.from({length:4*12},(_,i)=>i*173)]){
    const packet=encodeHeightGrid(a,4,3,options);
    assert.deepEqual(decodeHeightGrid(packet,4,3,{...options,byte:a instanceof Uint8Array}),a);
    assert.deepEqual(encodeHeightGrid(a,4,3,options),packet);
  }
  const noise=Int16Array.from({length:65536},(_,i)=>(i*5179)^(i>>3));
  assert.deepEqual(decodeHeightGrid(encodeHeightGrid(noise,256,256),256,256),noise);
});

test('NZH1 rejects wrong dimensions, invalid references, broken tables and truncated streams',()=>{
  const a=Int16Array.of(-1,32767,-32768,20);
  const packet=encodeHeightGrid(a,2,2);
  assert.throws(()=>decodeHeightGrid(packet,1,4),/NZH1/);
  assert.throws(()=>decodeHeightGrid(packet,2,2,{links:[2],overlap:1}),/NZH1/);
  assert.throws(()=>decodeHeightGrid(packet,2,2,{links:[NaN],overlap:1}),/NZH1/);
  const literal=encodeHeightGrid(Int16Array.of(1000),1,1);
  const bad=Buffer.from(literal.b,'base64');
  bad[bad.length-1]^=1;
  assert.throws(()=>decodeHeightGrid({...literal,b:bad.toString('base64')},1,1),/NZH1/);
  const raw=Buffer.from(packet.b,'base64');
  for(const data of [raw.subarray(0,4),raw.subarray(0,-1),Buffer.concat([raw,Buffer.of(0)]),
    Buffer.from(raw).fill(255,0,2)])
    assert.throws(()=>decodeHeightGrid({...packet,b:data.toString('base64')},2,2),/NZH1/);
});

test('height worker transfers checked samples and the no-worker fallback agrees',async()=>{
  const values=Int16Array.of(-1,-32768,125,32767),grid=encodeHeightGrid(values,2,2);
  let result,transfer;
  const self={postMessage(data,buffers){result=data;transfer=buffers}};
  vm.runInNewContext(bundle('src/js/infrastructure/nz-height-worker.mjs'),{self,atob});
  self.onmessage({data:{grid,w:2,h:2}});
  assert.equal(transfer[0],result.values.buffer);
  assert.deepEqual(bytes(result.values),bytes(await loadHeightGrid(grid,2,2)));
  self.onmessage({data:{grid:{...grid,check:-1},w:2,h:2}});
  assert.match(result.error,/NZH1/);
});

test('portal windows preserve ties, interpolation, partial masks and lazy loading across groups',()=>{
  const controls={step:40,side:9,blend:80,portals:[]};
  const sample=h=>bytes(new Int16Array(81).fill(h)).toString('base64');
  const mask=Buffer.alloc(81,255);mask[40]=0;
  const grids=[[320,160,sample(100),null],[160,160,sample(210),mask.toString('base64')],
    [160,320,sample(-80),null],[-5000,-6000,sample(32000),null]];
  const packed=packPortalGrids(grids,controls);
  const before=portalSurvey({...controls,grids}),after=portalSurvey({...controls,grids:packed});
  assert.equal(after.terrain(240,160,7),10);
  for(let x=0;x<=480;x+=9)for(let z=0;z<=480;z+=7)
    assert.equal(after.terrain(x,z,7),before.terrain(x,z,7));
  packed.blocks.at(-1).heights.b='';
  const partial=portalSurvey({...controls,grids:packed});
  assert.equal(partial.terrain(240,160,7),10);
  assert.throws(()=>partial.terrain(-5000,-6000,7),/NZH1/);
});

test('all surveyed portal heights keep their input order, masks and exact decimetres',()=>{
  const controls=new Function(read('data/nz-portal-survey.js')+';return NZ_PORTAL_SURVEY')();
  const raw=read('data/nz-portal-grids.gz'),grids=JSON.parse(gunzipSync(raw));
  const packed=packPortalGrids(grids,controls),heights=portalHeights(packed,controls.side);
  assert.ok(jsonSize(packed)<raw.length*.5);
  assert.equal(packed.tiles.length,grids.length);
  for(const [i,[x,z,id,mask]] of packed.tiles.entries()){
    const row=grids[i];
    assert.deepEqual([x,z,mask],[row[0],row[1],row[3]]);
    assert.ok(bytes(heights(id)).equals(Buffer.from(row[2],'base64')),String(i));
  }
});

test('small survey windows without shared samples are encoded independently',()=>{
  const controls={side:2,step:30},samples=Int16Array.of(-15,4000,2,17);
  const src=[0,160].map(x=>[x,0,bytes(samples).toString('base64'),null]);
  const packed=packPortalGrids(src,controls);
  assert.equal(packed.overlap,0);
  const heights=portalHeights(packed,controls.side);
  for(const tile of packed.tiles)assert.deepEqual(heights(tile[2]),samples);
});

test('Mākara web terrain keeps the entire sparse mask, shared samples and canopy',async()=>{
  const original=read('data/nz-makara-terrain.js').toString();
  const web=packMakaraTerrain(original);
  const parse=text=>vm.runInNewContext(text+';NZ_MAKARA.terrain',{NZ_MAKARA:{}});
  const src=parse(original),dst=parse(web);
  for(const key of ['x','z','step','w','h','block','sparse'])assert.equal(src[key],dst[key]);
  const a=makaraGrid(src),b=makaraGrid(dst);
  assert.ok(bytes(a.weights).equals(bytes(b.weights)));
  assert.ok(bytes(a.offsets).equals(bytes(b.offsets)));
  assert.ok(bytes(a.heights()).equals(bytes(b.heights())));
  assert.ok(bytes(a.cover()).equals(bytes(b.cover())));
  assert.ok(gzipSync(web).length<gzipSync(original).length*.5);
  const {dem}=makaraTrails({bounds:[0,0,1,1],terrain:dst});
  let calls=0;
  const prepare=()=>dem.prepare((...args)=>{calls++;return loadHeightGrid(...args)});
  assert.equal(calls,0);
  const pending=prepare();
  assert.equal(prepare(),pending);
  await pending;
  assert.equal(prepare(),undefined);
  assert.equal(calls,2);
});

test('both Wellington DEMs preserve their complete survey and NZVD2016 grid descriptors',()=>{
  for(const name of ['wellington-terrain','wellington-terrain-fine']){
    const src=read('data/'+name+'.bin');
    const grid=JSON.parse(read('data/'+name+'.js').toString().split('_GRID=')[1].split(';')[0]);
    const layer=packCityTerrain(grid,src);
    assert.deepEqual(layer.g,grid);
    assert.ok(bytes(decodeHeightGrid(layer.b,grid[3],grid[4])).equals(src));
    assert.ok(jsonSize(layer)<jsonSize({g:grid,b:src.toString('base64')})*.5);
  }
});

test('city loading rejects bad compact grids atomically and accepts a legacy grid on retry',async()=>{
  const src=read('js/world/road-network/061-city.js').toString();
  const grid=[0,0,12,2,2,3,10],values=Int16Array.of(-40,100,200,320);
  const layer=packCityTerrain(grid,bytes(values));
  const files={map:'city',base:JSON.stringify(layer),fine:JSON.stringify({g:grid,b:{...layer.b,b:''}})};
  const make=vm.runInNewContext(src.slice(0,src.indexOf('const CITY_API='))+';makeCityApi',{
    window:{gzCachedText:async url=>files[url]},RallyRuntime:{loadHeightGrid},atob,
    lerp:(a,b,t)=>a+(b-a)*t,clamp:(v,a,b)=>Math.min(b,Math.max(v,a)),smooth:t=>t*t*(3-2*t)
  });
  const cfg={mapUrl:'map',terrainUrl:'base',elevFineUrl:'fine'},city=make(cfg);
  await assert.rejects(city.prepare(),/NZH1/);
  assert.equal(city.mapText,undefined);
  assert.equal(cfg.elevGrid,undefined);
  files.fine=JSON.stringify({g:grid,b:bytes(values).toString('base64')});
  await city.prepare();
  assert.equal(city.terrain(6,6,true),17.5);
  assert.equal(city.terrain(6,6,false),14.5);
  assert.equal(city.terrain(0,0,true),-1);
});
