#!/usr/bin/env node
'use strict';
// 远程 fleet 跑批：本地生成任务清单 → rsync 代码到 10.0.1.79 → 远端 nohup 并行跑 lap.js → 轮询 → 回收结果
// 用法：node harness/fleet-remote.js [--cars gt,f458,...] [--stages manfeild,...] [--laps 3] [--tag NAME] [--jobs N] [--skip-existing]
//       [--upgrades p3w2b2l3s3]：满改口径验证（AI 计划链吃改装包络）——任务行带第 4 列改装签名
const { execFileSync, execSync } = require('child_process');
const fs = require('fs'), path = require('path');

const argv = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) argv[a.slice(2)] = process.argv[i + 1] == null || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1], i += (argv[a.slice(2)] === true ? 0 : 1);
}
const ROOT = path.join(__dirname, '..');
const TAG = argv.tag || 'fleet';
const LOCAL_OUT = path.join(__dirname, 'runs', TAG);
const REMOTE = 'junhao@10.0.1.79';
const RDIR = '~/racing';
const CARS = (argv.cars || 'c6z06,458italia,458speciale,a3rally,335i,m3g80,taycan,broncoraptor,wrxsti,ek9,s2000,na8,gryaris,gr86,218itourer').split(',');
const STAGES_LAPS = { manfeild: 3, tsukuba: 3, 'laguna-seca': 3, okayama: 3, 'fuji-speedway': 3, bathurst: 3, spa: 3, suzuka: 3, interlagos: 3, goldenport: 3, nordschleife: 1 };
const stages = argv.stages ? argv.stages.split(',') : Object.keys(STAGES_LAPS);
const PAR = +(argv.jobs || 8);

fs.mkdirSync(LOCAL_OUT, { recursive: true });

// 1) 同步代码（src + lap.js）
console.log('# rsync src → remote…');
execSync(`rsync -a --delete "${ROOT}/src" "${ROOT}/harness/lap.js" ${REMOTE}:${RDIR}/`, { stdio: 'inherit' });

// 2) 任务清单（远端输出到 ~/racing/out/TAG/）
const jobs = [];
const UPG = argv.upgrades || '';
for (const st of stages) for (const car of CARS) {
  if (argv['skip-existing'] && fs.existsSync(path.join(LOCAL_OUT, `${car}-${st}.json`))) continue;
  jobs.push(`${car} ${st} ${argv.laps || STAGES_LAPS[st]}${UPG ? ' ' + UPG : ''}`);
}
console.log('# 任务数 ' + jobs.length + '，并行 ' + PAR);
if (!jobs.length) { console.log('# 无任务'); process.exit(0); }
fs.writeFileSync(path.join(LOCAL_OUT, '_jobs.txt'), jobs.join('\n') + '\n');
execSync(`ssh ${REMOTE} 'mkdir -p ${RDIR}/out/${TAG}'`);
execFileSync('ssh', [REMOTE, `cat > ${RDIR}/out/${TAG}/jobs.txt`], { input: jobs.join('\n') + '\n' });

// 3) 远端起 nohup 批量（幂等：已跑着的 fleet-run 不重复起）
execSync(`rsync -a "${__dirname}/fleet-run.sh" ${REMOTE}:${RDIR}/`);
execSync(`ssh ${REMOTE} 'export PATH=/opt/homebrew/bin:$PATH; cd ${RDIR}; chmod +x fleet-run.sh; pgrep -f "fleet-run.sh ${TAG}" >/dev/null || nohup zsh fleet-run.sh ${TAG} ${PAR} > out/${TAG}/_runner.log 2>&1 &'`);

// 4) 轮询远端进度，完成一个回收一个
const total = jobs.length;
let done = 0, lastPrint = 0;
for (;;) {
  const remoteList = execSync(`ssh ${REMOTE} 'setopt NULL_GLOB; ls ${RDIR}/out/${TAG}/*.json 2>/dev/null | wc -l; ls ${RDIR}/out/${TAG}/_done 2>/dev/null; true'`, { encoding: 'utf8' });
  const remoteDone = +remoteList.split('\n')[0];
  // 回收新完成的
  execSync(`rsync -a ${REMOTE}:${RDIR}/out/${TAG}/ "${LOCAL_OUT}/"`);
  const localDone = fs.readdirSync(LOCAL_OUT).filter(f => f.endsWith('.json')).length;
  if (localDone !== done || Date.now() - lastPrint > 60000) {
    done = localDone;
    lastPrint = Date.now();
    console.log(`# 进度 ${localDone}/${total}` + (remoteList.includes('_done') ? '（远端已跑完，收尾回收）' : ''));
  }
  if (localDone >= total) break;
  if (remoteList.includes('_done') && remoteDone + 0 >= total) continue;
  execSync('sleep 20');
}

// 5) 汇总
let rows = [];
for (const f of fs.readdirSync(LOCAL_OUT).filter(f => f.endsWith('.json'))) {
  const d = JSON.parse(fs.readFileSync(path.join(LOCAL_OUT, f)));
  rows.push([(d.lap && d.lap.last ? d.lap.last.toFixed(2) : '—').padStart(8), d.resets + 'r', (d.lap && d.lap.valid ? 'ok' : 'INVALID').padEnd(7), f.replace('.json', '')].join(' '));
}
rows.sort((a, b) => a.slice(-30).localeCompare(b.slice(-30)));
console.log(rows.join('\n'));
console.log(`\n# 完成 ${rows.length}/${total}，结果在 harness/runs/${TAG}/`);
