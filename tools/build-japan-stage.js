#!/usr/bin/env node
// 日本站 stage 刷新：WEB_SITE=japan 让 build --web 只带日本全国（jp-*.gz 全量 161MB，页面裁掉
// 北京/惠灵顿/新西兰）。内容 = git archive HEAD 已提交主线；同步为原地覆盖（与主站/新西兰站同一纪律）。
// --slim（JAPAN_STAGE_SLIM=1）：公开站瘦身构建 → stage-japan-public（JAPAN_SITE_SLIM=1 只带
// 干线拆片+東京拆片+東京皮肤+dem-900），不动本地全量 stage-japan（8139）。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, '.zcode-site');
const SLIM = process.env.JAPAN_STAGE_SLIM === '1' || process.argv.includes('--slim');
const STAGE = path.join(SITE, SLIM ? 'stage-japan-public' : 'stage-japan');
const SNAP = '/tmp/racer-head-japan';

const CARRY = ['apple-touch-icon.png', 'icon-512.png', 'manifest.webmanifest'];
const carried = {};
for (const f of CARRY) {
  for (const dir of [STAGE, path.join(SITE, 'stage-japan'), path.join(SITE, 'stage')]) {
    const p = path.join(dir, f);
    if (fs.existsSync(p)) { carried[f] = fs.readFileSync(p); break; }
  }
}

const HEAD_TAG = (() => {
  try {
    const out = cp.execSync(`git -C ${JSON.stringify(ROOT)} log -1 --format=%h%x20%ct`, { encoding: 'utf8' }).trim();
    const [hash, ct] = out.split(' ');
    return hash && +ct > 0 ? { hash, time: +ct } : null;
  } catch { return null; }
})();
const STAGE_NEXT = STAGE + '.next';
cp.execSync(`rm -rf ${JSON.stringify(SNAP)} ${JSON.stringify(STAGE_NEXT)} && mkdir -p ${JSON.stringify(SNAP)}`);
cp.execSync(`git -C ${JSON.stringify(ROOT)} archive HEAD | tar -x -C ${JSON.stringify(SNAP)}`);
if (fs.existsSync(path.join(SNAP, 'package.json'))) fs.symlinkSync(path.join(ROOT,'node_modules'),path.join(SNAP,'node_modules'),'dir');
if (fs.existsSync(path.join(ROOT, 'maps')) && !fs.existsSync(path.join(SNAP, 'maps')))
  fs.symlinkSync(path.join(ROOT, 'maps'), path.join(SNAP, 'maps'), 'dir');
cp.execSync(`node ${JSON.stringify(path.join(SNAP, 'build.js'))} --web ${JSON.stringify(STAGE_NEXT)}`, {
  stdio: 'inherit',
  env: { ...process.env, WEB_SITE: 'japan',
    // 本地全量（阶段2）：STAGE_FILE_LIMIT_MB 放宽分县包单文件上限并同步给 build.js（NATION_PACK_LIMIT_MB）
    ...(process.env.STAGE_FILE_LIMIT_MB ? { NATION_PACK_LIMIT_MB: process.env.STAGE_FILE_LIMIT_MB } : {}),
    ...(SLIM ? { JAPAN_SITE_SLIM: '1' } : {}),
    ...(HEAD_TAG ? { BUILD_REV: HEAD_TAG.hash, BUILD_TIME: String(HEAD_TAG.time) } : {}) },
});

fs.mkdirSync(STAGE, { recursive: true });
fs.copyFileSync(path.join(STAGE_NEXT, 'index.html'), path.join(STAGE, 'index.html'));
const fresh = new Set(fs.readdirSync(path.join(STAGE_NEXT, 'data')));
fs.mkdirSync(path.join(STAGE, 'data'), { recursive: true });
for (const f of fs.readdirSync(path.join(STAGE, 'data'))) if (!fresh.has(f)) fs.rmSync(path.join(STAGE, 'data', f));
for (const f of fresh) fs.copyFileSync(path.join(STAGE_NEXT, 'data', f), path.join(STAGE, 'data', f));
for (const f of CARRY) fs.writeFileSync(path.join(STAGE, f), carried[f] ?? fs.readFileSync(path.join(SNAP, 'server/site', f)));
// The static site must start on a fresh checkout, without borrowing the main relay launcher.
fs.copyFileSync(path.join(SNAP, 'server/static-server.mjs'), path.join(STAGE, 'static-server.mjs'));
fs.writeFileSync(path.join(STAGE, 'start.sh'),
  '#!/bin/sh\nset -eu\ncd "$(dirname "$0")"\nexec node static-server.mjs\n', {mode:0o755});
cp.execSync(`rm -rf ${JSON.stringify(SNAP)} ${JSON.stringify(STAGE_NEXT)}`);

let total = 0;
for (const f of fs.readdirSync(STAGE, { recursive: true })) {
  const p = path.join(STAGE, f);
  if (!fs.statSync(p).isFile()) continue;
  if (f.startsWith('data/')) total += fs.statSync(p).size;
  if (fs.statSync(p).size > Number(process.env.STAGE_FILE_LIMIT_MB || 25) * 1024 * 1024) throw new Error(`超 ${process.env.STAGE_FILE_LIMIT_MB || 25}MB: ${f}`);
}
const files = fs.readdirSync(path.join(STAGE, 'data')).map(f => 'data/' + f);
console.log(`stage-japan 就绪（WEB_SITE=japan · HEAD ${HEAD_TAG ? HEAD_TAG.hash : '?'} 快照）：页面 + ${files.length} 个数据包 ${(total / 1048576).toFixed(1)}MB，原地覆盖`);
