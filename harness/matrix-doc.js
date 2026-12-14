#!/usr/bin/env node
'use strict';
// 生成改装系统说明文档：reference/改装系统与能力矩阵.md
// 用法：node harness/matrix-doc.js <benchTag> [fleetTag]
// 数据源：310/315 的 CAR_PROTO / UPGRADE_CATALOG.proto / TYRE_COMPOUNDS.proto（原型单一权威源）
//        + runs/<benchTag>/ 的能力台架 JSON（stock + 各改装档 + 满改档）+ runs/<fleetTag>/ 满改车全道跑批
// 文档可重生成：改了原型数据或重跑台架后跑一次本脚本即可，不要手改产物。
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const TAG = process.argv[2] || 'bench3';
const FLEET_TAG = process.argv[3] || 'fleet-upg';
// 多批合并：tag 支持逗号分隔（后者覆盖前者同名车·档——bench4 = bench3 之后补采的 b 档热保持批）
const RUNS_LIST = TAG.split(',').map(t => path.join(__dirname, 'runs', t.trim()));
if (!RUNS_LIST.some(fs.existsSync)) { console.error('# 无结果目录 ' + RUNS_LIST.join(' / ')); process.exit(1); }

const {GameContext}=require(path.join(ROOT,'src/js/application/runtime.mjs'));
const D=new GameContext().simulation;
const ORDER = Object.keys(D.CAR_SPECS);
// v3 车名重构前的结果文件（bench1/2/3 旧 id）按新名归档
const CAR_ALIAS = { gt: 'c6z06', f458italia: '458italia', f458: '458speciale', rally: 'a3rally', i6: '335i', m3: 'm3g80', ev: 'taycan', offroad: 'broncoraptor', sti: 'wrxsti', compactTourer: '218itourer' };
const commit = (() => { try { return require('child_process').execSync('git log -1 --format=%h%x20%ci', { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return '未知'; } })();
const today = new Date().toISOString().slice(0, 10);

// —— 台架数据：rows[car][tier]（多批按序合并，后者覆盖）——
const rows = {};
for (const RUNS of RUNS_LIST.filter(fs.existsSync))
  for (const f of fs.readdirSync(RUNS).filter(f => f.endsWith('.json'))) {
    try { const d = JSON.parse(fs.readFileSync(path.join(RUNS, f))); const car = CAR_ALIAS[d.car] || d.car; rows[car] = rows[car] || {}; rows[car][d.upgrades] = d; } catch {}
  }
const pct = (t, s, k) => t && s && t[k] != null && s[k] ? ((t[k] - s[k]) / s[k] * 100) : null;
const f1 = v => v == null ? '—' : (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));

const L = [];
const w = s => L.push(s);

w(`# 改装系统与能力数据矩阵`);
w('');
w(`> 生成于 ${today} · 代码代 ${commit.split(' ')[0]} · 采集机 10.0.1.79（10 核 Mac mini，xargs -P12） · 台架口径：\`harness/lap.js --bench\`（固定种子 manfeild · optimalTyres 标定口径 · 逐相位全新车辆）`);
w('> 数据文件：\`reference/capability-' + TAG + '.json\`（stock 基线）· \`harness/runs/' + TAG + '/\`（原始 JSON，210+ 档位）· 本文档由 \`harness/matrix-doc.js\` 从数据生成，不要手改');
w('');

// —— 车辆原型 ——
w(`## 一、车辆现实原型`);
w('');
w(`| 车 | 游戏名 | 现实原型 | 驱动 | 质量 | 功率 |`);
w(`|---|---|---|---|---|---|`);
for (const id of ORDER) {
  const sp = D.CAR_SPECS[id], s = rows[id]?.stock;
  const pk = s ? s.ps + ' PS' : '—';
  w(`| \`${id}\` | ${sp.tag} | ${D.CAR_PROTO[id] || '（未登记）'} | ${({ rwd: '后驱 RWD', awd: '四驱 AWD', fwd: '前驱 FWD' })[sp.drive]} | ${sp.mass} kg | ${pk} |`);
}
w('');
w(`> id 即真车代号的（\`ek9\`/\`s2000\`/\`na8\`/\`gryaris\`/\`gr86\`/\`f458\`/\`sti\`）直接可认；游戏化代号（\`gt\`/\`i6\`/\`ev\`/\`offroad\`/\`rally\`/\`compactTourer\`）以本表为准。详细口径见 \`src/js/simulation/vehicle-dynamics/310-car-specs.mjs\` 头部「原型车对照表」与各车条目的 \`// 原型：\` 注释。`);
w('');

// —— 改装件原型 ——
w(`## 二、改装件现实原型（真实件口径 · 按改装分级计榜）`);
w('');
w(`| 类 | 档 | 游戏件名 | 现实原型 | 实测效果（标称） |`);
w(`|---|---|---|---|---|`);
for (const [k, cat] of Object.entries(D.UPGRADE_CATALOG)) {
  cat.tiers.forEach((t, i) => { if (t) w(`| ${cat.label} \`${cat.key}${i}\` | ${i} | ${t.name} | ${t.proto || '（未登记）'} | ${t.desc} |`); });
}
w('');
w(`**一键套件**（只改改装档位，细调保留）：${D.UPGRADE_PACKS.map(p => `**${p.name}** = ${Object.entries(p.u).filter(([, v]) => v).map(([k, v]) => k + v).join(' ') || '全原厂'}（${p.desc}）`).join(' · ')}`);
w('');
w(`**轮胎**（随意换装 · 不计入分级，\`settings.setup.tire\`）：`);
w('');
w(`| 序 | 配方 | 现实原型 | 口径 |`);
w(`|---|---|---|---|`);
D.TYRE_COMPOUNDS.forEach((c, i) => w(`| ${i} | ${c.name} | ${c.proto || '（未登记）'} | 峰值 ${c.mul}× · 窗口 ${c.C}±${c.W / 2}℃ |`));
w('');
w(`> 四轮定位（前/后束角 ±3°、前/后外倾 −4~+1°）为 **GT 同款恒可调**，不需要改装件；悬挂细调（离地 s1 起解锁、每轴弹簧/阻尼/防倾杆 s2 起解锁）由避震件解锁。二者是「调校」不是「件」，原型即 GT7 的定位/调校界面。`);
w('');

// —— stock 基线矩阵 ——
w(`## 三、原厂能力基线（stock）`);
w('');
w(`| 车 | 质量 | 功率 | 0–100 | 0–200 | 极速 | 制动 | 侧 g R20/R40/R100 |`);
w(`|---|---|---|---|---|---|---|---|`);
for (const id of ORDER) {
  const s = rows[id]?.stock;
  if (!s) { w(`| \`${id}\` | 缺 stock | | | | | | |`); continue; }
  w(`| \`${id}\` | ${s.mass} | ${s.ps} PS | ${s.zeroTo100}s | ${s.zeroTo200 ?? '—'}s | ${f1(s.topSpeedKmh)} | ${s.brakeDist}m @${s.brakeMeanG}g | ${s.latG.R20}/${s.latG.R40}/${s.latG.R100} |`);
}
w('');

// —— 各类件 A/B ——
const CAT_TABLES = [
  { key: 'p', name: '动力', tiers: ['p1', 'p2', 'p3'], cols: t => [pct(t, t._s, 'ps'), pct(t, t._s, 'zeroTo100'), t.topSpeedKmh - t._s.topSpeedKmh] },
  { key: 'w', name: '轻量化', tiers: ['w1', 'w2'], cols: t => [pct(t, t._s, 'mass'), pct(t, t._s, 'zeroTo100')] },
  { key: 'b', name: '制动', tiers: ['b1', 'b2'], cols: t => [t.brakeForce / t.mass / 9.81, pct(t, t._s, 'brakeDist'), t.brakeHot] },
  { key: 'l', name: '差速器', tiers: ['l1', 'l2', 'l3'], cols: t => [pct(t, t._s, 'zeroTo100'), t.latG.R40] },
  { key: 's', name: '避震', tiers: ['s1', 's2', 's3'], cols: t => [pct(t, t._s, 'zeroTo100'), t.latG.R40, t.latG.R100] },
];
w(`## 四、改装件 A/B 实测（vs 原厂 · 15 车 × 13 档 + 满改）`);
w('');
for (const cat of CAT_TABLES) {
  const head = cat.key === 'b' ? `制动容量 g · 距离%（单停在 ABS 轮胎极限下≈不变）· 热保持（5 连停末/首停比，原厂街配深衰减 >1 · 赛用件 ≈1）` : cat.key === 'p' ? `PS% · 0–100% · 极速 +km/h` : cat.key === 'w' ? `质量% · 0–100%` : cat.key === 'l' ? `0–100%（LSD 收益在对开附着，见 verify）· R40 侧 g` : `0–100% · R40 · R100 侧 g`;
  w(`### ${cat.name}（${cat.tiers.join(' / ')}）— ${head}`);
  w('');
  w(`| 车 | ${cat.tiers.map(t => t + '：' + (cat.key === 'b' ? '容量g · 距离% · 热保持' : cat.key === 'p' ? 'PS% · 0–100% · 极速' : cat.key === 'w' ? '质量% · 0–100%' : cat.key === 'l' ? '0–100% · R40' : '0–100% · R40 · R100')).join(' | ')} |`);
  w(`|---|${cat.tiers.map(() => '---').join('|')}|`);
  for (const id of ORDER) {
    const s = rows[id]?.stock;
    if (!s) continue;
    const cells = cat.tiers.map(tn => {
      const t = rows[id]?.[tn];
      if (!t) return '—';
      const [a, b, c] = cat.cols({ ...t, _s: s });
      const fm = v => v == null ? '—' : (v >= 0 ? '+' : '') + f1(v);
      return cat.key === 'b' ? `${a == null ? '—' : a.toFixed(2)}g · ${fm(b)}% · ${c == null ? '—' : c.toFixed(2)}` : cat.key === 'p' ? `${fm(a)}% · ${fm(b)}% · ${c >= 0 ? '+' : ''}${f1(c)}` : cat.key === 'w' ? `${fm(a)}% · ${fm(b)}%` : cat.key === 'l' ? `${fm(a)}% · ${b}` : `${fm(a)}% · ${b} · ${c}`;
    });
    w(`| \`${id}\` | ${cells.join(' | ')} |`);
  }
  w('');
}

// —— 满改包络 ——
w(`### 满改包络（\`p3w2b2l3s3\` 全部顶格）`);
w('');
w(`| 车 | 质量 | 功率 | 0–100（vs stock） | 极速（vs） | 制动 | R40（vs） |`);
w(`|---|---|---|---|---|---|---|`);
for (const id of ORDER) {
  const s = rows[id]?.stock, t = rows[id]?.['p3w2b2l3s3'];
  if (!t || !s) { w(`| \`${id}\` | — | — | — | — | — | — |`); continue; }
  w(`| \`${id}\` | ${t.mass} | ${t.ps} PS | ${t.zeroTo100}s（${f1(pct(t, s, 'zeroTo100'))}%） | ${f1(t.topSpeedKmh)}（${f1(t.topSpeedKmh - s.topSpeedKmh)}） | ${t.brakeDist}m @${t.brakeMeanG}g | ${t.latG.R40}（${f1(t.latG.R40 - s.latG.R40)}） |`);
}
w('');

// —— 满改车全道验证 ——
const fleetDir = path.join(__dirname, 'runs', FLEET_TAG);
if (fs.existsSync(fleetDir)) {
  const fleet = {};
  for (const f of fs.readdirSync(fleetDir).filter(f => f.endsWith('.json'))) {
    try { const d = JSON.parse(fs.readFileSync(path.join(fleetDir, f))); const car = f.replace('.json', '').split('-')[0]; fleet[car] = fleet[car] || {}; fleet[car][f.replace('.json', '').split('-')[1]] = d; } catch {}
  }
  const stages = [...new Set(Object.values(fleet).flatMap(c => Object.keys(c)))].sort();
  w(`## 五、满改车全道验证（\`${FLEET_TAG}\`：AI 计划链吃满改装包络 · 复位=碰撞后自动脱困次数）`);
  w('');
  for (const car of Object.keys(fleet)) {
    w(`**${car}**：` + stages.map(st => { const d = fleet[car][st]; if (!d) return `${st} 缺`; return `${st} ${(d.lap?.last ?? 0) > 0 ? fmtLap(d.lap.last) : '—'}·${d.resets}r·${d.lap?.valid ? 'ok' : 'INVALID'}`; }).join(' · '));
    w('');
  }
  w(`> 满改圈速不含定位/细调（台架默认调校）；\`${FLEET_TAG}\` 的意义是验证改装后 AI 标定链（440 能力标定 → 445 计划）全程无崩溃、无复位爆炸。`);
  w('');
}
function fmtLap(v) { const m = Math.floor(v / 60), s = v - m * 60; return (m > 0 ? m + ':' + s.toFixed(2).padStart(5, '0') : s.toFixed(2)); }

// —— 调校实证：gryaris @ 筑波（件与调校在真实赛道的圈时兑现）——
const TSUB_DIR = path.join(__dirname, 'runs', 'tsub-tune');
if (fs.existsSync(TSUB_DIR)) {
  // 实验臂口径（文件名 → 标注）；圈时/复位从实测 JSON 读取（fixSeed 4101 确定性赛道，AI 3 圈取最佳）
  const ARMS = [
    ['stock', '原厂默认调校', '—', '—'],
    ['a2-cam20', '仅四轮定位 · 温和', '—', 'camF −2.0° · camR −1.5°'],
    ['b3-cam24bal', '仅四轮定位 · 平衡', '—', 'camF −2.4° · camR −2.4°'],
    ['c2-s2-arb', 's2 绞牙 + 细调（最佳实测）', 's2', 'camF −2.4° · camR −2.4° · ride −20mm · ARB 1.15/0.95'],
    ['c5-s3-full', 's3 赛用避震满硬配', 's3', 'camF −2.4° · camR −2.4° · ride −20mm · 每轴硬调 · ARB 1.3/1.0'],
    ['a3-cam40', '定位过激', '—', 'camF −4° · camR −3°'],
    ['e2-badtune-mild', '温和错调', '—', 'camF +1° · camR +1° · psi 29.5'],
    ['e1-badtune', '满配错调', 's2', 'camber 反向 · 束角乱 · psi 30 · ARB 0.7/1.5'],
  ];
  const tsub = {};
  for (const f of fs.readdirSync(TSUB_DIR).filter(f => f.endsWith('.json') && !f.startsWith('bench-'))) {
    try { const d = JSON.parse(fs.readFileSync(path.join(TSUB_DIR, f))); tsub[f.replace('.json', '')] = d; } catch {}
  }
  if (tsub.stock) {
    const sT = tsub.stock.lapTimes.filter(l => l.valid).reduce((m, l) => Math.min(m, l.t), Infinity);
    w(`## 六、调校实证：gryaris @ 筑波（件与调校的圈时兑现）`);
    w('');
    w(`> fixSeed 确定性赛道 · AI 3 圈取最佳 · 全配置逐一同口径重跑（\`harness/runs/tsub-tune/\`）；改件与调校通过 \`lap.js --upgrades/--setup\` 注入（台架专用旗标，游戏代码零改动）。`);
    w('');
    w(`| 配置 | 改装档 | 调校 | 最佳圈 | vs 原厂 | 复位 |`);
    w(`|---|---|---|---|---|---|`);
    for (const [key, label, upg, tune] of ARMS) {
      const d = tsub[key];
      if (!d) { w(`| ${label} | ${upg} | ${tune} | 缺数据 | — | — |`); continue; }
      const t = d.lapTimes.filter(l => l.valid).reduce((m, l) => Math.min(m, l.t), Infinity);
      const lapTxt = t < Infinity ? fmtLap(t) : '无有效圈';
      const dS = t < Infinity ? ((t - sT) >= 0 ? '+' : '') + ((t - sT)).toFixed(2) + 's' : '—';
      w(`| ${label} | ${upg} | ${tune} | ${lapTxt} | ${dS} | ${d.resets} |`);
    }
    w('');
    const bs = fs.existsSync(path.join(TSUB_DIR, 'bench-stock.json')) ? JSON.parse(fs.readFileSync(path.join(TSUB_DIR, 'bench-stock.json'))) : null;
    const bt = fs.existsSync(path.join(TSUB_DIR, 'bench-tuned.json')) ? JSON.parse(fs.readFileSync(path.join(TSUB_DIR, 'bench-tuned.json'))) : null;
    if (bs && bt) w(`> **能力面 vs 圈时兑现率**：最佳配置台架侧向 g +${((bt.latG.R40 / bs.latG.R40 - 1) * 100).toFixed(1)}%（R40 ${bs.latG.R40}→${bt.latG.R40} m/s²），AI 圈时只兑现 −${((1 - (tsub['c2-s2-arb'].lapTimes.filter(l => l.valid).reduce((m, l) => Math.min(m, l.t), Infinity)) / sT) * 100).toFixed(1)}%——差额被计划量化格（u 步进 .025）与 AI 安全余量吸收；真人玩家可兑现更多。`);
    w('');
    w(`> **要点**：① 定位恒可调（不买件）就吃到大头收益；避震件解锁的细调（降车身/每轴/防倾杆）再补一截。② 所有复位集中在高速最终弯——过激前外倾破坏高速弯平衡，车真的会 spin（负增益的物理表现，不是数值惩罚）。③ s3 满硬配反而回退：簧过硬丢颠簸面接触，与 Öhlins 量级收敛口径一致。`);
    w('');
  }
}

w(`## 七、口径说明`);
w('');
w(`1. **台架**：\`lap.js --bench\` 的标准化能力表——0-100/0-200 秒表、100-0 制动距离与均值 g（从 0.92×极速满刹）、90s 极速平台、定圆 planSteady 三半径扫掠（两级：粗 .025 + 精扫 .005，台架侧精度 ↑，游戏侧调用序列不动）；每相位全新车辆杜绝胎热污染。`);
w(`2. **改装只改 spec 参数**（torqueCurve/mass/brakeForce/diff/悬挂硬件族/boost 族），物理公式零改动；全零档与出厂逐位一致（verify physics-baseline 全绿）。`);
w(`3. **诚实物理约定**：b 档单停在 ABS 轮胎极限下几乎不缩短，收益第二半在**热衰减**——原厂街道配方持续赛道制动下沉到 μ×.62（盘温 720°C），b1/b2 赛用件几乎不衰减（热保持列 · 490 分轴盘温口径）；AI 计划按盘温桶重建，衰减圈刹车自动提前——热衰减只劣化原厂、不劣化改装车；l 档不上直线（开式差扭矩对半分模型），收益在对开附着与弯中出弯；s 档收益量级随车型（重心高/侧倾大的车定圆增益最大；335i/sti 等低重心均衡车 R40 在探针精度带 ±1% 内持平、R100 不回退）；EV 解限速不生效（功率卡电机曲线，ECU 连扭矩表一起放大）。`);
w(`4. **分级计榜**：PB 成绩键带改装签名 \`\.u{p}{w}{b}{l}{s}\`，改装车与原厂各排各的榜；课程恒原厂不被改装绕过。`);
w(`5. **件无回退原则**：改装件单独与组合都必须正向或持平（verify \`upgradeNoRegressionTest\` 195 组合守卫：0-100 ≤ stock+1% · s 档峰值侧 g ≥ stock−0.6%）；**负增益只属于调校选择**——筑波实证（第六节）从 −0.33s 到 +5.0s 全部由玩家调校决定，没有一个件造成回退。`);

fs.writeFileSync(path.join(ROOT, 'reference', '改装系统与能力矩阵.md'), L.join('\n') + '\n');
console.log(`# 已生成 reference/改装系统与能力矩阵.md（${L.length} 行 · bench=${TAG} · fleet=${FLEET_TAG}）`);
