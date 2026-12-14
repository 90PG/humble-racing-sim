# 城市地图：数据来源对照与压缩方案

北京、东京与惠灵顿三城共用 `src/js/world/road-network/061-city.js` 一条 cityMap 管线，但各城的部署数据来源有系统性差异——北京/东京路网与高程同源（Geofabrik + Copernicus GLO-90），惠灵顿路网同管线而高程整条换源（LINZ 1m LiDAR）。逐城的重生成命令各自在 [beijing-map.md](./beijing-map.md) · [tokyo-map.md](./tokyo-map.md) · [wellington-map.md](./wellington-map.md)；本文只对照来源差异、备选口径与数据编码的压缩空间。

## 三城数据来源对照

| 环节 | 北京 | 东京 | 惠灵顿 | 差异要点 |
|---|---|---|---|---|
| OSM 源包 | `china/beijing-261208.osm.pbf`（37MB） | `asia/japan/kanto/kanto-latest.osm.pbf`（506MB） | `australia-oceania/new-zealand-latest.osm.pbf`（389MB）全国包 → osmium bbox `174.55,-41.47,175.32,-40.95` 裁出 22MB 小包 | Geofabrik 为中国省市级单独切包，日本只切到地方八域（**東京都没有单独提取包**，取关东整包按都界裁），新西兰只有全国包（按 bbox 裁，东界 ≥175.32 是硬约束：Upper Hutt 北界沿 Tararua 山脊伸到 175.31E） |
| 快照口径 | 日期固定文件名（`-261208`），重下不变 | `latest` + 记录 MD5（当前 `1bce9e04…`） | `latest`（未钉快照，同东京漂移风险） | latest 会随 OSM 编辑漂移，复现旧图靠 MD5 校验换回当时的存档；要长期钉死可改用 Geofabrik 的历史快照目录（`history/`） |
| 行政边界 | relation 912940（北京市，admin_level=4） | relation 1543125（東京都） | 4 个直辖 TA relation 并集：Wellington City 4266321 · Porirua City 4266370 · Lower Hutt City 4266371 · Upper Hutt City 4266375 | 北京/东京是单城单 relation（都界含伊豆/小笠原远海岛屿，需按本土窗口经 138.90–140.10 / 纬 35.30–36.15 过滤外环）；惠灵顿都会区跨 4 个 TA，边界取并集，面积校验 1,000–1,600 km²（Upper Hutt 本身 ~540 km²） |
| 区划取法 | admin_level=6 → 16 个区 | admin_level=7 → 53 个市区町村 | OSM 无惠灵顿郊区 admin_level=10 边界 → 大地图参照点用 061 的 14 个郊区锚点表，驾驶 HUD 区名退化为 4 市 TA 多边形 | 東京都 relation 的 subarea 成员不全（只挂 50 个，缺奥多摩町・日之出町・瑞穂町・檜原村），东京按「代表点落在都界多边形内」筛 admin_level=7 关系，数量硬校验 23 区+26 市+3 町+1 村；惠灵顿是三城中唯一没有 OSM 下级区划的，边界只能到市级 |
| 投影/原点 | EPSG:32650（UTM 50N），原点 (116.3975, 39.9087) 天安门 | EPSG:32654（UTM 54N），原点 (139.7671, 35.6812) 東京駅 | EPSG:32660（UTM 60S，CM 177E），原点 (174.7762, -41.2865) Civic Square | 各取覆盖本城的中部中央带，米坐标形变可忽略；注意惠灵顿的 DEM 源是 EPSG:2193 NZTM（CM 173E、假东 1,600,000）≠ UTM 60S，pyproj 必须显式转换，不能合并 |
| 环线数据 | `--ring-roads-only`：二环—六环关系（295094/295097/18649348/295957/295982）→ `BEIJING_RING_WAYS` 护栏 | 无（`rings:null`） | 无（`rings:null`，惠灵顿没有环路体系） | 环路护栏是北京特性；东京的山手线是 JR 铁路不是道路，快速路环状线不单独建数据；`rings:null` 下护栏逻辑自动退化 |
| DEM 源 | Copernicus GLO-30（30m 点距）→ 90m 网格 | 国土地理院 地理院タイル dem（5m/10m 激光实测）→ 60m 网格 | **LINZ 1m LiDAR** → 30m 网格（Wellington City 2025 · Hutt City 2025 · Upper Hutt City 2025 · Porirua 2023 共 45 瓦片 ~840MB，NZVD2016 垂直基准，CC-BY 4.0） | 三城地形按数据可得性分级加密（2026-12-10，平均绝对误差口径）：北京 GLO-90→**GLO-30**（copernicus-dem-30m 公开桶免注册直读，键名前缀 DSM_COG_10；90m 格是体量/收益平衡，60m 会把地形包顶到 ~16MB；46.8→34.5m，全局最高点正确落在东灵山）；东京换**国土地理院 地理院タイル dem**（5m/10m 数値標高モデル激光实测，免 key，出典記載按利用規約；z13 像元 ≈15.5m 重采样 60m 格，海面 404/NaN 邻域扩散+0m 填洞；56.8→33.8m）；惠灵顿 **LINZ 1m**（30m 格，首版 60m 棱面折痕二次收紧，载荷 2.6→10.4MB base64）——高程可按城整条换源而管线不动。地形在网页版随地图包外置（build.js WEB_TERRAIN → data/<city>-terrain.gz，页面本体 16→4.5MB），单城加密只受单包 25MB 约束。全国图（日本/NZ）仍是 GLO-90 三级配网：干线内嵌 1800m → 全国 900m → 県/区包 180m（大県自动 240/300m），见 japan-map.md · nz-map.md；全国吃不下 LiDAR，但県/区包随包下发细格（GSI/AW3D30、LINZ）是已验证路径，NZ 全国按大区升级 LINZ 1m 已列为 nz-map.md 升级路径（~45GB） |
| DEM 瓦片窗 | 手写死 1061×1061@180m 窗口（X0=-90000, Z0=-133200），换范围要手改常量 | `TOKYO_BOUNDS`+6000m 余量反推，实需 5 张：N35 × E138/E139/E140 + N36 × E139/E140（跨 138°E 必须多拉 N35_E138） | 同东京口径（bounds+6000m 反推），另做 2193→32660 重投影 average + 3×3 平滑 + 原点基线归零；瓦片名跨采集区重复，**按采集区分目录缓存**；海面与离片缺测填 0m | 东京/惠灵顿自动推窗，北京是常量手改；多期采集（2025/2023）拼接有米级接缝，游戏尺度可忽略 |
| 路名语言 | `name`（中文） | `name`（日文新字体）优先，`ref` 兜底 | `name`（英文）优先，`ref` 兜底，无名路记 "Ramp"（*_link 匝道）/"Road" | 东京**不能**先取 `name:zh`：快照里混繁体（「杉並區」）且不全；惠灵顿 OSM name 全英文 |
| 细采样窗口 | 城中心矩形（±10km/±9.5km） | 山手線内側框 | CBD + Te Aro 海滨框（x −900…1300 / z −1400…800） | `dense` 决定 9m 还是 19m 样点，纯游戏侧参数、与来源无关 |
| 地标数量 | 5（天安门・大剧院・祈年殿・中国尊・央视） | 7（塔・スカイツリー・東京駅・国会・レインボーブリッジ・浅草寺・明治神宮） | 8（蜂巢大厦・国会大厦・蒂帕帕・火车站・天空体育场・圣天使之后主教座堂・西风计・迈克尔·福勒中心） | 坐标都按导入产物/OSM 反标定（不是按经纬度正算）；彩虹桥轴线直接量自台場線高架路段；西风计凭记忆定位曾偏 1.7km 落到 Mt Victoria 上——锚点一律按 Nominatim 权威坐标复核 |
| 部署体量 | beijing.js 地图 18MB + beijing-terrain.js 3MB | tokyo.js gzip+base64 地图 29.7MB（见下节）+ tokyo-terrain.js 480KB | wellington.js 地图 3.3MB + wellington-terrain.js 2.6MB + districts 113KB | 体量随路网密度走而非管线：惠灵顿约东京 1/9；三城地形各自独立成 `*-terrain.js`，大小看网格窗（覆盖面积×步长）与路网无关 |

