# 站点总览与部署（三站架构）

> **发布红线（2026-12-11 用户明令）**：**除非用户明确声明要公开发布，否则一律不往线上三站部署**
> （不跑 `zcode-site deploy`、不挂部署重试队列、不因「改了代码/修了 bug」自动顺手发布）。
> 日常改动、修复和验证在本地进行。`npm run preview` 起本地预览（沿用三常驻端口：缺省新西兰站
> 8137=stage-wellington，`WEB_SITE=base|japan|main` → 8138/8139/8140；工作树直构、含未提交改动，
> 监听 src/ 存盘自动重建 ~16s，浏览器刷新即见，无需部署；一次只跑一个口味）。`npm run build` 直接更新工作区的新西兰站，供
> 8137 / 8138 / 8139 常驻服务器调试。只有用户当次明确说「发布 / 部署上线」时，才按下文流程
> 发布明确指定的站点。若要求多站发布，逐站串行执行。每站都核对线上 BUILD 和本地链接恢复情况。

公开部署分为三个 ZCode Sites 站点。项目按 ZIP ≤200,000,000 B、解压 ≤400,000,000 B、单文件 ≤25,000,000 B 做构建预算，各脚本的实际字节检查见[新西兰站构建器](./build-wellington-stage.js)和[发布脚本](./publish.mjs)。
各站分别构建。站与站之间提供
主界面右上一排互跳链接（见下「站点互联」）。逐城/逐国的数据管线文档不变，见文末索引。

主菜单统一为「出发地选择器」（原新西兰站 16 区 picker，2026-12-23 推广到全部口味）：
大区/城市/赛道按组渲染成芯片列 + 搜索 + 目的地列表，车库竖排网格 + 底部通栏出发准备。
分组随口味自动增减：HD=北/南岛；japan=东/西日本；base=拉力/赛道/北京；main=以上并集。
实现见 `src/js/presentation/hud/532-nz-picker.js`（全口味打包），CSS `src/ui/nz-picker.css` 各站共用。

## 日本站构建

日本站用 `node tools/build-japan-stage.js --slim` 从已提交版本生成 `.zcode-site/stage-japan-public/`。省略 `--slim` 生成本地全量预览 `stage-japan/`，发布脚本只读取前一个目录。

## 三个站

本表只描述现网。[统一入口和本地扩展包规划](../reference/主站与本地扩展包计划.md)要求未来主站默认新西兰、可读玩家本地扩展。可选包由站外渠道获得，不随部署 ZIP 上传。站点配额仍约束启动程序和默认内容。切换来源前须测试文件授权、重新导入和旧链接。日本站本阶段保持现状。

| 站 | URL | 口味 | 内容 | 体量（实测） |
|---|---|---|---|---|
| 主站 | <https://jianlou-racing-0ylw.zai.site> | `WEB_SITE=base` | 真实赛道 + 随机拉力 + 北京全市 | 页面 3.5MB + 2 包 26.2MB |
| 日本站 | <https://japan-8peq.zai.site> | `WEB_SITE=japan` | 公开版预装东京、大阪和全国干线 | 页面 3.5MB + 13 包 96.5MB |
| 新西兰站 | <https://nz-satellite-59uw.zai.site> | `npm run build:zcode` | 16 区全国路网、惠灵顿 HD、在线影像、按需高程、惠灵顿四人道路房、按需车流和自动接任 | `4a3d95e` 本机复原包共 3,444 个文件，ZIP 172,043,038 B，解压 185,796,227 B，最大文件 17,436,723 B |

缺席内容自动隐藏：base 站无日/新索引 → 全国发车卡与地区页签不渲染（`nationShipped` 双门：索引注册
+ `CITY_WEB_PACKS` 带该国包）；japan 站无北京包 → 北京入口不可用；nz 站走 `window.WELLINGTON_HD`
单图门控剔除一切静态赛段。新西兰站使用[网页构建](./wellington-hd.md)。通用浏览器测试可用 `node build.js --offline` 单独生成 `.map-cache/browser-smoke.html`。

