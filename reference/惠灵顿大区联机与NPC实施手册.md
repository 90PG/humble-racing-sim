# 惠灵顿大区联机与 NPC 实施手册

<a id="on-demand"></a>

**Codex 6 Luna 接手顺序**　先看[开发进度](./NPC交通开发进度.md)确定未完成项，再按本页 M1 → M2 执行。架构和范围见[混合驾驶计划](./部署版多人联机与NPC混合驾驶计划.md)。W46 是版本回归清单，修改前无需从头重跑。交接时记录被测版本、数据版本、命令、结果和缺口。

<a id="melling"></a>

## M1　复现客机周围 70 米内没有车

目标是找到车流从行程查询到详细车队之间的第一处差异。原始现象为 `s0` 重试三次，始终没有后车达到等待触发条件。先排查车辆供给、摆位和探测方式。

### 1. 固定输入和环境

本手册对应本地开发基线 `ceba0b5`。仅同步文档的分支可能缺少测试和实现。先确认 `tests/road-handover-web.mjs` 和 `tests/traffic-standoff.test.mjs` 存在，缺失时切换到含该基线的开发工作区。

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

### 2. 保存原始失败

```bash
if OUT="$D/melling-original" node tests/road-handover-web.mjs 2>&1 | tee "$D/melling-original.log"; then
  echo PASS > "$D/melling-result.txt"
else
  echo FAIL > "$D/melling-result.txt"
fi
cat "$D/melling-result.txt"
```

以 `melling-result.txt` 为本轮结果。保留日志，在同一环境中检查 `roles`、`probe`、`diag`、`following`、`trigger` 和 `retrying`。只对没有后车达到触发条件的情况最多尝试三次。若 s0 抛错终止，后续场景标为未运行。

| 输入 | 当前夹具设置 |
|---|---|
| 地点 | [D 点](../tests/fixtures/wellington-room.mjs)为 Lower Hutt 的 Bloomfield Terrace，坐标 `-41.2136,174.9066`。客机请求 `-41.205474,174.908423`，开局后房主页再用 [停车样本](../tests/fixtures/melling-parked-entry.json.gz)放置第二席 |
| 时间与密度 | [时刻钩子](../tests/fixtures/road-room.mjs)固定 2026-12-16 07:57:30 UTC+13，种子 23。房间 `morning`、`busy`。单机查询参数 `traffic=off` 与房间密度分开记录 |
| 采样 | [专项脚本](../tests/road-handover-web.mjs)在房主页按玩家 id 2 的实际位置筛选 `game.traffic.cars`。每轮推进 15 个 60 Hz 步，最多 140 轮。`near` 只统计平面距离严格小于 70 米的详细车辆 |
| 触发 | 从跟车、让行或正在绕行的车辆中选候选。受阻满 4 秒时锁定 id。等待场景在 4.5 秒且未借道时触发，借道场景要求绕行进度超过 3 米 |

### 3. 新增诊断并定位第一处差异

以下是下一次研发任务。当前 `probe` 没有完整分层统计。优先在专项脚本扩充只读采样，把诊断放在独立日志中，保持原条件可重复运行。