## 备选来源（评估过或可替换）

- **OSM 原始数据**：Geofabrik 之外有 BBBC/OSM 官方 full planet 与每日 diff、Overpass API。管线选 Geofabrik 是切包粒度合适 + 无需自建镜像；Overpass 只适合单次小区域实验，量级到全市会超时。
- **行政边界**：GADM/NUTS 类边界库精度低于 OSM relation 且署名口径不同；本项目边界一律用 OSM，保证「边界=区划=路网」同一份数据自洽。
- **高程**：SRTM 30m/90m 只到北纬 60°且海洋空洞、ASTER GDEM 有历史污染问题；Copernicus GLO-90/GLO-30 全球一致、免费商用署名即可（GLO-30 30m 点距，AWS `copernicus-dem-30m` 免注册直读，键名前缀 DSM_COG_10——北京已实装 90m 格）。城市按国家开放数据逐城换源已全部落地：东京 **国土地理院 地理院タイル dem**（5m/10m 激光实测，免 key，出典記載按利用規約，60m 格）、惠灵顿 **LINZ LiDAR DEM**（1m，公开桶 HTTPS 免密直读，30m 格）、北京 **GLO-30**（90m 格）；ALOS AW3D30（30m，CC BY，需自行注册下载，无 S3 直链）留作日本全国県包加密备选。经验是高程可以按城整条换源而不动管线——下一个多山城市只需找到同级的国家高程开放数据（美国 USGS 3DEP、英国 Environment Agency LiDAR 等），在 `import-*-terrain.py` 里换采集清单与重投影目标即可。网页版地形随 build --web 外置成 data/<city>-terrain.gz（实测 gz：北京 5.3MB · 东京 1.5MB · 惠灵顿 0.8MB），单城加密不再受页面本体 25MB 约束。
- **建筑轮廓**：日本侧另有 GSI（国土地理院）建筑物轮廓，比 OSM 全且准，但要走 `fgdvseq/...` 的 SHP/JSON 分幅下载与坐标系换算（EPSG:4612→32654）；新西兰侧有 LINZ 建筑轮廓（NZ Building Outlines，航拍提取、全国覆盖、CC-BY 4.0，LDS 分幅下载、EPSG:2193），与 GSI 同级可用；中国侧无对应公开等价物——现阶段三城统一 OSM `building` 轮廓，保持管线同构（惠灵顿 OSM 覆盖本身已够：CBD 高层齐全，13.4 万栋）。
- **道路几何校正（卫星影像）**：OSM 几何本就是人从卫星影像描出来的，所以影像校正只对**形状/位置**类错误有效（弯道抹直、匝道接错、整体偏移）；宽度/缺失路段/桥隧高度/坡度来自 lanes 估算与包络参数，影像对不上号，只能调管线。可用源：**Esri World Imagery** 免 key 瓦片 `server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`（OSM 编辑器官方同款，北京城区普遍 0.3–1m，署名即可）；**天地图影像**（中国官方，CGCS2000≈WGS84 无偏移，需免费 key，商用授权更干净）；⚠️ 高德/百度卡 GCJ-02 火星坐标（非线性偏移 100–700m）不能当地理数据用；Sentinel-2 10m 只够验大格局；自动「影像→道路矢量」提取不成熟，不如人工回 JOSM 修。落地形态（**已实装 2026-12-10**，`src/js/presentation/hud/511-bigmap.js`）：大地图「卫星影像」按钮（状态存 localStorage `dev-sat`，仅 cityMap 赛段生效）——Mercator 瓦片角点过 Snyder UTM 正算（与 pyproj 对质往返 <0.1mm）投进游戏坐标逐瓦片仿射贴合，z8–18 按视口缩放选级，缺图瓦片取祖先分块兜底，影像垫在路网下、开启时显示 Esri/Maxar 署名；大地图缩放顶档 90→140（吃满 z17≈0.9m/px）。用途：肉眼比对先把错误分类成「管线引入 vs OSM 本身」再决定修哪头；北京已知的降质点（五环外 19m 采样、桥面固定 +6.5m、按 lanes 估宽、GLO-90 180m）属前者。北京 CBD 实测：国贸立交/中国尊/双井桥的路网线与影像街道咬合，标注落在真实楼位。

