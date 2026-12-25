# Honda CR-V 24G 4WD（RM4 前期）

游戏编号 **`crv`**。本车是项目**「两级车身建模（高档 / 低档）」规则的首个完整实例**（规则全文见 [《车辆设计规范》两级建模章节](../../车辆设计规范.md)）：**高档**为顺滑而有棱角的连续截面壳（车壳 516 三角面，默认用于驾驶与车库），**低档**为真低模（除车轮外全部车身部件合计 **46 三角面**，严格 `< 50`，整体 CR-V 轮廓可辨认）；两档共用同一套官方真实尺寸轮系。两档对照大图见 [checks/model-quarters.png](checks/model-quarters.png)。

原型为 2012 年日规第四代 CR-V 前期 **24G 4WD（DBA-RM4）**：K24A 2.354 L 直四 i-VTEC（190 PS / 7000 rpm、222 N·m / 4400 rpm），5 速自动，REAL TIME AWD 适时四驱，整备质量 1540 kg。五门车身，17 英寸五组双辐轮面，兰花白珍珠为默认车漆，黑色轮眉与侧裙，D 柱竖向红尾灯。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [56149 完整线稿](source-honda-cr-v-2013.png) · [本田 2016 尺寸原图](source-honda2016-dimensions.png) · [资料索引](../README.md)

## 原型与规格出处

- 主尺寸、质量、动力、变速箱与速比取自本田官方 2016 年目录规格表本地副本 [docs/cr-v-spec-2016.pdf](docs/cr-v-spec-2016.pdf)（原文件 `https://www.honda.co.jp/auto-archive/cr-v/2016/webcatalog/driving/pdf/cr_v_spec.pdf`）中的 **24G 4WD** 栏，并与 2011 年发布 FactBook 本地副本 [docs/factbook-2011-11-28.pdf](docs/factbook-2011-11-28.pdf)（原文件 `https://www.honda.co.jp/factbook/auto/CR-V/201111/20111128_cr-v.pdf`）交叉核对。
- 前期（2011.12–2014）24G 4WD 参数与 2016 表内 24G 一致，另经 Carsensor `https://www.carsensor.net/catalog/honda/cr-v/F004/M001G002/` 与 Autoc-one `https://autoc-one.jp/catalog/honda/cr-v/fmc2223-mc8204/96463/` 交叉核对。
- 造型、车漆与官方新闻照取自本田 2011-11-28 发布页 `https://global.honda/jp/news/2011/4111128-cr-v.html` 及图片下载页 `https://global.honda/jp/news/2011/4111128-cr-v/image_download.html`。

| 项目 | 数值 |
| --- | --- |
| 长 × 宽 × 高 | 4535 × 1820 × 1685 mm（模型包络实测 4535 × 1820.6 × 1685.65 mm，含前后灯外凸面片） |
| 轴距 | 2620 mm（前后轮心 z = +1310 / −1310 mm） |
| 前 / 后悬 | 912 / 1003 mm（前保险杠 z = +2222 mm，后保险杠 z = −2313 mm） |
| 前 / 后轮距 | 1565 / 1565 mm |
| 轮胎 / 轮辋 | 225/65 R17，6.5J；车轮有效半径 0.36215 m，最小离地间隙 170 mm |
| 发动机 | K24A 2354 cm³ 直列四缸 DOHC i-VTEC |
| 最大功率 / 扭矩 | 140 kW（190 PS）/ 7000 rpm；222 N·m / 4400 rpm |
| 变速箱 / 驱动 | 5AT，速比 `[2.785, 1.613, 1.081, 0.772, 0.566]`，倒挡 2.000，主减速比 4.437；REAL TIME AWD |
| 整备质量 / 油耗参考 | 1540 kg；最高车速表列 185 km/h（仿真极速标定） |

## 四视图来源、裁切与借用部位

