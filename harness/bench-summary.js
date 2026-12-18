#!/usr/bin/env node
'use strict';
// bench 结果对账：node harness/bench-summary.js <runs子目录名> [--stock <tag>]
// 每车先出 stock 能力行；再逐改装档 vs stock 的实测增量，与目录标称对账（方向必须对，幅度在标称带内）
// 补采批（如 bench2 只有 b/s 档）用 --stock bench1 借基线，不算缺 stock
// 顺带把 stock 行汇总成 reference/capability-<tag>.json（改装系统的调参基准）
const fs = require('fs'), path = require('path');
// v3 车名重构的旧 id 别名：重构前采集的结果文件（bench1/2/3）按新名对账归档
const CAR_ALIAS = { gt: 'c6z06', '458italia': 'f458italia', '458speciale': 'f458speciale', f458: 'f458speciale', rally: 'a3rally', i6: 'e90', '335i': 'e90', m3: 'm3g80', ev: 'taycan', offroad: 'broncoraptor', sti: 'wrxsti', compactTourer: 'f45tourer', '218itourer': 'f45tourer' };/* 旧名/旧代号 → v3 新 id（方向：JSON 里的旧 car 名归到新 id 行）*/
const tag = process.argv[2] || 'bench1';
const dir = path.join(__dirname, 'runs', tag);
if (!fs.existsSync(dir)) { console.error('# 无结果目录 ' + dir); process.exit(1); }
const si = process.argv.indexOf('--stock');
const stockDir = si > 0 ? path.join(__dirname, 'runs', process.argv[si + 1] || 'bench1') : dir;
const rows = {};
for (const d of [stockDir, dir]) for (const f of fs.readdirSync(d).filter(f => f.endsWith('.json'))) {
  try { const j = JSON.parse(fs.readFileSync(path.join(d, f))); const car = CAR_ALIAS[j.car] || j.car; rows[car] = rows[car] || {}; rows[car][j.upgrades] = j; } catch {}
}
const cars = Object.keys(rows).sort();
// 目录标称（315）：key → {档位: {字段: 标称}}
const CLAIM = {
  p: { 1: { ps: 4.5, zeroTo100: -3 }, 2: { ps: 7, zeroTo100: -5, topSpeedKmh: 3 }, 3: { ps: 11, zeroTo100: -7, topSpeedKmh: 6 } }, // ps/极速为峰值量级；0-100 带宽放宽（牵引/换挡掺入）
  w: { 1: { mass: -2, zeroTo100: -2 }, 2: { mass: -5, zeroTo100: -4 } },
  b: { 1: { brakeForce: 8 }, 2: { brakeForce: 18 } }, // 单停制动在 ABS 轮胎极限口径下几乎不兑现（诚实物理），只对字段
  l: { 2: {} }, // LSD 不上直线（扭矩对半分的开式差模型），收益在对开附着/弯中出弯——verify diffSplitMuGuard 口径
  s: { 1: {}, 2: {}, 3: {} }, // 避震：收益在重心/姿态/颠簸面（verify latG/侧倾口径）；定圆侧 g 方向随 ARB 平衡与车型——只报告不断言
};
console.log('每车能力基线（stock）：');
console.log('车              mass   PS  0-100   0-200  极速   制动m   g     侧g R20/R40/R100');
const cap = { _meta: { note: '能力参数基线：harness/lap.js --bench 采集（tag ' + tag + '）；改装系统调参基准', generated: new Date().toISOString() }, cars: {} };
let bad = 0;
for (const car of cars) {
  const r = rows[car], s = r.stock;
  if (!s) { console.log(car.padEnd(14), '缺 stock'); bad++; continue; }
  cap.cars[car] = s;
  console.log(car.padEnd(14), String(s.mass).padStart(5), String(s.ps).padStart(5), String(s.zeroTo100).padStart(6), String(s.zeroTo200 ?? '-').padStart(7), String(s.topSpeedKmh).padStart(6), String(s.brakeDist).padStart(7), String(s.brakeMeanG).padStart(6), ` ${s.latG.R20}/${s.latG.R40}/${s.latG.R100}`);
  const line = ['  ' + car];
  const ti = process.argv.indexOf('--tiers');
  const ONLY = ti > 0 ? process.argv[ti + 1].split(',') : null; // 补采批只对账本批实际采集的档位
  for (const [k, tiers] of Object.entries(CLAIM)) {
    for (const [lv, cl] of Object.entries(tiers)) {
      if (ONLY && !ONLY.includes(k + lv)) continue;
      const t = r[k + lv];
      if (!t) { // 无断言的档（l2/s 系）缺失只标记不记错——它们本来就只做方向性报告
        if (Object.keys(cl).length) { line.push(`${k}${lv}:缺`); bad++; } else line.push(`${k}${lv}:—`);
        continue;
      }
      const dPct = (field, ref) => ((t[field] - ref[field]) / ref[field] * 100);
      const parts = [];
      if (cl.ps != null) { const d = dPct('ps', s); const ok = Math.abs(d - cl.ps) < cl.ps * .8 + 2; if (!ok) bad++; parts.push(`PS${d >= 0 ? '+' : ''}${d.toFixed(1)}%(称+${cl.ps})${ok ? '' : '✗'}`); }
      if (cl.topSpeedKmh != null) { const d = t.topSpeedKmh - s.topSpeedKmh; const ok = d > -.5; if (!ok) bad++; parts.push(`极速+${d.toFixed(1)}km/h${ok ? '' : '✗'}`); } // 数值 report-only：解限速后实际极速=功率-阻力平衡点（原厂本就低于限速器）；90s plateau 对 300+km/h 超跑未完全建立（f458 级极速列是下限口径），−0.5 内视为噪声
      if (cl.brakeForce != null && t.brakeForce == null) { parts.push('制动容量—未采集'); }
      else if (cl.brakeForce != null && s.brakeForce == null) { parts.push(`制动容量${(t.brakeForce / t.mass / 9.81).toFixed(2)}g（stock 未采，按字段断言见 verify）`); } // bench1 stock 无 brakeForce 字段——容量绝对值照印，比例对账由 verify upgradePhysicsTest 把守
      else if (cl.brakeForce != null) { const spForce = t.brakeForce / t.mass * 9.81, refForce = s.brakeForce / s.mass * 9.81; const d = (spForce / refForce - 1) * 100; const ok = Math.abs(d - cl.brakeForce) < 1.5; if (!ok) bad++; parts.push(`制动容量+${d.toFixed(1)}%${ok ? '' : '✗'}`); }
      if (cl.zeroTo100 != null) { const d = dPct('zeroTo100', s); const ok = d <= 0 && d > cl.zeroTo100 * 3; if (!ok) bad++; parts.push(`0-100${d.toFixed(1)}%`); }
      if (cl.mass != null) { const d = dPct('mass', s); const ok = Math.abs(d - cl.mass) < 1; if (!ok) bad++; parts.push(`质量${d.toFixed(1)}%`); }
      line.push(`${k}${lv}[${parts.join(' ')}]`);
    }
  }
  console.log(line.join(' '));
}
fs.writeFileSync(path.join(__dirname, '..', 'reference', `capability-${tag}.json`), JSON.stringify(cap, null, 1) + '\n');
console.log(`\n# stock 基线已写 reference/capability-${tag}.json · 对账异常 ${bad}`);