## 数据编码与压缩（实测 2026-12-10）

现格式：JSON（坐标 0.1m 量化）→ gzip → base64 内嵌 `const CITY_MAP_GZIP=[…]`，浏览器 `DecompressionStream('gzip')` + `JSON.parse`。实测东京：

| 阶段 | 体积 |
|---|---|
| 原 JSON 文本 | 76.4 MB（roads 42.6 / buildings 30.3 / names 微量） |
| gzip + base64（现状，进页面） | **29.7 MB** |
| 二进制列式 @0.1m + gzip + base64 | 19.9 MB（1.50×） |
| 二进制列式 @1m + gzip + base64 | **16.3 MB（1.84×）** |
| 同上 + zstd-19（替代 gzip） | ≈13.4 MB（2.23×） |

原型三城全量往返实测（`tools/binary-encode-proto.js`，编码器/解码器逐字段对齐 + 量化容差内全值校验，MB=10⁶ 口径）：惠灵顿 3.16→@0.1m 2.09（÷1.51）→@1m **1.66MB（÷2.0）**；北京 17.47→11.3→**8.9MB（÷2.05）**；东京 29.9→19.9→**16.3MB（÷1.84）**。裸 varint 流 @1m：东京 16.6MB——gzip 在列式流上只再省 ~32%（差分后熵已打满），压缩的戏份主要在 JSON→列式这一步。东京比值最低是段数/顶点数最多、wayId 差分与行头开销占比大所致。表内数字以原型为准（早期 /tmp 粗仿少了 wayId 差分与第二头字节，虚高 ~2×）。

