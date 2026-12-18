#!/usr/bin/env node
'use strict';
// fleet 结果矩阵汇总：node harness/fleet-summary.js <runs子目录名>
// 按车型×赛道出矩阵（圈速/复位/有效性），行尾给出全绿统计；--json 输出机器可读
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, 'runs', process.argv[2] || 'fleet-head');
if (!fs.existsSync(dir)) { console.error('# 无结果目录 ' + dir); process.exit(1); }
const rows = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(dir, f)));
    rows.push({ car: d.car || f.split('-')[0], stage: d.stage || f.split('-').slice(1).join('-').replace('.json', ''), lap: d.lap, resets: d.resets, wallMs: d.wallMs });
  } catch (e) { console.error('# 解析失败 ' + f + ': ' + e.message); }
}
const cars = [...new Set(rows.map(r => r.car))].sort();
const stages = [...new Set(rows.map(r => r.stage))].sort();
const head = '车 \\ 赛道      ' + stages.map(s => s.slice(0, 12).padStart(13)).join('');
console.log(head);
const matrix = [];
for (const c of cars) {
  const cells = stages.map(s => {
    const r = rows.find(x => x.car === c && x.stage === s);
    if (!r || !r.lap || !r.lap.last) return '—'.padStart(13);
    const flag = r.lap.valid ? (r.resets ? `${r.resets}r` : 'ok') : 'INVALID';
    return (r.lap.last.toFixed(2) + '·' + flag).padStart(13);
  });
  matrix.push(c.padEnd(14) + cells.join(''));
  console.log(matrix[matrix.length - 1]);
}
const valid = rows.filter(r => r.lap && r.lap.valid && !r.resets).length;
const valid1r = rows.filter(r => r.lap && r.lap.valid && r.resets).length;
const invalid = rows.filter(r => r.lap && !r.lap.valid).length;
const missing = cars.length * stages.length - rows.length;
console.log(`\n# 全干净(有效0复位) ${valid} / 有效带复位 ${valid1r} / 无效 ${invalid} / 缺失 ${missing}（应 ${cars.length * stages.length}）`);
if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