- 正、侧、后三张线稿来自 the-blueprints 免费蓝图 **56149**（页面 `https://www.the-blueprints.com/blueprints/cars/honda/56149/view/honda_cr_v__2013_/`，原图 `https://www.the-blueprints.com/blueprints-depot/cars/honda/honda-cr-v-2013.png`）。本地原图为 `source-honda-cr-v-2013.png`，**按原像素裁切、未缩放、未拉伸、未镜像**：
  - `side.png`：裁切框 `(0, 0, 1761, 662)`，尺寸 1761×662，车头向左，接地面在 v≈665.5（贴近裁切下沿外 3.5 px）。
  - `front.png`：裁切框 `(0, 690, 880, 1365)`，尺寸 880×675，接地面 v≈677。
  - `rear.png`：裁切框 `(890, 680, 1761, 1365)`，尺寸 871×685，接地面 v≈684。
- **`top.png` 借用同代官方 2016 RM4 尺寸图俯视**：56149 不含俯视图，改用本田官方同代后期尺寸图 `https://www.honda.co.jp/auto-archive/cr-v/2016/img/dimensions_photo.png`（本地原图 `source-honda2016-dimensions.png`），裁切框 `(410, 342, 885, 547)`，尺寸 475×205，**车头已在左侧，未镜像**。原图带 1820、1540、785 等宽度尺寸线，俯视图本身比例约 10.4 mm/px（长向）。
  - 借用差异：俯视借用图的保险杠端面细节与前期 56149 略有差异；前后保险杠外廓在模型中严格按前期侧视与官方 4535 mm 全长标定，俯视只作车身平面宽度、轮拱与玻璃平面走向参考。前脸、后保造型差异部位以正/侧/后线稿和 24G 实车照为准。
- **门数与车身核对**：侧视可见前、后两个外门把手（u≈890 与 u≈1285）、B 柱位置及独立后门开口后缘缝线，确认为五门 SUV（四扇侧门 + 尾门），不是三门车。正后视图为尾门玻璃、后雨刷、CR-V 铭牌与尾标，投影方向与侧视（车头左、+Z 为车头）一致。
- **后视线稿漏画修正**：56149 的后视图漏画了 D 柱上半段红色竖向尾灯轮廓（仅见下段横向灯块）。模型按本田官方后棚照 [photos/rear-studio.jpg](photos/rear-studio.jpg)（编号 55）与深蓝 24G 后斜照 [photos/rear-quarter-navy.jpg](photos/rear-quarter-navy.jpg)（编号 2）补回左右两条包角竖向红尾灯（`tail` 组，正后视与侧后视均可见），见 `checks/model-overlay-rear.png` 与实车叠图。

## 四视标定基准与比例偏差记录

模型原点在两轴中点地面 `(x, y, z) = (0, 0, 0)`，`+Z` 指向车头、`+Y` 向上、前后轴在 `z = ±1310 mm`（Blender 场景内以米为单位、Z 向上，即 `(X, Y, Z) = (x/1000, −z/1000, y/1000)`）。建模时 `docs/model.py` 采用以下线稿像素基准：

| 视图 | 横向/长向像素基准 | 接地与高度基准 | 比例与偏差说明 |
| --- | --- | --- | --- |
| 侧视 | 前/后轮心 u = 345.67 / 1391.61，轴距像素 1045.94 px；轴间中点 u₀ = 868.64 | 接地面 v₀ = 665.5 | 轴间严格按 2620 / 1045.94 mm/px 缩放（2.505 mm/px）；线稿全长像素偏短：前端 u≈34、后端 u≈1750 折算总长仅约 **4299 mm**（前悬约 **781 mm**、后悬约 **898 mm**，比官方 912 / 1003 mm 各短约 100–130 mm）。故建模侧视 z 用分段线性映射：轴间线性，前悬按官方 912 mm（车头 z=+2222），后悬按官方 1003 mm（车尾 z=−2313），车高按 1685 mm 标定 |
| 正视 | 色板中线 u₀ = 438.5，车宽像素约 803 px | 接地面 v₀ = 677.0，车顶外沿 v≈23 | 线稿横向相对车高偏宽约 13%（803 px 宽对应 1820 mm 的同时，车高仅约 655 px 对应 1685 mm）；建模按实宽 1820 与实高 1685 分别标定 |
| 后视 | 中线 u₀ = 455.0，车宽像素约 792 px | 接地面 v₀ ≈ 684，车顶外沿 v≈27 | 与正视同类横向偏宽；建模按实宽 1820、实高 1685 标定 |
| 俯视 | 车头端面 u≈15，车尾端面 u≈451；原点 u₀ = 228.65 | 横向中线 v₀ = 112.5 | 长向约 10.4 mm/px，横向约 10.58 mm/px；前后轴位置由官方前后悬（912 / 1003 mm）定位 |