- **系数口径（@1m 列式 + gzip + base64，自原型反推）**：道路 ≈4.5–6.5 B/顶点（含 wayIdΔ/行头），建筑 ≈6.5–7.5 B/栋。按「段」估的 23.6B/段只在顶点密度 ≈6/段时成立——东京 5.9 吻合，北京 9.2 顶点/段低估 2.7×，惠灵顿 11.4 路侧高估；跨节点密度区域一律用「顶点数×建筑数」双系数（`tools/kanto-count.py`/`tools/nz-census.py` 都输出顶点数）。zstd 档再 ~18%，但需 ~200KB WASM 解码器（`DecompressionStream` 无 zstd）；gzip 是零依赖底线。
- **改造影响面**：`import-*.py` 序列化段（列式 Buffer 替代 JSON 文本）、`061-city.js` 的 `prepare()` 解压→解析段（原型解码器即目标实现，样点结构/空间索引/A* 零改动）、`verify.js` cityMapDataTest（解包抽检改列式口径）；`build.js` 与 page.html 不动——容器仍是 `CITY_MAP_GZIP=[…]` base64 常量，载荷字节变了而已。

二进制列式口径（若实施，改 `import-*.py` 写出段 + `061-city.js` 解压段；原型见 `tools/binary-encode-proto.js`）：

