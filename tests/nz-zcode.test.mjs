import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, rmSync, truncateSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {packStage} from '../tools/build-wellington-stage.js';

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