**卫星影像零自托管**：三站都不存任何影像字节——影像全部是浏览器运行时直连 Esri
`server.arcgisonline.com`（负缓存 404 + LRU 256，UI 挂 Esri/Maxar 署名链接）。新西兰站：惠灵顿
地面 + 全国漫游地面（`proj.nz` aeqd）贴实时瓦片；日本站：全国漫游地面贴实时瓦片（`proj.japan`
aeqd，29eacc1+3d856ef）+ 大地图「卫星影像」层（511 同源）。近景 z19（0.22 m/px），远景 z16 滑动
画布；**灰占位回退（522cc5e）**：Esri 无覆盖区回 200 灰板「Map data not yet available」（乡野
常态，东京城区才有真 z19——只验状态码全 200 是假阳性），063 探针判占位后按缺图负缓存、逐层回退
下一层实图。投影按世界 id（`cityApi.id`）查注入配置 proj 表（build.js `ESRI_LIVE`，aeqd 参数与
src/data/{japan,nz}.js `*_AEQ` 同帧），未列出的世界走 UTM 惠灵顿口径。**063-imagery 不在
BLOCKS**——HD 走 hdSources、japan 口径由 buildWeb 显式拼接；给新分站上地面影像 = 注入
IMAGERY_LIVE + 拼 063 两步都要做。

新西兰站的 7 条赛道和日本站的筑波、铃鹿、富士、冈山使用 OSM 主环中心线；全国地图中的
赛道入口从直道进入自由漫游，并通过联络线连接公路网。主站「新西兰」分类提供 Manfeild
以及 6 条复用同一份 OSM 中心线的独立赛道（RT12–RT17），支持计时和 AI 比赛。

## 构建与部署

> **默认不部署**：以下 `deploy` 命令仅在用户明确声明「公开发布 / 部署上线」时执行；
> 平时只跑第 1 步刷新本地 stage，禁止挂后台退避重试或自动连发（平台限流 10 次/小时/账号）。

```sh
# 1) 从 Git 已提交的快照组装部署目录
node tools/build-site-stage.js              # → .zcode-site/stage（base）
node tools/build-japan-stage.js --slim     # → .zcode-site/stage-japan-public
npm run build:zcode                        # → .zcode-site/stage-wellington-zcode 及同名 ZIP

# 2) 部署——一律显式 --site <id>（无状态，不依赖本地链接文件；隔离目录法已废弃——
#    .zcode-site/ 不入库，目录里的 .zcode-site.json 一旦丢失，默认部署会静默打到链接站=主站，
#    连发日/新两次就会把主站顶成新西兰内容，2026-12-11 踩过并靠重发主站恢复）。
#    站点 id 用 `zcode-site list` 核对；仓库根的 .zcode-site.json 链接恒指主站
#    tools/publish.mjs 会在 finally 中恢复发布前的链接文件，执行后再核对一次。
# 下列命令是三个独立目标，按发布范围选用。ZCODE_CLI 指向本地 zcode-site.mjs。
node tools/publish.mjs base --publish=2129560484554981376
node tools/publish.mjs japan --publish=2131165573609676800
node tools/publish.mjs nz --publish=2131165758393933824
```

<a id="nz-road-runtime"></a>

### 新西兰站道路房与 ZCode 运行条件

