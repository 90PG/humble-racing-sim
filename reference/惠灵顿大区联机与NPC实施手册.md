# 惠灵顿大区联机与 NPC 实施手册

<a id="on-demand"></a>

**Codex 6 Luna 接手顺序**　先看[开发进度](./NPC交通开发进度.md)确定未完成项，再按本页 M1 → M2 执行。架构和范围见[混合驾驶计划](./部署版多人联机与NPC混合驾驶计划.md)。W46 是版本回归清单，修改前无需从头重跑。交接时记录被测版本、数据版本、命令、结果和缺口。

<a id="melling"></a>

## M1　复现客机周围 70 米内没有车

目标是找到车流从行程查询到详细车队之间的第一处差异。原始现象为 `s0` 重试三次，始终没有后车达到等待触发条件。先排查车辆供给、摆位和探测方式。

### 1. 固定输入和环境

本手册的 M1、M2 使用 `4daa0cc` 本地开发包与工作区测试脚本。仅同步文档的分支可能缺少测试和实现。先确认 `tests/road-melling-supply-web.mjs`、`tests/road-handover-web.mjs` 和 `tests/traffic-standoff.test.mjs` 存在，缺失时切换到含该基线的开发工作区。

从仓库根目录在同一 Bash 终端依次执行。需要 Node ≥22.13、项目依赖、完整本机 `maps/`、Playwright 和 Chromium。若项目没有安装 Playwright，可把 `PLAYWRIGHT_MODULE` 设为已有模块的绝对路径，`CHROME` 指向浏览器可执行文件。不要把两台机器上的路径写进仓库。

```bash
set -eo pipefail
D=$(mktemp -d)
REV=$(git rev-parse --verify "${REV:-HEAD}^{commit}")
BUILD=$(git rev-parse --short "$REV")
printf '日志目录 %s\n' "$D"
{ git rev-parse HEAD; echo "$REV"; node -v; git status --short; } > "$D/input.txt"
test -d maps
test -d node_modules
unset SITE RELAY_RESIDENT_GRAPH RELAY_RESIDENT_STATE
export ROOM_STAGE=1
export BASE="$PWD/.zcode-site/stage-wellington-zcode"
export WELLINGTON_ROOM_PREVIEW="$BASE"
if ! node -e 'require.resolve(process.env.PLAYWRIGHT_MODULE || "playwright")' 2>/dev/null; then
  npm install --prefix "$D/browser" --no-save playwright
  export PLAYWRIGHT_MODULE="$D/browser/node_modules/playwright"
  if [ -z "${CHROME:-}" ]; then
    "$D/browser/node_modules/.bin/playwright" install chromium
  fi
fi
node -e 'console.log(require.resolve(process.env.PLAYWRIGHT_MODULE || "playwright"))'
npm run build:zcode -- --ref "$REV" --traffic=trips 2>&1 | tee "$D/build.log"
test -x "$BASE/start.sh"
test ! -e "$BASE/wellington-traffic.gz"
ls "$BASE"/trips/*/list.json | tee "$D/manifest.txt"
```

[打包工具](../tools/build-wellington-stage.js)从 Git 提交导出源码，替换本地预览目录。避免其他任务同时改写该目录。构建不发布。复现上次记录可在开头指定 `REV=ceba0b5`，该提交是文档检查点，不能冒充原夜测包。测试脚本从工作区读取。修改产品代码后需用包含改动的快照重新构建，检查 BUILD 和行程目录，避免拿旧包测试新代码。

### 2. 保留原场景并核对查询结果

```bash
OUT="$D/melling-original" node tests/road-melling-supply-web.mjs 2>&1 | tee "$D/melling-original.log"
```

[供给诊断](../tests/road-melling-supply-web.mjs)保留旧测试的单边摆位和工作日 07:57:30 开局，种子 23，房间选择早晨、繁忙。它刻意只推进房主页。旧脚本虽然传入 D 和 Melling 的网页坐标，建房时仍采用默认 Lambton 集合点。仅在房主页面移动第二席后，客机本地可能短暂滞后。对照开始、6 秒、35 秒三次偏差，避免把暂时未同步当作长期缺车的原因。