### 叠图制作方法（不拉伸模型）

高档归档叠图 [checks/model-overlay.png](checks/model-overlay.png)（单图 [侧](checks/model-overlay-side.png) / [正](checks/model-overlay-front.png) / [后](checks/model-overlay-rear.png) / [俯](checks/model-overlay-top.png)）使用**游戏内装配好的 CR-V**（`game.car.models.crv`）的真实 WebGL 正交渲染，按 12 个材质分组与 `crvMesh` 顶点流逐点比对上色（蓝：车漆/车架/车顶，青：玻璃，橙：前灯，红：尾灯，深灰：下包围/格栅，浅灰：轮胎），与线稿做 `multiply` 混合保留黑线。所有视图**只做等比缩放和平移，不拉伸模型、不旋转剪切**：

- 侧视：390.0 px/m，模型原点对齐线稿 `(u₀, v₀) = (868.64, 665.5)`。车轮落在轮心附近（约 12 px 内）；模型前后保险杠遵循官方 912 / 1003 mm 悬长，因此两端比偏短的 56149 线稿各超出约 30 px（线稿本身悬长画短，不强行压缩模型去迁就线稿错误比例）。
- 正视 / 后视：各向同性比例 388.0 / 390.0 px/m，地面线对齐、车顶线精确重合（y≈23 / 27），车宽因此比横向拉宽的线稿窄约 6–12%。
- 俯视：96.14 px/m（长向 10.40 mm/px），原点 `(228.65, 112.5)`，车头朝左，前后端面与俯视外轮廓基本重合。

## 造型特征与简化边界

- 保留 RM4 特征：后掠包角前灯、U 形镀铬横条中网（`chrome` 组）与黑色进气格栅、黑色轮眉/侧裙/前后下包围、尾门两侧延伸至 D 柱的竖向红尾灯、整体式尾门压尾扰流轮廓。后视镜为贴合 A 柱的简壳。
- 按《车辆设计规范》，除玻璃外均为平面折面；每侧车窗为连续一整片玻璃（`sideGlass` 闭合轮廓复刻游戏侧窗），前后风挡/尾窗同属连续 `glass` 组；前灯白、尾灯红各自一块连续轮廓。前部贴面按正/后视标定 `(x_mm, y_mm)` 轮廓，用 `place_grid_on_surface` 细分成小四边形网格，每个网格节点沿世界 Z 轴对车壳实际三角面做射线吸附后沿 Z 外推（前灯外凸 8 mm、尾灯沿 Z 外凸 34 mm、镀铬在已生成的中网表面再外推 3 mm），并通过每三角形 7 个内部采样点的严格遮挡自检与 `lamp_visible` 0°/35° 可见性检查。贴面不挖孔破坏壳体闭合；游戏中 0°/35° 灯面射线可见性由 `tests/vehicle-dimensions.test.mjs` 验证通过。
- 不建模的细节：天窗、车顶鲨鱼鳍天线（官方侧视图天线与后视天线峰值不在模型包络内）、门缝/把手凹槽、灯内分色透镜、本田 H 徽标立字、行李厢内饰与底盘悬挂细节。

## 实车照片（本田 2011-11-28 官方新闻图，共 14 张）

原始下载页：`https://global.honda/jp/news/2011/4111128-cr-v/image_download.html`，图像地址规律为 `https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111<编号三位>L.jpg`。

