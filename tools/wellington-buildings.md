# 惠灵顿自定义建筑制作与验收规范

**验收首先看高度和整体形状。** 站在相近的街角对照实拍，楼顶与邻楼的高低关系、楼身宽深比例、屋顶轮廓和主要退台要对得上。开车经过能认出来，周边道路照常通行，窗格、装饰和招牌可以简化。

**每栋新增或重做的自定义建筑，至少要有一张能认清该楼外形的实拍图。** 尽量找不同角度的照片。Google 地图街景（Street View）有就用，没有也能用其他实拍完成验收。

本文的数字来自工作区盘点。制作顺序和验收清单是后续建议，单栋建筑的实测尺寸、测试阈值只适用于该处。

## 1. 先选建模方式

| 遇到的情况 | 放在哪里 | 可以照着看的实现 |
| --- | --- | --- |
| 需要单独导航到达的城市地标 | `WELLINGTON_LANDMARKS`，楼体锚点与驾车落点分开 | 蜂巢大厦、Te Papa、天空体育场 |
| 从车窗能认出的店面、办公楼、仓库及相邻场地 | `WELLINGTON_SHOPS`，按建筑或共同基座组织 | 聚港轩、BNZ、PwC、Queens Wharf |
| 一排同类立面或展厅 | 优先扩展 `WELLINGTON_COURTENAY` 或 `WELLINGTON_TERRACE_DEALERS` 对应的生成方式 | Courtenay 的多个租户共用外壳，Kent 的展厅与车位共用布局 |
| 成片校园、坡地楼群 | `WELLINGTON_CAMPUS` 用轮廓、层数和类型生成，特殊建筑另走 `WELLINGTON_MARAE`、`WELLINGTON_KELBURN` | Rutherford House 的塔楼、Kelburn 跨街连廊 |
| 只需改善街道风貌，现有楼体和轮廓正确 | 保留自动建筑，按[商区](../src/js/world/wellington-commercial.mjs)和[临街边](../src/js/world/willis-frontages.mjs)处理 | Willis 的分店宽度、窗距和雨棚，避开已手作的街角 |

主入口是 [062-wellington-landmarks.js](../src/js/world/062-wellington-landmarks.js)。先按地点、旧楼中心、招牌文字查重。**模型名和店名可能不同**，例如 PwC 对应 `Kumutoto Site 10`，BNZ 对应 `Whitmore Street Corner`。只换租户时，先查共用楼体上的 `signs`。

### 当前覆盖

本次盘点含 147 Lambton Quay、Petherick Tower、Public Trust 和 Maison Cabriole，按五张表展开后的登记条目计数。一条可以包含多栋楼、多个商铺，也可以是广场、吊车或连廊。Courtenay 的 31 条和 Terrace 车商的 7 条已计入街区。校园按模型行计数，运行时由一个校园条目汇总需要替换的旧楼中心。

| 表 | 条目 | 显式替换中心 | 每条主体三角面中位数 |
| --- | ---: | ---: | ---: |
| LANDMARKS | 23 | 28 | 3,356 |
| SHOPS | 123 | 177 | 3,396 |
| CAMPUS | 62 | 62 | 816 |
| MARAE | 2 | 1 | 4,896 |
| KELBURN | 3 | 3 | 396 |
| **合计** | **213** | **271** | **1,942** |

其中 76 条声明了 `signs`，47 条固定了 `datumY`，12 条有 `lot`，3 条有 `parkingContact`。这些功能按场地需要选择。主体三角面在平地、无浏览器环境下统计，不含子网格、文字贴片、展示车和地形支撑，不能直接推算帧率。

**范围边界**　[自动楼体](../src/js/world/nz-buildings.mjs)、[住宅](../src/js/world/nz-houses.mjs)和商区门面按地块生成，未计入上表。大区内还有[轮渡港](../src/js/world/062-nz-ferry.js)、[NZPP 航站楼与机库](../src/js/world/062-nzpp.js)、[城堡角灯塔、卡特顿钟楼等全国地标](../src/js/world/062-nz-landmarks.js)。这些使用各自的全国坐标及场地逻辑，修改时沿用原入口，避免再在城市层放一份。

## 2. 找实拍，校准高度和整体形状

