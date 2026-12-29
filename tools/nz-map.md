# 新西兰全国地图（干线底图 + 16 大区包 · 一个连续世界）

与 [japan-map.md](./japan-map.md) **同一条国家无关管线**：`tools/import-japan.py --registry tools/nz-regions.json`。
运行时是 061-japan.js `makeNationWorld` 工厂注册的第二个全国世界（`st.nation='nz'`）：干线底图常驻 +
≤4 区全细节包窗口换驻，16 区各一张全国地图出发卡，跨区驾驶无缝。
Wellington 大区卡直接进入 Greater Wellington。惠灵顿 City、Porirua、Lower Hutt、Upper Hutt 叠加[高清路网与 LINZ LiDAR 地形](./wellington-map.md)，其余区域使用全国数据。默认构建与本地试驾见 [README](../README.md)。

全国包使用 RCPK 整米坐标，编码前先对绝对坐标取整。重建后运行 `python3 tests/pack-coordinates.py` 和 `node harness/nz-road-coordinates.js` 检查坐标精度与各区共有道路。旧的干线包和 Nelson 包需要从 OSM 数据重新生成，重新打包网页无法恢复已累计的坐标误差。

奥克兰市中心另有 LINZ Auckland Part 1 2024 覆盖层。四组 1 米 DEM 和 DSM 在打包时生成 10 米地形网格和本批 10,443 条道路纵断面。覆盖范围约 9.3 × 13.9 公里，边缘 400 米内向大区地形过渡。与新测高速接续处沿实际共享节点使用连续的路面测量。

地面道路采样裸地高程，桥面按道路切线和车行道宽度提取横断面，排除异常高的遮挡物。隧道内的纵坡由洞口约束估算。相交道路只有共享拓扑节点才会合并。地标模型读取道路的位置和高程，模型尺寸不参与道路拟合。

## 道路、住宅和街道设施

`tools/nz-build-all.sh --strict` 联网核对全国源，同步 16 区的道路、地表、地址、海岸线、SH 编号及 `maps/nz-streets.gz`。设施层包含路灯、机动车信号、信号过街、停车、让行、限速牌和 NPC 使用的交通规则。`.map-cache/nz-survey-build/bin/python tools/nz_map.py streets --offline` 只适用于同一份已安装路网的设施重建。增量测绘、导出与来源校验见[生成器说明](./nz-map-builder.md)，覆盖统计见[路线图](./nz-map-roadmap.md)。

[NZ Map Builder](./nz-map-builder.md) 以 480 × 720 米为测绘单位，合并为可分块加载的道路、住宅和标线包。它复用全国版的坐标、OSM 和已缓存图幅。默认逐块清理新增栅格，之后用同一测绘库续建。旧的独立测宽脚本仍可用于研究单组断面。批量生成优先使用生成器。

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

### 桥面、桥头与分叉

裸地高程会记录桥下的河床或道路。加载新西兰路网时，生成器报告与游戏共用同一套桥面估算。纵坡异常的桥跨按两端支点和实际里程抬高低点。桥头也落在低谷时，先检查直接相连的引道。如果桥面仍然过陡，可沿同级、同层且只有两条路相连的接点继续取样。分段编号变化时累计距离。遇到分叉、已有测量控制或约 24 米处停止。环岛自身的桥跨可以利用同一环岛的接续段。桥面内部已有的较高点能为桥头提供约束，向外延伸的高度以两端较高的一端为限。若多段估算桥面在同一个低点接续，且每条桥跨都向外升高，则以各方向第一个控制点中较低的一个支撑接点。上层桥梁的净空会限制抬高量。

带完整测量控制的桥保留原有剖面。只含低权重过渡数据的桥可抬高跨内低点，仍保留原桥头。单向多车道桥在出口连接单车道匝道和主路时，按车道数分配桥头铺装宽度。需要同一层的真实接点、相容车道数与宽度、方向一致，并且没有固定测量。高架边缘到地面的距离和行车面同节点高差分别统计。

