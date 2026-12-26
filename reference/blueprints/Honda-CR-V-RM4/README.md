# Honda CR-V 24G 4WD（RM4 前期）

游戏编号 **`crv`**。按[车辆设计规范](../../车辆设计规范.md)只保留一套 **540 个三角面**的车身，供车库、驾驶和车流共用。

**[当前尾灯为单色红](checks/model-tail-red.png)。** 每侧上段 7 面、下段 5 面共用红色制动灯材质。Blender 和游戏网格保留独立的 `tail`、`tailClear` 分区。下方双色图留作原厂分区参考。

[十机位交互对照](checks/model-compare.html) · [尾灯特写](checks/model-taillights.png) · [刹车实拍](checks/model-brake.png) · [灯尖与透视](checks/model-seam.png) · [后窗与黑色饰板](checks/model-tailgate.png) · [实车与两版模型](checks/model-balance.png) · [网格调整](checks/model-topology.png) · [灯眉和机盖](checks/model-hood.png) · [中网分色](checks/model-grille.png) · [原厂轮圈](checks/model-wheel.png) · [实装五视图](checks/model-quarters.png)

原型为 2012 年日规第四代 CR-V 前期 **24G 4WD（DBA-RM4）**：K24A 2.354 L 直四 i-VTEC（190 PS / 7000 rpm、222 N·m / 4400 rpm），5 速自动，REAL TIME AWD 适时四驱，整备质量 1540 kg。五门车身，17 英寸五组双辐轮面，兰花白珍珠为默认车漆，黑色轮眉与侧裙，D 柱竖向红尾灯。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [56149 完整线稿](source-honda-cr-v-2013.png) · [本田 2016 尺寸原图](source-honda2016-dimensions.png) · [资料索引](../README.md)

## 原型与规格出处

- 主尺寸、质量、动力、变速箱与速比取自本田官方 2016 年目录规格表本地副本 [docs/cr-v-spec-2016.pdf](docs/cr-v-spec-2016.pdf)（原文件 `https://www.honda.co.jp/auto-archive/cr-v/2016/webcatalog/driving/pdf/cr_v_spec.pdf`）中的 **24G 4WD** 栏，并与 2011 年发布 FactBook 本地副本 [docs/factbook-2011-11-28.pdf](docs/factbook-2011-11-28.pdf)（原文件 `https://www.honda.co.jp/factbook/auto/CR-V/201111/20111128_cr-v.pdf`）交叉核对。
- 前期（2011.12–2014）24G 4WD 参数与 2016 表内 24G 一致，另经 Carsensor `https://www.carsensor.net/catalog/honda/cr-v/F004/M001G002/` 与 Autoc-one `https://autoc-one.jp/catalog/honda/cr-v/fmc2223-mc8204/96463/` 交叉核对。
- 造型、车漆与官方新闻照取自本田 2011-11-28 发布页 `https://global.honda/jp/news/2011/4111128-cr-v.html` 及图片下载页 `https://global.honda/jp/news/2011/4111128-cr-v/image_download.html`。

| 项目 | 数值 |
| --- | --- |
| 长 × 宽 × 高 | 4535 × 1820 × 1685 mm（模型包络实测 4535 × 1820 × 1685 mm，不含后视镜） |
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

模型原点在两轴中点地面 `(x, y, z) = (0, 0, 0)`，`+Z` 指向车头、`+Y` 向上、前后轴在 `z = ±1310 mm`（Blender 场景内以米为单位、Z 向上，即 `(X, Y, Z) = (x/1000, −z/1000, y/1000)`）。各视图的原始读数及差异如下：

| 视图 | 横向/长向像素基准 | 接地与高度基准 | 比例与偏差说明 |
| --- | --- | --- | --- |
| 侧视 | 前/后轮心 u = 345.67 / 1391.61，轴距像素 1045.94 px；轴间中点 u₀ = 868.64 | 接地面 v₀ = 665.5 | 轴间严格按 2620 / 1045.94 mm/px 缩放（2.505 mm/px）；线稿全长像素偏短：前端 u≈34、后端 u≈1750 折算总长仅约 **4299 mm**（前悬约 **781 mm**、后悬约 **898 mm**，比官方 912 / 1003 mm 各短约 100–130 mm）。建模时保留 912 / 1003 mm 悬长，按实车照校正两端轮廓 |
| 正视 | 色板中线 u₀ = 438.5，车宽像素约 803 px | 接地面 v₀ = 677.0，车顶外沿 v≈23 | 线稿横向相对车高偏宽约 13%（803 px 宽对应 1820 mm 的同时，车高仅约 655 px 对应 1685 mm）；叠图按车宽等比标定 |
| 后视 | 中线 u₀ = 455.0，车宽像素约 792 px | 接地面 v₀ ≈ 684，车顶外沿 v≈27 | 与正视同类横向偏宽；建模按实宽 1820、实高 1685 标定 |
| 俯视 | 车头端面 u≈15，车尾端面 u≈451；原点 u₀ = 228.65 | 横向中线 v₀ = 112.5 | 长向约 10.4 mm/px，横向约 10.58 mm/px；前后轴位置由官方前后悬（912 / 1003 mm）定位 |