### 找图和留证

- 按楼名、旧名、门牌和街道名搜索。优先找能看到楼脚和屋顶的全景，再补转角、侧面或斜航拍。设计事务所、建筑摄影师、当地新闻、房产资料和用户提供的照片都可用。一张街区实拍能清楚辨认多栋楼时可以共用。
- Google 地图街景可用时，沿路前后移动，核对开车接近时的轮廓、入口和邻楼顺序。注意拍摄年份和施工遮挡。找不到街景时，继续查其他实拍来源。
- 在复核记录里留照片来源链接或用户提供的图片标识，注明能看清哪一面、能确认什么，年份已知时一并记录。地图轮廓、规划效果图、AI 图和游戏截图都不能单独满足实拍要求。暂时找不到实拍时可以先做体块，标记“待实拍核对”。

例如，查 [BNZ Place 的 Jasmax 项目图集](https://jasmax.com/projects/bnz-place)可对照弧形转角和底部柱列。查 [PwC 的 Athfield Architects 项目图集](https://athfieldarchitects.co.nz/projects/commercial/kumutoto-site-10)可对照上层悬挑与两块裙房的关系。更多角度的记录方式见[国会片区复核](../reference/wellington-parliament.md)。

### 校准顺序

1. **认准对象。** 用地址、街角、左右邻楼和路口顺序确认截图拍的是哪栋。街景标注可能在道路对面。记录参考年份，区分永久结构、临时脚手架和后换的招牌。
2. **分段量高。** 优先用 LINZ 地面高程（DEM）和地表高程（DSM）或可靠的建筑尺寸资料。在同一高程基准下，取街边入口或场坪的地面高程，再取各片屋面内部的稳定高程。避开树冠、机房、天线和屋缘混合像素。局部屋高 = 屋面绝对高程 − 模型基准高程。坡地单独查下坡角和后门。缺测时用实拍中的楼层、檐线和邻楼对比估算，注明依据。
3. **先看整体形状。** 用正射图核对占地、宽深比和转角，用实拍核对裙楼、塔楼、屋顶、退台和悬挑。先用简化体块从相近角度对照照片，确认高低、前后和比例，再排窗和加招牌。资料有冲突时说明采用哪一版。
4. **先留空。** 在平面上标出必须保留的巷道、门洞、车库坡道、骑楼、庭院、水面和泊位，再围出建筑实体。对上下跨越的部分同时标底面高度。

| 模型 | 现有代码和测试提供的校准例子 | 只看整体包围盒会遗漏什么 |
| --- | --- | --- |
| BNZ，`quayWhitmore` | LINZ 2025 DSM 图幅 `BQ31_10000_0204`，屋面约 61 m，街面约 1.9 m，模型主屋面 59 m，最高点 60.6 m | 屋顶设备与主檐口的差别 |
| Maison Cabriole，`wellingtonCabriole` | 图幅 `BQ31_10000_0304`，街面约 2 m，前后屋面约 12 / 30 m，局部约 10 / 28 m | 临街矮楼、后退塔楼与外置绿楼梯 |
| PwC，`queensSiteTen` | 两层玻璃盒悬挑，测试在入口两处向上测得 13–14 m 净空，并横向检查下部退进深度 | 悬挑下方的空地及两侧不对称的裙房 |
| 蜂巢大厦，`wellingtonBeehive` | 含旗杆约 72 m，按 30 道肋柱交替检查实柱和开间 | 高度口径、环廊是否被实心圆筒堵住 |

## 3. 定位和替换旧楼

[城市配置](../src/js/world/road-network/061-wellington.js)负责注册，[全国地图](../src/js/world/road-network/061-japan.js)负责转换，模型内部使用局部米制坐标。

**用卫星图校准位置。** 新建或调整建筑时，先用路口、路缘等地面参照物把卫星图对齐城市坐标，再对照建筑基底的转角和临街边线校准 `x,z` 与 `yaw`。高楼屋顶在斜拍影像中可能偏离基底，必要时用正射影像或激光雷达复核。裙楼和塔楼分别核对，最后从游戏俯视图检查临街退距、邻楼间距和通道。

| 参数 | 约定与检查 |
| --- | --- |
| `n`、`model` | 名称唯一且稳定，同时用于对象查找和几何缓存。测试按名称取模型，避免依赖数组顺序。 |
| `x,z`、`yaw` | 城市坐标 X 向东、Z 向南、Y 向上。条目 yaw 用度，Three.js 旋转和招牌 yaw 用弧度。注明模型哪一面朝街。聚港轩朝 Tory 的是局部 +Z，对面公寓则是 +X。 |
| `blocks` | 填原地图建筑中心。PwC 的模型锚点为 `[281,-576]`，替换中心为 `[284,-574]`。合并地块时列全旧楼，保留巷道和邻楼。 |
| `datumY`、`entranceX/Z` | 固定绝对基准优先。未指定时，启用 `landmarkTerrain` 的路径可用局部入口偏移取地面，默认偏移为零。模型各层的 Y 相对此基准。 |
| `driveX/Z` | 导航落点选可驶入的临街道路，检查方向、层级和能否看见入口。新增街景条目不自动获得主地标入口。 |

- 查 [wellington.gz](../src/data/wellington.gz) 中的 `buildings`，字段依次为 `[x,z,宽,深,高,角度弧度]`。坐标换算可参考 [find-nz-landmarks.py](find-nz-landmarks.py)。用 UTM 60S 时，X = E − 313781.06982，Z = 5427052.79588 − N。旧导入器用 60N 口径同时减去同口径原点，切勿混用两套绝对北距。全国投影和附加旋转交给 `toWorld`。
- [cityLandmarkReplaces](../src/js/world/road-network/061-city.js) 对显式中心逐轴判断，X、Z 差值都要小于 1.6 m。`blocks:[]` 表示不替换旧楼，适合纯水面设施。省略 `blocks` 时才走 `rx/rz` 范围判断。密集街区优先列中心，防止误删邻楼。
- 全国详图与城市矩形包可能分栋不同。零匹配时查该位置有无详图、旧轮廓是否偏移，多匹配时查看每个轮廓是否都应替换。保留原始路网，避免靠放大替换范围来掩盖重叠。

## 4. 从驾驶视角分配细节

| 检查距离 | 优先做什么 | 复核示例 |
| --- | --- | --- |
| 远处和俯视 | 平面转折、天际线、前后高度差、屋顶和邻楼间隙 | BNZ 圆角船头，蜂巢大厦退台，天空体育场椭圆屋盖 |
| 路口斜视 | 整栋的窗带节奏、柱网、转角、悬挑与材质分区 | Deloitte 斜撑、Shed 21 砖墙与拱窗、PwC 架空玻璃体 |
| 经过门口 | 入口进深、雨棚下沿、招牌两面、柱脚和路缘衔接 | 聚港轩绿花格雨棚、龙纹圆牌、双面中英文吊牌与旁边通道 |
| 从背面或水面看 | 真实可见的侧墙、消防梯、连廊、码头和船只 | Eastbourne 的船体、桅杆与岸边相互留空，Foxglove 保留滨水通道 |

**实现约定**

- `model(add,box)` 在局部坐标内建模。`box(x,y,z,w,h,d,color)` 以中心定位，`add(geometry,color,x,y,z)` 可放置预旋转的几何体。斜边和凹角用 `wellingtonFootprint(add,points,bottom,top,color)`，沿每段真实墙线排窗。先拆开支柱、上盖和两翼，保住开口。
- 重复构件用层数、间距、端点生成。自建三角面补法线。主体由 `buildWellingtonLandmarks` 合并并缓存，共用顶点色材质。通常用色块、窗框和少量进深表达玻璃，确需看见展车时再加独立透明面。比较同类模型面数，优先删去行驶中看不见的重复小件。
- `signs` 使用局部位置、宽高、文字、`ink` 和可选底色 `paint`。检查平面法线、墙面间距和两侧可读性。浏览器才会绘制 Canvas 招牌，Node 测试无法发现缺字或文字被墙遮住。临时隐藏招牌再看一次，确保主体本身有识别特征。
- 室外铺装用 `pavement` 或 `lot.paint(strip)`。让铺装、标线和室外车辆共用坡面，按实际范围处理树木与地形穿透。按[停车场与室外铺装规范](nz-map-builder.md#建筑补丁的室外铺装)检查入口、轮位接地、远距离闪烁和瓦片重载。可行驶多层车库另接 `parkingContact`，共用坡道和楼板尺寸，检查车轮、护栏碰撞与跟车镜头。展示车本身不提供可行驶楼板。

## 5. 验收与复查

**先做实拍对照。** 把游戏截图和实拍放在一起，尽量对齐路口、视角和邻楼。先比主屋面与邻楼檐线，再比外轮廓、转角和主要空隙。若高低关系反了、塔楼退错方向或悬挑下方被填实，先修主体。自动测试无法代替这一步。

**再跑盘点。** 在仓库根目录运行[只读脚本](../harness/wellington-buildings.mjs)，默认检查名称、主体几何数值、显式旧楼中心的单一匹配和归属。清单按制表符分列，可按名称或坐标查找。

```sh
node harness/wellington-buildings.mjs
node harness/wellington-buildings.mjs --list
node harness/wellington-buildings.mjs --list | grep -Ei 'pwc|bnz|聚港轩'
node harness/wellington-buildings.mjs --detail
```

`--detail` 另需本地 `maps/nz-detail-wellington.gz`。本次 271 个中心在城市包均单独命中，在本机详图中 251 个单独命中、19 个未命中、Rajdhani 命中两个。详图差异作为复查线索，只有查看轮廓和实际加载结果才能判定重楼或漏楼。更新地图或模型后以重新运行结果为准。

**再测最容易出错的关系。** 测高度时分开取主屋面与附属物。测朝向时把局部法线转到世界坐标，和指向最近街道的方向比对。将低处顶点变换到同一坐标系，比较到路段的距离与半幅路宽。对跨街结构、长墙和门洞补射线或截面检查，防止只有两端通过。

```sh
node --test tests/nz-{landmarks,landmark-terrain,parliament,hill-street,vuw,cable-car,civic-square}.test.mjs
node --test tests/nz-{taranaki-wharf,spotlight,block-material}.test.mjs tests/willis-frontages.test.mjs
node --test tests/nz-{airport-parking,thorndon}.test.mjs
```

涉及 Midland Park 时，另跑 `node --test tests/nz-midland.test.mjs`。

**最后进游戏。** 对照同一街角两个来车方向、门口近景和高位斜俯视。沿海加水侧，坡地加下坡侧，车库双向开一遍。看邻楼和路面时等待瓦片加载完，驶离再返回，检查重复楼体、闪面、悬空、埋地和通道被堵。单体白底图可用于看形体，现场验收保留邻楼、路面、地形与车辆。

已有 [Queens Wharf 和 Te Papa 机位](../harness/wellington-waterfront.py)可复用。需要本地地图数据、Chrome 和 Python Playwright。机位数组依次为相机 XYZ、目标 XYZ 和可选视场角，Y 用绝对高程。换街区时同步调整加载中心。

```sh
npm run build
python3 harness/wellington-waterfront.py --site .zcode-site/stage-wellington --queens
python3 harness/wellington-waterfront.py --site .zcode-site/stage-wellington --museum
```

### 单栋交付记录模板

复制到复核记录里，逐项填写。未检查的项目留空。

- [ ] 地点、模型名、相邻路口
- [ ] 至少一张实拍图的链接或图片标识、视角、可确认的特征和已知年份
- [ ] 相近角度的游戏截图，核对主屋面与邻楼的高低、宽深比、屋顶轮廓和主要退台
- [ ] 卫星图来源、定位参照点及游戏俯视图，核对位置、朝向和临街退距
- [ ] 锚点、朝街轴、替换中心、保留的邻楼与通道
- [ ] 地面基准、主屋面、附属最高点、实测或估算依据
- [ ] 从远处、路口、门口分别能认出的特征
- [ ] 两端来车与高位截图、净空或接地测试、重新加载结果
- [ ] 露天车位对照卫星图或正射航片，核对排向、数量、斜停角度、通道和禁停区。记录影像来源与遮挡范围
- [ ] 有停车场时，记录入口与道路衔接、轮位接地偏差、远近景标线和重载结果。多层车库另记各层与坡道的通行情况
- [ ] 未核实的立面、简化项、仍需复查的差异