- roads 按行进：`nameIdx` varint、`width×10` varint、2 字节头 flags（structure 2b｜oneway 1b｜rank 4b｜lanes 4b——rank 0–8 与 lanes 1–12 各需 4 位，单字节装不下）；顶点流每 4 元组 `[x,z,y,key]`，x/z/y 存 **1m 量化的 zigzag varint 差分**（相邻顶点差通常 <64m → 1 字节），junction key 无 key 存 0、有 key 存 **zigzag(与上个非零 key 的差分)+1**——差分可为 0（同一路口的连续锚点是常态，惠灵顿 road#5/#7 实撞），直接存差分会与「无 key」歧义。
- buildings 按空间序：Δx/Δz（1m zigzag）+ w/d（随量化档）+ h（随量化档，@1m 即 1m 档）+ angle（u8，1.4° 分辨率）≈ 7–8 字节/栋。
- names/limits/bounds 维持现状小件。
- 增益不止体积：**省掉 76MB 文本的 `JSON.parse`**，进图 `prepare()` 明显变快；量化 1m 对 9/19m 采样网格、贴地高度、桥隧层高（6.5m 级）都无感知。
- zstd 收益再 ~18%，但 `DecompressionStream` 不支持，需内嵌 WASM 解码器（~200KB）；gzip 是零依赖底线。base64 的 +33% 只在保「单文件离线」时有必要——若走外部数据文件，直接存裸 `.gz` 就白捡 25%。

## 全日本外推（可行架构，关东普查实测 2026-12-10）

> **落地状态（2026-12-10）**：本节的两级架构已实装——`src/js/world/road-network/061-japan.js` 干线常驻 + ≤4 県窗口换驻、
> `tools/import-japan.py`（aeqd 全国投影 + 整条 way 缝合）+ `japan-merge-trunk.py` + `japan-terrain.py`、
> 注册表 `japan-prefectures.json`、一键再生成 `japan-build-all.sh`；操作口径与快照记录见
> [japan-map.md](./japan-map.md)。東京単城管线并行会话仍在途（桥高按跨度/建筑高度收敛已移植进全国
> 导入器），退役与存档迁移待其收尾后执行。三城统一规则（桥高、建筑高度）已随全国管线覆盖 47 県。

同口径筛掉不可机动车路后普查关东整包（`tools/kanto-count.py`，与 `tools/nz-census.py` 同款口径，传各域 pbf 路径即可逐域复跑）：地方路网 1,511,895 段 / 231,359 km / 982 万节点、干线（motorway/trunk 含 link）39,705 段 / 13,119 km、建筑 7,287,726 栋——约东京的 6.6×。全国按 Geofabrik 八域包体量合计 2451MB ÷ 关东 506MB = ×4.85 外推：**≈730 万路段、≈3500 万栋建筑、车行路网 ≈110 万 km**——与日本官方道路総量 122 万 km（含全类别）吻合度极高，说明筛选口径没有漏网；关东道路节点平均间距 23.6m，与东京游戏内保留顶点密度一致，线性外推成立。

**同细节单载不可行**——量级按现格式系数（路段 ≈23.6B、建筑 ≈22B gzip+base64；适用性与顶点系数见上节，全国定稿以逐域普查的顶点数重校）：

| 方案 | 全国体积 | 常驻 RAM | 判定 |
|---|---|---|---|
| 现格式（JSON→gzip→base64） | ≈950 MB | ≈2.2 GB：≈5800 万样点（110 万 km÷19m）数组 ≈1.4GB（每人 16+4+2B）+ 楼块 3500 万×24B ≈0.8GB | 单文件与单次加载双爆 |
| 二进制列式 @1m（÷1.84–2.05 原型实测） | ≈480 MB | 同上（免 JSON.parse 对象峰，稳态数组不变） | 仍不可行：**RAM 由内容量决定，编码救不了** |
| 干线底图 + 八域地图包（下述） | 底图内嵌 40–70 MB gz；单包 15–45 MB | 峰值 = 底图 + 当前域 ≈300–400 MB | **可行**，磁盘只随轮辙增长 |