### 叠图制作方法

[四视叠图](checks/model-overlay.png)及单图 [侧](checks/model-overlay-side.png) / [正](checks/model-overlay-front.png) / [后](checks/model-overlay-rear.png) / [俯](checks/model-overlay-top.png)取自游戏装配的车身和原厂车轮。各视图内横纵同尺度，按上表原点定位，边缘补白保留超出原图的车身。侧视按轴距取 399.21 px/m，正后视按车宽分别取 441.21、435.16 px/m，俯视按全长取 96.14 px/m。正后视线稿的车顶因此低于模型，侧视两端悬长短于模型。俯视借用后期车型，不以其灯形确定前期包角。

## 造型特征与简化边界

- [前灯与中网](checks/model-headlights.png)按前期实车重新取点。灯眉从中线两侧约 410 mm 处向外抬起，中网上角伸到约 539 mm，嵌进灯眉下方。灯底在距中线约 470 mm、高约 774 mm 处接入中网，中网再向下收成宽约 600 mm 的平底。
- [中网两侧](checks/model-grille.png)从灯眉下方向底角收窄。每侧用原有的 4 个三角面表现深炭灰斜面，中间保留黑底和空心车标外框，省略镀铬横条与标内字形。
- [前灯与机盖](checks/model-hood.png)共用上沿。从中网缺口到灯尖只留一个折点，灯尖直接接到翼子板。每侧前灯用 8 个三角面，最外侧的后掠尖角在 (±806.45, 1036.2, 1538.5) mm。主灯出光点在 (±680, 910, 1901.521) mm。
- [前杠局部](checks/model-bumper.png)对比简化前后的漆面。灯下大平面在距中线 300、660 mm 处转折，最外侧折线从雾灯上方的 820 mm 向内收至灯下约 810 mm。每侧雾灯罩是共面六边形。平滑法线仅用于玻璃。
- 每侧是一片连续玻璃，后侧窗收成尖角。镜座与车肩共边。车门中段保留大平面，黑色轮眉连接侧裙和轮拱内衬。
- [尾灯特写](checks/model-taillights.png)按 24G 的 061 后俯、002 侧后和 044 街拍取形，再用 20G 的 055 正后照核对。红色竖灯沿 D 柱下行，在转向后翼子板处收窄。下方的浅色灯罩在尾门侧较高，向侧面折成细带。牌照区下缘和后杠之间保留一道连续台阶。
- [早期双色制动灯检查](checks/model-brake.png)可见日间和夜间的制动效果。每侧红色灯罩 7 面，随刹车变亮。浅色灯罩 5 面，用银灰反光材质概括透明灯壳，独立于制动灯和车窗。车流的后转向灯定位在浅色区内的 (±701, 1116, −2165.32) mm。
- [后窗与黑色饰板](checks/model-tailgate.png)按 044、055 和 061 的分界重排原有 11 个三角面。后窗玻璃用 5 面，下缘在雨刷下方横向连到两侧尾灯。标框背后向下延伸到牌照上方的黑色塑料件单独用 6 面。分界边两端在 (±648.2, 1214, −2185.6) mm。玻璃使用平滑法线，饰板用不透明黑色漫反射材质，车流中并入饰件组。见[日间跟车视角](checks/model-road.png)。
- 采用无天窗车顶，省略天线、门缝、门把手、窗沿饰条、灯泡和灯罩内部纹理、字标、行李厢和悬挂机构。

### 2012 年不同市场的轮圈和中网