| 本地文件 | 编号 | 原图 URL | 用途 |
| --- | --- | --- | --- |
| [front-quarter-silver.jpg](photos/front-quarter-silver.jpg) | 003 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111003L.jpg | 图注 **CR-V 24G**（银）前斜照；前灯、U 形镀铬中网、前杠与侧面比例核对，实车同机位叠图 A |
| [rear-quarter-navy.jpg](photos/rear-quarter-navy.jpg) | 002 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111002L.jpg | 图注 **CR-V 24G**（深蓝）后斜照；D 柱竖尾灯、尾翼、后杠核对，实车同机位叠图 B |
| [front-quarter-white.jpg](photos/front-quarter-white.jpg) | 001 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111001L.jpg | 图注 20G（白）前斜照；对照高低配前杠/灯组差异（主建模仍以 24G 照为准） |
| [front-studio.jpg](photos/front-studio.jpg) | 054 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111054L.jpg | 正前棚照，核对前灯上沿与机盖折线、中网高度 |
| [rear-studio.jpg](photos/rear-studio.jpg) | 055 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111055L.jpg | 后棚照，补回 56149 漏画的 D 柱竖向尾灯主依据 |
| [side-navy.jpg](photos/side-navy.jpg) | 042 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111042L.jpg | 侧面轮廓、轮拱包边、侧裙与车窗镀铬下沿核对 |
| [wheel-detail.jpg](photos/wheel-detail.jpg) | 048 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111048L.jpg | 原厂 17 英寸五组双辐轮面造型参考 |
| [side-quarter-navy.jpg](photos/side-quarter-navy.jpg) | 032 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111032L.jpg | 侧前斜视角核对前悬与 A 柱倾角 |
| [side-quarter-2.jpg](photos/side-quarter-2.jpg) | 033 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111033L.jpg | 侧后斜视角核对后悬、D 柱与尾门过渡 |
| [rear-quarter-street.jpg](photos/rear-quarter-street.jpg) | 044 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111044L.jpg | 街景后斜照，核对竖尾灯包角转折 |
| [rear-quarter-high.jpg](photos/rear-quarter-high.jpg) | 061 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111061L.jpg | 高位后斜照，核对尾翼与尾窗倾角 |
| [rear-quarter-white.jpg](photos/rear-quarter-white.jpg) | 062 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111062L.jpg | 白色车后斜对照，核对尾门牌照框与后杠高度 |
| [front-quarter-sunroof.jpg](photos/front-quarter-sunroof.jpg) | 064 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111064L.jpg | 带天窗车顶参考（模型按无天窗低配置简化） |
| [interior-dimensions.jpg](photos/interior-dimensions.jpg) | 026 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111026L.jpg | 车室内寸图，核对五座布局与车内宽 1540 mm |

## 建模、导出与游戏接入（两级架构）

- **高档脚本与低档模块分离但同场导出**：
  - [docs/model.py](docs/model.py)：负责高挡车身截面、窗框/玻璃、灯组与中网格架与共面/流形自检，并调用低档模块，一次输出两份网格 `crv-mesh.mjs`（高档 `crvMesh`）和 `crv-low-mesh.mjs`（低档 `crvLowMesh`）。高挡**不做大角度共面溶解**，直接按结构化截面 quad 条带导出，保持折面法线连贯、无压面拉出的扭曲长面。
  - [docs/low_poly.py](docs/low_poly.py)：独立的低档真低模生成器。全部用 4 点截面四边形条带搭出下部车身与溜背座舱，再在平面前后保险杠面上按 bilinear `(u, v)` 插值加外法线外推放置中网、镀铬条、前灯、牌照和竖向尾灯面片（分层 lift 固定 6 / 11 / 8 / 10 mm，保证贴面不陷进壳体也不互相穿插），导出前硬断言总面数 `< 50`。
  - 可编辑场景：[docs/CR-V.blend](docs/CR-V.blend)（本地保留，已打包内嵌四张线稿引用图；包含两个独立集合：`High · smooth angular` 高挡车壳与 `Low · under 50 tris` 低挡车壳，以及 `CR-V RM4 references` 参考图集合；米制、Blender +Z 向上、车头朝 Blender −Y）。
  - 游戏网格：高挡 [src/js/simulation/vehicle-dynamics/crv-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/crv-mesh.mjs)，低挡 [src/js/simulation/vehicle-dynamics/crv-low-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/crv-low-mesh.mjs)。
