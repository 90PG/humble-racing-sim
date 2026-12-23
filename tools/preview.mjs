#!/usr/bin/env node
// 本地预览：工作树构建（含未提交改动）→ server/relay.mjs 同端口供静态 → src/ 变更自动重建，
// 浏览器刷新即见。发布红线（tools/sites.md）之下，日常改动一律走这里，不为看效果而部署线上站。
// 端口沿用三常驻服务器约定（tools/sites.md）：8137=新西兰站（node build.js → stage-wellington，
// 与 npm run build 同一产物目录）、8138=base、8139=japan（--web 口味，各自独立目录）；
// main 全量无约定端口，落 8140。PORT 环境变量可覆盖。
// 与 stage/stage-japan 部署目录的区别：那两处从 git archive HEAD 组装（先提交才生效），预览始终
// 反映当前编辑——页面构建标签因此只显示 HEAD hash、不含在途改动，属预期。
// 用法：npm run preview（新西兰站）；WEB_SITE=main|base|japan 换口味。一次只跑一个：三个口味
// 同时起 = 每次存盘触发三份重建，没有意义。只监听源码（src、build.js、tools/bundle-runtime.js）；
// maps/ 重算后请重启预览补拷全国包。
'use strict';
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, watch } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.join(fileURLToPath(import.meta.url), '..', '..');
const SOURCES = ['src', 'build.js', 'tools/bundle-runtime.js'];
const FLAVOR = process.env.WEB_SITE || ''; // 空=新西兰站；main/base/japan=主站 --web 口味
const FLAVORS = {
  '': { port: 8137, out: 'stage-wellington', args: [] },
  base: { port: 8138, out: 'preview-base', args: ['--web'] },
  japan: { port: 8139, out: 'preview-japan', args: ['--web'] },
  main: { port: 8140, out: 'preview-main', args: ['--web'] },
};
const { port, out, args } = FLAVORS[FLAVOR]
  ?? (() => { console.error(`未知 WEB_SITE=${FLAVOR}（可选：main|base|japan，缺省=新西兰站）`); process.exit(1); })();
const OUT = path.join(ROOT, '.zcode-site', out);
const PORT = Number(process.env.PORT || port);

// PWA 附件（page.html 引用 manifest/图标）：构建不产出，从现成 stage 抄，缺了也只是控制台 404
mkdirSync(OUT, { recursive: true });
if (!existsSync(path.join(OUT, 'manifest.webmanifest')))
  for (const dir of ['.zcode-site/stage', '.zcode-site/stage-wellington']) {
    if (path.join(ROOT, dir) === OUT || !existsSync(path.join(ROOT, dir, 'manifest.webmanifest'))) continue;
    for (const f of ['manifest.webmanifest', 'apple-touch-icon.png', 'icon-512.png'])
      if (existsSync(path.join(ROOT, dir, f))) copyFileSync(path.join(ROOT, dir, f), path.join(OUT, f));
    break;
  }

function build() {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(ROOT, 'build.js'), ...args, ...(FLAVOR ? [OUT] : [])],
    { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...(FLAVOR ? { WEB_SITE: FLAVOR } : {}) } });
  const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').pop();
  if (r.status !== 0) console.error(`✗ 重建失败（${((Date.now() - t0) / 1000).toFixed(1)}s，预览保持上一版）：${tail}`);
  else console.log(`✓ 已重建（${((Date.now() - t0) / 1000).toFixed(1)}s）→ http://127.0.0.1:${PORT}/  ${tail}`);
}

build(); // 首轮全量；失败也照常起服务器——旧版总比没有强，报错留在上面
const relay = spawn(process.execPath, [path.join(ROOT, 'server', 'relay.mjs'), OUT],
  { cwd: ROOT, stdio: 'inherit', env: { ...process.env, PORT: String(PORT) } });
console.log(`本地预览 ${path.relative(ROOT, OUT)}（${FLAVOR || '新西兰站'}）→ http://127.0.0.1:${PORT}/\n监听 src/：存盘后自动重建，回浏览器刷新即可；Ctrl-C 退出。`);

let timer = null; // 存盘连发合并成一次构建
const schedule = () => { clearTimeout(timer); timer = setTimeout(build, 400); };
for (const f of SOURCES) watch(path.join(ROOT, f), { recursive: f === 'src' }, schedule);

for (const sig of ['SIGINT', 'SIGTERM'])
  process.on(sig, () => { relay.kill(sig); process.exit(); });
