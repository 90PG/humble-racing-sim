# 全日本地图（干线底图 + 47 都道府県包 · 一个连续世界）

日本全国是一条 **cityMap 连续世界**（`src/js/world/road-network/061-japan.js`）：全国干线底图常驻，47 都道府県全细节包按
玩家/导航路线周边 ≤4 県换驻，跨県驾驶无缝。数据生成管线是 `tools/import-tokyo.py` 的全国泛化版
（`import-japan.py`），**東京旧単城管线已并入**（东京 = 47 県之一，`jp-tokyo`）。

与北京/惠灵顿（各自独立城市、数据内嵌页面）不同，日本包是裸 `.gz` 走 `maps/` 目录 **不入库**
（`.gitignore`），仓库入库的是：注册表、导入器、索引与本文件——`tools/japan-build-all.sh` 一键再生成。
部署（`tools/build-site-stage.js`）时从工作树把 `maps/jp-*.gz` 拷进 stage 并校验清单。

## 东京新常盤橋的排查记录

截图位置为 `35.687485, 139.769492`，游戏内约为 `X 205184 Z 88047`，落在桥旁的日本桥川水域。
直接输入平面坐标会吸附到上方首都高速。输入 `X 205184 Z 88047 Y 4.7` 或粘贴含海拔的 HUD，
可选择更接近该高度的下层江户通。车辆始终复位到路面样点，Y 用于选层。

