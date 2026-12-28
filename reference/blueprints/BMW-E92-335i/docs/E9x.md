# BMW 3 系 E9x

在车库搜索 `E9x` 可以看到四张车系卡，搜索 `S65` 可以直接比较三款 M3。E90 保留原 323i M Sport 和 335i M Sport 的车辆编号、外形、调校和成绩。新增的车型按车身单独归组，各版本分别保存改装、轮组、颜色及成绩。

## 版本表

功率用公制马力，扭矩用 N·m，质量用 kg。最后一列来自游戏[原厂物理基线](../../../physics-baseline.json)，按秒计。厂家公布的加速时间、尺寸、制动及轮组资料见各车型链接。

| 车身 | 版本 | 编号 | 年款 | 发动机 | 变速箱 | PS | N·m | kg | 0–100 km/h |
|---|---|---|---:|---|---|---:|---:|---:|---:|
| E90 | [323i M Sport](../../BMW-E90-323i/README.md) | `e90323` | 2007 | N52B25A | 6AT | 177 | 230 | 1510 | 9.15 |
| E90 | [335i M Sport](../../BMW-E90-335i/README.md) | `e90` | 2007 | N54B30 | 6AT | 306 | 400 | 1615 | 5.61 |
| E90 | [M3](../../BMW-E90-M3/README.md) | `e90m3` | 2009 | S65B40 | 7DCT | 420 | 400 | 1700 | 4.89 |
| E91 | [325i](../../BMW-E91-325i/README.md) | `e91325i` | 2008 | N53B30U0 | 6MT | 218 | 270 | 1565 | 7.24 |
| E91 | [330i LCI](../../BMW-E91-330i/README.md) | `e91330i` | 2009 | N53B30O0 | 6MT | 272 | 320 | 1605 | 6.23 |
| E91 | [335i](../../BMW-E91-335i/README.md) | `e91335i` | 2008 | N54B30 | 6AT | 306 | 400 | 1705 | 6.10 |
| E92 | [325i](../../BMW-E92-325i/README.md) | `e92325i` | 2008 | N53B30U0 | 6AT | 218 | 270 | 1525 | 7.17 |
| E92 | [330i LCI](../../BMW-E92-330i/README.md) | `e92330i` | 2010 | N53B30O0 | 6MT | 272 | 320 | 1540 | 6.10 |
| E92 | [335i](../../BMW-E92-335i/README.md) | `e92335i` | 2008 | N54B30 | 6MT | 306 | 400 | 1600 | 5.36 |
| E92 | [335d](../../BMW-E92-335d/README.md) | `e92335d` | 2008 | M57D30TU2-TOP | 6AT | 286 | 580 | 1645 | 6.15 |
| E92 | [M3](../../BMW-E92-M3/README.md) | `e92m3` | 2008 | S65B40 | 6MT | 420 | 400 | 1655 | 4.96 |
| E93 | [325i](../../BMW-E93-325i/README.md) | `e93325i` | 2008 | N53B30U0 | 6AT | 218 | 270 | 1760 | 8.25 |
| E93 | [330i LCI](../../BMW-E93-330i/README.md) | `e93330i` | 2010 | N53B30O0 | 6MT | 272 | 320 | 1780 | 6.78 |
| E93 | [335i](../../BMW-E93-335i/README.md) | `e93335i` | 2008 | N54B30 | 6AT | 306 | 400 | 1825 | 6.01 |
| E93 | [M3](../../BMW-E93-M3/README.md) | `e93m3` | 2008 | S65B40 | 7DCT | 420 | 400 | 1905 | 5.08 |

[车顶机构与实车资料](roofs.md) · [交互对照](../checks/model-inspect.html) · [正侧和俯视](../checks/model-side-plan.png)

## 灯罩和运动包围

[M Sport 实车、修前、修后](../checks/model-msport.png) · [灯罩投影摘要](../checks/model-lamp-trace.png) · [三款 M3 同角度](../checks/model-m3.png) · [游戏车库截图](../checks/model-garage.png)

E90 保留原车。三款 E91 只修后部，修前和修后各有 273 个完全在前半部的车身三角面，材质和坐标逐一相同。旅行版尾灯顶端沿尾门接缝起折，下沿接入装载台阶，后杠的深色下饰板绕过排气口。后期 330i 的灯罩在接缝上方多一道折角。

