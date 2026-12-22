import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createTripSource} from '../src/js/world/road-network/trip-source.mjs';

const manifest = {version:1, tiles:['0,0'], anchors:0};
const tile = {id:'0,0', edges:[], frags:[]};
const centre = [{x:500,z:500}];
function fixture({fail = {}, data = {}, delay = 0} = {}) {
  const calls = new Map();
  const fetch = async (url, {signal}) => {
    const key = url.split('/').slice(-2).join('/');
    const name = url.endsWith('list.json') ? 'list.json' : key;
    calls.set(name, (calls.get(name) ?? 0)+1);
    if (delay) await new Promise((resolve,reject) => {const t=setTimeout(resolve,delay); signal.addEventListener('abort',()=>{clearTimeout(t);reject(new DOMException('Aborted','AbortError'));},{once:true});});
    if (fail[name] > 0) {fail[name]--; return new Response('',{status:500});}
    const value = data[name] ?? (name === 'list.json' ? manifest : name === 'tiles/0,0.gz' ? tile : null);
    if (value === null) return new Response('',{status:404});
    return new Response(name === 'list.json' ? JSON.stringify(value) : Buffer.isBuffer(value) ? value : gzipSync(JSON.stringify(value)));
  };
  return {fetch,calls};
}
test('concurrent requests deduplicate and missing tiles are skipped', async () => {
  const f=fixture({delay:5}), source=createTripSource({fetch:f.fetch});
  const results=await Promise.all([source.near(centre,0,1),source.near(centre,0,1)]);
  assert.equal(f.calls.get('list.json'),1); assert.equal(f.calls.get('tiles/0,0.gz'),1);
  assert.deepEqual(results[0].rows,[]); assert.equal(results[0].counters.tiles,1); source.close();
});
test('failed requests and corrupt compressed data are retried', async () => {
  const f=fixture({fail:{'tiles/0,0.gz':1}}), source=createTripSource({fetch:f.fetch});
  await assert.rejects(source.near(centre,0,1)); await source.near(centre,0,1);
  assert.equal(f.calls.get('tiles/0,0.gz'),2); source.close();
  const data={'tiles/0,0.gz':Buffer.from('bad')}, g=fixture({data}), other=createTripSource({fetch:g.fetch});
  await assert.rejects(other.near(centre,0,1)); data['tiles/0,0.gz']=tile;
  await other.near(centre,0,1); assert.equal(g.calls.get('tiles/0,0.gz'),2); other.close();
});
test('byte budget evicts cached data and close cancels requests', async () => {
  const f=fixture(), source=createTripSource({fetch:f.fetch,cacheBytes:1});
  await source.near(centre,0,1); await source.near(centre,0,1);
  assert.equal(f.calls.get('tiles/0,0.gz'),2); source.close();
  await assert.rejects(source.near(centre,0,1),{name:'AbortError'});
  const g=fixture({delay:50}), pending=createTripSource({fetch:g.fetch});
  const promise=pending.near(centre,0,1); pending.close(); await assert.rejects(promise,{name:'AbortError'});
});
test('invalid manifest is rejected', async () => {
  for (const bad of [{...manifest,version:2},{...manifest,tiles:['../../bad']},{...manifest,anchors:-1},
    {...manifest,tiles:['0,0','0,0']},{...manifest,files:{}},{...manifest,files:{'tiles/0,0.gz':[10,'bad']}}]) {
    const f=fixture({data:{'list.json':bad}}), source=createTripSource({fetch:f.fetch});
    await assert.rejects(source.near(centre,0,1),/Invalid trip manifest/); source.close();
  }
});
test('a wrong file of the same size is rejected before caching and can be retried',async()=>{
  const correct=gzipSync(JSON.stringify(tile));
  const broken=Buffer.from(correct);broken[4]^=1;
  const files={'tiles/0,0.gz':[correct.length,createHash('sha256').update(correct).digest('hex')]};
  const data={'list.json':{...manifest,files},'tiles/0,0.gz':broken};
  const f=fixture({data}),source=createTripSource({fetch:f.fetch});
  await assert.rejects(source.near(centre,0,23),/checksum/);
  data['tiles/0,0.gz']=correct.subarray(0,-1);
  await assert.rejects(source.near(centre,0,23),/size/);
  data['tiles/0,0.gz']=correct;
  assert.deepEqual((await source.near(centre,0,23)).rows,[]);
  assert.equal(f.calls.get('tiles/0,0.gz'),3);
  source.close();
});
test('a transferred route can request downstream anchors without visiting its origin',async()=>{
  const anchor={way:2,x:40,z:800,index:23,t:9000,terminal:true};
  const f=fixture({data:{'list.json':{...manifest,anchors:1},'anchors/0.gz':[{...anchor,index:2},anchor]}});
  const source=createTripSource({fetch:f.fetch});
  const request={id:1,tripId:9,rid:0,after:2};
  const result=await source.near(centre,0,23,[request,{...request,rid:-1},{...request,rid:1}]);
  assert.deepEqual(result.extensions,[{...request,ahead:[anchor]}]);
  assert.equal(f.calls.get('anchors/0.gz'),1);
  source.close();
});
