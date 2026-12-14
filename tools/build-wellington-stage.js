#!/usr/bin/env node
// 新西兰站（惠灵顿 HD 融合新西兰全国）stage 刷新：build --wellington-hd-web
// 发 nz 全国包（16 区+干线+DEM，66MB）并注入在线瓦片影像配置（Esri World Imagery，惠灵顿城区即
// LINZ 正射底图）——站点零影像字节。内容 = git archive HEAD 已提交主线。
// 同步方式为**原地覆盖**：本地常驻服务器（python http.server 8137）的 cwd 锚在 stage-wellington
// 目录 inode 上，rm+rename 会让运行中的服务器整体 404。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, '.zcode-site');
const STAGE = path.join(SITE, 'stage-wellington');
const SNAP = '/tmp/racer-head-hd-deploy';

// 服务器模板沿用上一轮 stage（首轮缺失则报错提示，与主站脚本同一口径）
const CARRY = ['start.sh', 'static-server.mjs'];
for (const f of CARRY) {
  if (!fs.existsSync(path.join(STAGE, f))) throw new Error(`stage-wellington 缺少 ${f}——首轮请先放模板`);
}

const HEAD_TAG = (() => {
  const out = cp.execSync(`git -C ${JSON.stringify(ROOT)} log -1 --format=%h%x20%ct`, { encoding: 'utf8' }).trim();
  const [hash, ct] = out.split(' ');
  return hash && +ct > 0 ? { hash, time: +ct } : null;
})();
const OUT = path.join(SITE, 'stage-wellington.next');
cp.execSync(`rm -rf ${JSON.stringify(SNAP)} ${JSON.stringify(OUT)} && mkdir -p ${JSON.stringify(SNAP)}`);
cp.execSync(`git -C ${JSON.stringify(ROOT)} archive HEAD | tar -x -C ${JSON.stringify(SNAP)}`);
if (fs.existsSync(path.join(SNAP, 'package.json'))) fs.symlinkSync(path.join(ROOT,'node_modules'),path.join(SNAP,'node_modules'),'dir');
if (fs.existsSync(path.join(ROOT, 'maps')) && !fs.existsSync(path.join(SNAP, 'maps')))
  fs.symlinkSync(path.join(ROOT, 'maps'), path.join(SNAP, 'maps'), 'dir'); // nz 全国包从 ROOT/maps 发
cp.execSync(`node ${JSON.stringify(path.join(SNAP, 'build.js'))} --wellington-hd-web ${JSON.stringify(OUT)}`, {
  stdio: 'inherit',
  env: { ...process.env, ...(HEAD_TAG ? { BUILD_REV: HEAD_TAG.hash, BUILD_TIME: String(HEAD_TAG.time) } : {}) },
});

// 原地同步：index.html 覆盖写；data/ 逐项覆盖写并清掉本轮不再产出的陈旧包（烘焙影像包就此退役）。
// 走廊瓦片在 data/corr/tiles/ 子目录，cpSync -r 才能搬动目录项
fs.copyFileSync(path.join(OUT, 'index.html'), path.join(STAGE, 'index.html'));
const fresh = new Set(fs.readdirSync(path.join(OUT, 'data')));
fs.mkdirSync(path.join(STAGE, 'data'), { recursive: true });
for (const f of fs.readdirSync(path.join(STAGE, 'data'))) {
  if (!fresh.has(f)) fs.rmSync(path.join(STAGE, 'data', f), { recursive: true });
}
for (const f of fresh) fs.cpSync(path.join(OUT, 'data', f), path.join(STAGE, 'data', f), { recursive: true });

cp.execSync(`rm -rf ${JSON.stringify(SNAP)} ${JSON.stringify(OUT)}`);
let total = 0;
for (const f of fs.readdirSync(STAGE, { recursive: true })) {
  const p = path.join(STAGE, f);
  if (!fs.statSync(p).isFile()) continue;
  if (f.startsWith('data/')) total += fs.statSync(p).size;
  if (fs.statSync(p).size > 25 * 1024 * 1024) throw new Error(`超 25MB: ${f}`);
}
const files = [...fs.readdirSync(path.join(STAGE, 'data')).map(f => 'data/' + f), 'index.html'];
console.log(`stage-wellington 就绪（新西兰站 nz 融合口味 · HEAD ${HEAD_TAG ? HEAD_TAG.hash : '?'} 快照，${files.length} 个文件 ${(total / 1048576).toFixed(1)}MB 原地覆盖，运行中的服务器无感）`);