| 顺序 | 入口 | 要采集的数据与判断 |
|---|---|---|
| ① 位置 | [road-handover-web](../tests/road-handover-web.mjs) 的 `roadLand` 前后及第一个 `probe` | 各席 id、实际 x/y/z、yaw、路名、道路层、速度、最近道路投影、两席距离。对比房主看到的 id 2 与客机自身位置，确认后续同步没有覆盖停车点 |
| ② 查询中心 | [advanceRoadTraffic](../src/js/application/driver/461-traffic.js) | 对照每位真人和 `centres`，记录 `serviceUtc`、`serviceEpoch`、模拟秒、`w.resident`、`net.environment.traffic` 和 WebSocket 积压。默认间隔 2 模拟秒，积压达到 65,536 字节会阻止查询 |
| ③ 分片 | [trip-feed](../src/js/application/driver/trip-feed.mjs)、[trip-source](../src/js/world/road-network/trip-source.mjs)、[trip-stream](../src/js/world/road-network/trip-stream.mjs) | 记录 requested、accepted、failed、stale、rows、error。相同时刻比较每个中心 750 米原始候选、最近 48 辆和按 id 合并后的结果。核对请求过期、时刻变化及启动失败后是否回退 |
| ④ 入场 | [traffic.mjs](../src/js/world/road-network/traffic.mjs) 的 `receiveResidents`、`admitResident` | 分别统计收到、已完成、已激活、待处理、密度筛除、超距离、预算不足、道路未就绪、匹配失败和入场成功。只取前 192 行，每步最多尝试 4 行。`within(row,70)` 使用玩家进入半径再加 70 米，与专项的固定半径不同 |
| ⑤ 详细模拟 | `population` → [bindJourney](../src/js/world/road-network/traffic-trips.mjs) → `cars` → `rendered` | 分别统计区域层、详细层和可见层。核对车道、行进方向、层高、前后位置和 `reason`。房主页 `cars` 为空时先查模拟层。只有画面缺车才查镜头裁剪 |

建议每次查询保存一行 JSON，字段包括 `run, attempt, tick, serviceUtc, seat, x, z, radius, stage, count, residentId, sourceTrip, tripId, reason`。记下首次丢失前后两帧。按 70、150、350、750 米分别累计，并单列同层同向、位于玩家后方的车辆。区分每次查询的候选数与跨时段去重车数。

**对照组每次只改变一个变量。**

1. 固定两席实测坐标、服务时刻和种子，分别查询 D、Melling、两点合并、两点逆序。对比每个中心保留下来的 id，先扣除重叠。可沿用 [Worker 扫描测试](../tests/trip-worker-scan.mjs)的全图比对方法。
2. 保持停车点和时刻不变，交换房主与客机所在位置。若缺车随玩家角色变化，检查查询中心和分配。若总在同一路段出现，检查覆盖、道路绑定与路线方向。
3. 固定原位置，前后各移 5 分钟，再单独更换种子 1、71。若原时刻确实无相关班次，区分自然空窗和可重复的覆盖缺口。若有邻车却无后车，检查停车朝向、探测半径和锁定对象。

**M1 完成条件**　交付原始失败、对照表、首个差异步骤和至少一个可重复的反例。产品问题先补失败测试再修复。若是夹具问题，应保留原供给观测，另设可稳定触发的接任测试。不得靠强制刷车、增加重试次数、跳过断言或单纯扩大半径宣称通过。

## M2　验收接任后绕行

保持原配置运行同一个脚本。先完成触发，再判断交接。下表只覆盖脚本已有的四种组合。

| 场景 | 席位与锚点 | 触发时刻 | 房主离开方式 |
|---|---|---|---|
| s0 | 2 人 DD | 等待中 | 主动退出 |
| s1 | 2 人 DD | 借道中 | 断开并阻止重连 16 秒 |
| s2 | 4 人 DDCE | 等待中 | 主动退出 |
| s3 | 4 人 DDCE | 借道中 | 断开并阻止重连 16 秒 |

- 确认新房主接任且无网络错误。目标行程在 `population` 恰好一份。允许暂时落入区域层，重新绑定后 id 必须一致。
- 等待计时回退不超过 0.2 秒。借道路段、方向、车道保持一致。断线接任允许借道进度回退至多 5 米。
- 通过期间每次采样位移小于 6 米，目标车无接触、碰撞或重复，后车没有抢先通过。目标车越过停车点并结束借道。有其他客机时检查位置偏差小于 5 米。
- 检查断线页恢复，保存各场景触发、通过、重试记录。最终须正常退出并输出 `ROAD-HANDOVER-WEB ALL OK`。一次单机通过无法覆盖该专项。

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
