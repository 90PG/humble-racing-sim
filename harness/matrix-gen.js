#!/usr/bin/env node
'use strict';
// 泛化矩阵：AI 双操作层（analog 模拟量直写 / keys 键盘执行器）+ 二值键盘臂（bang h=.03）
// × 全车队 15 车 × 赛道组：真实赛道全量 11 条（RT01-RT11，含铃鹿立交/纽北两条流送赛道）
//   + 4 个拉力组合（bayin 高原碎石+泥带 ×2 种子 · muchen 竹林湿滑+碎石带 · changbai 雪地基底+薄冰带）
// 验收口径（"不是综合的，而是都快"）：逐格 pace parity——keys 每格都须与 analog 等速（慢>0.5% 或多复位即失败行），
// bang 每格都须可用（慢>3% 或复位>1 即失败行）；禁止任何平均化叙述。
// 运行模型（分离式，本机可随时断电）：
//   node harness/matrix-gen.js          # 同步源码到 10.0.1.79 并 nohup 分离启动，本地立即退出
//   node harness/matrix-gen.js --fetch  # 回收结果 + 逐格汇总（跑没跑完都会汇总已完成的格，并报完成度）
// 结果常驻远端 ~/racing/out/gen/（跑完写 _done）。远端 node 钉死官方分发包 v26.7.0（~/racing/node26/bin），
// 与开发机同引擎，数字逐位可比（对账过 01:03.533 逐毫秒一致）。
// 拉力段 headless 口径：placeLongSurfaces 过渡带已补装（与游戏同序同 trng）、桥位接触走 track.long /
// streamCircuit 流式同款（多层扫掠+ref cap）——绝对圈时不主张与游戏一致，作动层 A/B 两臂同地形恒有效。
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const LOCAL = path.join(__dirname, 'runs', 'matrix-gen');
fs.mkdirSync(LOCAL, { recursive: true });
const CARS = ['c6z06','f458italia','f458speciale','a3rally','e90','m3g80','taycan','broncoraptor','wrxsti','ek9','s2000','na8','gryaris','gr86','f45tourer'];
const TRACKS = ['tsukuba','manfeild','laguna-seca','okayama','fuji-speedway','bathurst','spa','suzuka','interlagos','nordschleife','goldenport'];
const RALLY = [['bayin',4242],['bayin',4243],['muchen',4242],['changbai',4242]];
// bang 臂滞回 .06（转向需求死区，归一化角 ≈3.4°）：「玩家满意即松键」的数字转向模型。.03（1.7°）对高速弯
// 的 AI 需求噪声太窄——键在边界层每帧按放（taycan@tsukuba 实测 54 Hz 抖颤、斜坡建不起来、误差 28 m 慢 213%）；
// .06 是全程实际跑过并 485/495 可用的实证标定（此前 runner zsh 不分词把 --hyst 丢了，.06 意外成为唯一有效口径）
const ARMS = [['analog',null],['keys',null],['bang','.06']];
const FETCH = process.argv.includes('--fetch');
const RALLY_ONLY = process.argv.includes('--rally'); // --rally：只跑拉力组（环线结果保留在 out/gen，不清）
const CIRCUITS_ONLY = process.argv.includes('--circuits'); // --circuits：只跑环线组（拉力结果保留，不清）——拉力/环线分批跑时的另一半

const lines = [];
const trackList = RALLY_ONLY ? [] : TRACKS, rallyList = CIRCUITS_ONLY ? [] : RALLY; // 分批旗标各去一组；全量=环线+拉力（fetch 恒全量计数）
for (const car of CARS) for (const st of trackList) for (const [arm, hyst] of ARMS)
  lines.push(`${arm} ${car} ${st} 2 ${hyst || '-'} -`);
for (const [st, seed] of rallyList) for (const car of CARS) for (const [arm, hyst] of ARMS)
  lines.push(`${arm} ${car} ${st} 2 ${hyst || '-'} ${seed}`);

if (!FETCH && (process.argv.includes('--help') || process.argv.includes('-h'))) { // 不带 --fetch 的任何调用都会启动跑批——查用法必须显式退出（--help 曾真的全量重跑并把工作树扫上远端）
  console.log('用法：node harness/matrix-gen.js            # 启动全量批（环线495+拉力180）\n' +
    '      node harness/matrix-gen.js --rally     # 只跑拉力组（环线结果保留）\n' +
    '      node harness/matrix-gen.js --circuits  # 只跑环线组（拉力结果保留）\n' +
    '      加 --clean：只发 git archive HEAD 快照（防工作树 WIP 污染）\n' +
    '      node harness/matrix-gen.js --fetch     # 回收 + 逐格汇总');
  process.exit(0);
}