决定变量不是压缩算法而是内容体量：3500 万栋建筑与近 6000 万样点必须靠**分片**解决——这与新西兰「底图+大区包」同构，只是日本的体量让它从「可选优化」变成「唯一路径」。

### 两级数据架构

- **全国干线底图**（内嵌或首包）：motorway→secondary（高速+国道+主要都道府县道，≈20 万 km ≈15–25 MB gz @1m）+ `place=*` 聚落缓冲区内建筑（体量主开关：全市町村 ≈1200 万栋 → +55MB，只留市部 800 市 ≈500 万栋 → +23MB）。定稿估 **40–70 MB gz**，支撑东京↔札幌、九州↔北海道的长途纵贯；导航图 = 干线共享节点，域界处与地域包天然缝合（同一 OSM node id，焊接逻辑零改动）。
- **高解析包**（`fetch` 裸 `.gz` + IndexedDB，`maps/jp-<pref>.gz` ×47）：域内全路网全建筑、聚落外剔除。**常驻粒度 = 都道府県，八域只是 pbf/产线粒度**（关东普查细算一整域包常驻 RAM ≈600 MB：样点 231,359 km÷19m≈1,220 万×22B≈270 MB + 建筑 729 万×24B≈175 MB + 节点 982 万×16B≈157 MB——比东京现状还肥 ~4×，违背「内存随所在处走」；按県切東京 ≈现东京城 ≈100–150 MB、神奈川/埼玉/千葉 ≈60–130 MB，峰值 = 底图 + 当前県 + 预取邻県 ≈300–400 MB，与「单城水平」相容）。八域表只作体量汇总（线性粗估，定稿前用普查脚本逐県校准）：

| 域 | pbf | 全细节估 | 修剪后包估 |
|---|---|---|---|
| 关东（含东京） | 506MB | ≈68 MB | 35–45 MB |
| 中部 | 500MB | ≈60–70 MB | 30–40 MB |
| 关西 | 341MB | ≈45 MB | 25–35 MB |
| 东北 | 300MB | ≈35 MB | 20–28 MB |
| 九州 | 305MB | ≈35 MB | 20–28 MB |
| 中国 | 229MB | ≈25 MB | 15–20 MB |
| 北海道 | 181MB | ≈20 MB | 12–18 MB |
| 四国 | 88.5MB | ≈12 MB | 8–12 MB |

全国全下载 ≈ 150–220 MB 磁盘；典型玩家轮辙经过 2–3 域 ≈ 60–100 MB。

### 运行时改造点

- `CITY_API.prepare()` 数据源三态：内嵌 blob（现状）∣ `fetch` 裸 `.gz`（免 base64 白省 33%）∣ IndexedDB 缓存命中；解压后走同一列式解析→Float32Array 链路。
- **与内嵌城包的查重**：关东包必然覆盖東京都——定稿口径取「包含全域、网页版东京 stage 即关东包的快速入口（同一份数据，不载两遍）」；单文件离线版保持内嵌东京现状。切勿让内嵌东京包与关东域包同时驻留（同一片路网两套图，导航与内存双乱）。
- 每域 = bounds 自洽的一个「城」，切域即卸载上一域 positions/roadOf/levels/楼块数组——引擎空间索引与 A* 本就是域内图，跨域长途只跑底线图，进域界前按 128m 网格预判后台预取。
- 菜单「日本縦断」stage 挂底图；已缓存域标「离线可用」；大地图按域着色显示下载进度。
- 导入器改动极小（相对新西兰还少——都界经验直接复用）：源包换 `japan-latest.osm.pbf` 一次下载 2.4GB；边界从单 relation 换国土轮廓（日本 relation admin_level=2）或逐域=都道府县 relation 并集；区划现成可用 **47 都道府县（admin_level=4）**；`--boundary` 每域跑一遍即产包。

### 地形