- 重跑导出命令（按仓库 AGENTS.md 规定，新车型未在独立导出器白名单内，走包装脚本，不直接调 `blender -b`）：
  ```bash
  python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 \
      -P reference/blueprints/Honda-CR-V-RM4/docs/model.py -- /tmp/crv-export
  cp /tmp/crv-export/crv-mesh.mjs src/js/simulation/vehicle-dynamics/crv-mesh.mjs
  cp /tmp/crv-export/crv-low-mesh.mjs src/js/simulation/vehicle-dynamics/crv-low-mesh.mjs
  cp /tmp/crv-export/CR-V.blend reference/blueprints/Honda-CR-V-RM4/docs/CR-V.blend
  ```
- 纯 Python 快速预检（不启动 Blender，同样直接产出两份 mjs）：`python3 reference/blueprints/Honda-CR-V-RM4/docs/model.py -- /tmp/crv-precheck`。
- 高挡纯 Python 拓扑断言：闭合壳无边界环、无 2 以上共用边、绕向一致、无 T 形节点、正体积，车窗面积复刻 `window_test_replica` 通过；高挡脚本内预算断言放宽为 300–1200 面（按顺滑造型需要分配，规范参考 450–900），包络实测车长 4535.0 mm、车宽 1820.6 mm、`roof` 组最高 1685.65 mm。低档脚本硬断言总面数 `< 50`。

### 两档分组面数（均不含车轮）

**高档 `crv-mesh.mjs`（合计 516 三角面，`model.shell`）**：

| 分组 | 面数 | 分组 | 面数 |
| --- | ---: | --- | ---: |
| `trim`（下包围/轮拱带/内衬/底板等） | 196 | `paint`（车门/翼子板/机盖/前后围钣金） | 146 |
| `frame`（窗框与外柱，`paint` 材质） | 52 | `glass`（前后风挡/尾窗/左右连续侧窗） | 42 |
| `housing`（后视镜壳底座） | 20 | `roof`（车顶） | 20 |
| `grille`（中网/牌照） | 12 | `head` / `tail` | 8 / 8 |
| `chrome` / `fog` / `mirror` | 4 / 4 / 4 | **合计** | **516** |

**低档 `crv-low-mesh.mjs`（合计 46 三角面，`model.lowShell`，严格 `< 50`）**：

| 分组 | 面数 | 分组 | 面数 |
| --- | ---: | --- | ---: |
| `paint`（侧板/机盖/前后围/尾门上部） | 20 | `glass`（前挡/后窗/左右侧窗） | 8 |
| `grille`（U 形中网 + 前牌照） | 4 | `head` / `tail` | 4 / 4 |
| `trim`（底板） | 2 | `roof`（车顶） | 2 |
| `chrome`（镀铬横条） | 2 | `frame` / `mirror`（空数组占位） | 0 / 0 |
| **合计（含全部非轮车身部件）** | **46** | 计数口径 | 与规范一致，不拆分子壳藏面 |

### 游戏内两档挂载与切换

- `car-shapes/honda.mjs` 的 `crv` 条目：`mesh: crvMesh`（高档）与 `lowMesh: crvLowMesh`（低档）。既有装配管线（`buildSimpleCarShell`、`buildCarCabin`、`buildCarDetails`）对两个壳分别复用同一套材质实例（车漆、车顶、玻璃、灯材质全部共享），因此车库改色对两档同时生效。
- `car-object.mjs`：带 `lowMesh` 的车型同时生成 `model.shell`（高档）与 `model.lowShell`（低档）并共享 `model.wheelsGroup`（轮组独立，不随车壳切换重建）。游戏内可用：
  - `car.setBodyTier('crv', 'low' | 'high')` 即时切换；`car.activeShell(model)` 返回当前生效壳。
  - 初始档位参数：URL 加 `?bodyTier=low`（或 `?bodyTier=high`），或设置 `settings.appearance.crv.bodyTier = 'low'`。默认 `high`，跨车型 `setType` 切换时保留本车档位并正确隐藏非当前车壳。
  - 适用口径：玩家驾驶、车库与画像默认高挡；低挡供低负载模式、远距展示或可切换低模场景使用。现有车流 `traffic-cars.mjs` 烘焙与远景 impostor 未改动（规范中已注明不混称为本车低档）。