查看 `melling-supply.json` 的 `before`、`centres`、`local` 和 `drift`。原位停车样本来自 [Melling Link 出口](../tests/fixtures/melling-parked-entry.json.gz)，坐标 `-41.205474,174.908423`。对照组调用真实行程查询，以首次成功查询的服务时刻为基准，比较前后各 5 分钟和种子 1、23、71。逐组核对两席单独查询的并集，以及合并、逆序查询的身份列表。

`samples` 每 15 个模拟步记录一次，共 140 次。各层分别记录 70、150、350、750 米内的行程。每批查询在首次观测成功时记录 `replay`，按行程号关联理论位置与两层车队的实际状态。原供给对照只观察是否缺车，不能把“始终缺车”写成通过条件。若地图、班次或入场算法发生变化，按下表进一步追溯。

### 3. 分层排查

| 顺序 | 入口 | 要采集的数据与判断 |
|---|---|---|
| ① 位置 | [road-handover-web](../tests/road-handover-web.mjs) 的 `roadLand` 前后及第一个 `probe` | 各席 id、实际 x/y/z、yaw、路名、道路层、速度、最近道路投影、两席距离。对比房主看到的 id 2 与客机自身位置，确认后续同步没有覆盖停车点 |
| ② 查询中心 | [advanceRoadTraffic](../src/js/application/driver/461-traffic.js) | 对照每位真人和 `centres`，记录 `serviceUtc`、`serviceEpoch`、模拟秒、`w.resident`、`net.environment.traffic` 和 WebSocket 积压。默认间隔 2 模拟秒，积压达到 65,536 字节会阻止查询 |
| ③ 分片 | [trip-feed](../src/js/application/driver/trip-feed.mjs)、[trip-source](../src/js/world/road-network/trip-source.mjs)、[trip-stream](../src/js/world/road-network/trip-stream.mjs) | 记录 requested、accepted、failed、stale、rows、error。相同时刻比较每个中心 750 米原始候选、最近 48 辆和按 id 合并后的结果。核对请求过期、时刻变化及启动失败后是否回退 |
| ④ 入场 | [traffic.mjs](../src/js/world/road-network/traffic.mjs) 的 `receiveResidents`、`admitResident` | 分别统计收到、已完成、已激活、待处理、密度筛除、超距离、预算不足、道路未就绪、匹配失败和入场成功。只取前 192 行，每步最多尝试 4 行。`within(row,70)` 使用玩家进入半径再加 70 米，与专项的固定半径不同 |
| ⑤ 详细模拟 | `population` → [bindJourney](../src/js/world/road-network/traffic-trips.mjs) → `cars` → `rendered` | 分别统计区域层、详细层和可见层。核对车道、行进方向、层高、前后位置和 `reason`。房主页 `cars` 为空时先查模拟层。只有画面缺车才查镜头裁剪 |

记录第一处差异的行程身份及前后采样。尤其注意 [safeTrafficArrival](../src/js/world/road-network/traffic.mjs) 在玩家 100 米内拒绝首次转入详细层。一辆车在 70 米内出现在行程查询结果中，既不能证明它已入场，也不能证明它是能从后方通过的车。对照时先检查道路层、方向和预计出口，保留原供给观测，不强制刷车。

## M2　验收接任后绕行

```bash
OUT="$D/melling-handover" node tests/road-handover-web.mjs 2>&1 | tee "$D/melling-handover.log"
```

[接任专项](../tests/road-handover-web.mjs)固定新西兰当地时间 2026-12-16，选择可自然驶入的班次。房主在 D 点，第二席位于 Melling Link 停车点，四人房另设 High Street 近场观察席及 E 点远场车手。近场观察席位于 600 米常规同步范围内。原始供给与接任用例分别运行并报告。

| 场景 | 人数与开局时刻 | 触发条件 | 房主离开方式 |
|---|---|---|---|
| s0 | 2 人 07:54:56 | 受阻至少 4.5 秒、尚未借道 | 主动退出 |
| s1 | 2 人 07:54:56 | 借道进度超过 3 米 | 阻止自动重连超过保座期 |
| s2 | 4 人 07:59:28 | 受阻至少 4.5 秒、尚未借道 | 主动退出 |
| s3 | 4 人 07:59:28 | 借道进度超过 3 米 | 阻止自动重连超过保座期 |