- 全国 180m 单窗口不可行（矩形含海 ≈530 万 km² → int16 330MB+），但**按域窗口**就是东京同款 5 张瓦片量级：八域 180m 陆地格合计仅 ≈23 MB int16，随各域包下发（东京现包 491KB 即此口径）。
- 底图配全国 900m 底格（单窗 ≈1650 万格 → int16 33MB → gz ≈20MB），或进一步砍海洋行；山区精细纵坡随域包。
- Copernicus 全国窗口 ≈450 张瓦片（~45GB 原始）只属管线侧一次性成本，逐域跑逐域拉即可，无需全量。

### 落地顺序

1. 二进制编码改造（先落地，三城数据段 51MB→27MB、页面 60→约 36MB，且是域包链路的前置；原型已全量往返验证）；
2. `tools/kanto-count.py` 逐域普查（喂各域 pbf），校准上表；
3. 底图 + 关东包两级跑通流式（东京 stage 不动，关东包先当「大号东京」试点）；
4. 铺八域。惠灵顿与新西兰结论一致：换源、换粒度都不动管线——「底图+域包」只是给 `prepare()` 加一个 URL 分支。

## 新西兰全国外推（普查实测 2026-12-10）

> **落地状态（2026-12-10）**：与日本共用同一条国家无关管线——`tools/import-japan.py --registry tools/nz-regions.json`
> （大区=admin_level=4、TA=admin_level=6，逐区扫描 Geofabrik 全国包）、`nz-build-all.sh` 一键再生成；
> 运行时经 061-japan.js 的 `makeNationWorld` 工厂注册为第二个全国世界（st.nation='nz'，16 区发车卡+Manfeild 赛道卡）。
> 投影 aeqd 中心 41.5S/172.8E；普查复核（同口径快照）：干线 13,859 段/5,385 km、地方路网 265,093 段/112,127 km、
> 建筑 2,484,425 栋。注意：OSM 大区界含 12 海里领海（Wellington 区 OSM 15,959 km²；Stats NZ 2025 全区界 15,945 km²，陆地 8,049），面积校验带
> 按实测钉死。惠灵顿旧单城段保留为单文件离线入口（LINZ 1m 地形），NZ 世界另有 wellington 大区包（GLO-90）。

`tools/nz-census.py`（惠灵顿导入器同款筛选口径，pyosmium 跑全国包）普查 Geofabrik 新西兰包（389MB）：车行路 **278,993 段 / 117,506 km**（motorway/trunk/primary 干线 31,025 段 / 12,689 km）、建筑 **1,987,658 栋**——路网段数比东京都市圈（26.2 万段）还少，建筑约东京 1.9×。按三城两点拟合的实测系数（gzip+base64：路段 ≈23.6B、建筑 ≈22B）外推：

| 方案 | 内嵌体积 | 常驻 RAM | 判定 |
|---|---|---|---|
| 现格式（JSON→gzip→base64） | ≈50MB | ≈430MB：≈650 万样点定长数组 ≈170MB + 解析对象 ≈259MB | **否决**：整图常驻——玩家没去的地方也在内存里，RAM 随国土面积线性走 |
| 二进制列式 @1m（÷2.0 原型实测） | ≈25MB | ≈300MB（免 JSON.parse） | **否决**：体积可行 ≠ 架构正确，单文件结论只作量级参照 |
| 二进制 + zstd-WASM | ≈21MB | 同上 | 同上，zstd 不改变常驻量级 |
| 干线底图 + 大区地图包 | motorway→tertiary 约 8.2 万段 ≈2MB 内嵌 | ≈单城水平 | **定案**：动态加载（口径见下），建筑 199 万栋随 16 大区包分发（单包约 2–10MB，`fetch` 裸 `.gz` + IndexedDB） |

