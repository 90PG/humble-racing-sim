# 惠灵顿大区联机与 NPC 实施手册 · Luna 与 Terra

配套[总体计划](./部署版多人联机与NPC混合驾驶计划.md)。W00 起点为 `2dbffa5`，新西兰站首个完整常驻版本为 `d437771`。除显式注明的外，路径从仓库根目录算起。标为「拟建」的接口、消息、开关和测试尚未交付。

**当前进度**　[W25–W36](#resident-results) 对应 `d437771` 常驻版本。[W37–W46](#on-demand) 在 `148bd95` 接入按需重建、单机实况和道路房接任，`9911aba` 增加候补压缩与天气接续。`f5952e7` 首次发布至新西兰站，增加交接时的时刻版本、旧时段车辆和弯道形状。使用[本轮实测](#trip-results)核对覆盖与局限。发布版本和回退方式以[站点记录](../tools/sites.md#nz-road-runtime)为准。W00–W36 的日志保留作历史对照。新西兰站 `4a3d95e` 已包含 `07eb69d` 续程修复。[10 秒解堵与驾驶偏好](#traffic-driving)已通过本地单机回归，未发布。继续前先看[开发进度与验收顺序](./NPC交通开发进度.md)。

**范围约定**　[主站与本地扩展包计划 P00–P07](./主站与本地扩展包计划.md)记录跨站和新西兰全国方向。这里的 `nz-wellington`、大区边界、道路规则和区域样本只用于首个实现。不把这些常量作为未来所有地图的通用规则。默认新西兰，额外地图与车型以后可通过电脑本地文件扩展，当前不动日本站。

## 先读这一页

**交付画面**　房主在新西兰站选择「惠灵顿大区 → 多人在线 → 道路漫游」，设置早晨、雨天、自动车流，在 Lambton Quay 等朋友。乙从房间码进入，随一辆 21 路公交开到下一个停靠点。随后两人分开，一人留在城里，另一人开往外围全国路网，双方都能遇到遵守路权的车辆。重新会合后，同一辆公交、同一盏信号灯和同一次碰撞在两端一致。第三、第四人可以途中加入。开关天气不重载地图。

**范围已经确定**　入口 `nz-wellington`，国家 `nz`，大区键 `wellington`。以[游戏全国地图的大区范围](../tools/nz-map.md)与可驾驶路网为准。Wellington City、Porirua、Lower Hutt、Upper Hutt 的高清覆盖边缘不能挡车。Kāpiti Coast 和 Wairarapa 方向也要验收。阶段内允许先跑一条街，全区完成必须有外围、跨覆盖层、远距离分离、重叠、跨大区边界五类证据。首版沿用总体计划的建议，区外行驶、渡轮转场和切入独立赛道留到后续。

**执行办法**

1. 从头复现旧版时先做 W00。接手按需方案先读 [W37–W46](#on-demand) 和[当前实测](#trip-results)，按未验证项目补反例，不重做已经通过的卡。每次只选依赖已满足的卡，按当前函数名重新定位。
2. 每卡提交给复核者的内容包括改动文件、测试命令、通过和失败项、可复现记录。用末尾模板更新进度。测试环境缺失写「未验证」并继续不依赖它的卡。旧测试已失败时保留原日志，不把旧失败当作新卡通过。
3. 临时日志留在本机临时目录。不得覆盖现有地图、用户存档或其他未提交改动。公开发布独立授权。运行本地联机验证时显式指定本机中继，检查浏览器实际连接地址。
4. 每张卡保留单机入口。新协议、新道路房、远景分别有独立开关。未达到道路房门槛时在开发预览里验证，不向所有玩家展示可用。

| 批次 | 顺序 | 结束时能演示什么 |
|---|---|---|
| M0 | W00 → W01 → W02 | 旧功能有基线，能找到区内外道路并记录同一时刻的世界 |
| M1 | W03 → W04 → W05 → W06 | 两端可建房，固定雨赛、AI 补位和权限正确 |
| M2 | W07 → W08 → W09 → W10 → W11 | 离线两条轨迹分开跑，路面、车流和碰撞不依赖摄像机 |
| M3 | W12 → W13 → W14 → W15 → W16 → W17 | 两人全区漫游、途中加入、天气过渡、断线恢复 |
| M4 | W18 → W19 → W20 → W21 | 四人候选、常驻 NPC、区域需求、实况和部署包验收 |
| M5 | W22 → W23 → W24 | 改道、可选远景、道路混合竞速 |
| M6 | W25–W36 | 现版全区常驻模拟、近场接管、四人道路房与部署 |
| M7 · 已接入，持续验证 | W37–W46 | 由时刻重建车流，单机实况在本机算，房主接管全员近场。空房停止计算，房主可自动接任 |

### 代码里最容易踩的坑

| 入口 | 当前限制 | 处理卡 |
|---|---|---|
| [461-traffic.js](../src/js/application/driver/461-traffic.js) | `trafficAvailable()` 排除了 `net.on`。本地流量关会直接 `clearTraffic()`。换 track 重建 flow，`ready` 只看镜头附近的瓦片 | W07–W10、W14 |
| [480-race.js](../src/js/application/race/480-race.js) | `roam.advance` 调车流和区域更新，`netFleetBuild` 与赛道流程绑定 | W12、W14 |
| [061-japan.js](../src/js/world/road-network/061-japan.js) 与 [230-stream-manager.js](../src/js/world/streaming/230-stream-manager.js) | 全国路网共用前一个文件的 `desired/decodeWindow`，后者用 `streamTick(focus=game.car)` 等管理显示窗口 | W01、W07 |
| [466-netplay.js](../src/js/infrastructure/network/466-netplay.js) | 旧快照 14 字节头、每车 30 字节，引用赛车进度，车辆 ID 仅一字节 | W03、W13 |
| [relay.mjs](../server/relay.mjs) | 房主二进制广播，客机上行只转发小于 64 字节的帧并加一字节席位号 | W03、W13、W20 |
| [harness/net.js](../harness/net.js) | 沙箱将 weather 设为 null，接触数据有覆写 | W05、W06 必须另测真实浏览器 |
| [架构检查](../tests/architecture.js) | simulation 只引用 simulation，不能读取 DOM、网络或 game。基础设施与表现层不能反向导入 application | 纯计算放模块，由应用层接线。供旧脚本使用的导出核对 [runtime.mjs](../src/js/application/runtime.mjs)，新增旧式 JS 要注册到 build.js |

## M0　建立可复现的起点

### W00　记录基线 · 无依赖

在仓库根执行以下已有命令。需要 Node ≥ 22.13。本地地图包缺失时先记录缺项，协议和纯逻辑测试仍可做。

```sh
git status --short
git rev-parse HEAD
node --version
ls -lh maps/nz-{wellington,addr-wellington,detail-wellington,skin-wellington,streets}.gz
node tests/architecture.js
node --test tests/relay.test.mjs tests/nz-traffic.test.mjs tests/traffic-body.test.mjs
node --test tests/nz-stream-window.test.mjs tests/nz-stream-coverage.test.mjs tests/nz-zcode.test.mjs
node harness/net.js --quick
```

按 [README](../README.md) 启动本地新西兰站后，使用 `python3 tests/nz-traffic-web.py --url http://127.0.0.1:8147 --drive --seconds 300` 检查单机。没有浏览器依赖时记录缺项。保存版本、加载时间、帧时、NPC 数、测试输出。短测不能替代完整一圈。

### W01　固定道路样本并判断边界 · 依赖 W00

拟建 `tests/fixtures/wellington-room.mjs`。每点记录坐标系、经纬度或游戏 x/z、吸附后道路标识、路层、区域键、覆盖来源、行驶方向。不要把经纬度当成 x/z。下列坐标是取样起点，不能直接当成安全出生位。

| 点 | 来源坐标或查找方法 | 要验证的情况 |
|---|---|---|
| A Lambton Quay | -41.280619, 174.775813 | 城区公交、红灯、跟车 |
| B Karori 隧道附近 | -41.287542, 174.756223 | 视线遮挡、隧道口、反向出洞 |
| C Hutt Road | -41.262632, 174.786638 | 分合流，玩家切入 NPC 队列 |
| D Lower Hutt | -41.2136, 174.9066 | 与 A 同时运行两个窗口 |
| E Porirua | -41.125, 174.842 | 高速预取、主客机互换 |
| F Upper Hutt SH2 | -41.107950, 175.211113 | 山道坡度、弯后来车 |
| G Wairarapa | [卡特顿钟楼](../src/js/world/062-nz-landmarks.js) 的 driveX 229016、driveZ -49266 | 全国路网接地、远端查询 |
| H Kāpiti 方向 | 从 [Transmission Gully 复查点](../tools/nz-map-roadmap.md) -41.001504, 174.963414 沿路向北，选经数据确认已出高清覆盖且仍属区内的可驶段 | 写入实测坐标和覆盖依据，起始点本身不能算已跨界 |
| I 大区出口 | 沿路网找相邻采样点从区内到区外的一条道路，存内外各一点及上个可折返路口 | 验证可通行范围与临界抖动 |

A、B、D 取自 [单机车流脚本](../tests/nz-traffic-web.py)，C、F 取自 README，E 取自 [高速脚本](../tests/nz-highways-web.mjs)。分别验证本地和部署精简包。按道路几何与大区面判定归属，不能用包是否常驻或四城矩形判断。跨界边切出区内段，路线规划排除借道区外再返回。提前至少一个安全路口引导，越界前减速并在合法位置折返。路层未知或数据未就绪时显示等待，不能误判越界。完成条件为 A–I 全部有可复查记录。

### W02　加观测与回放 · 依赖 W01

拟建 `tests/wellington-replay.test.mjs`。先用 A 静止、乙从远处接近、相遇、分离的固定轨迹。每隔 60 个模拟步记录一次，生成、碰撞、换窗、销毁发生时额外记录。每条记录至少含房间匿名标识、轮次、tick、角色、地图版本、环境版本、道路层、玩家位置、NPC 标识与事件原因。把实体按 ID 排序，比较相同 tick 的共同关注区，排除镜头和本机画质。故意复制一辆车、漏一个删除事件、注入一次旧环境版本，工具须分别报告首个分歧 tick 和实体。开关关闭后不持续写日志。

## M1　让房间设置真正影响驾驶

### W03　隔离第二版房间 · 依赖 W02

在中继和联机模块增加版本分支。沿用 create/join/resume，建房记录协议、模式、地图、大区、构建清单摘要和容量。先支持 inspect 查询再占位。建议测试文件 `tests/relay-room-v2.test.mjs`。同一中继同时开旧赛道房和新版道路房，验证旧版包不被改写、错误站点不占位、第五位道路玩家被拒、满员后原成员持票仍能恢复。中继按房间能力限制人数，双人阶段拒绝第三人。

### W04　大厅和准备状态 · 依赖 W03

改 `530-menus.js`、`550-ui.js`、`466-netplay.js`、两个页面模板及中英文文案。未选真实赛道也可按码查房。区分房主可编辑与客机只读。大区和集合点可见，AI 数只在赛道显示。把当前设置提交给中继，收到确认后再显示生效。每次改动带期望版本，旧版本拒绝并回填当前状态。准备后换车、加载超时、双击开始、客机伪造开始各做一例。只有一条有效 start，且大厅取消不残留车队。

### W05　固定天气与时段 · 依赖 W04

在 `476-weather.js`、`100-renderer.js` 和 `player-motion.js` 接入房间环境。先做白天晴、黄昏雨、夜间湿地三个组合，再补齐总体计划固定选项。进房保存个人设置，离房和连接失败都还原。模拟两台机器的本地时间相差 8 小时、客机网址强制晴天。用相同车型、轮胎、初速、路段、制动输入对比干湿两次停车距离，记录抓地参数和两端天气。固定湿地允许雨量为零。房主换座后结果不可只对房主生效。

### W06　赛道回归 · 依赖 W05

先跑 `npm run test:net` 与 `npm run test:race`。另用真实网页开 3 人黄昏雨赛，请求 6 AI 得 5 AI，再加入一人得 4 AI。核对同轮发车格、暂停时钟、结算表和第二局晴天。赛道拒绝途中加入，房主不能临时改雨量。将网页用例和 W05 参数记录一起保存。到这里仅证明赛道房完成。

## M2　先在本地证明两个位置可以共享车流

### W07　分离物理窗口与显示窗口 · 依赖 W02

在 W01 的 A、G 两处建立可独立查询的物理窗口。先核对 `decodeWindow`、`prepareStreamWindow`、`streamRetrack`、`streamSweep` 及 `citySamplesNear` 对全局 track 的依赖。拟建 `world/road-network/road-window.mjs` 管理每处的道路索引、路面高度、桥层、车道与碰撞数据，显示窗口仍只跟随本机。按中心和预取范围合并请求，共享数据按引用计数释放。异步任务标记窗口代号，过期结果不覆盖新区。

**验收**　先单独加载 G 记录同路层 20 个轮胎采样，再让房主停在 A、客机在 G 重采。高度差建议 ≤ 2 cm，路层和车道一致。交换位置再测。重复合并、拆分 10 次，窗口数回落。禁用远端建筑绘制后仍能查到必要的静态碰撞体。若失败，先查查询函数是否仍读取 `game.track` 或镜头瓦片，不要用放大绘制半径掩盖。

### W08　让行程跨窗口存活 · 依赖 W07

拆开 `461-traffic.js` 的模拟创建、地址登记和视图创建。拟设三种角色 `solo / host / replica`。单机沿用旧入口，房主每轮一个行程表，客机只保留副本和渲染。路线保存稳定道路标识、方向、里程和班次，不能把当前数组下标带入新窗口。重建窗口时将仍在路上的车辆重新绑定，未加载段以粗略行程推进。地址和公交端点按区域与街道去重，过期异步回调检查局号。

**验收**　同一段路进出三次，公交班次、行程标识和里程连续。客机本地 `traffic=off` 不清除房主车流。换局后上一局的地址回调不能生成车辆。

### W09　NPC B/C/A 逐个落地 · 依赖 W08

| 子卡 | 操作 | 必须先写的失败案例 |
|---|---|---|
| W09a B | 给未就绪候选分配稳定退避时间，到期前跳过。瓦片变为可用后仍执行每步晋升预算 | 20 辆同时等待，持续未就绪不能每步重抽时间，解锁后每步最多 2 辆普通车 |
| W09b C | 每个玩家分别记上次位置，去掉新中心对全体候选的宽松放行 | 乙移动超过 80 m 触发重置，甲前方 50 m 没有新车突然出现，原车不被降级 |
| W09c A | 对所有附近真人检查相遇时间、前方视野和遮挡。无可靠遮挡数据时按可见处理，直路从远端预同步 | 房主背对，客机正对；两人相向；高速出隧道。任何一方眼前都不应无来源地出现车辆 |

只限制新增候选。已可见车辆转入详细驾驶时沿用同一标识和连续位姿，不能因进入视锥而消失。验收同时记录道路流量，整条路一直空不能算通过。

### W10　多人感知和路口调度 · 依赖 W09

在 `traffic.mjs` 保留旧 `tick` 适配，新入口接收按席位排序的玩家数组。距离、降级、`obstructsEntry`、优先级和 64 个详细名额均按总体计划 §4.2 处理。在 `traffic-control.mjs` 一并改 `advanceTraffic`、`lookAhead`、`junctions` 的单玩家特判。所有玩家参与感知，每个路口每步只做一次预约。禁止为每个玩家分别调用一次全体推进。

**验收**　用两台静止车分别封住不同出口，再放行一侧。交换输入数组顺序，NPC 选择和通过时间不变。两人同路 60 秒与单人同轨迹 60 秒相比，班次和行程时间不能翻倍。四组相距很远的轨迹不会永久饿死同一组候选。

### W11　拆开碰撞和绘制 · 依赖 W10

改 `player-motion.js`、`traffic-body.mjs` 和 `traffic-cars.mjs`。碰撞候选来自空间查询与道路层，画面仍由 `selectVisible` 过滤。每物理子步按排序后的实体对去重，同一次求解的多轮迭代不能重复提交冲量。碰撞体被接管期间锁定对应行程，恢复时重新检查车道和前后距离。

**验收**　固定同一输入，比较朝前、朝后、画面隐藏三次的速度与撞击对象。测试桥上下同坐标不撞、两真人夹住一车、倒车接触、车身仍在接触时离开渲染范围。补跑 `node --test tests/traffic-body.test.mjs tests/nz-traffic.test.mjs tests/nz-passing.test.mjs tests/nz-pilot.test.mjs`。

## M3　接通双人道路房

### W12　两台真人独立驾驶 · 依赖 W06、W11

先以道路房流量关闭验证。房主为每人持有独立车辆、接地采样、辅助档位、输入序号和复位请求。道路模式跳过赛道发车格、过门、排名和赛道到达切换。收到 start 后先加载两处物理窗口，校验轮胎落地，再解锁输入。按 A+D、A+G、E+H 三组交换房主测试。甲打方向、乙制动时互不串控，打开个人地图不暂停他人，越界只处理越界者。

### W13　先同步一辆 NPC，再同步整组 · 依赖 W12

拟建 `infrastructure/network/road-codec.mjs` 和 `tests/road-codec.test.mjs`。先用独立消息类型传一辆测试公交。保留旧赛道解码器。基线包含坐标原点、实体字典和环境，增量引用基线版本。坐标使用统一地图坐标，若按瓦片量化要附原点版本，跨窗先发新基线再发增量。首版用每车绝对位姿更新，允许跳过旧帧，不依赖上一帧差分。

**验收**　编解码往返测试覆盖负坐标、A 到 G 长距离、航向跨 ±π、同编号新一代、短帧、乱序、重复删除、未知基线。位置误差建议 ≤ 5 cm。首辆车稳定后增加到 24 和 64 辆。实际编码字节数写回带宽估算，不直接把 24 字节估值当协议事实。

### W14　共享交通世界 · 依赖 W13

在 `roam.advance` 接通 W08 三种角色。房主一次推进并发送，客机只插值远车和预测自车。路口信号、停站和碰撞事件使用同一模拟 tick。用 [traffic-schedule.mjs](../src/js/world/road-network/traffic-schedule.mjs) 的 Metlink 21，先确认 Karori Road 与 Lambton Quay 两端已登记。选当地 08:00 运行，记录实际班次与停靠位置。若自然发车等待过长，另做固定种子强制班次测试并标明，仍须保留一次正常调度验收。

**验收**　两人分别从前后看同一辆巴士，记录相同 tripId、停站起止 tick、路口放行顺序。乙碰撞巴士时甲背对，转回仍能看到事故结果。若线路端点缺失，明确报缺失项，不拿随机普通车代替公交验收。

### W15　途中加入、集合和跨区限制 · 依赖 W14

新席位按「等待资源 → 接收基线 → 追上当前帧 → 确认 → 安全生成」推进。加载期间只缓存当前局的最新绝对状态及有序增删事件。基线失效则重新请求。选择房主附近或指定集合点的合法位置，拒绝高速行车道、桥层不符、被占用和即将被追尾的位置。无空位时可观望和重试。复用此逻辑处理回集合点及 I 点折返。

**验收**　房主正跟车时加入、加入中断线、暂停时加入、两人同时回集合点、集合点被堵、加载期间公交离开。不得重置已有玩家、重复生成或将旧局车辆带入新局。暂停中新成员等待恢复后才获得驾驶权。

### W16　天气渐变与时间 · 依赖 W15

拟用房间模拟时钟驱动过渡。分离累计模拟秒、显示时段和班次时间。固定白天时仍用单调累计秒推进行程和班距，显示时段只决定需求及运营档。实况和循环可移动当地时刻，切时段时用线路、方向、服务日和计划班次去重。房主改流量时逐步调整目标，禁止直接调用会清空近场车的旧分支。

**验收**　晴转雨过半时暂停 10 秒，恢复后从暂停值继续。乙在过渡期间重连，雨量、湿滑、信号和班次与房主同 tick 一致。雨转晴后湿地逐步消退。08:00 → 22:00 → 08:00 不补发整日车次。繁忙改关闭时已有车安全驶离。

### W17　恢复和双人全区验收 · 依赖 W16

客机掉线后清除旧油门，保座并制动。房主掉线时由中继通知等待。超时、主动退出和丢失世界分开提示。用默认 15 秒窗口测试断开 5 秒与 20 秒，另测保座时重复连接和旧票据重放。模拟房主页面后台停帧但连接未断，检测世界 tick 停滞并冻结输入，恢复后重发基线。

**双人通过条件**　两台独立设备完成 A+B 公交、A+G 分离、F 至 G 连续驾驶、E 至 H 连续驾驶、I 边界、回 A 会合。路线先用当前路网核对，记录实际经过的窗口和覆盖层。两次远端测试互换房主。任一段出现远端失去地面、NPC 全部刷新、重复碰撞或环境回退都需重测该段和相邻段。

## M4　四人和部署候选

### W18　NPC E/G · 依赖 W17

先给档案池加容量、回收和活跃行程互斥，再做区域需求表。城区、近郊、乡村按同一版本的路网密度和道路等级归类，保留公交及货运规则。固定地图和种子，抽取工作日 08:00、13:00、23:00 各 20 分钟，记录各区出发请求、实际发车、拒绝原因和车型分布。验证老车结束后再次出现仍有相同外观，不能同时在两地出现。两名玩家进入同一街区时需求不翻倍，统计时分开看交通需求与 64 台详细车的容量限制。

### W19　动态与实况 · 依赖 W18

固定本轮采样锚，房主单独更新，客机只接收结果。用模拟响应测试正常、失败、缓存过期、恢复和离房后迟到的响应。核对总体计划 §3.3 的 10 分钟刷新、20 分钟缓存和过渡。房主开往远处不应更换全房锚点。界面显示来源、最近更新时间和降级原因。真实服务不可达时记录实况未验证，固定天气仍可用。

### W20　定向发送与四人压力 · 依赖 W19

先让中继支持同房定向帧，再开放第 3、4 个席位。对每人单独维护已发实体集合、基线代号和积压。优先保留控制事件、真人、近车和接触结果。远景先停，陈旧的普通位姿合并，失去基线时补全。模拟一个客机读得很慢，另外两人仍能操控。第五人被拒，客机不能指定别人为转发目标。

| 组别 | 玩家分布与操作 | 应保存的证据 |
|---|---|---|
| 聚集 | 四人同到 A，跟车、挤入、急停 | 同一 ID 集合、路口队列、接触对和详细车峰值 |
| 分散 | A、D、G、H 各一人，繁忙雨夜 | 各窗口接地、车数、房主每步耗时、四端帧时、上下行 |
| 重聚 | 四人依次回 C，再分开，重复 10 次 | 无实体复制、窗口释放、内存趋势和积压恢复 |
| 弱网 | 一人 250 ms 往返、一人掉线 5 秒，其余正常 | 无重复事件、恢复耗时、正常玩家的输入延迟 |

各组按总体计划 §6.1 至少 20 分钟。记录 P95 及超预算持续时间。设备不足不可把同机四标签页结果标记为四台真机通过。双人通过、四人未通过时只保留双人候选资格。

### W21　部署包本地验收 · 依赖 W20

1. 执行 `npm test`、`npm run test:race`、`npm run test:net` 和新增浏览器场景。按[站点说明](../tools/sites.md)记录打包引用的 Git 提交与地图清单。构建器默认使用已提交快照，工作区未提交内容不能算已进包。
2. 从同一候选快照生成主站和新西兰站本地预览，检查 `npm run build:zcode` 输出和 `tests/nz-zcode.test.mjs`。验证资源清单包含 W01 需要的路网、街道、地址和地形，精简包重新走 A–I。检查注入的站点地址，测试时把连接指向本机代理。单测跑通不等于跨站连接通过。
3. 测主站建赛道房、新西兰站建道路房、日本站输入道路房码后提示切站。老缓存打开新邀请须提示刷新，版本一致后能重新入房。另起本地 HTTPS/WSS 环境验证升级、心跳和重连。按总体计划 §6.2 检查体积和并发。公开站点未验证的项目单列。
4. 演练关闭新建道路房，存量房结束后恢复旧入口。确认单机车流、单机实况、旧房间和个人设置可用。本卡结束只产出候选报告，不上线。

## M5　扩展卡，不阻塞基础道路房

- **W22（F，依赖 W21）**　在路口和长路段节点加入重估队列、每步预算和冷却。同一事故连续触发只排一次。封住出口后有合法替代路线才改道，解除拥堵后不反复掉头。
- **W23（D，可选，依赖 W22）**　用行程已有标识绘制远景。山顶观察、快速接近、回头远离各跑一次，粗细层同帧不能出现两台车。关闭远景后碰撞和班次轨迹应保持一致。
- **W24（道路挑战，依赖 W22）**　用现有道路房发起区内预设挑战，先测 2 真人、1 竞速 AI 和社会车流。验证只有参赛者计时，巴士照常停站，途中加入者等待下一轮挑战，结束后原有社会车辆继续行程。无需等待可选远景。

## 接手时可直接复制

> 请先读本手册和总体计划，执行第一张未完成且依赖已满足的 W 卡。先列出现状与失败案例，再完成该卡并运行对应测试。没有实测的项目明确标记。保留其他人的修改，不发布上线。结束时按下面的模板交接。

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W__ · 待做 / 进行中 / 待验证 / 已通过 / 受阻 |
| 输入 | Git 版本、地图摘要、设备、角色、点位、种子、网络条件 |
| 实现 | 哪些文件和函数发生变化，旧入口如何保留 |
| 验证 | 原失败现象、复现命令、预期、实测、日志或录像路径 |
| 未覆盖 | 缺失条件、可独立继续的卡、需重跑的场景 |
| 后续 | 下一卡号及开始前必须满足的条件 |

**历史进度 · W20 验收时**　W00–W20 已记录本机验证。W20 同版 8 组压力与 1 组对照均达标。独立设备与公网未验证，默认两席，四席仍需显式开启。下一步 W21 本地部署包，之后 W22–W24。

### 复核说明 · 2026-12-19

- W20 同区与弱网原始长测中的等待环持续 746 秒和 223 秒。静态回放 `w20-yield-fixed-long` 只测得 5 秒的等待标记，试验代码会在车辆仍未移动时清除标记，撤销该结论。复测须结合实际行驶距离。保留 `/tmp/wellington-w00-20261219/` 下原始日志。
- 工作区预检 `npm test` 和 `npm run test:race` 通过。`npm run test:net` 在 30.6 秒测到 19.50 米偏差，原因待查。`npm run build:zcode` 使用当时的 HEAD，未包含未提交的道路房功能。W21 另验候选快照。
- W22–W24 的三个试验模块只做了独立接口测试，尚未用于实际驾驶。草稿已从运行路径移出，按依赖顺序接入和验收。

### W00 执行记录 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 待验证。基线命令已执行，保留一项旧失败与一项环境缺失 |
| 输入 | HEAD `35734a58bb0516a51c05672325ef40177a5d4a80`，Node `v25.4.0`，Darwin arm64 / Apple M4。当前工作区含已有未提交修改，包含车辆、碰撞、表现层及页面，结果对应此工作区。初始状态留在 `/tmp/wellington-w00-20261218/git-status.log` |
| 实现 | 本卡仅更新实施手册进度，采集现有功能基线 |
| 验证 | `node tests/architecture.js` 通过 44 项检查，日志 `architecture.log`。`node --test tests/relay.test.mjs tests/nz-traffic.test.mjs tests/traffic-body.test.mjs` 通过 28/28，日志 `traffic-relay.log`。`node --test tests/nz-stream-window.test.mjs tests/nz-stream-coverage.test.mjs tests/nz-zcode.test.mjs` 通过 22/22，日志 `stream.log` |
| 失败与复现 | `node harness/net.js --quick` 退出 1，中继协议段通过，引擎段在 `320-car-object.js:72` 抛出 `ReferenceError: buildMountainBike is not defined`，调用链为 `makeCar → init-房主 → harness/net.js:365`，原始日志 `net.log`。台架启动本机中继并显式注入 `ws://127.0.0.1:<PORT>/ws` |
| 浏览器验证 | `python3 tests/nz-traffic-web.py --url http://127.0.0.1:8147 --drive --seconds 300 --out /tmp/wellington-w00-20261218/web` 在导入阶段退出 1，缺少 Python `playwright`，日志 `web.log`。浏览器未启动，加载时间、帧时、NPC 数、实际浏览器连接地址、完整驾驶回归均未验证 |
| 未覆盖 | 独立设备、浏览器版本和画质实测未取得。日志均位于本机 `/tmp/wellington-w00-20261218/`，临时目录清理后需重新采集。五个所需地图包齐全，摘要见下表 |
| 后续 | 先定位旧联机台架装配缺失并重跑，补齐浏览器依赖与 300 秒实驶证据，再复核 W00。W01 依赖 W00，当前尚无依赖已满足的后续卡 |

地图输入摘要采用 SHA-256，文件为本地包。

| 文件 | SHA-256 |
|---|---|
| `maps/nz-wellington.gz` | `d672089728a6bbee5beefcee5a4b7c66dc892f9599943cad1a9da70b5962fbbb` |
| `maps/nz-addr-wellington.gz` | `9848c5f8ca87635686abb820d3dbe63dbbd0bf14eaf84099e178fd4ba389c7b1` |
| `maps/nz-detail-wellington.gz` | `1faa797d19822893bda7a7eb5f61866bd8ba4809a87056cae51b3fe75545ceed` |
| `maps/nz-skin-wellington.gz` | `694130a29352cc518a47a7f38baff4d7f5834a530c4412504500385a42bb19dd` |
| `maps/nz-streets.gz` | `cf668f414b8d33f44df56ef1cadcb756b55982e25e61cdb1584e7daba6ee5483` |


### W00–W02 续做记录 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 基线采集已完成，完整实驶待验证。W01 · 待验证。W02 · 进行中 |
| 输入 | 沿用上表 HEAD 和地图摘要，当前工作区。仅本机 Apple M4，单实例 Chromium headless 160.0.8195.19。临时预览 `http://127.0.0.1:8149/`，关闭影像、高画质、1360×800 |
| W00 实现与复测 | `harness/net.js`、`harness/race.js` 按 `build.js` 顺序补载 `311-mountain-bike.js`。`node harness/net.js --quick` 通过，中继与双引擎均通过，20 秒模拟，贴合 P95 5.69 m，原始失败日志保留。`node harness/race.js --laps 1 --opp 3 --quiet` 完赛通过，`node harness/race.js --contacts --opp 2` 通过 30/60/120/144/240 Hz 正逆序碰撞验证。日志分别为 `net-retest.log`、`race-retest.log`、`race-contacts.log` |
| W00 浏览器证据 | 默认 Python 仍缺 Playwright。临时 venv 安装第一次遇 ENOSPC，清理本任务失败构建后重试下载。复用本机已有 JS Playwright 与 Chromium，实际进入 Lambton Quay。`browser-smoke.json` 记录加载 41278 ms，35 个帧间隔样本、P95 300 ms、最大 300 ms，行程 449、详细车 2、可见车 0、页面异常 0。样本不足 120，性能未达建议门槛，完整 300 秒脚本尚未通过。该次仅是诊断短测 |
| W00 测试采集 | `tests/nz-traffic-web.py` 增加每点加载时间、浏览器、画质、120 帧间隔 P95/最大值、行程/详细/可见车数 JSON 输出。`python3 -m py_compile tests/nz-traffic-web.py` 通过 |
| W01 实现 | `tests/fixtures/wellington-room.mjs` 固定 A–H 的来源坐标系、吸附后 OSM way/线段/比例、方向、结构层、区域与高清覆盖，I 固定 SH1 内外相邻点及 Atkins Road 路口。H 为 `184328,-61916`（游戏 AEQD x/z），Kāpiti Expressway way `492697726`，高清四城面外且大区面内。所有点标记 `safeSpawn:false`，数据点仍需运行时合法车位选择 |
| W01 边界 | `road-region.mjs` 提供跨界段裁切、全路径区内检查、未知层等待、边界缓冲及前一路口预告/合法折返制动计算。凹面借道、孤岛、边界共线、相切、重复点及数据缺失均有反例。尚未接道路房驾驶控制，运行时路层/碰撞/占位和实际折返待后续道路房接线验证 |
| W01 验证 | 先运行缺模块断言失败，日志 `w01-before.log`、`w01-region-before.log`、`w01-guide-before.log`。执行 `WELLINGTON_ROOM_PREVIEW=/tmp/wellington-w00-site node --test tests/wellington-room.test.mjs tests/road-region.test.mjs` 通过 7/7。对本地包和本工作区源码生成的精简预览包逐项检查 A–I，高清覆盖用实际行政面判定。预览采用构建器 `includeTerrainCache:false,compactRoutes:true`，此项为节省磁盘的本地工作区候选，并非已提交部署快照 |
| W02 实现与验证 | 新增 `world-replay.mjs` 与 `tests/wellington-replay.test.mjs`。默认关闭，每 60 tick 采样并保留事件，快照排序和深拷贝，共同关注区比较排除角色与表现参数。重复车、漏删除、旧环境版本均报告首个 tick/实体。同 tick 多事件与跨局记录分别保存。先写断言后实现，5/5 通过。尚需应用层接线、固定接近/会合/分离轨迹与完整事件原因采集 |
| 回归 | 原 50 项测试再次全部通过，日志 `regression.log`。架构检查 44 项通过，差异空白检查通过 |
| 未覆盖与后续 | 完整单机网页、实际安全折返、两设备、部署精简快照实驶未验证。继续完成 W01 运行时证据和 W02 接线后复核，W03 尚未开始。所有日志位于 `/tmp/wellington-w00-20261218/` |

### W02 接线续记 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W02 · 进行中 |
| 输入 | 当前工作区，沿用 W00 地图输入。上轮已产生代码与测试证据，本轮继续实现 |
| 实现 | `runtime.mjs` 导出记录器与分歧比较函数。`461-traffic.js` 通过 `worldReplay=1` 启用本机会话匿名记录，`game.worldReplay.records()` 读取快照，`setEnabled(false)` 关闭。每 60 次车流推进采样，额外记录 world-create/world-clear/window，附本地玩家、实体道路层、地图版本、轮次与角色。关闭后在读取实体之前返回，非采样步跳过实体序列化 |
| 修正 | 比较器原先遗漏玩家状态，新增失败断言后修复，按稳定玩家 ID 比较位置。新增 600 步接近、相遇、分离固定轨迹，并验证相同 tick 的窗口、碰撞、删除原因保留和复制车首个分歧 |
| 验证 | `node --test tests/wellington-replay.test.mjs` 8/8 通过，覆盖旧脚本正常快照入口与关闭开关。`node tests/architecture.js` 44 项通过。此前与车流组合回归 31/31 通过，日志 `replay-latest.log`。玩家遗漏的原失败日志 `w02-players-before.log` 保留在 `/tmp/wellington-w00-20261218/` |
| 未覆盖 | 当前应用记录 tick 为车流调用计数，联网统一模拟 tick、房间环境版本待对应卡接入。NPC spawn/remove/collision 自动事件尚待接线，固定轨迹仍为离线工具测试。W01 安全折返运行时验证和完整网页实驶继续待验证，W03 尚未开始 |
| 后续 | 完成生命周期事件采集并跑真实网页观测，继续补齐 W00/W01 验收证据，再复核进入 W03 的依赖 |

### W02 生命周期接线与全仓回归 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W02 · 进行中，W03 尚未开始 |
| 实现 | `traffic.mjs` 增加可选 `onEvent`，报告普通/班次出发、到达、流量缩减、关闭与无容量移除，附稳定实体 ID 和原因。应用层在一次车流推进后批量记录 lifecycle 事件及最终状态。`traffic-body.mjs` 在实际车身接触求解后调用可选观测回调，`fleet.mjs` 传递回调，`player-motion.js` 仅在开关启用时记录碰撞双方。此处事件表示实际求解接触，跨迭代事故去重仍属 W11 |
| 比较器 | 比较事件载荷，新增“最终实体状态相同但漏掉删除事件”的失败用例，报告首个事件分歧 tick 与 ID |
| 验证 | 生命周期、碰撞、回放组合 38/38 通过，架构 44 项通过，差异空白检查通过。失败日志 `w02-lifecycle-before.log`、`w02-contact-before.log`、`w02-event-compare-before.log` 均保留，复测日志 `w02-events-after.log` 位于 `/tmp/wellington-w00-20261218/` |
| 全仓结果 | 执行 `npm test`，Node 测试 507 项中 506 通过、1 项跳过、0 失败，随后架构、完赛流程与坐标传送检查通过。最终 `verify.js` 报 13 项车型物理基线漂移，命令退出 1。完整日志 `full-regression.log`，原值与预期均保留，未更新物理基线。这组失败位于当前含其他未提交车辆修改的工作区，尚未进行来源归因 |
| 预览构建 | 默认 CLI `--check` 会要求完整 DEM 缓存，与当前精简预览配置不一致，失败日志 `preview-check.log` 保留。随后使用与原候选相同的 `includeTerrainCache:false,compactRoutes:true` 配置成功刷新临时预览，日志 `preview-refresh.log` |
| 未覆盖与后续 | 新事件在真实网页中的导出核对、完整 300 秒实驶、W01 实际折返和部署快照验证仍待执行。Python Playwright 下载进程仍在运行，已核对存活；当前可复用 JS Playwright。继续以上验证并检查回放事件完整性 |

### W02 网页观测续记 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W02 · 进行中 |
| 网页证据 | 当前工作区精简预览、Lambton Quay、Chromium 160.0.8195.19、`worldReplay=1` 实际导出 190 条记录，包含 spawn/remove，统计 861 条生成事件。记录 tick 1–194，关闭后继续主动推进 10 次，记录数仍为 190，页面异常 0。原始输出 `browser-replay-records.json`，摘要 `browser-replay-summary.json`，日志 `browser-replay.log`，均位于 `/tmp/wellington-w00-20261218/` |
| 范围 | 该次加载后暂停，再主动执行 120 次 `updateTraffic(.05)`，验证网页接线和导出。加载及等待合计 41034 ms，详细车 3，可见车 0。该诊断未采集帧时，完整 300 秒实驶继续待验证 |
| 修正 | 网页记录中频繁生命周期事件替代了同 tick 定期采样，已改为生命周期与定期快照分别保存。世界清理原先记录了清理前实体，新增失败断言后改为清理后空实体快照，并附原实体 remove ID 与 world-clear 原因 |
| 验证 | 回放、车流、车身接触组合 39/39 通过，架构 44 项通过。新增原失败日志 `w02-clear-before.log`。差异空白检查通过 |
| 后续 | 重验定期采样修正，补齐实际碰撞和换窗的网页记录、W01 实际驾驶证据，再复核 W02 完成条件。W03–W24 待执行 |

### M0–W02 继续复核 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 基线采集及台架复测通过，九地点网页整套回归待验证。W01 · 点位与纯逻辑通过，运行时边界控制待做。W02 · 单机车流记录导出通过，双端确定性验收待做。W03–W24 未开始 |
| 输入 | HEAD `35734a58bb0516a51c05672325ef40177a5d4a80`，Node `v25.4.0`，Darwin arm64 / Apple M4。工作区保留原有车辆、碰撞、渲染、地图及页面改动。本地服务 `http://127.0.0.1:8149` 使用工作区源码构建的 `/tmp/wellington-w00-site` 候选预览 |
| 实现 | 修复 `harness/net.js`、`harness/race.js` 漏装 `311-mountain-bike.js`。为 `tests/nz-traffic-web.py` 增加显式浏览器路径和超时参数，逐地点捕捉异常并写入 JSON 运行态。移除 `480-race.js` 中悬空且未接入控制器的 `advanceRoadRoomBoundary` 引用，单机边界入口保留原有 `cityInside`。未把道路房范围切换到网页单机入口 |
| 验证 | `node tests/architecture.js` 通过 44 项。六组联机、车流、碰撞和路网流式测试通过 52/52，日志 `/tmp/wellington-w00-20261218/baseline-current.log`。三组区域样本与回放测试通过 17 项、跳过精简包部署快照 1 项，日志 `/tmp/wellington-w00-20261218/m0-current-confirmed.log`。`python3 -m py_compile tests/nz-traffic-web.py` 和 `git diff --check` 通过。`node /tmp/wellington-w00-20261218/browser-replay.cjs` 在浏览器导出 166 条记录，含 tick 60、120 同 tick 生命周期/定时采样和 722 次 spawn，地图版本清单非空，页面异常 0；关闭记录后长度保持 166。导出位于 `/tmp/wellington-w00-20261218/browser-replay-records.json`，汇总位于 `browser-replay-summary.json` |
| 失败与复现 | `tests/nz-traffic-web.py` 默认 `--channel chrome` 因系统未安装 Chrome 失败。指定本机 Chromium 后，在 `!__RALLY.nations.nz.building&&!__RALLY.stream.jobs.length` 等待时页面持续占用主线程且无法及时检查超时，90 秒与 300 秒尝试均未取得测试报告。第一次日志 `/tmp/wellington-w00-20261218/full-web.log`，第二次被中止的日志 `/tmp/wellington-w00-20261218/full-web-retry.log`。加速车流与手动导航驾驶已有早前证据，见 `lambton-soak-300.json`、`lambton-drive.json`。此前 `npm test` 有 13 项车型基线漂移，未因当前车辆改动更新物理基线，详见 `full-regression.log` |
| 未覆盖 | 浏览器完整九地点回归及 A–I 行驶边界限制未验证。网页回放记录的 tick 是 `updateTraffic` 调用次数，不是统一模拟 tick；`environmentVersion` 仍为 0。未测双设备、真实联机双端轨迹、生产精简包驾驶。磁盘剩余空间约 224 MiB，避免全量生成 |
| 后续 | W01 仍是第一张未完成卡：增加可运行的道路房边界控制，接入 RaceController，在 I 的 SH1/Atkins Road 样本验证等待、区内预告、减速和合法折返，并保留单机模式行为。之后完成统一模拟时钟及环境版本接线、双端固定轨迹的 W02 验收，再开始 W03。当前不得把 W03 当作依赖满足 |

### W00 实际网页车流与驾驶复测 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 基线已采集，完整九地点脚本待验证。W01/W02 继续验证 |
| 输入 | 本机临时精简预览，Chromium headless 160.0.8195.19，Lambton Quay；复用 `tests/nz-traffic-web.py` 的原始 SOAK/DRIVE 函数，在 JS Playwright 中执行 |
| 车流实测 | SOAK 参数 300 秒，共 270927 个车辆采样、244 辆不同车辆、54159 米累计路程。超速、逆行、闯红灯、车身重叠、碰撞接管均为 0，无持续堵死；首次详细晋升最近距离 64.29 米。每步平均 1.661 ms、最大 13 ms。46 辆红灯停车、42 辆恢复。原始 `lambton-soak-300.json`，日志 `browser-soak.log` |
| 驾驶实测 | 首次诊断调用在暂停状态导致移动 0，原始 `lambton-drive.json` 保留。修正测试调用为恢复后执行，规划长度 659.29 米，实际移动 653.53 米，完成路线，距终点 3.84 米，复位/逆行/接触/冲击为 0。原始 `lambton-drive-retry.json`，日志 `browser-drive-retry.log`。按已有脚本断言逐项检查通过 |
| 回放修正 | 新增正常 `updateTraffic` 入口回归，验证同 tick 同时保留 lifecycle/sample。新增 dt=0 失败断言后提前返回，零时长调用不会推进记录 tick。地图版本改为按名称排序的地图资源版本清单，避免把换窗计数误当地图内容版本；房间权威环境版本仍待 W05/W16 接入 |
| 验证 | M0/车流/碰撞组合 47/47 通过，日志 `m0-validation.log`，架构 44 项通过。`node harness/net.js --quick` 再次通过，20 秒模拟贴合 P95 5.34 米，日志 `net-current.log`。dt=0 原失败日志 `w02-zero-dt-before.log` |
| 后续 | 新增可重复使用的 `tests/wellington-room-web.mjs` 核对实际吸附道路、结构、接地、加载窗口及异常，当前 A/G/H 网页检查仍运行。此处 SOAK 是浏览器内加速模拟，驾驶为同步推进既有入口，完整实时帧率、九地点与独立设备仍待验收 |

### W01 A–I 网页点位核对 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W01 · 点位网页核对已完成，实际引导/制动/安全折返仍待接线验收。W02 · 继续验证 |
| 网页执行 | 新增 `tests/wellington-room-web.mjs`，使用 `PLAYWRIGHT_MODULE`/`CHROME`/`SITE`/`OUT` 指定本地环境，可按 A–H 或 I 选择点位。A–H、I 内侧、I 外侧、I 折返路口共 11 次页面加载通过。A/G/H 原始报告在 `/tmp/wellington-w00-20261218/room-web-retry/`，B/C/D/E/F 在 `room-web-rest/`，I 在 `room-web-boundary/` |
| 实测内容 | 每点记录实际坐标、高程、OSM way、路层、单向标记、驻留大区、显示窗口、接地高度与浏览器异常，均为有限坐标/接地、吸附误差小于 250 米、无页面异常。I 内外侧分别用实际大区面断言区内/区外，折返参考点实际吸附 Atkins Road |
| 跨层发现 | H 的离线源段为 way `492697726`、structure 0，实际网页吸附同坐标高架 way `449472711`、structure 1。已在 fixture 中同时保留源段与 `observedRuntimeRoad`，所有样本继续 `safeSpawn:false`。A–H 均补入实际网页道路与层记录，I 补入三点 `observedRuntime` |
| 测试修正 | 首次 A 等待所有显示任务清空超时 120 秒，原始失败报告 `room-web/A.json` 保留。改为等待当前车辆所在瓦片接地数据就绪并记录剩余显示任务，A 复测通过，加载 19138 ms，仍有 60 个显示任务。该检查只证明当前点可查询接地，整窗完成情况单独保留 |
| 验证 | 本地包/精简预览包、边界与回放 18/18 通过，日志 `m0-observed.log`，架构 44 项通过，差异空白检查通过。实际观测道路编号、名称与层另与区域包对照通过 |
| 未覆盖与后续 | 当前网页入口为单机，I 外侧可自由驾驶是现有行为，道路房越界引导尚未接通。出生占位/合法折返、独立设备、已提交部署快照和九地点完整车流回归继续待验证。继续完成 W01 行驶限制及 W02 统一观测接线后复核，W03 尚未开始 |


### W00–W01 运行时接入诊断 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 基线命令、台架及 Lambton Quay 300 秒加速车流/导航证据通过。九地点网页全流程仍失败。W01 · 运行时接入调研中，控制器实现尚未落地。W02 · 单机记录器可导出，统一 tick、房间环境版本和双端固定轨迹待验证 |
| 九地点复测 | 使用 Chromium headless 160.0.8195.19、低画质、90 秒每地点超时运行 `tests/nz-traffic-web.py --executable-path … --quality low --timeout-ms 90000 --url http://127.0.0.1:8149 --drive --seconds 300`。首个 Wellington 点等待车流容量超时，采样运行态为 racing、显示任务 6、population 2262，报告 `/tmp/wellington-w00-20261218/full-web-low/wellington-failure.json`。脚本进程在后续地点前仍被页面渲染占用，手动中止，未形成九点汇总。故完整脚本仍未通过 |
| W01 代码调研 | `RaceController.updateRoam` 在车辆推进后立即检查 `cityInside` 并复位；道路房控制需在该点前介入。新西兰真实区域边界位于 `N.trunk.limits`，当前运行时没有房间道路拓扑导出。I 样本记录 SH1、区内外坐标和 Atkins Road 地面双向交叉口，当前仅验证了包数据存在，未从实时驻留路网验证前一合法警告口、减速或折返 |
| 验证 | `node --test tests/road-region.test.mjs tests/wellington-room.test.mjs tests/wellington-replay.test.mjs tests/relay.test.mjs tests/nz-traffic.test.mjs tests/traffic-body.test.mjs` 通过 48 项、跳过精简快照 1 项。`node tests/architecture.js` 通过 44 项。`git diff --check` 通过。此结果只覆盖既有逻辑和回归，没有运行时边界控制 |
| 未覆盖与后续 | 九地点网页脚本未完成；真实动态路口/拓扑接口缺失，不能安全实施合法折返；W01 未完成，W02 尚未满足依赖验收，W03–W24 不启动。下一步先为实时新西兰道路网络提供可查询的连接路口和单向/结构语义，再接入有明确道路房开关的边界控制，并用 I 点实车验证 |


### W00–W01 续做 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 九地点脚本仍有失败。W01 · 增加真实运行轨道邻接查询的纯计算入口，房间驾驶策略和控制器接线待做。W02 · 仍待统一 tick、环境版本和真实双端固定轨迹 |
| W00 测试修正 | `tests/nz-traffic-web.py` 不再等待持续运行的显示任务队列完全清空，改为等待当前车所在瓦片地形及其实际道路路层可查。语法检查通过。旧版第一次失败报告仍保留在 `full-web-low/wellington-failure.json`，其中属性读取错误是因把整数路段索引当成样本 road 对象。本轮修正后 Wellington 完成页面基线与 300 秒加速车流 SOAK，车流超速/逆行/闯红灯/接触均 0，平均每步 2.05 ms、最坏 16 ms，报告 `full-web-low/wellington-baseline.json`。之后既有 FLEET 几何断言失败，`Traffic stocktruck sheep` 的模型几何与交通批次不同，导致该点驾驶 DRIVE 未执行且九点脚本退出 1。其余八点未执行 |
| W01 计算入口 | `road-region.mjs` 新增 `roadRegionNeighbours(track, outline, index)`，从实时 track 的同路相邻采样及 `junctionBySample` 取连接，按路段单向、有效结构层、桥面高度差和整个连接段大区面裁切过滤，供路口合法性和路径规划使用。`runtime.mjs` 导出该函数 |
| W01 验证 | `node --test tests/road-region.test.mjs tests/wellington-room.test.mjs tests/wellington-replay.test.mjs tests/relay.test.mjs tests/nz-traffic.test.mjs tests/traffic-body.test.mjs tests/nz-stream-window.test.mjs tests/nz-stream-coverage.test.mjs tests/nz-zcode.test.mjs` 通过 70 项、跳过精简预览快照 1 项；含单行、跨层和边界几何邻接反例。架构检查 44 项通过，Python 编译与 `git diff --check` 通过 |
| 未覆盖与后续 | 邻接查询还未在动态驻留路网做实车调用，未从 SH1 沿实时路径计算前置警告口、可行减速或 Atkins Road 掉头，不得标记 W01 完成。九地点回归还有既有车队几何失败，需调查模型批次预期是否与当前车辆变更一致；其余地点与 DRIVE 未验证。按依赖继续完成 W01，再完成 W02 的统一模拟时钟、房间环境版本和双端回放后才开始 W03 |


### W00 九地点网页复测与队列诊断 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 待验证，Lambton Quay 持续让行问题未解决。W01–W24 未启动 |
| 执行环境 | `tests/nz-traffic-web.py --url http://127.0.0.1:8149 --seconds 300 --quality low --timeout-ms 180000 --drive --executable-path <Playwright Chromium>`，Chromium 160.0.8195.19，视口 1360×800，低画质，无影像。脚本使用本机 Wellington 站。报告与截图写入 `/tmp/wellington-w00-20261218/all-nine-w00/`，Hutt/Makara 更新复测位于 `/tmp/wellington-w00-20261218/hutt-makara-retest/`，Lambton 复现位于 `/tmp/wellington-w00-20261218/lambton-diagnostics/` |
| 网页结果 | Wellington、Cecil Road、Auckland、Christchurch、Hutt、Makara、roundabout、tunnel 八点的 300 秒车流和导航 DRIVE 复测通过。Hutt 与 Makara 在改正可见车辆与全量行程检查后重跑通过。各点超速、逆行、闯红灯、车身接触和碰撞接管均为 0，导航 DRIVE 均完成且无复位、倒车、车身接触或冲击 |
| Lambton Quay 失败 | 300 秒 SOAK 采样 309914 次，超速、逆行、闯红灯、接触、碰撞接管均为 0，平均每步 2.09 ms，最坏 16.7 ms。固定车流窗口后继续推进 90 秒，一辆 Ballance Street 车辆在路口让行累计 184.8 秒，路口节点 84914、85101，持续让行链涉及 Lambton Quay。复测复现，详见 `lambton-diagnostics/lambton.json`。因此本点和 W00 尚未通过 |
| Wellington SOAK | 300 秒采样 344270 次，338 辆不同车辆、累计 60032 米，超速、逆行、闯红灯、车身接触、碰撞接管均为 0，平均每步约 2.0 ms，最坏 18.1 ms。浏览器加载 38855 ms，帧间隔 P95 200 ms，最大 1849.9 ms |
| 浏览器检查修正 | `FLEET` 检查改为明确的车队几何有效性检查，验证批次数、有限顶点和 paint 批次，不再把商用车载荷、车轴分组不同的玩家模型组合误作相同网格。busy 模式等待使用实时 `tripCapacity()` 并要求至少 1000 辆或达到当前较低容量，避免把 8192 个配置目标误当成可用道路容量。运动断言改查全量行程坐标，近景截图无当前可见车辆时保留普通视角并记录 `nearCar:false`。这些修正避免了旧断言造成的错误失败，但车队形状等价性仍未由该检查证明 |
| 数据请求与其他验证 | 浏览器未请求 Geofabrik/PBF。Wellington 页面确实请求 LINZ 官方 GeoTIFF 地形回退资源，手册本项未禁止该请求，故不作为车流检查失败。`node --test tests/nz-traffic.test.mjs tests/traffic-body.test.mjs tests/road-region.test.mjs tests/wellington-room.test.mjs` 通过 36 项，跳过预览包测试 1 项；架构检查 44 项通过，Python 编译及 `git diff --check` 通过 |
| 下一步 | 调查 Lambton Quay Ballance Street 路口的持续让行与下游队列关系，修复后复跑该点完整 300 秒网页及 DRIVE。W00 通过后才进入依赖的 W01 |

### W00 Ballance Street 半挂车会车复测 · 2026-12-18

对向挂车被误判为本车道前车的回归用例修正前失败、修正后通过。Lambton Quay 的固定种子网页测试仍复现两辆车互相让行。300 秒车流与 90 秒排空后，半挂车 6856 和摩托车 9901 仍停在 Ballance Street。按报告中的路线和姿态试算下一步，两个方向的前进都会进入对方车身的碰撞余量，原地没有车身重叠。延长挂车路口预约范围和让行距离仍复现，已撤回这两项试验。

W00 保持未完成。下一次修正须在两车进入相互侵占的路段之前为挂车扫掠预留空间，并复跑 Lambton Quay、roundabout 和九地点网页验收。Lambton 现场报告见 `/tmp/wellington-w00-20261218/lambton-yield-fix-retest/lambton-soak.json`。

### W00 让行算法修正及复测 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 进行中，正式网页按地点分别保留报告 |
| 输入 | `8f9fee8` 工作区，Node 25.4.0，Chromium headless 160.0.8195.19，127.0.0.1:8150，种子 193，原有 `origins.length / 12` 容量。日志目录 `/tmp/wellington-w00-20261219/`。 |
| 失败与复现 | Ballance Street 半挂 6856 右转会扫到摩托 9901 的原停车位。另一种僵局由短路段后车继承已入路口的优先权引起。第一次两地正式复测 `two-sweep1` 中 Lambton 通过，环岛 Middleton Road 15439 等 5 车等待 157.2–215.3 秒，详见 `roundabout-queue1.json`、`ring-red.log`。 |
| 实现 | `traffic-control.mjs` 对牵引车与挂车分别投影，在转向前按铰接轨迹计算让行距离和释放时机。来不及刹停的对向车先行。同车道前车先过，排队支路由可刹停的上游入口间歇留空，环内优先和下游净空约束保持。`tests/nz-traffic.test.mjs` 覆盖远近、顺序交换、平行与横跨、短路段和饱和环岛。网页核对挂车、疏散时接触、70 种机动车几何与重复车轴实例。 |
| 验证 | `node tests/architecture.js` 44 项、W00 六组 Node 基线 58 项及车流/超车/摩托与半挂/车身/驾驶组合 97 项通过。`node harness/net.js --quick` 通过，20 秒贴合 P95 5.46 米。`meter-eight/roundabout.json` 314577 样本、298 车、55854 米，持续滞留、超速、逆行、闯灯、接触、碰撞接管均为 0，导航 813.18 米完成。 |
| 未覆盖与后续 | 等其余地点完成后汇总。独立解包原提交运行 `node verify.js` 重现旧的 13 项漂移，`verify-head.log` 保留。 |

### W00 旧物理差异归因和容量复核 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 基线复核通过，九点网页证据待汇总 |
| 输入 | 在 `/tmp/wellington-w00-20261219/head-baseline/` 解包 `8f9fee8`，没有复制或改写地图。使用 `verify.js` 的固定 240 Hz 缓增转向场景，保留原始日志 `verify-head.log`。 |
| 失败与对照 | 原提交和工作区有相同的 13 项超差。单独换回 `c1847bb` 的骑手算法与 `c7006cb` 之前的 EG6 前后轮距，12 项摩托车侧向峰值和 EG6 侧倾梯度均恢复到旧参考值，误差小于 1e-7。换回原提交参数后 13 项测量再次一致。输出 `earlier-measure.json`、`original-measure.json`、`verify-head-data.log`。 |
| 实现与验证 | `reference/physics-baseline.json` 仅同步这 13 项经双向对照的数值。`node verify.js` 通过，仍有 25 个容差内数值差异，见 `verify-current.log`。`tests/nz-traffic-web.py` 原先切繁忙后在 180 秒时只到 1237/4427，见 `meter-capital/wellington-failure.json`。按原有 `race.update(.05)` 运行，繁忙 2741 步达到 7460/7535，稀疏 1024/1024，均满足 99%–100% 标准。 |
| 未覆盖与后续 | `meter-eight` 跑到 Lower Hutt 时，原测试读取的是 120 帧采集结束后的空名单，已保留现场并改为持续核对同一可见行程的移动。该点和其余地点复验后更新网页结果。 |

### W00 九处网页基线验收 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W00 · 已通过。`WELLINGTON_ROOM_PREVIEW=.zcode-site/stage-wellington-zcode npm test` 516/516 通过，无跳过，架构、完赛、坐标和物理验证均通过，日志 `base-suite.log`。五个地图包 SHA-256 与上表相同。 |
| 执行 | `tests/nz-traffic-web.py --url http://127.0.0.1:8150 --drive --seconds 300 --quality low --timeout-ms 180000 --executable-path <Chromium>`。本机 1360×800，低画质，关闭影像。分批运行，测试过程中收紧了容量与移动检查。`meter-eight` 的前四点、`capital-full` 的 Wellington、`four-moving` 的 Hutt/Christchurch/tunnel、`makara-frame` 的 Makara 合计九点。 |
| 复现及修正 | `four-moving` 中 Makara 先采帧率后观察移动，路网正在换窗时没有可见车，整批因此返回 1。改为从第一辆可见车开始连续两帧跟踪同一行程，暂停核对静帧后再测帧率，Makara 1404 移动 0.529 米并完成网页复测。原报告均保留。 |
| 结果 | 累计 2279320 个车辆采样、492752 米 NPC 行程、约 7611 米导航。每点 300 秒车流后继续推进 90 秒，持续滞留、超速、逆行、闯红灯、车身接触与碰撞接管均为 0。九条导航均完成，无复位、倒车、接触或冲击。 |
| 未覆盖与后续 | 无头浏览器部分运行重叠，帧率较低。隧道单步峰值 105.6 ms。此处只作单机基线，不代表独立设备性能达标。W01 接运行时边界，W06 另跑完整赛道。 |

| 地点 | 加载 ms | 帧 P95 ms | 行程数 | 详细车 | 采样 | 不同车辆 | 总米数 | 步均 ms | 步峰 ms | 导航米数 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auckland | 57009 | 333.4 | 1311 | 7 | 205310 | 134 | 39066 | 1.34 | 7.2 | 335.4 |
| cecil | 45955 | 283.3 | 1096 | 7 | 291357 | 304 | 100342 | 1.77 | 11.6 | 643.5 |
| lambton | 71945 | 333.3 | 1460 | 8 | 309865 | 263 | 65494 | 2.19 | 9 | 653.5 |
| roundabout | 24739 | 183.3 | 1055 | 8 | 314577 | 298 | 55854 | 3.5 | 11.9 | 813.2 |
| wellington | 43942 | 349.9 | 1025 | 11 | 343616 | 334 | 59754 | 2.7 | 18.6 | 1827.8 |
| christchurch | 25446 | 133.4 | 683 | 3 | 295749 | 215 | 51189 | 2.16 | 9.2 | 414.9 |
| hutt | 123367 | 183.4 | 2415 | 7 | 205036 | 182 | 47602 | 1.91 | 13.6 | 928.2 |
| tunnel | 33317 | 233.4 | 428 | 2 | 308734 | 255 | 72429 | 3.99 | 105.6 | 1196.9 |
| makara | 91588 | 199.9 | 2257 | 1 | 5076 | 7 | 1022 | 0.62 | 7.9 | 797.8 |

### W01 惠灵顿边界实驶 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W01 · 已通过。`8f9fee8` 工作区，原地图摘要，完整预览 127.0.0.1:8150、精简预览 127.0.0.1:8151。 |
| 实现 | `road-region.mjs` 提供有向路网预查、按大区面裁切、前一合法路口和空闲支路检查。`061-city.js` 在路线搜索中检查锚点间完整几何。`application/race`、`player-motion.js`、`runtime.mjs` 与双语提示接入制动与停车后安全复位。开发开关 `roadRoomPreview=1`。折返采用停车后重置到区内双向支路的合法车道，未模拟原地掉头。 |
| 失败与验证 | `w01-boundary-before.log` 缺运行时控制器。加入边界控制后 `node --test tests/road-region.test.mjs tests/wellington-room.test.mjs tests/nation-routing.test.mjs tests/nz-stream-window.test.mjs` 30 项通过，含不借道区外、掉头口占用、路层未知、单向及禁转；与赛道和驾驶组合共 47 项通过，架构 44 项通过。 |
| 网页实测 | `BOUNDARY_DRIVE=1 node tests/wellington-room-web.mjs`，按需提供 SITE、OUT、CHROME 和 PLAYWRIGHT_MODULE。A–H、I 内外点与 I 折返，完整包 `w01-local-all`、`w01-drive1` 与精简包 `w01-compact-all`、`w01-compact-return` 分别保留 11 个通过记录。初次精简包实驶在同步循环中等待换窗，改为允许异步加载后复跑通过。Forest Lakes Road 82613614 预警，SH1 上从路口前约 65 米给油，峰值 14.28 m/s，制动后移至 Atkins Road 83013831，终速 0，最近出口距离 201.33 米。 |
| 未覆盖与后续 | 两种网页均为本地工作区构建，W21 再验提交快照。W15 将安全生成条件与折返共用，W02 先核对记录。 |

### W02 同步时钟与双轨回放 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W02 · 已通过，工作区精简站 8151，Chromium 160，A 点，两个独立上下文。 |
| 实现 | `world-replay.mjs` 提供固定 60 Hz 时钟和同 tick 差异定位。`controller.mjs` 在单机驾驶前推进模拟步，`461-traffic.js` 优先读取房间轮次、模拟步、地图和环境版本、各玩家及道路层。关闭时不读实体。 |
| 失败与验证 | `w02-time-before.log` 显示时钟缺失、观测误写 tick 12 和环境版本 0。`node --test tests/wellington-replay.test.mjs` 13/13，通过暂停、帧率变化、生成、换窗、撞击、删除与关闭开关。`node tests/wellington-replay-web.mjs` 分别以 30/144 fps 推进 A 点固定轨迹，各有 10 个定期记录与 4 个事件，比较一致。注入重复、旧版本与漏删除分别报告 60/21、120/环境、520/21。日志 `w02-dual.log`，原始 JSON 在 `w02-dual`。 |
| 未覆盖与后续 | 本卡验证两页独立计算的固定输入及应用记录入口。真实房间传输在 W03 以后接入，实际公交与事故同步在 W14 复核。 |

### W03 分离新版房间与旧中继协议 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W03 · 已通过。`8f9fee8` 工作区，Node 25.4.0，127.0.0.1 随机端口，独立 WebSocket 连接。 |
| 实现 | `server/relay.mjs`、`466-netplay.js` 先检查站点、协议、构建与地图摘要再占位。新版保座重连换票，旧版转发保持。客户端开发开关 `roomV2=1`，道路另需 `roadRoom=1` 和中继 `RELAY_ROAD_ROOMS=1`，默认两席。 |
| 验证 | `w03-before.log` 记录原中继无房间描述。`node --test tests/relay.test.mjs tests/relay-room-v2.test.mjs` 4/4，错误站点、旧包、第三席、四席试验第五人和满员恢复均符合预期。`node tests/architecture.js` 44 项、`git diff --check`、`node harness/net.js --quick` 均通过。20 秒旧版台架贴合 P95 5.74 米，日志 `w03-final.log`。 |
| 未覆盖与后续 | W04 接大厅、校验配置和成员就绪。旧台架仅有一个客机，W06 需验证三人以上席位与各自输入。 |

### W04 大厅确认、加载和准备 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W04 · 已通过。`8f9fee8` 工作区、Chromium 160 两个独立上下文。主站与本机精简新西兰站分别操作，显式 `?relay=ws://127.0.0.1:<port>/ws` 并核对实际套接字。 |
| 实现 | `server/room.mjs`、`server/relay.mjs`、`tools/build-site-stage.js` 处理设置版本、按版本准备、暂定名单、30 秒提醒及确认开局。`466-netplay.js`、`530-menus.js`、`531-room.js`、`550-ui.js`、`900-boot.js`、`build.js`、双语和两页模板提供选图、查房、移除、邀请、集合点与只读规则。只在新版允许竖屏大厅，驾驶仍需横屏。 |
| 反例 | `w04-before.log` 初始版本缺失，`w04-ui-before` 非赛道入口隐藏，`w04-ui`、`w04-panel` 先后暴露主页和横屏提示遮挡按钮。修正弹窗层级、背景焦点和竖屏入口。换车/退出清除准备，拒绝旧版本、名单伪造、重复加载、非房主开始。加载超时测试缩短为 90 ms，确认缺失席位与资源，等待后取消，无迟到开局。 |
| 验证 | `node --test tests/relay*.test.mjs tests/i18n.test.mjs` 16/16，`node tests/architecture.js` 44 项、`node harness/net.js --quick` 通过，`w04-check.log`。`node tests/room-lobby-web.mjs` 以 BASE 指定主站，另加 `ROAD=1 SITE=http://127.0.0.1:8151` 测道路。`w04-fixed`、`w04-fixed-nz` 中两端配置相同、无网页错误、980/390 宽视口面板分别 480/366 像素，无水平溢出。赛道取消加载后无车队，道路仅显示车流和集合点。 |
| 未覆盖与后续 | 这里只核对大厅生效值、权限与取消。W05 接入实际路面，W06 核对正式开赛、完赛和下一局，W12 再接道路出生窗口。 |

### W05 同步固定天气、时段和路面 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W05 · 已通过。`8f9fee8` 工作区，主站本地 Chromium 160 两个独立上下文，第二端时钟快 8 小时且网址指定晴天、白天，交换房主。 |
| 实现 | `room-environment.mjs`、`476-weather.js`、`100-renderer.js`、`466-netplay.js` 使用中继确认的日期和地图时区，固定黎明、早晨、正午、黄昏与夜间及四种天气。保留个人设置，屏蔽房间外观测。`player-motion.js`、`465-rivals.js` 和 `fleet.mjs` 共享风与抓地。赛道橡胶只由房主累计，各段量化至 1/255，按约 5 Hz 转发变动。 |
| 反例与验证 | `w05-before.log` 四个失败、`w05-small-before.log` 主站缺少两国索引时找不到赛道时区。修复后 `node --test tests/room-environment.test.mjs tests/live-environment.test.mjs tests/relay*.test.mjs` 及额外跨局、橡胶、风向测试均通过，`w05-new2.log`、`w05-extra.log`。`w05-base-suite.log` 初版全仓 Node 534 项、架构和快速联机台架通过。 |
| 网页实测 | `BASE=<本机主站目录> node tests/room-weather-web.mjs`，首次交换时测试重复点击已经打开的面板，修正后 `w05-swap/weather.json` 两轮共 16 次。北京金港样点 424，c6z06 原配，20 m/s，制动 1，转向和油门 0，1/60 s 驱动应用，低于 0.15 m/s 结束。两端及换座后距离一致。晴及阴天 15.117 m（μ 1.42，制动 1），黄昏雨 19.098 m（μ 1.03376，制动 0.872，湿度 0.8），夜间无雨湿地 17.378 m（μ 1.15446，制动 0.912，湿度 0.55）。离开、断线均恢复各自设置。 |
| 未覆盖与后续 | 制动由已确认的大厅配置和真实车辆物理单独推进。W06 单独验证多车同场发车、完赛、暂停、第二局。 |

### W06 正式赛道回归和多席输入修复 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W06 · 已通过。`8f9fee8` 工作区、北京金港，网页 Chromium 160、4 个独立上下文、手动推进 60 Hz 模拟时钟，车辆由游戏自动驾驶控制，均接本机中继。 |
| 原失败 | `npm run test:net` 首次 30 秒处偏差 14.01 m，超过 12 m。`w06-before.log` 单测还复现中继前缀与输入类型读反，只有席位 2 恰好被识别。`w06-web` 首轮加速超过每秒 240 条的保护，两个客机反复重连，进入 120 秒超时估算，结果作废。未放宽中继限制，测试限制推进速度，强制八车逐一实过线。 |
| 实现 | `466-netplay.js`、`server/relay.mjs` 修正席位解析，校正车身朝向、速度与高度。保留旧帧，赛道 v2 快照增加局号和时钟，上行传序号和操控意图，过滤重复/跨局帧。`120-stage.js`、`540-car-ui.js`、`550-ui.js` 禁止从单机入口切图和运行中换车。 |
| 台架 | `npm run test:race` 碰撞 30/60/120/144/240 Hz 正逆序一致，103 秒 4 车完赛。`npm run test:net` 连续三次通过，末次 210 秒，P95 2.43 m，最大 7.08 m，日志 `w06-net4.log`。`node --test tests/net-grid.test.mjs tests/relay*.test.mjs tests/room-environment.test.mjs tests/i18n.test.mjs` 27/27，含连续 10 局、菜单制动、过期包，架构和差异检查通过。 |
| 网页 | `STRIDE=1 BASE=<本机主站目录> node tests/room-race-web.mjs`。`w06-paced` 与 `w06-v2` 通过。请求 6 AI 显示 3+5、4+4，第四人离开后 3+5 同一发车格，暂停 120 步不走表，中途新席位、房主改天和客机强制晴均被拒。末次黄昏雨三端均 139.683 s，8 台全部实际冲线，三份结果表相同，各有 800 段橡胶。四人晴天第二局建队 8 台、三席上行无混用。 |
| 未覆盖与后续 | 浏览器用真实应用及 WebSocket，低频绘图下逐帧加速模拟，不能当独立设备的帧时证据。W07 先在 A、G 测试独立物理查询。 |

**W06 合并后复核 · 2026-12-19**　`6bcd0ca` 引入飞行状态后，台架未加载 `477-flight.js`，客机在首帧报 `flying is not defined`，见 `w06-recheck-trace.log`。两个台架现按网页顺序加载飞行模块。`w06-fast-after-flight.log` 在加速对照中记录客机、房主分别于模拟 8.08 秒、23.57 秒收到关闭码 1008。中继保留每秒 240 帧上限。联机台架按最多 4 倍速推进，不追补迟到的步数，意外断线立即失败，按逐帧峰值记录异常时刻。原 `w21-net.log` 未记录断线码，无法确定 19.50 m 偏差的唯一原因。`npm run test:net` 复测 210 秒，P95 4.29 m，逐帧最大 4.90 m，仍执行 6/12 m 门槛。`npm run test:race` 各帧率接触顺序与四车一圈均通过，见 `w06-recheck-{pacing,race}.log`。

### W07 独立物理窗口与静态碰撞 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W07 · 已通过，本地正式网页与纯逻辑。 |
| 输入 | 8f9fee8 工作区，Chromium 160，同机新西兰精简包 127.0.0.1:8151。A Lambton Quay 与 G Carterton 各自单机建基准后交换本地和远端。 |
| 实现 | road-window.mjs 管理前向 5 秒的请求、引用和异步代号。061-japan.js 复用道路拼接、测绘和高程构建独立索引，未调用显示提交。059-openworld-track.js、061-city.js、130-ground.js 可显式传 track。外墙、隧道和桥栏按物理网格惰性建立，单机接口与显示半径保持原值。 |
| 验证 | 先运行 node --test tests/road-window.test.mjs，原实现缺独立加载器。node tests/architecture.js 通过。road-window、road-network、nz-stream-window、nz-stream-coverage、nz-traffic、road-region、nz-zcode 合计 96/96。SITE=http://127.0.0.1:8151 node tests/road-window-web.mjs（需本机 Playwright 及 CHROME）。 |
| 实测 | A 主视角 4.14 秒，G 主视角 9.15 秒，两轮各 40 个轮胎点路层、车道、道路相同，最大高度差 0 m。A/G 可查 158/133 段墙，远端没有显示瓦片和碰撞网格。10 次合并和拆分均回落为 1 和 2 窗，清空为 0。过期返回、失败回滚、负坐标和跨格墙体均通过。日志 /tmp/wellington-w00-20261219/w07-{before,node,browser}.log、w07-browser/surfaces.json。 |
| 未覆盖 | 本卡为离线跨窗验证。独立设备双人实驶放在 W17。 |
| 后续 | W08 开始前已核对旧 traffic 在 track 替换和本地关闭时清空行程，异步端点无轮次限制。 |

### W08 房主行程表与客机副本 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W08 · 已通过，尚未接中继车流（W14）。 |
| 输入 | 8f9fee8 工作区，127.0.0.1:8151，Chromium，A+G，轮次 4、种子 81。 |
| 实现 | traffic-trips.mjs 合并重叠路网，保存 way、方向、层、米数和离线折线。traffic.mjs 的 host 模式按新索引重绑并保留班次，replica 仅收状态。461-traffic.js 分离地址目录、驾驶和绘制，旧地址加载在局号失效后丢弃。单机保留既有入口。 |
| 验证 | 新增 node --test tests/traffic-trips.test.mjs，最初缺行程表。旧队列只有详细路径时的兼容问题已修复。架构检查和车流、刚体、骑手、回放组合 66/66，补充地址泵和路口索引后行程测试 5/5。合成 21 路班次三次换窗时间表与 ID 连续，错误路层拒绑。 |
| 网页 | SITE=http://127.0.0.1:8151 node tests/traffic-trips-web.mjs。真实地址包发出 630 个行程，初始 21 台详细车。抽 6 辆三次离开再回到 A，42 条记录全部保留 ID、里程递增。例 4/50 从 74.31 m 到 130.16 m。个人 off 时仍保留全部 18 辆副本。/tmp/wellington-w00-20261219/w08-web/trips.json、w08-{before,node,rerun}.log。 |
| 未覆盖 | 真实公交路线与自然调度在 W14 单独验证。 |
| 后续 | W09a 先复现 20 辆候选同时解锁。 |

### W09 B、C、A 逐项验收 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W09a → W09b → W09c · 已按顺序通过。 |
| 输入 | 8f9fee8 工作区，精简包 B，种子 360，两轨迹方向相反。 |
| 实现 | traffic.mjs 按行程 ID 和瓦片确定 0.3–0.9 秒退避，每步至多 2 台普通车。各席单独记录位移，撤销 1.25 秒通行特例。晋升前后检查所有观察者近区、前方和接近时间，无可靠遮挡按可见处理，长直路前向提前纳入。 |
| 验证 | tests/traffic-admission.test.mjs 先后复现未退避、输入数组失效和 159 米正前方突然出现。覆盖 20 车同时等待、主背客正、相向高速出洞、确认遮挡和未知遮挡。node --test tests/{traffic-admission,nz-traffic,traffic-trips,wellington-replay,nz-passing,nz-pilot}.test.mjs 100/100。 |
| 网页 | SITE=http://127.0.0.1:8151 node tests/traffic-admission-web.mjs。60 秒，76 次晋升，最近 101.91 米，每步峰值 2。第 600 步乙移动 119 米仅重置乙，42 台详细车，末步 41 台。/tmp/wellington-w00-20261219/w09{a,b,c}-before.log、w09-web/admission.json。 |
| 未覆盖 | 高速出洞为合成轨迹，网页为真实 B 路网观测。联网驾驶与客户端提前发送由 W12–W14 验证。 |
| 后续 | W10 补全多人路权、接近排序与预算。 |

### W10 多人感知和路口调度 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W10 · 通过。 |
| 输入 | 8f9fee8，精简站 A、D、G、H 同机离线四轨迹，种子 172，繁忙早高峰。 |
| 实现 | traffic.mjs 增加 tickPlayers，保留 tick。按席位排序，按最近距离与预计相遇排序，每片独立区域预留 12 个名额并共用 64 个，接触与路口内驾驶优先。traffic-control.mjs 统一多人感知、转向和倒车预约。212-stream-tile.js 和 061-japan.js 共享灯位计算，不依赖绘制。 |
| 验证 | 首次缺少多人接口且第二出口未受阻。两处封路 10 秒，只解除乙侧，输入反向重放逐步一致。单人和双人同轨迹 60 秒行程与班次一致，四组各有至少 12 个详细席位。node --test tests/{traffic-multiplayer,traffic-trips,traffic-admission,nz-traffic,nz-pilot,nz-passing}.test.mjs 90/90，架构通过。 |
| 网页 | SITE=http://127.0.0.1:8151 node tests/traffic-multiplayer-web.mjs，60 秒内模拟只前进 60 秒，末帧 A/D/G/H 27/13/12/12，峰值 28/16/17/12，行程 3283，无重复。物理窗口有信号的道路数 188/43/0/22，A 有 14 辆车响应红灯。车流每步 P95 2.60 ms。/tmp/wellington-w00-20261219/w10-{before,combo,web}.log、w10-web/drivers.json。 |
| 未覆盖 | 同机四轨迹只用于调度和公平性，未计入 W20 设备或压力验收。 |
| 后续 | W11 要解除 selectVisible 对碰撞体生命周期的影响，并处理重复接触。 |

### W11 碰撞与绘制分离 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W11 · 已通过。 |
| 输入 | 8f9fee8 工作区，A 精简站，Taycan，初速 12 m/s，对象 7，另放入高 7 m 的 8 号车。 |
| 实现 | player-motion.js 从完整详细车集按空间和高度取候选。traffic-body.mjs 按席位与车号去重并以子步标记防止重复冲量。traffic.mjs 的 selectVisible 不再释放刚体，traffic-control.mjs 回车道前检查前后安全间距。traffic-cars.mjs 的渲染缓存独立。 |
| 验证 | 初测缺少候选查询。node tests/architecture.js 通过，node --test tests/{road-contacts,traffic-body,nz-traffic,nz-passing,nz-pilot,traffic-multiplayer}.test.mjs 88/88。覆盖倒车、桥层、夹车、离开视锥和重复调用。将旧测试中隐藏即释放的预期更新为确认接触保留且满足条件后才恢复。 |
| 网页 | SITE=http://127.0.0.1:8151 node tests/road-contacts-web.mjs。真实 updateCar 朝前、朝后、全部隐藏的三次速度向量一致，峰值均 11.9871 m/s，只接管 7 号。/tmp/wellington-w00-20261219/w11-{before,node,web}.log 和 w11-web/impact.json。 |
| 未覆盖 | 此处夹车为物理层测试，跨机接触需 W14。 |
| 后续 | W06、W11 依赖均满足。W12 先锁定关闭车流并分离道路和赛道入口。 |

### W12 双人独立驾驶 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W12 · 本机双页面通过。新西兰站开发预览，车流关闭。 |
| 输入 | HEAD 8f9fee8 工作区，沿用 W00 地图、Chromium 160.0.8195.19 和本机中继，浏览器上下文相互独立。分离点仅测试脚本设置，不开放任意网络坐标。 |
| 实现 | road-world.mjs、467-road.js、466-netplay.js、480-race.js、controller.mjs、frame.mjs、061-city.js、061-japan.js、320-car-object.js、160-collision.mjs、fleet.mjs、server/relay.mjs。加载时准备窗口、校验轮胎和显示地面，start 后启用。60 Hz 时钟和 240 Hz 车队子步按席位取接地、辅助、输入和复位帧。道路真人使用独立消息。地图仅制动自己。旧赛道保留原发车与判圈。 |
| 验证 | 初始失败 w12-before.log。node tests/architecture.js 和 node --test tests/road-world.test.mjs tests/race.test.mjs tests/frame.test.mjs tests/relay*.test.mjs tests/road-{contacts,region,window}.test.mjs tests/room-environment.test.mjs tests/net-grid.test.mjs 通过 53 项，node harness/net.js --quick 通过。日志 w12-final-unit.log、w12-reg.log。 |
| 网页 | node tests/room-road-web.mjs，AD、DA、AG、GA、EH、HE 六次各 2 秒模拟，主控加速转向、客控制动，打开地图后仅客机复位加速，最大车身参考点与地面差 0.0012 m。w12-first/AD.json、w12-pairs/。node tests/room-boundary-web.mjs，A 留在市区，I 端 SH1 真实驾驶峰值 14.26 m/s，预警、制动、tick 485 在距界约 201 m 处回到 Atkins Road，A 未复位。w12-border/crossing.json。 |
| 反例 | 从 G、D 进入同一集合点，预载没有激活显示图，房主仍显示 High Street South，地面偏差 1.064 m。改为校验后激活当地窗口。node tests/room-meeting-web.mjs 重测两端 Lambton Quay，偏差均小于 0.00004 m，彼此可见，真实帧循环中个人地图不暂停对方。w12-meeting/view.json、w12-recheck/view.json。 |
| 未覆盖与后续 | 非两台独立设备。途中生成与安全车位细则待 W15，长途与断线待 W17，下一张 W13 先单车再扩量。日志根目录 /tmp/wellington-w00-20261219/。 |

### W12 复测与 W13 交通同步 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| W12 追加反例 | w12-repeat/HE-map.json 在慢速绘制地图时暴露输入过期会同时丢掉复位。新增 w12-stale-before.log 失败断言。修复为超时只清连续控制，按序号确认并仅消费一次复位。组合 54 项以及 H+E、E+H、A+D 复测通过，w12-stale-unit.log、w12-stale/。 |
| 卡号与状态 | W13 · 通过。8f9fee8 工作区，Node 25.4.0，本机中继两条真实 WebSocket。 |
| 实现 | road-codec.mjs、runtime.mjs、server/relay.mjs。类型 4 基线、5 绝对运动、6 有序字典变化与事件。统一 NZ-AEQD 原点，局号、tick、基线与字典修订号校验，换窗重发基线。位置用 float32，角度跨 ±π 沿短弧插值。删除含代号和原因，错代及乱序不污染现有副本。 |
| 验证 | 先记录缺模块和未接中继两个失败 w13-single-before.log、w13-no-relay.log，再单辆 21 路测试公交 13 帧往返，之后扩至 24、48、64 辆。node --test tests/road-codec.test.mjs tests/relay*.test.mjs tests/net-grid.test.mjs tests/road-world.test.mjs 26/26，架构通过。w13-load.log、w13-final.log。 |
| 实测 | 每车 32 B，帧头 22 B，单车 54 B。A、G 两片位置误差最大 0.00778 m。24 辆近车 12 Hz，其余 4 Hz，24、48、64 辆分别 9480、12552、14600 B/s。测试基线 2428、4708、6228 B。已回填总体计划 §6.1。 |
| 未覆盖与后续 | 仅协议层流量，不含人员、实时环境变化和传输开销。公交为测试对象。W14 需两端实际运行同一调度、路口及碰撞。 |

### W14 共享交通与 21 路正常班次 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W14 · 依赖 W13 已满足，本机双页面通过。 |
| 输入 | 8f9fee83 + 工作区，W01 精简地图，A+B，当地 08:00，房间自动流量、个人关闭。本机 Chromium 双上下文与本机 WebSocket 中继。独立排班检查用种子 172，房间正常抽取种子。 |
| 实现 | traffic-route / schedule / control / trips 和 traffic.mjs 按方向约束寻路，注册两端与站点，粗细层共用停站。461-traffic 与 467-road 只在房主推进，客机用有序字典和绝对帧，子步接触后广播唯一事件。保留单机与赛道入口。 |
| 验证 | 原 08:00 排班跳到次日、站点缺失、两端未建车流，见 w14-before.log、w14-map-red、w14-room-red。node --test tests/road-*.test.mjs tests/traffic*.test.mjs tests/nz-{traffic,passing,pilot}.test.mjs tests/relay*.test.mjs 通过 165 项。node tests/road-bus-web.mjs 两端各登记 6 个位置，正常路线 4920.38 m。node tests/room-traffic-web.mjs 双端班次 21/b/28800、行程 1/38、213 个路口事件同序，120 次信号核对一致。5010 站 1774–2374，5012 站 (165258.797, 2.13, −22306.825) 3627–4227，各 600 tick。前后两镜头看同车，乙以 9.17 m/s 追尾，甲背对后转回，均只记一次 1/4240/player/2/38/0，峰值 8.4124。证据在 /tmp/wellington-w00-20261219/w14-service3/ 和 w14-contact/ 下的 bus、history、trace、contact 与 browser JSON。 |
| 未覆盖 | 沿用游戏 Karori Road ↔ Lambton Quay 模拟端点，站点参考 [Metlink GTFS](https://static.opendata.metlink.org.nz/v1/gtfs/full.zip) 2026-12-03 stops.txt，摘要见 w14-source.log。现实 21 路经 Kelburn 至 Courtenay Place，游戏未复刻完整现行运营线。独立设备留 W17。 |
| 后续 | W15 必须在当前局确认基线并验车位后才允许输入。 |

### W15 途中加入、集合和跨区限制 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W15 · W14 双页通过后实施，本机通过。 |
| 输入 | 8f9fee8 + 工作区，精简 A/G、A/I，房主与客机使用独立 Chromium 上下文，本机中继。 |
| 实现 | server/room 与 relay 允许道路局中保座，按连接及局号验证追帧与准入。466-netplay、467-road、468-road-seats 仅保留最新绝对帧和按序应用后的字典，换窗复用占位检查。个人地图增加全房暂停、恢复、结束和回集合点。高速、跨层、被占和两秒内可能追尾的位置不可用，车位堵塞时自动重试。 |
| 验证 | w15-before.log 复现赛中锁房和高速错误选位，w15-join.log 复现重连首个基线请求遭旧连接限频。修正后 WELLINGTON_ROOM_PREVIEW 指向精简包，node --test tests/relay*.test.mjs tests/wellington-*.test.mjs tests/road-*.test.mjs 90/90。node tests/room-join-web.mjs 以行进中的房主和自动车流实测，客机加载断开后恢复座号 2。测试公交在加载中加入并离开，未带回旧车。暂停保持 tick 90，阻塞至 126，放开后至 159 两席均已就位，房主未复位。两人同回集合点相隔 8.60 m，结束回大厅后无旧世界。room-meeting-web 个人地图通过，room-boundary-web 的 I 点在 tick 485 进入 Atkins Road，房主复位代号未变。见 /tmp/wellington-w00-20261219/w15-{retry,meet,i}/。 |
| 未覆盖 | 堵塞和短时离开公交由测试脚本注入，W14 已另做正常公交。独立设备及长断网留 W17。 |
| 后续 | W16 使用同一局号与暂停时钟，确保调低流量不会清空路口。 |

### W16 天气渐变与时间 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W16 · 依赖 W15 已满足，本机双页面通过。 |
| 输入 | 8f9fee8 + 工作区，A/A，自动本机中继与精简包，晴、繁忙、当地 08:00。 |
| 实现 | room.mjs 校验房主并分配版本和 3 秒预告。room-environment.mjs 与 476-weather、466-netplay、467-road、461-traffic 用房间 tick 采样，基线带过渡描述。531-room 个人地图可改天气、时段和流量。traffic.mjs 按计划秒去重，固定光照下班距继续，减少流量先等近车离开。 |
| 验证 | w16-before.log 复现固定 8 点不发下一班、关闭时在站公交消失、房间拒收环境命令。w16-overlap.log 补获改流量重置雨势。node --test tests/road-climate.test.mjs tests/road-bus.test.mjs tests/room-environment.test.mjs 15/15，相关回归 179 项通过。node tests/room-climate-web.mjs 双端 tick 1380 雨量 0.25、湿滑 0.185546875，实等 10 秒并重连后完全相同，tick 2280 雨量 0.5。关闭车流后近车 62→50→32，22:00→08:00 雨停地面继续干燥，信号、班次时钟同帧相等。见 /tmp/wellington-w00-20261219/w16-transition/climate.json。 |
| 未覆盖 | 网页该次采样的近车中无在班公交，停站关闭与重复班次用独立场景验证，真实排班见 W14。实况数据留 W19。 |
| 后续 | W17 保座与失去世界必须区别提示，长距离验收单列设备限制。 |

### W17 恢复、停帧与双人全区验收 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W17 · 依赖 W16 已满足，本机双端恢复与全区连续驾驶通过，独立设备未验证。 |
| 输入 | 8f9fee8 + 工作区，Chromium 双上下文，精简预览、本机中继，默认保座 15 秒。A/A 断线，A/D 和 A/G 往返 40、120、250 ms，各方向 15 ms 抖动，模拟丢弃每百个普通包中的一个。 |
| 实现 | road-world、467-road、468-road-seats、466-netplay、472-input、900-boot、relay 区别超时、主动退出、丢失世界及静止帧。重连要求新运动帧与基线。根据输入确认估算单程时间，并同步修正车身和地面参考位置。roam-pilot 和 road-codec 按席位处理对向车让行，停驶时传等待原因。自动驾驶按路段限速预制动，复位请求经房主校验。 |
| 验证 | w17-before、w17-highspeed 与 w17-leader 复现停帧、停车后 2.16 m 偏差和单机编号误用。node --test tests/road-recovery.test.mjs tests/relay*.test.mjs 覆盖 5 秒恢复、重复占座、过期票据，14.99 秒收回保座，20 秒已拒。node tests/room-recovery-web.mjs 在 tick 30 停帧，36 恢复，客机与房主分别断开 5 秒后两端 tick 105 和 114 一致。页面关闭事件后客机返大厅。ROAD_SPEED=1 node tests/room-latency-web.mjs，三个延迟档 P95 为 0.414、0.307、0.216 m，最高 12.73 m/s。扩展回归 159/159。日志 /tmp/wellington-w00-20261219/w17-{closed2,fast2,recovery}.log 与 w17d-units.log，双页测试分别输出 recovery.json 和 latency.json。 |
| 分段 | 3801e2d 工作区。LEG=FG DRIVER=0 node tests/room-tour-web.mjs 连续通过 112800 步，按位置采样计 34.47 km，29 个物理窗口，地面与桥层，最大接地高度差 0.095 m。经 Featherston、Greytown 抵达 Carterton，两车回 A，沿途未复位。node tests/fixtures/tour-report.mjs /tmp/wellington-w00-20261219/w17-fg3 用 W01 投影核对 Upper Hutt 高清范围与外围路网，详见 survey.json。A/G 与 G/A 分离和 I 点折回复验通过，A+B 21 路在 tick 3579–4179 停站，背向追尾一次。见 w17-{ag3,border3,ab3}。 |
| 复现 | F→G 原在 x=213664、z=-39253 等待，修复车流让行对象后驶过。E→H 在 x=170803、z=-27909 沿岸被刹停。沿路追踪没有出口时改验行驶方向，保留离开路面及真实出界制动。跨地图寻路仅在同一条路、同一结构层且误差不超过 1 m 的连接点切换，避免粗高程误切断通道。小幅速度校正同步轮速，消除车身与客机仪表分离。w17-{coast-before,seam-before,velocity-before}.log 为失败断言，w17-velocity.log 128 项通过。 |
| 回归 | Hutt Road 原停点前后 450 m，最低 90.28 km/h，等待和离地均为零，见 w17-eh3/coast.json。单独加载本地和精简包核对沿海通行、朝外刹车，w17-coast-pack.log 三项通过。w17-north 在 Kenepuru Link Road 两座桥出现离地，road-deck-web 实测地形插值盖过桥面，324 个点中 17 个误差超过 0.15 m。130-ground 对当前高度可达的本车桥面三角优先取值。w17-deck-after 误差均小于 0.005 m，桥下仍取下层。w17-deck-units 43 项通过。三场并行时 w17-fast3 出现连续 6 帧停帧保护，停车偏差 0.017 m。重新测 w17-fast4 三档 P95 为 0.417、0.356、0.433 m。 |
| 未覆盖 | 弱网为浏览器模拟时钟下的真实中继消息队列。页面销毁由 pagehide 事件模拟。独立真机未验证，测试中的 F 和 H 高速样点只能由测试驱动定位。 |
| 北向 | LEG=EH DRIVER=1 node tests/room-tour-web.mjs 走 Kenepuru Link、Transmission Gully、Raumati Straights、Kāpiti Expressway。导航规划由 59.24 km 降至 35.41 km，实驶采样 35.365 km，81240 步、33 窗口，覆盖 Porirua、Wellington、外围。接地偏差 −0.131 至 +0.101 m，离地、越界、等待、驶离路面、复位和重复事件均为零，两车回 A。w17-north3/{drive,survey,returned,browser}.json。旧绕路在 Gurney Road 急弯偏离，修正后 LEG=JK DRIVER=1 局部反例及回 A 通过，见 w17-hill。w17-north2 在 690 秒磁盘写满，改用 APFS 克隆相同地图并压缩两天临时目录内较大的旧 JSON 记录（.json.gz），从头复测。 |
| 后续 | 按手册执行 W18。 |

### W18　NPC 档案与地区需求 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W18 · 依赖 W17 本机通过后实施，已通过本机验证。 |
| 输入 | 51c9624 工作区，W01 精简地图，Chromium，A、G 两处，房主单一调度，种子 172，工作日晴，每组 1200 模拟秒 × 60 步。 |
| 实现 | traffic-profiles 按车型和用途复用空闲档案，容量 10000，只淘汰空闲档案，保存车牌、偏好、外观和最近五件事件。traffic-demand 在去重路网按 500 m 方格中的道路长度与等级归区，以 24 小时表和天气系数调节自动需求。traffic、461-traffic 和 road-codec 绑定房主行程、事故及车牌。单机沿用原有调度。 |
| 验证 | w18-{profile,demand}-before 记录缺失功能。node --test tests/traffic-*.test.mjs tests/road-bus.test.mjs tests/nz-traffic.test.mjs tests/road-codec.test.mjs 65 项通过，补测车牌换行程及重发基线 10 项通过。单人与双人同街需求相同。node tests/room-traffic-web.mjs 21 路 tick 3582 至 4182 停满 10 秒，追尾记一次。 |
| 实图计数 | node tests/traffic-demand-web.mjs。下列按城区、近郊、乡村分别列请求/发车（路线失败/冷却/时段筛选/档案满）及车型数。逐车型分布、每分钟样本和详细车辆峰值见 /tmp/wellington-w00-20261219/w18-weekday/weekday-{8,13,23}.json。 |
| 08:00 | 7199/6667（473/59/0/0）68 种，23810/20425（2000/204/1181/0）69 种，4192/2871（374/18/929/0）69 种。活跃峰值 1709，复用 2412，64 台满额 71215 步。 |
| 13:00 | 7194/4985（321/62/1826/0）69 种，23765/13367（1307/140/8951/0）69 种，4176/1926（270/18/1962/0）68 种。活跃峰值 1158，复用 1691，64 台满额 69058 步。 |
| 23:00 | 6442/1710（111/22/4599/0）66 种，21178/3563（322/37/17256/0）68 种，3717/372（41/1/3303/0）58 种。活跃峰值 350，复用 624，64 台满额 39475 步。 |
| 未覆盖与后续 | 需求曲线为模拟配置，窗口内抽样。档案存续至本房结束，未持久化。下一卡 W19。 |

### W19　动态天气与固定锚点实况 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W19 · 依赖 W18 满足，本机通过。 |
| 输入 | 51c9624 工作区，A/G 双页，Porirua 集合点。Open-Meteo 正常样本和故障模拟分别验证。 |
| 实现 | road-weather、room-environment、476-weather、467-road、road-world、runtime、466-netplay、531-room、中英文文本与 server/room。仅房主用固定集合点坐标，每 10 分钟刷新，满 20 分钟停止沿用失败缓存。动态过程由房主种子与模拟步推进。来源、最近更新时间、降级原因随天气过渡写入基线。离房和改模式使未完成请求失效。 |
| 验证 | w19-before 缺采样器。node --test tests/road-weather.test.mjs tests/road-climate.test.mjs tests/room-environment.test.mjs tests/live-environment.test.mjs 22 项通过，联测 35 项通过。node tests/room-live-web.mjs 客机请求 0 次，房主 4 次同一锚点，模拟 503 后 tick 966 缓存、1032 过期、1098 恢复、1398 动态，两端同 tick 读数一致。真实服务取样 18.3℃、能见度 39900 m，见 /tmp/wellington-w00-20261219/w19-service.log 和 w19-live/samples.json。 |
| 未覆盖与后续 | 实况取样为本机一次请求，10/20 分钟边界用模拟时钟。道路房以外的单机设置不变。下一卡 W20。 |

### W20　定向发送与四人压力 · 2026-12-18

| 单卡交接项 | 填写内容 |
|---|---|
| 卡号与状态 | W20 · 本机验证通过，同版复核见文末。旧包弱网实测发现陡坡车身重叠，已修复。四席仅用于本地试验，默认两席。 |
| 输入 | a776f3c 工作区，Apple M4、16 GB，Chromium 160.0.8195.19，ANGLE Metal，低画质 900×600，单机四个独立浏览器上下文，本机精简包及 127.0.0.1 中继。中继另设 `RELAY_ROAD_CAPACITY=4` 才允许四席。 |
| 实现 | server/room 和 relay 只接受房主对本房的定向帧。road-codec、461-traffic、466-netplay、467-road、468-road-seats、runtime 分席维护实体字典、基线与字节数。600 m 内局部车流和公交、接触、重要事件优先。按连接合并陈旧的绝对位姿，保留字典及控制事件。fleet 和 car-pair 报告真人接触双方，相同物理步去重。旧车停稳才给替补驾驶权。 |
| 验证 | /tmp/wellington-w00-20261219/ 下的 w20-{before,stream-before,queue-before,pairs-repro,5-repro}.log 分别复现中继未送达、缺独立发送器、积压统计缺失、真人接触对缺失和退房替补瞬时五车。node --test tests/road-seats.test.mjs tests/relay-road-join.test.mjs tests/road-delivery.test.mjs tests/road-world.test.mjs 14/14。接触和定向组合 w20-pairs.log 12/12。双页 room-recovery、room-join、room-traffic 回归通过，21 路在 5012 站停 600 步，背向撞击一次。 |
| 慢读 | `node --test tests/room-slow-reader.mjs` 用本机 TCP 代理暂停一名客机读取约 18 秒，另外两人各 180 次控制往返，P95 15.1 ms。2701 帧合并到 423 帧，未拒收，6 个路口事件顺序完整，恢复到 tick 2700，见 w20-slow.log。 |
| 压测复现 | 将 `BASE` 设为精简包目录（或用 `SITE` 指向本机预览），指定 `CHROME`、`PLAYWRIGHT_MODULE` 后分别设置 `GROUP=cluster`、`spread`、`reunion`、`weak` 及各自的 `OUT`，执行 `ROAD_METAL=1 SECONDS_RUN=1200 node tests/room-pressure-web.mjs`。测试驱动每步 1/60 秒，每次调用实际绘制，帧时取相邻绘制起点间隔。每 3 秒统计 WebSocket 应用负载，不含分帧与 TLS。H 高速起点及重聚指定锚点只由测例设置。 |
| 四席换人 | 旧软件渲染短测中止，a776f3c 的 Metal 聚集组在 780 秒中断，保留 w20-full-cluster，均不计入长测。1c03303 工作区重建后 `node tests/room-four-join-web.mjs` 实测两人途中并发加入，tick 48 四端均为 1/2/3/4，tick 123 席位 2 退出后仍在制动，替补旁观，tick 171 全员均为 1/3/4/5。首次检查使用固定 7 m 距离，实测 6.993 m。按双方实际车长 4.46 m 加 2.5 m 余量复核通过，未改安全生成规则。见 w20-replace2/seats.json。 |
| 路口复现 | 旧聚集组四端最终 tick 72081、64 辆车、14 次接触和 1523 次路口事件都一致，但从房主队列追到 598/3006 互等约 1084 秒。固定种子 1296732051，保持四辆真人车位置，`SITE=http://127.0.0.1:8152 SECONDS_RUN=1200 node tests/room-yield-web.mjs`。修复前 w20-cycle-before 复现长罐车与摩托车互等、斜向挂车间隙随检查顺序变化。第一轮修复后 w20-cycle1 又暴露来自 Bowen Street 两向的轿车同时转入 The Terrace 同一出口，停至第 1200 秒，w20-cycle2 保存近车轨迹。 |
| 让行修复 | traffic-control 在重型车转弯时沿路线检查车头和挂车扫过范围，不能安全刹停的一方先离开。car-pair 把安全间隙均分给两辆车。对已过等待线的相向转弯，已经到弯心的车辆优先驶离，其余按原路权分配同一出口。交通发送器保留静止队列 4 Hz 绝对刷新，起停、转向灯、让行对象改变和碰撞及时更新。 |
| 回归 | `node --test tests/traffic*.test.mjs tests/nz-{pilot,traffic,passing}.test.mjs tests/road-*.test.mjs` 194/194，架构 47 项。w20-bowen-deadlock 保存原失败。两侧起始距离各取 8–18 m、间隔 0.5 m，441 种组合中 12 秒未通过数 6→0。w20-cycle3/queues.json 完整 72000 步，峰值 64 辆，按每秒采样、连续停稳至少 2 秒后开始计时的互等最长 4 秒。红灯及普通跟车等候单列。加入四人压力脚本的互等断言，允许用 SEED 复查。 |
| 换图反例 | w20-rebind-before.log 复现 300 辆远车单步发起 600 次道路查询，离开窗口的公交越过站点。traffic 和 traffic-trips 按原行程中心线推进远处普通车辆，重新接近玩家再匹配道路。近车、在班公交及有路段报告时优先匹配。离开已加载区域的公交使用同一停站时钟。196 项组合回归通过。 |
| 行程复测 | `node tests/traffic-trips-web.mjs` 用种子 81，A/G 三次往返，普通流量在重建地址索引时错误地提前删除原有行程。w20-rebind-trips/trips.json、w20-window-before.log 复现。现将可发车数与房主要求退出的数量分开，关闭时仍让远车退出。w20-window-unit.log 20 项通过，w20-window-retry/trips.json 的 475、572、549、119、224、338 六条行程在全部七次采样保留相同标识和非递减里程。 |
| 换图优化前基准 | w20-long-reunion，种子 3604040467，10 轮 20 次均在 1、4 个常驻物理窗口间切换，耗时 7.56–17.65 秒。四端最终 tick 70503、路口事件 2622、接地错误与持续互等为零。平均 58.69 Hz，房主步时 P95 10.8 ms，超过 12 ms 的步耗时合计 37.49 秒。绘制间隔 P95 27.8 ms，超过 33 ms 的间隔合计 143.65 秒，超过 100 ms 有 270 次。脚本堆内存前后 1/4 区间低点 751.61→1002.35 MB，峰值 2733.13 MB。换图优化后用同一种子对照。 |
| 斜路口反例 · 2026-12-19 | Bowen Street 和 Lambton Quay 的 52114 节点与外侧车道实际交叉位置有偏移。原车尾未让出车道时直行车已起步。旧版弱网位置回放 `w20-weak-control` 的 9113/9224 互等 549 秒。原始四页长测与固定位置回放分开统计。 |
| 斜路口修复 | `traffic-control.mjs` 沿车道采样转向车及挂车的占用范围，按外侧车身所需空间提前停车，车尾通过后放行。`tests/traffic-yield.test.mjs` 按实测坐标覆盖两侧来车、不同车宽和车辆遍历顺序，断言车身始终分离且两车都驶过节点至少 17 m。组合回归 `w20-offset-units.log` 199/199。 |
| 等待时长复核 | `tests/fixtures/queue-monitor.mjs` 在首次成环时记下行程和位置，换让行对象仍计时，原行程离开或有成员移动超过 1 m 时解除。另存最长单车停驶及前车链。`node --test tests/queue-monitor.test.mjs tests/traffic-yield.test.mjs`。 |
| 固定位置回放 | 在本机精简包上运行 `SITE=http://127.0.0.1:8152 SECONDS_RUN=1200 node tests/room-yield-web.mjs`，另设上述浏览器变量、各自的 OUT 和 SEED。聚集 1296732051、GROUP=weak 1174824705 各 72000 步，详细车峰值均为 64，最长互等分别 7 秒和 0 秒。见 `w20-offset-{cluster,weak}/queues.json`。单车最长停驶分别为 162.37 秒、211 秒。`w20-stop-{cluster,weak}` 追到 11 辆车的队首 4774 等信号、9 辆车的队首 11878 已无阻挡。两条队列的长停车辆数随后均回到 0。 |
| 后续 | `abd55b5` 的代码快照重建精简包，用原来的四个种子逐组跑 20 分钟。清除让行标记的旧试验 `w20-pressure-fixed-cluster` 作废。独立设备待验证。 |
| The Terrace / Aurora Terrace 复现 | `w20-clear-cluster` 四页种子 1296732051，节点 44538。tick 30960 保存 9331 半挂车与 11213 转弯轿车。tick 46740 互等已达 268 秒，判失败。定点反例 `w20-trailer-red.log` 复现轿车把挂车当作前车，挂车在最后一次车身检测时刹停。下一步重算时挂车的让行对象丢失，轿车一直未检查驶离空间。 |
| The Terrace 修复 | `traffic-control.mjs` 在两车停稳且车身仍贴近时保留上一帧的挂车让行关系。沿轿车前方 9 m 检查整车空间，确认可通行后以低速驶离，挂车保持原位至轿车前进 7 m。每步仍检查车身、红灯和在场玩家。测试 `tests/traffic-yield.test.mjs` 含出口有玩家停车的反例。外部 `terrace-nearby.mjs` 用原记录的 6 车正逆序回放，挂车前进 15 m，轿车 28.59 m，未发现车身重叠。 |
| 定点验证 | `node --test tests/traffic*.test.mjs tests/nz-{pilot,traffic,passing}.test.mjs tests/road-*.test.mjs tests/queue-monitor.test.mjs` 共 204 项全部通过，见 `w20-trailer-regress.log`。精简包 index.html SHA-256 前 12 位 673da59c69b7，四页完整复测待记录。 |
| 完整旧包反例 | `w20-clear-cluster` 结束时 71979 步，9331/11213 从第 511 秒起互等 688 秒，故本轮失败。旧进程保持原网页。加入挂车修复重建精简包后，`w20-actual` 按原四车完整精度的停车坐标静态回放 72000 步，未出现互等，最长单车停驶 162.37 秒，队首在信号灯前。四页聚集组另验。 |
| 报告校验 | `tests/room-pressure-web.mjs` 记录超过 100 ms 的起止时刻，用各页时间原点对时。`tests/fixtures/pressure-report.mjs` 要求真实停驶数据、重连后同刻样本，并在最终帧检查人数、接地、行程唯一性。旧版 ID 校验曾因逐页读取时钟不同而得到 0 个匹配样本，该结果不算覆盖。现由房主逐 tick 记录车辆 ID 集合，客机按 `trafficTick` 对照；`tests/pressure-report.test.mjs` 验证匹配、未知 ID 和缺失历史三种情况。缺失停驶、无对齐样本、末帧离地、60 秒互等和重叠停顿反例均由本机 `validate-pressure.py` 覆盖。 |
| 聚集组 · 修复后长测 | `w20-confirm-trailer-cluster`，原种子 1296732051，1200.704 秒、72041 个房主步，ANGLE Metal。四端最终 tick 72056、64 辆详细车、14 次接触和 2760 次路口事件完全一致；每名客机 398 个逐 tick 身份样本均匹配房主，没有未知 ID。互等 0 秒，接地错误 0。房主步时 P95 8.3 ms，绘制间隔 P95 30.7/29.6/30.0/30.0 ms，上下行均未超预算。单车最长停驶 217.37 秒，队列末端在信号灯，非互等环。四页共同 100 ms 停顿一次。摘要 `w20-confirm-trailer-cluster/summary.json`。 |
| 弱网 · 2026-12-19 | `w20-clear-weak` 原种子 1174824705，1202.321 秒，四端最终 tick 71958，平均 59.85 Hz，详细车峰值 64，晋升 1239 次，接地错误 0，最长互等 6 秒，单车最长停驶 317.17 秒。掉线 5 秒，9.042 秒确认恢复，基线 1→2。路口事件 2825/2825/2809/2825，离线的 16 次未重播，119 组恢复后同刻采样差值不变。客机控制确认 P95 312.7/45.8/45.2 ms。 |
| 弱网预算 | 主机步时 P95 8.9 ms，超过 12 ms 的步耗时合计 1 秒。四端绘制间隔 P95 35.1/34.0/34.0/33.0 ms，超过 33 ms 的间隔合计 184.39/146.81/152.01/126.36 秒，超过 100 ms 各 92/96/102/91 次，四页共同停顿至少 100 ms 共 0 次。主机堆内存峰值 1153.8 MB，前后四分之一区间低点 656.92→836.88 MB。主机上行均值/峰值 56.84/72.96 kB/s，最高客机下行均值/峰值 21.18/26.94 kB/s，两项超预算 0 秒。帧时未达到四席目标，继续保留双人默认上限。远景关闭，低车流四席与双席对照分别记入 `w20-light4`、`w20-light2`。 |
| 分席校验 · 2026-12-19 | `w20-coverage-red.log` 复现聚集时漏车、分散时串窗、未来时间戳未被拦截和双席无法复核。聚集组每次取样都核对完整集合，分散、重聚及弱网组在房主编码前按 600 m 范围、公交、碰撞车和事件计算每席应收到的行程，再按客机车流时刻核对。重连前后使用路口事件原始 tick 计算差值。聚集组原始数据复查 3 × 398 个样本均无增减。 |
| 席位对照 | `GROUP=weak SEED=1174824705 PRESSURE_TRAFFIC=light PRESSURE_SEATS=2` 或 `4`，其余同上。双席对照的延迟和断线施加于同一客机，四席施加于两名不同客机。结果目录执行 `node tests/fixtures/pressure-report.mjs "$OUT"`。完整对照与四席主测按实际人数分列。`node --test tests/pressure-report.test.mjs tests/queue-monitor.test.mjs tests/road-delivery.test.mjs` 17/17，见 `w20-coverage-test.log`。 |
| Barnard Street 弯道 | 旧重聚 `w20-clear-reunion`，种子 3604040467，tick 17940。同一路段 26600335 上的 2587 轿车和 8124 运畜车在换区前互等 48 秒。保留两车与后车重放 4200 步，正逆序两车均未前进，见 `w20-barnard-before.log`、`w20-barnard-red.log`。离开详细窗口不算驶离。 |
| 弯道修复 | `traffic-route.mjs` 的 `trafficPose` 对长轴距刚性车按前后轴采样，取轴线方向及不超过 0.25 m 的横向修正，保持原路程、碰撞偏移、车身尺寸和挂车模型。原车组正逆序两车均行驶 15.12 m、后车 24.15 m，无车身重叠。`traffic-yield.test.mjs` 覆盖五组相对距离和两种更新顺序。ec8b927 加本次修改的独立快照上，车流、道路、队列及报告组合测试 215/215，架构检查 51 项。见 `w20-barnard-{check,regress,arch}.log`。 |
| 低车流四席反例 | `w20-light4-rerun` 仍用修复前 673da59c69b7 精简包，种子 1174824705。1200.375 秒，房主步时 P95 8.7 ms，绘制 P95 34.9/32.1/33.3/32.8 ms，重连确认 9042 ms。Bowen Street 汇入点 43922，12233 和 14938 互等 120 秒，本组失败。该对照开始于分席采集更新之前，不能充当身份一致性证据。与双席对照后另跑修复版。 |
| Bowen Street 汇入口修复 | `w20-light-stall-5.json` 记录 tick 64020 的 5 辆车。采用轴距修复后，首辆直行车可通过，但第二辆会与等待中的公交互等，见 `w20-bowen-bus-red.log`。`traffic-control.mjs` 对进入同一车道的浅角汇流按车头位置保留已进入合流区的长车位置，车辆接近平齐时沿用原路权。前车、红灯、停站与车身检查仍生效。 |
| 汇入口回放 | `tests/traffic-yield.test.mjs` 覆盖两种更新顺序、主路跟车、10 秒公交停站。另用 `bowen-bus-all.mjs` 将两路起步位置各后移 0/2/4/8/12/16 m，初速 0 或 5 m/s，车序正逆各一次，2/3/5 车各 144 组。45 秒内未全部越过节点 12 m 的组合数依次从 0/22/38 降至 0/0/0，车身重叠 0，见 `w20-bus-all-{before,check}.log`。独立快照的车流、道路、队列及报告组合测试 217/217，架构检查 51 项，见 `w20-bus-{regress,arch}.log`。仍须重新跑网页长测。 |
| 换区判定 · 2026-12-19 | `queue-monitor.mjs` 以世界坐标中的实际位移判断驶离。重建行程造成的里程归零不再中止计时。车辆退出详细窗口或行程被替换且未观察到其他成员驶离时，单列最长一次 `unobserved`，报告最后可见时长。两项反例见 `w20-queue-red.log`，修正后 19 项通过，见 `w20-queue-regress.log`。 |
| 复测输入 | 从已提交的 `20bb54b` 和本机地图重建精简包，`index.html` SHA-256 前 12 位 `9b8b466439ea`。本机 `SITE=http://127.0.0.1:8154` 以精简包自带静态服务提供动态压缩导航，测试单独启动回环中继。`GROUP=weak PRESSURE_TRAFFIC=light SEED=1174824705 SECONDS_RUN=120 node tests/room-yield-web.mjs` 固定位置冒烟至 7200 步，64 辆，未发现互等。未计入二十分钟验收。 |
| 双席对照反例 | `w20-light2-rerun`，修复前 673da59c69b7 包，种子 1174824705，1202.961 秒，客机 401 个样本均匹配，重连确认 9022 ms，房主步时 P95 5.7 ms，绘制 20.4/18.4 ms。Lambton Quay 的 13219 牵引车与 9597 轿车直到结束互等 336 秒。两侧道路编号不同，原先忽略挂车斜置时的横向占位。固定 6 车正逆序重放均未驶离，见 `w20-lambton-fp-before.log`。 |
| 挂车修复 | `traffic-control.mjs` 对不同道路编号上的对向来车也按拖挂角度计算车尾宽度，提前让出空间。已互等时两车须均停稳 1.5 秒，牵引车前方 6 m 无控制点且每隔 2.5 cm 检查整车。仅对被固定的另一辆 NPC，预测间隙至少 12 mm、缓行时每步至少 10 mm，车速上限 0.45 m/s。任何其他车仍使用原间隙。对方移动、碰撞或路线改变时撤回。车身尺寸不变，玩家与红灯约束仍生效。 |
| 挂车回放 | `w20-fp-red.log` 复现不同道路编号的会车及已停稳近车互锁，反例包含出口停有玩家、余量不足及对方重新移动。以原位置与 7 × 10 种相对起点、4 组初速和两种更新顺序重放 560 组，停滞 154→0，重叠 0。原 6 车回放两车分别前进 22.61 和 15.12 m。见 `w20-fp-{matrix-red,matrix-check,order}.log`。汇入口 432 组重复验证通过，组合回归 223/223，架构检查 51 项。 |
| 长测计时复核 | 末次采样结束至发送最终全量帧之间仍会推进模拟。按计时区间内最后一个房主 tick 计算频率，末帧仅用于对齐。原聚集组的 72056 中有 15 步在计时区间外，实际 72041 / 1200.704 = 59.999 Hz。报告同时检查重聚末次分离后恰有 4 个常驻窗口。见 `w20-report-rate-red.log` 和 `w20-report-rate-green.log`，报告、队列和定向发送共 21 项通过。 |
| 固定坐标复测 · 94cf428 | 精简包首页 SHA-256 前 12 位 `3405605eb414`。将 `PRESSURE_INPUT` 设为原长测的 `pressure.json`，分别指定 `OUT`，在本机预览执行 `SITE=http://127.0.0.1:8155 SECONDS_RUN=1200 node tests/room-yield-web.mjs`。读取原房主末帧各席完整精度的坐标、车流和种子，在 A 区固定玩家位置，以 60 Hz 推进，不计联机帧时。 |
| 固定坐标结果 | `w20-fp-replay-{light2-rerun,light4-rerun,confirm-trailer-cluster,clear-weak}/queues.json`，依次为双席低流量、四席低流量、四席聚集、四席弱网的原位置。每组 72000 步，详细车峰值均 64 辆。最长静止互等分别为 0 / 4 / 0 / 0 秒，无因失去观测而中断计时的队列。最长单车停驶分别为 107.83 / 109.85 / 281.42 / 275.92 秒，前三组队首等信号，第四组采样时队首已无阻挡。末次采样各组持续停驶超过 60 秒的车辆均为 0。 |
| 开局空窗口 | `w20-final-spread-rerun` 的 H 席首样本为驾驶 tick 177、交通 tick 0，房主仅发过一次 1744 字节基线。该范围暂时没有车辆，首帧之后没有增量。观测器从 tick 1 才记录全局集合，tick 5 才记录每席集合。首轮中止，仅保留为反例。现于开局发布前挂接 `tests/room-pressure-web.mjs`，校验每席实际开局的订阅集合。新一轮 `w20-94cf428-spread4-busy` 第 0 步三席集合均空，第 92 步房主出现首车。缺少任一历史或漏掉一辆应发公交仍判失败。见 `w20-zero-{red,green}.log`，报告、发送及编码测试 27/27。 |
| 路口与接触复核 | 对持续在线的客机，按每个样本的交通时刻核对房主路口事件累计数，并按原顺序核对接触双方及发生时刻。保座恢复的客机仍只对照重连基线后的差值。两条反例分别在中间采样漏计路口事件、颠倒两次接触次序，旧报告均未拦截。见 `w20-pairs-audit-{red,green}.log`，报告和排队测试 19/19。旧聚集记录无逐步路口历史，仅复核接触序列及路口总数。 |
| 雨夜分散对照 · 94cf428 | `w20-94cf428-spread4-busy`，A/D/G/H、4172907234、1202.712 秒、59.999 Hz，四端最终 72177 步，三客机各 400 次身份采样一致，2173 次路口事件，离地和等待加载均为 0。房主步时 P95 8.1 ms，超预算合计 0.56 秒；绘制 P95 23.4/17.9/17.9/18.0 ms，超预算合计 1.22/0.30/0.10/0.30 秒，超过 100 ms 各 5/0/0/0 次。上行均值 15.60、最高客机下行均值 8.09 kB/s。仅连接 127.0.0.1。 |
| 排队复核 | 最长互等 10 秒。Ballance Street 的面包车 25992 与 Lambton Quay 的轿车 24768 在相邻路口反向交会，第 32698 步轿车已不再让行，两车仍在观测范围。用 `ballance.mjs` 单独回放现场 3 辆车，正逆序均通过且无重叠。最长单车停驶 1162.73 秒，Bloomfield Terrace 的 1852 在停着的真人席 2 后方排队。玩家堵路且有合法出口的绕行留给 W22。 |
| 候选变更 · b44d95d | 新提交的 WRX 改变了车流抽样，GR Yaris 的车身也有更新。按已提交快照重建精简包，首页 SHA-256 前 12 位 `f0a0c7c4bd48`。运行 `node --test --test-concurrency=1 tests/traffic*.test.mjs tests/nz-{pilot,traffic,passing}.test.mjs tests/road-*.test.mjs tests/queue-monitor.test.mjs tests/pressure-report.test.mjs tests/vehicle-dimensions.test.mjs`，300/300 通过，见 `w20-b44d95d-regress.log`。旧包长测留作对照。 |
| 换区引用复核 | 在每次重聚与分离结束的采样点检查房主及客机。重聚时房主一个窗口有四席引用，分开后四个窗口各一席；客机各保留自己的一个窗口。到达时仍有加载请求、残留窗口或多余引用均判失败。旧报告漏掉了聚集时的第五份引用。见 `w20-resident-{red,green}.log`，报告和窗口测试 18/18。 |

#### W20 候选包逐组实测 · 2026-12-19

同机独立 Chromium 上下文，ANGLE Metal，900 × 600，逐帧绘制。使用 `b44d95d` 的精简包和同版中继，运行目录为 `/tmp/wellington-w00-20261219/w20-b44d95d-<组别>`。每组的 `pressure.json` 保存每席样本，`browser.json` 记录连接地址及页面异常，`summary.json` 由 `node tests/fixtures/pressure-report.mjs "$OUT"` 复核。画面数据按房主和客机席次排列。上行取房主均值，下行取最大客机均值。超时统计累加超过 12 ms 的模拟步和超过 33 ms 的绘制间隔。

| 组别 | 种子 | 秒 | Hz | 步时 P95（ms）/ 超时（s） | 绘制 P95（ms） | 绘制超时（s） | 超 100 ms 次数 | 上 / 下（kB/s） | 最长互等（s） |
|---|---:|---:|---:|---|---|---|---|---|---:|
| spread4-busy | 4172907234 | 1202.432 | 59.999 | 8.1 / 0.30 | 23.6/18.3/18.3/18.3 | 1.15/0/0.03/0 | 5/0/0/0 | 15.45 / 7.87 | 0 |
| reunion4-auto | 3604040467 | 1201.423 | 59.343 | 7.8 / 3.75 | 23.4/18.6/18.5/18.6 | 75.64/18.62/14.79/14.91 | 91/41/25/34 | 14.51 / 7.67 | 1 |
| weak4-auto | 1174824705 | 1201.442 | 59.895 | 8.3 / 0.13 | 24.7/24.1/24/24.1 | 38.99/28.34/29.87/30 | 39/37/37/38 | 55.6 / 20.82 | 9 |
| w20-4429fbc-reunion4-auto | 3604040467 | 1200.026 | 59.999 | 7.6 / 2.22 | 22.7/18.4/18.4/18.4 | 7.74/0.71/1.02/0.62 | 22/0/1/0 | 14.36 / 7.74 | 9 |
| w20-37fa35a-cluster4-auto | 1296732051 | 1200.096 | 59.925 | 8.1 / 0.14 | 24.2/23.2/23.2/23.3 | 26.5/15.02/23.47/18.47 | 28/27/28/27 | 57.1 / 21.19 | 1 |
| w20-1617bc2-weak4-auto | 1174824705 | 1201.902 | 59.888 | 7.9 / 0.96 | 28.6/28.3/27.8/28.3 | 70.84/40.15/50.92/46.3 | 62/59/66/61 | 55.57 / 20.85 | 26 |
| w20-8ddf272-weak4-auto | 1174824705 | 1202.111 | 59.999 | 8.1 / 0.56 | 34/31.6/31.7/32.8 | 132.99/87.97/82.54/100.19 | 25/32/25/26 | 54.27 / 20.41 | 10 |
| w20-d00dde4-weak4-auto | 1174824705 | 1200.364 | 59.999 | 8.1 / 0.31 | 30.8/28.2/28.4/28.7 | 64.71/35.05/23.89/38.7 | 16/24/18/15 | 53.89 / 20.25 | 10 |
| w20-5d3abe3-cluster4-auto | 1296732051 | 1201.868 | 59.999 | 8.6 / 0.22 | 29.3/29.8/29.8/29.3 | 76.99/77.7/79.7/59.13 | 92/92/91/91 | 56.52 / 21.03 | 31 |
| w20-5d3abe3-reunion4-auto | 3604040467 | 1201.161 | 59.999 | 7.6 / 2.47 | 23/18.4/18.4/18.4 | 6.24/0.71/0.94/1.06 | 22/0/1/0 | 14.04 / 7.81 | 5 |
| w20-d3af735-cluster4-auto | 1296732051 | 1200.773 | 60.000 | 8 / 0.15 | 32.3/31.6/31.7/32.1 | 130.25/126.3/127.56/127.23 | 171/170/170/170 | 58.93 / 21.81 | 3 |
| w20-d3af735-reunion4-auto | 3604040467 | 1201.017 | 59.999 | 7.9 / 4.83 | 23.2/18.6/18.5/18.5 | 10.84/2.47/3.75/3.96 | 30/5/9/11 | 14.1 / 7.67 | 43 |
| w20-539a3bd-spread4-busy | 4172907234 | 1200.427 | 59.999 | 8.2 / 2.63 | 23.6/18.3/18.3/18.3 | 1.93/0.3/0.37/0.87 | 7/1/1/3 | 15.47 / 7.91 | 0 |
| w20-539a3bd-weak4-light | 1174824705 | 1202.014 | 59.999 | 7.1 / 0.15 | 29.2/28/28.2/28.3 | 40.63/28.83/25.72/24.23 | 26/34/27/25 | 47.12 / 17.88 | 0 |

**雨夜分散**　A/D/G/H，四端最终 tick 72159，三名客机各 400 次行程采样全部匹配，路口事件各 2045 次，接地错误、地图等待和失去观测的互等均为 0。详细车峰值 64，晋升 2587 次。房主上行和最高客机下行峰值为 20.51 和 10.85 kB/s，均无超时。房主堆内存前后四分之一区间低点 745.44→1096.09 MB，峰值 1444.91 MB。Bloomfield Terrace 的 424 号车在停放的第 2 席车后等待 1176.73 秒。位置 x=176370.3395、z=−29774.9299，供 W22 复核上游车辆能否合法改道。

**换区时旧地图重复生成**　玩家的物理车辆先到新坐标，显示地图随后切换。旧地图中的 `streamTick` 检测到超过 60 m 的跳变，立即在旧图上生成新坐标周围的瓦片。用 `tests/nz-stream-window.test.mjs` 复现，见 `w20-transfer-red.log`。在本地席位换区期间跳过该车的旧场景更新，保留已有资源的回收，目的地图就绪后恢复。运行 `node --test tests/nz-stream-window.test.mjs tests/road-window.test.mjs tests/road-seats.test.mjs tests/road-world.test.mjs` 共 28 项通过，含切换完成后恢复和普通单机传送，见 `w20-transfer-green.log`。实际帧时另验。

**目的地地图的分帧构建**　`w20-prep-red.log` 复现第二处同步停顿。`N.roadDisplay` 与单机传送共用了整张地图一次建完的路径。道路房换区时本地席位已具备目的地物理窗口，现允许模拟继续运行，分帧合并道路、建立标志和准备显示场景。新地图就绪才切换。若中途退出或改换目的地，回收未发布的场景并保留原图。上面的四个测试文件共 29 项通过，`node tests/architecture.js` 通过 54 项，见 `w20-prep-green.log` 和 `w20-prep-arch.log`。`b44d95d` 长测仍为修复前的对照，待同种子复测。

**掉线席的事件核对**　`w20-resumed-red.log` 复现了掉线前漏报、重连后少报或出现错误碰撞仍能生成报告的问题。现以掉线前最后一条车流时刻和新基线首样本为界，逐一对照房主的碰撞车对、顺序、发生时刻。仅允许这段间隔漏收，漏掉的接触单列。断线前、恢复首样本和之后的路口计数也逐样本核对。`node --test tests/pressure-report.test.mjs tests/road-delivery.test.mjs tests/queue-monitor.test.mjs` 共 26 项通过，见 `w20-resumed-green.log`。

**重聚与分离 · 换区修复前**　A/D/G/E 和 C 往返 10 轮。20 次到达后都符合预期，房主在一份四席共用窗口和四份单席窗口间切换，客机各一份，积压峰值 12672 字节，无持续积压。时长 6.16–32.75 秒，中位数 8.62 秒。四端最终 tick 71310，三名客机各 376 个行程样本匹配，路口事件各 2649 次，接地错误和地图等待均为 0。2131 与 2638 从 tick 3720 起互等 1 秒后因换区失去观测，无法确认驶离。

**掉速定位**　平均 59.343 Hz，未达到 60 Hz。按发起至确认到达的采样间隔统计，换区 209.071 秒，房主 56.163 Hz，超过 100 ms 的绘制间隔 81 次，最长 934.1 ms。其余 992.352 秒为 60.013 Hz，超过 100 ms 共 10 次。四页共同长停顿 14 次。房主堆内存前后四分之一区间低点 701.11→1089.60 MB，峰值 1782.12 MB。详细车峰值 64，晋升 2903 次。房主上行和最高客机下行峰值 21.51 和 11.59 kB/s，带宽超时为 0。`w20-pause-audit.py` 和 `w20-window-review.py` 复核换区及内存，`4429fbc` 单独复测。

**Aurora Terrace 陡坡挂车占位**　`b44d95d` 的四席自动车流弱网组，种子 1174824705。404 和 3176 互等 9 秒后恢复，但在第 12180 步的 7 车记录中，另一辆 3875 与 404 的挂车车身已重叠。两车同向，相距 10.56 m，中心高差 2.32 m。原先转入近场时，高差超过 2 m 会跳过间距检查，行驶和驶离检查也仅看车头所在层。`w20-404.json` 保存现场，`w20-grade-red.log` 复现新车进入挂车内，`w20-crest-red.log` 复现两辆挂车换顺序时判断不同。

`trafficSameLevel` 沿挂车占用的车道取高程，双方都有挂车时检查两端。转入近场、驶离队列、碰撞后回道和每步车身检查继续使用各自原有的高度阈值。测试覆盖双向 22% 坡、坡顶和坡底、6 m 桥层、两种车序、正常跟车。`node --test --test-concurrency=1 tests/traffic*.test.mjs tests/nz-{pilot,traffic,passing,stream-window}.test.mjs tests/road-*.test.mjs tests/pressure-report.test.mjs tests/queue-monitor.test.mjs` 通过 250 项，架构 54 项，见 `w20-grade-{green,regress}.log`。旧包该组记为车身检查失败，修复后另验。

**近场加入检查**　`tests/fixtures/queue-monitor.mjs` 按行程标识找出刚进入详细模拟的车辆，检查车体和挂车与同层车辆的实际占位，记录首个异常的时刻、车号、道路和姿态。陡坡同一道路的挂车不按车头高差直接排除。网页压力和固定坐标回放都检查累计重叠数，中途重叠后末帧分开仍判失败。`w20-entry-{red,green}.log` 覆盖这两个反例，`node --test tests/queue-monitor.test.mjs tests/pressure-report.test.mjs` 通过 23 项。用 `w20-404.json` 的 7 车原始坐标模拟 3875 最后加入，检出 1 对重叠，见 `w20-entry-replay.json`。该回放只验证检查器，历史压力记录本身未采集进入近场的时刻。

**四席弱网 · 陡坡修复前，车身检查失败**　房主与客机最终 tick 71990。三名客机各 397 次行程采样一致。掉线席在 9042.5 ms 确认恢复，基线 1→2。路口事件 3018/3018/2987/3018，缺少的 31 次发生在断线期间，新基线首样本和之后 373 次采样的差值均为 31。未记录玩家接触。输入确认 P95 为 309.7/45.6/45.3 ms，房主上行和最高客机下行峰值 72.96 和 26.73 kB/s，均未超时。详细车峰值 64，晋升 1344 次。房主堆内存前后四分之一区间低点 630.78→838.57 MB，峰值 1174.88 MB。约第 970 秒开始多次出现两页交替的长帧，房主最长 339.5 ms，四页共同长停顿 0 次。平均 59.895 Hz。第 12180 步的车身重叠见上文。旧版三组数据保留作对照，换区修复单独复测，后续完整七组改用已包含挂车修复和进入近场检查的 `81ee9ca`。

**换区调度 · `47b9c76`**　`4429fbc` 的首次四席重聚耗时 52.395 秒，房主在约 16 秒后已有四席物理窗口，余下时间主要在等待各席显示地图。`w20-slices-red.log` 复现每个生成器分片都等下一帧或 45 ms，前一块瓦片等待后台线程时，后一块也被推迟。仅在本地道路席换区期间，`mapWork` 和 `prepareStreamWindow` 使用下一帧和 4 ms 计时器中较早的回调，仍按每片 2.5 ms 检查时间。地形任务等后台线程时可推进相邻瓦片，每片每块只调度一次。取消时丢弃未发布场景。运行 `node --test --test-concurrency=1 tests/nz-stream-window.test.mjs tests/road-window.test.mjs tests/road-seats.test.mjs tests/road-world.test.mjs tests/frame.test.mjs` 通过 35 项，架构 54 项，见 `w20-slices-{green,arch}.log`。换区实测随下一批进行。

**Huia Place 短途终点让行 · `37fa35a`**　`4429fbc` 重聚组种子 3604040467，货车 2638 和轿车 2131 互等 9 秒后离开观测范围。提取第 3960 步的道路和车辆记录至 `w20-huia.json`，两种车序各回放 4200 步，两车位移均为 0。轿车前方 3.042 m 即行程终点，所在分支没有共同路口节点。停住时两车仅隔约 35 mm，任一车直接向前都会碰撞。旧版回放和失败断言见 `w20-huia-{before,red}.log`。

`traffic-control.mjs` 以对向短行程终点补充转弯占位检查，计算范围截至刚性货车驶离本次弯道，避免把绕一圈后再次遇到的路段计入。提早遇到时轿车先停。两车已经卡住时，须互相让行并停稳至少 1.5 秒，轿车沿原车道回退至安全等候点，限速 0.45 m/s、最长 3 m。连续检查退路上的车身间隙，避免跨越路口、停车标志和变道段。后方有玩家、跟车或路口的反例均保持原位。`node "$QA/huia-end.mjs"` 按原始坐标和实际到达阈值复测，两种车序都后退 1.708 m，约 9.5 秒后轿车抵达，货车前进 22.976 m，路口 123415 各计一次，车身重叠 0 次。运行 `node --test --test-concurrency=1 tests/traffic*.test.mjs tests/nz-{pilot,traffic,passing,stream-window}.test.mjs tests/road-*.test.mjs tests/pressure-report.test.mjs tests/queue-monitor.test.mjs` 通过 256 项，架构 54 项，见 `w20-huia-{end,regress,arch}.log`。待开跑的七组统一使用含挂车、换区和本次让行修复的 `37fa35a`。

**分帧换区对照 · `4429fbc`**　首页 SHA-256 前 12 位 `1f20d291556c`，`127.0.0.1:8157`。确认 20 次换区的每席窗口引用和清理结果，积压峰值 10193 字节，无持续积压。四席最终 tick 72015，客机各 379 个行程采样匹配，路口事件各 2685 次，接地错误和地图等待均为 0。详细车峰值 64，晋升 3173 次。房主上行和最高客机下行峰值 20.30 和 11.34 kB/s，均无带宽超时。房主堆内存前后四分之一区间低点 741.04→913.14 MB，峰值 1857.88 MB。Huia Place 互等 9 秒后失去观测，该组未包含后续让行修复和近场加入检查。

换区 14.729–52.395 秒，中位数 16.474 秒。换区期间合计 359.150 秒，房主 60.003 Hz，22 次超过 100 ms，最长 165.0 ms，其他时间房主无长停顿。第三席有一次 309.8 ms，四页共同长停顿 0 次。与 `b44d95d` 对照，房主最长停顿和次数下降，等待各席地图就绪的时间增加。见 `w20-4429fbc-reunion4-auto/{pressure,summary,browser}.json`，用 `w20-window-review.py` 和 `w20-pause-audit.py` 复核。

**压力报告复核**　`tests/fixtures/pressure-report.mjs` 按未取整的房主单步 P95、各席绘制 P95 和上下行均值复算预算。每个房主样本均参与最长互等检查。人为设置 12.001 ms 单步、33.001 ms 绘制、100001/30001 B/s 流量却保留旧的通过标记，或让中段 60 秒互等在末帧归零，旧报告都会漏报。见 `w20-budget-{red,green}.log`，`node --test tests/pressure-report.test.mjs tests/queue-monitor.test.mjs` 通过 25 项。重算 `b44d95d` 三组和 `4429fbc` 重聚组，既有预算和最长互等记录均一致。正在运行的七组由 `37fa35a` 采集，按新报告逐组复核。

**陡坡现场对照**　`37fa35a` 四席弱网组种子 1174824705，与 `b44d95d` 在第 12180 步同时记录到 404 与 3176 互等。两份现场中 3875 的跟车目标均是 404。原版本两车水平距离 10.561 m，车身轮廓重叠深度 2.091 m。新版本间距 17.589 m，中心高差 3.550 m，挂车和后车无重叠。保留 `w20-aurora-paired-37fa35a.json`，使用 `footprintContact` 复核。

**四席弱网 · `37fa35a` 失败**　首页 SHA-256 前 12 位 `95ba5e7f7fbb`。种子 1174824705，1200.690 秒，平均 59.981 Hz，房主步时 P95 8.2 ms，超过 12 ms 的步共 0.178 秒。绘制 P95 23.1/18.5/18.4/18.5 ms，超过 33 ms 累计 3.251/2.041/1.817/2.389 秒。约 1173 秒后每页各有 5 次超过 100 ms 的长帧，最长 299 ms。房主平均上行 55.3 kB/s，最高客机平均下行 20.7 kB/s，无带宽超时。物理接地与地图等待错误为 0，详细车辆峰值 64，晋升 1388 次，近场入队检查 1390 次，重叠 0 次。断网 5 秒，9037.5 ms 确认恢复，输入 P95 308.9/45.9/45.8 ms，新基线首样本起 376 个采样点路口计数差稳定为 32。四端最后 tick 72047，路口事件 3042/3042/3010/3042。

`w20-37fa35a-weak4-auto/pressure.json` 记录第 60780–72000 步在 Waring Taylor Street 与 Lambton Quay 周围持续静止的 15013、16529、17626、20252。其他跟车加入后形成多个等待环，最长 187 秒。用 `w20-lambton4-60.json` 第 64500 步近车记录和 `l4.mjs` 正逆序回放 3850 步，两种顺序均未前进，见 `w20-l4-before.log`。本组断言失败，保留日志。

**相邻路口让行 · `8d05ce3`**　16529 号摩托车按普通汽车的等候空间合并了相距 10.61 m 的两个路口。它停在 44295 前让行给 45011 的车，身后面包车阻挡挂车，挂车又拦住对面队列。现在短车停稳后沿原路线检查两路口之间的停放空间，车身外接圆距两路口边界都需预留至少 1 m，路径须无其他车辆且遵守现有控制点。通过第一个路口后仍等第二处放行。大车、短路段被占用、等候时有玩家驶入均有反例。离开详细模拟或换图时清除旧车道和对方车辆引用。见 `w20-link-red.log`、`w20-link-cleanup-{red,fixture}.log`。原始坐标回放中正逆序均前进超过 12 m，重叠 0 次，见 `w20-l4-first.log`。同组车流、道路房、压力报告等 261 项和架构 54 项通过，见 `w20-link-{regress,arch}.log`。网页复测另记。

**相邻路口多时刻复核**　`node "$QA/l4-matrix.mjs"` 提取弱网失败现场第 61080、61200、61620、64380、64500、64920 步，每次 12–13 辆近车，按原序和逆序更新。全部 12 次在 1794–2066 步（29.9–34.43 秒）内让该轮互等车辆各自前进超过 12 m，车身接触和同一车辆重复通过同一节点均为 0。详见 `w20-link-matrix.log`。

**四席聚集 · `37fa35a`**　四席最终 tick 71931，各 2890 次路口通行、16 次真人接触，顺序一致，按模拟步和车对检查无重复。客机各 397 个行程样本匹配，峰值 64 辆，晋升 1237 次，入队检查 1238 次，重叠 0，接地错误与地图等待均为 0。最长互等 1 秒，未失去观测。最长单车停驶 160.25 秒，队首在 The Terrace 等信号。房主堆内存前后四分之一区间低点 626.45→842.39 MB，峰值 1020.07 MB。房主上行与最高客机下行峰值 76.98/28.14 kB/s，无带宽超时，发送积压最高 15988 字节。约 1031 秒开始轮流出现长帧，房主 27 次超过 250 ms，最长 332.2 ms，四页共同长停顿 0 次。平均 59.925 Hz，未达 60 Hz。

**长帧检查 · `1617bc2`**　弱网组单次绘制耗时最长 39.9 ms、步时最长 27.9 ms，绘制间隔最长 299.0 ms。聚集组也有长间隔，需对齐各页主线程任务和采样时刻。网页驱动收集 `PerformanceObserver` 长任务和页面采样起止时间，报告按每个页面的时间原点核对是否与长帧重合，晚到的记录仍计入。只记录重合，不据此推断原因。旧包缺项保留为空。见 `w20-pause-{red,green}.log`，压力报告 20 项通过。新一轮七组使用该提交，游戏及中继代码与 `8d05ce3` 相同。

**四席弱网 · `1617bc2`**　共 1201.902 秒，4 个页面的 62/59/66/61 次长帧均与主线程长任务重合，仅房主 1 次碰到采样，最长采样 1.1 ms。第 790 秒后轮流发生，四页共同长停顿 0 次。房主 39 次超过 250 ms，平均 59.888 Hz，距目标差约 134 步。各席最终 tick 72013，路口事件 3127/3127/3095/3127，接触 0，客机各 395 个行程样本匹配。断开 5 秒后 9037.6 ms 确认恢复，基线 1→2，丢失的 32 次路口事件仅限断网时段，371 个后续对齐样本差值未扩大。输入确认 P95 305.4/45.3/45.1 ms。上行及最高下行峰值 72.62/27.23 kB/s，超时 0。详细车辆峰值 64，晋升 1404 次，1405 次入队检查无重叠，接地与等待加载错误 0。房主堆内存首尾四分之一区间低点 632.74→827.43 MB，峰值 1154.41 MB。最长单车停车 284.70 秒。

**浅角汇入 · `c741c6a`**　第 23400 步 Bowen Street 的 4176 与 The Terrace 的 5479 相互让行，持续到第 24660 步失去观测，实测下限 26 秒。抽取 `w20-scene4176.json`，`node "$QA/bowen.mjs"` 用现场六辆车正逆序各回放 3850 步，旧算法两车位移都是 0。车头在彼此的跟车范围内，直行车沿原车道可通过，普通 8 cm 余量挡住了两车。现仅对静止、互等、指向同一出口的浅角汇入车辆，在 9 m 内按 2.5 cm 间隔检查车身，对另一辆车留 4 cm，其余车辆仍留 8 cm，每步仍检查 3.5 cm。等候车辆移动、碰撞或换区即失效。保留红灯、出口有玩家、间距不足的反例。见 `w20-bowen-stopped-red.log`、`w20-bowen-cancel-red.log`。按现场坐标循环换序再反向，`node "$QA/bowen-matrix.mjs"` 全部 12 次在 904 步（15.07 秒）后，4176、5479、7195 各前进 44.69、44.01、22.03 m，路口 43922 各计一次，无接触。见 `w20-bowen-matrix.log`、`w20-bowen-{green,arch}.log`，车流、道路、压力报告等 246 项及架构 54 项通过。

**房主短暂停顿 · `8ddf272`**　普通帧循环将间隔截为 50 ms，旧压力台架则截为 250 ms，两者会永久漏掉一部分模拟时间。房主现在分帧补回不足半秒的短暂停顿，积压上限半秒，每次最多 50 ms（3 个固定步）。暂停、回放、离房、长挂起和重建房间不补旧时间。单机与客机没有这个积压队列。台架改用同一时间函数，保留长帧的原始时长。运行 `node --test tests/frame.test.mjs tests/pressure-report.test.mjs tests/wellington-replay.test.mjs tests/road-world.test.mjs`，见 `w20-frame-{red,green}.log`。20 次 300 ms 停顿共 120 秒恰为 7200 步，46 项测试及 54 项架构通过。新版包含已提交的 Evo III 车辆更新，精简包首页 SHA-256 前 12 位 `bf97a8f01acf`，重新串行运行七组。

**汇入时的移动队列 · `d00dde4`**　原地复现通过后，改变两车进场速度及位置，先发现 245 组中有 6 组仍未通过。转弯车继续靠近几厘米就会封住直行出口。将所有接近车辆提前排队又令未到线的车挡住它所跟随的前车，见 `w20-taper-{red,far-red}.log`。现仅当车头已达等待线（容差 10 cm）时，普通车按前端剩余距离分配同一个汇入出口。长车仍提前预留空间。紧邻车身时按逐步检查原有的 35 mm 全尺寸余量扫描整段路径，邻车驶动即撤销。另以加宽 18 和 22 mm 的车身对照，两者起点都能停下，后者在前方 2.95 m 无法保留 35 mm，必须继续停住。见 `w20-taper-sweep-red.log`。

`node "$QA/bowen-fine.mjs" --wide` 和 `node "$QA/bowen-fine-reversed.mjs" --wide` 在 28 × 28 种相对位置、5 组速度、正反序共 7840 次，均在 25 秒内让 3 辆车越过路口 12 m，均无接触且每辆只计一次，见 `w20-taper-fine2*.log`。现场 6 车重新验证 12 次，938 步（15.63 秒）内三辆排队车各行驶 44.69、44.01、22.12 m，见 `w20-taper-field.log`。Huia Place、相邻路口 12 次回放和 Ballance Street 新旧两组均未出现重叠。新版 Ballance Street 在第 10980 步记录 5 辆近车，正逆序均在 1135 步内让 3365、4119 各前进 12.08、36.35 m。见 `w20-d00dde4-{huia-end,l4-matrix,ballance,ballance-first}.log`。运行 `node --test --test-concurrency=1 tests/traffic*.test.mjs tests/nz-{pilot,traffic,passing}.test.mjs tests/road-*.test.mjs tests/queue-monitor.test.mjs tests/pressure-report.test.mjs tests/frame.test.mjs tests/wellington-replay.test.mjs`，267/267 和架构检查 54/54 通过。

**补步对照 · `8ddf272`**　1202.111 秒内计入 72126 步（距实时时钟 0.66 步），房主仍有 4 次超过 250 ms 的长帧。包括末尾刷新在内各席最终 tick 72141，路口 3216/3216/3185/3216，接触均为 0，客机各 398 个行程样本匹配。掉线 5 秒，9049.5 ms 确认新基线 1→2，随后 374 个对齐样本的路口差值恒为 31。输入确认 P95 305.2/44.6/44.7 ms。详细车峰值 64，晋升 1399 次，入队检查 1401 次无重叠。最长互等 10 秒，未失去观测。接地错误、地图等待均为 0。房主堆内存首尾四分之一区间低点 655.82→839.83 MB，峰值 1176.86 MB，发送积压最高 7348 字节。上行与最高客机下行峰值 68.49/26.32 kB/s，超时 0。房主绘制 P95 34 ms 超过 33 ms，四席未通过。此轮第 29 秒起 1170 个系统内存压力读数均为 1，未发生交换写出。房主 25 次长帧中有 22 次与长任务重合，无一与测试采样重合。未认定停顿根因。

**中继复核 · `d00dde4`**　`node --test --test-concurrency=1 tests/relay*.test.mjs tests/road-{codec,delivery,world,seats}.test.mjs tests/room-slow-reader.mjs` 通过 36 项。慢读代理约 18 秒后恢复，2701 帧合并为 422 帧，0 拒收，6 个路口事件保持顺序，恢复至 tick 2700，正常两席输入确认 P95 14.33 ms。详见 `w20-d00dde4-relay.log`。精简包首页 SHA-256 前 12 位 `a6e3dc86989e`，以该提交重新运行七组。

**七组复核办法 · `7b188f2`**　按 `pressure.json` 各段记录的实际 WebSocket 应用字节数和时长逐段复算均值、峰值、超标时间。首次恢复区间单列房主总上行和重连客机下行，包含常规数据。对比测量终点与 60 Hz 的步数差，末次补发基线额外步数不计入频率。新增 `node tests/fixtures/pressure-report.mjs --suite <七个输出目录>` 核对构建、浏览器、渲染器、地点、天气和弱网种子，拒绝重复和缺项。见 `w20-{rate-red,suite-red,suite-green,recalculated}.log`，报告、队列及帧循环共 36 项，架构检查 54 项通过。以下 `d00dde4` 采用同一游戏版本 `d00dde4.7ce0e738`。

**四席弱网自动 · `d00dde4`**　测量阶段 72021 步，比 60 Hz 少 0.84 步。四席最终 tick 72034，各 3191/3191/3160/3191 次路口事件、0 次接触，客机各 398 个行程样本一致。第 392.4 秒原互等的 4176 和 5479 都还在近场，前者已解除等待，后者跟随，395.5 秒后者也解除等待。全程最长互等 10 秒，无失去观测。单车停车最长 282.7 秒，峰值 64 辆，晋升 1392 次，1394 次入队无重叠。无失去地面或等待加载。房主堆内存首尾四分之一区间中位数 920.4→909.3 MB，峰值 1250.63 MB。房主最长绘制间隔 184.3 ms，客机最长 335.5 ms，未见四页共同长停顿。上行、最高下行峰值 67.67/25.27 kB/s，无超时，积压最高 6839 字节。输入确认 P95 304.3/44.3/44.3 ms，断 5 秒，9046.6 ms 确认基线 1→2，首个恢复区间 3.005 秒，分别 132754/45369 字节。断网期间少收 31 次路口事件，随后 374 个对齐样本差值稳定。本组各项 P95 和带宽达标。

**四席聚集失败 · `d00dde4`**　`w20-d00dde4-cluster4-auto/pressure.json` 共 1200.426 秒，59.9995 Hz，房主步时 P95 8.2 ms，四端绘制 P95 34.2/31.1/32.4/32.0 ms，超 33 ms 共 137.77/85.78/100.70/98.53 秒。上行、最高下行均值 57.42/21.30 kB/s。四席最后 tick 72038，房主路口事件 2954 次，四席各 396 次行程采样一致，19 次真人接触顺序一致且未重复，1244 次入队无重叠。Bowen Street 7715、10397 在第 31260 步互等至少 73 秒后丢失观测，等待断言失败。绘制和互等两项超标，保留原始失败日志。

**挂车弯道整队回放 · `2cc0aea`、`5d3abe3`**　提取第 27180 和 30480 步的近车。旧版正逆序各回放 3600 步，7715、10397 都前进 0 m，见 `w20-pair7715-before.log`。前者车身可沿原车道低速通过，牵引车先起步会把挂车带向轿车。现优先检查牵引车，整段路径受阻时再检查对向轿车，保留既有 0.45 m/s 限速、6 m 轨迹扫描和逐步净距。第一次修复在 3 辆车现场有效，在 4 辆车现场 10397 仍被 3539 阻挡，见 `w20-7715-replay1.log`。增加挂车尾部完整转弯扫描及后车原车道让行，后退上限为车长加 0.5 m 且最多 4.5 m。每步检查后方路径，玩家、车辆、路口、换道、信号、停车线和封路会阻止倒车，换区清除旧预约。测试见 `w20-{7715,3539}-red.log`。

用 `node "$QA/w20-7715-matrix.mjs" w20-d00dde4-cluster4-auto 7715` 轮换并反转更新顺序。3 车组 6 次都在 1077 步（17.95 秒）内全员各前进 12 m 以上。4 车组 8 次均在 2169 步（36.15 秒）内达到，3539 先后退 4.25 m，最终净前进 12.03 m；7715、10397、4318 分别前进 43.37、42.48、37.19 m。带 10 mm 余量检查无接触，重复路口事件 0。见 `w20-7715-all.log`。此前相邻路口、短途终点、浅角汇入的原坐标回放也通过。

`2cc0aea` 误带工作区在途 GT86 权重，已提交的车辆表没有对应车身，构建失败。用 `5d3abe3` 仅修正提交中的该行，工作区内容哈希保持一致。隔离导出 `5d3abe3` 后核对 72 种车型，重新运行上述组合回归 275 项及架构检查 54 项通过。见 `w20-2cc0aea-prepare.log`、`w20-5d3abe3-{regression,prepare}.log`。精简包首页 SHA-256 前 12 位 `8ae660b250aa`，先重跑聚集，再重聚、分散、弱网三组对照和四席弱网自动。

**聚集 · `5d3abe3`**　同机四席，最后 tick 72128。四席各 3157 次路口事件、22 次真人接触，顺序相同无重复，每位客机 393 个对齐样本。房主长帧 92 次，其中 91 次超过 250 ms，四席长帧均与主线程长任务重合，无四席共同长停顿。详细车峰值 64，晋升 1329 次，1331 次入队无重叠。上行和最高下行峰值 73.39/27.27 kB/s，积压最高 7535 字节，确认 P95 为 46.7/46.5/46.7 ms。房主堆首尾四分之一区间低点 642.74→837.95 MB，峰值 1232.99 MB。单车最长停车 168.03 秒。测量结束时 24226 与 25950 的互等仍未解除，观测下限 31 秒。第 54540 步的 16322/18448 另行固定窗口回放，正逆序均在 1309 步内各前进 12 m 以上。

**Aurora Terrace 右转 · `62a14f2`**　聚集第 70560 步，25950 距 The Terrace 终点只剩 1.43 m，路径未到路口 44538，无法参与路口排队。24226 转入同条街，两车原坐标重放 3600 步均无位移。扩展终点占用检查后，两车能通过，但加上跟车 23484，短途车后退约 0.55 m 后又抢先起步，七辆车回放仍卡住。见 `w20-24226-replay1.log`、`w20-aurora-end-red7.log` 和 `w20-aurora-restart-red.log`。现按右转出口、反向车道和实际车身轨迹预留空间，只有静止互等、后方路径安全时才允许短途车后退，最多 3 m。转弯车获准驶过后，短途车保持停车，直到车尾脱离。后方有玩家时禁止后退。

执行 `node "$QA/a24226-end.mjs" w20-5d3abe3-cluster4-auto 24226`，按七车循环换序、反向，共 14 次均在 371 步（6.18 秒）内让 24226 净前进超过 12 m，25950 到终点 0.4 m 内正常离场，零接触、零重复路口事件。见 `w20-aurora-end-replay2.log`。原挂车、相邻路口、短途终点和浅角汇入现场均再次通过。工作区组合回归 278 项、架构 56 项通过，见 `w20-aurora-{7715,l4,huia,bowen,green,arch}.log`。

**重聚 · `5d3abe3`**　十轮会合和分开，首次会合 39.37 秒，后续换区 8.88–14.62 秒。每次结束时，房主引用数在 [4] 和 [1,1,1,1] 间交替，三名客机各 [1]。最后 tick 72082，四端各 2680 次路口事件，接触 0，三名客机各 382 个行程样本一致。峰值 64 辆，晋升 2803 次，2805 次入队检查无重叠，接地错误 0。最长单车停驶 38.8 秒，队尾在 Bloomfield Terrace 等待真人车。Huia Place 的 2131、2638 互等 5 秒后随换区失去观测，原坐标固定窗口回放见 `w20-aurora-huia.log`。房主堆四个区间的中位数依次为 1133.6、1278.3、1243.2、1396.7 MB，首尾低点 762.40→1052.62 MB，峰值 1925.98 MB，系统新增换出 0。上行与最高下行峰值 21.39/12.20 kB/s，积压最高 8373 字节，无四端共同长停顿。

**尾段检查 · `d3af735`**　仅记录历次最大等待时长会漏报最后一分钟仍未驶离的较短等待。现在每秒按行程和实际位置记录仍然互等的车辆，和换区失去观测分别保存。旧日志无此字段，报告标空。见 `w20-active-red.log`、`w20-active-report-red.log`、`w20-active-green.log`，队列和压力报告 32 项通过。游戏与中继同 `62a14f2`，以 `d3af735` 快照进行七组测试。

**同版七组 · 聚集 · `d3af735.715aa22`**　首页 SHA-256 前 12 位 `108e9db68d94`。同机四席最终 tick 72059，实测 59.99968 Hz，累计差 0.38 步。四席各 2942 次路口事件和 19 次真人接触，三名客机各 387 个行程样本按发布步对齐。最长互等为 4621/10397 的 3 秒，末次互等清单为空，失去观测 0。最长单车停驶 171.95 秒，队尾在 The Terrace 的信号灯前。旧故障车组未在同一时段再次排队，原车组实测见上文。车辆峰值 64，晋升 1272 次，1274 次入队检查无重叠，接地和加载等待均为 0。房主堆前后四分之一区间低点 632.16→827.08 MB，峰值 1268.93 MB。上行及最高下行峰值 76.50/28.38 kB/s，超预算 0 秒，积压最高 7492 字节。输入确认 P95 49.1/49.2/49.4 ms。四席最长绘制间隔 336.4/335.4/338.2/329.2 ms，共同长停顿 0 次。房主 171 次长帧有 170 次与主线程长任务重合，162 次超过 250 ms。

**重聚 · `d3af735.715aa22`**　20 次换区用时 10.44–33.34 秒，最终 tick 72077，四席各 2673 次路口事件、零接触，三名客机各 381 个样本一致。每次引用数核验通过。峰值 64 辆，晋升 2928 次，2930 次入队无重叠，接地和等待加载为零。房主堆首尾区间低点 704.42→966.99 MB，峰值 1853.63 MB。上行及最高下行峰值 19.28/11.34 kB/s，积压最高 8376 字节。最后一秒无互等，但第三次分开后发生的 43 秒互等经独立复测未能恢复。

**Park Road 与 Memorial Square · `539a3bd`**　`d3af735` 重聚第 21900 步，10211 直行轿车和 16869 左转巴士在路口 186495 互等。第 24180 步观测下限 43 秒，换区时失去两车。按 `park.json` 原坐标固定窗口，正逆序各回放 3600 步均无位移，见 `w20-park-before.log`。两车中心已越过交点，巴士车尾仍会扫过直行车道，任一辆直接前进都会相撞。现在沿长车转弯路径和直行车驶离交点后的车道检查车身，直到双方通过全部重叠区。两车已卡住时，仅允许车身仍跨在同一无控制路口的直行轿车在原车道慢退，车身中心必须始终在已通过节点的下游。退路上有玩家、另一节点、信号、停车线、封路、换道或巴士停站等均不退，检查逐步进行。

单测首次失败见 `w20-park-red.log`、`w20-park-approach-red.log`。两车分别从距现场 1、3、5、7、9、11、13 m 出发，各取 1、3、6 m/s，正逆序合计 882 次。只处理静止车仍有 310 次失败，加入提前等待后 85 次，延长到实际车尾离开后全部通过，见 `w20-park-range{1,2,4}.log`。执行 `node "$QA/park-matrix.mjs" w20-d3af735-reunion4-auto 10211`，含 15791 摩托和 12332 皮卡循环换序及反向 8 次，均在 737 步（12.28 秒）内四车各净前进 12 m 以上。轿车慢退 1.25 m 后净前进 31.60 m，巴士前进 44.63 m，按 35 mm 余量检测，零接触、零重复过路口。见 `w20-park-matrix-final.log`。此前挂车、相邻路口、短途终点和浅角汇入的回放通过，工作区组合回归 284 项、架构 56 项，见 `w20-park-{green,arch}.log`。

**四席繁忙雨夜分散 · `539a3bd.d64e6e8`**　首页 SHA-256 前 12 位 `df2b2b306e19`。A/D/G/H 四个独立窗口各一个引用。四席最后 tick 72041，2029 次路口事件、0 次接触，三名客机各 399 个样本与同一发布步的行程集合一致。峰值 64 辆，晋升 2536 次，入队检查 2536 次，无重叠、互等、离地或等待加载。房主堆首尾四分之一区间低点 742.85→1105.79 MB，峰值 1378.88 MB。上行及最高下行峰值 20.20/10.71 kB/s，超预算 0 秒。积压最大 2092 字节，客机输入确认 P95 45.8/45.3/45.8 ms。无四端共同长停顿。Bloomfield Terrace 的 424 等候停放的第 2 席 1174.73 秒，坐标 x=176370.3395、z=−29774.9299，保留作 W22 的上游出口验证。

**同版慢读复测**　`node --test tests/room-slow-reader.mjs`，暂停本机代理读取约 18 秒，另外两名客机各 180 次输入确认，P95 15.36 ms。慢读席收到 423 帧，原始发送 2701 帧，恢复到 tick 2700。6 次路口事件顺序一致，无拒收。独立中继复测与分散组有约 18 秒重合，见 `w20-539a3bd-slow.log`。另提交 `8936e74` 加入 `GROUP=reset` 场景，按每席独立的复位代号检查漏发、重复和误复位。队列与报告单测 33 项通过，见 `w20-reset-{red,green2}.log`。

**四席弱网同版复测**　`w20-539a3bd-weak4-light` 共 1202.014 秒，四个独立 Chromium 窗口最终 72133 tick、平均 59.999 Hz。房主模拟步 P95 7.1 ms，超 12 ms 累计 0.15 秒；绘制 P95 为 29.2/28.0/28.2/28.3 ms，超 33 ms 为 40.63/28.83/25.72/24.23 秒，四页共同超过 100 ms 的停顿为 0。房主上行及最高客机下行峰值 58.73/21.73 kB/s，预算超时均为 0；峰值 64 辆，1487 次入队检查无重叠，接地与玩家接触为 0。三名客机行程采样匹配 398/398/398，路口事件为 4089/4089/4071/4089。模拟 5 秒断线后在 9048.6 ms 确认恢复，基线 1→2，断线内漏收的 18 次路口事件未在恢复后重复；其后 374 个样本持续对齐。堆内存首尾四分位低点 642.60→777.20 MB，峰值 1293.90 MB。测试为同机四个独立窗口，不代表四台独立设备。

**同节点长车互等修复 · `b4e0b93`**　W20 双席轻流量长测在 `w20-539a3bd-weak2-light` 末尾发现 14438 号 Bowen Street 长车与 15264 号 The Terrace 转弯车在 69360 tick 后同时停住，连续 51 秒没有位移。保存现场 `w20-weak2-light-cycle5.json`，原版 `node "$QA/w20-queue-replay.mjs" w20-539a3bd-weak2-light 14438` 的正逆序 3600 步均未通过。根因是两车的物理步安全接触检查先于路口让行仲裁，双方在同一节点附近每次下一步都被回退，普通队列释放无法介入。`resolveSharedNodeDeadlock` 只在同节点、双方稳停、长车与短车组合且 `canBackTo` 通过时让短车沿原车道退 1 m，暂留长车一拍，下一步恢复普通仲裁。正逆更新顺序回放均在 490 步（8.17 秒）内让两车各前进超过 12 m，零车身接触、零重复路口事件。新增 `traffic-yield.test.mjs` 回归断言，相关 36 项让行测试及 56 项架构测试通过。

**拖挂车同节点互等复测修复 · `0a61ef8`**　旧候选 `w20-539a3bd-weak2-auto` 另在 16902 号 The Terrace 拖挂车与 18436 号转弯厢式车处出现 318 秒未解除等待，现场分别在 53220 和 56520 tick 保存。原版 `node "$QA/w20-queue-replay.mjs" w20-539a3bd-weak2-auto 16902` 的正逆序回放均 3600 步不动。拖挂车的车头长度小于普通长车阈值，原修复未纳入，且短车后退方向会靠近拖挂车尾。现在识别 `trailer` 或 `rearLength` 的长车，逐步探测短车沿原路线向前 0.5–2 m 的完整车身安全空间，只在探测通过时让短车前进清空，再交回普通让行。修复版同一现场正逆序均在 405 步（6.75 秒）内两车各前进超过 12 m，零接触、零重复路口事件。

**同节点让行安全复核 · 2026-12-19**　撤销 `98ca8bc` 以前同节点修复的最终验收资格。复核发现，接触检查中的放行分支可能跳过最终车身保护，持久保存的前进目标也可能覆盖信号、封路和停站。原新增测试把 Bowen 转弯车和直行车的车型对调，且正逆序复用了对象，不能验证原故障。现改为已保存的真实路线，在双方停稳、同一无控制节点、长直车与普通转弯车、35 mm 净距下预检挪车及长车通过的完整轨迹。短车只沿原车道慢退或慢进，长车通过期间短车保持静止。每步重新计算控制点及其他车辆约束，保留最终车身保护。路径替换、同伴离场、驶动、碰撞、超时或离开详细窗口均清除预约。

`tests/traffic-node-space.test.mjs` 与 `tests/fixtures/shared-node-queues.json` 保存两个真实反例，旧 `539a3bd` 正逆序均 3600 步不动，新版各车净行驶超过 12 m。完整近车回放 Bowen 6 车为 1095 步（18.25 秒），The Terrace 6/8 车均为 1217 步（20.28 秒），零接触、零重复过路口。逐步 35 mm 净距测试另覆盖红灯、封路、停站、突然驶入的玩家、路径替换、移除同伴、碰撞及更新顺序。相关 54 项测试、全组合 297 项和架构 56 项通过，证据在 `/tmp/wellington-w00-20261219/shared-node-audit/`。旧候选长测保留为对照，新快照须重跑长测。


**同节点进场矩阵续验 · 2026-12-19**　`75b15f5` 的生产代码保持不变。新增合法上游进场矩阵，Bowen 长车在前后两个路口的合法晋升区间内取 3 个起点，短车取 3 个起点，双方初速各取 0、2、5 m/s，并反转更新顺序。The Terrace 同样取 162 组，共 324 组，所有车辆均驶到共享节点之后至少「车尾长度 + 3 m」，全程按 35 mm 净距检查无接触。初始位置显式检查生产晋升禁区，不能只验证净前进 12 m。首次矩阵误将 Bowen 长车放在上一个节点的晋升禁区内，修正测试起点后 14 项单测通过，见 `shared-node-audit/upstream-matrix{,2}.log`。

另保留 `shared-node-audit/matrix{,2}.log` 的扰动诊断。426 个无初始接触的组合中，24 个 The Terrace 组合将双方直接放入路口深处，仍无法在现有安全挪车范围内通过。没有修改碰撞阈值或扩大生产挪车权限。此结果与合法上游进场矩阵分别报告，后续真实长测若自然出现同类姿态须继续修复，不能据此宣称所有路口姿态均已解决。

**Huia Place 回程让行 · 2026-12-19**　候选 `75b15f5.6ffd2048`，首页 SHA-256 前 12 位 `9e2db8c2fd46`。同机八组各超过 1200 秒，分散、重聚、聚集及四组弱网通过。连续复位四席各确认 20 次，但第 3960 步保存的 2131 与 2638 互等持续到测量结束，共 1142 秒，整套未通过。新采集器记录了完整路径、变道、控制点和真人。短车 2131 绕街区一圈，在 37.30 m 前已通过 123415，距终点仅 3.042 m，车身已经离开原路口。旧逻辑因完整路径中曾有同一节点而跳过短途终点预约，截取前后路段的回放恰好丢失了该节点。

修正 `reserveShortArrival`，只有仍占用路口或尚未抵达的同名节点阻止短途预约。保留对倒车距离、车道、玩家、控制点和完整车身的检查。原始 3960 步两车和 7260 步三车现场正逆及轮换共 8 次，修复前 3600 步零位移。修复后短车慢退 1.708 m，第 639 步到终点 0.4 m 内，双车和三车组分别 639、768 步完成，35 mm 余量下无接触、无重复过路口。见 `/tmp/wellington-w00-20261219/huia-audit/` 下 `red-loop.log`、`replay-{red,green}.log` 和 `regression.log`。组合回归 294 项及架构检查通过。压力报告现要求连续复位与其他七组同一版本，报告单测 25 项通过。仍须复跑浏览器。

**队列回放工具复核 · 2026-12-19**　执行 `node tests/fixtures/replay-queue.mjs "$QA/w20-75b15f5-reset4-auto/pressure.json" 2131`，对每个现场重新恢复对象并正逆序执行，观察目标车的实际净前进或抵达终点 0.4 m 内，逐步核对车身与路口事件。工具以采样时的玩家位置为静止障碍，只用于定位，不能取代真实网页联机长测。Huia 两次采集均无信号灯，四次回放各 639 步到站。

另在旧弱网组发现，路网中的信号灯头保存在 Set 内，原采集器转 JSON 后丢成空对象。此类旧现场拒绝回放，避免把受控路口当作无信号路口。新版将灯头展开，并区分同一道路编号的不同路层对象。队列、报告与采集器单测 36 项通过。浏览器测试游戏与中继仍使用 `761b043`，第一组连续复位结束后启动的其余七组只更新测试采集器。此前 `75b15f5` 的弱网网页实测速率与路口计数仍有效。

对 `761b043` 另执行 `node --test tests/room-slow-reader.mjs`。一席暂停读取 18 秒，另外两席各 180 次输入，确认 P95 13.78 ms。慢读席收到 422 帧，恢复至 tick 2700，6 次路口事件有序、零拒收。Bowen 与 The Terrace 合法上游出发、真人临时占位 8 秒后撤离，1728 组中排除 18 组已有接触的起点，1710 组均无接触并完整通过。见 `huia-audit/{slow.log,approach.mjs,approach.json}`。不计作对路口内直接摆放的 24 组失败姿态的修复。

**连续复位原种子复测 · `761b043.435a143`**　候选包含先前合入的普锐斯车系更新 `88096c1`，首页 SHA-256 前 12 位 `ed9dfbfc06c9`。A/D/G/E 位置，种子 3604040467，四席各 20 次复位均确认，最慢一次 3.28 秒（按约 3 秒间隔采样）。原 2131 再次让行 2638，最后一次等待在 3612 步样本，短车和长车最后出现分别为 3795、4155 步。整组 1200.26 秒没有持续静止互等或失去观测的等待环。四席最终 tick 72031，路口事件各 3176 次，三位客机各 399 次身份采样对齐，2582 次入场检查无重叠，离地和加载等待均为零。最长单车停驶 533.33 秒，在 Bloomfield Terrace 的排队车辆 9115，过程中队首先有停放的真人席 2、后有停车线。W22 另核实绕行机会。原始输出 `/tmp/wellington-w00-20261219/w20-761b043-reset4-auto/`，同机 Chromium 四页面。

**Bowen Street 让行线与拖挂让行 · 2026-12-19**　同一候选 `761b043` 的四席轻流量弱网组在 67020、70320 步记录到 12733 号直行拖挂车与 13738 号右侧支路转弯车互等，最终持续 90 秒。`node tests/fixtures/replay-queue.mjs "$QA/w20-761b043-weak4-light/pressure.json" 12733` 在修改前两次现场正逆序均 3600 步零位移。支路车头已越过让行标线，车尾仍跨线。旧逻辑只考虑路口几何停车位置，且让行线导致退让检查拒绝任何移动。

现按合流共用出口的真实让行线提前等候。对于已停稳、即将共用同一出口且车尾仍跨让行线的车辆，仅允许短车沿原车道尝试退 0.25 或 0.5 m。车身中心和车尾各自保持在标线原侧，保留整段扫掠、每一步控制和最终车身检查。停车牌、另一标线、其他出口、封路、信号、停站、后方真人均有反例。采集器按原标线对象恢复预约。

原始两次回放均在 1795 步内两车各净前进 12 m。6 车和 7 车邻域轮换正逆序共 26 次，短车退 0.25 m，1864 步后两车均净前进 17 m。另含 Stout Street 三车组 6 次，1103 步完成。逐步检查 35 mm 余量，无接触或重复路口事件。上游进场及真人占道 8 秒的 1080 组最初有 4 组未能离开，提前按标线等候后全部通过，最长 1848 步，无需倒车。组合回归 299 项，架构检查通过，追加退让中途控制变化后运行 `node --test tests/traffic-node-space.test.mjs tests/traffic-scene.test.mjs` 共 21 项通过。日志位于 `/tmp/wellington-w00-20261219/bowen12733/`，含 `unit-red.log`、`approach-red.log`、`matrix-{first,second}.json`、`rotate-final.log` 与 `replay-final.log`。旧候选不通过，修复版重新进行整套网页测试。

**Aurora Terrace 终点排队 · 2026-12-19**　`a593293.55a5f85c` 在 Chromium 同机四席轻车流弱网组 1200.945 秒、59.9986 Hz，房主步时 P95 为 7.1 ms，各席绘制 28.9/28.4/28.7/28.6 ms，无互等、入场重叠或失去观测。第 3 席断线后 9047 ms 确认重连，漏收 18 次路口事件，恢复后 366 个样本对齐。行程分配已有变化，未再次观察到 12733 与 13738，以上一条的原场景回放验证该车对。此版慢读 18 秒合并至 422 帧，另两席确认 P95 12.91 ms，6 次事件有序。隔离快照组合回归 300 项、架构 55 项。

同版四席自动车流弱网组在 Aurora Terrace 出口 44538 互等 464 秒。距终点 1 米的 14087 号摩托车已经让出转弯扫掠范围，16311 号轿车仍把它当作前车。后续右转车辆在尚未进入路口时重复申请让行，最长等候链达 7 辆。运行 `node tests/fixtures/replay-queue.mjs "$QA/w20-a593293-weak4-auto/pressure.json" 14087`，8 个完整现场各正逆序 3600 步，修复前均未通过。只处理首车时有后车的 14 次仍未通过。现由已在路口的首车逐段核实完整转弯空间，下一步仅排除已停稳的同伴投影，维持车身及控制检查。路口外后车等候，先让短途车正常到达。

修正后原队列 16 次回放在 395–948 步内完成。最早 6 车、最后 13 车两次现场各自轮换和反序共 38 次，摩托车在 395 步到达，其余所有近车分别在 779、1992 步内各净前进超过 12 m，35 mm 余量下无车身接触、无重复路口事件。另取 4 种车型和不同速度距离做 1152 组测试。首次错误地在替换车型后复用原路径对象，扫掠缓存仍对应原车，出现 196 次失败。为各次独立行程创建各自节点后全部通过，最长 913 步。信号、封路、玩家和移动同伴的反例均通过。组合回归 302 项，调整退让与通过的互斥条件后补测让行与预约 57 项、原队列 16 次。记录位于 `/tmp/wellington-w00-20261219/queue14087/` 中的 `red.log`、`green1.log`、`final-replay.log`、`rotate.log`、`matrix{1,2}.json`、`regression.log`。本版整套网页复测待执行。

**同路并排转弯 · 2026-12-19**　`4a90dfe.8cf8e89f` 四席自动车流弱网运行 20 分钟通过，房主步时 P95 8.7 ms，四席绘制 P95 27.7/26.8/26.6/27.0 ms，1474 次入场无重叠，断线席 9046 ms 确认恢复后 369 个样本持续对齐；最长互等 10 秒，原场景正逆序各 864 步均净前进 12 m。上一版 14087 和 16311 未在本轮详细车集合中出现，旧现场以固定回放核验。

四席聚集组种子 1296732051，1917 与 2374 从 Bowen Street 同向两车道汇入 Lambton Quay 一条车道，原逻辑排除了同一路段的合流。第 14100 与 17400 步现场正逆序 3600 步零位移，网页持续互等 971 秒，整套失败。现由 `parallelTurns` 和 `reserveParallelTurn` 核实同一路段、同方向、不同车道、同一转向和出口，已进场的前车优先。已卡住时前车中心须已通过节点，后车尚未通过且车道清空，沿原车道最多慢退 0.5 m，每步仍查信号、封路、站点和车身。保留 `tests/fixtures/parallel-turn-queue.json` 与 `tests/traffic-node-space.test.mjs`。运行 `node tests/fixtures/replay-queue.mjs "$QA/w20-4a90dfe-cluster4-auto/pressure.json" 1917`，4 次均在 776 步内各净前进 12 m。完整 3 车与 8 车邻域轮换正逆序 22 次，分别 942、2049 步后全部净前进 12 m，零接触及重复路口事件，35 mm 保护不变。

原版 648 组进场中，以 2800 步截断时 80 组未完成，其中 72 组仍在等前一路口信号放行后的队列。延长观察到 6000 步，原版余 8 组无进展。修复版含同样的 648 组及 1296 组临时占道，1944 组全部通过，最长 3199 步，均未倒车。组合回归 305 项通过。记录位于 `/tmp/wellington-w00-20261219/queue1917/` 下的 `red.log`、`unit-red.log`、`approach-red-full.json`、`approach2.json`、`rotate.log`、`regression.log`。当前工作树已有其他车型提交，下一轮必须从新提交的隔离快照取包。

**聚集组绘制预算 · 2026-12-19**　`afd0058.e24e91fc` 同机 4 窗口 900×600、低画质，原 1917、2374 末次出现于 tick 14610 和 14155，未形成持续等待。四端各 23 次接触、3187 次路口事件，1322 次入场无重叠。另一次 9 秒等待，回放 54960 步正逆序在 919 步内两车各前进超过 12 m。整组实测 1202.28 秒，模拟 59.999 Hz，房主步时 P95 8.9 ms，上下行均值最高 56.77/21.10 kB/s。绘制 P95 为 35.9/34.5/34.5/35.1 ms，超 33 ms，房主超限累计 223.16 秒，四页同时停顿超过 100 ms 为 0。此组通过同步和路口验收，未达到四席绘制目标。独立快照回归 305 项、架构 57 项，8 组既往队列的 36 次回放均通过，慢读 18 秒合并至 423 帧，两席输入确认 P95 13.68 ms，6 次事件有序。

按总体计划 §6.1 同路线调整密度及人数做对照。扩展 `tests/room-pressure-web.mjs` 的 `GROUP=cluster`，允许 `PRESSURE_TRAFFIC=light` 和 `PRESSURE_SEATS=2`。两席没有后两辆延迟制动车，仍逐次比对接触、路口事件与车辆集合。八组套件仍要求原四席自动车流，诊断结果不替代它。报告、队列监测和采集器单测 37 项通过。见 `/tmp/wellington-w00-20261219/cluster-budget/`。

## 计划收尾复测（2026-12-20）

### W20 交通死锁修复

已修复同节点长车、拖挂车、合流让行和互相跟随车辆的死锁恢复。长车只有在车头接近路口实体范围时才可取得路口优先级，避免扫掠止线提前放行。互相引用且等待超过 12 秒时，稳定 ID 较大的车辆仅在 `canBackTo` 通过时尝试退让 0.5 m，下一步重新评估低 ID 车辆。长车转弯与短车直行的共享节点预约仍逐步检查扫掠、净距、信号、封路、停车线、换道、站点、玩家和其他车辆。

新增回归场景 `tests/fixtures/bolton-opposing-stall.json`、`tests/fixtures/wellington-rigid-turn.json.gz`、`tests/fixtures/wellington-bowen-merge.json.gz`，以及 `tests/traffic-bolton-queue.test.mjs`、`tests/traffic-wellington-rigid-turn.test.mjs`、`tests/traffic-wellington-merge-deadlock.test.mjs`。`node --test tests/traffic*.test.mjs` 共 93 项通过，`node tests/architecture.js` 共 61 项通过。此轮只验证了所列的入口和排队现场。固定种子 `1296732051` 的四席轻流量网页长测在末段仍有互等，见下方复查。独立设备长测尚未验证。

### W21 早期本机预检，尚未验收

合并前本机 `npm test`、`npm run test:race`、`npm run test:net` 和 `npm run build:zcode` 全部通过。中继协议和双引擎台架通过。Zcode 包包含 `data/nz-wellington.gz` 与 `nav-index.json`，展开 180,334,173 字节，压缩包 169,567,028 字节。真实三站互跳、HTTPS/WSS、外网中继和独立设备尚未验证。

### W22–W24 状态

W22 的事故封路、导航重算已有单测基础，预检时还没有把新的每步重估队列接入交通运行路径，不能标记完成。W23 的远景底图、道路窗口和投递已有单测基础，没有完成 390 m 远景 NPC 真实驾驶验收。W24 的道路挑战入口和社会车流竞速验收尚未实现。基础道路房候选不依赖 W24。

### W22 重估队列接入 · 2026-12-20

- 新增 `traffic-reestimate.mjs`，按事故标识去重，限制队列容量，按每步预算消费，并对同一事故设置冷却时间。
- `traffic.mjs` 在车流运行时遇到封闭路段会排入重估队列，每步最多处理 4 个搜索。只有找到合法替代路径才替换行程，失败保持停车并等待冷却后重试，避免解除封路后反复掉头。
- `tests/traffic-reestimate.test.mjs` 覆盖重复触发、预算、容量、冷却和无替代路线。与 `tests/traffic-trips.test.mjs` 合计 9 项通过。
- 当前状态为进行中。尚未完成真实网页事故注入、长路段预算压力和玩家堵路现场复测。W23、W24 继续依赖本卡的完整实驶验收。

### W21 候选快照回归与跨站进度 · 2026-12-20

- 已提交的功能为 `42912fc`，包括干净目录的三站构建附件与运行中暂停新建道路房。W21 整卡仍待验收。
- 候选回归日志位于 `/tmp/wellington-w00-20261219/closeout/w21/`。`npm-test-42912fc.log` 记录全套检查通过，含 843 项通过、1 项跳过，架构检查 61 项通过。校验器另提示 25 项基线条目在容差内存在差异，尚未更新基线。`race-42912fc.log` 记录多帧率碰撞与三台 AI 完赛通过。
- `net-42912fc.log` 记录协议与双引擎台架通过，模拟 210 秒，墙钟约 70 秒，贴合 P95 4.42 m。外层 zsh 使用只读变量名 `status` 导致命令包装非零退出，不能把包装退出码作为测试通过证据，此处依据台架最终输出记录。
- 同一候选构建的 Wellington ZIP 为 169620849 字节，展开 180400165 字节。三站首页、清单、图标和地图附件已完成本机 HTTP 预检，未公开发布。
- 新增跨站浏览器测试仍未提交。Chromium 161.0.8219.4 下，主站建 Goldenport 房、陈旧版本拒绝、刷新后重新加入及日本站显示切站链接已运行通过前置断言。`sites-final.log` 最终在日本站点击链接返回主站后的入房断言超时。道路房场景尚未执行，不能据此判断道路房入口有故障。
- 本机端口对应主站 8138、日本站 8139、新西兰站 8137。日本候选只提供东京、大阪漫游卡与禁止建房的后备赛道，因此陈旧版本场景改在主站创建赛道房。此前关于大厅显隐、NZ 场景缺失和模块变量不可访问的根因推断均未证实。
- 后续继续修正跨站测试并验证实际入房，再完成 HTTPS/WSS、精简包 A–I 与其余 W21 验收。独立设备、公网与公开部署均未验证。W22–W24 尚未完成。


### W20 同向挂车与汇合倒退复查 · 2026-12-20

- **反例**　`localfix2-cluster4-light` 在 1,202 秒内实测 59.987 Hz，四端最终 72127 步、各 3,795 次路口事件和 17 次接触，模拟步 P95 为 11.9 ms，绘制 P95 为 30.5/28.7/28.6/28.8 ms。第 57960、61260 步，13195 的半挂车右转扫入 14199 所在的直行车道。末次观测已互等 241 秒。自动车流旧现场 `control-afd0058-cluster4-auto` 的 8845/9314 则卡在 Bowen Street 同向弯道，互等 285 秒。分别运行 `node tests/fixtures/replay-queue.mjs "$QA/<组名>/pressure.json" <车号>`，原地正逆序回放各 3600 步都无法依靠纵向移动安全解开。
- **修正**　`5a35571` 的 `traffic-control.mjs` 在进场前按拖挂铰接姿态计算同向直行车道的占用范围。路口间的弯道比较两条车道的完整车身轨迹，车速下降时保持原有让行顺序。合流车 10520 和 12170 使用固定的 0.25 或 0.5 m 目标，先确认前车有 9 m 出口，再按步复核退路。旧目标逐步后移，玩家停在出口时后车仍会退，已加反例。没有放宽停车线、控制点和最终车身检查。
- **验证**　`node --test tests/traffic-trailer-sweep.test.mjs tests/traffic-wellington-merge-deadlock.test.mjs`。Featherston Street 起点回移 27/30/32 m 和 18/26/32 m，双方各取 0/3/7 m/s、正逆更新顺序。旧逻辑 162 组有 124 组未通过，修复后全部越过节点 12 m。Bowen Street 双方各回移 14/18/22/26/30 m，同样组合 450 组，未通过数从 112 降至 0。逐步检查 35 mm 净距。这两组证明可以预防进场互锁，未声称能从已经夹死的姿态越过信号或后车脱困。
- **同机复核**　组合回归 301 项、架构 61 项通过。`node --test tests/room-slow-reader.mjs` 在一席暂停读取 18 秒时其余两席正常，输入确认 P95 16.56 ms，2701 帧合并为 423 帧，恢复至 2700 步，6 次事件有序，拒收 0。日志位于 `/tmp/wellington-w00-20261219/closeout/` 的 `matrix-red.log`、`matrix4.log`、`bend-red.log`、`bend4-matrix.log`、`merge-red.log`、`612.log`、`traffic2.log`、`arch2.log`、`slow.log`。试验精简包首页 SHA-256 前 12 位 `20df00aa72c2`，构建号 `5a35571.d919bcf7`。四席仍限本机显式打开。
- **合并回归**　车辆分支将法线函数改名后，NA 弧形风挡仍调旧名，组装车辆抛出 `ReferenceError`。`d240b1f` 统一调用 `carSurfaceNormals`。含本地在途车辆的车灯、尺寸、窗面检查共 132 项通过，只提交风挡修复。候选包另按已提交快照验证。

### W20 Stout Street 与 Barnard Street 回放 · 2026-12-20

限制合流退让后，Stout Street 的 7050 与 7110 仍会互相当作前车。Barnard Street 另有刚性卡车 35523 和对向车 39589 在无路口弯道相遇，原重聚记录中互等 32 秒后离开观测范围。两处分别保存为 `tests/fixtures/stout-turn.json.gz` 与 `barnard-bend.json.gz`。先复现，再检查两车保持正向时能否通过。只有整段出口及退路都安全才允许小车倒退。对向弯道限 2 m，浅角汇合限 0.5 m。即使已经开始退让，任一侧临时封路也立即停下。

`node --test tests/traffic-stalled-pairs.test.mjs` 正逆序都通过。Stout 两车不倒退，依次经过 44477 号节点且各只计一次，Barnard 两车均净前进超过 16 m。全程保留 35 mm 净距。玩家占位、停车牌、起步前封路和中途封路均已验证。初次组合回归 304 项、架构 61 项通过，补入中途封路后专项 32 项通过。现场重放检查 38 个记录正逆序共 76 次，剩余 12 次来自三对早已夹死的旧现场，按上游进场和同种子网页复测判定。见 `/tmp/wellington-w00-20261219/closeout/{pairs-red.log,pairs-regression.log,pairs3.log,replays-bend2.log}`。

### W20 跨路段的让行与帧时复查 · 2026-12-20

- **原反例**　The Terrace 3641 号刚性卡车左转，Bowen Street 4400 号轿车直行。原测试保留了直行车 30 秒的等候优先权。去掉已等候的时间并调整距离和速度后，288 组中有 72 组在 90 秒内都未通过。该车道在路口前约 8 m 更换道路编号，扫掠计算提前截断，把不安全的 8.5 m 当成足够的停车距离。
- **处理**　`turnSweep` 继续检查同向、同车道、同路层的直行段，遇到其他路口、环岛、转向、换道或层级变化仍停止。此处受保护距离变为 13.75 m。卡车和其后队列回移 10/14/18/22 m，直行车回移 0/5/10/15 m，两车初速分别 0/3/6 m/s，正逆序更新。修正后 288 组均经过路口且各驶离节点 12 m，最慢 1711 步，没有车身接触或重复计数。保留 12 个组合及原有两次带等待历史的场景，执行 `node --test tests/traffic-wellington-rigid-turn.test.mjs`。日志位于 `/tmp/wellington-w00-20261219/closeout/` 的 `rigid-matrix{,2}.log` 和 `split-red.log`。
- **网页对照**　`5a35571.d919bcf7` 轻车流四席同机 1202.943 秒，59.9987 Hz，四端最终 72190 步、各 4037 次路口事件和 23 次接触。1405 次入场无重叠，最长互等 0 秒，房主模拟步 P95 7.5 ms，绘制 34.1/31.9/32.1/32.6 ms，房主超限合计 141.19 秒，未达标。见 `p1-cluster4-light/summary.json`。下一轮对照中 Stout 7050/7110 有过 19 秒的互等，原现场 27540 步起正逆序回放均在 1176 步后分别前进 20.19 和 12.04 m。
- **性能与一致性**　`82f6768` 二分定位下一段，保留恰好位于终点的封路检查。长度 1024 段的双车单步测试从 6966 次读段尾降至不足 100 次，见 `tests/traffic-look-ahead.test.mjs`。浏览器采样显示 `contactHeight` 占房主线程样本 23.8%。`865c1d6` 的首版延后查询未覆盖每个新西兰窗口都有 Makara 步道的情况。修正后 `49063a6` 在桥面、桥下、两侧分别与完整计算对比，1029 次中 705 次需搜索地形，324 个桥面点最大误差 4.77 mm，桥下各点保持在桥下。另将 A–I 共 117453 次接地查询与 `82f6768` 原函数同时运行，含隧道、高架和地表，结果逐点相同，地形查询减少 26720 次。见 `profile1/host-profile.json`、`wheels-park-red.log`、`park-deck/`、`park-layers/layers.json`。静态服务唯一 404 为浏览器自动请求的 favicon。候选压力另按同一快照整套重测。

### W20 Bowen Street 同向左转与直行互等 · 2026-12-20

- **原反例**　四席轻车流对照包 `865c1d6` 运行 1201 秒，1229 次入场没有重叠。52114 号节点处，左转车 8987 离节点仅 0.10 m，邻道直行车 11292 离节点 10.78 m。两车互等 399 秒，压测失败。另有并行诊断，该组不作帧时验收。第 48360 和 51660 步的现场在 `447636c` 下正逆序回放各 3600 步均无位移，包含后续到场的公交车。
- **处理**　保留原路口、同向不同车道、已停稳且互等、无信号和控制限制的条件。先检查直行车不动时能否通过，再按 0.25 m 检查固定退让目标，最多 0.5 m。扫过整个出口和退路，逐步复核控制线、封路与车身。原现场只需退 0.25 m。两个现场正逆序各 749 步后两车分别净前进 28.85 和 12.07 m。
- **验证**　`node --test tests/traffic-stalled-pairs.test.mjs` 先复现四车停滞，修正后 7 项通过。含原等候时间、清空等候时间、后方玩家、停车线、起步前封路与中途封路。队列分别回移 0/4/8/12/16 m，两车初速分别 0/3/6 m/s，正逆序共 450 组，均越过节点 12 m，最慢 1840 步，无重复计数，逐步保持 35 mm 净距。见 `/tmp/wellington-w00-20261219/closeout/` 的 `p2-cluster4-light/`、`p2-replay-8987{,-fix}.log`、`adj-red.log`、`adj-green2.log`、`adj-matrix.mjs` 和 `adj-matrix.log`。
- **先行检查**　`447636c` 的三组固定位置各 72000 步，入场 1356/1354/1130 次，重叠均为 0。最长互等 0/0/26 秒，第三组两车随后离开观测区。组合回归 334 项通过。慢读 18 秒，2701 帧合并到 422 帧，6 事件、0 拒绝，正常席确认 P95 16.35 ms。两席 A+D 与 A+G 在模拟往返 40/120/250 ms 下通过，120 ms 的位置修正 P95 分别 0.053 和 0.356 m。中途加入由两席观望转四席驾驶，替换离开的席位后各端在 171 步一致。见 `fixed-447636c-*/queues.json`、`p3-regression.log`、`p3-slow.log`、`preliminary*.log`。这些检查不能替代完整压力。

### W20 同版网页复核 · 2026-12-20

`711edc7.43839484`，精简包首页 SHA-256 前 12 位 `8036ee207da8`。从提交快照打包，架构检查通过，交通、路面、网络、压力报告及 Makara 等组合回归 337/337。Apple M4，Chromium 160.0.8195.19，ANGLE Metal，低画质 900×600，同机独立上下文，环回地址中继。依次运行，每组至少 1200 秒，每步按实际耗时记录，不跳绘制。日志在 `/tmp/wellington-w00-20261219/closeout/` 的 `verified-711edc7.log`、`p3.log` 和 `p3-<组名>/{browser,pressure,summary}.json`。

| 组别 | 秒 / Hz | 房主步 P95 / 超 12 ms 累计秒 | 各端绘制 P95（ms） | 超 33 ms 累计秒 | 房主上行 / 最高客机下行（kB/s） | 入场次数 / 最长互等秒 |
|---|---|---|---|---|---|---|
| cluster4-light | 1202.866 / 59.9992 | 3.5 / 0.02 | 30.9/29.4/29.9/29.1 | 70.41/39.23/58.11/27.09 | 50.75 / 19.13 | 1350 / 0 |
| cluster4-auto | 1201.776 / 59.9987 | 3.8 / 0.02 | 32.1/31.6/31.9/31.7 | 108.67/102.03/100.61/98.13 | 58.2 / 21.57 | 1104 / 0 |
| weak2-auto | 1202.931 / 59.9993 | 3.5 / 0.02 | 19/18.2 | 0/0.05 | 19.92 / 19.86 | 1141 / 0 |
| weak2-light | 1202.885 / 59.9991 | 3.1 / 0.01 | 18.7/18.2 | 0/0 | 17.91 / 17.85 | 1328 / 0 |
| weak4-auto | 1202.416 / 59.9992 | 4 / 0.02 | 30.4/29.7/30.2/29.6 | 66.71/55.67/62.56/39.07 | 57.7 / 21.47 | 1195 / 0 |
| weak4-light | 1201.217 / 59.9992 | 3.3 / 0.02 | 29.7/29.2/29.2/29.2 | 53.21/42.21/42.33/46.23 | 48.69 / 18.43 | 1390 / 0 |
| reunion4-auto | 1202.168 / 59.9983 | 4.5 / 1.72 | 19.6/18.4/18.3/18.3 | 4.18/1.11/1.26/0.81 | 14.71 / 8 | 3048 / 0 |
| reset4-auto | 1201.825 / 59.9988 | 5.3 / 0.03 | 20.9/18.2/18.2/18.2 | 0.44/0/0/0 | 16.9 / 8.92 | 2235 / 1 |
| spread4-busy | 1201.634 / 59.9991 | 5.4 / 0.02 | 21.1/18.2/18.2/18.2 | 1.12/0.05/0/0.03 | 16.7 / 8.6 | 2584 / 0 |

- **同街**　种子 1296732051。轻车流、自动车流最终各端一致，分别为 72183/72118 步，3722/2619 次路口事件，18/12 次接触，客机各对齐 400/395 个样本。自动组最长单车停车 338 秒，队首为 The Terrace 的信号灯，队列随后消散。轻车流组中 8987 离开详细模拟时 11292 未同时出现，原故障车对另用现场回放核验。
- **弱网**　种子 1174824705。按表中双席自动、双席轻车流、四席自动、四席轻车流的顺序，断开 5 秒后从断线到恢复分别为 9023/9023/9040/9041 ms，基线 1→2。中断期间少收 24/22/23/23 次路口事件，重连后连续 377/377/374/375 个对齐样本差值保持不变，未漏收接触。恢复采样区间约 3 秒，断线席下行分别 41007/39241/44844/44744 B。模拟 250 ms 往返的席位输入确认 P95 分别 300.9/301.3/302.0/302.0 ms。四席时另一席掉线，正常席 P95 分别 40.8/40.2 ms。
- **重聚与复位**　种子 3604040467。重聚 10 轮、20 次换区，各 8.47–22.67 秒。房主窗口引用数在 [4] 与 [1,1,1,1] 之间切换，最后保留 4 个窗口。房主堆首尾四分之一区间低点 842→1029 MB，峰值 1947 MB，未据此推断长期内存稳定。四端最终 72142 步，路口事件各 2760 次。复位每席 20 次、共 80 次全确认，按 3 秒间隔采样最慢 3.22 秒，各端最终 72122 步、3057 次路口事件。38351/41650 互等 1 秒后恢复。Bloomfield Terrace 的 547 在重聚前跟随停住的真人车 39.95 秒。Holloway Street 的 2621 在复位测试末尾让行真人车 674.95 秒，记录在第 72120 步，交 W22 验证重估和合法改道。
- **雨夜分散**　种子 4172907234，A/D/G/H。峰值 4 个窗口，四席最终 72110 步、2533 次路口事件、零接触，客机各 400 次行程采样匹配。第 72060 步 259 号车已在 Bloomfield Terrace 跟随停住的真人车 1178.33 秒，作为 W22 的另一处输入。
- **整套**　先用 `node tests/fixtures/pressure-report.mjs --suite` 核对除轻车流同街对照外的 8 组，再逐组核对预算。9 组共 10819.718 秒、15375 次入场，均无重叠、离地、遗留互等或失去观测的等待环，均拒绝额外席位。模拟频率 59.9983–59.9993 Hz。最高房主上行峰值 77.06 kB/s、客机下行峰值 28.02 kB/s，按实际采样间隔计算均未超限。没有所有页面同时超过 100 ms 的停顿，但同街自动车流各端分别出现 64/66/65/76 次超过 100 ms 的长帧。`node --test tests/room-slow-reader.mjs` 同版慢读 18 秒，2701 帧合并到 423 帧，拒收 0，6 次事件有序，正常席确认 P95 15.36 ms。见 `verified-711edc7-slow.log`。本机通过，手机、独立设备和公网另验。保留双席默认值，继续 W21。

### W22–W24 分批提交记录 · 2026-12-20

本轮提交已实现且有专项证据的功能，不将整卡未覆盖项目标为完成。工作区车辆模型改动单独保留。

- **W22 网页封路改道**　`tests/traffic-reestimate-web.mjs` 在当前工作区 NZ 构建上注入 Harris Street 封路。2868 号行程替换路线，不含封闭连接，5 秒后仍注册且继续移动，队列清空。4616 辆身份无重复，Metlink 21 原班次及 11 个站点保留。证据 `/tmp/wellington-w22-web/traffic-reestimate.json`。长路段预算压力、真人堵路及解除堵塞后的实驾仍待补齐。
- **W23 绘制实现**　接入稳定行程标识去重、390 m 距离切换、远景简化模型及渐隐。浏览器控制观察距离 520→370→280→440→760→1120 m，确认同一行程只保留一份、远近模型切换及完全渐隐。临时过滤远景绘制 8 秒后原社会车辆和巴士继续行程，班次和站点集合保留。证据 `/tmp/wellington-w23-web/traffic-lod.json`。此场景控制渲染观察位置，尚未代替山顶、快速接近实驾和开关前后碰撞/班次轨迹逐步对照。
- **W24 道路挑战实现**　接入房间挑战协议、面板按钮、独立计时、道路 AI 路径和客机同步。三窗口测试有 2 名人类参赛者及 1 名 AI，真实路线 14811.41 m、162 点，8 秒位移约 124.57 m。途中加入的第 3 人进入下一轮等待，未加入本轮计时。原 Metlink 7 班次实际停站，挑战结束后原巴士和社会车仍在运行。证据 `/tmp/wellington-w24-web/road-challenge.json`。测试通过修改挑战起始时钟触发超时，完整路线完赛和下一轮连续挑战仍待验证。
- **提交前复核**　重估、远景、挑战、房间挑战及行程专项共 21 项通过，架构检查 61 项通过。此前完整回归为 861 通过、1 失败、1 跳过，失败为工作区 `tests/na-body.test.mjs` 的车身轮拱与车门站位检查，不据此声明全套通过。独立设备、公网和公开部署未验证。

### 后续回归与长路段预算 · 2026-12-20

- 新增长路段重估压力用例。8 个约 35 km 的单向道路搜索使用真实 `directedTrafficTrip`，每步共用 2048 次展开预算、最多推进 4 个任务。逐步断言总展开增量不超预算，全部搜索跨步完成，队列最终为空。与道路接触和远景专项合计 12 项通过。此为合成长路段图，不能替代真人堵路现场。
- `npm run test:race` 通过，含 30/60/120/144/240 Hz 三车碰撞正逆序及 3 台 AI 完赛。`npm run test:net` 通过，210 秒模拟、840 个贴合样本，P95 4.36 m、最大观测偏差 4.90 m。
- 当前车辆专项 51 项通过，原 NA 站位断言失败未复现。首次完整单测复跑 862 通过、1 失败、0 跳过，失败为 NA6 733 个车身三角形超过原预算 725。测试期间协作者将 NA6/NA8 目标从 675 改为 733，本轮测试执行者没有修改车辆模型或该预算。更新后尺寸专项 90 项通过，完整回归另行复核。
- 架构 61 项、完赛流程、坐标解析与物理校验器均通过。校验器保留 25 项容差内基线差异，没有更新基线。日志在 `/tmp/wellington-closeout-current/`。
- 更新后完整 `npm test` 已以退出码 0 完成，含精简预览 A–I 资源匹配检查、架构、完赛流程、坐标解析与物理校验。此结果包含协作者尚未提交的车辆改动，不代表已提交快照通过同一整套验证。

### W22–W24 上游绕行、远景及连续挑战复测

- W22 在详细车路径上检查前方路口。玩家静止 8 秒后，仅在有足够提前量时避开受阻出口，保留来向、转向限制、行程身份和目的地。合成路网覆盖合法改道、禁转停车及清障后恢复。实际地图网页用种子 4172907234、模拟真人席 2，按 60 Hz 固定步运行 120 秒，第 100 秒移开车辆。Bloomfield Terrace 原位置有 2 辆车停等，没有观察到改道。附近 x=176346.62、z=−29746.56 处有 5 辆车改道，目的地均相同，清障后 20 秒内没有新增改道。见 /tmp/w22p2/parked.json。Harris Street 封路测试固定道路编号并暂停自动推进，使用原车流逐步执行，避免重载后误比不同地图窗口，见 /tmp/w22fixed/traffic-reestimate.json。
- W23 用 farTraffic=1 显式开启远景，默认关闭。真实 B 点约 131 m 高处用相机采样 650→150→650 m 和转身，检查实例与行程去重。碰撞正逆向及班次 2000 步对照通过。早期模拟移动观察者时，尚未晋升的粗粒度车辆在 390 m 突然消失，已加 300 至 150 m 渐隐，近区仍须通过原有安全入场检查。相机测试没有覆盖完整车辆实驾，也不证明每辆远车都能晋升。
- W24 三窗口网页通过两轮衔接。首轮以修改起始时钟模拟超时，清理原 AI 后再开挑战，参赛者为 1、2、3、ai-1，等待名单清空且只有一个竞速 AI。见 /tmp/w24next/road-challenge.json。未实测全程驾驶完赛。
- 最终工作区 npm test 870 项全部通过，零跳过，架构检查 61 项通过，25 项容差内差异保留。含未提交车辆改动。远景复测见 /tmp/w23final/，山顶页面控制台出现一次资源 404，未确定具体资源。

<a id="resident"></a>

## W25–W36　全区常驻交通实施与交接

本节记录 W25–W36 的实现与原验收标准。常驻服务进程运行时，无玩家也能推进。房主接管全员近场，镜头只过滤显示。早期原型的缺口与发布版不完全相同，以[W30–W36 最终记录](#resident-results)为准。

| 卡号 | 依赖 | 当前状态与产出 |
|---|---|---|
| W25 | W01、W07 | 全区图生成及基础拓扑测试本地通过，逐转向禁令与逐段可达性待校准 |
| W26 | W25 | 低频推进、排队、身份与固定种子恢复本地通过，已有 8,192 车基线 |
| W27 | W26 | 零观察者计时、定期快照、重启和坏档回退本地通过 |
| W28 | W27、W03 | 中继按房主关注区返回在途车，角色、轮次、去重测试本地通过 |
| W29 | W28、W08–W14 | 已接入近场、旧包拒绝、绘制过滤；详见本批回归记录 |
| W30 | W26 | 160 组地图通勤锚点，1,280 辆错峰出行，按方向验证可达性 |
| W31 | W30 | 四线双向班表、停靠与五条货运走廊，已验证行车中重启 |
| W32 | W26、W30 | 连续禁转、相容放行、下游回堵、无合法出口和闭环恢复已测试 |
| W33 | W29、W31、W32 | 已验证路层、同车重入、分歧续程和停站剩余时间 |
| W34 | W33、W16 | 两房天气、暂停、客机权限、恢复与独立车流开关已测试 |
| W35 | W34、W20 | 全天加速、恢复及多房查询的测量见本轮记录 |
| W36 | W35、W21 | 新西兰站已发布。ZCode 存储为临时存储，未确认无流量休眠策略。[实测和限制](#traffic-evidence) |

### 复现本批原型

需要本地 `maps/nz-wellington.gz`、`maps/nz-streets.gz`、全国站其余构建资源和可用 Node。下列命令只写独立临时目录。浏览器测试用项目已有的 Playwright 工具链。若未安装在项目内，按已有脚本设置 `PLAYWRIGHT_MODULE` 和 `CHROME`。每次独立实验可换新目录，重启验收必须复用原状态路径。

```sh
D=$(mktemp -d /tmp/wellington-resident.XXXXXXXX)
node tools/build-wellington-traffic.mjs "$D/graph.gz"
node --test tests/resident-*.test.mjs
node tests/resident-coverage.mjs "$D/graph.gz"
node tests/architecture.js
node build.js --wellington-hd-web "$D/site"
BASE="$D/site" OUT="$D/report" RELAY_RESIDENT_GRAPH="$D/graph.gz" RELAY_RESIDENT_STATE="$D/state.json" node tests/resident-web.mjs
```

手工复测时启动本机服务，打开两个独立浏览器上下文。显式指定本机 relay，避免分站默认连接外部主站。

```sh
RELAY_HOST=127.0.0.1 PORT=18149 RELAY_ROAD_ROOMS=1 RELAY_ROAD_CAPACITY=4 RELAY_RESIDENT_GRAPH="$D/graph.gz" RELAY_RESIDENT_STATE="$D/state.json" node server/relay.mjs "$D/site"
```

[本机惠灵顿道路房](http://127.0.0.1:18149/?stage=nz-wellington&roomV2=1&roadRoom=1&imagery=0&relay=ws%3A%2F%2F127.0.0.1%3A18149%2Fws)。先让进程在没有网页时运行至少 60 秒，再建房。观察 `state.json` 中的模拟秒和同一车辆的道路、里程变化。关掉所有窗口后再检查两次。关浏览器与停止服务器是两个独立操作。

### W25　全区路网

入口 [构建器](../tools/build-wellington-traffic.mjs) 和 [地图回归](../tests/resident-graph.test.mjs)。复用现有解码与行政边界裁剪。坐标为游戏 x/z 米，速度为 m/s。将方向、路段长度、原始 way、起止节点和限速写入图。无键样点使用行号和偏移区分，重复坐标保留节点，桥端按真实公共节点连接。A–H 样点道路必须存在，最大弱连通分量覆盖有向边的比例大于 95%。此指标无法证明单向路可以双向到达。

复核步骤为从 C、D、E、F 分别选合法方向跑至相邻区，输出首个不可达节点。对照运行时禁转、公交专用和道路等级排除不可驾驶路。I 出口只保留区内段。把新增规则加入图版本并更换旧快照，不能跨图复用边编号。

### W26　无人车流

入口 [粗粒度模拟](../server/resident-traffic.mjs)、[逻辑测试](../tests/resident-traffic.test.mjs) 和 [采样程序](../tests/resident-coverage.mjs)。调用 `createResidentTraffic(graph,{seed,count,state})`。每秒一步，累积小数秒，按同一方向的路段从前往后处理，检查前车、出口和下段入口。路口优先直行，避免原地往返。进程不读取玩家列表、摄像机或浏览器时间。近邻查询仅返回副本，不能消费随机数。

固定种子 1，跑 600 秒。每 30 秒采一遍 A–H，半径 750 m，共 160 个窗口。核对总数、唯一 ID、速度、等待、各地空窗和单步耗时。保存后恢复，双方再跑 10 秒，完整状态必须相等。补做 6 小时试验时逐小时统计停驶超过 3 分钟的车，按红灯、排队、停靠、无出口和异常分类。暂不把一次 600 秒的结果外推为全天稳定。

### W27　生命周期与存档

入口 [服务](../server/resident-service.mjs) 和 [服务测试](../tests/resident-service.test.mjs)。进程启动即加载一份图，250 ms 检查时钟，每 30 秒写同目录临时文件并替换，正常退出做最终快照。快照含图指纹、格式、种子、规模、时刻、随机数和车辆状态。存档必须在网页目录之外。当前运行时单次最多追 1 秒，重启最多补 60 秒，超过部分计入 `skippedSeconds`，不会模拟服务器停机的整段时间。

反例包括写盘途中退出、截断 JSON、重复车辆编号、非法里程、地图替换、时间倒退、目录只读、两个进程误用同一路径。前六项检查能否恢复或明确重建，后两项为 W36 上线阻断条件。长期运行只允许一个写者。持久目录与常驻进程未验证前不承诺全天可用。

### W28　订阅协议

入口 [中继](../server/relay.mjs) 和 [房间测试](../tests/resident-room.test.mjs)。设置图路径后，第二版道路房开局携带 `resident=true`。房主每 2 个模拟秒发一次 `residentNear{round,centres:[{x,z}]}`，只取真人。服务核验角色、房间运行中、未暂停、轮次、有限坐标和席位数。800 ms 内限频，队列积压时跳过。每中心查 750 m 内最近 48 辆，按 ID 合并为 `residentRows{round,seconds,rows}`，最多 192 条。客机沿用既有道路快照，不另订阅全区。

补测旧局、暂停期间、陌生席位、两中心完全重叠、四个远区和关闭流量。统计原始字节与每秒平均值，计入原 W20 房主下行。0 个房间时区域模拟步数应增加，网络投递数应为 0。

### W29　近场接管与绘制

入口 [461-traffic.js](../src/js/application/driver/461-traffic.js)、[466-netplay.js](../src/js/infrastructure/network/466-netplay.js)、[traffic.mjs](../src/js/world/road-network/traffic.mjs)。道路房开启后普通车辆读公共层，常驻模式下公交由区域层派发，原模式仍走房间调度。按稳定 ID 取档，避免同一辆车随查询随机出现。候选每步最多处理 4 个，按原 way、距离和方向绑定详细路网。接管失败等下一次采样，禁止吸附到旁边高架。新实体继续经过 W09 安全放行、W10 预算、W11 碰撞检测。旧快照不能覆盖房内已接管车辆。

身份示例为 `region/42/7`，代表公共车辆 42 的第 7 次行程。两端看同一标识，切换相机只改 `rendered`。关闭该功能时恢复原房间出发逻辑。当前房主从匹配位置重新规划本地路径，仍可能偏离公共路线，W33 已支持对齐后交还，未覆盖全部分歧场景。

> W30–W36 下方保留首版起点和验收设计。当前实现和实测数据以[本轮记录](#resident-results)为准。

### W30　有限行程、地址和需求

已落地公共时钟从 08:00 起算、普通行程初始目标 1.5–6 km、夜间延长停车、城区与郊区不同停留时长、停车排除近邻查询。起始分布与下一次出发仍按可用道路抽样，里程目标不保证抵达具体地址。

1. 复用 W08 地址解码，离线按 500 m 网格聚合 `nz-addr-wellington.gz`，只保留区域用途与通向合法车道的锚点。每个锚点记录 way、方向、沿路距离、可达分量、住宅/工作/商业/物流权重。不能从桥面或高速正线出发。
2. 工作日用 `traffic-demand.mjs` 的小时表出发。先抽用途，再在同一可达区域选择目的地，生成分段路线。路线搜索分批执行，失败先停在原地等待下一次调度，不能突然在其他城区继续同一行程。新增状态必须进入快照与坏档校验。
3. 先写反例「用户只看 A，G 一直没有出发」，再跑 08:00、13:00、23:00 各三组固定种子。比较每平方公里起终点、过车量、行程中位里程、超长停驻和楼栋密度。检查没有玩家时仍有跨城区行程，添加观察者不改变 RNG 与发车数。

### W31　公交与货运

已在 [resident-bus.mjs](../server/resident-bus.mjs) 按端点街道和锚点计算 Metlink 21、3、7、110 的单向近似路线。每约 480 m 设停靠点，预计算结果存图中。每线至多三台车，初始错开 300 秒，沿途停 5 秒，终点停 300 秒后再发。房主只收前方一段站点锚点，按可用车道找路线。此处采用游戏模拟值，不代表实际运营时刻表。

1. 双向各跑一次有向寻路，不能倒放单行线路。检查 21 路与既有 `serviceStops` 坐标，按行驶方向投影，路口内、桥面和严重偏离道路的站点标记待核实。保留 `line/direction/serviceDay/slot` 班次键，发车独立于车辆是否回库。
2. 接入 `traffic-schedule.mjs` 的运营窗口与峰谷班距。无车可派时记录缺班，下一班不补发整队。中途停站被房间接管时携带剩余停留秒、下一站和当前路段，远处无人时同样推进。普通车不能占用公交身份。
3. 货运按现有车型限速、尺寸和道路等级选择货场、乡村始发和长途干线，不能让挂车从普通住宅门前出发。测试 21 路清晨、110 路走廊、夜间停运、卡车绕行、班次跨午夜、途中重启。先跑 `node --test tests/resident-bus.test.mjs tests/road-bus.test.mjs`，再做总体计划 §7.3 的全程观察。

### W32　远端排队、让行与清障

已将方向限速、定向信号、路段局部禁转与城区分类写入交通图。粗模拟按秒推进，保留短路段剩余行程，前车占用和下游入口共同限制放行。普通车在路口有机会转出同名道路，等待较久的入口先争取空位。静止 45 秒以上且确认发生闭环时，优先让一台非班车进入 60 秒停驻，记录恢复计数。单独等待红灯不得触发。此措施用于解除模拟死锁，不能代替路口通行规则。

下一步将连续多路段禁转所需的来路历史写入车辆状态。参考 `nzSignalState` 对齐行人相位和匝道信号，按路口建立冲突方向及可通过车数。先检查出口能否容纳整车，再让队首取得通行权。用 C 的汇流、E 的高速、F 的山道和一组环岛分别回放。断言红灯不越线、桥上桥下不互锁、普通等待不被错误清除。新增分组前后分别记录 P95、平均等候、最大队长、死锁恢复次数。

### W33　交还和分歧

当前入区候选距任一玩家进入半径外 70 m 内即可预备。无详细路径、无刚体、无接触且所有玩家均离开进入半径加 100 m 时才尝试交还。要求公共样本新于 2.5 秒、同一行程、位置差小于 20 m、航向点积大于 0.94、速度差小于 5 m/s。交还后下一次接管保留车牌并增加 generation。服务器只读，未对齐车辆沿房内轨迹继续。已覆盖两人重叠、旧帧、误差过大、交还再接管和公交下游锚点。

待做步骤为在公共快照带上后续路段序列和路层、目的地与暂停偏移，优先按序列接管。若本房堵车、遭遇碰撞或绕行，记录临时分支。先按同一条道路和同一层比较沿路里程，再应用上面的空间阈值。行程到达后只释放本房分支，缓存已完成的行程序号，防止旧班次立即重入。用甲乙相向、甲传送离开、乙跟车、再相遇和桥上/下近距离平行五条轨迹核对轨迹连续性。进入镜头前缺少基线时先加载，不能在车头生成一批车。

### W34　房主控制与隔离

开两个房，锚点都为 A。甲房设雨夜，乙房晴天。第三个进程使用同种子无玩家对照。逐分钟比较公共车辆状态，应与对照一致。甲减流量至关闭再恢复，乙的车辆、信号、抓地和天气均不受影响。测试雨中追尾、暂停 90 秒、房主断线 5 秒和最后一人离开 10 分钟。记录各房本地 tick、区域秒、环境版本、接管 ID 和重连基线。先核实公共信号与房间 `signalTime` 的偏移，再做时段改变后的班次衔接。当前房间天气改变近场驾驶及筛选，公共时钟和不同房间的班次没有完全对齐。

### W35　容量与稳定性

先 `node tests/resident-coverage.mjs "$D/graph.gz" 1800`。再逐步扩大至 6 小时、24 小时，用 1/4/8 房、每房 1/2/4 人重放 W20 聚集与分散场景。统计每秒模拟步耗时、进程峰值内存、事件循环延迟、每次 near 查询和快照落盘耗时、窗口订阅带宽与停机丢失秒。建议 8,192 台背景车单步 P95 低于 25 ms、无房时不发游戏帧、0 重复 ID、存档恢复后固定步结果完全相等。若网络受影响，先离线建立空间索引和减少快照序列化分配，再评估独立 Worker。不能随房间数量创建多份全图模拟。

### W36　部署前检查

主站候选构建沿用已提交快照。在独立测试环境显式设 `BUILD_RESIDENT_TRAFFIC=1` 才随主站生成 `wellington-traffic.gz`。运行时需设 `RELAY_RESIDENT_GRAPH` 指向该图，`RELAY_RESIDENT_STATE` 指向网页根目录外可写的持久路径，并保留原道路房开关。图中含预计算公交线路，站点运行无需读取开发机 maps。未配置区域图时沿用既有道路房逻辑。不要把存档打入部署包。

先用本地候选检查单文件和压缩包体积，再由部署环境确认常驻进程、持久卷、单写者、重启和负载。若实例会在无人时休眠，应把模拟迁至独立常驻进程后再作全天运行验收。回退按「停止新开常驻房 → 等现有房结束 → 备份图和快照 → 去掉常驻配置并重启 → 验证旧道路房及单机」执行。公开发布另行授权。

### 本批本机回归记录 · W25–W33 原型

- 真实惠灵顿包构建出 385,802 条有向边。定向信号标记 637 条，局部转向限制标记 233 条。四条公交走廊均连通，21、3、7、110 路的站点索引分别为 8、15、5、6 个，含起始点。图压缩后约 7.2 MiB。
- 在没有玩家的情况下执行 `node tests/resident-coverage.mjs "$D/graph.gz" 1800`，种子 1。每 30 秒读取 A–H，模拟 30 分钟，共 480 次。8,192 份车辆档案中末帧有 5,435 辆速度大于 0.1 m/s、2,641 辆处于停驻状态、116 辆在途低速或等待。末帧连续静止至少 300 秒的在途车辆为 0。单步耗时 P95 约 9.27 ms，仅测公共层。保存恢复后再跑 10 秒的完整状态相同。
- 首轮长测末帧有 420 辆在途车连续停滞 300 秒。分析发现短路并入时等待车辆拿不到入口，车辆过度偏好沿同一 way 行驶。修正后优先给等待较久的车机会，并允许从环岛和同名道路转出。上述复测未触发等待环清障。不能由末帧推断全程没有停车。
- 浏览器实测发现空的 `NZ_PROFILE_TILES` 导致 `roadProfiles` 被传入数字 0，引发 `get is not a function`。已在物理窗口加载处改成空值。用本地构建的 A+B 两个 Chromium 上下文启动忙碌早晨道路房，房主和客机有相同的区域行程 ID，且无重复 ID。另从这次服务保存的真实 8,192 车快照模拟停机 5 秒，恢复时钟准确增加 5 秒。现有精简预览通过 A–I 路网样点检查，尚未用该包做线上联机。
- 架构检查通过。常驻、房间、中继、路网与交通相关测试首轮 314 通过，1 项精简包检查因未指定路径跳过。指定 `WELLINGTON_ROOM_PREVIEW=.zcode-site/stage-wellington-zcode` 后补跑该文件 3 项均通过。未执行公开部署、全天实时时长、多台独立设备或多房满载验收。

| 样点 | 750 m 内在途车辆最少–最多 | 60 次平均数 | 空窗次数 |
|---|---:|---:|---:|
| A Lambton Quay | 64–95 | 80.53 | 0 |
| B Karori | 38–86 | 59.75 | 0 |
| C Hutt Road | 22–43 | 31.52 | 0 |
| D Lower Hutt | 26–55 | 37.57 | 0 |
| E Porirua | 6–25 | 16.37 | 0 |
| F Upper Hutt SH2 | 0–8 | 2.23 | 11 |
| G Carterton | 2–15 | 8.43 | 0 |
| H Kāpiti | 6–27 | 13.98 | 0 |

表中数值为后台车辆，未经过房间档位、每中心 48 辆截断、详细车预算及本机视锥过滤。F 的空窗需要对照同方向过车量与实际道路容量，避免通过镜头内临时补车掩盖问题。

**首轮后的计划（历史记录）** 先解决 G、F 到访与出发的分布，再改双向公交和 W33 交还。保留本轮种子和 30 分钟采样作为对照，并另设至少两个新种子防止过度拟合。

<a id="resident-results"></a>
### W30–W36 实施与复测

#### 数据、身份与时刻

构建器读取惠灵顿道路、街道、地址、土地用途及地标。每六个地址抽一个，优先选住宅用地作为家，商业、工业、教育用地和地标、车站作为工作地点。起终点只允许地面、限速不高于 60 km/h 的非高速道路。去程和回程分开搜索，地图中有 385,802 条有向边和 18 条连续禁转链。图只保存通勤道路索引和行程，省略门牌、个人资料和雇佣信息。

本地地图生成的 160 组通勤中，住宅用地命中 160 组，工作端命中就业用地 122 组、地标或车站 38 组。每组由八辆独立的车分批使用，时刻按 397 秒的整数倍错开。其余车包含 32 辆公交、10 辆货车和 6,870 辆普通车。普通车按可用道路和里程目标出行，夜间延长停车。停车期间不进入附近查询。公共模拟时钟与房主指定的视觉时段独立。

21 路两向分别投影出 12 和 9 个停靠点，其他三条线路约每 480 米设站。公交采用游戏运营窗口，峰期、平峰、晚间间隔分别为 10、20、30 分钟，反向错开 5 分钟，停站 10 秒。货运按 90 分钟间隔排班。排班键由线路、方向、模拟日和计划出发秒组成，车辆另有固定 ID 与递增行程序号。超出发车时间 180 秒的受阻班次会记缺班，避免事后集中补发。这里的线路、站点和班距均属模拟值。

#### 近场交接与多人隔离

- 区域层按道路中心线进出方向判断近似冲突。相对直行可并行，共用出口或相交方向排队。短连接检查下游，固定路线查看自己的下一出口。首轮长测发现 5 辆车卡在两处无合法出口的路段，现已允许普通车结束该行程并停驻。没有修改禁行规则。
- 房主每两秒提交玩家位置。每个模拟秒首次查询时才建立 500 米空间网格，同秒复用。近场匹配道路、路层、方向和沿路位置。公共行程与本房相差小于 20 米、纵向相差小于 15 米、速度差小于 5 m/s、朝向点积超过 0.94 时才允许交还，还要满足 W33 的离场和接触条件。
- 固定行程携带终点、方向、前方约 1.8 公里的锚点和站点。房主可按本房进度预取接续段，每轮最多 12 条。已完成的行程有本房记录，拒绝旧样本重入。道路包缺失或找不到合法路径时允许暂不接管。普通车用局部规划，事故和绕行不会回写其他房间。
- 房间开局的公共秒数写入开局消息，中途加入沿用该基准。暂停时公共交通继续，恢复时不会把本房车辆瞬移到公共位置。两房测试核对了雨晴、暂停、关闭车流后恢复、访客重连和越权请求。

#### 验证方法

在仓库根目录运行以下命令。地图包为本机构建输入，存档与测试输出放在临时目录。

```sh
D=$(mktemp -d)
node tools/build-wellington-traffic.mjs "$D/graph.gz"
node --test tests/resident-*.test.mjs
node tests/resident-journey.mjs "$D/graph.gz"
node tests/resident-load.mjs "$D/graph.gz" > "$D/load.json"
node tests/resident-sockets.mjs "$D/graph.gz"
node tests/resident-coverage.mjs "$D/graph.gz" 86400 1 > "$D/day.json"
for seed in 23 71; do
  node tests/resident-coverage.mjs "$D/graph.gz" 1800 "$seed" > "$D/seed-$seed.json"
done
```

- 21 路 08:00 正向班次在第 30 秒首次取样，之后观测到 11 次停站。停站时关闭并重新打开服务，车辆身份、剩余停靠和位置一致。第 675 秒取样确认已到达，再无人查询 600 秒后看到 08:15 反向与 08:20 正向新班次。实际 JSON 检查点落盘 P95 约 10 ms。
- 1、4、8 房分别按每房 1、2、4 名玩家测试聚集与分离。首次建立索引并查询 P95 约 6.25 ms。复用索引时 8 房每房 4 人分散查询整批 P95 约 0.37 ms。这里测的是模拟函数及基础行序列化，不含公网和浏览器。无观察者与加入观察者的对照组在 60 秒后状态逐项相等。
- 随机种子 23、71 各推进 1,800 秒，结束时静止至少 300 秒的在途车辆均为零，单步 P95 分别约 13.99、13.55 ms。
- 真实本地 WebSocket 连接 32 个，8 间道路房各 4 席，客机中途加入。暂停其中一房 90.02 秒，公共世界推进 90.11 秒。其余 7 房每两秒请求一批，轮换重合及分散位置。批量收齐的 P95 约 12.13 ms，JSON 大小 P95 约 148 KB。此项覆盖区域订阅和权限，未模拟 32 个浏览器同时跑详细物理。
- 独立候选目录配合紧凑地图运行全部 981 项用例，980 项通过。唯一失败为 X7 侧尾灯轮廓，原始提交 `687f4a8` 在相同位置复现。架构、完赛、坐标投影、`verify.js` 和两浏览器共享行程 ID 的本地验证均通过。未改动另行开发的车型资产。
- 在独立临时目录中启动 8,192 辆，推进到第 30 秒后落盘。第二个写者被拒绝。强制结束第一个本地子进程，时钟前移 5 秒，重新打开服务恢复至第 35 秒。写者目录仅在同机确认原 PID 已退出时自动收回。跨主机共享卷须由运维先确认旧实例已停止，避免并行写入。

#### 新西兰站发布和回退

使用已提交快照运行 `npm run build:zcode -- --ref <提交>`，构建时核对启动脚本、图文件、导航资源和体积限制。新西兰站启动脚本设置同源道路房、四人上限和区域图。通过 ZCode 的站点列表核实目标为 `2131165758393933824`，只对该站运行 `node tools/publish.mjs nz --publish=2131165758393933824`。验证首页版本、同源 WebSocket、两端相同车辆 ID 及天气。需要回退时重新构建上个可用快照，暂停新房并等存量房结束后，按同样方式只替换该站。

默认存档在 `${TMPDIR:-/tmp}/nz-wellington/traffic.json`，换图后会重建世界。自管环境若有持久卷，可将 `RELAY_RESIDENT_STATE` 放到站点根目录外，并确保同一时刻只有一个写者。ZCode Sites 的可写目录重启即清空，改路径本身不能保证跨实例恢复。加速运行、本机重启、WebSocket 超时和平台无访问时的存活是四项不同的验证。

#### 完整模拟日结果

种子 1 从 08:00 连续推进 86,400 个一秒步长，耗时 9 分 51 秒。单步 P95 为 10.94 ms。每小时核对一次 8,192 个唯一 ID、合法路段位置和有限速度。24 次抽样中，在途车为 2,522–4,828 辆，连续静止至少 300 秒的在途车均为零。累计完成通勤单程 2,456 次、公交 493 班、货运 58 趟，缺班计数和闭环清障计数均为零。统计起止时刻有在途行程。重载终点快照后继续推进 10 秒与未重启对照逐项相同。

每 30 秒抽样一次，半径 750 米，统计公共层全部在途车。各点共 2,880 次抽样。F 点有约四分之一时段抽样为空，山区车流仍稀疏。这里没有用玩家位置额外补车。

| 样点 | A | B | C | D | E | F | G | H |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 平均车辆数 | 59.8 | 39.5 | 21.8 | 24.9 | 11.1 | 1.4 | 5.8 | 10.4 |
| 空窗口次数 | 0 | 0 | 0 | 0 | 3 | 738 | 21 | 0 |

<a id="traffic-evidence"></a>

## 部署和按需重建的对照实验 · 2026-12-23 惠灵顿时间

### 公网与本地服务

[新西兰站](https://nz-satellite-59uw.zai.site)本次对照用 `d437771`，部署记录 `2135438214013116416`。两个浏览器核对了 BUILD、同源 WSS、雨天、五个共同的区域行程 ID 和一致的信号时间偏移。这份样本运行 W25–W36。

| 问题 | 观测 | 能得出的结论 |
|---|---|---|
| 关掉测试连接，区域服务是否还在推进 | 2026-12-22 UTC 18:14:52.918 与 18:24:53.920 两次开局相隔约 601 秒。`residentSeconds` 从 138.512 增至 739.453 | 这段时间未见重置。无法确认其间全站没有其他访问，也不能推定永久常驻 |
| 本轮用更长间隔复查 | UTC 18:29:48.798 到 19:00:33.200，间隔 1,844.402 秒。公共秒数从 1,034.247 到 2,878.750，推进 1,844.503 秒 | 这个间隔里没有观测到归零。只能说明本次进程仍在推进，不能推断平台承诺空闲实例永不休眠 |
| 换版前最后一次采样 | UTC 19:55:52.681 再读 `d437771`，区域时钟为 6,198.285 秒。与 19:00:33.200 相隔 3,319.481 秒，时钟增加 3,319.535 秒 | 期间曾做双浏览器重连测试。这是一段有访问的连续性记录，不能作为平台无访问休眠策略的依据 |
| 持续订阅会不会断 | 公网测试连接按正常协议请求附近车辆，第 295 秒仍有响应，约 300.34 秒收到关闭码 1006 | 与[发布平台请求时限](../tools/sites.md#nz-road-runtime)相符。单条连接关闭不等于服务端进程或整个世界重启 |
| 原页面能否恢复 | 本地同版服务上，主动断开房主和客机两条 WebSocket，两端分别在约 206 和 209 ms 收到 `resumed`。随后仍为原房、原轮次、原席位，下雨，两端有 17 个共同行程 | 验证了本机恢复路径。房主页面刷新丢失世界、实例替换与超出保座窗口都需要另测 |
| 公网代理到时后原页面能否恢复 | UTC 19:05:50 左右，两条连接各保持 300.203 秒和 300.223 秒后关闭。房主、客机分别在 682 ms 和 488 ms 后收到 `resumed`。雨天、繁忙、原房、席位、轮次和信号基准未变，末样本共有 33 个行程 ID | 这是 `d437771` 的两端真实浏览器测试。保座期内恢复沿用原房主。按需版另测主动退出和超时接任 |

复测时先把 BUILD、UTC 时间、房间的 `round`、`residentSeconds` 或 `residentRows.seconds` 和成员状态分别记清。重新开一个房读取的是新的公共时间，旧房的 `signalOffset` 只是开局基准，不能拿它当当前秒数。保留游戏页面，通过开发者工具观察 `resume`、`resumed`、恢复后的基线及后续 tick。禁止在报告中粘贴完整消息、票据或可用邀请码。

### 按需重建原型的输入和输出

以下实验在独立目录完成，沿用 `d437771` 的地图与房内物理。原型未随游戏发布。下列参数是对照样本，便于实现相同测试，并非向玩家承诺的车数或性能。

- **输入。** `wellington-traffic.gz` 为 7,899,643 B，展开为 71,375,342 B 的 JSON，含 385,802 条有向边。不能据此把 gzip 大小当成手机运行内存。使用 160 对通勤模板、每对 8 批、公交 8 个方向各 4 辆、货运 5 条走廊各 2 辆，另配 6,870 辆普通车，共 8,192 个身份。
- **分片。** 普通行程检查去回双向合法性，遇单行路单独找返程。合计 14,073 条有向行程模板。按途经的 1 km 方格编译 2,817 个压缩分片，共 14,948,068 B。另有 27,969 B 清单和 333 份固定线路接续数据，共 334,557 B 接续数据。模板只覆盖 309,946 条有向边，不能把模板覆盖率等同于各地实际交通量。
- **一致性。** 种子 23，使用[同一批 A–H 位置](../tests/fixtures/wellington-room.mjs)，半径 750 m。选择 8 个时刻，逐一对比单点、三点合并、瓦片和玩家逆序与整图过滤结果，192 次一致。跨午夜、整点和两次夏令时切换各取相邻两秒，4,930 条同一行程位移均未超过 36 m。这是跳变检查，不能代替碰撞测试。
- **跨浏览器环境。** 两个独立 Chrome 上下文，一个设上海时区，另一个设奥克兰时区、CPU 四倍降速并倒序取片。2026-12-16 08:07 惠灵顿时间的 144 条局部记录逐字段相同。单点所需压缩路线分片约 27–392 kB，A–D 合并 22 片共 1,094,555 B，不含清单和接续数据。每两秒取样 120 次，合并区域的缓存命中求值 P95 分别约 0.3 和 1.6 ms，不含网络、解压、物理或渲染。模拟降速无法代替真机。
- **真实游戏接入。** 在临时副本中改用静态分片向 `receiveResidents` 供数，中继保留道路房功能，未配置 `RELAY_RESIDENT_GRAPH` 和 `RELAY_RESIDENT_STATE`。两人早晨繁忙档看到了同一趟 7 路公交。另开四席，A–D 分散，实况时段、自动流量。推进约 10 秒后，房主有 27 条区域行程，三名客机各有 9、8、8 条，全部能在房主找到相同 ID。房主载入 1,108,451 B 压缩片及接续数据，客机均未请求分片，各端发出的 `residentNear` 为零。这仅验证短时接入与身份，未测实际移动网络和四台手机。

### 为什么不能把原型直接当作真实路况

| 时刻（惠灵顿） | 全区原型在途数 | 同向同一条边、中心点相距不足 6 m 的车对 |
|---|---:|---:|
| 2026-12-16 00:00:01 | 693 | 1 |
| 2026-12-16 08:07:00 | 4,457 | 18 |
| 2026-12-16 17:26:45 | 3,985 | 12 |
| 2026-12-19 08:07:00 | 1,753 | 3 |

车流差异来自模拟需求与出发概率。6 m 是诊断阈值，未判断车道和车身长度，不能把这 18 对直接称为碰撞。接管前仍需检查车道、前后空隙、停止线和上游排队。没有合法位置就延迟进入。实况交通量校准、跨窗口的延误续接、长时间稳定性均不能由上述实验替代。

**21 路核对样本**　模拟正向 Karori Road → Lambton Quay，全程约 4,987.65 m。种子 23，计划 2026-12-16 08:00:00（UTC+13），`serviceId=Metlink 21/a/20803/28800`。原型发车偏移 19,879 ms，用时倍率 1.099。每边用时为边长除以至少 2 m/s 的路段速度，向上取整到毫秒，模拟站点基础停 10 秒。用绝对经过毫秒除以倍率并向下取整，08:07:00 对应线路进度时间 364,077 ms，停在第 9 个模拟站，里程约 3.58 km。该时刻 `way=412602332`、`layer=0`、`x=164674`、`z=-22690`。同一时刻的常驻版本可能因排队处在别处。此样本不是运营方的真实到站记录。

<a id="on-demand"></a>

## W37–W46 · 按时刻重建车流与房间接管

**交付场景**　打开游戏便有合理的在途车辆，不需要服务器在空房时推进整张路网。发生碰撞、排队和临时封路时，本房只有一位房主决定结果。房主离开而还有人在驾驶时，剩余玩家可接手。最后一位离开后无需保存这一局的特殊事件。下列卡同时记录实现、验收方法和边界。旧版保留在构建开关，生产状态由 BUILD 与运行入口确认。

| 顺序 | 负责范围 | 验收时先看什么 |
|---|---|---|
| W37 → W38 | 时间和稳定身份 | 相同输入在不同时区与不同设备得到相同结果 |
| W39 和 W40 | 离线行程编译与按位置取片 | 别区出发的车辆也能出现在本区，不下载全图 |
| W41 → W42 | 近场安全接管和行程交还 | 不重车、不压车、转动镜头仍有碰撞 |
| W43 | 房主天气、时段与事件更新 | 多人看到同一版本的环境和延误 |
| W44 → W45 | 特殊事件、房主交接和离房清理 | 交接过程中至多一个房主持有写入权，最后一人离开即释放 |
| W46 | 回归、交付与回退 | 旧分支仍能复验，方案成本与局限可比较 |

### W37　先分清三种时间 · 依赖 W16、W34

- 入口为 [room-environment.mjs](../src/js/application/weather/room-environment.mjs)、[466-netplay.js](../src/js/infrastructure/network/466-netplay.js) 和 [461-traffic.js](../src/js/application/driver/461-traffic.js)。已由 `roadClimate().sample(tick)` 返回 `serviceUtc`、`serviceHour`、`serviceEpoch`，用 [trip-stream.mjs](../src/js/world/road-network/trip-stream.mjs) 的 `local` 和 `serviceTime` 转换当地日历。输入包含版本、起始 tick、UTC 锚点、倍率和暂停状态。求值过程不得调用本地当前时间。
- 单机实况每批读取设备时间，联机采用中继锚点。用 `Pacific/Auckland` 查日历，车辆已行驶多久用 UTC 差值。固定早晨从 08:00 排班，即使天空固定也要继续发车。循环时段沿用房间倍率，停站、跟车与制动仍按物理时步处理。暂停停止本局 tick，恢复不瞬移。切换时段生成新排班版本，在途车辆仍用旧行程。
- 以 2026-04-05、09-27 的夏令时边界、23:59:59、跨年和两个设备相差 5 分钟为反例。重复的本地小时用唯一 UTC 时隙区分，跳过的小时不集中补发。单端晚到、接任房主都需沿用同一锚点。给 `tests/room-environment.test.mjs` 和 `tests/road-climate.test.mjs` 补断言。

### W38　固定一次出行 · 依赖 W37

- 基准车流按地图、算法版本、世界种子、出发服务日、固定车辆 ID、方向和计划发车时隙确定。房间号只隔离本房事件。将时隙与方向编码为每车可比较的行程序号，沿用当前 `receiveResidents` 要求的安全整数。车牌与驾驶习惯跟车，是否上班跟人和日期，发车延迟与速度偏好跟行程。避免把统一随机数依次分给按到达顺序遍历的瓦片。
- 从 [traffic-demand.mjs](../src/js/world/road-network/traffic-demand.mjs) 提取城区、郊区、乡村分时权重。首轮采样先用周末晚起、通勤减少作对照。稀疏、正常、繁忙复用同一个随机分位数，降低流量不重抽整批车。用同一人的出勤样本决定早晚两程，不能出现没去上班却从单位返家的车。普通往返也要检查上一次结束位置和本次始发点。
- 固定种子 1、23、71，按时间顺序、跳到目标时刻、逆序加载和重新登录分别求值。对比 `id / tripId / type / route / layer / progress / wait`。同一输入逐字段一致。切换日期时允许部分车辆不同。每个身份同一时刻至多在一个行程内，已完成行程不可重新进入。

### W39　编译经过本区的路线 · 依赖 W25、W30–W32、W38

- 复用 [buildWellingtonTraffic](../tools/build-wellington-traffic.mjs)、[通勤](../server/resident-commute.mjs)、[公交](../server/resident-bus.mjs)与[货运](../server/resident-freight.mjs)。将新编译器与现有图生成分开，先对同一份区域图运行。保留边方向、道路标识、路层、限速、累计时间、里程、站位和停站长度。回程走独立合法路径，另验连续禁转与真实可达性。
- 按 1 km 方格裁出路线的途经索引。同一长边穿越多个方格时每个相交格都要能找到它。片段带完整行程的时间偏移，不能把过界当成重新发车。只打包游戏需要的道路锚点与类别，不给浏览器下发个人住址。清单记录算法版、图摘要、分片摘要、尺寸和固定线路接续表。独立目录重复构建应得到相同摘要。
- 统计有向边、道路长度及各地区覆盖，列出未覆盖的可行驶主路、隧道、桥梁和边界。对照 A–H 与 I 的区内外位置，检查普通车和每条固定线路。对照全图过滤与局部结果，按行程去重。旧常驻图继续可构建。

### W40　客户端按位置查询 · 依赖 W39

- 给 `startRoadTraffic` 和 `advanceRoadTraffic` 接入[行程来源](../src/js/world/road-network/trip-source.mjs)。查询 `near(centres, utcMs, seed, extensions)`，返回与 `receiveResidents(rows, seconds, extensions)` 兼容的行程。单机用自己位置，房主取所有真人位置的并集，客机不发近场查询。排除挑战 AI。按需模式不发送 `residentNear`，也不要求中继加载交通图。
- 从每人 750 m、最多 48 辆、每 2 秒取样起测。重叠先去重，四席上限 192 条候选。对每条经过的路线，用在途时长回看可能发车的时隙，跨午夜包含前一日，按累计时间二分定位，停站时速度为零。基准取样时间与 `receiveResidents` 的单调序号分开，避免回拨后新数据被当成旧消息。
- 在工作线程解压和建索引。按压缩字节与解码后字节两倍的较大值计费，默认 16 MiB 估算缓存、6 项并发，实际 JS 堆另测，合并并发请求，拒绝跨局、跨图、旧版本或过期的结果。慢网时保留已接管车辆，不因缺片清空窗口，也不在镜头前随机补车。通过 `residentRequests` 补齐接下来的固定路线。测试分片缺失、损坏、晚到、断网恢复和连续跨区后内存有界。

### W41　把在途车辆交给近场物理 · 依赖 W40、W10

1. 在 [461-traffic.js](../src/js/application/driver/461-traffic.js) 的 `advanceRoadTraffic` 合并玩家位置。单机仅在新西兰按需包、惠灵顿大区且玩家选「实况」时启用同一来源。全国其余地区继续使用原地址生成器，地图包安装另见 [P02](./主站与本地扩展包计划.md)。
2. [traffic.mjs](../src/js/world/road-network/traffic.mjs) 的 `receiveResidents` 先验明身份、路线与时序，`admitResident` 按有向道路、路层、位置与朝向匹配。固定行程按锚点找后续道路。每步最多尝试 4 辆，路线搜索总预算 2,048。无合法通道时等待后续采样。禁止退到最近的另一层桥面。
3. `safeTrafficArrival` 与 `obstructsEntry` 负责进入详细模拟前的检查。新车避开 100 m 内的所有玩家、可见前方、并线区、路口冲突区与制动距离不足的位置。人工将两车放在同一车道同一点、同一位置的上下层、玩家身前及远离镜头处。记录进入前后的车身间距、车速、道路层、入场身份和碰撞。每人近场半径 350–525 m。房间详细车上限 64，手机单机上限 32。转动镜头不改变路权或碰撞，网格绘制单独剔除。
4. 运行 `node --test tests/traffic-admission.test.mjs tests/resident-room.test.mjs tests/traffic-handover.test.mjs`，再运行 W46 的单机与四席浏览器场景。重点观察同一辆车进入两个玩家的重叠范围，以及一人留在市区、另一人到非高清区的情况。

### W42　离开、延误与交还 · 依赖 W41、W33

1. 同一身份在 `pendingResidents`、`activeResidents`、`completedResidents` 之间转换。房内发生碰撞或改道后，以本房进度为准。避免把同一路线编号、同一辆实体和同一个可复用的渲染槽位混在一起。
2. 只有退出所有近场、没有车体接触与冲击、同一行程同层同路且收到新鲜位置时才可交还。当前窗口为最近 2.5 秒、纵向误差小于 15 m、平面距离小于 20 m、航向余弦大于 0.94、速差小于 5 m/s。未对齐就沿本局行程继续低频算，开回原地核对车牌、代次、停站进度和道路。跨窗口用 `journeyFor` 留下路段引用，再用 `bindJourney` 绑定新窗口的局部下标。
3. 每批至多为 12 条固定行程补后续锚点。`rid` 指向当前版本线路，`after` 为已用的锚点。接任者即使从未加载起点，也可以续查。工作日早晚通勤、两向公交和货运分别测试。进站后停 6 秒再交接，核对剩余时间而非重新停 6 秒。到站后同一趟的迟到包不得复活车辆。
4. 反例包含旧版行程、错层、重复帧、候补缺片和提前完成。切换服务时钟后重新计算未来出发，旧车继续走完，不把旧班次的完成记录套到新时段。跑 `tests/traffic-handover.test.mjs`、`tests/trip-source.test.mjs`、`tests/traffic-trips.test.mjs`。

### W43　同步时间、天气和环境 · 依赖 W37、W41、W16

- 只有当前房主可发出环境修改。中继验证房间、轮次、版本和范围，统一指定生效 tick。固定早晨、实况时段、20 分钟循环、下雨、转干、关闭与恢复车流都要测试。天气或密度调整不重置排班时钟，时段改变使尚未返回的旧查询失效。
- `roadClimate` 负责天空和路面过渡，`serviceUtc` 提供班表日期与时刻。`roadWeather` 的交接副本保留随机数进度、下一次动态变化、上次有效观测的年龄和下次刷新等待。新房主按剩余时间续用，避免两台电脑的系统钟差引起立即重抽。实况来源不可用，沿用缓存与模拟降级。房间天气只采集一次，客机跟随。
- 运行 `node --test tests/road-climate.test.mjs tests/road-weather.test.mjs tests/room-environment.test.mjs` 和 `tests/room-climate-web.mjs`。单机已有 NZTA 统计、事件和走廊信息可以改变道路条件。当前未实现多人共同接收 NZTA 临时封路的完整事件流，不能把模拟行程解释为实时车辆追踪。

### W44　房主保存特殊事件与候补副本 · 依赖 W42、W43

- 房主负责写入。本轮只给一位已加载的在线候补发送临时副本，保存在内存中。其他客机继续按距离接收正常画面与事件。中继只校验权限、任期、轮次、收件人和大小，完成转发后不留事件存档。没有候补时不发。候补变更、离开、清场时丢弃旧副本。
- [469-road-handover.js](../src/js/application/driver/469-road-handover.js) 正常约每秒保存一次。包含车手物理、近期接触、最近 32 条事件、挑战进度、天气、近场或受影响的行程以及最多 384 个已完成行程。优先碰撞体和公交。`hostSave` 单帧上限 160 KiB，中继对同一收件人限频 800 ms。定期帧可用 gzip，展开有上限。主动离开将最后副本放入 `leave`，无需等待异步压缩。
- `b4e2cca` 在每次定期副本中增加序号。候补还原完整状态后才回 `hostSaved`，中继只转发当前候补对匹配任期、轮次及待收序号的首次确认。确认有效且连接、收件人、车辆和行程都未变时，下一份可引用前一次已还原的同一条路径。位置、速度、排队、受撞状态和事件照常更新。原房主和候补各只需上一份完整状态。确认丢失、换候补或重新连接会回到独立副本。主动离开仍随 `leave` 发送完整末帧。每份副本原有的车辆优先级、大小限制、每秒一次频率与 180 步新鲜度检查不变。该优化的线上状态以站点的 BUILD 为准。
- [车手状态](../src/js/application/driver/road-body-state.mjs) 只读取白名单数值与数组。接任者本地取得车辆规格和物理惯量。更新的驾驶帧纠正较旧副本中的朝向、位置与车速。[交通状态](../src/js/world/road-network/traffic-handover.mjs) 传道路和路层，旧窗口的车道对象、显卡对象及路口预约不能直接共享。 保留旧时段标记和班表版本，防止拨回时钟后交接的旧车到站，错误压掉当前班次。离开物理道路窗口时，行程按累计距离插值，跨同一路段的弯道保留偏差超过 0.3 米的必要中间点。
- 主动离开尽量发送末帧。断电、网络积压、浏览器冻结可能丢失最后一次交互。没有有效副本时从已收车手位置和房间时钟重建。不能承诺逐帧无损，不能把另一玩家的游戏记录作为服务器存档。用 `tests/road-body-state.test.mjs`、`tests/road-checkpoint.test.mjs`、`tests/traffic-handover.test.mjs` 对损坏、过大、缺失与跨窗口状态逐项做反例。

### W45　自动换房主 · 依赖 W44、W17

| 场景 | 中继决策 | 浏览器验收 |
|---|---|---|
| 稳定在线 | 道路房创建时协商 `handover=1`。按加入顺序指定首名非房主的合格成员为候补 | 驾驶中必须已加载，围观和待加入者没有接任权。普通赛道及旧协议保持原规则 |
| 房主点离开或页面确实卸载 | 立即转交。离开和最后一份状态走同一条控制帧 | 房间码、轮次、环境和挑战继续。新房主可调天气，旧任期的写入被拒绝 |
| 临时网络中断 | 保留原席位 15 秒。有效票据及时恢复则不换房主，重发完整基线 | 两端不各跑一份物理。恢复避免重放踩住的油门。新票据替换旧票据 |
| 超时且仍有人在线 | 首名合格者接任，`hostTerm` 加一，重新指定候补。无需其他人确认 | 读取已有驾驶帧，补齐所有剩余车手的道路窗口，再重建物理、车流与挑战 AI 路线。重新发送全量基线后再收差量 |
| 同时断开或新房主再次掉线 | 仍有合格保座时等待首位恢复者。任期按实际交接递增 | 允许连续两次接任。旧票据过期不能夺回房间。若加载接任所需路面失败，退出并允许下一位接手 |
| 只剩一人或无人 | 最后一位在线者即房主，可以继续。最后一席主动离开或保座到期后释放 | 后续用旧房间码无法加入。新房按班表重建，无上一局事故、排队或挑战记录 |

检查 [中继](../server/relay.mjs) 的 `handOver` 和 `removeSeat`、[房间控制](../server/room.mjs) 的 `retireRoadDriver`、[客户端](../src/js/infrastructure/network/466-netplay.js) 的 `netMsg` 和 `roadHostChanged`。移除唯一未完成者时应立即结算，其余人的成绩要保留。运行 `tests/road-handover.test.mjs`、`tests/road-handover-edge.test.mjs` 及下面的实包测试。

### W46　复现、打包、上线与回退 · 依赖 W37–W45

**准备。** 使用项目要求的 Node 版本、已安装的项目依赖和本机新西兰地图。先记录 `git rev-parse HEAD`。预览当前提交可不指定 `REV`。要复测现网包，在开始前将 `REV` 设为[站点记录](../tools/sites.md#nz-road-runtime)列出的提交，测试脚本仍以当前工作树为准。`build:zcode` 从指定提交打包，未提交的源码不会进入产物。`maps/` 和 `node_modules/` 由本机提供。以下命令在仓库根目录执行，使用独立临时目录归档结果。

```sh
set -eu
D=$(mktemp -d)
REV=$(git rev-parse --verify "${REV:-HEAD}^{commit}")
BUILD=$(git rev-parse --short "$REV")
npm run build:zcode -- --ref "$REV" --traffic=trips
export BASE="$PWD/.zcode-site/stage-wellington-zcode" ROOM_STAGE=1
export WELLINGTON_ROOM_PREVIEW="$BASE"
unset RELAY_RESIDENT_GRAPH RELAY_RESIDENT_STATE
test ! -e "$BASE/wellington-traffic.gz"
test -f "$BASE/start.sh"
node tests/nz-stage-regions.mjs > "$D/regions.json"
for manifest in "$BASE"/trips/*/list.json; do
  test -s "$manifest"
  T=$(dirname "$manifest")
  for seed in 1 23 71; do
    node tests/trip-coverage.mjs "$T" "$seed" > "$D/coverage-$seed.json"
  done
  node tests/trip-day.mjs "$T" > "$D/day.json"
done
node --test tests/build-wellington-trips.test.mjs tests/trip-*.test.mjs tests/traffic-handover.test.mjs tests/resident-room.test.mjs \
  tests/road-handover*.test.mjs tests/road-body-state.test.mjs tests/road-checkpoint.test.mjs \
  tests/road-weather.test.mjs tests/road-climate.test.mjs tests/nz-zcode.test.mjs tests/wellington-room.test.mjs
node tests/architecture.js
```

**浏览器。** 使用本机安装的 Playwright 与 Chromium，必要时设置 `PLAYWRIGHT_MODULE` 和 `CHROME`。`ROOM_STAGE=1` 直接启动上面的 `start.sh`，不注入中继地址、联机功能开关或额外的服务器车流。各脚本结束时会关闭自己创建的本地进程。以下浏览器验证分开跑，不要把同一台机器同时跑多组的结果标成单机性能。

```sh
for test in solo-trips-web trip-worker-scan room-trips-web room-early-handover-web room-standby-web room-handover-web room-recovery-web room-climate-web room-traffic-web road-challenge-web; do
  OUT="$D/$test" node "tests/$test.mjs"
done
DROP_OPENING=1 OUT="$D/room-early-no-state" node tests/room-early-handover-web.mjs
OUT="$D/day-short" node tests/room-day-web.mjs 120 500
GROUP=cluster SEED=23 SECONDS_RUN=50 DRAW_EVERY=30 OUT="$D/short" node tests/room-pressure-web.mjs
# 公开版的提交可能与当前工作树不同，使用上面的 BUILD。
OUT="$D/release-local" node tests/room-release-web.mjs "$BUILD"
```

- [全国道路与导航](../tests/nz-stage-regions.mjs)从本机发布包启动临时服务，核对[区域清单](../tools/nz-regions.json)、路包及各区所有导航瓦片。用完整道路解码后独立切片，逐份与本机中继实际提供的结果比较。只检查默认道路和导航数据。跨区联机还需按 [P05](./主站与本地扩展包计划.md) 另外验收。
- 快速验证不代替 20 分钟压力组。复用 W20 的聚集、分散、弱网、反复会合、复位场景，记录每席上行和下行、物理耗时、队列、长停顿、峰值内存和渲染间隔。`DRAW_EVERY=30` 每 30 帧才画一次，只看逻辑与网络。渲染验收需设 `DRAW_EVERY=1` 并记录浏览器和硬件。两席对照在同一份四席发布包上通过建房消息指定两席上限，仍要检验多余玩家得到 `full`。
- 默认按 5 分钟采样。逐秒回放另跑 `node tests/trip-day.mjs "$T" weekday 1 > "$D/weekday.json"`，日期标签可换成 `weekend`、`dst-end`、`dst-start`，分别为 24、25、23 小时。每次全区和八点的局部结果逐行比较，同一趟连续出现时核对相邻采样和位移。连续 24 小时稳定性要另测，记录墙钟时长、模拟时长、抽样间隔和缺失。不要用 5 分钟快照推测中间每一帧都正确。也不要把常驻服务的空房时长当作新版浏览器持续驾驶时长。
- 单独检验[浏览器工作线程](../tests/trip-worker-day.mjs)时，沿用上面的 `BASE`，执行 `OUT="$D/worker" node tests/trip-worker-day.mjs 1800 '2026-12-23T09:00:00+13:00'`。末尾可加 `610` 做短测。完整测试每隔 2 个模拟秒查询一次，同时观测四处地点，每 10 个模拟分钟在 A–H 轮换。每次核对车辆唯一性、坐标、速度和 16 MiB 缓存估算，起止和每次轮换与全图筛选逐项比较。首个参数是两次请求的目标墙钟间隔，单位为毫秒。`0` 代表尽快跑完，`1800` 约用 21 小时 36 分，`2000` 约用 24 小时。每次使用新目录，`progress.ndjson` 记录过程，`report.json` 仅在完成时写出。它不加载驾驶页面、不绘制车辆，也不代表公网联机时长。
- 双端物理和接任用[整日驾驶测试](../tests/room-day-web.mjs)。先按上面的 `120 500` 跑短测。A、D 两名车手原地刹车，从惠灵顿 2026-12-16 零时出发，每个模拟秒走 60 步。每步检查入场重叠，每模拟秒检查车队和等待环，每 5 个模拟分钟按同一物理步核对时钟、行程、位置、速度和事件顺序。位置和速度按网络编码精度比较。每段另查行程查询和候补确认是否还在增加，并记录最近的行程查询及交接副本距当前时刻的间隔。每 120 次绘制请求只执行一次。该项不衡量帧率或公网耐久性。
- 执行 `OUT="$D/room-day" node tests/room-day-web.mjs 86400 490 --disconnect`，每个模拟秒目标用时 490 毫秒。保留 `ROOM_STAGE=1` 和 `BASE`，再次运行换新输出目录。`--disconnect` 会在跨过午夜后断开原房主并阻止重连，经过真实 15 秒保座后检查接任者使用的定期副本、恢复的行程和最后一人的 300 步驾驶。省略该选项则由原房主主动离开，包含最后一份独立副本。保留 `room-day.ndjson` 逐段记录、`room-day.json` 结果和 `browser.json` 诊断。
- 线上只核对授权的新西兰站。先做构建检查和 `zcode-site check`，发布后核对 BUILD、同源 WSS、候补、双端驾驶、至少一次连接超时和恢复。站点切换不会迁移正在进行的房间。版本有问题时按[站点说明](../tools/sites.md#nz-road-runtime)单独回退。`--traffic=resident` 使用当前代码及旧式常驻图，`--ref d437771` 用于复现当时的服务器与页面。 [发布复测脚本](../tests/room-release-web.mjs)默认启动本地包，若已确认这是待核对的公开版本，才在指定提交号后加 `--nz`。脚本使用自己的房间，等两端原连接跨过约 300 秒的代理时限，恢复后分别测主动离开与真正超过 15 秒保座期。它不发布，也不加入其他人的房间。

<a id="trip-results"></a>

## 本轮按需方案实测 · 2026-12-23 惠灵顿时间

以下记录区分旧版、开发验证和公开版本。先看[站点记录](../tools/sites.md#nz-road-runtime)核对公开 BUILD。跨站、本地安装与日本不在本轮交付范围。

<a id="traffic-driving"></a>

### 道路 NPC 驾驶行为 · 2026-12-23 本地改动

范围为单机漫游和道路房房主正在模拟的车辆。普通客机接收房主结果。保留原有的按需行程、地图限速、公交时刻、真人驾驶和封闭赛道规则。公开站点仍按[发布记录](../tools/sites.md#nz-road-runtime)核对，以下测试不计入 W46 的完整联机验收。

| 情况 | 行为与边界 |
|---|---|
| 前车持续挡路 | [车流控制](../src/js/world/road-network/traffic-control.mjs)按模拟时间累计低于 0.15 m/s 的跟车或让行等待。达到 10 秒后的第一步，停稳的小车开始找机会。没有空位时每 0.5 秒重试，解除阻挡或恢复行驶即清零。暂停不计时 |
| 可以绕行 | [超车规划](../src/js/world/road-network/traffic-overtake.mjs)只选同路、同向、允许直行的相邻车道。检查后方来车、驶出与返回的整段车身、路宽、路层和前方空位。确认可走才打灯移出、超越、打灯回原车道。途中出现障碍仍会刹车。信号、路口、站点、封路、计划中的变道和对向车道不能借超时绕过 |
| 环岛进出口互堵 | 以让行线和车头外沿较早的停车位置为准。先让环内车，双车道汇入同一出口时依次通过。双方持续互等 10 秒且无法直接通过时，依次试算原地等待或退让 0.25、0.5、0.75、1 米。只有已经进入冲突区域的入口车才可能先行。逐步验证后方车辆、停车线和封路，禁止在环内强行超车 |
| 玩家停在双车道出口 | 在入口就检查预定出口。玩家占用原定车道时，检查同向直行车道、后方来车和并回空间，确认无冲突才借道超车。若玩家在旁边车道，只有转弯时车角会碰到，可微调 0.25–0.5 米。用环道和出口的实际路宽检查车身四角，保留信号和让行检查 |
| 超速倾向 | [驾驶偏好](../src/js/world/road-network/traffic-speed.mjs)按居民 ID、档案 ID 或本地车辆 ID 做固定抽样，不消耗路径随机数。普通车约 10% 入选，样本编号 0–9999 中有 1,008 个。直路最高目标为牌面速度的 110%，限速 50 km/h 时为 55 km/h。天气、事件、弯道、环岛和跟车仍限制目标。公交、拖挂及有固定车型限速的车辆不参与。其他驾驶员继续使用原巡航系数 |
| 换图与接任 | 已接入行程的远近两层用同一个驾驶偏好。近车额外计算前方降速、曲率和排队。交接只带受阻时长、路段环岛标志和超车相对进度，按新图校验方向、车道、宽度和剩余距离。旧帧缺字段时按常规车道恢复，临时互让预约重新判断。没有新增服务器常驻任务 |

**复现与验收**　[场景数据](../tests/fixtures/melling-link.json)来自本机新西兰地图中 Lower Hutt 的 Melling Link 与 Rutherford Street 周边 32 条道路，截图位置为 `-41.205474,174.908423`。保留平面道路、车道方向、路口和让行标记，车辆与到达次序由固定种子生成。先前的重复排队记录保留在下方暂停清单。

```sh
node --test tests/traffic-{overtake,melling,speeding,handover,stalled-pairs}.test.mjs
MELLING_CASES=400 node --test tests/traffic-melling.test.mjs
```

- [超车用例](../tests/traffic-overtake.test.mjs)覆盖 10 秒边界、双侧换道、堵住回程的来车、同向停住的 NPC、后方快车、错层、换图和换房主。检查转向灯、车体净距与原车道恢复。
- [环岛用例](../tests/traffic-melling.test.mjs)把五对互堵车辆的等待时间清零，按正序与逆序各跑一次，逐步检查 35 毫米净距及过点事件。四入口同时排队的 400 组共 5,120 辆，旧版 71 组出现非终点停车满 60 秒，本地修复后 0 组，最长 44.35 秒，未检测到车身接触。10 秒是开始解堵的时间，安全空间不足时仍会排队。
- [入口](../tests/fixtures/melling-parked-entry.json.gz)与[出口](../tests/fixtures/melling-parked-exit.json.gz)保留浏览器采集的局部车道和静止玩家。用相同入口几何重建与玩家同车道的路线，检查 10 秒后驶出、从玩家右侧通过、驶回原车道。运行 `python3 tests/nz-traffic-web.py --cases melling --seconds 300 --quality low --url http://127.0.0.1:8147` 时，整个 300 秒及追加 90 秒都保持玩家原位。仅当后车从后方绕至玩家车头前、车尾也越过玩家车头，并在 Melling Link 同向驶出时才计入 `passed`。检查玩家接触和未完成的绕行。本机 Chrome 复测 390 秒，15 辆从后方驶过停着的玩家。主采样期发起的绕行均已完成，没有玩家接触或 NPC 互撞。后方受玩家阻挡的车辆中，最长累计停车约 44 秒。独立的同车道用例验证借道与并回，浏览器计数也包含原本在邻道、转弯时微调的车辆。
- [速度用例](../tests/traffic-speeding.test.mjs)覆盖选中比例、限速下降、红灯、湿滑、重型车和远近两层。网页检查保留 `over` 记录所有超过牌面速度的采样，`expectedOver` 只计算入选驾驶员在环岛外且不超过 110% 的采样，两者必须相等。旧报告的零超速仍指当时的原始计数。

<a id="traffic-pause"></a>

### 暂停记录 · 2026-12-23 03:19 UTC

> 本节保留暂停时的状态。后续工作区的单测、浏览器结果和未完成项见[交通开发进度](./NPC交通开发进度.md)。

按用户要求停止本轮研发和后台测试，保留已提交的代码与验证记录。现网仍为 `a4b2ce5`，本轮未再次发布。主站、日本站未改动。

| 范围 | 已有证据 | 尚未完成 |
|---|---|---|
| 新西兰站候选 `cd54609` | 沿用 `a4b2ce5` 的站点内容。13 组浏览器功能验证通过，16 区道路和 256 份导航分片核对通过。1,083 项单测中 1,082 通过，BMW X7 尾灯侧面轮廓在原线上快照也能复现 | 该包缺少后续续程修复，不应直接部署。主分支另有车型改动，重新制作仅含交通改动的候选时需核对发布范围 |
| 同一候选的压力测试 | 四人同街、分散、会合以及双人和四人弱网稀疏组通过。弱网自动车流组在 Waterloo Quay 和 Bowen Street 记录到 293 秒与 239 秒互等。采集时两车已重叠，缺少最初发生重叠的那一帧 | 复位组按要求中途停止。新包先复测两组失败场景，再完整跑 W46 的 13 组功能检查和 8 组各 20 分钟压力测试 |
| 主分支 `07eb69d` | 续程保留原位、等待并线，换道路窗口或换房主时保留并线起点。已有重叠的同向小车可以缓慢分离。两处现场正逆序重放均通过，另测前方玩家、道路封闭、双向并线、窗口重载和交接。独立反例复现了续程横移 3.5 m 的问题，不能仅凭这两个现场断言最初起因相同 | 仅完成相关回归和 114 项架构检查。需重新构建、跑全量单测和项目回归，复核每次换路和入场的车身占位、接任、带宽及丢帧 |
| 全天稳定性 | 既有四种日期的逐秒回放结果保留。新版独立 Worker 本轮约 6 小时，旧版常驻进程由检查点恢复后累计约 9 个模拟小时，均中途停止 | 另起输出目录，重跑完整 Worker 日和 86,400 模拟秒双端断线接任。不能将短测、旧版数据或中断片段计作新版连续一日通过 |
| 发布与后续范围 | 正常车流按惠灵顿时刻求值，房主处理互动。候补只保留当前房间的临时副本 | 完整验收后再更新新西兰站，核对 BUILD、WSS 两端跨 300 秒恢复及两种交接。全国道路联机、统一主站和本地导入地图与车型仍按 [P01–P07](./主站与本地扩展包计划.md) 规划，日本规则未定 |

**首个按需版本**　新西兰站 `f5952e7`，部署 `2135464846098685952`。首页、Worker、行程清单、`165,-23.gz` 道路行程分片、`anchors/0.gz` 公交锚点均返回 200，逐字节与本机发布包相同。比较首页时去掉 ZCode 平台额外注入的 53 字节站点脚本标签。主站链接文件发布前后摘要一致。

**首次公网实测**　2026-12-22 UTC 19:59:28 到 20:05:04 的驾驶采样。通过新西兰站同源 WSS 建房，早晨、繁忙、雨天。以下数值来自一次实际运行，包含网络和页面处理耗时。

| 操作 | 观测 |
|---|---|
| 让两端自然运行超过代理时限 | 两个连接分别持续 300.122 秒、300.218 秒，关闭后 504 ms 和 500 ms 收到 `resumed`。保留房间、席位、原房主、环境、轮次和信号偏移，恢复后有 22 个共同区域行程 |
| 一号主动退出 | 148 ms 后二号在同房成为第二任房主，接收 35 辆本房车辆，先前双方可见的 22 条行程仍在。二号将天气改为干燥，三号中途入房 |
| 二号断开且不重连 | 从断开到三号独自接任共 15,134 ms，含默认 15 秒保座期。接收 33 辆车，保留交接前的 16 条共同可见行程。天气为干燥，时钟继续推进，测试后主动离开 |
| 计算位置 | 一号、二号、三号任房主期间分别观察到 19、11、13 次行程资源响应，均成功。客机接任前未自行运行近车计算。未观察到 `residentNear` 或 `residentRows`。代理关闭、主动离开、意外掉线是三个不同路径 |

### 路网与时段

- `148bd95` 的[行程编译器](../tools/build-wellington-trips.mjs)以 `8e0d64a69a25a5c2…` 交通图为输入。8,192 个身份里有 32 个公交、10 个货运、1,280 个通勤、6,870 个普通往返。14,073 条定向路线分布在 2,904 个 1 km 格中，另有 333 份固定行程锚点。两次独立构建逐文件相同。图摘要、每个压缩文件的大小与 SHA-256 写入 `list.json`。版本路径由构建、生成器与图共同决定。
- 先按道路需求分配普通车的前 2/3，其余优先选尚未覆盖的起始边。仍保留方向、禁转和可返回检查。搜索有上限，可能舍弃可行但难找的路线。覆盖 338,700 / 385,802 条有向边，8,574,644 / 9,494,771 米，约 90.31%。按道路长度算，城区 86.35%，郊区 85.73%，乡村 95.21%，限速至少 80 km/h 的路段 96.05%。同一条双向路两个方向分别计数，不能把有向里程当成现实道路总长。路线库不保证每条死路都有车。
- 纯需求对照约 83.20%，单独偏向空白街道可达 92.99%，但上哈特 SH2 附近早高峰的 750 m 范围每分钟均值从 8.5 辆降至 1.1 辆。混合方案约 5.7 辆，8 个抽样点的早晚两小时按分钟检查未见空样本。凌晨外围偶有空样本，游戏不在玩家面前强行填车。
- 种子 1、23、71 的全图、局部、合并与逆序各验证 192 次。连续一秒同车位置对照分别为 4,980、5,193、5,069 次。最大位移约 30.46 m。跨午夜、整点、两次夏令时转换都包含在内。方向与站点由固定线路和当地日历决定，临时事故由各房生成。
- 另用种子 23 逐 5 分钟抽样。2026-12-16 工作日、12-19 周末、04-05 夏令时结束、09-27 夏令时开始分别验证 288、288、300、276 个时刻，A–H 共 9,216 次局部与全图对照。没有重复车辆 ID、非有限值或负速度。工作日 01、08、13、17 时段每小时的十二个样本在途均值约 498、4,143、3,174、4,110 辆。周末 08 时段约 2,050 辆。这里的流量是模拟参数产生的结果，未按实况逐路校准。
- 再把同一工作日的步长改为 1 秒，从当地午夜到 23:59:59 共 86,400 个时刻、212,254,887 行在途记录。8 个地点共 691,200 次局部查询均与全图按 750 m 筛选的结果一致。210,635,209 次同一行程的连续位置比较通过，最大单秒位移 30.56 m。01、08、13、17 时段逐秒在途均值约 486、4,108、3,162、4,082 辆。该测试只重建基准行程，未运行玩家物理、队列或渲染。

### 四种惠灵顿日历逐秒回放

同一份行程文件分别按当地日历从零时算到次日零时前一秒。每秒检查全图唯一身份、状态范围、位置连续性和 A–H 每处 750 m 内的完整车辆列表。局部计算与全图筛选按行比对，包含位置、朝向、速度与行程。`f5952e7` 和 `b4e2cca` 的行程版本目录名不同，目录内的清单、Worker、分片与锚点逐文件相同。

| 日期 | 当地时长 | 秒数 | 局部比对 | 在途记录行数 | 同行程连续比较 |
|---|---:|---:|---:|---:|---:|
| 2026-12-16 工作日 | 24 小时 | 86,400 | 691,200 | 212,254,887 | 210,635,209 |
| 2026-12-19 周末 | 24 小时 | 86,400 | 691,200 | 172,291,988 | 170,969,868 |
| 2026-04-05 夏令时结束 | 25 小时 | 90,000 | 720,000 | 174,045,906 | 172,710,821 |
| 2026-09-27 夏令时开始 | 23 小时 | 82,800 | 662,400 | 171,405,413 | 170,090,905 |
| 合计 | 96 小时 | 345,600 | 2,764,800 | 729,998,194 | 724,406,803 |

四种日期的比对全部一致，最大单秒位移均为 30.56 m。夏令时结束时有两段 02 时，平均在途约 360 辆和 359 辆。开始时从 01 时跳到 03 时。检测没有发现同一行程在中途消失然后跳回，也没有重复身份、非有限值或负速度。在途记录包含同车多个时刻，不能把它当作车辆数或真实车流。

### 发布包内的浏览器验证

| 场景 | 观测 |
|---|---|
| 单机实况 | `148bd95` 在惠灵顿 A 点按 08:00 进入，有区域行程。清单连续返回 503 后回到本地生成器。切换正常再切回实况后成功恢复。全程无联机 WebSocket |
| 四席分散 | `148bd95`，A–D 分开，早晨、自动，约 10 秒时房主有 43 个本房行程、30 辆详细车。三端附近分别为 14、7、5，全部在房主处找到对应 ID。房主 31 次请求，22 个地理片，累计 1,540,770 B，含清单与锚点。其他人请求分片次数为零，四端均未发送 `residentNear` |
| 连续交接 | `148bd95` 原房主主动离开，第二任被断开且测试禁止其重连。第三人等待保座与补齐道路合计约 18.4 秒后可驾驶。两次各恢复 14 辆本房车。保留房间、轮次、雨天、早晨、挑战和同一辆 AI。第三人再开 8 秒，AI 沿 162 个点的路线继续行驶 |
| 四人同街短测 | `148bd95` 与 `9911aba` 都使用种子 23，早晨、干燥、自动，约 50 秒。定期压缩后，房主平均上行由 46,481 降至 23,720 B/s，候补平均下行由 41,769 降至 19,050 B/s。后一次四端都到第 3,015 步，接触与路口事件数一致，17 次入场检查无重叠。该次跳帧渲染，不计入画面验收 |
| 四人同街 20 分钟 | `9911aba`，同一台 Apple M5 Pro，Chrome 159.0.8154.113，Metal，四个独立上下文，每帧绘制，游戏窗口 900 × 600，关闭卫星影像。1,200.145 秒，59.995 Hz，四端结束步数均为 72,021，各收到 15 次接触和 1,000 次穿越事件。219 次入场检查无重叠，未记录互相等待环，详细车峰值 24。房主物理步 P95 4.0 ms，最大绘制间隔 P95 19.4 ms，房主平均上行 33,332 B/s，候补平均下行 26,867 B/s，另外两席约 6,450 B/s。不能用这台设备推算低端手机表现 |
| 打包 | `9911aba` 的项目 ZIP 为 171,513,683 B，ZCode 本机打包器的上传体为 171,094,289 B，展开 182,992,807 B，3,444 文件，最大文件 14,634,082 B。本地站点健康检查返回 HTTP 200 |
| 新一轮构建 | `f5952e7` 逐个分片对照全日回放输入，清单、道路行程格与锚点均一致。ZCode 本机 `check` 返回 200。项目 ZIP 171,514,152 B，ZCode 本机上传体 171,097,865 B，展开 182,994,874 B，3,444 个文件，最大 14,636,149 B |
| 全图分片读取 | `f5952e7` 本地发布包，按实际浏览器 Worker 读取全部 2,904 格和 333 份路线锚点。727 次跨区域组合查询与同刻全图的最近 48 辆选择逐行比对，7,869 个车辆结果全部一致。回到起点结果仍相同。缓存估算峰值 16,777,128 B，单次组合查询中位 4.5 ms、P95 18.4 ms。这是本机回环网络的结果，不是公网延迟 |
| 本机连续接任 | `f5952e7`，双端同时人为断开后分别在 204 和 212 ms 恢复。原房主主动离开后 53 ms 由 2 号接任，接收 14 辆，天气可由新房主修改。3 号中途加入，2 号断网后 15,122 ms 由 3 号接任，接收 19 辆。所有端的 `residentNear` 和 `residentRows` 计数均为零 |
| 四席分开及接任 | `f5952e7` 的四端位于 A–D。约第 10 秒，房主身边与远端合计 44 辆，其中 29 辆进入详细模拟。三名客机分别看到 14、7、5 个区域行程，逐一与房主相符。32 次行程资源请求均来自房主，零次中央车流查询。另测三人雨天挑战，连续两次接任各恢复 14 辆，并保留同一辆 AI 及 162 点路线。第二次含默认保座共 18,799 ms |
| 公交停靠与碰撞 | `f5952e7`，测试夹具只固定开局时刻为惠灵顿 2026-12-16 07:57:30 及种子 23。真实 Worker 找到模拟班次 `Metlink 21/a/20803/28200`。Bowen Street 第 299 号路线边，第 1,446 步停靠，第 2,046 步离站。两端核对班次、停站事件、信号灯、前后视角、镜头转开、接触和碰撞后的车身。停站到离站共 600 步，10 秒 |
| 道路挑战 | `f5952e7`，两名车手与一辆 AI。挑战路线 14.81 km，AI 在 8 秒内移动约 126 m。第三人在本轮排队，下轮和前两人一起参赛。挑战中公交停靠，结束后同一班次及普通车保持原行程。测试提前触发挑战时间上限，未冒充完整比赛计时 |
| 冷启动交接 | `f5952e7`，两席在 A 和 D，测试专用保座 1.5 秒。第 0 步断开房主，候补已收到玩家位置但尚无交接副本。剩下的一人在原房接任，改为雨天，独自开了 360 步，车速约 9.48 m/s，分片查询三次成功。再用 `DROP_OPENING=1` 同时丢掉第一份车手状态，仍能使用出生位置在第 0 步接任并继续驾驶 |
| 交接边界 | `f5952e7` 包括主动拨回时间后换人、候补保存期间拨回时钟、单机精细车数量限制、迟到的区域查询、带高差的同一路段弯道、道路窗口换索引等 12 项交通交接单测。两种拨回时刻顺序和交接后弯道插值均先复现旧版错误再通过 |
| 项目回归 | `f5952e7` 全量运行 1,036 项，1,035 通过，0 跳过。唯一失败为 `vehicle-dimensions.test.mjs` 中 BMW X7 尾灯侧面轮廓，旧版 `d437771` 已能复现。104 项架构检查、单机完赛、地图坐标、`node verify.js`、`npm run test:race` 与 `npm run test:net` 均完成。物理验证中 25 项与旧参考快照有容差内差异，未改快照 |

### 候补流量与丢失确认

`f5952e7` 在本机同街四席运行 1,200.846 秒，实际步频 59.999 Hz，四端各 21 次接触、1,088 次路口事件，229 次入场无重叠。房主平均上行 44,637 B/s，候补下行 37,728 B/s，另两席 6,689 和 6,668 B/s。超过 30,000 B/s 目标的区间累计约 1,022 秒。雨夜分散组 1,202 秒，136 次入场无重叠，各端 658 次路口事件，候补下行 23,503 B/s。旧构建反复会合组在应用更新时被中断，已记录的 1,142 秒样本显示，候补 41,948 B/s 中交接帧占 37,180 B/s。该段仅用于定位原因，不计入已完成压力组。

`b4e2cca` 保留每秒一次的副本频率，只有已确认、未改变的同一行程路径可以复用。两端分别在 A 和 D，刻意拦截第 4 份确认。第 5 份独立副本含 21 辆车，共 23,363 B。第 6 份恢复复用，含 22 辆，共 8,491 B。按网络格式逐项对照候补还原的全部路径与房主的原路径，一致。随后断开房主并阻止重连，测试保座为 1.5 秒。候补在同一房间与轮次接任，恢复 22 辆，独自加速到约 9.45 m/s。该测试的单帧大小不能代替长测平均带宽。

### 候补优化后的发布包验证

- `b4e2cca` 的 `trips/dbb8ed7f2d8748ae` 目录内，浏览器实读 2,904 个方格与 333 份固定锚点，727 组共 7,869 条车辆结果和全图筛选逐一相同。缓存计费峰值 16,777,128 B，本地查询中位数 2.0 ms、P95 16.8 ms。单机缺清单时回退，重新进入实况时能恢复。
- 四端分开后，三名客机分别有 14、7、5 条行程与房主相符。三人雨天挑战两次交接分别恢复 14 辆，保留同一辆 AI 和 162 点路线。第二次接任含 15 秒保座与道路加载共 18,262 ms。即使在开局丢掉首份车手状态和全部副本，最后一人仍能接手，改成雨天后开出 360 步。另测模拟 21 路在 Bowen Street 第 1,431 步停靠、第 2,031 步离站，停靠 10 秒。道路挑战中途加入、环境切换和车体接触均通过。
- 本机双端同时断开，分别在 211 ms 和 204 ms 收到恢复。首次主动离开在 35 ms 后接任，下一次断网在 15,040 ms 后接任。全程只有当前房主读取行程。此处为测试主动关闭连接，公网自然超时另列。
- 核对 1,040 项自动测试，1,039 通过、无跳过。唯一失败仍是两次对照都存在的 BMW X7 尾灯侧面轮廓。104 项架构检查、单机完赛、地图坐标、`node verify.js`、赛道和网络回归都通过。新西兰站本地 ZCode 健康检查返回 200。项目 ZIP 171,516,075 B，ZCode 上传包 171,096,575 B，展开 182,998,936 B，文件数 3,444，最大单文件 14,639,432 B。

### 完整压力对照 · `b4e2cca`

本机 Apple M5 Pro，Chrome 159.0.8154.113，ANGLE Metal。各组使用同一发布包、种子 23、每个车手一个独立浏览器上下文。900 × 600、低画质、关闭影像、每帧绘制，各组分别运行。单独的后台行程测试没有启动驾驶渲染。房主物理步和各端绘制间隔使用 P95，流量按窗口实收 WebSocket 应用字节除以实测时长，1 KB 为 1,000 B。候补下行已经包含副本，不能把副本列再加一次。每组 1,200 秒以上，具体命令见 W20、W46。

| 场景 | 房主 Hz | 物理 ms | 最慢端绘制 ms | 房主上行 KB/s | 候补下行 KB/s | 其中副本 KB/s | 入场 | 房主路口事件 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 四人同街 | 59.998 | 3.0 | 18.0 | 22.85 | 15.99 | 9.26 | 221 | 1,063 |
| 四人分散，雨夜繁忙 | 59.998 | 4.0 | 18.6 | 12.40 | 10.99 | 6.93 | 135 | 724 |
| 四人反复会合 | 59.998 | 3.5 | 18.5 | 19.18 | 16.03 | 11.27 | 563 | 1,149 |
| 四人弱网，自动 | 59.993 | 3.8 | 19.1 | 22.49 | 15.84 | 9.22 | 217 | 1,079 |
| 四人弱网，稀疏 | 59.999 | 2.5 | 17.7 | 10.65 | 9.16 | 5.16 | 28 | 162 |
| 双人弱网，自动 | 59.999 | 1.5 | 17.8 | 13.20 | 13.13 | 8.02 | 218 | 1,077 |
| 双人弱网，稀疏 | 59.999 | 1.1 | 17.9 | 6.69 | 6.65 | 4.14 | 29 | 157 |
| 四人复位 | 59.998 | 1.7 | 18.0 | 23.88 | 19.57 | 13.64 | 461 | 2,349 |

- 累计 9,610.95 秒、576,636 个房主物理步。1,872 次入场检查没有重叠，未测到接地错误或互相等待环。客机合计核对 7,850 个按发布步对齐的行程集合。9,063 份交接副本收到 9,063 次确认，其中 9,029 份复用了上一份的路径。同街候补总下行从 37,728 降到 15,988 B/s，约减少 58%。两次运行入场时刻和车辆数量并非逐帧相同。
- 会合组按测试锚点传送，十轮合计 20 次换区，整组完成一次用时 14.29–32.44 秒。复位组每人 20 次，共 80 次，最迟在 3.17 秒内的下一次采样看到一致状态。四人同街记录 19 次接触，各端接触顺序与路口事件相符。
- 弱网测试给第 2 席的双向二进制驾驶帧各增加 125 ms 延时，另让第 3 席断开并在至少 5 秒后才允许重连。双人时断开第 2 席。四组按表中顺序在 9.261、9.038、9.031、9.027 秒确认恢复，断线期间分别错过 4、1、3、1 次路口事件。重新接收基线后的样本差值没有扩大，零次接触顺序异常。延时设置不作用于全部网络请求。
- 仍有 6 次所有页面同时超过 100 ms 未绘制，单个上下文 JS 堆最高约 1,475 MB。这里记录实际停顿和内存消耗，不能仅用 P95 达标推断每一帧都流畅。

### 两个房间、空房清理与定期副本

- [两房隔离测试](../tests/road-handover.test.mjs)在一个本机中继上同时创建两个道路房，使用相同的席位编号、轮次、任期和副本序号。甲房发送的副本只有甲房候补能确认。甲房先交接再清空，原两名玩家的旧票据均无法恢复已结束的房间。乙房仍可正常确认、交接，最后一人离开后同样清空。这里是中继协议测试。
- 在 `cd54609` 运行 `365 490 --disconnect` 的功能短测。两端共对齐 2 次，核对 35 个路口事件的顺序。至第 21,900 步，183 次查询成功，无过期或失败。两次采样里最老的副本落后 55 步。断开原房主且不发送离开帧，候补用第 167 份定期副本，经过 15,023 ms 成为同房最后一名车手，恢复同一条行程。再驾驶 300 步测得约 7.75 m/s。短测时本机另有浏览器功能测试，不用于估计渲染性能。

**尚需分别验证的边界**　低端手机、不同硬件的渲染、实际路口配时与分时流量校准、真实线上多房长期并发及全国跨区驾驶不能由以上样本代替。跨站扩展按 [P00–P07](./主站与本地扩展包计划.md) 执行。
