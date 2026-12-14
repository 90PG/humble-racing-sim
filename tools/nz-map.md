# 新西兰全国地图（干线底图 + 16 大区包 · 一个连续世界）

与 [japan-map.md](./japan-map.md) **同一条国家无关管线**：`tools/import-japan.py --registry tools/nz-regions.json`。
运行时是 061-japan.js `makeNationWorld` 工厂注册的第二个全国世界（`st.nation='nz'`）：干线底图常驻 +
≤4 区全细节包窗口换驻，16 区各一张全国地图出发卡，跨区驾驶无缝。
Wellington 大区卡直接进入 Greater Wellington。惠灵顿 City、Porirua、Lower Hutt、Upper Hutt 叠加[高清路网与 LINZ LiDAR 地形](./wellington-map.md)，其余区域使用全国数据。默认构建与本地试驾见 [README](../README.md)。

全国包使用 RCPK 整米坐标，编码前先对绝对坐标取整。重建后运行 `python3 tests/pack-coordinates.py` 和 `node harness/nz-road-coordinates.js` 检查坐标精度与各区共有道路。旧的干线包和 Nelson 包需要从 OSM 数据重新生成，重新打包网页无法恢复已累计的坐标误差。

奥克兰市中心另有 2024 年 LINZ 测绘覆盖层。四组 1 米 DEM 和 DSM 图幅在打包时生成 10 米地形网格和 8,496 条道路纵断面。覆盖范围约 9.3 × 13.9 公里，边缘 400 米内逐渐过渡至大区数据。大区包保留原有道路和建筑，覆盖层随包加载。其余地区的精度取决于当地数据源。

地面道路采样裸地高程，桥面按道路切线和车行道宽度提取横断面，排除异常高的遮挡物。隧道内的纵坡由洞口约束估算。相交道路只有共享拓扑节点才会合并。地标模型读取道路的位置和高程，模型尺寸不参与道路拟合。

## 道路、住宅和街道设施

全国构建会生成新的 `maps/nz-streets.gz`。它包含路灯、信号灯以及 NPC 使用的方向限速、通行权限、停让和转向限制。只更新街道设施和交通规则可执行 `.map-cache/nz-survey-build/bin/python tools/nz_map.py streets --offline`，随后运行 `npm run build`。完整游戏地图归档、署名与缓存管理见[生成器说明](./nz-map-builder.md)，后续测区与检查项见[路线图](./nz-map-roadmap.md)。

[NZ Map Builder](./nz-map-builder.md) 以 480 × 720 米为测绘单位，合并为可分块加载的道路、住宅和标线包。它复用全国版的坐标、OSM 和已缓存图幅。首次可选临时下载，之后用同一测绘库续建。旧的独立测宽脚本仍可用于研究单组断面。批量生成优先使用生成器。

新西兰版直接使用路包中的完工面高程，取消旧的 0.16 米统一铺装抬升。普通地面道路沿最终路肩和路口外缘细分近景地形。接缝目标约 5 毫米，给深度缓冲和位置量化留余量。轮胎采样同一批地形三角形。相邻的下层道路、隧道口和真实高差会限制地面抬升，必要时保留挡墙。该规则直接应用于全国版基础路网，未测绘住宅的区域也生效。

测区生成、导出并重新构建页面后，可运行以下测试。图像对照需要保留相应的 LINZ 航拍原图或窗口，几何审查需要路网索引。浏览器测试需安装 Chrome 与 Playwright。

```sh
PY=.map-cache/nz-survey-build/bin/python
DIR=.map-cache/nz-survey/qa
$PY tests/nz-map-builder.py
$PY tests/nz-road-widths.py
node --test tests/nz-houses.test.mjs tests/nz-road-bed.test.mjs tests/nz-streets.test.mjs
python3 tests/nz-streets-web.py
python3 tests/nz-housing-web.py --out "$DIR" --imagery --meshes --edges
$PY tests/nz-housing-gis.py "$DIR"
$PY tools/nz_comparison.py "$DIR"
```

## 道路生成