游戏采用[日本 24G 原厂 17 英寸铝合金轮圈](photos/wheel-detail.jpg)。[轮面调整前后](checks/model-wheel.png)可见五组双辐从轮心向外张开，辐条靠近轮缘处加宽，中心盖留白。具体造型以[本田当期原厂图集](https://global.honda/jp/news/2011/4111128-cr-v/image_download.html)的 048 号图为准。

| 市场和配置 | 当年资料与差异 |
| --- | --- |
| 日本 24G 4WD | [上市资料](https://www.honda.co.jp/factbook/auto/CR-V/201111/20111128_cr-v.pdf)与[轮圈原图](https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111048L.jpg)显示 17 英寸铝合金轮圈，配 225/65 R17。 |
| 中国 2.4 四驱豪华版 | [2012 年车型对照](https://news.cntv.cn/20120503/119244.shtml)显示 17 英寸抛光双五辐，轮辐比 2.0 经典版粗。尊贵版及尊贵导航版为 18 英寸。 |
| 美国 EX、EX-L | [2012 款配置表](https://hondanews.com/en-US/releases/release-9009ab8525424169981cae7ff8d848db-2012-honda-cr-v-specifications-and-features)列出 17×6.5 英寸铝合金轮圈。[EX-L AWD 原厂照片](https://hondanews.com/en-US/releases/release-fbff1aee3e2c40b68f2217a678ab4248/photos/0)可见相近的五组双辐。LX 使用 16×6.5 英寸钢圈。 |

三地相应 17 英寸版本的辐条布局相近，不能据此认定零件号一致。[2012 年国产版实车报道](https://jingji.cntv.cn/20120809/101058.shtml)显示常规版格栅呈扁盾形，带三条镀铬饰条，两侧与大灯相接。游戏只取中网外形、炭灰侧面和黑色中央开口，保留空心标框。

## 实车照片（本田 2011-11-28 官方新闻图，共 14 张）

原始下载页：`https://global.honda/jp/news/2011/4111128-cr-v/image_download.html`，图像地址规律为 `https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111<编号三位>L.jpg`。

| 本地文件 | 编号 | 原图 URL | 用途 |
| --- | --- | --- | --- |
| [front-quarter-silver.jpg](photos/front-quarter-silver.jpg) | 003 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111003L.jpg | 图注 **CR-V 24G**（银）前斜照；前灯、U 形镀铬中网、前杠与侧面比例核对，实车同机位叠图 A |
| [rear-quarter-navy.jpg](photos/rear-quarter-navy.jpg) | 002 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111002L.jpg | 图注 **CR-V 24G**（深蓝）后斜照；D 柱竖尾灯、尾翼、后杠核对，实车同机位叠图 B |
| [front-quarter-white.jpg](photos/front-quarter-white.jpg) | 001 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111001L.jpg | 图注 20G（白）前斜照；对照高低配前杠/灯组差异（主建模仍以 24G 照为准） |
| [front-studio.jpg](photos/front-studio.jpg) | 054 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111054L.jpg | 正前棚照，核对前灯上沿与机盖折线、中网高度 |
| [rear-studio.jpg](photos/rear-studio.jpg) | 055 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111055L.jpg | 后棚照，核对 D 柱竖向尾灯、后窗下缘与黑色饰板 |
| [side-navy.jpg](photos/side-navy.jpg) | 042 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111042L.jpg | 侧面轮廓、轮拱包边、侧裙与车窗镀铬下沿核对 |
| [wheel-detail.jpg](photos/wheel-detail.jpg) | 048 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111048L.jpg | 原厂 17 英寸五组双辐轮面造型参考 |
| [side-quarter-navy.jpg](photos/side-quarter-navy.jpg) | 032 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111032L.jpg | 侧前斜视角核对前悬与 A 柱倾角 |
| [side-quarter-2.jpg](photos/side-quarter-2.jpg) | 033 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111033L.jpg | 侧后斜视角核对后悬、D 柱与尾门过渡 |
| [rear-quarter-street.jpg](photos/rear-quarter-street.jpg) | 044 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111044L.jpg | 街景后斜照，核对竖尾灯包角转折和后窗下的黑色饰板 |
| [rear-quarter-high.jpg](photos/rear-quarter-high.jpg) | 061 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111061L.jpg | 高位后斜照，核对尾翼与尾窗倾角 |
| [rear-quarter-white.jpg](photos/rear-quarter-white.jpg) | 062 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111062L.jpg | 白色车后斜对照，核对尾门牌照框与后杠高度 |
| [front-quarter-sunroof.jpg](photos/front-quarter-sunroof.jpg) | 064 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111064L.jpg | 带天窗车顶参考（模型按无天窗低配置简化） |
| [interior-dimensions.jpg](photos/interior-dimensions.jpg) | 026 | https://global.honda/content/dam/site/global-jp/news-new/cq_img/2011/4111128-cr-v/web/am_rv1111026L.jpg | 车室内寸图，核对五座布局与车内宽 1540 mm |

## 建模、导出与游戏接入

[建模脚本](docs/model.py) 从车身截面生成窗框、玻璃、灯组和中网，检查拓扑后输出[单车身场景](docs/CR-V.blend)和[游戏网格](../../../src/js/simulation/vehicle-dynamics/crv-mesh.mjs)。使用项目后台流程导出到独立目录，核对后同步。运行 `node reference/blueprints/Honda-CR-V-RM4/docs/assembly.mjs` 验证游戏装配坐标和材质分组。

### 实装面数（不含车轮）

| 分组 | 面数 | 分组 | 面数 |
| --- | ---: | --- | ---: |
| `paint` | 164 | `trim` | 181 |
| `frame` | 40 | `glass` | 29 |
| `roof` | 16 | `grille` | 18 |
| `housing` | 10 | `mirror` | 4 |
| `head` | 16 | `tail` | 14 |
| `chrome` | 16 | `fog` | 8 |
| `grilleSide` | 8 | `tailgateTrim` | 6 |
| `tailClear` | 10 | | |

车身共 **294 个顶点，540 个三角面**。

[前后布线对照](checks/model-topology.png)记录前后用面重新分配的过程。尾灯分色前后各区总面数不变。按三角形重心划分区域，前端为 z ≥ 1310 mm，后端为 z ≤ −1310 mm。区域对比扣除前后各 8 面的标框，车身总数包括两只标框。面数按游戏装配的 `model.shell` 实测。

| 区域 | 调整前 | 调整后 | 变化 |
| --- | ---: | ---: | ---: |
| 前轴以前 | 188 | 176 | −12 |
| 两轴之间 | 186 | 186 | 0 |
| 后轴以后 | 150 | 162 | +12 |
| 前后标框 | 16 | 16 | 0 |

前灯左右共省 4 面，共边的机盖和翼子板省 4 面，合并中网中央平面上下边的冗余顶点再省 4 面。与最初分配相比，两侧尾灯合计从 14 面变为 24 面，车尾其余区域净增 2 面。前端还要交代中网、下进气口和雾灯，因此比后端多 14 面。

尾灯分区设计沿用上版的 540 面。每侧把车顶与尾灯之间原有的一块漆面归入红色灯罩，让后杠底边与后轮拱共用一个角点，再将省下的顶点用于浅色灯带的折角。两侧合计少用 2 面漆面和 4 面黑色包围，尾灯从 18 面变为 24 面。

闭合车身含灯罩和镜座，附加饰件前检查每条边的使用次数、方向、T 形接缝及体积。Blender 使用包围体层次结构检查非共顶点三角面相交。游戏装配实测各坐标分量与导出值的最大误差为 0.00012 mm。以轮心为球心、轮胎半径和半胎宽的平方和开根号为半径，按转向横向范围排除不可达面。原厂静态车高下，前轮在 ±0.55 rad 内、后轮无转向时，四轮最小间隙的保守下界为 28.5 mm，未计悬架压缩。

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

## 实车同机位复核

[交互对照](checks/model-compare.html)可切换实车、修改前的模型、网格和轮廓，支持拖动、透明叠加和并排查看。[十机位整车对照](checks/model-angles.png)前六组采用 24G 照片，后四组以同代前期 20G 补充。带天窗的 064 只用于车头和风挡。照片均来自[本田发布第四代 CR-V 时的图集](https://global.honda/jp/news/2011/4111128-cr-v/image_download.html)。

[前灯和中网](checks/model-headlights.png)与[前灯和中网叠图](checks/model-headlights-overlay.png)使用同一组机位。橙线为前灯，蓝线为中网。[前后斜照叠图](checks/model-photos.png)从上到下依次为实车、游戏渲染和叠图。

### 尾灯轮廓

[后俯交互对照](checks/model-compare.html#tailhigh)直接打开 061 的尾灯特写。切换到“对比调整前”可检查红白分界和转角。四个后视机位沿用原来的相机与裁切，未针对灯位单独缩放或平移。以竖灯外侧折点到后窗侧边的投影垂距估算收腰宽度，061 原照约 17 px，模型从约 25 px 变为约 17 px。实车边缘为手工取点，数字仅用于核对外形。

### 灯尖与机盖接缝

[灯尖与透视复核](checks/model-seam.png)以原图宽 600 px 为准。先用可见轮圈的椭圆、接地点、车顶、车身两端和牌照等参照物匹配相机，允许前轮转向。灯眉、灯尖和机盖接缝不参与相机拟合。再单独检查灯尖在画面中的位置，以及它相对灯眉内端的上扬量。后者可以抵消整条接缝一起上移或下移的影响。

- 003 前斜照中手工标记的灯尖约在 (232.5, 248.0)，灯眉内端约在 (152.0, 262.4)。旧机位下原模型的灯尖约在 (232.7, 241.9)，偏高 6.1 px。只重算相机后，原模型的灯尖约在 (230.1, 244.1)，偏高 3.9 px，灯眉内端也偏高约 2.9 px。单看接缝，原模型比实车多上扬约 1.0 px。
- 灯尖下移 2.1 mm、向外移 6.2 mm、向后移 9.95 mm。同步调整原有折点和相邻的机盖、翼子板顶点，维持漆面与灯罩共边。003 新版灯尖投影约为 (231.6, 244.4)，绝对位置仍高约 3.6 px。灯眉上扬量由 15.4 px 降到 14.9 px，实车约 14.4 px。
- 新版在 042、032 两张 24G 侧照上分别偏高约 1.3、1.0 px，在 054 正面、064 前俯两张 20G 照片上分别偏低约 1.7、1.1 px。原图分辨率、标记位置和机位估计都有误差，无法将 003 的全部偏差归因于灯尖高度。

### 对照相机

相机看向 (0, 0.85, 0) m。方位从车头沿 +X 方向量起，仰角为相机相对目标的高度角，横滚为相机局部 Z 轴旋转。投影坐标从左上角起算，焦距按原图宽度 600 px 换算。前后版本使用同一相机和等比裁切。下表为渲染参数，精度不代表实车测量精度。

| 原图与方向 | 方位 / 仰角 / 横滚 | 距离 | 焦距 | 目标投影 (u, v) |
| --- | --- | ---: | ---: | --- |
| [003 24G 前斜](photos/front-quarter-silver.jpg) | 54.415° / -2.094° / -0.725° | 11.561 m | 1344.64 px | (336.99, 275.64) |
| [042 24G 侧面](photos/side-navy.jpg) | 86.110° / 2.099° / 0.996° | 8.723 m | 663.39 px | (293.27, 299.35) |
| [032 24G 低机位](photos/side-quarter-navy.jpg) | 91.984° / -1.842° / 0.512° | 9.600 m | 860.59 px | (302.04, 302.96) |
| [002 24G 后斜](photos/rear-quarter-navy.jpg) | 128.022° / -0.515° / -0.656° | 15.108 m | 1638.37 px | (266.77, 188.86) |
| [044 24G 街拍后斜](photos/rear-quarter-street.jpg) | 159.173° / 3.517° / -0.128° | 7.844 m | 1128.88 px | (258.20, 198.70) |
| [061 24G 后俯](photos/rear-quarter-high.jpg) | -155.306° / 19.656° / 12.916° | 10.561 m | 1484.23 px | (323.94, 153.60) |
| [001 20G 白色前斜](photos/front-quarter-white.jpg) | 55.486° / -2.511° / -0.920° | 11.228 m | 1271.89 px | (292.85, 193.24) |
| [064 20G 前俯](photos/front-quarter-sunroof.jpg) | 32.282° / 20.647° / 5.763° | 10.986 m | 1408.01 px | (316.59, 170.16) |
| [054 20G 正面](photos/front-studio.jpg) | 0.000° / 0.586° / 0.000° | 22.147 m | 4000.91 px | (300.00, 205.79) |
| [055 20G 正后](photos/rear-studio.jpg) | 180.000° / -2.485° / 0.000° | 26.853 m | 4530.03 px | (300.00, 233.49) |

## 估值与仿真标定项汇总

- 官方目录直接值：长宽高 4535×1820×1685 mm、轴距 2620、轮距 1565/1565、胎规 225/65R17、轮辋 6.5J、质量 1540 kg、功率 140 kW/7000 rpm、扭矩 222 N·m/4400 rpm、5AT 速比与 4.437 终传、最小离地 170 mm。
- 仿真/估算值：`frontDrive: 0.75`（Real Time AWD 动态分配简化）、非峰值点扭矩曲线插值（仅 190 PS/7000 与 222 N·m/4400 为目录点）、悬架刚度/阻尼/行程与质心高（`cgHeight: 0.56`）、风阻系数（`aeroDrag: 0.00036`）、制动盘径 293/305 mm（参考件号交叉）、声浪 VTEC 切换转速 5400 rpm（估值）、极速 185 km/h 标定值。以上不作为厂商实测声明。