if (!FETCH) {
  console.log('# jobs=' + lines.length);
  fs.writeFileSync(path.join(LOCAL, '_jobs.txt'), lines.join('\n') + '\n');
  // --clean：只发 git archive HEAD 导出的干净快照（harness/runs/clean-src，须先导出）——
  // 工作树常有未提交 WIP，00:17 批就把它扫进远端造成结果与本地不一致（证据：批 m3g80 193.9 s 完赛 vs 本地同种子 DNF）
  const clean = process.argv.includes('--clean');
  if (clean && !fs.existsSync(`${ROOT}/harness/runs/clean-src/src/js/simulation/driver-ai/450-plan-track.mjs`)) {
    console.error('# --clean 需要 clean-src 快照：rm -rf harness/runs/clean-src && mkdir -p harness/runs/clean-src && git archive HEAD src | tar -x -C harness/runs/clean-src');
    process.exit(1);
  }
  const srcPath = clean ? `${ROOT}/harness/runs/clean-src/src` : `${ROOT}/src`;
  console.log('# rsync 源码…' + (clean ? '（--clean 快照）' : '（工作树！）'));
  execSync(`rsync -a --delete "${srcPath}" "${ROOT}/harness/probe-control.js" "${ROOT}/harness/matrix-run.sh" junhao@10.0.1.79:~/racing/`, { stdio: 'inherit' });
  // 分批只清自己那一组的旧结果（另一组保留）；全量模式照旧清空。
  // 环线作业名无种子段，glob 以赛道名锚定（laguna-seca/fuji-speedway 带 '-'，花括号展开无碍）
  const RSTAGES = 'bayin,muchen,danxia,duku,changbai', CSTAGES = TRACKS.join(',');
  const del = RALLY_ONLY
    ? `rm -f ~/racing/out/gen/{analog,keys,bang}-*-{${RSTAGES}}*.json ~/racing/out/gen/{analog,keys,bang}-*-{${RSTAGES}}*.log`
    : CIRCUITS_ONLY
    ? `rm -f ~/racing/out/gen/{analog,keys,bang}-*-{${CSTAGES}}.json ~/racing/out/gen/{analog,keys,bang}-*-{${CSTAGES}}*.log`
    : 'rm -f ~/racing/out/gen/*.json ~/racing/out/gen/*.log';
  execSync(`ssh junhao@10.0.1.79 'setopt NULL_GLOB; mkdir -p ~/racing/out/gen && ${del} && rm -f ~/racing/out/gen/_done && cat > ~/racing/out/gen/jobs.txt'`, { input: lines.join('\n') + '\n', stdio: ['pipe', 'ignore', 'inherit'] });
  // 分离启动：nohup 免 SIGHUP，本机断开/关机都不影响远端跑批
  execSync(`ssh junhao@10.0.1.79 'export PATH=/opt/homebrew/bin:$PATH; chmod +x ~/racing/matrix-run.sh; cd ~/racing && nohup zsh matrix-run.sh > out/gen/run.log 2>&1 < /dev/null & disown; sleep 2; pgrep -fl probe-control | wc -l'`, { stdio: 'inherit' });
  console.log('# 已分离式启动（本机可随时断开）。跑完写远端 ~/racing/out/gen/_done');
  console.log('# 回收汇总：node harness/matrix-gen.js --fetch');
  process.exit(0);
}

// ---------- --fetch：回收 + 逐格汇总 ----------
execSync(`rsync -a --delete junhao@10.0.1.79:~/racing/out/gen/ "${LOCAL}/"`, { stdio: 'inherit' }); // --delete：本地镜像远端，清掉旧批残留
const done = fs.existsSync(path.join(LOCAL, '_done')); // 镜像之后再查：写在 rsync 前会永远读到上一批的旧值
const jobs = fs.readFileSync(path.join(LOCAL, 'jobs.txt'), 'utf8').trim().split('\n').length; // 远端镜像件（--delete 会清本地独有的 _jobs.txt）
// 完成度按本批作业名单对（--rally 模式下 out/gen 还留着上一批的环线结果，数文件总数会虚高）
const names = lines.map(l => { const [arm, car, st, , , seed] = l.split(' '); return `${arm}-${car}-${st}${seed !== '-' ? '-s' + seed : ''}.json`; });
const got = names.filter(n => fs.existsSync(path.join(LOCAL, n))).length;
console.log(`# 完成度 ${got}/${jobs}${done ? '（批已完结）' : '（批仍在远端跑，随时可再 --fetch）'}`);