- 确认目标车的前车确实是停着的第二席。受阻满 4 秒后锁定车辆，绕行后持续跟踪同一行程。不能把侧路让行的车辆误当成后车。
- 确认新房主接任且无网络错误。目标行程在 `population` 恰好一份。允许暂时落入区域层，重新绑定后 id 必须一致。
- 等待计时回退不超过 0.2 秒。借道路段、方向、车道保持一致。断线接任允许借道进度回退至多 5 米。候补按墙钟约每秒更新，锁定后车后每 15 个模拟步等待 250 毫秒。比较 `*-checkpoint.json` 的快照时刻与触发时刻，检查实际道路、方向、车道及跨路段顺序。
- 通过期间每次采样位移小于 6 米，目标车无接触、碰撞或重复，后车没有抢先通过。目标车越过停车点并结束借道。有其他客机时检查位置偏差小于 5 米。
- 原房主断线超时后旧票失效，应在原页面以客机身份重新加入，检查新房主权限和行程唯一性。保存各场景触发、通过、重试记录。最终须正常退出并输出 `ROAD-HANDOVER-WEB ALL OK`。一次单机通过无法覆盖该专项。

### M2 补测　首份借道快照尚未送达时断线

沿用上面的预览环境和两组开局时刻，分别跑两人房、四人房。浏览器预览包须与测试工作区的 `queueSeconds` 配置一致。本节数值对应 5 秒开发版。单测可独立运行，在配置阈值前 0.90、0.50、0.05 秒保存快照。

```bash
node --test --test-name-pattern='before the first pass' tests/traffic-overtake.test.mjs
BOUNDARY=1 OUT="$D/melling-boundary" node tests/road-handover-web.mjs
```

1. 让等待阶段的快照正常送达候补。检查房主实际发出的 `hostSave` 内容，截住首份包含目标车借道进度的快照并断开连接。保座期内禁止原房主自动重连。
2. 分别记录候补已收到的快照、被截下的快照和断线时的模拟步。候补快照距断线不得超过 180 步，包含正的受阻时长，且尚无借道状态。若已收到借道进度，按 s1、s3 验收，不能计入本项。
3. 新房主应沿用已收到的等待时间，满 5 秒时按当前路况重新判断空隙。核对同一辆车完成绕行、行程唯一、原房主重新入房。四人房同时核对近场客机。
4. [单测](../tests/traffic-overtake.test.mjs)分别从等待 4.1、4.5、4.95 秒的快照接任。旁道空闲时只补足剩余等待时间。旁道被另一名玩家占用 1.5 秒时必须等待，腾空后应在下一次重试时借道。

浏览器两场均须通过，末行包含 `ROAD-BOUNDARY-WEB ALL OK`。查看各场的 `*-takeover.json` 和 `*-restart.json`，区分保座等待的现实时间和接任后重新借道的模拟时间。

<a id="traffic-driving"></a>

## 驾驶行为与定向回归

| 规则 | 代码入口 | 复测重点 |
|---|---|---|
| 受阻满 5 秒，失败后 0.5 秒重试 | [traffic-overtake](../src/js/world/road-network/traffic-overtake.mjs) | 同向、对向、环岛出口、后方快车、封路、并回空间。旧脚本注释中的 10 秒不适用于开发版 |
| 双方静止至少 60 秒且互为零间隙前车 | [reserveSegmentStandoff](../src/js/world/road-network/traffic-control.mjs) | 安全后退与换边让行，检查身后排队、路口和长车排除 |
| 约 10% 合资格驾驶员最高尝试限速的 110% | [traffic-speed](../src/js/world/road-network/traffic-speed.mjs) | 稳定身份、降速、环岛、车型限制。网页超速采样 `over` 应等于 `expectedOver` |
| 交接时延续等待与借道 | [traffic-handover](../src/js/world/road-network/traffic-handover.mjs) 和 [traffic.mjs](../src/js/world/road-network/traffic.mjs) | 暂未绑定时检查 `heldBehindPlayer`，90 秒保护上限与 5 秒借道、60 秒会车规则各自独立 |

在仓库根目录运行，无需构建网页。

```bash
MELLING_CASES=400 node --test tests/traffic-{overtake,melling,speeding,handover,standoff,stalled-pairs,multiplayer,admission,trips}.test.mjs tests/road-handover*.test.mjs tests/trip-feed.test.mjs
```

