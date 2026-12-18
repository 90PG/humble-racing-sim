#!/usr/bin/env node
'use strict';
// 12 课 AI 标定：逐课跑 AI，记录可达值 → 建议门槛（gold=AI±2%，silver −5%，bronze −10%；low 指标反向放大）
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const H = __dirname;
const LESSONS = JSON.parse(execSync(`node -e "const B=(()=>{const fs=require('fs'),vm=require('vm');const src=fs.readFileSync('${H}/lap.js','utf8');return 'stub'})()" 2>/dev/null; echo '[]'`).toString() || '[]');
// 直接顺序跑（每课短，本地够快；12 课标定不必并行）
const ids = ['launch','brake','slalom','line','lateapex','trail','esses','throttle','hairpin','lapmanfeild','laptsukuba','nordsect'];
const out = {};
for (const id of ids) {
  const j = path.join(H, 'runs', 'cal-' + id + '.json');
  try { fs.unlinkSync(j); } catch {}
  const t0 = Date.now();
  try {
    execSync(`node "${H}/lap.js" --lesson ${id} --json "${j}"`, { stdio: ['ignore', 'pipe', 'pipe'], timeout: 330000 });
    const d = JSON.parse(fs.readFileSync(j));
    out[id] = { v: d.value, medal: d.medal, invalid: d.invalid, resets: d.resets };
    console.log(id.padEnd(13), (d.invalid ? '无效' : String(d.value)), 'medal=' + d.medal, 'resets=' + d.resets, (Date.now() - t0) + 'ms');
  } catch (e) {
    out[id] = { err: String(e).slice(0, 120) };
    console.log(id.padEnd(13), 'ERROR', out[id].err);
  }
}
fs.writeFileSync(path.join(H, 'runs', 'cal-all.json'), JSON.stringify(out, null, 1));
console.log('\n== 建议门槛（gold=AI 可达，silver −5%，bronze −10%）==');
for (const [id, r] of Object.entries(out)) {
  if (r.err || r.invalid) continue;
  console.log(id.padEnd(13), 'AI=' + r.v, '→ bronze/silver/gold');
}