**当前线上版本**　2026-12-26 发布并核对新西兰站 `2131165758393933824`，部署 `2136745278455922688`（函数版本 56），网页 BUILD `0b371b2`，行程目录 `trips/77e8ed51827a03f6`（list.json 200），线上 200。本次仅更新新西兰站，主站与日本站保持 `4a3d95e`。**部署包取自 `0b371b2`（今日全量验收绿的那个构建）而非当时 HEAD**——HEAD 已并入并行会话未验证的 UI 批量与交通权重变更（`ce2b5de` 合并），按"部署=已验证候选"纪律排除，随下一轮验证上线。上线内容：NPC 倒车让出（60 秒深僵局逃生，"不能卡住"）、清场根治（任何档位窗口重建不清场+行程区边界原地换源）、解堵阈值 5 秒与双向借道、Honda CR-V 整车系、接任降级区域车停滞修复。验收：Node 1288/1289、功能 11/11（road-challenge 首次通过）、压力 8/8、midnight-3h 断线接任（22:00→01:00 越午夜，峰值 152 辆）——见[交通开发进度](../reference/NPC交通开发进度.md)。**回退点**：上一版部署 `2135951874930237440`（BUILD `388c6d7`）。公网双端 300 秒恢复与两种接任的核对按[公网证据](../reference/惠灵顿大区联机与NPC实施手册.md#trip-results)惯例以真实双端手动核对（夹具守卫仅支持本地站点，为既有设计）。

**上一版记录（2026-12-24）**　新西兰站 `2131165758393933824`，部署 `2135951874930237440`（函数版本 55），网页 BUILD `388c6d7`，行程目录 `trips/0680f8b00f4614fb`（list.json 200）。本次仅更新新西兰站，主站与日本站保持 `4a3d95e`。上线内容：车库数值行去滑块（读数框左右拖动按网格步进、双击行内输入、通栏布局）。`8e5a954`、`388c6d7` 尚未推送 origin，部署包取自本地 HEAD。

**上一版记录（2026-12-24）**　新西兰站部署 `2135942179721043968`（函数版本 54），网页 BUILD `8e5a954`，行程目录 `trips/58a863f720d8ad52`。上线内容：车库自定义面板四轮迭代（实时 3D 预览滚轮/手势缩放探索细节、切样式保持视角、拖转两轴同手感、轮组表单前后轴分列）与 A3 拉力版电影涂装可摘除开关。

**上一版记录（2026-12-23 08:12 UTC 核对）**　新西兰站 `2131165758393933824`，网页 BUILD `4a3d95e`，行程目录 `trips/f4514f08c971da29`（graph `8e0d64a6…`）。本版为三站全量发布，`07eb69d` 续程修复已随主线 `4a3d95e` 上线；分支候选 `cd54609` 仍未发布。[10 秒解堵与驾驶偏好](../reference/惠灵顿大区联机与NPC实施手册.md#traffic-driving)未包含在该部署中，按[交通开发进度](../reference/NPC交通开发进度.md)复查 Melling Link 后再发下一版。

**三站全量发布记录（2026-12-23）**　用户明确要求发布已提交内容，HEAD `4a3d95e` 逐站串行发布：主站部署 `2135649135273689088`（函数版本 117，上传包 30,965,195 B）、日本站部署 `2135649396197146624`（函数版本 26，19 文件解压 114,091,994 B）、新西兰站部署 `2135649739365670912`（函数版本 53，3,444 文件解压 185,796,227 B，ZIP 172,043,038 B）。三站线上 BUILD 均核对为 `4a3d95e`，发布后 `.zcode-site.json` 链接恢复指主站。上线内容包括 A3 Sportback 拉力车重建、Supra JZA80 车身、E46 双门 11 款、三代 GT-R 标定、MX-5 ND 车系与车型子菜单等；工作树未提交的交通改动未带上。

**首次按需版发布记录**　2026-12-23 惠灵顿时间，新西兰站 `2131165758393933824` 的部署 `2135464846098685952`，函数版本 51，网页 BUILD `f5952e7`，行程目录 `trips/f5012dfd1a66b324`。旧版 `d437771` 对应部署 `2135438214013116416`。本次仅更新新西兰站，主站及日本站保持原状。 两端在公网实际跨过 300 秒后恢复，先后完成主动离开和超时交接，见[公网证据](../reference/惠灵顿大区联机与NPC实施手册.md#trip-results)。

新西兰站用同一端口提供地图、导航和同源 `/ws`。邀请码在新西兰站使用，最多四人。主站和日本站仍使用主站中继。对照[构建脚本](./build-wellington-stage.js)、[旧版运行记录](../reference/惠灵顿大区联机与NPC实施手册.md#traffic-evidence)与[按需版实测](../reference/惠灵顿大区联机与NPC实施手册.md#trip-results)排查。先读取网页的 `window.BUILD.hash`，再按构建模式选择检查项。

| 状态 | 适用范围与行为 | 验证办法 |
|---|---|---|
| 站点进程 | [ZCode Sites 官方说明](https://zcode.z.ai/cn/docs/agents#部署为网站)列明单个 HTTP 服务、1 vCPU、1 GB 内存。`/data` 重启清空，未给出固定的无访问休眠时长 | 仅常驻版记录相同 BUILD 下两次开局的 `residentSeconds` 和服务端时间，期间关闭自己的连接。时钟回退需查部署及实例日志，不能仅凭两次读数断言原因 |
| WebSocket | [官方部署指南](https://github.com/zai-org/ZCode/blob/main/apps/zcode-cli/packages/zcode-site-plugin/skills/site-deploy/references/app-types.md#platform-specifics-for-every-server)写明请求有 300 秒上限。一次持续收发的公网连接在 300.34 秒关闭 | 保持原页面，观测 `resume → resumed`、原席位、轮次、天气和车辆基线。中继默认保座 15 秒，客户端重试窗口 14.5 秒。连续开两次新房不能验证重连 |
| 常驻模式 `resident` | 旧版 `d437771` 的 `start.sh` 设置 `RELAY_ROAD_ROOMS=1`、`RELAY_ROAD_CAPACITY=4` 和 `RELAY_RESIDENT_GRAPH`。一份 `wellington-traffic.gz` 供该进程内各房共享。进程存活即可推进，无需浏览器保活 | 默认每 30 秒写一次 `RELAY_RESIDENT_STATE`。路径为 `${TMPDIR:-/tmp}/nz-wellington/traffic.json`，必须在站点目录外。可用检查点须匹配图与配置，重启最多追赶 60 秒。容器更换时可能从模拟 08:00 重建 |
| 按需模式 `trips` | `a4b2ce5` 正在使用。`start.sh` 清除两个 `RELAY_RESIDENT_*` 环境变量，保留同源中继。单机实况和房主在 Web Worker 内读取附近行程。空房没有逐车模拟、区域图或存档 | 核对 `trips/<版本>/list.json`、Worker 与分片请求。客机不启动第二份近车模拟。房主主动离开或保座到期，按加入顺序自动转给在线且已加载的玩家。最后一人离开或过期释放本房事件 |

**本地验证**　按需版使用已提交代码和本机地图。普通预览与发布包的入口有别。测试发布包需实际运行下述 `start.sh`。

```sh
npm run build:zcode -- --ref HEAD --traffic=trips
RELAY_HOST=127.0.0.1 PORT=8148 .zcode-site/stage-wellington-zcode/start.sh
```

对照旧模式时，停掉本机预览后再重新构建。常驻版每个独立预览使用单独的状态目录，恢复测试才复用同一路径。

```sh
npm run build:zcode -- --ref d437771 --traffic=resident
D=$(mktemp -d)
RELAY_HOST=127.0.0.1 PORT=8148 RELAY_RESIDENT_STATE="$D/traffic.json" \
  .zcode-site/stage-wellington-zcode/start.sh
```

**发布后核对**　访问指定站点核对 `window.BUILD.hash`。用两个独立浏览器加入同一房，检查连接地址为 `wss://nz-satellite-59uw.zai.site/ws`，核对同车行程、信号相位、房主改天气和至少一次跨 300 秒的恢复。日志只记匿名计时和结果，不保存票据、房间码和完整消息。回退时按已知正常的提交重建并只替换目标站点。换版会影响内存中的房间，发布前留出退出时间。

**选择版本**　省略 `--traffic` 时，构建器在选定快照有行程编译器时使用 `trips`。旧快照仍按原能力构建。显式指定不支持的模式会失败。需要回退时选定原提交和同版地图，核对产物与线上 BUILD。直接删除环境变量不能给旧版补齐分片和 Worker。

**上线预算**　本机 ZCode Sites 工具在本轮检查时对上传的 tar.gz、展开和单文件分别限制 200、400、25 MiB，另有 20,000 个文件和深度 32 的上限。200 MiB 等于 209,715,200 B。项目的 ZIP 预检与实际上传采用不同格式，要同时核对。`f5952e7` 的项目 ZIP 为 171,514,152 B，ZCode 实际上传体 171,097,865 B。扩大至全国还要考虑文件数量与请求开销，不能按大区数直接复制整套分片。站外扩展包只在玩家电脑选取，其文件不进入网站上传目录，详见[部署与扩展包计划](../reference/主站与本地扩展包计划.md)。

### 各站构建补充

**新西兰站**　`npm run build` 供本地试驾，完整地图和高程保留在 `.zcode-site/stage-wellington/`。部署脚本 `tools/build-wellington-stage.js` 及兼容入口 `tools/build-wellington-site-stage.js` 都只刷新独立的 `stage-wellington-zcode` 和同名 ZIP。使用 `npm run build:zcode -- --ref origin/main` 选择本地已知的主线提交。脚本引用本机地图，读取 Git 快照中的代码和静态服务。每次都会检查 ZIP、解压目录和最大文件字节数，通过解压校验后再替换部署产物。地图数据会随测区增长，发布时以本次构建输出为准。本地预览见[两种模式的本地验证](#nz-road-runtime)。站点须以原始 gzip 文件提供地图，禁止对其额外设置 HTTP `Content-Encoding: gzip`。详见[高程和缓存测试](./nz-map.md#本地地图和-zcode-部署包)。

**主站服务器形态（2026-12-11 联机房间赛起）**：主站不再是静态模板——start.sh 起**单进程 node**
（`server/relay.mjs`，随仓库入快照）：同一端口既发静态页面又做**联机房间中继**（WS 升级 `/ws`，
零游戏逻辑，只做建房/按码加入/字节路由）。主站和日本站共用主站的房间池：分站构建注入
`window.NET_RELAY=<主站URL>`（build.js 的 `NET_RELAY_MAIN`，换主站域名时与 WORLD_SITES 一起改）；
主站（base 口味）不注入、客户端用同源。主站部署后记得实测
`wss://jianlou-racing-0ylw.zai.site/ws` 建房/入房/二进制路由（/tmp/live-relay-test.mjs 式的双客户端脚本）。

纪律：

- 部署目录从 `git archive` 组装（默认 HEAD）——**先提交再刷新 stage**，线上内容恒等于已提交主线；用户
  并行在途的未提交改动天然不带上线（要带就等提交后）。
- 用户 WIP 与发布改动同文件并存时（有过 445 撞名、本轮 build.js/530/page.html 三处并存）：别
  `git add -A`，用 `git hash-object -w` 拼「HEAD+本特性」版本走 `git update-index --cacheinfo`
  selective staging，工作树原样留给对方。
- 8137（nz）使用本地完整地图，8138（base）和 8139（japan）使用对应目录。新西兰部署包用单独的 8148 预览。

## 站点互联（f2e30f8）

主菜单页签行右端「更多地图」互跳导航：每站挂另外两站的链接（普通跳转，对方站头部有回跳）。

- **唯一维护点 = build.js 顶部 `WORLD_SITES` 表**（base/japan/nz 三张清单，线上站号写死在里面；
  换域名/改站名只动这张表，再同步本文与各分站文档的 URL）。
- 分站构建把对应清单注入 `window.WORLD_SITES`（数据块头，先于 061/530 消费）；
  530-menus.js 模块作用域读它填充 `#home-sites` nav；缺席时导航保持 `hidden`——单文件产物与
  全量 main 构建不注入、不渲染。
- 所有站点共用 `src/page.html` 的 nav 元素和 `.home-sites` CSS。独占功能用 `{{#nz}}…{{/nz}}` 或 `{{#base}}…{{/base}}` 标记，不能嵌套。base 包含主站、日本站和离线版。
  `[hidden]{display:none}` 必须显式写——`.home-sites{display:flex}` 会盖掉 UA 的 hidden 规则。
- 源码注释里不要出现 `@@xx@@` 字样：assemble 的占位符残留检查会对拼好的 HTML 全文正则，
  注释带这个形态会被误报「没登记的占位符」。

## 文档索引

- 联机与车流见[多人混合驾驶计划](../reference/部署版多人联机与NPC混合驾驶计划.md)和[实施手册](../reference/惠灵顿大区联机与NPC实施手册.md)。

- 数据管线：[beijing-map.md](./beijing-map.md) · [tokyo-map.md](./tokyo-map.md) ·
  [wellington-map.md](./wellington-map.md) · 三城对照 [city-map-data.md](./city-map-data.md)
- 全国站：日本 [japan-map.md](./japan-map.md)（v74 体积工程留档）· 新西兰
  [nz-map.md](./nz-map.md)（融合站）· 惠灵顿 HD [wellington-hd.md](./wellington-hd.md)
  （影像在线瓦片、路面找平、单图门控）
- 部署流水记录与踩坑：仓库外 `.zcode/notes.md`（本地，不入库）
