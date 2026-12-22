import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {copyFileSync, mkdtempSync, mkdirSync, rmSync, truncateSync, writeFileSync} from 'node:fs';
import {gunzipSync, gzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {packStage} from '../tools/build-wellington-stage.js';
import {routeTiles} from '../tools/nz-route-tiles.mjs';
import {roadTile} from '../server/nz-nav-codec.mjs';

function stage(t) {
  const work = mkdtempSync(join(tmpdir(), 'nz-zcode-'));
  t.after(() => rmSync(work, {recursive:true, force:true}));
  const dir = join(work,'stage'), archive = join(work, 'nz.zip');
  mkdirSync(join(dir,'data/nav'), {recursive:true});
  return {dir,archive};
}

test('NZ site measures the actual archive, counting nested tiles, HTML and server scripts', t => {
  const {dir,archive} = stage(t);
  const assets = ['index.html','data/nav/north-1.gz','data/nz-dem8-worker.js','start.sh','static-server.mjs'];
  for (const name of assets) writeFileSync(join(dir,name), name);
  const size = packStage(dir, archive);
  const names = execFileSync('unzip', ['-Z1', archive], {encoding:'utf8'}).trim().split('\n');
  assert.deepEqual(names, assets.sort());
  assert.equal(size.expanded, assets.join('').length);
  assert.equal(size.largest, Math.max(...assets.map(s => s.length)));
  assert.equal(size.files, assets.length);
  assert.ok(size.zip > size.expanded);
});

test('ZCode rejects offline caches, oversized nested files and excessive expanded size before packing', t => {
  const {dir,archive} = stage(t);
  for (const name of ['dem8','corr']) {
    const sub = join(dir,'data',name);
    mkdirSync(sub);
    assert.throws(() => packStage(dir, archive), /地形缓存/);
    rmSync(sub, {recursive:true});
  }
  const tile = join(dir,'data/nav/oversize.gz');
  writeFileSync(tile,'');
  truncateSync(tile,25_000_001);
  assert.throws(() => packStage(dir, archive), /oversize\.gz/);
  truncateSync(tile,1);
  for (let i=0;i<16;i++) {
    const file = join(dir,'data/nav',i+'.gz');
    writeFileSync(file,'');
    truncateSync(file,25_000_000);
  }
  assert.throws(() => packStage(dir, archive), /解压后.*400000001/);
});

test('only versioned trip assets are public and compressed tiles stay intact', {timeout:10000}, async t => {
  const {dir}=stage(t);
  const base='trips/0a123456789abcde/';
  for(const sub of ['tiles','anchors'])mkdirSync(join(dir,base,sub),{recursive:true});
  const bytes=gzipSync('{"edges":[]}');
  const assets=[
    ['worker.js','text/javascript','postMessage(1)'],
    ['list.json','application/json','{}'],
    ['tiles/-23,8.gz','application/gzip',bytes],
    ['anchors/4.gz','application/gzip',bytes]
  ];
  for(const [name,,data] of assets)writeFileSync(join(dir,base,name),data);
  const privateFiles=['wellington-traffic.gz','state.json',base+'data.js',base+'tiles/4.gz',base+'anchors/a.gz'];
  for(const name of privateFiles)writeFileSync(join(dir,name),'private');
  copyFileSync(new URL('../server/static-server.mjs',import.meta.url),join(dir,'static-server.mjs'));
  const child=spawn(process.execPath,['static-server.mjs'],{cwd:dir,env:{...process.env,PORT:'0'}});
  t.after(()=>child.kill());
  const [message]=await once(child.stdout,'data');
  const root='http://127.0.0.1:'+message.toString().trim().split(' ').at(-1)+'/';
  for(const [name,type,data] of assets){
    const response=await fetch(root+base+name);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('content-type').split(';')[0],type);
    assert.equal(response.headers.get('content-encoding'),null);
    assert.match(response.headers.get('cache-control'),/immutable/);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),Buffer.from(data));
  }
  for(const name of privateFiles)assert.equal((await fetch(root+name)).status,404);
  assert.equal((await fetch(root+base+'worker.js',{method:'POST'})).status,405);
});