// 汇总（逐格，不吃平均）
const rows = {};
const invalid = []; // 数据完整性 gate：种子不符 / 空跑（00:39 批教训——runner 工具链没随快照 rsync，种子丢失，taycan 49s 假完赛混进表）
const RALLY_STAGES = new Set([...RALLY.map(r => r[0]), 'danxia', 'duku']);
for (const f of fs.readdirSync(LOCAL).filter(f => f.endsWith('.json'))) {
  const m = f.match(/^(analog|keys|bang)-([a-z0-9]+)-(.+?)(?:-s(\d+))?\.json$/); // 车名段禁跨 '-'：贪婪 (.+) 会把 fuji-speedway / 种子后缀吞进车名
  if (!m) continue;
  let j; try { j = JSON.parse(fs.readFileSync(path.join(LOCAL, f))); } catch { continue; }
  // 种子一致性：作业名带 -sN 时，JSON 内容的 seed 必须等于 N（环线固定布局无种子段，不查）
  if (m[4] && +m[4] !== j.seed) { invalid.push(`${f} 内容 seed=${j.seed} ≠ 作业 ${m[4]} — 布局不同臂不可比，丢弃`); continue; }
  // 空跑（runner 崩 / 秒退）特征：无有效圈、无完赛、无 episode、无复位、墙钟秒级——真实 DNF（超时护栏 /
  // 爬行烧完）有复位或长墙钟，不能丢，要进表当失败行。旧规则只看 !lap.valid && !eps 把整批拉力完赛误杀
  //（verdict 曾把拉力完赛 lap.valid 恒记 false：lastLapSeen 只在环线设置，点对点没有——判据补 stageTime）
  if (!j.lap.valid && j.stageTime == null && !j.episodes.length && !j.resets && j.wallMs < 15000) { invalid.push(`${f} 空跑（wallMs=${j.wallMs} 无完赛无复位无圈）— 丢弃`); continue; }
  const log = fs.readFileSync(path.join(LOCAL, f.replace(/\.json$/, '.log')), 'utf8');
  const e = log.match(/走线误差均值 ([\d.]+) m/), tog = log.match(/击键\/换向 (\d+) 次/);
  const grp = m[3] + (m[4] ? ' s' + m[4] : '');
  rows[m[2]] = rows[m[2]] || {};
  rows[m[2]][grp] = rows[m[2]][grp] || {};
  rows[m[2]][grp][m[1]] = {
    // 环线：第 2 圈；点对点拉力：完赛时间（stageTime，state='finished' 才赋值）。
    // 旧 JSON（探针修复前）lap.valid 恒 false 但 stageTime 正确——按赛段类型派生有效位，历史数据就地复活
    lap: j.lapTimes.length ? (j.lapTimes[1] || j.lapTimes[0]).t : (j.stageTime != null ? j.stageTime : null),
    valid: RALLY_STAGES.has(m[3]) ? j.stageTime != null : !!j.lap.valid,
    resets: j.resets, eps: j.episodes.length,
    e: e ? +e[1] : null, tog: tog ? +tog[1] : 0,
  };
}
const pct = (a, b) => a && b ? (a - b) / b * 100 : null;
const fails = [];
console.log('\n== 泛化矩阵（环线=第 2 圈 / 拉力=完赛时间 · lap s · 误差 m · 复位 · 冲出）==');
for (const [st, seed] of [...TRACKS.map(t => [t, null]), ...RALLY]) {
  const key = st + (seed ? ' s' + seed : '');
  console.log('\n-- ' + key + ' --');
  console.log('car          analog        keys          Δk     复位a/k   bang          Δb     击键   复位b   误差a/k/b');
  for (const car of CARS) {
    const R = rows[car] && rows[car][key]; if (!R) continue;
    const a = R.analog, k = R.keys, b = R.bang;
    const dk = pct(k && k.lap, a && a.lap), db = pct(b && b.lap, a && a.lap);
    const f = (r) => r ? (r.lap ? r.lap.toFixed(2) : 'DNF') + (r.valid ? '' : '!') : '—';
    console.log(car.padEnd(12) +
      f(a).padStart(8) + ' /' + String(a ? a.e.toFixed(2) : '—').padStart(5) +
      f(k).padStart(8) + ' /' + String(k ? k.e.toFixed(2) : '—').padStart(5) +
      (dk == null ? '      —' : (dk >= 0 ? '+' : '') + dk.toFixed(1) + '%').padStart(7) +
      String(a ? a.resets : '—').padStart(4) + '/' + String(k ? k.resets : '—') +
      f(b).padStart(9) + (db == null ? '       —' : (db >= 0 ? '+' : '') + db.toFixed(1) + '%').padStart(7) +
      String(b ? b.tog : '—').padStart(6) + String(b ? b.resets : '—').padStart(4) +
      '  ' + (a ? a.eps : '?') + '/' + (k ? k.eps : '?') + '/' + (b ? b.eps : '?'));
    if (k && a) {
      if (dk != null && dk > .5) fails.push(`${car}@${key}: keys 慢 ${dk.toFixed(1)}%`);
      if ((k.resets || 0) > (a.resets || 0)) fails.push(`${car}@${key}: keys 复位 ${k.resets} vs analog ${a.resets}`);
      if (!k.valid) fails.push(`${car}@${key}: keys 无有效圈/完赛`);
    }
    if (b) {
      if (db != null && db > 3) fails.push(`${car}@${key}: bang 慢 ${db.toFixed(1)}%`);
      if ((b.resets || 0) > 1) fails.push(`${car}@${key}: bang 复位 ${b.resets}`);
      if (!b.valid) fails.push(`${car}@${key}: bang 无有效圈/完赛`);
    }
  }
}
if (invalid.length) console.log('\n== 丢弃格（数据完整性 gate）==\n' + invalid.map(s => '× ' + s).join('\n'));
console.log('\n== 失败行（keys 慢>0.5% 或多复位或无有效圈 · bang 慢>3% 或复位>1 或无有效圈）==');
console.log(fails.length ? fails.join('\n') : '（无）');