运行 `node harness/wellington-seams.js --bridges --strict` 复建全部区包的桥面，报告见 `.map-cache/road-dem/bridge-grades.json`。每个 OSM way 只统计一次，一座桥可以有多条记录。报告中的 `fixed` 表示固定剖面，`blended` 表示只有过渡数据，`estimated` 表示本轮进行了估算修正。高速超过 11% 或其他道路超过 18% 时记录最陡一段的两端。对同节点高差超过 5 厘米或未能重建的桥段，严格模式会报错。

### 洞口地形与引道测量

基础路网重建使用 `tools/nz-build-all.sh --strict`。整国和单区构建均通过 `node tools/nz-tunnel-survey.mjs --ensure` 核对路网和地形来源，输入变化时重算。随后检查全国桥隧、Homer 两端和 Huka 停车场。`--offline` 使用本地缓存。直接用生成器执行 `build` 并输出到游戏项目的 `maps/` 时也会核对输入指纹。单独导出街道设施或打包既有测区不会改变隧道测量。

生成器从各区原始道路图识别洞口，排除楼下通道、洞内续接节点和已有高清测量的道路。区包各自解析节点，按道路编号去重。用 `src/data/nz-dem-index.json` 固定 LINZ 1 米 DEM 版本，按坐标取原始图块，缓存到 `.map-cache/road-dem/native/`。每个 160 米格网包含 40 米过渡边带，生成 97 × 97 个间距 2.5 米的高程点。生成的 `src/data/nz-portal-survey.js` 随代码入库。网页将网格拆出为带内容版本的 `data/nz-tunnel-ground.gz`。

沿引道每隔至多 4 米横向取 5 个点，用连续低横坡的断面识别裸露路面。过滤桥下河床、异常横坡和无效高程，分叉不明时停止追踪。对局部道路中心高度做两轮加权直线拟合，沿长陡坡延伸到相连道路。两端都可靠时可据此估计洞内纵坡。上层道路净空仍会约束最终高度，空中 LiDAR 无法直接测到洞内路面。

本批 117 个待测洞口中，97 个取得可信引道断面。2 个缺少有效高程，11 个横坡或纵坡未通过筛选，7 个缺少明确的连接道路。缺测处保留估算。逐洞口记录见 `.map-cache/road-dem/tunnel-report.json`。高速引道从城市测区边缘的共享节点向外追踪，识别双语路名，遇到长桥或测量中断会在可靠路面上结束。`.map-cache/road-dem/motorway-report.json` 记录追踪及实际采用长度。运行 `node tools/nz-tunnel-survey.mjs --check --offline` 可逐字节比对重测结果。

### 手工景区

`src/data/nz-huka.js` 保存独立的停车场车道、林地、铺装、河槽与测区数据。区域和干线路网去重后，`scenic-access.mjs` 将入口接到当前道路图。道路反向、编号改变或简化掉路口节点时，仍按道路名称和位置连接。景区范围限制自动栅栏、杆件、建筑与重复停车道。地图生成工具不写这些文件。用 `node harness/wellington-seams.js --huka` 复核导航和坡度，网页回归从两个方向模拟驾驶到停车场。Homer 使用全国测量流程，地名只用于回归定位。

### 正射影像与 LiDAR 测宽

批量测量使用 `tools/nz_map.py`，由生成器按当前道路和拍摄区自动选择 LINZ 图幅。已知的明确路宽优先。生成器沿未标宽的适用道路每隔 4 米测量一道横断面，结合边线、持续色差、同层相邻道路和高程变化排除不可信读数。桥面使用地表高程连续性，跨层交叉只采纳最上层可见路面。识别白黄线时要求每像素不超过 12.5 厘米，整段检查遮挡，按 OSM 道路编号投影到实际三角形。切换游戏底图不会改变已测几何。

