import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import os from 'node:os';
import {gzipSync} from 'node:zlib';
import {writeNationPack} from '../build.js';

const read=name=>fs.readFileSync(new URL('../src/js/'+name,import.meta.url),'utf8');
const load=read('infrastructure/asset-loader/nation-gzip.js');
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
    window:{},Response,Blob,DecompressionStream,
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