地形是意外的小头：全国 GLO-90 180m 网格 ≈830 万格（26.8 万 km² 陆地）→ int16 ≈16.5MB → 内嵌 ≈21MB，与城市同一口径无需改。LINZ 桶已挂全国 1m DEM 采集（`new-zealand/new-zealand/dem_1m/`）与 16 大区采集；全国 60m 网格 ≈149MB 原始（int16 地形 gzip 几乎压不动，文件 ×1.28）必须按大区分包随取随缓。

结论（定案 2026-12-10）：**全国图必须动态加载，整图常驻一律不做**。即便二进制列式把 NZ 全国压进 ≈25MB 单文件（与东京单城同量级），常驻 RAM 仍随国土面积线性走（NZ ≈300MB、日本 ≈2.2GB）——不变量应当是「内存随玩家去过的地方走，不随数据覆盖面走」。这也把日本节的判定从「不可行才分片」升格为「全国级一律分片」：三城现状的单城内嵌不动，它本来就是动态架构里的一个域。

**动态运行时口径**（与全日本节「运行时改造点」同构，NZ 具体化）：

- 常驻集 = 全国干线底图（motorway→tertiary ≈8.2 万段 ≈2MB，内嵌，供大地图与跨区长途 A*）+ 当前大区全细节包；进邻区前按 128m 网格预判预取，切换即 streamDispose 上一域 positions/roadOf/levels/楼块——峰值 ≈ 底图 + 单大区 ≈ 现单城水平。
- 16 个大区包 `maps/nz-<region>.gz`（裸 gzip 免 base64），fetch 后进 IndexedDB，已缓存区在大地图标「离线可用」，磁盘只随轮辙增长。
- 大区界 = 16 个 admin_level=4 region relation 并集；域界缝合走共享 OSM node id，与东京经验同款零改动。
- 地形随包：180m 全国格内嵌（≈21MB）打底，60m 网格按大区随包下发，LINZ 1m 只在需要时取瓦片。
- **首个落地（2026-12-10，网页版构建 `node build.js --web`）**：三城地图包外置成裸 .gz（东京 29.9→22.2MB，全部 ≤25MB），data 块头注入 `window.CITY_WEB_PACKS`，`061-city` prepare 加 mapUrl 分支 fetch+DecompressionStream 流式解压（单文件版 mapUrl 缺省走原内嵌路径零改动）——域包架构的「prepare() 加一个 URL 分支」就位；部署 stage 自 `git archive HEAD` 快照组装（`tools/build-site-stage.js`），线上内容恒等于已提交主线。

压缩的角色随之重新定位：二进制列式不再是「让单文件可行」的手段，而是大区包的前置——单包 2–10MB → 1–5MB，且免掉解压后的大文本 `JSON.parse`；gzip→zstd 的 ~18% 依然不值得 ~200KB WASM。导入器需小改：边界从 TA 并集换国土海岸线、区划换 16 大区、preview/锚点表重生成；焊接、桥隧包络、导出契约零改动。普查可重跑：`.map-cache/venv/bin/python tools/nz-census.py .map-cache/wellington/new-zealand-latest.osm.pbf`。

### 区域建筑轮廓和街道设施

两国的全量和单区构建脚本都调用 `tools/build-city-detail.py`。也可用
`.map-cache/venv/bin/python tools/build-city-detail.py` 单独生成全部区域，或在末尾指定区域 ID（可多个）。
需要 osmium CLI、Python osmium、pyproj、shapely 和本地 OSM PBF。分区表中的
`source.pbf` 指定共用源，分区来源默认取 `region`，原始数据分区不同时使用 `pbfRegion`。

每个区域按注册表 origin 生成中心 4.8 km 见方的建筑轮廓，外围另留 450 m 给海岸及街道设施。
数据写入 maps 下的国家前缀-detail-区域ID.gz，随基础包按区加载。
覆盖外保留原区域建筑。精细包不提供全域建筑，未记录的楼高仍需估算。
运行 `node harness/city-detail.js` 校验全部精细包，可追加日本和新西兰两个全量 Web 根目录验证打包。
