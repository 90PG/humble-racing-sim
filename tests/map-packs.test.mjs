import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import os from 'node:os';
import {gzipSync,gunzipSync} from 'node:zlib';
import {writeNationPack} from '../build.js';
import {routeTiles} from '../tools/nz-route-tiles.mjs';

const read=name=>fs.readFileSync(new URL('../src/js/'+name,import.meta.url),'utf8');
const load=read('infrastructure/asset-loader/nation-gzip.js');
const packContext={Response,Blob,DecompressionStream,AbortController,setTimeout,clearTimeout,params:new URLSearchParams()};

test('a blocked map cache only delays the first read and late results cannot replace downloaded data',async()=>{
  let reads=0,writes=0,release;
  const fetches=[];
  const api=vm.runInNewContext(load+';nationFetchPack',{
    ...packContext,window:{},setTimeout:(fn,ms)=>setTimeout(fn,ms===1800?1:ms),
    jidb:{get(){reads++;return new Promise(done=>{release=done})},put(){writes++}},
    fetch:async url=>{fetches.push(url);return new Response(gzipSync(url))}
  });
  assert.equal(Buffer.from(await api('trunk')).toString(),'trunk');
  release(new Blob([gzipSync('obsolete')]));
  assert.equal(Buffer.from(await api('region')).toString(),'region');
  assert.deepEqual(fetches,['trunk','region']);
  assert.equal(reads,1);
  assert.equal(writes,0);
});

test('an explicit map retry bypasses cached data, retries transient failures and only writes a good pack',async()=>{
  const calls=[],writes=[];
  const api=vm.runInNewContext(load+';nationFetchPack',{
    ...packContext,window:{},params:new URLSearchParams('mapRetry=1'),
    jidb:{get(){assert.fail('retried cache')},put:key=>writes.push(key)},
    fetch:async (url,options)=>{
      calls.push([url,options.cache]);
      if(url==='missing')return new Response(null,{status:404});
      if(calls.length===1)return new Response(null,{status:503});
      return new Response(gzipSync('ok'));
    }
  });
  assert.equal(Buffer.from(await api('region')).toString(),'ok');
  await assert.rejects(api('missing'),/404/);
  assert.deepEqual(calls,[['region','reload'],['region','reload'],['missing','reload']]);
  assert.deepEqual(writes,['region']);
});

test('navigation tiles round-trip complete ways, including large IDs and boundary crossings',()=>{
  const src=read('world/road-network/061-japan.js');
  const decode=new Function(src.slice(src.indexOf('function nationDecodeRoads('),
    src.indexOf('function nationPackLoad('))+'return nationDecodePack;')();
  const names=['A','B','C'],roads=Array.from({length:11000},(_,i)=>[
    11000000000+i,i%3,6.8,i%3-1,i%6+1,i%2,2,
    [i,0-i,1.7,5000000000-i,i+4,2-i,0,0,i+7,-2-i,-4.3,0,i+(i%2?22:-33),0-i,0,i+2]
  ]);
  const files=[];
  const index=routeTiles(gzipSync(JSON.stringify({names,roads})),(i,gz)=>{files.push(gz);return i});
  assert(index.length>1);
  const found=new Set();
  for(const {b,url} of index){
    const raw=gunzipSync(files[url]);
    const pack=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    assert.deepEqual(pack.buildings,[]);
    for(const row of pack.roads){
      const i=row[0]-11000000000;
      assert.equal(pack.names[row[1]],names[roads[i][1]]);
      row[1]=roads[i][1];
      assert.deepEqual(row,roads[i]);
      assert(!found.has(i));
      found.add(i);
      for(let k=0;k<row[7].length;k+=4){
        const x=row[7][k],z=row[7][k+1];
        assert(b[0]<=x&&x<=b[2]&&b[1]<=z&&z<=b[3]);
      }
    }
  }
  assert.equal(found.size,roads.length);
});
test('oversize packs keep their gzip stream and cache only complete data',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'map-test-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'data'));
  const src=path.join(root,'region.gz');
  const data=Buffer.from(Array.from({length:1000},(_,i)=>i%255));
  fs.writeFileSync(src,gzipSync(data));
  const urls=writeNationPack(src,root,80);
  const get=p=>fs.readFileSync(path.join(root,p.split('?')[0]));
  assert.ok(urls.length>1&&urls.every(p=>get(p).length<=80));
  assert.deepEqual(Buffer.concat(urls.map(get)),fs.readFileSync(src));
  const cache=new Map();
  let partial=true,requests=0;
  const api=vm.runInNewContext(load+';nationFetchPack',{
    ...packContext,window:{},
    jidb:{get:key=>cache.get(key),put:(key,val)=>cache.set(key,val)},
    fetch:async url=>{
      requests++;
      if(partial&&url===urls[1])return new Response(null,{status:404});
      return new Response(get(url));
    }
  });
  await assert.rejects(api(urls),/404/);
  assert.equal(cache.size,0);
  partial=false;
  await assert.rejects(api(urls.slice(0,-1)));
  assert.equal(cache.size,0);
  assert.deepEqual(Buffer.from(await api(urls)),data);
  const hits=requests;
  assert.deepEqual(Buffer.from(await api(urls)),data);
  assert.equal(requests,hits);
  const single=writeNationPack(src,root,4096);
  assert.equal(typeof single,'string');
  assert.deepEqual(Buffer.from(await api(single)),data);
  fs.writeFileSync(src,gzipSync(Buffer.from(data).reverse()));
  assert.notEqual(writeNationPack(src,root,4096),single);
});

test('city map, terrain and detailed terrain load together and commit atomically',async()=>{
  const src=read('world/road-network/061-city.js');
  const pending=new Map();
  const make=vm.runInNewContext(src.slice(0,src.indexOf('const CITY_API='))+';makeCityApi',{
    window:{gzCachedText:url=>new Promise((resolve,reject)=>pending.set(url,{resolve,reject}))}
  });
  const cfg={mapUrl:'map',terrainUrl:'base',elevFineUrl:'fine'};
  const city=make(cfg),first=city.prepare();
  assert.equal(first,city.prepare());
  assert.equal(pending.size,3);
  const stale=pending.get('base');
  pending.get('map').resolve('old map');
  pending.get('fine').reject(Error('offline'));
  await assert.rejects(first,/offline/);
  assert.equal(city.mapText,undefined);
  assert.equal(cfg.elevGrid,undefined);
  const second=city.prepare();
  pending.get('base').resolve('{"g":[1],"b":"base"}');
  pending.get('fine').resolve('{"g":[2],"b":"fine"}');
  pending.get('map').resolve('map');
  await second;
  stale.resolve('{"g":[0],"b":"old"}');
  await Promise.resolve();
  assert.equal(city.mapText,'map');
  assert.equal(cfg.elevData,'base');
  assert.equal(cfg.elevFineData,'fine');
});