test('compact navigation serves byte-identical static tiles and retries failed reads', {timeout:15000}, async t => {
  const {dir} = stage(t);
  const names = ['Mākara', '中路', 'A'];
  const roads = Array.from({length:11000}, (_,i) => {
    const x = i%2 ? i : -i;
    return [11000000000+x, i%3, 6.8, i%3-1, i%6+1, i%2, 2,
      [x,0,2.1,0, x+5,3,-1.5,5000000000+x, x+9,4,0,0, x+11,5,8.7,i+1]];
  });
  // Insert an elevation grid ahead of the delta stream, as in a regional pack.
  const raw = gunzipSync(roadTile(names,roads)), end = 12+raw.readUInt32LE(8);
  const region = gzipSync(Buffer.concat([raw.subarray(0,end),Buffer.from([2,0,0,0,5,0,6,0]),raw.subarray(end+4)]));
  const refs = [];
  const original = routeTiles(region,(i,bytes) => {refs.push(bytes);return i});
  let index;
  const compact = routeTiles(region,(i,bytes,indexed) => {
    assert.equal(indexed,true);
    assert.deepEqual(bytes,refs[i]);
    return i;
  }, value => {index=value});
  assert.ok(refs.length>1);
  assert.deepEqual(compact,original);
  writeFileSync(join(dir,'nav-index.json'),JSON.stringify({'west-coast':index}));
  for (const file of ['static-server.mjs','nz-nav-worker.mjs','nz-nav-codec.mjs'])
    copyFileSync(new URL('../server/'+file,import.meta.url),join(dir,file));
  const child = spawn(process.execPath,['static-server.mjs'],{cwd:dir,env:{...process.env,PORT:'0'}});
  t.after(() => child.kill());
  const [message] = await once(child.stdout,'data');
  const root = 'http://127.0.0.1:'+message.toString().trim().split(' ').at(-1)+'/';
  const url = i => root+'data/nav/west-coast-'+i+'.gz';
  assert.equal((await fetch(url(0))).status,503);
  const file = join(dir,'data/nz-west-coast.gz');
  writeFileSync(file,region);
  const [head,get,other] = await Promise.all([
    fetch(url(0),{method:'HEAD'}),fetch(url(0)+'?v=abc'),fetch(url(1))
  ]);
  assert.equal(head.status,200);
  assert.equal(+head.headers.get('content-length'),refs[0].length);
  assert.equal((await head.arrayBuffer()).byteLength,0);
  assert.equal(get.headers.get('content-encoding'),null);
  assert.equal(get.headers.get('content-type'),'application/gzip');
  assert.deepEqual(Buffer.from(await get.arrayBuffer()),refs[0]);
  assert.deepEqual(Buffer.from(await other.arrayBuffer()),refs[1]);
  assert.equal((await fetch(url(refs.length))).status,404);
  assert.equal((await fetch(root+'nav-index.json')).status,404);
  for(const [name,type] of [['apple-touch-icon.png','image/png'],['icon-512.png','image/png'],
    ['manifest.webmanifest','application/manifest+json']]){
    writeFileSync(join(dir,name),'fixture');
    const asset=await fetch(root+name);
    assert.equal(asset.status,200,name);
    assert.equal(asset.headers.get('content-type'),type);
  }
  writeFileSync(join(dir,'other.png'),'private');
  assert.equal((await fetch(root+'other.png')).status,404);

  assert.equal(await (await fetch(root+'healthz')).text(),'ok');
  writeFileSync(join(dir,'data/nav/legacy-0.gz'),refs[0]);
  assert.deepEqual(Buffer.from(await (await fetch(root+'data/nav/legacy-0.gz')).arrayBuffer()),refs[0]);
});

test('JSON road packs continue to emit static tiles when compact navigation is requested', () => {
  const region = gzipSync(JSON.stringify({names:['Road'],roads:[[4,0,3,0,1,0,1,[1,2,3,0,4,5,6,0]]]}));
  const tiles = routeTiles(region,(i,bytes,indexed) => {
    assert.equal(indexed,false);
    assert.ok(bytes.length>0);
    return i;
  },() => assert.fail('JSON has no RCPK row offsets'));
  assert.equal(tiles.length,1);
});