E92 和 E93 按相同年款配对。前灯下沿避开清洗喷嘴盖，外角向前轮拱延伸。M Sport 下包围保留中央进气口和两侧独立雾灯口。尾灯的短内段位于厢盖上，外段下移约 40 mm 后绕到后翼子板。牌照位向内压入钣金。前灯白、尾灯红，沿用[游戏的单色灯罩规范](../../../车辆设计规范.md#普通乘用车的细节粒度)，省略灯芯、倒车灯分色和描边。照片只用于核对外形，游戏版本的轮组、动力和排气按各自资料设置。

[E92 前期尾灯实车对照](../checks/model-tail-corner.png)按同机位照片调整后翼子板、外灯和厢盖接缝。保留加宽的外灯，厢盖缝止于尾灯上沿。内灯、厢盖和后翼子板按各自的平面重新布点，每车减少 12 个三角面。简化前后正后方灯罩和线稿的交并比从 86.6% 升至 86.7%，侧面从 91.8% 降至 90.2%。

三款 M3 的两侧头灯共 22 个三角面，顶点、光束中心和前转向灯坐标与现有 E90 M3 完全相同。M3 的包围和四出尾管独立于 M Sport。按 [BMW M3 手册第 31 页](../../BMW-E92-M3/source-M3_2009.pdf#page=31)校准，Z = 2160 mm 处 E92 和 E93 M3 的半宽约 321 和 325 mm，模型均为 319 mm。Z = 2110 mm 处线稿约 444 和 456 mm，模型均为 539 mm。这里受现有 E90 M3 灯座宽度限制，保留共用灯罩。[E92 M3 叠图](../../BMW-E92-M3/checks/model-overlay.png) · [E93 M3 叠图](../../BMW-E93-M3/checks/model-overlay.png)

### 取点与误差

[灯罩核对脚本](lamp_checks.py)按下表所用版本的原厂尺寸图读取 PDF 线段与三次贝塞尔曲线。先选取灯罩与车漆的边界，在厢盖分缝等缺口处用短直线闭合。按正后方车宽、侧方轴距分别定标，模型使用游戏实际装配并计算遮挡。按 1 mm/像素栅格化，再用重合面积除以两者的并集面积。表内数字只对应所选视角的一侧灯罩。照片机位由轮心、灯角、牌照和风挡等位置估算，不参与计算。前灯正面另见各车的灯角放大图。

| 游戏版本 | 头灯侧面 | 尾灯正后方 | 尾灯侧面 |
|---|---:|---:|---:|
| E91 335i | 保留 | 95.2% → 95.7% | 87.0% → 93.0% |
| E91 330i 后期 | 保留 | 95.4% → 96.2% | 87.8% → 90.4% |
| E92 335i | 87.9% → 91.1% | 92.0% → 86.7% | 90.2% → 90.2% |
| E92 330i 后期 | 84.9% → 86.5% | 89.3% → 91.0% | 87.1% → 88.4% |
| E93 335i | 86.7% → 91.5% | 90.2% → 94.3% | 84.8% → 89.8% |
| E93 330i 后期 | 83.3% → 84.0% | 89.5% → 91.8% | 86.9% → 87.3% |
| E92 M3 | 共用 E90 M3 | 93.4% → 96.4% | 91.7% → 93.1% |
| E93 M3 | 共用 E90 M3 | 91.4% → 95.6% | 87.8% → 95.2% |

[E91 和 E92 投影明细](../checks/model-lamp-trace-coupe.png) · [E93 和两款双门 M3 投影明细](../checks/model-lamp-trace-cabrio.png)

俯视图按整车长度对齐前后轴中点，量取车漆和灯罩外缘，不含后视镜。E91 335i 后杠 Z = −2350 mm 处的半宽从 620 mm 收至 408 mm，线稿约 413 mm。E92 335i 前杠 Z = 2110 mm 处从 530 mm 收至 310 mm，线稿约 307 mm。其余站位和灯角见[网格回归测试](../../../../tests/e9x-body.test.mjs)。

### 实车照片与图册

| 参考车 | 来源 | 核对范围 |
|---|---|---|
| E91 前期 | nakhon100 的 [335i Touring M Sport](https://commons.wikimedia.org/wiki/File:BMW_335i_Touring_M_Sport_E91_%286158586940%29.jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [尾门、外灯角、后杠](../../BMW-E91-335i/checks/model-msport-rear.png) |
| E91 后期 | [BMW 荷兰旅行版手册第 18 页](https://autocatalogarchive.com/wp-content/uploads/2022/06/BMW-Serie-3-Touring-2009-NL.pdf#page=18) | [后期尾灯和后杠](../../BMW-E91-330i/checks/model-msport-rear.png) |
| E92 前期 | Thomas doerfer 的 [E92 M-Sportpaket](https://commons.wikimedia.org/wiki/File:BMW_E92_M-Sportpaket.JPG) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [BMW 美规双门手册第 28 页](https://autocatalogarchive.com/wp-content/uploads/2016/05/BMW-Serie-3-Coupe-2010-USA.pdf#page=28) | [前灯和雾灯口](../checks/model-msport-front.png) · [后灯和下包围](../checks/model-msport-rear.png) |
| E92 后期 | [BMW 美规双门手册第 21 页](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%203SeriesCoupe_2011.pdf#page=21) | [前灯和双肾](../../BMW-E92-330i/checks/model-msport-front.png) · [尾灯和厢盖](../../BMW-E92-330i/checks/model-msport-rear.png) |
| E93 前期 | nakhon100 的 [335i Cabriolet M Sport](https://commons.wikimedia.org/wiki/File:BMW_335i_Cabriolet_M_Sport_%285021745006%29.jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [合篷实车前灯和前包围](../../BMW-E93-335i/checks/model-msport-front.png) |
| E93 后期 | [BMW 美规敞篷手册第 21 页](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%203SeriesConvertible_v1_2011.pdf#page=21) · M 93 的 [320d Cabriolet M-Sportpaket](https://commons.wikimedia.org/wiki/File:BMW_320d_Cabriolet_M-Sportpaket_%28E93%2C_Facelift%29_%E2%80%93_Heckansicht%2C_12._Juni_2011%2C_D%C3%BCsseldorf.jpg) · [CC BY-SA 3.0 DE](https://creativecommons.org/licenses/by-sa/3.0/de/) | [335i 开篷正面](../../BMW-E93-330i/checks/model-msport-front.png) · [320d 合篷尾灯和后杠](../../BMW-E93-330i/checks/model-msport-rear.png)，游戏保留 330i 的左侧双出和开篷座舱 |

照片保留原始比例，对照图中仅等比缩放和局部裁切。采用 CC BY-SA 的照片裁图沿用各自原许可。图册页码从 PDF 首页起算。参考照片只存放在本机参考目录，未打入游戏。

## 车身取点与交叉核对

[四款 335i 前后斜视同角度对照](../checks/model-family.png)按 E90、E91、E92、E93 排列。使用游戏原厂装配，统一蓝色车漆、正交比例、11° 仰角和光照。各车型目录的修订图按实车、旧版、新版排列，叠图用橙线表示手册，蓝线表示装配。斜照机位经过估算，不能用来量绝对尺寸。

| 车身 | 补充 BMW 图册及 PDF 页序 | 四视线稿 | 实车与装配 |
|---|---|---|---|
| E91 后期 | [2009 荷兰旅行版](https://autocatalogarchive.com/wp-content/uploads/2022/06/BMW-Serie-3-Touring-2009-NL.pdf) · [原件](../../BMW-E91-330i/source-Touring-2009-NL.pdf) | [第 26 页](../../BMW-E91-330i/docs/dimensions-Touring-2009-NL.png) | [第 2 页，正面](../../BMW-E91-330i/checks/model-supplement.png) |
| E92 前期 | [2010 美规双门](https://autocatalogarchive.com/wp-content/uploads/2016/05/BMW-Serie-3-Coupe-2010-USA.pdf) · [原件](../source-Coupe-2010-USA.pdf) | [第 33 页](../docs/dimensions-Coupe-2010-USA.png) | [第 8 页，侧面](../checks/model-supplement.png) |
| E93 前期 | [2007 美规敞篷](https://autocatalogarchive.com/wp-content/uploads/2016/07/BMW-Serie-3-Cabrio-2007-USA.pdf) · [原件](../../BMW-E93-335i/source-Cabrio-2007-USA.pdf) | [第 17 页](../../BMW-E93-335i/docs/dimensions-Cabrio-2007-USA.png) | [第 3 页，开篷俯拍](../../BMW-E93-335i/checks/model-supplement.png) |

- E91 的前部来自 [E90 335i 的 Blender 导出数据](../../BMW-E90-335i/docs/e90-mesh.json)。[touring.py](touring.py)读取带 15 mm 装配抬升的坐标，沿前轮罩后缘和风挡下缘接回旅行版。前期 325i、335i 与 E90 的前半部漆面、灯罩、格栅及金属饰件逐三角形相同。后期 330i 在同一前部调整机盖、灯眉和双肾外框。三款都使用 M Sport 下包围，图册里的普通版进气口只用于区分配置。荷兰版图纸标注前后悬 757 / 1010 mm，游戏维持 E90 前悬 755 mm，后悬 1012 mm。
- E92 与 E93 按 325i、330i、335i、M3 配对。风挡前方 Z > 700 mm 的漆面、灯、前杠开口和饰件逐三角形比较。前期 335i 侧视图按 2760 mm 轴距换算，Z = 1780、1340、945 mm 处上轮廓约为 851、941、990 mm，模型中线邻近截面为 842、929、976 mm。美规线稿顶点按轴距推算约 1421 mm，E92 335i 仍按欧规车高 1375 mm 制作。车顶和车窗没有对线稿做局部拉伸。E93 合篷线稿用于校正顶弧和两道分缝，开口和后舱盖另看俯视图与照片。
- [几何回归测试](../../../../tests/e9x-body.test.mjs)从游戏实际引用的网格比较共享部分。E90 的原车网格不随本次返修重新导出。E92 335d 继续复用 335i；其余版本独立装配。

## 车身差异

- **E90 三厢**。M3 采用 2009 年的四门侧围、后窗和尾灯，保留 M 系的前脸、机盖隆起及侧鳃。两款老车的原始目录与编号不变。
- **E91 Touring**。四扇侧门、延伸至尾门的侧玻璃、两条行李架和上沿扰流唇。后期 330i 的前后轮距为 1500 / 1529 mm，车长 4527 mm。前期 325i 和 335i 为 1500 / 1513 mm，车长 4520 mm。[同机位前后期](../../BMW-E91-330i/checks/model-facelift.png)
- **E92 Coupé**。双门低顶和后移的风挡下沿勾勒长车头，后窗连续收向厢盖。335d 与 335i 合用车身网格及左右单管，发动机、齿比、配重、轮组、仪表和声浪分开。柴油版保留 580 N·m 的低转平台。[同机位前后期](../../BMW-E92-330i/checks/model-facelift.png)
- **E93 Convertible**。按三片折叠硬顶完全收起的状态建模，保留四个座位、前挡厚框、透明前风挡和舱盖，沿用游戏的右舵驾驶员。车流模型单独保留风挡的透明度和曲面法线。325i、335i 的前挡框高 1370 mm，合篷高 1413 mm。330i 和 M3 的前挡框分别高 1350、1360 mm。[侧视修正对比](../checks/model-roof-comparison.png)按 O 键或屏幕按键操作三片式硬顶。[同机位前后期](../../BMW-E93-330i/checks/model-facelift.png)

三组改款图左侧为 325i，右侧为 330i。E91 从 2009 年后期款取点，E92、E93 使用 2010 年 3 月欧规数据和 2011 年美规图册。后两者按 [BMW 2010 年 4 月产品资料第 38 页](https://www.press.bmwgroup.com/global/article/attachment/T0079063EN/133015#page=38)核对双肾和前后悬。前后包围按上表 M Sport 实车照片处理。

[BMW M 对这一代 M3 的介绍](https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-e92-e90-and-e93.html)列出三厢、双门和敞篷三种量产车身。三种车身按各自线稿取点，双门和敞篷共用 M3 车头，均有加宽轮拱、前翼子板侧鳃、专用前包围和两侧四根中空尾管。E92 使用深色碳纤维车顶外观。E90 和 E92 的车身色厢盖小翼可在车库拆除，完整漆面保留在下方。E93 保留无翼厢盖。选装说明见 [2009 年 M3 手册第 25–26 页](../../BMW-E92-M3/source-M3_2009.pdf#page=25)。

## 数据与声浪

技术表采用欧规后驱版本的整备质量、轴距、轮距、额定功率、峰值扭矩及传动比。6AT 和 7DCT 按所选变速箱一栏取值。原厂最高车速记录为参考值，沿用游戏欧规 BMW 的设定，未开启电子限速。簧载分配、轮胎热态、换挡时间和风阻由模拟器估算。尺寸图和实车照片主要来自 BMW 北美图册，轮胎和尾管等市场差异按各车技术资料处理。

- 325i 和 330i 分别使用 N53B30U0 和 N53B30O0。直喷直六为两组三缸排气。325i 采用固定进气道，330i 用低、中、高转三段等效长度近似 DISA。按加速时的观察估计切换点在 3900 和 5200 rpm 附近。游戏对录制工况插值，动力曲线独立标定。[N53 培训手册](https://www.docdroid.net/file/download/rbCcAi4/n53-aftersales-training-product-information-pdf.pdf#page=34) · [N53 的两种进气歧管和 DISA 动作](https://bimmerprofs.com/disa/)
- 335i 沿用 N54B30 双涡轮直六声源，335d 使用 M57D30TU2-TOP 两级增压柴油声源。车辆自身的排气布置与车身衰减另行配置。
- 三款 M3 共用 S65B40 4.0 L 自吸 V8 的规格和声源。点火顺序为 1–5–4–8–7–2–6–3，按 1–4、5–8 两列分开。按照原厂数据设置 8300 rpm 的功率峰和 8400 rpm 的转速上限。M 差速锁用预载及加减速锁止率近似。[S65 培训手册](https://billswebspace.com/E92M3AftersalesTraining.pdf#page=48) · [M 双离合技术表](https://www.press.bmwgroup.com/global/article/attachment/T0012025EN/16683#page=15)

声源为本地 Revforge 物理合成，管长、消声器容积及传递响应含工程估算。有关生成和采样方法，见[声浪实验室](../../../../tools/ek9-sound-lab/README.md)。

## 建模与复核

1. [drawings.py](drawings.py) 从本地 BMW 图册等比裁出外部四视图和斜照。原件、车身、适用版本和页码见各车型说明。[e9x_refs.py](e9x_refs.py) 中的 `BOOKS` 保存 PDF 文件名、尺寸页、缩放倍数和两张斜照的页码。`VIEWS` 保存裁框与标定线，坐标为左上角起算的 PDF 点。美规尺寸与欧规数据有小幅出入时，以欧规车宽、轴距和车长为准。
2. [panels.py](panels.py) 以两轴中点为原点，用毫米记录截面。+X 指向车身左侧，+Y 向上，+Z 向前。[model.py](model.py) 在 Blender 内转换到米，放入四张正交底图，核对封闭边、法线、车身尺寸与三角面数。灯罩、轮拱与尾管开孔共用边界。转向灯与光束原点取自实际灯面。两侧玻璃只在各自窗面内平滑。
3. 这批场景由工作区脚本构建。新车型、脚本和底图按项目的后台审批流程运行。下面的首条命令只写独立目录，最后一个车型参数可省略以导出全部 12 种车身。核对 `*-contacts.json`、投影、轮拱与排气后，将 `.blend` 移到对应车型的 `docs/`，将 `*-mesh.mjs` 同步到 [vehicle-dynamics](../../../../src/js/simulation/vehicle-dynamics/)，场景相对引用上级目录四张分图。已有底图时无需重新提取。
4. [checks.py](checks.py) 调用项目现有的 [Three.js 装配提取器](../../Toyota-GR86/docs/assembly.mjs)，逐组按顶点顺序对照原网格，误差阈值 0.001 mm。排除轮组和驾驶员后统计原厂车身，计入原厂小翼。斜照机位按轮心、轮胎半径、灯面及风挡拟合，保留原图比例，仅作定性核对。厢盖对照图左侧为原分面，右侧为沿后窗、肩线和灯角重新分面后的结果。
5. [lamp_checks.py](lamp_checks.py) 输出本次装配的投影重合度，路径编号按 PyMuPDF 1.28.2 和各车型留存的原版 PDF 选取。[msport.py](msport.py) 生成三款 M3 的同机位图。需要修前与修后并排比较时，先在更换网格前用 `checks.py` 另存一套装配，再把旧目录作为这两个脚本的第二个参数。对照图用本机的华文黑体，照片来源见上表。

```sh
python3 tools/blender-bg.py --python-exit-code 1 -P reference/blueprints/BMW-E92-335i/docs/model.py -- /private/tmp/bmw-e9x-export e92m3
python3 reference/blueprints/BMW-E92-335i/docs/checks.py /private/tmp/bmw-e9x-assembly
python3 reference/blueprints/BMW-E92-335i/docs/lamp_checks.py /private/tmp/bmw-e9x-assembly
python3 reference/blueprints/BMW-E92-335i/docs/msport.py /private/tmp/bmw-e9x-assembly
node tools/car-registration-audit.mjs
node --test tests/e9x-body.test.mjs tests/car-catalog.test.mjs tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs
node verify.js
```

底图、图册、场景及装配检查图按项目惯例保存在本机参考目录，游戏加载导出的网格与车辆数据。
