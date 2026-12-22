# 站点总览与部署（三站架构）

> **发布红线（2026-12-11 用户明令）**：**除非用户明确声明要公开发布，否则一律不往线上三站部署**
> （不跑 `zcode-site deploy`、不挂部署重试队列、不因「改了代码/修了 bug」自动顺手发布）。
> 日常改动、修复和验证在本地进行。`npm run preview` 起本地预览（沿用三常驻端口：缺省新西兰站
> 8137=stage-wellington，`WEB_SITE=base|japan|main` → 8138/8139/8140；工作树直构、含未提交改动，
> 监听 src/ 存盘自动重建 ~16s，浏览器刷新即见，无需部署；一次只跑一个口味）。`npm run build` 直接更新工作区的新西兰站，供
> 8137 / 8138 / 8139 常驻服务器调试。只有用户当次明确说「发布 / 部署上线」时，才按下文流程
> 串行发布三站，发完核对线上 BUILD 并恢复仓库根 `.zcode-site.json` 指向主站。

公开部署是**三个自含站**（ZCode Sites，包 ≤200MB / 解压 ≤400MB / 单文件 ≤25MB），2026-12-11 起生效。
各站分别构建。站与站之间提供
主界面右上一排互跳链接（见下「站点互联」）。逐城/逐国的数据管线文档不变，见文末索引。

主菜单统一为「出发地选择器」（原新西兰站 16 区 picker，2026-12-23 推广到全部口味）：
大区/城市/赛道按组渲染成芯片列 + 搜索 + 目的地列表，车库竖排网格 + 底部通栏出发准备。
分组随口味自动增减：HD=北/南岛；japan=东/西日本；base=拉力/赛道/北京；main=以上并集。
实现见 `src/js/presentation/hud/532-nz-picker.js`（全口味打包），CSS `src/ui/nz-picker.css` 两模板共用。

## 日本站构建

公开版使用 `JAPAN_SITE_SLIM=1 WEB_SITE=japan node build.js --web .zcode-site/stage-japan`。请使用空目录，避免混入旧版地图。全量预览请另建目录。发布脚本检查单文件和解压总量，压缩包仍须满足平台限制。

## 三个站

| 站 | URL | 口味 | 内容 | 体量（实测） |
|---|---|---|---|---|
| 主站 | <https://jianlou-racing-0ylw.zai.site> | `WEB_SITE=base` | 真实赛道 + 随机拉力 + 北京全市 | 页面 3.5MB + 2 包 17.5MB |
| 日本站 | <https://japan-8peq.zai.site> | `WEB_SITE=japan` | 公开版预装东京、大阪和全国干线 | 页面 3.3MB + 全量版仅供本地使用 |
| 新西兰站 | <https://nz-satellite-59uw.zai.site> | `npm run build:zcode` | 16 区全国路网、惠灵顿 HD 和精测成果，在线影像与按需高程 | [61 块精测样本](./nz-map-roadmap.md#15-本地版与-zcode-实测) ZIP 175.99 MB，解压 181.73 MB |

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
node tools/build-japan-stage.js             # → .zcode-site/stage-japan
npm run build:zcode                        # → .zcode-site/stage-wellington-zcode 及同名 ZIP

# 2) 部署——一律显式 --site <id>（无状态，不依赖本地链接文件；隔离目录法已废弃——
#    .zcode-site/ 不入库，目录里的 .zcode-site.json 一旦丢失，默认部署会静默打到链接站=主站，
#    连发日/新两次就会把主站顶成新西兰内容，2026-12-11 踩过并靠重发主站恢复）。
#    站点 id 用 `zcode-site list` 核对；仓库根的 .zcode-site.json 链接恒指主站
#    （CLI 每次 deploy——即使带 --site——都会把仓库根链接改成刚部署的那个站；三站发完必须 checkout/改回主站）
# 仅在明确授权后逐站执行。ZCODE_CLI 指向本地 zcode-site.mjs。
node tools/publish.mjs base --publish=2129560484554981376
node tools/publish.mjs japan --publish=2131165573609676800
node tools/publish.mjs nz --publish=2131165758393933824
```

**新西兰站道路房**　当前构建同端口提供地图、导航、WebSocket 和常驻车流，房间码在新西兰站内使用。普通首页默认开放多人入口，房间上限 4 人。后台图从本机地图生成。可将 RELAY_RESIDENT_STATE 指向站点目录外的持久卷，默认临时目录仅供实例内恢复。主站和日本站仍使用原有主站中继。

**新西兰站**　`npm run build` 供本地试驾，完整地图和高程保留在 `.zcode-site/stage-wellington/`。部署脚本 `tools/build-wellington-stage.js` 及兼容入口 `tools/build-wellington-site-stage.js` 都只刷新独立的 `stage-wellington-zcode` 和同名 ZIP。使用 `npm run build:zcode -- --ref origin/main` 选择本地已知的主线提交。脚本引用本机地图，读取 Git 快照中的代码和静态服务。每次都会检查 ZIP、解压目录和最大文件字节数，通过解压校验后再替换部署产物。地图数据会随测区增长，发布时以本次构建输出为准。使用 `PORT=8148 .zcode-site/stage-wellington-zcode/start.sh` 预览。站点须以原始 gzip 文件提供地图，禁止对其额外设置 HTTP `Content-Encoding: gzip`。详见[高程和缓存测试](./nz-map.md#本地地图和-zcode-部署包)。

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
- 模板两侧（page.html / page-wellington-hd.html）各有一份 nav 元素 + `.home-sites` CSS；
  `[hidden]{display:none}` 必须显式写——`.home-sites{display:flex}` 会盖掉 UA 的 hidden 规则。
- 源码注释里不要出现 `@@xx@@` 字样：assemble 的占位符残留检查会对拼好的 HTML 全文正则，
  注释带这个形态会被误报「没登记的占位符」。

## 文档索引

- 数据管线：[beijing-map.md](./beijing-map.md) · [tokyo-map.md](./tokyo-map.md) ·
  [wellington-map.md](./wellington-map.md) · 三城对照 [city-map-data.md](./city-map-data.md)
- 全国站：日本 [japan-map.md](./japan-map.md)（v74 体积工程留档）· 新西兰
  [nz-map.md](./nz-map.md)（融合站）· 惠灵顿 HD [wellington-hd.md](./wellington-hd.md)
  （影像在线瓦片、路面找平、单图门控）
- 部署流水记录与踩坑：仓库外 `.zcode/notes.md`（本地，不入库）
