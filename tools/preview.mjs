#!/usr/bin/env node
// 本地预览：工作树 --web 构建（含未提交改动）→ server/relay.mjs 同端口供静态 + 联机中继
// → src/ 变更自动重建，浏览器刷新即见。发布红线（tools/sites.md）之下，日常改动一律走这里，
// 不为看效果而部署线上站。与 stage-* 的区别：stage 从 git archive HEAD 组装（先提交才生效），
// 预览始终反映当前编辑——这也意味着构建标签取自 HEAD，页面上的 hash 不含在途改动，属预期。
// 用法：npm run preview（PORT 缺省 8140；WEB_SITE=base|japan 换口味，缺省 main 全量）。
// 只监听源码（src、build.js、tools/bundle-runtime.js）；maps/ 重算后请重启预览补拷全国包。
'use strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, watch, writeFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.join(fileURLToPath(import.meta.url), '..', '..');
const OUT = path.join(ROOT, '.zcode-site', 'preview');
const PORT = Number(process.env.PORT || 8140);
const FLAVOR = process.env.WEB_SITE || 'main';

// 换口味时旧包不得残留（--web 只写不清）：记一枚标记，不一致就整目录重来
const flavorMark = path.join(OUT, '.preview-flavor');
if (existsSync(flavorMark) && readFileSync(flavorMark, 'utf8') !== FLAVOR) rmSync(OUT, { recursive: true, force: true });

// PWA 附件（模板引用 manifest/图标）：--web 不产出，从现成 stage 抄，缺了也只是控制台 404
mkdirSync(OUT, { recursive: true });
if (!existsSync(path.join(OUT, 'manifest.webmanifest'))) {
  for (const dir of ['.zcode-site/stage', '.zcode-site/stage-wellington']) {
    if (!existsSync(path.join(ROOT, dir, 'manifest.webmanifest'))) continue;
    for (const f of ['manifest.webmanifest', 'apple-touch-icon.png', 'icon-512.png'])
      if (existsSync(path.join(ROOT, dir, f))) copyFileSync(path.join(ROOT, dir, f), path.join(OUT, f));
    break;
  }
}

function build() {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(ROOT, 'build.js'), '--web', OUT],
    { cwd: ROOT, encoding: 'utf8' });
  const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').pop();
  if (r.status !== 0) console.error(`✗ 重建失败（${((Date.now() - t0) / 1000).toFixed(1)}s，预览保持上一版）：${tail}`);
  else {
    writeFileSync(flavorMark, FLAVOR);
    console.log(`✓ 已重建（${((Date.now() - t0) / 1000).toFixed(1)}s）→ http://127.0.0.1:${PORT}/  ${tail}`);
  }
}

build(); // 首轮全量；失败也照常起服务器——旧版总比没有强，报错留在上面
const relay = spawn(process.execPath, [path.join(ROOT, 'server', 'relay.mjs'), OUT],
  { cwd: ROOT, stdio: 'inherit', env: { ...process.env, PORT: String(PORT) } });
console.log(`本地预览 ${path.relative(ROOT, OUT)}（${FLAVOR}）→ http://127.0.0.1:${PORT}/\n监听 src/：存盘后自动重建，回浏览器刷新即可；Ctrl-C 退出。`);

let timer = null; // 存盘连发合并成一次构建
const schedule = () => { clearTimeout(timer); timer = setTimeout(build, 400); };
watch(path.join(ROOT, 'src'), { recursive: true }, schedule);
for (const f of ['build.js', 'tools/bundle-runtime.js']) watch(path.join(ROOT, f), schedule);

for (const sig of ['SIGINT', 'SIGTERM'])
  process.on(sig, () => { relay.kill(sig); process.exit(); });