### 轴距、轮距与轮毂/轮胎真实尺寸核对（官方规格 vs 游戏实装网格实测）

轮系尺寸严格按本田官方目录（24G 4WD：轴距 2620 mm、前后轮距 1565/1565 mm、轮胎 225/65R17、轮辋 17×6.5J）设置，并在 `tests/wheel-fitment.test.mjs` 新增专门回归测试锁定（同时断言 `CAR_SPECS`、`factoryWheel` 以及 `makeCar` 装配网格的包围盒与轮轴枢轴）：

| 项目 | 官方真实尺寸 | 游戏参数 | 游戏实装 3D 网格/枢轴实测 |
| --- | --- | --- | --- |
| 轴距 | 2620 mm | `wheelbase: 2.62` m | 轮轴枢轴 z = ±1310 mm，实测间距 **2620 mm** |
| 前 / 后轮距 | 1565 / 1565 mm | `axleTracks: [1.565, 1.565]` m | 轮心枢轴 x = ±782.5 mm，实测左右轮心面间距 **1565 mm** |
| 轮心离地高度 | 胎半径 362.15 mm（空载理论圆胎外径） | `wheelR: 0.36215` m | 枢轴 y = **362.15 mm**，胎底接地误差 `< 1e-5` mm |
| 轮胎规格 / 胎宽 / 外径 | 225/65R17（胎宽 225 mm，理论外径 431.8 + 2×146.25 = 724.3 mm） | `tyreW: [225,225]`、`tyreProfile: [[65,17],[65,17]]` | 轮胎网格包围盒宽 **225.0 mm**、外径 **724.3 mm**（Y/Z 双向） |
| 轮辋尺寸 | 17×6.5J（公称直径 431.8 mm，辋宽 6.5 in = 165.1 mm） | `fitments.crv` 默认 6.5J，`rimWidth = 6.5×25.4 = 165.1` mm | 轮辋材质网格包围盒直径 **431.8 mm**、宽 **165.1 mm** |

### 游戏装配与规格登记

- 规格与物理：`src/js/simulation/vehicle-dynamics/310-car-specs.mjs`（`CAR_PROTO.crv` / `CAR_SPECS.crv`），驱动 `awd`、`frontDrive: 0.75`（Real Time AWD 仿真标定），车重 1540 kg，轮距 1.565 m，轮胎 225/65R17。实测动力台架峰值 `190 PS / 7000 rpm`、`222 N·m / 4400 rpm`；直线加速标定入 `verify.js`（`STREET_ACCEL.crv` 0–100 km/h 8–12 s、80–120 4–10 s）与 `reference/physics-baseline.json`（模拟实测 0–100 = 10.15 s、80–120 = 6.29 s）。
- 造型挂接：`car-shapes/honda.mjs`（`crv` 条目，`body`/`cabin`/`windscreen`/`sideGlass`/`roofline` 及灯位中心）与 `car-details.mjs`（`case 'crv'` 走网格装配）。
- 车漆 5 款（`paint-options.mjs`）：兰花白珍珠 `White Orchid Pearl`（默认）、抛光金属灰、水晶黑珍珠、雪花银、暮光蓝金属。
- 轮组 4 套（`rim-styles.mjs`、`wheel-fitment.mjs`）：A 五组双辐（原厂 24G 17″ `twins`）、B 细十辐、C 枪灰双五辐、D 开槽双五辐；默认 6.5J，改装轮面选款 235/65R17、235/55R18、225/60R18、235/50R19；制动盘径 293 / 305 mm。
- 目录/多语言/声浪/仪表/交通流：`settings.mjs`（`CAR_ORDER` 日常组 `'utility16'` 后）、`car-catalog.mjs`（honda · suv · na · daily）、`zh.mjs` / `en.mjs`（含 `CRV`、`CR-V`、`本田CRV`、`思威`、`RM4` 搜索别名）、`bake-engine-lab.js`（排量 2.354 L、缸径行程 `[87, 99, 10, .34]`）、`474-audio.js`（K24A 声浪曲线，VTEC 凸轮切换点 5400 rpm 为估值）、`521-nz-instruments.js`、`traffic.mjs`（车流权重 18）。

