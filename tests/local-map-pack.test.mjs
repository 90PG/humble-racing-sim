import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync,deflateRawSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {mapCatalog} from '../tools/local-map-catalog.mjs';
import {mapFileName,mapFiles,mapDirectory,mapZip,boundedInflate} from '../src/js/infrastructure/asset-loader/map-pack-files.mjs';
import {readCatalog,createMapPack,mapHash} from '../src/js/infrastructure/asset-loader/local-map-pack.mjs';
import {cleanMapDuplicates} from '../src/js/infrastructure/asset-loader/map-cache-duplicates.mjs';
import {demRevision} from '../src/js/world/terrain/nz-dem-grid.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const row=b=>[b.length,sha(b)];
const tile=new Int16Array(512*512).fill(-17),heights=gzipSync(new Uint8Array(tile.buffer));
const data=gzipSync('national trunk');
const tileName='dem8/BQ31-11.gz';
const catalog={[tileName]:row(heights),'nz-trunk.gz':row(data)};
function file(path,bytes){
  const blob=new File([bytes],path.split('/').at(-1));
  return Object.assign(blob,{webkitRelativePath:'pack/'+path});
}
function temp(t){
  const dir=mkdtempSync(join(tmpdir(),'map-link-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
function zipOne(name,body,deflate=false){
  const raw=deflate?deflateRawSync(body):body;
  const path=Buffer.from(name),local=Buffer.alloc(30),index=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(deflate?8:0,8);
  local.writeUInt32LE(raw.length,18);local.writeUInt32LE(body.length,22);local.writeUInt16LE(path.length,26);
  index.writeUInt32LE(0x02014b50);index.writeUInt16LE(deflate?8:0,10);
  index.writeUInt32LE(raw.length,20);index.writeUInt32LE(body.length,24);index.writeUInt16LE(path.length,28);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
  end.writeUInt32LE(index.length+path.length,12);end.writeUInt32LE(local.length+path.length+raw.length,16);
  return new Blob([local,path,raw,index,path,end]);
}

test('folder input accepts the baked directory, data and split packs, ignoring unrelated files',()=>{
  for(const path of ['BQ31-11.gz','nz-dem8/BQ31-11.gz','maps/nz-dem8/BQ31-11.gz','data/'+tileName,'build/data/'+tileName])
    assert.equal(mapFileName(path),tileName);
  for(const path of ['../a.gz','payload.js','data/nz.gz/../../x.gz','/data/a.gz','data//a.gz',
    'C:/x.gz','__MACOSX/data/x.gz','data/boot/asset.gz','data/a.gz.rev','trips/v1/1.gz','data/../x.gz'])
    assert.equal(mapFileName(path),undefined,path);
  const items=mapFiles([file('data/jp-tokyo.gz.part0',data),file('data/script.js',data),file('data/nav/a-1.gz',data)]);
  assert.deepEqual([...items.keys()],['jp-tokyo.gz.part0','nav/a-1.gz']);
  assert.throws(()=>mapFiles([file('data/'+tileName,heights),file(tileName,heights)]),/archive/);
});

test('local data is authenticated before use, supports partial packs and retains the previous pack on error',async()=>{
  const changes=[],p=createMapPack(async()=>catalog,x=>changes.push(x));
  const first=await p.attach([file('data/nz-trunk.gz',data),file(tileName,heights),file('data/other.gz',data)]);
  assert.deepEqual(first,{tiles:1,maps:1,skipped:0});
  assert.deepEqual(await p.tile('BQ31-11'),tile);
  assert.equal(await p.tile('unknown'),null);
  for(const path of ['data/not-found.gz','https://host/data/nz-trunk.gz','../data/nz-trunk.gz'])assert.equal(await p.read(path),null);
  const corrupt=Buffer.from(data);corrupt[10]^=3;
  await assert.rejects(p.attach([file('nz-trunk.gz',corrupt)]),/mismatch/);
  await assert.rejects(p.attach([file('not-a-map.gz',data)]),/empty/);
  assert.deepEqual(p.status(),first);
  assert.equal(sha(new Uint8Array(await (await p.read('data/nz-trunk.gz?v=1')).arrayBuffer())),sha(data));
  p.detach();assert.equal(await p.read('data/nz-trunk.gz'),null);
  assert.deepEqual(changes,[first,null]);
});

test('only requested handles are read, revoked or modified files fall back independently',async()=>{
  let reads=0;
  const root={kind:'directory',async *entries(){
    yield ['private',{kind:'directory',entries(){throw Error('unrelated folder')}}];
    yield ['nz-trunk.gz',{kind:'file',getFile:()=>new Blob([data])}];
    yield ['BQ31-11.gz',{kind:'file',getFile(){reads++;throw Error('revoked')}}];
  }};
  assert.equal((await mapDirectory(root)).size,2);
  const p=createMapPack(async()=>catalog);
  await p.attach(root);
  assert.equal(reads,0);
  assert.equal(await p.tile('BQ31-11'),null);
  assert.equal(await p.tile('BQ31-11'),null);
  assert.equal(reads,1);
  assert.deepEqual(p.status(),{tiles:0,maps:1,skipped:1});
});

test('cancellation and late folder results cannot reattach a pack',async()=>{
  let complete;
  const p=createMapPack(()=>new Promise(resolve=>{complete=resolve}));
  const pending=p.attach([file('nz-trunk.gz',data)]);
  await new Promise(r=>setImmediate(r));
  p.cancel();complete(catalog);
  assert.equal(await pending,null);assert.equal(p.status(),null);
});

test('stored and compressed ZIP entries are bounded and cannot escape or replace map data',async()=>{
  const p=createMapPack(async()=>catalog);
  for(const deflate of [false,true]){
    if(deflate){try{new DecompressionStream('deflate-raw')}catch{continue}}
    await p.attach(zipOne('release/data/'+tileName,heights,deflate));
    assert.deepEqual(await p.tile('BQ31-11'),tile);
  }
  await assert.rejects(mapZip(zipOne('../nz-trunk.gz',data)),/archive/);
  await assert.rejects(mapZip(zipOne('data/nz-trunk.gz',data).slice(0,-1)),/archive/);
  await assert.rejects(boundedInflate(new Blob([heights]),'gzip',8192),/archive/);
  const bad=Buffer.from(await zipOne('data/nz-trunk.gz',data).arrayBuffer());bad[30]^=1;
  await assert.rejects(p.attach(new Blob([bad])),/mismatch/);
  assert.equal(p.has('BQ31-11'),true);
});

test('single folder may hold several trusted indexes and revisions, without a metadata download',async()=>{
  const manifest=gzipSync(JSON.stringify({version:1,files:catalog}));
  const url='data/local-map-index.gz?v=1',config={url,sha:sha(manifest)};
  const files=[file('local-map-index-'+sha(manifest)+'.gz',manifest),file('map-alternative-'+sha(data)+'.gz',data),file('nz-trunk.gz',Buffer.alloc(data.length))];
  const p=createMapPack(x=>readCatalog(config,x,null,()=>assert.fail('unexpected fetch')));
  await p.attach(files);
  assert.ok(await p.read('data/nz-trunk.gz?v=abc'));
  const badIndex=file('local-map-index.gz',gzipSync('{}'));
  await assert.rejects(readCatalog(config,mapFiles([badIndex]),null,async()=>new Response(badIndex)),/mismatch/);
  const cache={get:()=>badIndex,put(){throw Error('blocked')}};
  assert.deepEqual(await readCatalog(config,new Map(),cache,async()=>new Response(manifest)),catalog);
  assert.equal(await mapHash(data),sha(data));
});

test('a complete split pack bypasses network and IndexedDB, a partial pack never mixes streams',async()=>{
  const a=data.subarray(0,8),b=data.subarray(8);
  const files={'jp-x.gz.part0':row(a),'jp-x.gz.part1':row(b)};
  const urls=Object.keys(files).map(k=>'data/'+k+'?v=1');
  const p=createMapPack(async()=>files);
  const input=[file('jp-x.gz.part0',a),file('jp-x.gz.part1',b)];
  await p.attach(input);
  const source=readFileSync(new URL('../src/js/infrastructure/asset-loader/nation-gzip.js',import.meta.url),'utf8');
  const env={params:new URLSearchParams(),window:{localMaps:p},Blob,Response,DecompressionStream,AbortController,clearTimeout,setTimeout,
    jidb:{get:()=>assert.fail('cache read'),put:()=>assert.fail('cache write')},fetch:()=>assert.fail('download')};
  const run=vm.runInNewContext(source+';nationFetchPack',env);
  assert.equal(Buffer.from(await run(urls)).toString(),'national trunk');
  await p.attach(input.slice(0,1));
  assert.equal(await p.read(urls),null);
});

test('local preview does not recache disk maps on direct starts, LAN and hosted sites still cache them',async()=>{
  const source=readFileSync(new URL('../src/js/infrastructure/asset-loader/nation-gzip.js',import.meta.url),'utf8');
  for(const [hostname,port,local] of [
    ['127.0.0.1','8137',true],['localhost','8138',true],['[::1]','8139',true],
    ['10.0.1.79','8147',false],['10.0.1.79','8137',false],['localhost','8147',false],['example.org','',false]
  ]){
    const writes=[],requests=[];
    const env={params:new URLSearchParams('autostart=1'),window:{LOCAL_MAP_INDEX:{},location:{hostname,port}},
      Blob,Response,DecompressionStream,AbortController,clearTimeout,setTimeout,
      jidb:{get:()=>null,put:key=>writes.push(key)},fetch:async(path,options)=>{
        requests.push(options.cache);
        return new Response(path.includes('part0')?data.subarray(0,8):path.includes('part1')?data.subarray(8):data);
      }};
    const run=vm.runInNewContext(source+';nationFetchPack',env);
    const single='data/nz-trunk.gz?v=1',parts=['data/jp-x.gz.part0?v=1','data/jp-x.gz.part1?v=1'];
    for(const url of [single,parts])assert.equal(Buffer.from(await run(url)).toString(),'national trunk');
    assert.deepEqual(writes,local?[]:[single,JSON.stringify(parts)]);
    assert.deepEqual(requests,Array(3).fill(local?'no-store':'no-cache'));
    await run('https://static.example.org/data/nz-trunk.gz?v=1');
    assert.equal(requests.at(-1),'no-cache');
    assert.equal(writes.at(-1),'https://static.example.org/data/nz-trunk.gz?v=1');
  }
});

test('cleanup removes only byte-identical supported entries and never clears the store',async()=>{
  const p=createMapPack(async()=>catalog);
  await p.attach([file('nz-trunk.gz',data),file(tileName,heights)]);
  const db=new Map([['nz-dem8-v2/BQ31-11/r1',tile.buffer],['data/nz-trunk.gz?v=good',new Blob([data])],
    ['data/nz-trunk.gz?v=wrong',new Blob([Buffer.alloc(data.length)])],['nz-dem8-v2/BQ31-11/r2',new ArrayBuffer(tile.byteLength)],
    ['nz-dem1-v1/BQ31-11',tile.buffer],['nz-dem8-v2/BQ31-12/r3',tile.buffer],['preferences',true]]);
  const cache={get:key=>db.get(key),edit:async fn=>{
    const keys={result:[...db.keys()]};
    fn({getAllKeys:()=>keys,delete:key=>db.delete(key)});keys.onsuccess?.();
  }};
  assert.deepEqual(await cleanMapDuplicates(cache,p,()=>false,()=>{}),{removed:0,bytes:0});
  assert.equal(db.size,7);
  const r=await cleanMapDuplicates(cache,p,()=>true,()=>{});
  assert.deepEqual(r,{removed:2,bytes:tile.byteLength+data.length});
  assert.equal(db.size,5);assert.equal(db.has('data/nz-trunk.gz?v=good'),false);
  assert.equal(db.has('nz-dem8-v2/BQ31-11/r1'),false);
});

test('offline terrain reuse does not require audit masks and still checks the source revision',t=>{
  const dir=temp(t),out=join(dir,'maps/nz-dem8'),src=join(dir,'src/data');
  mkdirSync(src,{recursive:true});mkdirSync(out,{recursive:true});
  const sheet={etags:['v1'],tiles:{11:[1]}},index={BQ31:sheet};
  const rev=demRevision(11,sheet),path=join(out,'BQ31-11.gz');
  writeFileSync(join(src,'nz-dem-index.json'),JSON.stringify(index));
  writeFileSync(path,heights);writeFileSync(path+'.rev',rev);
  const tool=fileURLToPath(new URL('../tools/nz-dem-bake.mjs',import.meta.url));
  const bake=(...flags)=>execFileSync(process.execPath,[tool,'--offline','--all',...flags],{cwd:dir,stdio:'pipe'});
  function entries(){
    let bytes;
    const c=mapCatalog();c.addOverview(out,index);c.emit((name,b)=>{bytes=b});
    return bytes?JSON.parse(gunzipSync(bytes)).files:{};
  }
  assert.deepEqual(entries()[tileName],row(heights));
  assert.match(bake().toString(),/done: 1/);
  assert.throws(()=>bake('--coverage'),/Missing or stale/);
  assert.deepEqual(entries()[tileName],row(heights));
  sheet.etags=['v2'];assert.deepEqual(entries(),{});
  writeFileSync(path+'.rev','wrong');
  assert.throws(()=>bake(),/Missing or stale/);
});