`src/data/nz-road-widths.js` 仍保留 Takarau 试点数据。新测区从 `maps/nz-width-*.gz` 加载，重叠断面优先用新测结果。缺少足够影像依据的路段保留原有宽度与默认标线规则。

## 数据要点

| 项 | 口径 |
|---|---|
| 行政层级 | 大区 = OSM admin_level=**4**（17 个关系含查塔姆群岛，剔除后 16 区）；TA/郡 = admin_level=**6**（区划取法） |
| 源包 | Geofabrik 新西兰全国 PBF。校验值和快照时间记录在 `maps/nz-source.json`，同一轮的所有基础包和设施使用同一份源 |
| 投影 | aeqd 球面 R=6378137，中心 **41.5°S / 172.8°E**（两岛质心，全国形变 <1%） |
| 道路范围 | 干线包括 motorway、trunk、primary 及其连接路。2026-12-13 OSM 快照的各区可驾驶路网按 way 去重后共 227,537 条，约 108,127 公里。沿路采样、航拍范围和复测结果见[全国验收记录](nz-map-roadmap.md) |
| 领海 | OSM 大区行政界含领海。区包面积校验使用行政界，菜单和运行时加载范围使用 OSM 海岸线陆地面与行政界的交集 |
| 排除 | 查塔姆群岛（约 176.6°**W**，独立领地非大区，天然出窗）、克马德克（29°S）、亚南极群岛；斯图尔特岛（Southland）保留 |
| 地形 | 全国三级同日本：区包 180-240m → 全国 900m（nz-dem-900.gz）→ 干线内嵌 1800m。**空洞防线**：GLO-90 陡山雷达空洞以字面 0 交付、缺测瓦片（404/截断下载）留白也是 0，都曾静默落成「海平面峡谷」（日本阿尔卑斯实测；NZ 重建时 S45_E167-171 截断瓦片曾混过体积与角窗校验，现 GLO-30 下载全波段解码）。识别按 0 值连通块：环带（膨胀 3 格）陆地占比>55% 且 **GLO-30 交叉验证**（ESA 编辑版，同桶 `_30_`→`_10_` 命名，陆上无源生空洞）簇内采样中位高程>15m 才判空洞，愈合优先直接采 GLO-30 真值、缺格近邻传播 + 8 轮缝合平滑；nodata>20%/空洞>45% 硬报错。**NZ 16 区实测零空洞**：404 瓦片经 GLO-30 双胞胎逐一验证全为纯远洋，陆上网格 GLO-90/GLO-30 零矛盾（Mt Cook 峰区 3434m、Arthur's Pass 757m、Gisborne 市区路网下 6m——跨层完全自洽；大区 bbox 角落切到岛另一侧的 0m 面是领海，勿当空洞）。干线 1800m+全国 900m 从已愈合的大区格合成（空洞跨区一致），大区窗并集外远洋填 0 |
| 近景道路高程 | 各等级道路都按车周位置加载 LINZ 原生 1 米 DEM，缺测处使用 8 米概览或本地地形。区域更新中的有效像素覆盖全国拼图，已有洞口、地标和道路测量保留各自的高程约束 |

## 本地地图和 ZCode 部署包

两种构建共用本机 `maps/` 中的全国 16 区、干线、基础地形、导航、街道设施、铁路、精测成果和惠灵顿高清层。隧道、引道与地标地形随游戏发布。卫星影像由浏览器向 Esri 请求。

| 用途 | 命令 | 产物与近景地形 |
| --- | --- | --- |
| 本地试驾 | `npm run build` | `.zcode-site/stage-wellington/`，保留生成器已准备且版本匹配的 `maps/nz-dem8/` 和可选的 `maps/nz-corr/`，使用工作区代码 |
| ZCode | `npm run build:zcode` | `.zcode-site/stage-wellington-zcode/` 和同名 ZIP，使用 Git HEAD 中的代码。带有 `nz-dem8-index.gz` 和解码脚本，省去两组本地地形缓存 |