地形模型记录山坡或上层道路的高度，洞内路面通常无法从上方观测。全国包用同一个结构字段表示隧道和建筑通道，`tools/gen-nz-road-tags.py` 从同一份 OSM 源包补回建筑通道、覆盖路段、环岛、坡度与限高。更换源包时同步更新 `src/data/nz-road-tags.js`。当前规则作用于已导入的可行驶道路，源包过滤掉的道路不会凭空补出。

- 以地图的隧道结构和共享节点确定外部洞口。建筑通道保留通行路面。高清层明确标为地面且源数据有 `covered=yes` 的路段按开放路面校验。分段隧道在相连处保持敞通，只有外部洞口生成门框。
- 优先保留已有的道路高程。缺测的隧道按两端高程和累计里程估算，独立的上层道路与桥板会约束净空。优先取 `maxheight:physical`，只有标牌限高时在该数值上加 0.25 米估算净高，均缺失时采用 4.4 米。粗网格的洞口高度和纵坡仍有误差。
- 双臂洞口共用横断面，引道在 24 米内过渡。按路宽、方向、坡度和净高裁剪穿入车道的地形、挡墙和邻近洞壁。建筑地基、路灯和路侧设施避让通行空间。车辆、跟车镜头和渲染使用同一组通道参数，低净空洞口前最多提前 15 米降低跟车视角。
- 普通路段按曲率和坡度加密，保留连接点与结构边界。路口只合并同层的拓扑相连道路。环岛按 `junction=roundabout` 或 `circular` 拼接，只有环道闭合且存在内孔时才生成抬高的中央岛。路面、路肩和中央岛的渲染与接地共用三角形。
- 内陆水面使用地图包中的水域轮廓和河流中心线，裁到瓦片边界，合并重叠，保留干岛和桥下水面，扣除地面道路。线状河道宽度与水位依据地图类型、岸线和最终地形估算。落水判定只采用明确标出的水域。

`node harness/wellington-seams.js --national --list-tunnels` 扫描各区包并输出去重后的隧道清单。构建站点后，`python3 tests/web-maps.py .local-japan-web .zcode-site/stage-wellington --all-tunnels` 按清单加载游戏，沿车道中线和两侧检查洞内及引道的净空、轮胎接触面。完整驾驶、传送、地标与镜头回归使用不带 `--all-tunnels` 的命令。

### 洞口地形与引道测量

基础路网重建使用 `tools/nz-build-all.sh`。备齐 16 区路网后，整国和单区构建均从原始道路重新运行 `node tools/nz-tunnel-survey.mjs`，随后检查全国桥隧、Homer 两端和 Huka 停车场。`--skip-download` 使用本地源图块重新计算。源码工作区的增量测绘命令 `nz-map build` 复核输入指纹，变化时重算。只导出街道设施或住宅包不会改变隧道测量。

生成器从各区原始道路图识别洞口，排除楼下通道、洞内续接节点和已有高清测量的道路。区包各自解析节点，按道路编号去重。用 `src/data/nz-dem-index.json` 固定 LINZ 1 米 DEM 版本，按坐标取原始图块，缓存到 `.map-cache/road-dem/native/`。每个 160 米格网包含 40 米过渡边带，生成 97 × 97 个间距 2.5 米的高程点。生成的 `src/data/nz-portal-survey.js` 随代码入库。网页将网格拆出为带内容版本的 `data/nz-tunnel-ground.gz`。

沿引道每隔至多 4 米横向取 5 个点，用连续低横坡的断面识别裸露路面。过滤桥下河床、异常横坡和无效高程，分叉不明时停止追踪。对局部道路中心高度做两轮加权直线拟合，沿长陡坡延伸到相连道路。两端都可靠时可据此估计洞内纵坡。上层道路净空仍会约束最终高度，空中 LiDAR 无法直接测到洞内路面。

本次 88 个待测洞口中 78 个取得可信引道断面。2 个缺少有效高程，6 个横坡或纵坡未通过筛选，2 个没有可追踪的引道。缺测处仍使用可用地形和道路连接估算。逐洞口记录见 `.map-cache/road-dem/tunnel-report.json`，网页回归的 `elevations` 同时给出拟合值和游戏内高程。缓存完整时运行 `node tools/nz-tunnel-survey.mjs --check --offline` 可逐字节比对重测结果。图块下载或校验失败会中止本次生成，保留上次文件。

