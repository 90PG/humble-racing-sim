#!/usr/bin/env node
'use strict';
// 远程能力台架批：15 车 × 15 档（stock + 13 个改装档 + 满改）的标准化参数表采集
// 用法：node harness/bench-remote.js [--tag bench1] [--jobs N] [--cars gt,na8] [--tiers s1,s2,s3]
// 每车档位：stock / p1 p2 p3 / w1 w2 / b1 b2 / l1 l2 l3 / s1 s2 s3 / p3w2b2l3s3 → out/TAG/<car>-<档>.json
const { execFileSync, execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const argv = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) argv[a.slice(2)] = process.argv[i + 1] == null || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1], i += (argv[a.slice(2)] === true ? 0 : 1);
}
const ROOT = path.join(__dirname, '..');
const TAG = argv.tag || 'bench1';
const LOCAL_OUT = path.join(__dirname, 'runs', TAG);
const REMOTE = 'junhao@10.0.1.79', RDIR = '~/racing';
const CARS = (argv.cars || 'c6z06,f458italia,f458speciale,a3rally,e90,m3g80,taycan,broncoraptor,wrxsti,ek9,s2000,na8,gryaris,gr86,f45tourer').split(',');/* v3 车名重构：458italia→f458italia · 458speciale→f458speciale · 335i→e90 · 218itourer→f45tourer */
const TIERS = argv.tiers ? argv.tiers.split(',') : ['-', 'p1', 'p2', 'p3', 'w1', 'w2', 'b1', 'b2', 'l1', 'l2', 'l3', 's1', 's2', 's3', 'p3w2b2l3s3'];
const PAR = +(argv.jobs || 10);
fs.mkdirSync(LOCAL_OUT, { recursive: true });

console.log('# rsync src+lap.js+bench-run.sh → remote…');
execSync(`rsync -a --delete "${ROOT}/src" "${ROOT}/harness/lap.js" "${ROOT}/harness/bench-run.sh" ${REMOTE}:${RDIR}/`, { stdio: 'inherit' });
const jobs = [];
for (const car of CARS) for (const tier of TIERS) jobs.push(`${car} ${tier}`);
console.log('# 任务数 ' + jobs.length + '，并行 ' + PAR);
execSync(`ssh ${REMOTE} 'mkdir -p ${RDIR}/out/${TAG}'`);
execFileSync('ssh', [REMOTE, `cat > ${RDIR}/out/${TAG}/jobs.txt`], { input: jobs.join('\n') + '\n' });
execSync(`ssh ${REMOTE} 'export PATH=/opt/homebrew/bin:$PATH; cd ${RDIR}; chmod +x bench-run.sh; pgrep -f "bench-run.sh ${TAG}" >/dev/null || nohup zsh bench-run.sh ${TAG} ${PAR} > out/${TAG}/_runner.log 2>&1 &'`);
const total = jobs.length;
for (;;) {
  const remoteList = execSync(`ssh ${REMOTE} 'find ${RDIR}/out/${TAG} -name "*.json" | wc -l; test -f ${RDIR}/out/${TAG}/_done && echo DONE; true'`, { encoding: 'utf8' });
  const done = +remoteList.split('\n')[0];
  execSync(`rsync -a ${REMOTE}:${RDIR}/out/${TAG}/ "${LOCAL_OUT}/"`);
  const localDone = fs.readdirSync(LOCAL_OUT).filter(f => f.endsWith('.json')).length;
  console.log(`# 进度 ${localDone}/${total}` + (remoteList.includes('DONE') ? '（远端跑完）' : ''));
  if (localDone >= total) break;
  if (remoteList.includes('DONE') && done >= total) continue;
  execSync('sleep 15');
}
console.log('# 完成，结果在 harness/runs/' + TAG + '/');