打包需要 Git、tar、zip 和 unzip。需要指定提交时使用 `npm run build:zcode -- --ref origin/main`。构建读取本地 Git 引用和当前地图，按路网来源和测量指纹检查兼容性。任一文件超过 25 MB、目录超过 400 MB 或 ZIP 超过 200 MB 时构建失败，保留上次通过检查的部署包。这里按 1 MB 等于 1,000,000 字节计。公开发布见[三站部署](./sites.md)。

两种网页构建都用 `tools/nz-terrain-pack.mjs` 无损打包惠灵顿 30 米和 12 米地形、Mākara 地面与树冠、桥头和洞口测量窗口。NZH1 用相邻高程预测当前采样点，保存整数差值，大高差和缺测值可以直接保存原值。重叠窗口的采样有差异时，分别保留各自的值。测量窗口按 3.2 公里分组，首次使用时解码，保留原来的取样顺序和置信度。构建会用游戏解码器逐字节比对结果，任何不一致都会中止。原始测量、道路纵坡和本地 DEM 缓存保持原样。用 `node --test tests/nz-terrain-pack.test.mjs` 核对全部采样、共边、混合权重和旧格式兼容性。

ZCode 包复用 16 个地区包里的道路。构建时按原有空间分片规则生成导航数据，把各分片的道路序号和路名表位置写入 `nav-index.json`，逐片还原并与静态 gzip 比较。任何字节不一致都会中断构建。该优化适用于 RCPK v1，其他格式仍随包提供静态分片。本地试驾版始终生成静态分片。

用部署包自带的 `start.sh` 启动 Node 服务。浏览器按原来的带版本号的 `data/nav/*.gz` 地址请求分片。首次请求某地区时，后台线程扫描该区的道路记录，只展开所请求分片的顶点。并发请求共享同一份结果。服务缓存已生成的 gzip，后台线程只保留最近一个地区的索引，空闲 30 秒后退出。普通静态文件服务器无法还原这些分片。

按同一份 2026 年 12 月地图复测，256 个静态分片共 24.37 MB，索引在 ZIP 中约 1.08 MB，整个部署包由 192.51 MB 缩至 169.19 MB。后续扩充地图请以构建输出为准。用 `node --test tests/nz-zcode.test.mjs tests/map-packs.test.mjs` 检查构建限制、分片内容和服务响应。

游戏优先读随包高程，再查玩家浏览器同一站点下的 IndexedDB。缺少对应版本时，后台线程向 LINZ 请求所需的 TIFF 字节范围，核对响应和版本后解码。索引记录图幅版本，重新测绘不会误用已更新图幅的旧缓存。清除站点数据或浏览器回收空间后会再次下载。

车周约 3.2 公里内可用 8 米概览。原生 1 米高程在 520 米内全权重使用，向外过渡到 640 米，车辆驶离窗口中心约 300 米时开始准备下一批。相邻窗口会重用已有图块。浏览器缓存最近使用的 128 个原生图块，约 64 MiB，与离线下载的概览分开管理。首次加载或网络中断时，先使用已取得的高程和随包地形，缺块约一分钟后重试。道路和地形完成重建后一起切换。

地形网格按整段道路与路肩到地块的距离选择。50 米以内用 2.5 米网格，150 米以内至少用 5 米网格，其余普通地块使用 8 米网格。近景路面纵向采样间距上限为 2.5 米。用 `node harness/wellington-seams.js --sh35` 检查 Te Araroa Road 和 Whangara Road 的车道、采样与跨沟路面。更新 OSM 数据后用 `tools/gen-nz-sh-refs.py` 同步 SH35 缺失车道标记的路段，保留明确标注的超车道和实测宽度。