## 验收记录与结果（高 / 低两级最终状态）

1. **两档游戏装配核对**：`node reference/blueprints/Honda-CR-V-RM4/docs/assembly.mjs /tmp/crv-assembly` 一次核对两套壳：
   - 高档 `model.shell`：与 `crvMesh` 分组**逐顶点最大误差 0 mm**，实装车身面数 **516**（`bodyTris: 516`）。
   - 低档 `model.lowShell`：与 `crvLowMesh` 分组**逐顶点最大误差 0 mm**，实装全部车身网格三角面合计 **46**（`lowBodyTris: 46`，严格 `< 50`，断言 `lowUnder50: true`），没有隐藏在子节点里的额外三角面；两档共用同一 `wheelsGroup`，四轮最低点接地误差 `< 1e-8 m`。脚本内同时跑 `setBodyTier` 双向切换断言。
2. **自动化两级规则测试**：新增 [tests/car-body-tiers.test.mjs](../../../tests/car-body-tiers.test.mjs)（4 项，已随 `npm test` 自动执行），覆盖：
   - **左右镜像对称**：低挡外表面在自身覆盖与左右镜像距离上误差均 `< 0.1 mm`（防共面四边形交叉序导致的重叠/漏面），前灯与尾灯导出三角面逐面精确镜像对称（`head`、`tail` 组左右顶点集完全镜像）。
   - 规范含两级章节、左右镜像对称条款与硬约束；游戏实装 `lowShell` 三角计数 `< 50` 且等于导出分组面数和；两档共用轮组、实测轮距 1565 mm、轴距 2620 mm、轮心离地 362.15 mm。
   - `setBodyTier` 切换可见性 / `activeShell` / `headlamps`、`setType('fit20')` 离开再返回时低挡选择与可见性保持、无 `lowMesh` 车型拒绝低档、无头测试里 `settings.appearance.crv.bodyTier = 'low'` 初始低挡直接生效。
   - 既有高挡测试继续通过：车窗面积与玻璃反射连续性（`vehicle-windows.test.mjs`）、灯面 0°/35° 与尺寸表（`vehicle-dimensions.test.mjs`）、官方轮系尺寸锁定（`wheel-fitment.test.mjs`）。
3. **两档同机位真实材质对照图**：[checks/model-quarters.png](checks/model-quarters.png)，三行六机位（前 3/4、正侧、后 3/4、正视、后视、正俯视）：第 1 行高挡雪花银（516 面）、第 2 行低挡雪花银（46 面）、第 3 行低挡兰花白珍珠（46 面）。低档保留了宽 U 形中网 + 镀铬横条、左右上挑前灯、前牌照、SUV 高顶溜背座舱与竖向红尾灯，侧面轮心与车轮完整可见，一眼可认出 CR-V 风格的 SUV。
4. **高档四视与俯视核对**：[checks/model-overlay.png](checks/model-overlay.png)（单图 [侧](checks/model-overlay-side.png) / [正](checks/model-overlay-front.png) / [后](checks/model-overlay-rear.png) / [俯](checks/model-overlay-top.png)），游戏内 WebGL 高挡正交渲染按分组填色与线稿 `multiply`，等比缩放无拉伸；高档俯视与官方尺寸图外轮廓的剪影 IoU 为 **0.9744**。线稿本身悬长偏短（等效约 4299 mm vs 官方 4535 mm）与正后视横向偏宽均已在标定表量化记录。
5. **实车同机位叠图（两档共用同一组物理相机，无后处理缩放/平移配准）**：
   - 机位仅由照片上实测的 2 个近侧轮心 + 2 个轮胎接地点拟合刚针孔相机（不以外轮廓 IoU 凑位）。高挡见 [checks/model-photos.png](checks/model-photos.png)，低挡见 [checks/model-low-photos.png](checks/model-low-photos.png)；每图三栏为「官方原图｜游戏真实材质 WebGL 模型｜50% alpha 叠图」。
   - 前斜机位（yaw 54.693°、pitch −0.330°、dist 16.0 m、f 1895.5 px、offset `(43.57, 36.72)`、相机离地 0.758 m、近侧轮心误差平均 2.09 px）：高挡轮廓 IoU **0.815**，低挡（46 面）轮廓 IoU **0.805**。
   - 后斜机位（yaw 126.226°、pitch −0.551°、dist 25.0 m、f 2691.6 px、offset `(−36.32, 11.72)`、相机离地 0.609 m、近侧轮心误差平均 0.84 px）：高挡轮廓 IoU **0.860**，低挡（46 面）轮廓 IoU **0.828**。
   - 46 面低挡与 516 面高挡在同机位下的轮廓 IoU 只差约 **1–3 个百分点**（轮系共用因此轮位完全重合，差距主要来自低挡省略前后保折面与小饰件），说明低挡在 `<50` 面下仍保住了整体形状；图中可见的低挡方正保险杠与溜背角块简化均如实呈现，未用图像变形凑齐。