### 手工景区

`src/data/nz-huka.js` 保存独立的停车场车道、林地、铺装、河槽与测区数据。区域和干线路网去重后，`scenic-access.mjs` 将入口接到当前道路图。道路反向、编号改变或简化掉路口节点时，仍按道路名称和位置连接。景区范围限制自动栅栏、杆件、建筑与重复停车道。地图生成工具不写这些文件。用 `node harness/wellington-seams.js --huka` 复核导航和坡度，网页回归从两个方向模拟驾驶到停车场。Homer 使用全国测量流程，地名只用于回归定位。

### 正射影像与 LiDAR 测宽

`tools/nz_road_widths.py` 可以按 NZTM2000 范围批处理。当前随仓库提供的测量表只覆盖 Takarau 一带两条 OSM 道路的可信断面。程序需要 Python 的 numpy、scipy、rasterio、pyproj、shapely 2 和 osmium。正射影像、裸地高程 DEM 和地表高程 DSM 均用 EPSG:2193 的 GeoTIFF 或 COG。影像像素不大于 0.35 米，高程网格约 1 米。可传入多个图幅，优先使用列表中靠前的有效值。

每隔 4 米沿横断面以 0.2 米步长检查三条相邻扫描线，寻找成对边线或持续的颜色变化。用 DSM 与 DEM 之差排除遮挡，用裸地横坡排除路沟、陡坡。已有明确宽度、桥隧、环岛、邻路、交叉口、急弯、多车道和缺测位置不参与测量。只保留附近多个断面支持的读数，离开有效范围后逐渐恢复原有路宽。切换游戏的卫星底图不会影响离线生成的路宽。

```sh
PY=.map-cache/venv/bin/python
W=.map-cache/wellington
$PY tools/nz_road_widths.py "$W/wellington.osm.pbf" \
  --bounds 1744450 5434050 1747350 5434800 \
  --ortho "$W"/ortho-2025/*.tiff \
  --dem "$W"/dem/wellington_2013-2014/BQ31_10000_020[34].tiff \
  --dsm "$W"/dsm/wellington_2013-2014/BQ31_10000_020[34].tiff \
  --output src/data/nz-road-widths.js
```

扩大覆盖时可以先用 `--output 分区.json` 保存各测区，最后一次运行加 `--include` 和已有 JSON 文件列表，输出到 `src/data/nz-road-widths.js` 再构建。保留 NoData 掩膜，避免把缺测高程当成海平面。

## 数据要点

