#!/usr/bin/env node
'use strict';
// PLAN_KT 扫描：rsync 后远程批量跑 KT×赛道×车 矩阵，回收结果
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const LOCAL = path.join(__dirname, 'runs', 'kt-sweep');
fs.mkdirSync(LOCAL, { recursive: true });
const KTS = ['0.45', '0.35', '0.30'];
const JOBS = [
  ['gryaris', 'manfeild', 3], ['na8', 'manfeild', 3],
  ['gr86', 'tsukuba', 3], ['na8', 'goldenport', 3], ['gryaris', 'tsukuba', 3],
  ['gt', 'manfeild', 3], ['m3', 'tsukuba', 3], ['f458', 'manfeild', 3],
];
console.log('# rsync…');
execSync(`rsync -a --delete "${ROOT}/src" "${ROOT}/harness/lap.js" junhao@10.0.1.79:~/racing/`, { stdio: 'inherit' });
const lines = [];
for (const kt of KTS) for (const [car, st, laps] of JOBS) lines.push(`${kt} ${car} ${st} ${laps}`);
fs.writeFileSync(path.join(LOCAL, '_jobs.txt'), lines.join('\n') + '\n');
execSync(`ssh junhao@10.0.1.79 'setopt NULL_GLOB; mkdir -p ~/racing/out/kt; rm -f ~/racing/out/kt/*.json ~/racing/out/kt/_done'`);
execFileSyncLines();
function execFileSyncLines() {
  require('child_process').execFileSync('ssh', ['junhao@10.0.1.79', 'cat > ~/racing/out/kt/jobs.txt'], { input: lines.join('\n') + '\n' });
}
execSync(`rsync -a "${__dirname}/kt-run.sh" junhao@10.0.1.79:~/racing/`);
execSync(`ssh junhao@10.0.1.79 'export PATH=/opt/homebrew/bin:$PATH; chmod +x ~/racing/kt-run.sh; zsh ~/racing/kt-run.sh'`, { timeout: 3600000 });
execSync(`rsync -a junhao@10.0.1.79:~/racing/out/kt/ "${LOCAL}/"`);
// 汇总：与基线（KT=.6 fleet 值）对比
const base = { 'gryaris-manfeild': 87.57, 'na8-manfeild': 101.48, 'gr86-tsukuba': 70.33, 'na8-goldenport': 99.68, 'gryaris-tsukuba': 66.9, 'gt-manfeild': 83.7, 'm3-tsukuba': 65.1, 'f458-manfeild': 77.8 };
const rows = [];
for (const f of fs.readdirSync(LOCAL).filter(f => f.startsWith('kt') && f.endsWith('.json'))) {
  const d = JSON.parse(fs.readFileSync(path.join(LOCAL, f)));
  const m = f.match(/^kt([\d.]+)-(.+)-(.+)\.json$/);
  rows.push({ kt: m[1], id: m[2] + '-' + m[3], lap: d.lap.last, resets: d.resets, valid: d.lap.valid });
}
for (const kt of KTS) {
  console.log('== PLAN_KT=' + kt);
  for (const r of rows.filter(r => r.kt === kt).sort((a, b) => a.id.localeCompare(b.id))) {
    const b = base[r.id];
    console.log('  ' + r.id.padEnd(20), r.lap.toFixed(2), 'Δ=' + (b ? (r.lap - b >= 0 ? '+' : '') + (r.lap - b).toFixed(2) : '-'), r.resets + 'r', r.valid ? 'ok' : 'INVALID');
  }
}