6. **全量测试、构建与浏览器实机验证**：
   - `node tools/car-registration-audit.mjs`：「全部 108 台车登记完整 ✓」。
   - `npm test`：全量通过（`node --test` 汇总 **`pass 1281`、`fail 0`**，含新增两级测试与全部门车型既有测试；`architecture.js`、harness 检查及 `verify.js` 物理基线全部通过，`verify.js` 输出「全部通过（与基线一致）」，其余 107 台车指标零漂移）。
   - 构建：`npm run build` 成功，`node build.js --check` 通过。
   - 真实 Chrome（Metal WebGL）最终构建实测：
     - 默认高挡 URL（`?car=crv&autostart=1`）：`bodyTier === 'high'`，高档壳可见、低挡壳隐藏，高/低实装面数 516 / 46；按住加速 3.5 s 车速 **40.0 km/h**、位移 17.9 m；页面内调用 `setBodyTier('crv', 'low')` 后可见壳与 `activeShell` 正确切到低挡，0 报错。
     - 低挡 URL（`?car=crv&bodyTier=low&autostart=1`）：启动即 `bodyTier === 'low'`、`lowShell.visible === true`、高挡壳隐藏，页面内实测低挡壳 **46 面**；按住加速 3.5 s 车速 **39.9 km/h**、位移 17.9 m；调用 `setBodyTier('crv', 'high')` 切回高挡正常，0 页面 / 0 控制台错误。
     - 目录搜索 `CRV`、`CR-V`、`思威` 均只返回 `['crv']` 一张卡片（沿用最终页面流程验证）。
     - 旧脚本说明（与两档无关）：`tests/car-filters-web.mjs` 与 `tests/wheels-web.mjs` 因未适配新版首页「赛道/车库/出发」页签默认隐藏 `#home-car-browser`，在当前 HEAD 上仍会超时；CR-V 已按新页签流程单独实测通过。

## 估值与仿真标定项汇总

- 官方目录直接值：长宽高 4535×1820×1685 mm、轴距 2620、轮距 1565/1565、胎规 225/65R17、轮辋 6.5J、质量 1540 kg、功率 140 kW/7000 rpm、扭矩 222 N·m/4400 rpm、5AT 速比与 4.437 终传、最小离地 170 mm。
- 仿真/估算值：`frontDrive: 0.75`（Real Time AWD 动态分配简化）、非峰值点扭矩曲线插值（仅 190 PS/7000 与 222 N·m/4400 为目录点）、悬架刚度/阻尼/行程与质心高（`cgHeight: 0.56`）、风阻系数（`aeroDrag: 0.00036`）、制动盘径 293/305 mm（参考件号交叉）、声浪 VTEC 切换转速 5400 rpm（估值）、极速 185 km/h 标定值。以上不作为厂商实测声明。
- 文件跟踪说明：按 `reference/.gitignore` 约定，图纸原图、照片、PDF 和 `.blend` 仅保留在本地目录（README 内链接指向本地文件），git 跟踪 README、`docs/model.py`、`docs/assembly.mjs` 等文字与脚本文件。