<a id="trip-results"></a>
<a id="resident-results"></a>
<a id="traffic-evidence"></a>

## 路网与行程覆盖基准

[行程编译器](../tools/build-wellington-trips.mjs)以有向道路和途经分片组织路线。早期 `148bd95` 样本有 8,192 个身份、14,073 条定向路线，按道路长度覆盖约 90.31%。这些数字仅用于地图换版对照。当前构建以 `trips/*/list.json` 和独立查询结果为准。四城高清边界、惠灵顿大区边界和全国导航覆盖分别检查。

```bash
node tests/nz-stage-regions.mjs > "$D/regions.json"
for manifest in "$BASE"/trips/*/list.json; do
  T=$(dirname "$manifest")
  for seed in 1 23 71; do
    node tests/trip-coverage.mjs "$T" "$seed" > "$D/coverage-$seed.json"
  done
  node tests/trip-day.mjs "$T" > "$D/day.json"
done
```

<a id="w46"></a>

## W46　按变更范围复测

以下命令沿用 M1 的构建和环境变量。修改测试夹具时复跑相关专项。修改车流、查询、房间或接任时，加跑相应功能和压力组。发布前对同一候选包汇总全套结果。每次复测使用新的输出目录。

### 功能与跨午夜

```bash
node --test --test-concurrency=4 tests/*.test.mjs > "$D/node.log" 2>&1
node tests/architecture.js
for test in solo-trips-web trip-worker-scan room-trips-web room-early-handover-web room-standby-web room-handover-web room-recovery-web room-climate-web room-traffic-web road-challenge-web; do
  OUT="$D/$test" node "tests/$test.mjs" > "$D/$test.log" 2>&1
done
DROP_OPENING=1 OUT="$D/early-no-state" node tests/room-early-handover-web.mjs
OUT="$D/release-local" node tests/room-release-web.mjs "$BUILD"
EPOCH='2026-12-16T22:00:00+13:00' OUT="$D/midnight-3h" node tests/room-day-web.mjs 10800 490 --disconnect
```

[常规长测](../tests/room-day-web.mjs)使用 A、D 双端、干燥天气、实况时钟和自动车流（`auto`），与 Melling 专项的 `busy` 区分开。测试跨惠灵顿本地午夜至次日 01:00，最后断线接任。检查班次切换、队列、重复、资源增长与恢复。490 是每模拟秒目标墙钟毫秒数，预算约 1.5 小时。该脚本抽帧绘制，不能证明渲染帧率。可选双端长测将时长改为 86400，另设输出目录。独立 Worker 日测用 `OUT="$D/worker-day" node tests/trip-worker-day.mjs 0 '2026-12-16T00:00:00+13:00'`。三项结果分列。

### 压力八组

每组独占同一台机器 1,200 秒，约需 160 分钟加启动时间。`spread` 由脚本内部设置雨夜繁忙模式。保留完整绘制，使用相同输入包与浏览器。

```bash
for spec in 'cluster 4 auto' 'spread 4 auto' 'reunion 4 auto' 'reset 4 auto' 'weak 4 auto' 'weak 4 light' 'weak 2 auto' 'weak 2 light'; do
  read -r group seats density <<< "$spec"
  dir="$D/pressure-$group-$seats-$density"
  GROUP="$group" PRESSURE_SEATS="$seats" PRESSURE_TRAFFIC="$density" SEED=23 DRAW_EVERY=1 SECONDS_RUN=1200 OUT="$dir" node tests/room-pressure-web.mjs > "$dir.log" 2>&1
done
node tests/fixtures/pressure-report.mjs --suite "$D"/pressure-*/
```

检查[汇总脚本](../tests/fixtures/pressure-report.mjs)中的步进、绘制、上下行预算以及等待环、丢帧和未观测区间。退出码与各项性能指标分别记录。若失败，保留第一次出现重叠或互等之前的轨迹。

### 交接格式

将结论写回[开发进度](./NPC交通开发进度.md)。每次附上被测提交、测试脚本版本、地图与行程目录、设备、场景、种子、尝试次数、断言、实测值、输出位置及未覆盖范围。注明是本地验证、发布候选还是已有公网证据。公开部署按[站点说明](../tools/sites.md#nz-road-runtime)单独执行。