安装 Playwright 和 Chromium 后可用以下命令验证。先用 `PORT=8148 .zcode-site/stage-wellington-zcode/start.sh` 启动部署包，再按 README 启动本地站。第一项测试访问真实 LINZ，重开浏览器验证缓存，并在 Southland 模拟高程服务中断与恢复。第二项屏蔽 LINZ，验证已有本地高程。

```sh
SITE=http://127.0.0.1:8148/ node tests/nz-dem-web.mjs
SITE=http://127.0.0.1:8137/ node tests/nz-dem-web.mjs --local
```

[新西兰站](https://nz-satellite-59uw.zai.site)的发车卡按「索引注册+包在场」入册（061-japan.js 尾部）。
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
tools/nz-build-all.sh --strict
tools/nz-build-all.sh --region nelson
tools/nz-build-all.sh --offline --strict
```

按需要选择其中一条。首次运行会联网拉取资料，后续按输入指纹续建。单区重算也会检查全国源的一致性。下载量较大的正射影像默认只处理已安装、已缓存及抽查范围。用 `--expand 8` 继续扩展高分辨率主路和桥面测区。每次下载一个测区所需的新栅格，保存并校验派生成果后释放本块临时文件。原有缓存保持不变。详细选项见[生成器说明](nz-map-builder.md)。

### 全国道路分块测量

地面道路按同一标准提取，包含支路。沿中心线约每米取一次 LINZ 1 米裸地高程，横向寻找接近路面的平缓断面。生成器按 3072 米方格读取原始数据，解码后只在内存保留当前窗口和最近使用的 96 个图块。已有原始缓存可复用。首次全国采样约需 66 GB 流量，实际下载量受跨块复用、网络重试和源版本影响。

本次全国路包有 17,157 个采样块，压缩后共 45.63 MB，在本机占用约 83 MiB。901 个游戏路面图块共 13.22 MB，按位置加载。219,238 条地面道路中，218,544 条生成了纵坡，覆盖约 107,726 公里。其余 694 条道路共约 13 公里，沿用原有估算。

清单按区记录生成结果。全程有 1 米观测的道路计入 `nativeWays`，只需插值补缺的计入 `interpolatedWays`，混用两种高程的计入 `mixedWays`，全部依赖 8 米概览的计入 `overviewWays`。文件中的厘米单位表示存储精度，实地误差取决于测绘和路网定位。

在已有全国路包和 8 米概览的工作区中，可以直接生成路面包。

```sh
node tools/nz-road-profiles.mjs
node tools/nz-road-profiles.mjs --check
node build.js
```

中断后重新运行同一命令即可续建。每个方格的厘米高差保存在 `.map-cache/nz-road-samples/`，带道路几何、相交图幅版本和压缩校验。重算时先拼回整条道路，再拟合纵坡，每 4 米以内生成一个控制点。短空洞由两端推算，较长缺口尝试读取版本相符的本地 8 米概览。测量不足或坡度异常的道路沿用游戏内估算。桥面、隧道、已测绘城区和人工复核的山路继续使用各自的测量。

- 只处理指定区域可用 `node tools/nz-road-profiles.mjs --region auckland`。跨区重复的道路由大区表中最先出现的区域负责。
- 限制本次新增的采样块可用 `node tools/nz-road-samples.mjs --limit 20 --jobs 4`。全部采样完成后用 `node tools/nz-road-profiles.mjs --from-samples` 合成。
- `--offline` 只读本地资料。运行 `tools/nz-build-all.sh --road-profiles` 可在全国更新时同时重算道路。普通游戏构建只读取已有成果。
- 生成器将校验通过的图块和清单放入 `maps/nz-road-profiles/`。发布时需与对应版本的路网、高程索引一起分发。新西兰站按车辆位置加载，远景保留原有采样间距。
- 在支持写时复制的文件系统上，本地预览会与 `maps/` 共享基础地形的磁盘块。已有预览可用 `node build.js --compact-terrain` 逐块转换，再运行 `node build.js --check` 校验。

### 人工复核的道路校正

[校正清单](../reference/nz-road-audits/overrides.json)和[复核方法](../reference/nz-road-audits/README.md)随源码保存。地图更新后可用 `node tools/nz-road-profiles.mjs --audit-overrides` 离线检查已安装区域。重算纵坡时会记录匹配结果。构建全国网页时会重新核对清单，只在发布图块里写入仍适用的校正。已确认的平面线位修正由 [NZ 路网导入器](nz_alignments.py) 在基础路网阶段处理，待核查记录不会自动移动道路。

### Remutaka 和 Piha 的路面高程

[SH2 翻山段](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.10916,175.26912) 从 Main Road North 接到 Featherston 的 Ludlam Street，主线约 22.3 公里，另含分向桥另一幅的 229 米。[Piha Road 和 Seaview Road](http://127.0.0.1:8137/?stage=nz-auckland&drive=manual&autostart=1&at=-36.96050,174.47733) 从 Scenic Drive 至 Marine Parade North，约 15.2 公里。

生成器沿 OpenStreetMap 中心线每米读取 [LINZ NZ DEM 1 m](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/new-zealand/new-zealand/dem_1m/2193/collection.json)（CC BY 4.0）。在路堑里，中心线可能偏到山坡上，横向最多搜索 12 米，选取靠近中心且横坡合理的 4 米宽断面。按连续里程拟合纵坡，跨越道路编号和惠灵顿城区边界。桥下裸地和两处经 NZ DSM 1 m 确认的沟槽由两侧引道推算。结果是路面纵剖面的估计，无法分辨单个坑洼或补丁。

每条路的高程控制点间距不超过 4 米，随 `src/data/nz-hill-profiles.js` 分发。游戏以最多 2.5 米的间距生成路面。周边地形分辨率变化时，路面使用同一组高度。路网或高程来源更新后，可先重建再核查，离线核查需要保留原始图块缓存。

```sh
node tools/nz-hill-profiles.mjs
node tools/nz-hill-profiles.mjs --offline --check
node harness/wellington-seams.js --hills
```

检查程序在每条非桥道路上每隔 2 米量一次中点相对前后各 10 米连线的高差绝对值，跨出道路端点的窗口不计。下表为第 95 百分位，单位厘米。这个指标描述短距离起伏，包含真实的坡顶和坡底。

| 路段 | 原 8 米地形窗口 | 原 1 米近景窗口 | 修正后 |
| --- | ---: | ---: | ---: |
| SH2 Remutaka | 31.0 | 11.6 | 4.8 |
| Piha Road 和 Seaview Road | 30.1 | 9.7 | 7.9 |

Piha 在 `-36.96050,174.47733` 原有约 80 厘米的局部隆起，1 米数据表明此处持续下坡。在 [另一处弯道](http://127.0.0.1:8137/?stage=nz-auckland&drive=manual&autostart=1&at=-36.96783,174.49328)，中线及左右各 1 米处的断面都支持约 18 至 19 厘米的凸起，拟合后保留约 19 厘米。

### 独立地标地形

小范围地形由 `tools/nz-landmark-dem.mjs` 单独生成并随游戏源码分发。常规全国更新无需该工具的缓存。地标模型位置变化、LINZ 原生高程或 OSM 海岸线更新后，可按[地标地形核查](nz-terrain-check.md)重建。Huka 和好牧羊人教堂保留各自的专用地形。

```sh
PY=.map-cache/nz-survey-build/bin/python
$PY tools/nz_map.py terrain --strict
$PY tools/nz_map.py build --spot-check --offline --strict
$PY tools/nz_map.py verify
node harness/nz-road-coordinates.js
node harness/wellington-seams.js --grades --strict
node harness/wellington-seams.js --national
node harness/wellington-seams.js --castlepoint
node tools/nz-tunnel-survey.mjs --offline --check
npm run build
```

## 数据许可

地标地形、洞口地形及路面高程估计使用 [LINZ NZ 1m DEM](https://data.linz.govt.nz/)，© Toitū Te Whenua Land Information New Zealand，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。

Takarau 测宽使用 Wellington 2025 正射影像及 Wellington 2013–2014 LiDAR DEM、DSM，来源为 [Toitū Te Whenua Land Information New Zealand](https://data.linz.govt.nz/)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。试点区域较新的高程图幅有缺测，测量使用有有效值的较早测区。

地图数据 © OpenStreetMap contributors（ODbL 1.0）。地形 Produced using Copernicus WorldDEM™-90 © DLR
e.V. / Airbus DS provided under Copernicus。惠灵顿旧段的 LINZ 数据署名见
[wellington-map.md](./wellington-map.md)（LINZ 1m LiDAR · CC-BY 4.0）。
奥克兰地形与道路高程来自 [LINZ Auckland Part 1 2024](https://www.linz.govt.nz/data/linz-data/linz-data-service) DEM 和 DSM，© Toitū Te Whenua Land Information New Zealand，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。

### 玩家预载地形

新西兰版主菜单的「预载地形」支持以所选出发点或地标的驾驶入口为中心，预载半径 5、20、80 公里或全国的地形数据（采样间距 8 米）。关闭窗口会暂停，重新选择相同范围即可续传。驾驶和预载共享本站的浏览器缓存，版本变化后按需补齐。本地地图包已含的地块直接计入就绪数量。

下载估算包含可能用到的等高线补充和区域更新，未计网络重试。全国 13,087 块解码后约占 6.86 GB，另需浏览器存储开销。空间不足时可选较小范围。卫星影像仍按需加载，预载不包含制图用的航拍原图。

2026-12-16 已从本机测绘库导出 97 个测区（原有 61 个，新增 36 个），并回读校验 121 个派生包。当前 125 个目标测区尚余 28 个。生成的地图包保存在 Git 忽略的 `maps/`，构建 ZCode 压缩包时从本机读取。仅拉取 Git 提交无法同步测绘数据。

本轮 64 个扩展测区已全部完成，另加入 Gisborne 的 617/369 测区。共计 126 个测区，6545 个路宽断面，23137 段候选标线。已校验本地版及 ZCode 包（176.73 MB）。[测区坐标与校验值](./nz-survey-126.json) 可用于比对本地成果库。

## 交通数据与联机

[长期规划](../reference/主站与本地扩展包计划.md)区分开发机上的 `maps/`、随站默认新西兰内容和未来玩家自行选择的本地地图包。当前单机全国漫游与惠灵顿多人房可用范围不同。

全国街道设施包提供道路规则和信号关联。游戏据此模拟配时。[交通图构建器](./build-wellington-traffic.mjs)从同版地图生成 `wellington-traffic.gz`。常驻模式将图交给中继。按需模式仅在构建时使用该图，由[行程编译器](./build-wellington-trips.mjs)按途经区域索引路线、班次和停站，网站只下发版本化的行程数据与 Worker。

[按需重建方案](../reference/部署版多人联机与NPC混合驾驶计划.md#on-demand)在单机实况中由本机求值，在道路房中由房主求值，跨瓦片、跨四城高清边界的车沿用同一身份。地图换版须连同有向边、路层、道路标识和班次索引一起验证。见[实施手册](../reference/惠灵顿大区联机与NPC实施手册.md#on-demand)。

本地 [Melling Link 回归](../tests/traffic-melling.test.mjs)冻结了 32 条道路的平面几何、车道与让行关系。地图换版时保留原场景对照，另在新路网复测 `-41.205474,174.908423`。10 秒解堵与超速倾向由[驾驶逻辑](../reference/惠灵顿大区联机与NPC实施手册.md#traffic-driving)决定，地图包仍保存原始限速与方向。
