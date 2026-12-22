#!/usr/bin/env node
// 主站（base 口味）stage 刷新：内容 = git archive HEAD 已提交主线，绝不夹带工作树在途改动。
// 三站化后主站=「真实赛道 + 随机拉力 + 北京」：WEB_SITE=base 让 build --web 裁掉两国索引与
// 惠灵顿旧段（惠灵顿体验整体迁往新西兰站，日本全国迁往日本站）。
// 同步方式为**原地覆盖**而非整目录 rename——本地常驻服务器（python http.server 等）的 cwd 锚在
// stage 目录 inode 上，rm+rename 会让运行中的服务器整体 404。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, '.zcode-site');
const STAGE = path.join(SITE, 'stage');
const SNAP = '/tmp/racer-head-deploy';

// 保留站点已有的 PWA 附件，首次构建从提交快照读取。
// 服务器脚本不再 carry：start.sh 改由本脚本生成（联机中继随主站，466），relay.mjs 从 HEAD 快照取
const CARRY = ['apple-touch-icon.png', 'icon-512.png', 'manifest.webmanifest'];
const carried = {};
for (const f of CARRY) {
  for (const dir of [STAGE, path.join(SITE, 'stage-wellington')]) {
    const p = path.join(dir, f);
    if (fs.existsSync(p)) { carried[f] = fs.readFileSync(p); break; }
  }
}

// HEAD 干净快照 → --web 构建（WEB_SITE=base：裁两国索引/惠灵顿旧段，包只发北京）
// 构建标签（主菜单 hash+提交时间）：快照目录没有 .git，仓库 HEAD 经环境变量传给 build.js 的 buildTagJson
const HEAD_TAG = (() => {
  try {
    const out = cp.execSync(`git -C ${JSON.stringify(ROOT)} log -1 --format=%h%x20%ct`, { encoding: 'utf8' }).trim();
    const [hash, ct] = out.split(' ');
    return hash && +ct > 0 ? { hash, time: +ct } : null;
  } catch { return null; }
})();
const STAGE_NEXT = STAGE + '.next'; // 先建到旁目录：--web 失败不毁上一轮 stage
cp.execSync(`rm -rf ${JSON.stringify(SNAP)} ${JSON.stringify(STAGE_NEXT)} && mkdir -p ${JSON.stringify(SNAP)}`);
cp.execSync(`git -C ${JSON.stringify(ROOT)} archive HEAD | tar -x -C ${JSON.stringify(SNAP)}`);
if (fs.existsSync(path.join(SNAP, 'package.json'))) fs.symlinkSync(path.join(ROOT,'node_modules'),path.join(SNAP,'node_modules'),'dir');
if (fs.existsSync(path.join(ROOT, 'maps')) && !fs.existsSync(path.join(SNAP, 'maps')))
  fs.symlinkSync(path.join(ROOT, 'maps'), path.join(SNAP, 'maps'), 'dir'); // maps/ 不入库但 --web 要从 ROOT/maps 拷世界包
cp.execSync(`node ${JSON.stringify(path.join(SNAP, 'build.js'))} --web ${JSON.stringify(STAGE_NEXT)}`, {
  stdio: 'inherit',
  env: { ...process.env, WEB_SITE: 'base', ...(HEAD_TAG ? { BUILD_REV: HEAD_TAG.hash, BUILD_TIME: String(HEAD_TAG.time) } : {}) },
});

// 原地同步：index.html 覆盖写；data/ 逐文件覆盖写并清掉本轮不再产出的陈旧包（保持服务器 cwd 有效）
fs.mkdirSync(STAGE, { recursive: true });
fs.copyFileSync(path.join(STAGE_NEXT, 'index.html'), path.join(STAGE, 'index.html'));
const fresh = new Set(fs.readdirSync(path.join(STAGE_NEXT, 'data')));
fs.mkdirSync(path.join(STAGE, 'data'), { recursive: true });
for (const f of fs.readdirSync(path.join(STAGE, 'data'))) if (!fresh.has(f)) fs.rmSync(path.join(STAGE, 'data', f));
for (const f of fresh) fs.copyFileSync(path.join(STAGE_NEXT, 'data', f), path.join(STAGE, 'data', f));
for (const f of CARRY) fs.writeFileSync(path.join(STAGE, f), carried[f] ?? fs.readFileSync(path.join(SNAP, 'server/site', f)));

// 服务器形态（联机房间赛，466）：start.sh 起单进程 node = 静态站点 + WS 房间中继（同一端口，
// WS 升级 /ws）。中继只做房间登记与字节转发，零游戏逻辑；三站页面共用主站的房间池
const relaySrc = path.join(SNAP, 'server', 'relay.mjs');
if (!fs.existsSync(relaySrc)) throw new Error('HEAD 快照缺 server/relay.mjs——先提交联机中继服务器再刷 stage');
fs.copyFileSync(relaySrc, path.join(STAGE, 'relay.mjs'));
fs.copyFileSync(path.join(SNAP, 'server', 'room.mjs'), path.join(STAGE, 'room.mjs'));
for(const file of ['resident-schedule.mjs','resident-service.mjs','resident-traffic.mjs'])
  fs.copyFileSync(path.join(SNAP,'server',file),path.join(STAGE,file));
const residentGraph=path.join(STAGE,'wellington-traffic.gz');
if(process.env.BUILD_RESIDENT_TRAFFIC==='1'){
  cp.execFileSync(process.execPath,[path.join(SNAP,'tools/build-wellington-traffic.mjs'),residentGraph],{stdio:'inherit'});
}else fs.rmSync(residentGraph,{force:true});
fs.rmSync(path.join(STAGE, 'static-server.mjs'), { force: true }); // 旧静态模板退役，别再打进包
fs.writeFileSync(path.join(STAGE, 'start.sh'), `#!/usr/bin/env bash
# 主站 start.sh：单进程 node = 静态站点 + 联机房间中继（同一端口，WS 升级 /ws）。见 server/relay.mjs
set -euo pipefail
cd "$(dirname "\${BASH_SOURCE[0]}")"
export PORT="\${PORT:-3000}"
exec node relay.mjs .
`, {mode:0o755});
cp.execSync(`rm -rf ${JSON.stringify(SNAP)} ${JSON.stringify(STAGE_NEXT)}`);

// 体积契约：单文件 ≤25MB（公开站点硬限制），总包数与总量一并报告
let total = 0;
for (const f of fs.readdirSync(STAGE, { recursive: true })) {
  const p = path.join(STAGE, f);
  if (!fs.statSync(p).isFile()) continue;
  if (f.startsWith('data/')) total += fs.statSync(p).size;
  if (fs.statSync(p).size > 25 * 1024 * 1024) throw new Error(`超 25MB: ${f}`);
}
const files = fs.readdirSync(path.join(STAGE, 'data')).map(f => 'data/' + f);
console.log(`stage 就绪（base 口味 · HEAD ${HEAD_TAG ? HEAD_TAG.hash : '?'} 快照）：页面 + ${files.length} 个数据包 ${(total / 1048576).toFixed(1)}MB，原地覆盖，运行中的服务器无感`);