| 项 | 口径 |
|---|---|
| 行政层级 | 大区 = OSM admin_level=**4**（17 个关系含查塔姆群岛，剔除后 16 区）；TA/郡 = admin_level=**6**（区划取法） |
| 源包 | Geofabrik **全国包**（无域级切分）：`.map-cache/wellington/new-zealand-latest.osm.pbf`（389MB，latest 未钉快照），16 区共用 |
| 投影 | aeqd 球面 R=6378137，中心 **41.5°S / 172.8°E**（两岛质心，全国形变 <1%） |
| 干线 | motorway/trunk/primary(+link)；普查（2026-12-10 快照）干线 13,859 段 / 5,385 km（motorway/trunk），地方路网 265,093 段 / 112,127 km，建筑 2,484,425 栋 |
| 领海 | **OSM 大区界含 12 海里领海**（NZ 法定区界划到领海限），卡片轮廓使用 Wellington 的完整 admin_level=4 区界，不裁成海岸线：Wellington OSM 15,959 km²；Stats NZ 2025 全区界 15,945 km²、陆地 8,049 km²。面积校验带据全区界钉死，海面格地形填 0 |
| 排除 | 查塔姆群岛（约 176.6°**W**，独立领地非大区，天然出窗）、克马德克（29°S）、亚南极群岛；斯图尔特岛（Southland）保留 |
| 地形 | 全国三级同日本：区包 180-240m → 全国 900m（nz-dem-900.gz）→ 干线内嵌 1800m。**空洞防线**：GLO-90 陡山雷达空洞以字面 0 交付、缺测瓦片（404/截断下载）留白也是 0，都曾静默落成「海平面峡谷」（日本阿尔卑斯实测；NZ 重建时 S45_E167-171 截断瓦片曾混过体积与角窗校验，现 GLO-30 下载全波段解码）。识别按 0 值连通块：环带（膨胀 3 格）陆地占比>55% 且 **GLO-30 交叉验证**（ESA 编辑版，同桶 `_30_`→`_10_` 命名，陆上无源生空洞）簇内采样中位高程>15m 才判空洞，愈合优先直接采 GLO-30 真值、缺格近邻传播 + 8 轮缝合平滑；nodata>20%/空洞>45% 硬报错。**NZ 16 区实测零空洞**：404 瓦片经 GLO-30 双胞胎逐一验证全为纯远洋，陆上网格 GLO-90/GLO-30 零矛盾（Mt Cook 峰区 3434m、Arthur's Pass 757m、Gisborne 市区路网下 6m——跨层完全自洽；大区 bbox 角落切到岛另一侧的 0m 面是领海，勿当空洞）。干线 1800m+全国 900m 从已愈合的大区格合成（空洞跨区一致），大区窗并集外远洋填 0 |
| 升级路径 | 南岛阿尔卑斯山区要惠灵顿级纵坡可按区换 **LINZ 1m LiDAR**（nz-elevation 公开桶，全国采集 ~45GB，NZVD2016 垂直基准）——惠灵顿已证明地形按区换源管线不动 |

## 部署（三站化的新西兰站）

新西兰全国包不进主站：与惠灵顿 HD 覆盖层融合成新西兰站 <https://nz-satellite-59uw.zai.site>
（nz.js 索引 + 18 个 nz 全国包 66MB + 惠灵顿 LiDAR 城市 10MB + 在线瓦片影像，共 64.1MB + 页面 2.8MB）。
构建 `node tools/build-wellington-stage.js`（HEAD 快照，原地覆盖），部署在
`.zcode-site/site-nz/` 项目目录里 `zcode-site deploy ../stage-wellington`。发车卡按「索引注册+包在场」
入册（061-japan.js 尾部）。
站点互联（f2e30f8）：本站页签行右端挂「赛道·拉力 / 日本全国」互跳（build.js `WORLD_SITES.nz`
清单注入，530-menus 渲染；单文件惠灵顿卫星版不注入）。三站总览与部署纪律见
[sites.md](./sites.md)。

