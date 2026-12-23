# NPC 车流行为与调度模型调研报告

> 调研日期：2026-12-17
> 本文记录 2026-12-17 调研时的代码。行号、参数和待改进点保留作历史对照。后续的[常驻车流](./惠灵顿大区联机与NPC实施手册.md#resident-results)及[按需重建和自动接任](./部署版多人联机与NPC混合驾驶计划.md#on-demand)有独立测试。最新范围见[按需实测](./惠灵顿大区联机与NPC实施手册.md#trip-results)。
>
> 调研目的：为项目的 NPC（车流）行为改进提供依据。重点回答四个问题：①「进入一条新路就刷新」的代码级成因；②现有系统哪些是资产、哪些是缺陷；③《过山车大亨》（RCT）的 NPC 活动模型是怎么做的、怎么学；④GTA 等游戏的低成本车流生成方案。
> 参照物：RCT2 / OpenRCT2（游客个体调度，本项目最想学的对象）、GTA III–SA（环境车流生成的原典，已逆向开源）、Watch Dogs 2（群体预算）、Cities: Skylines 2（反面教材）。
> 2026-12-23 的本地改动把排队轮替阈值调到 10 秒，并加入同向绕行及按驾驶员身份确定的超速倾向。下文 12 秒等数值保留调研时的原始含义。现行算法与复测入口见[道路 NPC 驾驶行为](./惠灵顿大区联机与NPC实施手册.md#traffic-driving)。
> **调研范围**　原报告仅分析当时的代码，后续实现及测试见[实施手册](./惠灵顿大区联机与NPC实施手册.md)。
> 来源声明：RCT 部分的数据来自 [OpenRCT2](https://github.com/OpenRCT2/OpenRCT2)（RCT2 官方逻辑的逐行逆向复刻，GPL 开源，直接读取 `Peep.h`/`Guest.h`），并非原版源码（原版未开源）；个别机制（错峰更新、出生率）为社区考证，文中已标注。本项目部分全部为源码走读实测（file:line 可查）。

---

## 目录

0. [调研方法与来源总览](#0-调研方法与来源总览)
1. [现有系统的完整机制（源码走读笔记）](#1-现有系统的完整机制源码走读笔记)
2. [「进入新路就刷新」的三个成因](#2-进入新路就刷新的三个成因)
3. [现有系统的优点（应保留的资产）](#3-现有系统的优点应保留的资产)
4. [缺陷清单（按玩家感知排序）](#4-缺陷清单按玩家感知排序)
5. [《过山车大亨》的 NPC 活动模型（核心章节）](#5-过山车大亨的-npc-活动模型核心章节)
6. [其他低成本方案：GTA / Watch Dogs / Cities: Skylines](#6-其他低成本方案gta--watch-dogs--cities-skylines)
7. [改进方向地图（不动代码的路线）](#7-改进方向地图不动代码的路线)
8. [附录：全部来源链接](#8-附录全部来源链接)

---

## 0. 调研方法与来源总览

**内部（源码走读，全部实测）**
- 车流核心：[traffic.mjs](../src/js/world/road-network/traffic.mjs)（410 行，生成/晋升/容量）、[traffic-control.mjs](../src/js/world/road-network/traffic-control.mjs)（576 行，车道驾驶/交叉口）、[traffic-route.mjs](../src/js/world/road-network/traffic-route.mjs)（418 行，寻路/车道几何）、[traffic-schedule.mjs](../src/js/world/road-network/traffic-schedule.mjs)（巴士时刻表）
- 驱动与渲染：[461-traffic.js](../src/js/application/driver/461-traffic.js)（地址流播种）、[480-race.js](../src/js/application/race/480-race.js)（roam 驱动入口）、[traffic-cars.mjs](../src/js/presentation/three-renderer/traffic-cars.mjs)（实例化渲染）、[frame.mjs](../src/js/application/frame.mjs)（dt 钳制）、[200-stream-core.js](../src/js/world/streaming/200-stream-core.js)（TILE=160）

**外部（逐条对应正文论断）**
- OpenRCT2 源码直读：`entity/Peep.h`、`entity/Guest.h`（状态机、字段、常量全部实测，非转述）
- GDC / 开发者一手资料：Watch Dogs 2 GDC 2017（GDC Vault + Polygon）、Obbe Vermeij（GTA 主程序）X 技术帖
- 逆向工程社区：re3 / gta-reversed 源码索引、gtamods wiki、GTAForums 路径文档、popcycle.dat 字段文档
- 二手分析：Game Developer（Cities: Skylines）、《Game AI Uncovered》时间切片章节

---

## 1. 现有系统的完整机制（源码走读笔记）

本章是走读中确认的全链路工作方式，作为后续改造的「地层图」——知道每一层是什么，才知道动哪一层会牵动什么。

### 1.1 数据流全景

```
地址包(nz-addr-*.gz 流式解压)
  └→ trafficAddresses() 播种器          461-traffic.js（巴士端点优先吃一半预算）
      └→ addAddress() 注册               traffic.mjs:138-166
          └→ origins[] / stops / 巴士线路端点
depart() 出发（金比例游标选点）          traffic.mjs:168-192
  └→ planTrip() 寻路（预算制）           traffic-route.mjs:315-375
      └→ population[]（粗略层行程）
coarse() 0.4s 间隔推进                  traffic.mjs:224-251
  └→ 进入 365m → promote() 晋升车道级   traffic.mjs:253-260
      └→ arrivals 冲突检查/容量竞争      traffic.mjs:366-393
          └→ cars[]（≤64，advanceTraffic 驾驶）
              └→ selectVisible() 视锥     traffic.mjs:398-408
                  └→ rendered[] → 实例化渲染  traffic-cars.mjs
```

三个容器各司其职：`population`（全部活跃行程，上限由 `tripCapacity()` 与需求目标共同决定）、`cars`（晋升到车道级、参与物理与路口模拟的，硬上限 `trafficCapacity=64`，traffic.mjs:91）、`rendered`（视锥内的，每帧由 `selectVisible` 重建）。

### 1.2 出发系统

- **金比例游标选出发点**（traffic.mjs:169）：`cursor` 以 0.618… 步长在 `origins[]` 上游走（origin 少于 64 个时改用 1/len 均匀步长）——避免随机数重复命中同一住址，出发点天然散布。
- **每 origin 6 秒冷却**（traffic.mjs:171）：`departed` 表防止同一车道短时间连续发车。
- **共享寻路预算**（traffic.mjs:335）：每 tick 2048 条边；普通行程单次上限 360 边（traffic-route.mjs:322），带目的地（地址直达）的放宽到 1024（`addressEdgeLimit`，traffic-route.mjs:314）。**失败搜索与被丢弃的尾部消耗同样预算**——防止繁忙 tick 把行程系统性变短（这是很多商业游戏会做错的细节）。
- **每 tick 最多出发 64 次**（traffic.mjs:336），且预算余量不足 `addressEdgeLimit` 时提前收手。
- **人口容量三重钳制**（traffic.mjs:271-273）：`tripCapacity() = min(⌈路网样点/3⌉, ⌈已注册地址/12⌉, 目的地数)`——随玩家推进流式增长，上限不超前于已加载世界。
- **需求目标**（traffic.mjs:78-84）：`demand[24]` 曲线按 smoothstep 插值（凌晨 0.19 → 早 8 点 1.7 → 晚 17 点 1.78 → 深夜 0.18），乘 `(1−0.25×caution)`，`caution = min(1, rain×1.4 + wet×0.35)`。
- **手动降配先退役远处行程**（traffic.mjs:302-309）：切小容量/天气变差时只削减未晋升的粗略层车，**既有排队不受影响**。
- **巴士是服务承诺**（traffic.mjs:196-222, 312-332）：独立 2048 边预算不与普通车流竞争；每线每 tick 最多补发 2 班；人口满员时额外放宽 3 个名额；端点轮换（`rot%8`）+ 找不到正向路径就反向重试；班距参考新西兰服务模式分桶（高峰 10 分钟/日间 20/夜间 30，traffic-schedule.mjs:12-17），由间隔衍生模拟发车，并非真实逐班时刻数据。

### 1.3 车型组合与情境权重

- **稀有值表** `trafficValues`（traffic.mjs:11-23）：权重 = 1/值。milktruck 215、tractor 260、campervan 150、bus 160 对比普通私家车 7–50、超跑 f458speciale 620。
- **情境乘子** `contextWeights`（traffic.mjs:43-61）：奶罐车只在 5–9 点（×3.2）且偏乡村；拖拉机只在乡村支路（`rural&&rank>=4`）；房车避开城市 CBD（×0.15）且 9–17 点（×1.4）；集装箱车集中在城市（×3）；重卡只走 rank≤3 干线。摩托车按街道/干线分偏好。
- **车型速度帽** `npcSpeedCaps`（traffic.mjs:37）：卡车 80–90 km/h、巴士 80、拖拉机 25——法定限速而非车辆性能。
- 上述三者组合后经 `trafficModelFor`（traffic.mjs:62-73）归一化抽样。

### 1.4 粗略层与晋升管线（「刷新」的发生地）

- **coarse 推进**（traffic.mjs:224-251）：车只是一个标量偏移量沿预算好的边链前进；加速度 2 m/s²；进入封路段（`reports`）立即停车。读取打包坐标（`track.positions`）直算位置，不为每车分配包装对象。
- **晋升/降级对称**（traffic.mjs:253-269）：`promote` 把标量偏移映射到车道几何（`laneGeometry`）并摆位；`demote` 反向换算回边偏移、丢掉车道路径与物理体。**390 m 外强制降级**（traffic.mjs:349），粗略层车在 0.4 s 未更新且进入 365 m 内补推（traffic.mjs:352-355）。
- **优先级排序**（traffic.mjs:362）：`distance² − 55m 的在编奖励`——已晋升的车不会被新到的挤掉，最后一格不震荡。
- **晋升四道门**（traffic.mjs:366-393）：
  1. `ready()` 瓦片已加载（TILE=160）；
  2. `visible` 门：距玩家 `max(65, |speed|×3)` 以内不放行（传送窗口除外，见 §2）；
  3. 冲突区检查：行程中存在交叉口节点（宽度+车长+3m 内）或变道区（±5m）则退回，`retryAt=+0.65s`；
  4. `obstructsEntry`（traffic.mjs:96-109）：对玩家和全部在编车做双向预留——静止碰撞（车长和+1.6m）、接近速度走廊（`range = 车长+2+0.65v+v²/9`，25 m/s 相对速度时约 90 m）、车宽走廊判定。
- **容量竞争**（traffic.mjs:378, 389）：64 满员时新到者按优先级插队，优先级最低的被降级还回粗略层。

### 1.5 车道级驾驶与交叉口（traffic-control.mjs）

- **快照语义**（traffic-control.mjs:477-498）：所有车先各自决策（`lookAhead`），再统一执行——驾驶顺序不会给后处理的车「放行特权」。
- **lookAhead**（traffic-control.mjs:111-193）：感知范围 `45 + speed²/5`（25 m/s 时 170 m）；目标速度取车道曲率 backward-pass 上限（traffic-route.mjs:289-306 的弯道限速传播）×pace×天气系数；对每辆附近车做**车身投影**（横向窗 1.97/2.05 m，玩家打方向时放宽到 5.5 m）；停止/斜置车把前后端点都投影（traffic-control.mjs:166-172）；拖车独立投影（174-181）；跟车速度公式 `(间距+前车速度×0.65)/(2.05+0.75×caution)`（190 行）——本质是 IDM（智能驾驶模型）的离散化近亲。
- **巴士停站**（traffic-control.mjs:119-127）：16 m 外按刹车曲线减速，2.2 m 内停稳后停留 10 s 上下客。
- **信号灯/停车牌**：红灯在停止线前约束（`nzSignalState`，traffic-control.mjs:137-144）；stop 牌需停稳 1 s 才算服过（146-155）。
- **变道协商 mergeGap**（36-109）：提前打指示灯；对目标车道上的车既查同位也查换向互换（`swap` 分支），先承诺者先完成（83-84 行 `first` 判定）；堵死时反向请求后车让位（97-99）。
- **交叉口 junctions**（228-374）：按节点分组；`hasPriority`（195-226）裁决——已在路口内者优先、环岛循环优先、到达时间差 >3.5 s 先到先行、排队轮替（等待 12 s 起）、stop 牌优先于让行、左行驶规则下右转跨对向车道让行、道路等级、右手规则，最后距离/ID 决胜。环岛入口占用检查（288-297）区分「停着的车占住入口」和「已驶离」；浅八字匝道提前收缩（313-334，锥长按夹角算）；玩家占位让全部冲突方向等待（335-371）。
- **死锁破解**：`releaseQueue`/`clearExit`（413-444）——互相对峙的停止车，先逐步扫描（0.25 m 步长）验证整条车体能通过 9 m 出口才放行单独一辆；`clearUntil/clearPast` 只松弛跟车间距、绝不动停止线。
- **积分与回弹**（479-552）：加速度 2.05 / 减速 5.5 m/s²；位移 = min(预留间隙, 梯形积分)；碰撞车进入阻尼悬挂态（`impact`，exp(−2.5t) 衰减）继续滑移；接触回退阈值 0.035 m；成对冲量按质量份额分拆（530-542）；`waited` 计数保留排队位置——蠕行 1 m 以内不掉队（548-550）。
- **回列判定 resumeLane**（447-467）：碰撞后要等 ≥1 s、横摆 <0.55 m、偏航率 <0.2、垂直速度 <0.6、四元数回正（0.92）才重新投影回车道——「 chassis 稳定在轮上」才回归，避免把 displaced 车身硬吸附到车道。

### 1.6 渲染管线（traffic-cars.mjs）

- 每车型**一次性烘焙**（`bakeModel`，82-127 行）：按材质分部件（paint/glass/trim/head/tail/车轮）合并 BufferGeometry，逐实例颜色只有漆色；车手头盔/赛车服固定色；货架牲畜载荷独立批。
- **InstancedMesh 按部件**，`frustumCulled=false`（自身做视锥剔除），`count` 每帧重置、按提交顺序写矩阵；fleet 懒构建（首次出现的车型才烘焙，218 行）。
- **姿态 LOD**（139-180 行）：110 m 内用四轮路面采样拟合局部平面（步长按距离 0.22/0.8/1.6 m），停车队列不再额外消耗采样；72 m 外直接用路网 y。大平移留给 model-view 矩阵（世界坐标 Float32 在 NZ 尺度会丢毫米级精度，173-177 行注释）。
- **车轮旋转由行程距离驱动**（`c.at/radius`，231-234 行）——离屏也推进，回屏不会「车轮瞬停」。
- 灯组：头灯/尾灯 MeshBasicMaterial（toneMapped:false）；刹车灯按 `c.braking` 全亮；指示灯 0.74 s 相位、按 `id×0.1` 错相（237 行）；头灯还向路面照明系统 spill 位姿（95 m 内，252-265 行）。
- **视锥剔除**（275-284 行）：每车一个包围球（半径 `hypot(半长,半宽,1.2)`），拖车再加一球。

---

## 2. 「进入新路就刷新」的三个成因

**结论先行：NPC 并不是凭空生成的。** 每辆车都是从某个地址「车道」出发、有目的地的完整行程（§1.2）。**破功发生在「晋升」环节**：粗略层的车进入玩家 365 m 内被晋升（§1.4），晋升瞬间摆位——如果这一刻车在玩家看得见的地方，就是「刷新」。

### 2.1 机制一：生成圈半径远小于可视距离（主因）

`traffic.mjs` 第 365 行：

```js
const visible=Math.max(65,Math.abs(player.speed)*3);
```

- 静止时 65 m，100 km/h 时 83 m，120 km/h 时 100 m。**任何方向**（`distance2` 全向判断，不看视锥）距玩家 `visible` 以内的车永远不允许晋升出现，以外的随时可以。
- 关键矛盾：NZ 地图一条笔直的新路可视 300 m+，而生成圈只有 65–100 m。**新路的视野走廊一打开，每辆晋升的车都当着玩家的面在 80–100 m 处凭空出现**。弯路、林地遮挡时不明显——所以恰恰是在「进入一条新路」时最频繁看到它。
- 车辆出现时带着当前速度（`coarse()` 推进的速度直接保留），车「从无到有且已经在动」，注视车流的玩家能察觉。
- 对照：GTA III 的生成环在 **200–300 m** 且强制视锥外（来源见 §6.1）。

### 2.2 机制二：瓦片解锁的「批量晋升」（观察到的那一波）

`traffic.mjs` 第 366–370 行：晋升前要过 `ready(x,z)` 检查（160 m 瓦片高度图已加载）。问题在于：

- 瓦片没加载时只 `continue`，**不设退避**（对比 `obstructsEntry` 失败会设 `retryAt=+0.65 s` 错峰，第 386 行）；
- 于是瓦片加载完成的瞬间，该瓦片内**所有候选车在同一个 tick 里集体通过晋升**——这就是看到的一整波「刷新」，而不是一辆一辆自然出现。

### 2.3 机制三：`moved` 传送窗口（重置/切模式时的全量刷新）

`traffic.mjs` 第 297–298 行：单 tick 移动 >80 m 视为「传送」，此后 **1.25 s 内无视 `visible` 圈、无视 `retryAt` 退避**放行晋升——玩家周围瞬间填满车。

- 主循环 dt 钳在 50 ms（[frame.mjs](../src/js/application/frame.mjs) 第 25 行），**驾驶中永远不会触发**（200 km/h 单 tick 才 2.8 m）；
- 实际触发场景：「回到出生点」按钮（roam 模式的 restart 就是回家，[120-stage.js](../src/js/world/track/120-stage.js) 第 172 行）、切换车流模式、`goal=0` 清场后恢复。在出生点附近观察，每次重置都会看到一次全量闪现。

### 2.4 感知层面的第四个因素

新路所在区域的地址包是流式加载的（[461-traffic.js](../src/js/application/driver/461-traffic.js)），玩家抵达时新路的「源头」往往刚注册，行程还没流过来——所以新路先是空的，随后几十秒里由 0.65 s 退避错峰的晋升一波一波补齐。「空 → 突然一批」强化了「刷新」的印象。

---

## 3. 现有系统的优点（应保留的资产）

改造前先明确哪些东西是**对的**，避免重写时丢掉。

| # | 资产 | 位置 | 为什么好 |
|---|---|---|---|
| 1 | **双层模拟（coarse/lane）** | traffic.mjs `coarse()`/`promote()` | 远景车只是标量沿边链推进，近景车才有完整车道跟随/汇流/交叉口模拟。这是 GTA→Watch Dogs→所有开放世界的标准 AI LOD，成本结构健康 |
| 2 | **人口 = 行程，不是车辆** | `depart()`/`planTrip()` | 每辆车从真实地址出发、有目的地、按指数分布行程长度（重卡 ×2.4 跑干线长途，traffic.mjs:177）。比 GTA「车就是路网装饰」高一层，与 Cities: Skylines 的 agent 思路同源但便宜得多 |
| 3 | **预算纪律** | §1.2 | 2048 边共享预算 + 失败搜索等价计费 + 容量三重钳制 + 手动降配先削远处。防自激振荡的完整闭环 |
| 4 | **情境权重系统** | `contextWeights()` | 奶罐车清晨班次、拖拉机只走乡村支路、房车避开 CBD；加 24 小时需求曲线。本质是 GTA SA `popcycle.dat`（分区分时密度表）的等价物，且是手写标定的 |
| 5 | **`obstructsEntry` 防穿脸生成** | traffic.mjs:96-109 | 按接近速度预留走廊（25 m/s 相对速度预留 ~90 m）、双向车宽校验、防插队。比 GTA III 还讲究，外推生成圈时应保留其语义 |
| 6 | **交叉口优先级系统** | traffic-control.mjs | 环岛循环通行权、停止线让行、左行驶右转规则、排队轮替、死锁破解（`releaseQueue`/`clearExit` 扫整个车体路径才放行）、快照决策语义。完成度接近商业水平，是全系统最难重写的部分 |
| 7 | **渲染端纪律** | traffic-cars.mjs | 按部件实例化 + 逐实例颜色、视锥外自动降级还回粗略层、姿态 LOD、大平移留给 model-view 矩阵防浮点精度损失、车轮按行程距离旋转 |
| 8 | **巴士时刻表是服务承诺** | traffic-schedule.mjs | 按 Metlink/AT Metro 真实班距发车，人口满员时多给 3 个名额。「世界有自己的节律」的雏形——恰好是 RCT 哲学的方向 |

---

## 4. 缺陷清单（按玩家感知排序）

| 级别 | 缺陷 | 位置 | 说明 |
|---|---|---|---|
| P0 | 生成圈在视距内 | traffic.mjs:365 | §2.1。全向、不看遮挡；GTA III 为 200–300 m 且强制视锥外 |
| P0 | 瓦片解锁批量晋升 | traffic.mjs:366 | §2.2。`!ready` 分支无退避，解锁瞬间集体晋升 |
| P1 | 390 m 外完全无车 | traffic.mjs:349 | demote 后 population 里的粗略层车**不渲染**（`selectVisible` 只遍历晋升的 `cars`，≤64 辆）。NZ 大视距场景（山上看谷地公路）是空路——population 里有 4096 条行程在跑，远景却什么都不显示 |
| P1 | NPC 无身份、无持久性 | traffic.mjs `depart()` | 车辆是匿名行程实例：行程结束即消失，同一辆车永远不会第二次路过。RCT 的核心魅力「个体可以被认出」完全缺失 |
| P2 | 停止/倒车时的环形空洞 | traffic.mjs:365 | `visible` 全向遮挡了身后 65 m：回头看、后视视角，车在 65 m 处出现 |
| P2 | O(n²) 拓展上限 | traffic-control.mjs | `lookAhead` 每车对全部 `others` 投影（感知范围 170 m 时每对扫描 ~48 个路径点）+ `junctions()` 每节点组内两两比较 + `sharedExits` 双重循环（42 m 内配对）。64 辆没问题，想提到 150+ 会先撞这里 |
| P3 | 暖机期登记开销 | traffic.mjs:288 | 每 tick `addresses(512,addAddress)`，每次登记一个 65 m 空间查询；地址包消化完后变廉价，但头几分钟是真实成本 |
| P3 | 少源期同源车队 | traffic.mjs:169-171 | 地址注册少时金比例游标反复命中同一批 origin，能看到同一车库排出的「车队」；每 origin 有 6 s 冷却但不够散 |
| P3 | 巴士停站占道 10 s | traffic-control.mjs:119-127 | 真实（NZ 巴士确实占道），但玩家容易读成「AI 卡死」；无港湾式停靠 |

---

## 5. 《过山车大亨》的 NPC 活动模型（核心章节）

RCT 的问题是「一个 1999 年的游戏如何让几千个游客都显得活着」。答案不是每帧做智能，而是**四条纪律**。本章数据以 [OpenRCT2](https://github.com/OpenRCT2/OpenRCT2) 源码为准（`src/openrct2/entity/Peep.h` 与 `Guest.h` 直读），逐条标注出处。

### 5.1 总体架构：40 Hz、错峰更新、决策只发生在事件点

- **逻辑 tick 基准 40 次/秒**。OpenRCT2 把「游戏循环应以稳定 40 Hz 运行」列为已知问题目标（OpenRCT2 issue tracker），社区逐行考证也按 40 ticks/s 换算内部计时（如地块清扫周期 ~13 s = 40 ticks/s × 520 ticks）。
- **游客不是每个都被每 tick 更新**——更新在 sprite 列表上轮转错峰（社区考证；这意味着单 tick 成本与游客总数解耦到「列表遍历」级别）。
- **peep 在两点之间行走时零决策**：只是朝 `destinationX/destinationY`（各 uint16）走，`destinationTolerance` 定义「多近算到」（0 = 精确，Peep.h 原注释 *"How close to destination before next action/state"*）。
- 所有智能（选下一个游乐设施、买东西、找长椅、决定离园）都发生在**到达事件点**的那一次 tick。
- 选设施是纯打分：刺激度 vs 个人偏好（1 字节 `IntensityRange`）+ 排队长度 + 自己的满意度，**没有任何前瞻模拟**。

> 来源：Peep.h/Guest.h 直读 + OpenRCT2 社区考证（见附录）。Chris Sawyer 以 x86 汇编独力写成、整数定点运算——见其 [Atari Club 访谈](https://medium.com/atari-club/interview-with-rollercoaster-tycoons-creator-chris-sawyer-684a0efb0f13)。

### 5.2 出生与消亡都是「叙事的」——零 pop-in 的根本原因

**peep 只能从公园大门走进来，只能从大门走出去。** 游戏里不存在任何「在视野内把一个游客放到地上」的代码路径：

- 出生点 `PeepSpawn` 固定在公园入口旁（场景编辑器规则：出生点必须在入口牌前至少 1 格，或恰在门所在的格子——[OpenRCT2 论坛](https://forums.openrct2.org/topic/2553-cannot-place-spawn-points-in-scenario-editor)）；
- 出生率由**公园评分、营销活动、票价**驱动（免费/半价入园各有独立系数——[r/rct OpenRCT2 机制指南](https://www.reddit.com/r/rct/comments/83xn59/openrct2_guide_when_and_how_do_guests_spawn)）；入口/路径配置不合法时游客直接不出生（[论坛 bug 帖](https://forums.openrct2.org/topic/6096-bug-open-my-park-and-guests-wont-spawn)）；
- 游客有两类行为集：**normal（闲逛）与 headed-to（奔目标）**（[Frontier 论坛拆解](https://forums.frontier.co.uk/threads/understanding-the-ebb-and-flow-of-guests-guest-ai.504655)）——决定「进门扩散」还是「直奔某设施」；
- 离园游客带走一生的花销记录，公园评分反馈闭环就是从这些个体结算聚合出来的。

**对应到赛车游戏**：车从「地图边界的干线缺口」进入（SH1 的南北两端、轮渡码头、隧道口），从同样的地方离开。NZ 地图是有限路网，天然有边界——把 3–6 个边界路段定为「世界门户」，所有行程的起点/终点要么是地址车道，要么是门户。晋升只允许发生在门户与遮挡处，**pop-in 从机制上不可能发生，而不是被参数掩盖**。

### 5.3 Guest 结构逐字段解析（512 字节的一生）

`Guest.h` 末尾有硬约束 `static_assert(sizeof(Guest) <= 512)`。实测字段：

| 字段组 | 内容（Peep.h / Guest.h 实测） | 启发 |
|---|---|---|
| 需求 | `happiness/happinessTarget`、`nausea/nauseaTarget`、`hunger`、`thirst`、`toilet` 全是 **uint8**（上限 255） | 8 bit 够表达一切「人类状态」；每项配一个 `*Target` 做缓动，状态变化不跳变 |
| 精力 | 在基类 Peep：`energy/energyTarget` uint8，常量 `kPeepMinEnergy=32`、`kPeepMaxEnergy=128`、`kPeepMaxEnergyTarget=255`（原注释 *"Oddly, this differs from max energy!"*——原版遗留怪癖） | 基类/子类拆分：staff 与 guest 共享移动/寻路，需求只在 Guest |
| 思想队列 | **只存 5 条**（`kPeepMaxThoughts=5`），每条 = 类型 + 联合（设施 ID/商品/裸值）+ `freshness`（越大越旧）+ `fresh_timeout`（每 tick 衰减） | 记忆不是数据库，是**会过期的 5 条便签**。新念头挤掉旧念头 |
| 决策阈值 | 编译期常量：饥饿/口渴 **25**、如厕 **28**、垃圾 **23**、恶心 **22**、破坏 **15**、迷路/找不到出口 **8**、长队 **25** | 全是查表比较，零计算 |
| 病理耐受 | `nauseaTolerance` 四档（none/low/average/high）决定同一设施把谁吐出来 | 同一刺激、不同阈值 → 个体差异是查表不是算法 |
| 强度偏好 | `IntensityRange`——一个字节装 min/max 两个 nibble，构造时 clamp 到 15 | 位打包 |
| 花销分账 | `cashInPocket`/`cashSpent` + `paidToEnter/paidOnRides/paidOnFood/paidOnDrink/paidOnSouvenirs` 五个 `money64` 分账 | 个体行为可结算、可聚合——评分闭环的数据基础 |
| 入园时刻 | `parkEntryTime`（int32，带 accessor） | 「玩了多久」一算便知，催离园决策 |
| 设施记忆 | `favouriteRide`+评分、`previousRide`、`hasRidden` 历史、4 张照片引用（`photo1RideRef…photo4RideRef`）、`guestHeadingToRideId` | 「去过什么/喜欢什么/正要去哪」都是小字段 |
| 寻路缓存 | 基类：`pathfindGoal`（TileCoordsXYZD）+ **`pathfindHistory[4]`**；换目标时 `resetPathfindGoal()` 清空（原注释 *"forget any stored pathfinding history"*）；另有 `pathCheckOptimisation`（*"see peep.checkForPath"*） | 寻路结果按目标缓存，重算只在目标变化时发生——**决策频率决定寻路成本** |

### 5.4 状态机：24 个状态 + 约 40 个动作

`PeepState` 实测 24 个值：`falling`（含溺水）、`queuingFront`、`onRide`、`leavingRide`、`walking`、`queuing`、`enteringRide`、`sitting`、`picked`（被夹起）、`patrolling`、`mowing`、`sweeping`、`enteringPark`、`leavingPark`、`answering`、`fixing`、`buying`、`watching`、`emptyingBin`、`usingBin`、`watering`、`headingToInspection`、`inspecting`（后六项是 staff 用同一套状态机）。`PeepActionType` 约 40 个：吃食物、摇头、掏空口袋、惊叹（wow）、呕吐（throwUp）、跳跃、读地图、拍照、鼓掌、作呕、取钱（withdrawMoney）……`idle=254`、`walking=255` 收尾。乘坐设施另有 22 段 `PeepRideSubState`（从到入口到出商店）。

要点：**状态少而全，动作是状态的表面**。游客的全部人生被 24 个状态覆盖，没有任何「高级 AI 原语」。

### 5.5 涌现感来自「可观察性」，不是「每帧智能」

1. 每个个体**可以被跟随、被查询**（点开看名字、需求、想法、钱包）——可观察性制造「他有自己的生活」的信念。研究者从游戏里提取出 **56 种面部表情**，与内部状态因果对应、能预测下一步行为（[Jürgen Gravestein 的拆解文](https://jurgengravestein.substack.com/p/breaking-news-rollercoaster-tycoons)）；
2. 需求有**后果链**：吃了东西→想上厕所→找不到厕所→弄脏地面→其他游客踩到→满意度下降→评分下降→出生率下降。因果穿过个体也穿过世界（来源同上；机制层面对应 §5.3 的阈值表）；
3. 思想是**玩家可读的**——「这队太长了」既是 AI 的决策依据，也是给设计师/玩家的反馈通道。RCT 社区（如 Marcel Vos 的视频）长期以此为研究对象。

**对应到赛车游戏**：不需要给 NPC 加一瓦特的智能，需要给现有 4096 条行程加「可读性」：车牌、一个 5 条的「最近事件」便签队列（被超车/让行/堵在环岛/雨天打滑）、偶尔的车主行为痕迹（路边停着的皮卡货斗里有砍好的木头——`contextWeights` 已经会选皮卡去乡村了）。玩家看到两次同一辆车、或看到一辆车的行为与它停驻的农场一致，「世界是活的」信念就成立了。

### 5.6 RCT → 本项目 翻译表

| RCT 概念 | 本项目对应物 | 现状差距 |
|---|---|---|
| 大门 = 唯一出入口（零 pop-in） | 地图边界干线缺口/轮渡/隧道 = 「世界门户」 | 无门户概念；晋升任意位置发生（§2.1/2.2） |
| Guest 512 字节身份 | 每车 ~40 字节档案（漆色/车牌/目的/偏好/事件便签） | 无身份，行程结束即消失（§4 P1） |
| 24 态状态机，决策只在事件点 | coarse 层已是「零决策执行」；缺中途决策点 | 行程起点→终点无重估（封路只在出生时规避，§1.2/§1.4） |
| 寻路缓存 4 项、换目标才重算 | 现有行程一次性规划不重算 | 方向一致，缺「事件触发的重规划」 |
| 思想 5 条带过期 | 事件便签 5 条 | 无 |
| 出生率 = 评分 × 营销 × 票价 | `demand[]` × 区域 × 天气 | 已有全局曲线，缺「按区域」维度 |
| 需求阈值查表 | `contextWeights` 阈值查表 | 已等价 |

---

## 6. 其他低成本方案：GTA / Watch Dogs / Cities: Skylines

### 6.1 GTA III / VC / SA（环境车流生成的原典，逆向已开源）

- **两种车源**：①`car generators`——静态生成点（主脚本 SCM/数据定义，GTA III/VC 在**最近的路径节点**生成，SA 改为在玩家前方生成——[gtamods 0ADD opcode 页](https://gtamods.com/wiki/0ADD)）；②环境车流——管理器在相机附近的路径节点上生成、过远移除。
- **生成 = 路网节点 + 相机环 + 视锥排除**：re3 源码中环境车流由 `CTrafficManager`/`CCarCtrl` 在 `CPathFind` 车路节点（carpaths `.dat`/`QA`/`QR` 文件）上生成，生成环在**视锥外优先**；消失绑定流式加载距离（约 70–140 单位 ≈ 200 m+）。路径节点有「进入范围必生成」flag 与生成频率字段（[gtamods PATH 段](https://gtamods.com/wiki/PATH_(IDE_Section))、[GTAForums 路径文档](https://gtaforums.com/topic/93990-paths-documentation-for-sa-vc-and-gta3/page/3)）。佐证：GTA III 低机位相机时路面车流直接消失（[GTA wiki glitch 页](https://gta.fandom.com/wiki/Glitches_in_GTA_III)）——因为它按「相机可见性」调度生成。社区 mod（Extended Population）能把生成推到 ~240 m，反向证明原版生成距离就在 100 m 量级、可调。
- **密度数据外置**：SA 的 `popcycle.dat` 按**区域类型 × 时段**两维给出行人组/车流密度（16 列对应一天各时段，区域分 business/countryside/busy/quiet 等——[Traffic Plus+ GitBook 字段文档](https://red-ita.gitbook.io/traffic-plus+/learn-more/popcycle.dat)、[GTAForums 实操](https://gtaforums.com/topic/377419-can-i-increase-traffic-in-gta-san-andreas)、[GTA IV 版结构解释](https://steamcommunity.com/app/12210/discussions/0/4337607287061278205)）。本项目 `demand[]` + `contextWeights` 已是它的等价物，缺「按区域」一维——把 24 个数变 24×3 个数的查表即可。
- **生成速率与资源联动**：GTA III 车流生成率受已加载车辆模型数（`ms_numVehiclesLoaded`）影响——内存压力反馈到生成率（re3 源码）。朴素的「预算自适应」，与现有 `tripCapacity()` 思路一致。
- 第一手资料：re3（GTA III）/ gta-reversed（SA）逆向源码可直接读；主程序 **Obbe Vermeij** 在 X 上持续发帖拆解当年实现（如[红绿灯状态机](https://x.com/ObbeVermeij/status/1890434912882213208)）。
- 同思路的社区工程描述（ring + 视锥排除 + 节点生成的完整规格化写法，含「despawn 需同时满足超出外径且不可见」「按区域加权车型池」「种子 = edge id + 时段，禁 Math.random」）：[threejs-worldgen issue #79](https://github.com/AskAlice/threejs-worldgen/issues/79)。

### 6.2 Watch Dogs 2 —— 预算化群体（GDC 2017, Roxanne Blouin-Payer）

核心是**分层预算**：近景全量 agent、中景简化行为、远景退化为统计。NPC 携带「情境属性表」驱动反应而非剧本——制作组称之为「anecdote factory」，那张表 **200+ 列、摊开三块显示器**（[GDC Vault](https://gdcvault.com/play/1024426/Helping-It-All-Emerge-Managing)、[YouTube](https://www.youtube.com/watch?v=LHEcpy4DjNc)、[Polygon 报道](https://www.polygon.com/2017/2/28/14759654/watch-dogs-2-gdc-2017-crowd-ai-panel)；同场报告的遥测结论：该作玩家探索时长比前作多 30%）。对本项目的映射：coarse 层即远景统计层，已存在；缺的是「中景」——390 m 外可以有一个**只渲染不模拟**的第三层（§7 方向 D）。

### 6.3 Cities: Skylines 2 —— 反面教材（全个体模拟的代价）

CS1 有硬性模拟人口上限；CS2 去掉上限、对每个市民做全生命周期模拟（lifepath、家庭、工作、感受——[官方 Simulating Life 开发日志](https://www.youtube.com/watch?v=OTOPkhWcIRQ)、[Traffic AI 特性页](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/traffic-ai)），结果大型城市模拟速度显著下降，社区争议大（[“CS must drop its obsession with 1:1 agent simulation”](https://www.reddit.com/r/CitiesSkylines/comments/1nqvchj/)；CS1 时代的硬上限与取舍见 [Game Developer 文章](https://www.gamedeveloper.com/design/how-traffic-works-in-cities-skylines)）。教训：**个体化的价值在「可观察性密度」，不在「模拟总数」**。RCT 用 512 字节 × 40 Hz 错峰更新达到了 CS2 用完整 lifepath 想达到的信念感。本项目（行程级个体 + 近景才升级）已经是正确的折中，别被 CS2 式「全部真实」诱惑。

### 6.4 通用技法

- **时间切片**：《Game AI Uncovered》专章 [*Not All Agents Need to Be Updated at the Same Time*](https://attachments.are.na/42448192/2afc701f8d07f9211ef468c58abcd69c.pdf)——每帧只更新一个子集、错峰轮转。现有 coarse 层的 0.4 s 间隔更新即同一思路（RCT 的 sprite 列表轮转也是）。
- **跟驰模型**：学术界的 IDM（Intelligent Driver Model，Treiber 等）是车道跟驰黄金标准；现有 `brakeSpeed`（√(v²+2ad) 刹车曲线 + 缓从事项）本质是它的离散化近亲——不必引入新模型。

---

## 7. 改进方向地图（不动代码的路线）

按性价比排序；B、C 几乎零成本，可先行。

| 方向 | 借鉴来源 | 预估成本 | 收益 |
|---|---|---|---|
| **A. 生成圈外推 + 视锥/遮挡规避**：晋升准入从「全向 65 m」改为「环带 100–250 m 且视锥外优先；视锥内只有被地形/建筑遮挡的候选可放行」 | GTA III（re3 的 CarCtrl） | 低——traffic-cars.mjs 的 `visibility()` 视锥已每帧算好，晋升判定处复用即可 | 直接消灭 P0 主诉「进新路刷新」 |
| **B. 瓦片解锁错峰**：`!ready` 分支补 `retryAt=elapsed+随机(0.3~0.9)` | 现有机制的自然延伸（obstructsEntry 已有同类退避） | 极低（一行） | 消灭批量波次感 |
| **C. 传送窗口收紧**：`moved` 的 opening 窗口内也只放行视锥外候选 | RCT「出生即有来处」哲学 | 极低 | 消灭重置闪现 |
| **D. 远景第三层（可选）**：390 m 外粗略层车以无材质细节的低模/纯盒体渲染（现有 InstancedMesh 管线加一组每类型一次性烘焙的低模），随距离淡出 | Watch Dogs 2 中景层 | 中 | NZ 大视距场景公路不再空 |
| **E. RCT 式身份**：每车 ~40 字节持久档案（漆色/车牌/目的/偏好/5 条事件便签），行程结束按概率存入「地区常驻池」，后续行程优先复用老车 | RCT Guest struct（§5.3） | 中 | 「认出同一辆车」；为将来玩家-NPC 关系（记仇/礼让）打地基 |
| **F. 决策事件化**：行程中途在路口/长干线插入廉价重估点（堵→改道、长途→中途停靠） | RCT 事件点决策（§5.1） | 中低 | 车流对封路/事故从「完全不能反应」变为「路过才知」，成本有界 |
| **G. 密度按区域分档**：`demand[]` 从 24 值扩为 24×区域档（CBD/近郊/乡村） | popcycle.dat（§6.1） | 低（数据表+一处查表） | 早高峰 CBD 与午夜乡村的差异可感 |

**建议顺序**：B + C（零成本，先做）→ A（主诉根治）→ E（RCT 精髓，性价比最高的「质感」投资）→ G → F → D（最贵，放最后，且仅在能接受低模远景的前提下做）。

---

## 8. 附录：全部来源链接

**RCT / OpenRCT2（第一手源码与机制）**
- [OpenRCT2 Peep.h](https://github.com/OpenRCT2/OpenRCT2/blob/develop/src/openrct2/entity/Peep.h)（结构体、24 态状态机、寻路缓存 `pathfindHistory[4]`、能量常量）
- [OpenRCT2 Guest.h](https://github.com/OpenRCT2/OpenRCT2/blob/develop/src/openrct2/entity/Guest.h)（需求字段、5 条思想队列、花销分账、512 字节 static_assert）
- [Chris Sawyer 访谈（Atari Club）](https://medium.com/atari-club/interview-with-rollercoaster-tycoons-creator-chris-sawyer-684a0efb0f13)
- [Jürgen Gravestein：RCT 游客的内部模型（56 种表情、需求后果链）](https://jurgengravestein.substack.com/p/breaking-news-rollercoaster-tycoons)
- [r/rct：OpenRCT2 游客出生机制指南（评分/票价/营销系数）](https://www.reddit.com/r/rct/comments/83xn59/openrct2_guide_when_and_how_do_guests_spawn)
- [OpenRCT2 论坛：出生点放置规则（入口前 ≥1 格）](https://forums.openrct2.org/topic/2553-cannot-place-spawn-points-in-scenario-editor) ・ [入口配置不合法不出生的 bug 帖](https://forums.openrct2.org/topic/6096-bug-open-my-park-and-guests-wont-spawn)
- [Frontier 论坛：游客两类行为集（normal / headed-to）与进出流](https://forums.frontier.co.uk/threads/understanding-the-ebb-and-flow-of-guests-guest-ai.504655)
- [RCT Fandom：Guests and Staff（观察/拍照等行为）](https://rct.fandom.com/wiki/Guests_and_Staff)
- [MicroRCT：RCT 机制的开源仿真器（arXiv）](https://arxiv.org/html/2105.04342v1)
- 40 Hz tick 与错峰更新：OpenRCT2 仓库已知问题（game loop @ 40 Hz）与社区逐行考证（faaez.co.in «The Code Excavation» 等以 40 ticks/s 换算内部计时）

**GTA 系（车流生成原典）**
- [gtamods wiki：PATH 段（GTA III/VC 车流路径与生成频率）](https://gtamods.com/wiki/PATH_(IDE_Section))
- [gtamods wiki：0ADD opcode（car generators 在最近路径节点生成）](https://gtamods.com/wiki/0ADD)
- [re3（GTA III 逆向源码）](https://github.com/GTAmodding/re3)，DMCA 后恢复的[报道与镜像说明](https://www.gamingonlinux.com/2021/06/gta-iii-and-vice-city-reverse-engineered-code-is-back-up-on-github)
- [gta-reversed（GTA SA 逆向源码）](https://github.com/gta-reversed/gta-reversed)
- [Obbe Vermeij（GTA III/VC/SA 主程序）技术帖示例：红绿灯状态](https://x.com/ObbeVermeij/status/1890434912882213208)
- [GTAForums：Paths documentation for SA/VC/GTA3（节点 flag、生成频率）](https://gtaforums.com/topic/93990-paths-documentation-for-sa-vc-and-gta3/page/3)
- [popcycle.dat 字段文档（Traffic Plus+ GitBook）](https://red-ita.gitbook.io/traffic-plus+/learn-more/popcycle.dat)
- [GTAForums：popcycle.dat 实操](https://gtaforums.com/topic/377419-can-i-increase-traffic-in-gta-san-andreas) ・ [GTA IV 版结构解释（区域类型×时段）](https://steamcommunity.com/app/12210/discussions/0/4337607287061278205)
- [GTA III 低机位车流消失 glitch（佐证视锥调度）](https://gta.fandom.com/wiki/Glitches_in_GTA_III)
- [GTAForums：阻止车流/行人消失（生成距离可调）](https://gtaforums.com/topic/985896-how-to-prevent-trafficpeds-from-despawning)
- [Extended Population mod（生成推远到 ~240 m）](https://libertycity.net/files/gta-3/247879-extended-population-by-cryfore-more.html)
- [threejs-worldgen issue #79：GTA III 风格环境车流的规格化工程描述](https://github.com/AskAlice/threejs-worldgen/issues/79)

**群体预算 / 时间切片 / 反面教材**
- [Watch Dogs 2 群体 AI（GDC 2017，GDC Vault）](https://gdcvault.com/play/1024426/Helping-It-All-Emerge-Managing) ・ [YouTube](https://www.youtube.com/watch?v=LHEcpy4DjNc) ・ [Polygon 报道（200+ 列情境表、探索时长 +30%）](https://www.polygon.com/2017/2/28/14759654/watch-dogs-2-gdc-2017-crowd-ai-panel)
- [Cities: Skylines 交通 agent 设计（Game Developer）](https://www.gamedeveloper.com/design/how-traffic-works-in-cities-skylines)
- [CS2 全个体模拟的代价（社区讨论）](https://www.reddit.com/r/CitiesSkylines/comments/1nqvchj/) ・ [Paradox 官方 Simulating Life 开发日志](https://www.youtube.com/watch?v=OTOPkhWcIRQ) ・ [Traffic AI 特性页](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/traffic-ai) ・ [Paradox 论坛：agent 交通建模](https://forum.paradoxplaza.com/forum/threads/is-it-a-good-idea-to-model-the-traffic-system-differently.1710000)
- [Game AI Uncovered：Not All Agents Need to Be Updated at the Same Time（时间切片章节 PDF）](https://attachments.are.na/42448192/2afc701f8d07f9211ef468c58abcd69c.pdf)
- [Watch Dogs: Legion 个体化模拟（Game Developer）](https://www.gamedeveloper.com/design/how-watch-dogs-legion-s-play-as-anyone-simulation-works) ・ [Ubisoft 开发者博客：构建伦敦的工具](https://news.ubisoft.com/en-us/article/4po3S9Pwp1YcgBmGPmQxAh/watch-dogs-legion-the-tools-that-built-london)