| 证据 | 可用信息 | 局限 |
|---|---|---|
| [Geofabrik 关东提取包](https://download.geofabrik.de/asia/japan/kanto.html) · © OpenStreetMap contributors | [新常盤橋西南向](https://www.openstreetmap.org/way/203035346)、[东北向](https://www.openstreetmap.org/way/203035347) 标记 `bridge=yes`、`layer=1`，上方 [首都高速](https://www.openstreetmap.org/way/24039781) 及 [对向车道](https://www.openstreetmap.org/way/44805845) 标记 `layer=3` | [layer](https://wiki.openstreetmap.org/wiki/Key:layer) 表示相对顺序。这四条路没有提供完整桥面纵断面 |
| [日本国土地理院 DEM](https://maps.gsi.go.jp/development/ichiran.html) 和全国 Copernicus GLO-90 | 东京[区域地形包](build-region-dem.py)读取 `GSI dem z12`，游戏内网格间距 40 米 | 同一个平面位置只给一个地表高度。局部点云标定过的道路另走实测剖面，这两幅桥面没有实测剖面 |
| [OSM 面与线导入](import-japan.py) | 水域多边形给出岸线与岛屿，河流中心线补足视觉细节 | 水面、河床深度和桥墩由游戏估算。只用明确水域面判断落水，卫星影像只提供地面纹理 |

本地 `.map-cache/japan/kanto-latest.osm.pbf` 的 OSM 复制时间戳为 2026-12-09 21:20:55 UTC。
在线 OSM 随编辑变化。桥梁相对高度由导入器按跨度和层次估算，再沿路网延伸到引道。
旧版把普通桥身的抬升限制在沿线最高地形上方 0.5 米，另加 0.16 米铺装，引道保留原来的抬升高度。以 203035347 和
203035348 的接头为例，包内两侧都抬高 5 米，旧版运行时分别为约 5.45 米、9.85 米。

[桥面处理](../src/js/world/road-network/bridge-profiles.mjs) 沿共享节点调整正抬升引道，受原始高度和未改动的边界限制，
以 5% 作为过渡坡度目标。真正横跨其他道路且有原始高度差的桥，在交叉点保留分层。
高速公路、隧道和已有专用剖面的道路保留原高度。路面、护栏和轮胎读取同一组修正结果。
[接地检测](../src/js/world/terrain/130-ground.js) 按实际采样跨度找全路段，避免错过长路段末端。

可用 [osmium](https://osmcode.org/osmium-tool/) 查本地源数据。第一条命令读快照时间，第二条只输出相邻的桥梁与引道。包内局部节点编号与 OSM 原始编号不同，可对照同一条 way 的首尾节点及方向。

```sh
osmium fileinfo -g header.option.osmosis_replication_timestamp .map-cache/japan/kanto-latest.osm.pbf
osmium getid .map-cache/japan/kanto-latest.osm.pbf w203035346 w203035347 w203035348 w203035351 w1254563380 w392936653 w24039781 w44805845 -f opl
```

### 验证与限制

- `node --test tests/road-network.test.mjs` 复查路口、桥头、分层、地形内环和轮胎接地。
- `python3 tests/web-maps.py <日本网页目录> <惠灵顿HD网页目录>` 用 Chrome 检查东京、大阪、千叶和惠灵顿。需要本地地图包、Python Playwright 和 Chrome。
- 此次东京和大阪两个窗口中，分别有 6,113 和 5,839 组含桥道路的共享节点。修正后各组内最大垂直差为 0。该检查只评价有共同节点的连接，无法发现漏绘的道路。
- [跨线桥筛查](../tests/audit-bridge-crossings.js) 随网页测试执行。它从地图包原始折线独立计算交点处的相对抬升量，只检查普通桥与地面道路，排除距端点或路口 6 米内的交叉、夹角正弦小于 0.3 的近似平行道路，以及输入相对高差小于 4.5 米的交叉。同一对道路多次交叉时取最低值。另有六个固定交点，防止筛查范围改变时漏掉已有样例。
- 东京 920 对、大阪 1,012 对。加入跨线桥保护前，1,755 对的路面高差低于 4.5 米。加入后只剩东京 [41971672](https://www.openstreetmap.org/way/41971672) 上两处。下方为 227384374（`X 191315 Z 94910`，约 4.488 米）和 31887387（`X 191312 Z 94923`，约 4.494 米）。两处输入相对高差都是 4.5 米。
- 4.5 米是游戏内上下路面的高差筛查值，包含桥板厚度，不能当作现实通行限高。原包的抬升量以 0.1 米量化，测试会列出低于筛查值的道路对数与最低五处，低于 4.45 米时报错。这个容差只用于测试，不代表测绘精度。
- 完整复核某座桥的真实高度，仍需桥梁纵断面、同一垂直基准的点云或三维模型。可参阅[日本道路高程资料清单](../reference/japan-road-data/README.md)。

## 数据两级

| 层 | 文件 | 内容 | 入库 |
|---|---|---|---|
| 干线底图 | `maps/jp-trunk.gz` | 全国 motorway/trunk/primary(+link)、47 県界多边形（=全国 `limits` 可玩范围 + HUD 県名回退）、place=city 标签、全国 rank≤1 preview、内嵌 1800m 兜底地形格 | 否 |
| 全国地形 | `maps/jp-dem-900.gz` | 全国 900m 地形格（网页版随干线取；缺了退化到干线 1800m） | 否 |
| 県全细节包 | `maps/jp-<id>.gz` ×47 | 県界内全车行路网、建筑、admin_level=7 市区町村区划（含质心锚点）、地标 pois、place=city/town、180m 地形格（大県自动 240/300m） | 否 |
| 索引 | `src/data/japan.js` | 47 県 id/名称/首府/region/start/dense/bounds/preview/outline/包体 + 干线元数据；页面内嵌（未下载的県也能画菜单卡/大地图轮廓） | **是**（生成物，小） |

跨県道路按 OSM way 整条收录，窗口决定是否收录。运行时按 way id 去重，优先采用県包。
导入器用 OSM 节点识别连接关系，写入包的编号是当次导入的局部索引。合并后只有编号与位置
都相符的样点才进入同一连接组。不同包若对同一节点分配了不同编号，不能凭坐标断言两路相通。
高清覆盖区另按同一 way 的边界端点拼接。详见 [全国地图组装](../src/js/world/road-network/061-japan.js)。

**投影**：全国统一球面方位等距 `+proj=aeqd +lat_0=36.5 +lon_0=137.5 +R=6378137`（世界原点=中心，
x 东正 z 南正）。单 UTM 带在九州/冲绳有 3~4% 拉伸，aeqd 全国形变 <1%；`511-bigmap` 卫星影像用同一
组闭式正逆算（`satAeqdFwd/Inv`），与 pyproj 精确同帧。地形基线=世界原点（東京湾海面）绝对高程，
三级格共用——跨包高度一致的前提。

**窗口换驻**（运行时）：距県界 <15km 预取、>30km 且不在导航路线上卸载、峰值驻留 4 県；换驻=后台
分帧建图（`japanBuildTrack`，`makeCityTrack` 的分帧克隆）→ 原子换 `track` → `streamDispose` 重建
周边块 → 导航按 poi 对象重锚（`navSetPOI` reroute 同一入口）。空间索引按**驻留路网 bbox** 建
（全国 bounds 会撑出 3.8 亿格）。大地图点路传送对未驻留県先换驻再落点（`japanTeleport`）。

## 包格式与统一粒度（2026-12-10 实装）

- **RCPK v1 二进制容器**（`tools/pack_codec.py` ↔ `061-japan.js nationDecodePack`，`verify.js readNationPack`）：
  `'RCPK'|ver|metaLen|metaJSON|elevCount|int16[]|道路列式|建筑列式`。道路按行存「wayIdΔ、宽度×10、
  structure|oneway|rank 位打包头、nameIdx、nVec」，顶点为 1m 量化 zigzag varint 差分（y 0.1m）；
  建筑存 Δx/Δz、w/d/h、角度 u8。实测 ÷1.4～2.0（东京 25.7MB JSON → 6.6MB 二进制含 9km 裁剪）。
  干线合并包同样走 RCPK（26.4→17.9MB），解掉单文件 25MB 部署线。
- **全日本统一粒度**（`japan-prefectures.json lodRadius=9000`，東京圈不特殊）：rank≥5（住宅/未分类/
  生活街/服务路）与建筑只保留距県厅 origin 9km 圈内；rank≤4 干道（高速/国道/県道/主要市道）全域保留。
  47 県同一规则，后续按人口密度分级再细化。新西兰 `nz-regions.json lodRadius=0`（不裁切，仍套 RCPK）。
- **干线県界环抽点修正**：districts 环是扁平 `[x,z,x,z,…]`，1/2 抽点必须每 4 个数留前 2 个；此前
  `r[::2]` 丢掉全部 z，47 个 limits 多边形退化成 x 值序列，运行时 `cityInside` 把出生点判成地图边界。

### 部署适配（v74：47 県 144 MiB 进 200 MiB 单站；2026-12-11 起三站化——日本独立成站）

> **2026-12-11 三站化**：公开部署拆成三个自含站，日本全国**独立成站 <https://japan-8peq.zai.site>**
> （49 包 162.8MB + 页面 3.3MB；`WEB_SITE=japan node build.js --web` 只裁北京/惠灵顿/新西兰，
> jp 全量原包进站，200 MiB 上限内从容）。主站转 base 口味不再装日本。零内容裁剪，下方 v74
> 体积工程（区划简化/地形降采样/origin 修正）仍是 /maps 原包的一部分，留档备查。
> 部署操作：`node tools/build-japan-stage.js` → 在 `.zcode-site/site-japan/` 项目目录里
> `zcode-site deploy ../stage-japan`。多站各自项目目录存各自的 `.zcode-site.json`——`--new` 在
> 已链接项目里会被忽略并覆盖部署到旧站（踩过），见 wellington-hd.md 部署段；三站总览与互联
> 机制见 [sites.md](./sites.md)。
> **站点互联（f2e30f8）**：主界面页签行右端有姊妹站互跳导航（build.js `WORLD_SITES` 表注入
> `window.WORLD_SITES`，530-menus 渲染）——本站挂「赛道·拉力 / 新西兰」，单文件产物与全量
> main 构建不注入不渲染。改站名/换域名只动 build.js 那张表。
> **卡面素材（2cdc39d）**：県卡缩略图的区划轮廓口径 upgrade——simplify(150m)+≤512 点（旧
> 400m/72 点边缘潦草）；preview 维持 rank≤2×420（`previewRank/previewCap` 注册表参数化，NZ 站
> 用 rank5×1200）。重刷素材：tools/nation-meta-polish.py（不重跑导入，packBytes 不动）。
> **地面卫星影像（29eacc1+3d856ef）**：全国漫游地面贴实时 Esri 瓦片（063 在线模式，
> `window.IMAGERY_LIVE` 注入 proj.japan aeqd 帧；063 由 buildWeb 显式拼接——它不在 BLOCKS）。
> 近景 z19 / 远景 z16，站点零影像字节，UI 带 Esri/Maxar 署名；大地图「卫星影像」层同源。
> **灰占位回退（522cc5e）**：Esri 无覆盖区在 z19/z16 也回 HTTP 200 灰板「Map data not yet
> available」（乡野常态——东京城区才有真 z19；此前只验过状态码全 200 是假阳性）。063 解码后
> 八采样点探针判占位 → imageryMiss 负缓存 → attachTile 逐层回退下一层实图。
> **真实赛道（03a2f9f）**：筑波/铃鹿/富士/冈山按 OSM 主环（`src/data/nation-tracks.js`，
> tools/import-nation-tracks.py 从本地域包提取，长度比期望 1.001–1.051）落在真实地图位置，
> 与影像同帧对齐；发车卡在赛道发车直道出生、联络线焊到公路网可导航、大地图有 POI 可传送。
> RT 独立赛道（RT01–RT11）原样不动，圈速纪录互不影响。

- **三重県域修正**：Geofabrik 把三重県划在 **kansai** 域（近畿），不在 chubu——用 chubu pbf 跑
  `--pref mie` 时県界 way 整段缺失，`assemble_boundary` 报「边界在窗口内未形成环」。注册表 `region`
  改 `kansai` 后按 kansai pbf 跑通（65,623 段 / 10,079 栋 / 3.5MB）。
- **区划线 250m 简化 + 180m 地形格 2× 降采样（360m）**，见 `tools/japan-pack-trim.py`：47 包
  184.6 → **145.09 MiB**（区划 −23.2、地形 −17.3；路网/建筑/LOD 一根不动）。区划环只服务 HUD
  区名点在多边形内判定，250m 精度无感；地形格本就是 3×3 平滑产物，360m 仍远细于 900m 兜底。
  后处理会同步改写 `.map-cache/japan/*.meta.json` 的 `packBytes`/`terrainStep`，`japan-index.js`
  的体积账才与落盘一致。
- **千葉/滋賀 origin 修正**：注册表原点分别偏东 33km（千葉）与偏西 23km（滋賀），出生点与 9km
  精细圈落在県界外/农村——滋賀因此一栋建筑都没留下（楼 138,982→0）。改回千葉市役所/大津市役所
  坐标后重建：千葉 70,404 栋、滋賀 44,687 栋。47 県全部校验过「原点与出生点都在県界 limits 内」。
- **体积账**：47 県包 145.09 + 干线 18.21 + 固定开销（单城/新西兰/HTML/jp-dem-900）29.48
  = **192.78 MiB / 200 MiB**（余量 7.2 MiB）。LOD 仍是统一 9km，未按県调半径。
- **hokkaido/kagoshima 无 180m 地形格**：Copernicus 瓦片（N40–N45×E138、N30×E128）在离线构建机
  上缺失且无法下载，这两県走 `jp-dem-900` 兜底；其余 45 県均为 360m 格。补齐时在有网机器上下瓦片
  到 `.map-cache/dem/` 后重跑 `japan-terrain.py --pref <id>` + `japan-pack-trim.py` 即可。

### 玩家周边流式加载（v80：RCPK v2 空间分块 + 20km 建图窗口）

v79 之前虽然只驻留 4 県，但每个包整包解成 JS 数字数组、整包进 track：实测首载（滋賀，4 県驻留）
**7.24M 采样 / 859MB GC 后堆**——低内存 webview（IAB/Electron）直接 OOM 重载。v80 把「加载玩家周边」
落到包内粒度和建图层：

- **RCPK v2 空间分块**（`tools/pack_codec.py` ver=2 ↔ `061-japan.js` `nationPackLoad/nationDecodeBlocks`）：
  道路/建筑按 8km 格归块（按 bbox 中心/点，**不复制**），块表存**块足迹**（块内元素 bbox 并集）与
  字节偏移。运行时 `nationDecodeBlocks` 只解「足迹与 20km 窗口相交」的块；块足迹保证跨窗口道路完整
  （路穿过窗口 ⇒ 所在块足迹必相交 ⇒ 必被选中）。块内状态归零重编码，gzip 反而 **-0.59%**
  （48 个包 163.30 → 162.34 MiB），不占部署余量。
- **建图窗口**：`JAPAN_BUILD_R=20000`（车周 20km 正方形）；`N.tick` 里车离上次窗口中心
  >`JAPAN_REBUILD_DIST=9000` 触发后台重建（旧图继续跑到 commit）。已解码块离新中心 >60km 驱逐。
  驻留包也按 bbox 距离 ≤`JAPAN_PACK_KEEP=45km` 选（v79 是 47 県全排前 4——北海道出生会顺带下
  青森/秋田/岩手，纯浪费流量）；北海道现在只驻留 `hokkaido` 一个包。
- **导航全量回退**：20km 窗口里的图没有远目的地的路。`navSetPOI` 发现目标点 `navNearest`
  距离 >1500m 时先 `N.navEnsure(goal)` 把驻留窗全量建好（v79 口径）再重试寻路；导航期间保持
  全量驻留（reroute 需要连通图），`navClear`（手动取消或到达目的地自动结束：`navUpdate` 里
  路线剩余 ≤80m 且距终点样点 ≤100m）后下一次 tick 自动换回 20km 窗口图。寻路失败走
  `navCancel` 回落，不会卡在全量模式。
- **任意点目的地**（v80.1）：大地图点路弹窗除「传送」外还有「导航」——060 `navSetTarget(x,z,label)`
  与 POI 同一条链路，目的地坐标与展示名记进 `nav.goal`（reroute/换图重锚/HUD/到达文案都从它取，
  `nav.poi` 保持 -1 不占地标高亮）；061 `commit` 换图重锚对任意点按 `nav.goal` 坐标重规划。
  目的地落在市区划内时展示名带区名（「世田谷区附近」）。
- **换图配套**：`commit` 在行驶中重建时用 `streamRetrack()`（清道路块/地形瓦片，保留远景/天空/云/鸟，
  车周 110m 同步重铺）；同时把 `car.trackIndex` 按新车图重锚（旧下标在新图里可能越界/指到别条路，
  `updateCar` 的 surface 会读 `ROAM_ROADS[s.road].w` 抛异常）。`desired` 顺带修掉了跨県包重复：
  v79 同一 OSM way 在相邻県包里各存一份、运行时都进图（滋賀窗口里 4 県有 8.6 万条跨県重复），
  现在按 way id 全局去重（県包优先于干线）——全量导航图 7.24M → 4.69M 采样。
- **实测（headless Chrome，滋賀/大津出生）**：首载 0.56M 采样 / 353MB 堆（v79 7.24M / 859MB）；
  窗口换驻 0.37–0.58M 采样、1.3–1.8s（含重铺车周块）；导航到 35km 外目的地全量 4.69M / 893MB
  并按路线到达；`navClear` 后 ~2s 回 0.56M / 446MB。千葉 0.46M/313MB、東京（縦断入口卡已退役，此处为歷史实测数字）1.03M/456MB、
  北海道 0.43M/275MB。
- **重跑**：`japan-pack-trim.py` 之后加一步
  `python3 -I tools/japan-pack-block.py --src maps --dst maps-blocked --block 8000 --workers 6`
  （`--verify` 逐行比对，发布前跑一次），再用 `maps-blocked/` 覆盖 `maps/` 并重跑 `japan-index.js`
  （packBytes 变了 → `PACK_REV` 自动换缓存键）。

### 实施经验（v80 集成期踩坑，2026-12-10）

v80 的设计与编码约占三成工时，七成耗在「改一行 → `node build.js`（46MB 页面）→ 装 stage → 部署 →
无头实测」的串行回环上（单轮 5–8 分钟，集成期跑了 6–8 轮）。结论按可复用性记下：

- **行驶中换图只有一个合法入口 `streamRetrack`**。`streamDispose` 会连远景（`S.far`）/天空/云/鸟一起
  销毁，而新 `track` 又没建 `gates`：`refreshCityBackdrop` 读 `S.far.position` 空指针、
  `placeExternalCamera` 遍历 `track.gates` 抛 `not iterable`。`makeStream+streamJump` 也不行（track 仍是
  旧的）。规则：世界态（far/sky/clouds/birds/extra/guides）跨 track 保留，只清道路块/地形瓦片。
- **换图要重锚全部下标缓存**：`car.trackIndex`（旧图下标在新图 `ROADS[s.road]` 里越界，
  `updateCar` 的 surface 读 `undefined.w` 崩）、`stream.pcx/pcz`（不清则 `streamTick` 以为车没动、不重铺
  车周块）、`S.wantChunks/keepChunks/wantTiles/jobs`（旧图块号）。nav 不用管：导航期间保持全量、不换图。
  以后再加任何「按下标缓存」的子系统，换图时都要登记进来。
- **空窗口兜底不是可选项**：注册表出生点可能与包内路网不同源（`nz.js` 的 nelson 出生点离包路 ~1100km），
  20km 窗口一空就 `RangeError: Invalid typed array length: Infinity`。`rebuild` 里「窗口无路 →
  `decodeAll()` + 全量 `mergedMap`」＋ `buildTrack` 空图抛错是运行时兜底；数据侧仍应保证出生点落在包路
  可达范围内（NZ 待修）。此外就近样点还可能落在**连通孤岛**上：東京都 origin 吸进皇居周辺 rank8
  小巷簇（整分量 11 条路，寻路必败、开车也出不去）——`citySpawnNear`（061）落生时从 100m 环起
  逐环优先选 rank≤4 干道样点（≤1.2km，骨干不会成孤岛），找不到才退回普通就近；传送仍忠实于点击位置。
- **包体三实现必须逐行对齐**：Python `tools/pack_codec.py` 写、JS `nationPackLoad/nationDecodeBlocks` 读、
  `verify.js readNationPack` 独立校验。三处任何 varint/块表偏移不齐都只能靠 `--verify` 逐行比对抓到；
  小工具函数别用位置参数（`pack_gz(data, block)` 曾把块大小当 gzip level，报 `zlib.error:
  Bad compression level`），`pack_gz(data, 9, block)` 改成关键字传参更稳。
- **部署闸门会收工作树里的全部 `maps/`**：并行会话未提交的完整 NZ 包（~88MB）一被 stage 收进去，
  压缩后 270MB > 200MB 上限，`PACKAGE_CHECK_FAILED`。自查口径 = `git archive HEAD` 快照里索引引用的包
  清单 vs stage 实际内容；最稳的是让 staging 只拷被索引引用的包（当前靠手工把 `maps/` 改名过滤一轮）。
- **缺一个端到端冒烟脚本**：本轮三个集成崩溃（trackIndex / gates / S.far）各要一轮完整回环才暴露，
  串行 ~30 分钟。应固化一条 headless 流程：冷启动 → 记首载采样数/GC 后堆 → 直行 >9km 触发换窗 →
  导航 >20km 目的地 → `navClear` → 切段，全程控制台无异常才算过。放进 `harness/` 后每轮改动只跑一次。
- **度量口径固定**：无头 Chrome 需 `--use-angle=swiftshader --enable-unsafe-swiftshader
  --enable-precise-memory-info --js-flags=--expose-gc`（否则无 WebGL，`scene` 为 undefined）；堆先 `gc()`
  再读，`track.count`（采样数）与 `performance.memory.usedJSHeapSize` 一起记才有可比性。
- **全量导航仍是内存尖峰**：v80 只把默认态压到 0.56M 采样/353MB，导航回退全量仍 4.69M/893MB
  （IAB 高危）。若还要降，下一步是「沿路线走廊分块建图」，而不是继续优化全量驻留。

## 重新生成

在项目根目录运行（幂等，已有产物自动跳过；`--force` 全重跑）：

```sh
python3 -m venv .map-cache/venv
.map-cache/venv/bin/python -m pip install osmium pyproj shapely rasterio numpy
tools/japan-build-all.sh              # 全流程：下载 → 47 県 + 干线 → 地形 → 索引 → node build.js
tools/japan-build-all.sh --pref osaka # 单県重跑（导入+地形+索引+构建）
tools/japan-build-all.sh --skip-download   # 源包已在 .map-cache/japan/ 时跳过下载
```

分步手动（与脚本等价）：

```sh
PY=.map-cache/venv/bin/python
# 1) 源包：Geofabrik 日本八域（沖縄并入九州域；关东已有可复用）
for r in hokkaido tohoku chubu kansai chugoku shikoku kyushu; do
  curl -fL "https://download.geofabrik.de/asia/japan/$r/$r-latest.osm.pbf" -o ".map-cache/japan/$r-latest.osm.pbf"
  curl -fL "https://download.geofabrik.de/asia/japan/$r/$r-latest.osm.pbf.md5" -o ".map-cache/japan/$r-latest.osm.pbf.md5"
done
# 2) 干线：分域产出 → 合并去重 → 全国地形（首跑下载全国 DEM 瓦片 ~3GB 到 .map-cache/dem/）
$PY -I tools/import-japan.py .map-cache/japan/kanto-latest.osm.pbf --trunk   # 每域各跑一遍
$PY -I tools/japan-merge-trunk.py
$PY -I tools/japan-terrain.py --trunk
# 3) 県包：该県所在域 pbf（tools/japan-build-all.sh 里 pref_region 映射）
$PY -I tools/import-japan.py .map-cache/japan/kansai-latest.osm.pbf --pref osaka
$PY -I tools/japan-terrain.py --pref osaka
# 4) 索引 + 页面
node tools/japan-index.js
node build.js
```

单県调试可用 `--pref-bounds-only`（只装配県界并写 `.map-cache/japan/<id>.bounds.json`，~1 分钟）。

## 快照口径

- 源包：`<region>-latest.osm.pbf` + `.md5`（2026-12-10 快照，MD5 已在 `.map-cache/japan/*.md5`）。
  `latest` 会随 OSM 编辑漂移；要钉死可换 Geofabrik 历史快照目录。
- DEM：Copernicus GLO-90（`copernicus-dem-90m.s3.amazonaws.com`，缺瓦片导入器自动并行下载，
  只拉与県窗口相交的 1° 瓦片；深洋面格填 0）。© 欧盟/ESA Copernicus，DLR e.V. 2010-2014 与
  Airbus DS 2014-2018 作品。
- 区划/边界：OSM admin_level=4（都道府県）/ admin_level=7（市区町村）。**OSM 县界含领海水域**
  （如神奈川 OSM 面积 4093 km² = 陆地 2578 + 东京湾水域 ~1515），`assemble_boundary` 的面积校验带按
  公称面积 ×[0.7, 2.4] 只兜装配事故；远岛按注册表窗口排除（対馬/壱岐/五島/奄美/吐噶喇/宮古—八重山/
  小笠原等），近岛 ≥10km² 保留（淡路島/佐渡/天草/種子島/屋久島/隠岐/小豆島…）。

## 运行时契约备忘

- 県包 >25MB 时导入器按「离県厅原点距离」自动剪远郊建筑到预算内（近郊城市细节保留，下限 30,000 栋）。
- **序列化取整**是包体第一杠杆：投影直出的 float64 坐标（`9.39999999999418` 级噪声）每个 12~17 字符，
  x/z 取整到米、y 保留 0.1m（整值输出 int）后千葉 29.5→25MB 级。同源节点两侧取同一整数，焊接不裂缝。
- 尺寸自适应阶梯（超 24MB 目标逐级触发，含 1MB 地形余量）：抽稀 2.4→4→6→10→14m（保关键点：端点与
  焊点永不动，rank≥3 才抽；弦差在运行时 12~19m 重采样距下不可见，干线 rank≤2 保真）→ 仍超限（埼玉
  71.9 万条路全県域网，行开销顶格）→ **郊区半径裁剪**：rank≥5 住宅路只保県厅 origin 25km/12km 圈，
  干道（rank≤4）全域保留——远郊村镇内部小巷让位，国道/県道干线路网一根不少。
- 干线步长 `JAPAN_TRUNK_STEP=29m`（`061-japan.js`）；内存预算超了先调它，其次砍 rank2。
- 県卡发车点=県厅 origin（`japan-prefectures.json`），dense 框=origin 7km 内路网 bbox（导入器算，
  进索引）；大県地形步长自动升档防包体超限。
- `japan-prefectures.json` 是 47 県唯一事实源：窗口、面积校验带、origin、Geofabrik 域映射（沖縄→九州域包）。
- 47 県首跑后建议把实测边界面积回填注册表 `areaKm2`（现为公称值的宽校验带），缩小回归网误报。

## 数据许可

地图数据 © OpenStreetMap contributors（[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)）。
东京区域地形出典 [国土地理院 地理院タイル DEM](https://maps.gsi.go.jp/development/ichiran.html)。
全国地形 Produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH
2014-2018 provided under COPERNICUS by the European Union and ESA。卫星影像（开发态底图）Esri World
Imagery。署名同 [tokyo-map.md](./tokyo-map.md) 口径；三城对照与编码压缩分析见
[city-map-data.md](./city-map-data.md)。
