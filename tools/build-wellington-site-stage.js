#!/usr/bin/env node
// 惠灵顿卫星版·站点 stage 组装（与主站 build-site-stage.js 同一纪律）：
// 组装自 git archive HEAD 的干净快照——线上内容 = 已提交主线，绝不夹带工作树在途改动；
// 仓库 HEAD hash/提交时间经环境变量传给快照 build.js，线上主菜单显示构建标签，
// 访客可据此确认拿到的是最新部署。先跑 node build.js --wellington-hd-web 的行块切片逻辑，
// 服务器脚本（start.sh / static-server.mjs）从上一轮 stage 取出复用，首轮从 site-deploy 模板放入。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, '.zcode-site');
const STAGE = path.join(SITE, 'stage-wellington');
const SNAP = '/tmp/wellington-hd-deploy';

const CARRY = ['start.sh', 'static-server.mjs'];
const carried = {};
for (const f of CARRY) {
  const p = path.join(STAGE, f);
  if (fs.existsSync(p)) carried[f] = fs.readFileSync(p);
  else throw new Error(`stage 缺少 ${f}——首轮请从 site-deploy 模板放入 ${STAGE}`);
}

// HEAD 干净快照 → --wellington-hd-web 构建（影像/地形/地图全外置 data/*.gz + 注入）
// 构建标签：快照目录没有 .git，仓库 HEAD 经环境变量传给 build.js 的 buildTagJson
const HEAD_TAG = (() => {
  try {
    const out = cp.execSync(`git -C ${JSON.stringify(ROOT)} log -1 --format=%h%x20%ct`, { encoding: 'utf8' }).trim();
    const [hash, ct] = out.split(' ');
    return hash && +ct > 0 ? { hash, time: +ct } : null;
  } catch { return null; }
})();
cp.execSync(`rm -rf ${JSON.stringify(SNAP)} && mkdir -p ${JSON.stringify(SNAP)}`);
cp.execSync(`git -C ${JSON.stringify(ROOT)} archive HEAD | tar -x -C ${JSON.stringify(SNAP)}`);
if (fs.existsSync(path.join(SNAP, 'package.json'))) fs.symlinkSync(path.join(ROOT,'node_modules'),path.join(SNAP,'node_modules'),'dir');
if (fs.existsSync(path.join(ROOT, 'maps')) && !fs.existsSync(path.join(SNAP, 'maps')))
  fs.symlinkSync(path.join(ROOT, 'maps'), path.join(SNAP, 'maps'), 'dir'); // maps/ 不入库但 --wellington-hd-web 要从快照读 nz 全国包（与主站 build-site-stage.js 同款）
const STAGE_NEXT = STAGE + '.next';
cp.execSync(`node ${JSON.stringify(path.join(SNAP, 'build.js'))} --wellington-hd-web ${JSON.stringify(STAGE_NEXT)}`, {
  stdio: 'inherit',
  env: HEAD_TAG ? { ...process.env, BUILD_REV: HEAD_TAG.hash, BUILD_TIME: String(HEAD_TAG.time) } : process.env,
});
fs.rmSync(STAGE, { recursive: true, force: true });
fs.renameSync(STAGE_NEXT, STAGE);
for (const f of CARRY) fs.writeFileSync(path.join(STAGE, f), carried[f]);
cp.execSync(`rm -rf ${JSON.stringify(SNAP)}`);

// 体积契约：单文件 ≤25MB（行块切片保证）
for (const f of fs.readdirSync(STAGE, { recursive: true })) {
  const p = path.join(STAGE, f);
  if (fs.statSync(p).isFile() && fs.statSync(p).size > 25 * 1024 * 1024) throw new Error(`超 25MB: ${f}`);
}
console.log(`惠灵顿卫星版 stage 就绪（HEAD ${HEAD_TAG ? HEAD_TAG.hash : '无标签'} 快照 + 外置包），全部文件 ≤25MB`);