**卡面素材（2cdc39d）**：菜单卡缩略图的路网与区划轮廓出自包 meta 的 preview/outline
（tools/nation-meta-polish.py 可从已落盘的包重刷，再跑 japan-index.js 重生成 nz.js——packBytes
原样保留，IndexedDB 缓存键不变）。NZ 口径：轮廓以菜单卡实际比例做保拓扑简化，最大边缘误差 0.35px，
避免均匀跳点切掉拐角；预览 rank≤5（NZ 路网主体是 unclassified）×1200 行（注册表 previewRank/previewCap；
日本维持 rank≤2×420）。Wellington 卡片轮廓单独收紧到 0.1px，按 2× 栅格绘制以改善边缘平滑度。区界参考：
[Stats NZ Regional Council 2025（全区界）](https://services2.arcgis.com/vKb0s8tBIA3bdocZ/arcgis/rest/services/Regional_Council_2025/FeatureServer/0)，
CC BY 4.0；OSM 仍为游戏路网与实际边界主数据来源。

赛道覆盖北岛的 Manfeild、Pukekohe（历史布局）、Hampton Downs（National）和
Taupō（国际赛道），以及南岛的 Ruapuna（Christchurch）、Highlands（Cromwell）和
Teretonga（Invercargill）。大地图的金色赛道标记可设为导航目的地。
沿联络线驶入主环后自动进入对应的独立比赛；暂停或完赛时可返回全国地图。
中心线由 `tools/import-nation-tracks.py` 从 OSM 提取，并与全国路网和 Esri 影像共用投影。

**手作地标与 SH 路牌（2026-12-13）**：全国世界新增 17 个手作地标（天空塔、海港大桥、奥克兰战争
纪念博物馆、基督城/纸板大教堂、但尼丁火车站、拉纳克城堡 POI 模型替代等）与 10 处公路「巨型地标物」
（L&P 瓶、Ohakune 胡萝卜、Ōtorohanga 几维鸟、Te Puke 猕猴桃、Kaikoura 龙虾、Rakaia 三文鱼、
Turangi 鳟鱼、Tirau 羊/狗楼、Tui 瓶、雷因加角灯塔），坐标由 `tools/find-nz-landmarks.py` 从
OSM PBF 实测（aeqd nation 帧，惠灵顿清单同时输出 UTM HD 帧）；自动进大地图 POI 与导航
（062-nz-landmarks.js，细节见 [wellington-hd.md](./wellington-hd.md) 手作地标节）。
State Highway 干线每 2.2km 立一面 SH 号路牌（065-nz-highway.js + `src/data/nz-sh-refs.js` ref
兜底表，`tools/gen-nz-sh-refs.py` 生成）。

全国 900 米与 1800 米地形由 16 个分区包合成。网格原点是第一个采样点的中心，渲染和合成都按这个位置取样。坐标测试也会把两层粗网格与单一区域内重合的高程点比对。

## 重新生成

```sh
tools/nz-build-all.sh                      # 全流程：下载全国包 → 16 区 + 干线 → 地形 → 索引 → 构建
tools/nz-build-all.sh --region nelson      # 单区重跑
tools/nz-build-all.sh --skip-download      # 源包已在缓存
```

分步手动（与脚本等价）：

```sh
PY=.map-cache/venv/bin/python
$PY -I tools/import-japan.py .map-cache/wellington/new-zealand-latest.osm.pbf --trunk --registry tools/nz-regions.json
$PY -I tools/japan-merge-trunk.py --glob 'nz-trunk-*.part.gz' --out nz-trunk.gz --cache-dir nz --id nz-trunk --expected-districts 16
# 以下两行以 Wellington 为例，完成 16 区数据准备后再合成全国地形
$PY -I tools/import-japan.py .map-cache/wellington/new-zealand-latest.osm.pbf --pref wellington --registry tools/nz-regions.json
$PY -I tools/japan-terrain.py --pref wellington --registry tools/nz-regions.json
$PY -I tools/japan-terrain.py --trunk --registry tools/nz-regions.json
node harness/nz-road-coordinates.js
$PY tools/import-auckland-survey.py
$PY tests/nz-survey.py
$PY -I tools/gen-nz-road-tags.py .map-cache/wellington/new-zealand-latest.osm.pbf
node tools/japan-index.js --registry tools/nz-regions.json --out src/data/nz.js
node tools/nz-dem-index.mjs
node tools/nz-tunnel-survey.mjs
node build.js
```

## 数据许可

洞口地形及路面高程估计使用 [LINZ NZ 1m DEM](https://data.linz.govt.nz/)，© Toitū Te Whenua Land Information New Zealand，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。

Takarau 测宽使用 Wellington 2025 正射影像及 Wellington 2013–2014 LiDAR DEM、DSM，来源为 [Toitū Te Whenua Land Information New Zealand](https://data.linz.govt.nz/)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。试点区域较新的高程图幅有缺测，测量使用有有效值的较早测区。

地图数据 © OpenStreetMap contributors（ODbL 1.0）。地形 Produced using Copernicus WorldDEM™-90 © DLR
e.V. / Airbus DS provided under Copernicus。惠灵顿旧段的 LINZ 数据署名见
[wellington-map.md](./wellington-map.md)（LINZ 1m LiDAR · CC-BY 4.0）。
奥克兰地形与道路高程来自 [LINZ Auckland Part 1 2024](https://www.linz.govt.nz/data/linz-data/linz-data-service) DEM 和 DSM，© Toitū Te Whenua Land Information New Zealand，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。
