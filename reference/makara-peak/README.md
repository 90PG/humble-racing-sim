# 惠灵顿山地车路网

开放世界合计 669 段、370.74 公里、226,858 个高程点、647 个接点。详见[分段数据](coverage.json)。独立预览仍为旧版快照。

原西区和 Skyline 共 212 段、114.86 公里、70,588 个高程点、234 个接点。包括 Mākara 原有 58.23 公里，以及 Wrights Hill 11.02 公里、Zealandia Fenceline 9.57 公里、Polhill 13.30 公里、South Karori 接入线 0.74 公里和 Skyline 路网 22.00 公里。里程包括道路、共用段和分支。

## Rangituhi、Belmont 和 Wainuiomata

[区域轨迹快照](region-osm.json)由 © OpenStreetMap contributors 提供，按 [ODbL 1.0](https://www.openstreetmap.org/copyright) 使用。2026-12-27 提取，坐标按经度、纬度排列。按共同节点拆分并合并连续接驳，保留 way ID。Belmont Trig 上距离 33 厘米的两点并为一个接点。

新增 210 段，Rangituhi 17.35 公里、Belmont 47.08 公里、Wainuiomata 20.04 公里，另有 62.79 公里接驳。统计包含共用道和林道。线路为公开数据可确认的子集。Erlestoke 和 Rangituhi 的三处推断连接合计约 21 米。单向段保留 OSM 顺序，未标方向的 106 段在连通测试中按双向处理。等级只取 mtb:scale:nz。模拟器中的道路连接不代表现实骑行许可。桥梁和跳台未逐项实测。

使用下文 Wellington 2013–2014 的 1 米 DEM 和 DSM 补齐北部及东部。图幅为 BP31 0505、BP32 0501 和 0502、BQ31 0105、BQ32 0101、0102、0201 和 0202。下载时替换图幅代码和编号，将每对文件存为如 `BP31_0505_dem.tiff` 和 `BP31_0505_dsm.tiff`。沿用 1.65 米采样、2.5 米地形格网、5 米林冠和 9 点路面横断面。

## 北部支线、南海岸和东区

新增 247 段约 108.60 公里，其中约 25.19 公里为铺装接驳。其余包括山地车道、共用道、维护道和推断段。

- Karori Park 的 K Hole、Wahine Track 与 Kilmister Block 的 Chartwell Drive、Silversky 等支线接入 Skyline。
- Hawkins Hill 经 Car Parts、Barking Emu 等线路延伸至 Te Kopahou。Red Rocks 经 Ōwhiro Bay Parade 和 Happy Valley Road 可返回 Tip Track。
- Polhill 经 Holloway Road、Aro Street 接入市区，串联 Mount Victoria 与 Miramar。沿海道路绕过机场，沿用开放世界现有铺装路面。

[轨迹快照](wcc-expansion.json)取自 Wellington City Council Tracks（CC BY 4.0），211 条记录拆为 223 条路径。另从项目 wellington.gz 提取 8 条 OpenStreetMap 道路接驳（ODbL），统一使用 NZTM2000。35249、35250、19639 的接入部分及铺装段 1354 仅作连接。新增 16 段推断连接共约 86 米，以虚线显示。40 段方向不明，连通检查按双向处理。游戏路网不能证明现实通行权限。

沿用 Mākara 约 1.65 米纵向采样和 9 点横断面。南岸 1300、2422、35249、35250 的局部缺测位置使用 LINZ 2013–2014 年 1 米高程补齐。横坡、弯墙及林冠为估算值，未逐个实测障碍物。

## Skyline Walkway

从 Mākara 的 T4 北端经 Mākara Road 接至 Mākara Saddle。出发菜单可搜 `Skyline`、`Mount Kaukau`、`Old Coach Road` 或 `Churton Park`。Erlestoke Crescent 和 Old Coach Road 的两个外侧入口均朝山脊出发。

按 [WCC 轨迹快照](skyline.json)逐段建模，南北主线约 19.31 公里，包括到 Erlestoke Crescent 的接入道。游戏按平滑后的平面中心线计算，向北累计爬升约 731 米、下降约 777 米。[WellingtonNZ](https://www.wellingtonnz.com/visit/trails/skyline-walkway)标注 18.2 公里，两者差异的具体原因未确认。另含 Old Coach Road 两侧分支约 2.54 公里、Trig Lookout 约 52 米、Mākara 接驳约 106 米。各段按市政府记录保留双向通行，未加入旧线和纯步行道。

| 区间 | WCC OBJECTID 或道路来源 |
| --- | --- |
| Mākara Saddle 至 Mount Kaukau | 1330、1464 |
| Mount Kaukau 至 Old Coach Road | 1336、9235、7631、9234、32442 |
| Churton Park 延伸线至 Erlestoke Crescent | 32043、1471 的顶点 3 至 0、8833 |
| Old Coach Road 至 Johnsonville 和 Ōhāriu Valley、观景支线 | 32041、603、8834 |
| T4 至 Mākara Saddle | 从项目 wellington.gz 提取 OSM 1239983327、997056326、923033669。T4 端 3.02 米及鞍部端 6.56 米为推断连接，地图显示虚线。 |

路线高程全部来自 2025 年 1 米 DEM，站点按约 1.65 米间距采样，接点共同锁定三维坐标。横坡、路宽和林冠沿用 Mākara 估算方法。未实测沿线障碍物或确认实时开放情况。独立预览仅展示路网附近的地形图块。

## Wrights Hill、Zealandia 和 Polhill

在出发菜单搜索 `Wrights Hill`、`Zealandia` 或 `Polhill`。从 Koru 前往 Polhill，沿 South Karori Road、Hazlewood Avenue 和 Fitzgerald Place 进入 Salvation，经 Wrights Hill Road、Parade Ground 接围栏线，沿南侧经 Brooklyn Wind Turbine Route 转往 Highbury Fling。方向未标的分段保留 unknown。游戏连通测试允许这些段双向通过，不能据此判断现实通行权限。

[WCC 西区快照](wcc-west.json)含 80 条 EPSG:2193 记录。除按区域、骑行等级和非步行专用筛选的 77 条，还包括标有 MTB 等级但步行字段为空的 707、32044 和划入 Hawkins Hill 的 1353。按独立路径拆成 84 段。单向按端点高差定向，难度取 WCC。林冠、横坡、轮宽范围内的起伏及弯墙按原有方法估算，未逐项复核桥梁与障碍物。

[四段接驳道路](karori-roads.json)取自项目 wellington.gz 的 OSM 路网，保留 way ID，转为 NZTM2000，沿用下文 ODbL 署名。游戏使用原道路碰撞，独立预览用灰色路带表示。Fitzgerald Place 到 Salvation、Deliverance 的 13.55、14.16 米，Salvation 上端到 Wrights Hill Road 的 39.41 米和通往 Parade Ground 的 4.87 米为推断段，地图以虚线显示。

## Mākara Peak 原有范围

这份模型覆盖 [Trails Wellington 的 Mākara Peak 目录](https://www.trailswellington.co.nz/trail-areas/makara-peak)在 2026 年 12 月 17 日列出的 37 项，另含新开放的 Gnarleys、共用道和园区支路。按实际接点、方向、平行选线和来源拆成 102 个建模段。园区大地图中的彩色细线对应技术等级，褐色表示共用道，虚线表示暂拟或推断连接。

**58.23 公里是 Mākara 园内各段中心线的平面长度总和。** 其中包括 7.92 公里共用和维护道、并行选线、支路、182 米 OSM 接入段和下述暂拟段。统计官方单轨里程时不能直接使用这个数字。桥面已包含在线长内。模型共有 35,876 个高程采样点、129 个显式接点、13 座桥。无向连通检查覆盖全部 102 段。实际单向骑行还有方向限制和公园边界出入口。

## 在游戏里找到线路

按[项目说明](../../README.md)启动新西兰全国版。在出发菜单输入 `Makara` 查看公园景点及四个线路入口。选中公园后，汽车从 South Karori Road 入口出发，[软尾山地车](bike/README.md)从 Koru 出发。暂停进入大地图，搜索 `Gnarleys`、`Wild at Heart` 或某条小径的名字，确认分段长度、方向和难度后传送。公园小径不参与机动车导航。地图支持带海拔的坐标，例如 `x 159425.19 z -21697.96 y 390.2` 到 Aratihi，改成 `y 393.1` 到它上方的桥。按 R 优先回到当前高度附近的小径。

可从地图选“骑软尾出发”，或在车库搜索 MTB。W 踩踏，松开滑行，S 刹车，空格跳起。Q/E 左右移重。模型用于模拟器和建模复核。现实通行须看[公园公告](https://makarapeak.bike/)与现场标志。采集时 Upswing 和 Three Brothers 第一段的页面仍显示 2026 年 12 月 1 日维护关闭提示。此处保留线形，不提供实时开放状态。

## 骑行规划与模拟障碍

规划器沿接点切分线路，按单行方向寻路，给爬升、铺装接驳和推断段增加代价。先从当前位置找进入目标段的路线，经过目标段后尽可能接回出发点。已经在目标段内时从当前站点继续。无法返回时显示单程。方向未知按双向处理。小地图按实际经过的采样点更新，偏离超过 12 米时提示返回高亮线路。可重新选择目标规划。

Peak Flow、SWIGG、North Face 和 Gnarleys 已关闭自动障碍，详见[点云与骑行画面复核](survey.md)。

所有线路禁止自动生成跳台或波浪坡。新增跳台需有可靠的实地位置和坡形依据。部分线路保留模拟树根、碎石和岩石花园，避开桥面、接点和入口。轮胎与可见路面使用相同的三角形。局部抓地力按障碍类型调整。弯墙依连续弯曲程度和侧坡调整外缘，轮胎接地法线参与山地车转向计算。

## 路面横断面

**已完成**　全园 102 段中，18 段流畅型路线按弯向抬高外沿，19 段技术线和 54 段普通土路保留更多自然侧坡，11 段共用道采用较缓的路拱。Peak Flow 里程约 700 米处的发卡弯是检查样例。沿骑行方向入左弯时，右侧外沿应高于内侧，出弯后横坡平顺减小。

**待实测**　先选开阔弯道、林下窄路和相邻折返弯，核查原始点云的采集日期、地面点密度和路线对齐误差。只有内沿、中央、外沿都能取得可信地面点的位置，才用测量结果替换估算值。记录来源、采样位置和误差，缺测处保留估算标记。

全部 102 段按路宽取 9 个横向位置。地形数据采用 LINZ 2025 年 1 米 DEM 生成的 2.5 米格网，沿线路法向左右各取 3 米估计山坡趋势。人工流畅线按弯道曲率抬高外沿，普通土路和技术线保留较多自然侧坡，共用道保留路拱。桥面和接点附近平顺过渡。游戏绘制与轮胎接触共用横断面。横坡、弯墙与排水坡是推算值，横向采样间距不代表实测精度。

## 有待核实的部分

- [12 月 4 日园方公告](https://makarapeak.bike/news-blog/2026/12/4/new-track-addition-and-some-naming-changes)确认新增一段约 650 米的 G4 Leaping Lizard，从原 Upper Leaping Lizard 下行约三分之二处向右分出，汇入原 Leaping Lizard 与 Super Kanuka 的交点。目前没有核实到可用的精确新线测轨。`dec-2026` 用 658.22 米暂拟线表达这条连接。分岔点与旧线改名的分界也暂拟，旧线上段仍叫 Upper Leaping Lizard，等待正式新名。WCC 的 Track 7 是独立的上坡线。
- `skills-link` 和 `zac-link` 仅用于弥合两处端点缺口，合计 19.46 米。两段标为推断。Skills Area Return Track 的 `1522.0`、Miro Shortcut 和 Peak Flow Ridgeline Connector 方向待核。
- [12 月 17 日公告](https://makarapeak.bike/news-blog/2026/12/17/and-another-new-track-opens-at-mkara-peak)给出 Gnarleys 的正式名称、G5 等级、从 Varley’s 分出及先爬后降的走向。线形取 WCC 的 `36452`，保留旧拼写 Gnarlies 作为搜索别名。
- 线宽、横坡、弯道倾角、路肩、桥头高程、扶手、桥塔和吊索垂度按地形与路线类型估算。Wild at Heart 的 72 米跨度来自 Upswing 的路线说明。未逐点测量岩石、树根、跳台、木构件或路牌。林木按地表与地面高程差布置，不代表每棵树的真实位置。

## 资料及授权

| 来源 | 本地资料与用途 |
| --- | --- |
| [Wellington City Council · WCC Tracks](https://gis.wcc.govt.nz/arcgis/rest/services/Parks/WCC_Tracks/MapServer/0) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [wcc-tracks.json](wcc-tracks.json) 保存 NZTM2000，EPSG 2193 的 62 条 Makara Peak 记录，以及区域字段为空的 Supakanuka 记录 32067。保留各个独立路径，校准方向、名称、分段与交会点。 |
| [Toitū Te Whenua Land Information New Zealand](https://registry.opendata.aws/nz-elevation/) · Wellington City 2025 1 m DEM 和 DSM，由 Aerial Surveys 制作 · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 高程采用 NZVD2016。用 1 米裸地高程生成路线纵断面，重采样为 2.5 米地形格网。每 5 米取同批次 DSM 与 DEM 差值的五点中位数估计林冠。 |
| [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | [osm.json](osm.json) 从 2026-12-13 的[新西兰 PBF](https://download.geofabrik.de/australia-oceania/new-zealand.html)提取桥梁、观景点与南侧接入口的 WGS84 线形。桥头投影到对应中心线。保留 OSM way 编号和源数据，派生数据库遵循 ODbL。 |
| [Mākara Peak Supporters](https://makarapeak.bike/navigate) 和 [Trails Wellington](https://www.trailswellington.co.nz/trail-areas/makara-peak) | 对照线路名、方向、难度、实际分支以及近期变化。未再分发第三方的路线 GPX、图片或底图。 |

[coverage.json](coverage.json) 给出每段源记录、顶点范围、起终点经纬度、海拔增减、桥和接点。WCC 编号后的小数段依次是从零开始的路径序号及可选的原始起始顶点号。按原始顶点编号解释 `begin` 和 `end`，行驶方向可能反转。排除电塔检修支路 `574.0` 和约 21 厘米的重复岔口残段 `1201.2`。Nikau Valley 与 Super Kanuka 重合处只建一次，`1196.0.34` 的 `also` 标明共享关系。没有把仅在平面交叉的桥梁当作接点。

## 目录逐项对照

下表链接到 Trails Wellington 的各路线页。里程、难度与接点的逐段值见 [coverage.json](coverage.json)。一个目录项可以跨多段，一段也可由多条路线共用。

| 路线 | 模型分段 | 处理说明 |
| --- | --- | --- |
| [Aratihi](https://www.trailswellington.co.nz/trails/aratihi-intermediate) | 748.0 | 单向上坡，保留上跨桥下方通道 |
| [Bail Out](https://www.trailswellington.co.nz/trails/bailout-advanced) | 1013.0 | 双向 |
| [Big Tom’s Wheelie](https://www.trailswellington.co.nz/trails/bigtomswheelie-easy) | 913.0 | 连接上下两个交会点 |
| [Kārearea](https://www.trailswellington.co.nz/trails/karearea-intermediate) | 10038.0 | 分出前使用 Varley’s 上段 |
| [Koru](https://www.trailswellington.co.nz/trails/koru-easy) | 563.0、730.0、730.1、1442.0 | 包括入口桥 |
| [Lazy Fern](https://www.trailswellington.co.nz/trails/lazyfern-easy) | 912.0.11 | 拆出与 Starfish 相接的段落 |
| [Leaping Lizard](https://www.trailswellington.co.nz/trails/leapinglizard-advanced) | 725.0、915.0、dec-2026 | 新增段暂拟 |
| [Live Wires](https://www.trailswellington.co.nz/trails/livewires-advanced) | 123.0 至 123.9 | 分叉左线 G5、右线 G4，保留平行线 |
| [Magic Carpet](https://www.trailswellington.co.nz/trails/magiccarpet-easy) | 129.0 | G2 |
| [Miro](https://www.trailswellington.co.nz/trails/miro-easy) | 1169.0、1169.0.109 | Snake Charmer 至 Rimu 岔口双向、下行优先，之后单向上行到 Smokin’ |
| [Missing Link](https://www.trailswellington.co.nz/trails/missinglink-intermediate) | 561.0 | G4，双向 |
| [Nikau Valley](https://www.trailswellington.co.nz/trails/nikauvalley-advanced) | 560.0、1196.0.34、560.0.48 | 含共享段，保留三座桥 |
| [North Face](https://www.trailswellington.co.nz/trails/northface-intermediate) | 980.0 | G3 |
| [Peak Flow](https://www.trailswellington.co.nz/trails/peakflow-intermediate) | 985.0 | 山顶出发点 |
| [Pōhatu](https://www.trailswellington.co.nz/trails/pohatu) | 2022.0、1468.0、1451.0 | 上、中、下三段 |
| [Possum Bait Line](https://www.trailswellington.co.nz/trails/possumbaitline-advanced) | 915.0.20、1443.0 | 上行，含桥 |
| [Ridgeline](https://www.trailswellington.co.nz/trails/ridgeline-expert) | 570.0、1416.0 | G5 |
| [Ridgeline Extension](https://www.trailswellington.co.nz/trails/ridgelineextension-advanced) | 1528.0.326 | 与 Starfish 分段 |
| [Rimu Trail](https://www.trailswellington.co.nz/trails/rimutrail-easy) | 914.0 | 双向 |
| [Sally Alley](https://www.trailswellington.co.nz/trails/sally-alley) | 563.1、1414.0 | 与 Koru 入口拆开 |
| [Smokin’](https://www.trailswellington.co.nz/trails/smokin-intermediate) | 916.0 | G3 下行 |
| [Snake Charmer](https://www.trailswellington.co.nz/trails/snake-charmer) | 146.0、146.1 | 双向共用道 |
| [Starfish](https://www.trailswellington.co.nz/trails/starfish-intermediate) | 912.0、1528.0、1530.0 | G4，含桥 |
| [Supa Kanuka](https://www.trailswellington.co.nz/trails/supakanuka-intermediate) | 1196.0、1196.0.34、1196.0.44、32067.0、1201.0、1201.1、1201.3、1201.4、1201.5、1201.6、1201.7 | 游戏按园方新拼写 Super Kanuka，含改名的旧 ULL 下段 |
| [SWIGG](https://www.trailswellington.co.nz/trails/swigg-intermediate) | 557.0 | G3 下行 |
| [T4](https://www.trailswellington.co.nz/trails/t4-intermediate) | 930.0、930.1、930.1.1026 | 上坡主线及共用段 |
| [Three Brothers 1](https://www.trailswellington.co.nz/trails/threebrotherspart1-intermediate) | 1012.0 | 至 Upswing |
| [Three Brothers 2](https://www.trailswellington.co.nz/trails/threebrotherpart2-intermediate) | 1012.0.75 | 至 Ridgeline 交会点 |
| [Three Brothers 3](https://www.trailswellington.co.nz/trails/threebrotherspart3-intermediate) | 1012.0.281 | 横穿至 Allington 一侧 |
| [Trickle Falls](https://www.trailswellington.co.nz/trails/tricklefalls-expert) | 250.0 | 溪沟出口 |
| [Upper Leaping Lizard](https://www.trailswellington.co.nz/trails/upperleapinglizard-intermediate) | 1201.5.35 | 旧线上段，暂沿用旧名 |
| [Upswing](https://www.trailswellington.co.nz/trails/upswing-intermediate) | 1161.0 | Wild at Heart 悬索桥 |
| [Varley’s](https://www.trailswellington.co.nz/trails/varleys-advanced) | 898.0、930.1.1026 | G4 双向，后者与 T4 共用 |
| [Vertigo](https://www.trailswellington.co.nz/trails/vertigo-expert) | 576.0 | 两处短桥 |
| [Whā Out](https://www.trailswellington.co.nz/trails/whaout-advanced) | 1457.0 | G4 |
| [Yeah Gnar](https://www.trailswellington.co.nz/trails/yeahgnar-extreme) | 1171.0 | G6，含桥 |
| [Zac’s Track](https://www.trailswellington.co.nz/trails/zacstrack-intermediate) | 491.0、zac-link | 接入段为推断 |

其余建模内容包括 Gnarleys、Track 7、Skills Area 3 和两段回程、Koru 与 Miro 捷径、Upswing 观景支线、South Karori 入口、Comms、Allington、Tower 16／18／19、Snake Charmer、Sally Alley、Miro／Rimu、Aratihi、Upper Leaping Lizard 和 Peak Flow／Ridgeline 的连接线。相邻 Karori Park 和 Skyline 一带的独立路径不计入本园线路。

## 复现与导出

普通游戏构建读取已生成的 [nz-makara.js](../../src/data/nz-makara.js)，不需下载源栅格。要重新生成数据或另行导出，先在仓库根目录运行 `npm ci`，再准备以下十四张 LINZ Wellington City 2025 高程图，分别来自 [DEM 数据集](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington/wellington-city_2025/dem_1m/2193/collection.json)和 [DSM 数据集](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington/wellington-city_2025/dsm_1m/2193/collection.json)。默认存放目录为 `.map-cache/makara/`。

| 图幅 | 裸地 DEM 本地文件 | 地表 DSM 本地文件 |
| --- | --- | --- |
| BQ31 0203 | [BQ31_10000_0203.tiff](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington/wellington-city_2025/dem_1m/2193/BQ31_10000_0203.tiff) | [dsm_BQ31_10000_0203.tiff](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington/wellington-city_2025/dsm_1m/2193/BQ31_10000_0203.tiff) |
| BQ31 0303 | [BQ31_10000_0303.tiff](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington/wellington-city_2025/dem_1m/2193/BQ31_10000_0303.tiff) | [dsm_BQ31_10000_0303.tiff](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington/wellington-city_2025/dsm_1m/2193/BQ31_10000_0303.tiff) |

另需相同目录和命名规则下的 BQ31 0104、0204、0304、0305、0403 五组 DEM 和 DSM。所有 DSM 本地文件名加 `dsm_` 前缀。下载 Wellington 2013–2014 区域 1 米 [DEM](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington/wellington_2013-2014/dem_1m/2193/BQ31_10000_0303.tiff) 和 [DSM](https://nz-elevation.s3-ap-southeast-2.amazonaws.com/wellington/wellington_2013-2014/dsm_1m/2193/BQ31_10000_0303.tiff)，分别存为 `region_dem.tiff` 和 `region_dsm.tiff`。另按相同下载链接替换图幅号，准备 0104、0203、0204、0302、0304、0305、0403 七组区域图，命名为 `region_0104_dem.tiff`、`region_0104_dsm.tiff` 等。区域图补足 2025 数据缺测处，包括南岸部分中心线。游戏地形格网间距 2.5 米，林冠 5 米，边缘 60 米过渡。

```sh
node tools/import-makara-trails.mjs
node --test tests/makara.test.mjs
node tools/export-makara-model.mjs
npm run build
node build.js --check
```

运行导出工具后打开 `.map-cache/makara-model/`。两个工具的第一个位置参数都可指定栅格目录，导出工具的第二个位置参数指定输出目录。单独构建预览可用 `--html-only`。

- `index.html` 是内嵌 Three.js 和地形数据的离线预览。拖动旋转，右键拖动平移，滚轮缩放。选线后点击海拔剖面查看路面。可按难度或暂拟状态筛选。线网叠加层用于选线，关闭后可直接看三角网。
- `Makara-Peak.glb` 为米制 glTF 2.0，带顶点颜色。分组包括地形、分段路面、共用与接入道、桥梁、路牌和暂拟段。地面颜色根据林冠和高程生成。树木实例和路牌文字由游戏单独绘制。网格原点对应游戏坐标 `x=163200, z=-24960`，局部 X 向东、Y 向上、Z 向南。投影为 `+proj=aeqd +lat_0=-41.5 +lon_0=172.8 +R=6378137 +units=m`。
- `Makara-Peak.geojson` 为可在 GIS 中编辑的 WGS84 数据。按 `kind=section` 筛选线路，`bridge` 和 `junction` 分别代表桥和接点。高程数组 `stations_NZVD2016_m` 与顶点一一对应。独立高程属性避免把 NZVD2016 正高误当成 WGS84 椭球高。暂拟和推断线的 `basis` 为 `provisional` 或 `inferred`。

后续获得授权测轨时，在 [layout.mjs](../../tools/makara/layout.mjs) 同时替换 `provisional` 控制线和 `division` 岔口位置，按实测分界更新旧线命名，并重跑覆盖检查。模型的横断面和接触三角形共用同一计算，修改线宽、桥头或纵坡应重新检查桥上、桥下与岔口。

## 离线预览

直接打开 [preview/index.html](preview/index.html) 即可查看独立模型。页面自带数据和渲染代码，保留在仓库的 reference 目录中，不进入游戏发布目录。重新导出后可用生成的 index.html 更新这份快照。
