# Honda Civic Type R FL5 · 2022 年 9 月日规

游戏编号 `fl5`。第十一代思域、六代 Type R，6BA-FL5 五门四座掀背，K20C 前驱六挡手动。车库搜索 `FL5`、`FL5 Type R` 或 `K20C` 均可直达。原厂冠军白，黑色高尾翼可整体拆除。选择「个性」仪表可用 +R 式转速条。

[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=fl5&drive=manual&autostart=1&imagery=0) · [Blender 工程](docs/FL5.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/fl5-mesh.mjs) · [四视叠图](checks/model-overlay.png) · [实车叠图](checks/model-photo-arch.png) · [前脸修改前后](checks/model-photo-zones.png) · [后翼子板前后对比](checks/model-shoulder.png) · [灯组与排气对比](checks/model-lamps-exhaust.png) · [尾翼拆装](checks/model-wing.png)

![FL5 冠军白原厂车身，左右前后斜视](checks/model-quarters.png)

## 规格与标定

按[本田日本发布资料](https://global.honda/jp/news/2022/4220901-civic.html)和 [2022 年 9 月 Fact Book](https://www.honda.co.jp/factbook/auto/CIVIC_TYPE_R/202209/220901_CIVIC_TYPE_R.pdf)录入，页码对应[本地完整手册](docs/factbook-202209.pdf)。

长 × 宽 × 高 | 前悬 / 轴距 / 后悬 | 前 / 后轮距 | 最小离地间隙 | 整备质量
--- | --- | --- | --- | ---
4595 × 1890 × 1405 mm | 约 940 / 2735 / 约 920 mm | 1625 / 1615 mm | 125 mm | 1430 kg

- 第 13、47 页给出轴距、轮距、外形尺寸和整备质量。前后悬按侧视图轮心估算并约束两者之和为 1860 mm。[Motor-Fan 的日规实车资料](https://motor-fan.jp/article/133403/)给出前轴 890 kg、后轴 540 kg，由此取静态前轴比例 62.24%。
- 第 19、47 页的 K20C 是 1995 cm³ 直列四缸涡轮增压发动机，缸径 × 冲程 86 × 85.9 mm，压缩比 9.8。车库显示 243 kW（330 PS）@ 6500 rpm，420 N·m @ 2600–4000 rpm。中间点参考[原厂曲线图 059](docs/engine-curve.jpg)估读，按 330 PS 校正峰值，核查插值后峰值转速。7000 rpm 红区参考[本田欧洲版技术资料](https://hondanews.eu/eu/et/cars/media/pressreleases/429984/2023-honda-civic-type-r)和[日规 +R 仪表 019](photos/instruments-plus-r.jpg)，输出仍按日本版。
- 第 46–47 页给出前桥螺旋齿轮式 LSD 和六挡齿比。1–6 挡依次为 3.625、2.115、1.529、1.125、0.911、0.734，倒挡 3.757，主减速比 3.842。按第 42 页的日规道路状态限速 180 km/h。游戏没有实车在特定赛道上的定位解限功能。
- 第 46 页配米其林 Pilot Sport 4S，四轮 265/30 ZR19 93Y，19 × 9.5J。名义外径 641.6 mm，轮辋公称直径 482.6 mm、宽 241.3 mm。前 Brembo 双片盘 350 mm，后盘 305 mm。[本田轮辋规格](https://www.honda.co.jp/customer/auto/civic-type-r/faq/qa005/)列出 5 × 120 mm 孔距、偏距 +60 mm。A 款按[黑色双五辐轮圈 007](photos/wheel.jpg)建模，红底中心盖独立于轮辋改色。B 白色六辐、C 石墨双五辐、D 银色十辐供改装选用。
- 第 8 页五色为冠军白、音速灰珍珠、水晶黑珍珠、烈焰红和竞速蓝珍珠。颜色数值为屏幕近似。质心高度、悬架刚度与阻尼、限滑量、制动力、滚动半径、增压响应、断油点和声浪为游戏标定。第 35 页给出空气动力学的相对变化，游戏的阻力与下压力系数为估算值。
- [原厂物理基线](../../physics-baseline.json)中 0–100 km/h 约 5.85 秒，80–120 km/h 约 3.11 秒，160 km/h 制停约 80.46 米。这些是模拟结果。

## 四视图与取点

正、侧、俯取自[本田原厂尺寸图](https://www.honda.co.jp/factbook/auto/CIVIC_TYPE_R/202209/P45.pdf)的[完整单页](docs/source-dimensions.pdf)，对应整册第 46 页。原厂图未给后视，使用 [Dimensions 的第六代 FL5](https://www.dimensions.com/element/honda-civic-type-r-fl5-6th-gen) 的[完整 SVG](source-dimensions-fl5.svg)补足。[GetOutlines 29066](https://getoutlines.com/vector-drawings/29066/2022-honda-civic-type-r-drawings) 的[预览原图](source-outlines-29066.png)仅作版本交叉核对。

分图 | 原图裁切范围 | 原点 u, v（px） | 标尺
--- | --- | --- | ---
[正面](front.png) | PDF 720 dpi，左上 4150, 4170，677 × 480 px | 343.5, 450.5 | 裸车宽 561 px / 1890 mm
[侧面](side.png) | PDF 720 dpi，左上 5055, 4160，1455 × 510 px | 736, 460.5 | 轴距 814 px / 2735 mm
[后面](rear.png) | SVG 中 (674, 318) 到 (952, 516)，等比放大 3 倍 | 417, 563 | 裸车宽约 700 px / 1890 mm
[俯视](top.png) | PDF 720 dpi，左上 6630, 4010，1400 × 650 px | 22 + 1366 × 2307.5 / 4595, 335 | 全长 1366 px / 4595 mm

各图独立等比标定，仅裁切，无拉伸、镜像或透视矫正。侧、俯视车头向左。两份合图的侧视都可辨认同侧两个把手、独立后门及 B 柱。俯视核对车顶、后门和翼面，正面按机盖出风口和前杠确认，后面按掀背尾门、外置高翼和中置三出口确认。均为五门 Type R。

- 侧视前后轮心约在 u = 329、1143，轴距占全长约 0.596，规格为 0.595。正、后视分别对齐车身中线和胎底，两侧接地点等高，横向基准没有明显汇聚。反向比较轮胎、轮拱、车肩和后视镜轮廓，按各自裸车宽缩放后，原厂图顶高约 1.38 m，第三方后图约 1.44 m。后图线宽、侧裙和后窗轮廓较粗，灯角同时核对原厂俯视和实车照片。高度统一采用标称 1405 mm。
- [俯视取点](docs/sections.csv)保存 23 个纵向截面的两侧轮廓。按前端向后 50、100、150、200、250、300、400、500、600、750 mm，轴距中点前后 Z = 1000、500、0、−500、−1000 mm，后端向前 100、180、250、300、400、500、650、800 mm 排列。u = 559 处镜座遮挡，按邻近门板轮廓插值。以两侧间距的一半对比游戏车身，最大半宽差 14.12 mm，位于 Z = −1487.5 mm。

## 造型与装配

[建模脚本](docs/model.py)在 Blender 米制场景中对齐四张正交底图，车头朝 −Y，Z 向上。按轮心、外扩翼子板、肩线和车顶放样，再接保险杠和玻璃。导出到游戏时以毫米保存，+Z 朝前，+Y 向上，纵向原点为两轴中点。前后轴 Z = ±1367.5，前轮 X = ±812.5，后轮 X = ±807.5。前端 Z = 2307.5，后端 Z = −2287.5。

前风挡中线从 (Y 933, Z 1190) 升到 (1304, 370)，后窗从 (1306, −1300) 落到 (1003, −2080)，接短促上翘的尾门。每侧一整片玻璃，仅玻璃内部使用平滑法线。灯罩与钣金共边，黑色后视镜落在窗下车肩。原厂翼由弧形翼片和两只镂空支座组成，支座沿尾门取交点。拆除后保留完整尾门。机盖出风口用贴合面板的色面表现。中置三根尾管和扩散器共用一块内凹背板，四道竖片有独立侧面。

[本田发布图库](https://global.honda/jp/news/2022/4220901-civic/image_download.html)的同款原厂车用于以下核对，编号对应 `4220901-civic_NNNH.jpg`。本地照片等比缩至最长边 1600 px。

- 用[前灯 043](photos/head.jpg)、[前轮拱 044](photos/front-arch.jpg)和[翼子板出风口 070](photos/fender-duct.jpg)核对灯眉、前杠角、进气口与侧裙。用[尾灯 046](photos/tail.jpg)、[尾灯侧面 047](photos/tail-side.jpg)、[尾翼 013](photos/spoiler.jpg)、[排气 012](photos/exhaust.jpg)和[扩散器 067](photos/diffuser.jpg)核对后窗下沿、翼座、外侧灯角与下包围。
- [实车同机位对照](checks/model-comparison.png)依次使用[前斜 045](photos/front-quarter.jpg)、[后斜 042](photos/rear-quarter.jpg)和[左前 054](photos/left-front.jpg)。左右后斜另见[尾翼拆装对照](checks/model-wing.png)。

## 实车叠图

青线标出游戏网格的可见轮廓、材质边界和主要折边。每张照片单独估计透视，按轮心、胎径、车标与车身外轮廓核对。[相机参数](docs/checks.py)采用 680 px 归一宽度，车头正对为 0°。下表给出 1600 px 宽原图上的裁切范围，照片和模型共用一次等比裁切。

实车叠图 | 水平角 / 俯角 / 滚转角 | 左、上、宽、高（px）
--- | --- | ---
[前灯与轮眉 044](checks/model-photo-arch.png) | 71.49° / 1.09° / 0.05° | 160, 25, 1440, 864
[左前 054](checks/model-photo-left-front.png) | 59.70° / 4.49° / 0.39° | 96, 211, 1408, 640
[前斜 045](checks/model-photo-front-quarter.png) | 38.85° / 1.23° / 0.46° | 208, 274, 1232, 560
[后斜 042](checks/model-photo-rear-quarter.png) | −146.84° / 1.71° / 2.73° | 128, 273, 1232, 560
[尾灯近正后 046](checks/model-photo-tail.png) | −179.34° / 3.98° / 0.84° | 575, 305, 744, 400
[尾灯侧后 047](checks/model-photo-tail-side.png) | −105.42° / 4.94° / −0.18° | 255, 316, 744, 400
[中置三出 012](checks/model-photo-exhaust.png) | 180° / 0° / 0° | 0, 117, 1600, 740

046、047 以离地 650 mm 为投影基准。012 改用排气中心高 257 mm，按照片上管口间距估计比例。归一到 680 px 宽时，012 的投影比例为 711.26 px/m，原点在 (338.94, 206.98) px，估算距离为 5.2 m。各机位保持原始透视和等比裁切，照片只用于判断轮廓。

[修改前三处细节与修正版](checks/model-photo-zones.png)沿用 044 的同一机位。特写仅露出一只前轮，机位受轮圈和车头取点影响，叠图适合比较外形，不能据此直接量取实车尺寸。

原版在灯尖和轮眉之间有两道明显折角。[修正前](checks/model-photo-arch-before.png)的斜切面现已并入翼子板。灯尖下缘、灯座和轮眉前段共面，轮眉外唇单独起棱。机盖前缘在灯罩上方转折，中网贴合灯内角。前杠侧进气口顶点从 Y 472 mm 升至 526 mm，底部接入中央进气口下沿。两轴的红色卡钳按 042 与 054 分别朝车头和车尾布置。另见[游戏车库近照](checks/model-garage-nose.png)。

## 灯沿与中置三出

[灯组修改前后与车库排气特写](checks/model-lamps-exhaust.png)的前两行分别沿用 042、044 的机位。末行是游戏车库的正后方和斜后方视角。

- **前灯**　原先灯上方的直立面在两处转角高约 34–36 mm。现在灯罩上沿只留约 3 mm 的漆面收边，随后转入机盖。机盖前段的四块平面顺着灯沿展开，保留上方较缓的曲面变化。原厂照片中更靠上的细线是分缝。
- **尾灯**　按 [042](photos/rear-quarter.jpg)、[046](photos/tail.jpg) 和 [047](photos/tail-side.jpg) 核对。相对于最初的平面尾管版本，灯尖向内收 48 mm，向车尾缩短约 20 mm，抬高 14 mm。灯尖位于 (±837, 884, −1664.7) mm，下沿过 (±814, 800, −1826.8) mm 后分两段上收。侧后近照用来约束灯尖长度，042 后斜照上仍有约 10 px 的投影差。另见[实装后斜近照](checks/model-garage-tail.png)。
- **排气**　按 012、067 的管口比例估形。中央外径 116 mm，左右各 91 mm，中心距 125 mm。三根尾管均为十二边截面，金属外壁接 3 mm 亮边，再向内倒角，深色内壁延伸到 Z = −2092 mm 的封底。中管从口沿到封底深 153 mm，比两边多伸出 7 mm。尺寸是游戏建模取值。扩散器底部开槽，背板与管身共边。[装配代码](../../../src/js/simulation/vehicle-dynamics/exhausts.mjs)跳过这辆车的通用尾管，避免叠装。

## 后翼子板

[修正前后同机位对比](checks/model-shoulder.png)取自 046 和 047。上一版将轮拱的宽度带到了灯眉高度，从后面看，翼子板在尾灯外侧多出一角。两侧后翼子板保留灯尖、轮心和轮拱外唇。车身从后门向灯角收窄，往下分两道折面逐渐外扩到轮眉。后轴处离地 878 mm 的车身半宽从约 933 mm 收至 863 mm，轮眉仍为 945 mm。后翼子板两侧合计增加 32 个三角面。

[正后方投影](checks/model-rear.png)还能看到远端的前翼子板。为避免前轮拱上沿在正交视角中再次露出尖角，前肩也向内收，增加 12 面。前轴处离地 831 mm 的半宽约为 901 mm。前灯座到轮眉仍然共面，轮拱宽度和轮胎位置保持不变。另见[游戏中的尾灯与两侧轮眉](checks/model-garage-shoulder.png)。

在 046 的 744 × 400 px 裁图中，以左上角为原点。y = 191 处右侧漆面外缘从 x = 643 回到 x = 573。校验脚本按同一投影检查 y = 191、231、264、295、331、364 六处，避开后视镜及门把手。参考轮廓的 x 约为 573、590、615、637、655、667 px，允许 10 px 的取点与机位偏差。另从两侧检查车肩往轮拱逐步变宽。

## 尾翼和后杠的实车复核

[三处修改前后对照](checks/model-photo-rear-details.png)左列为修改前，右列为修改后。两列共用同一张正后方照片和同一投影。下列四张叠图使用游戏装配网格，车身不透明度 31%，青线标出可见边界。拍摄角度和前轮转角均为估算值。

机位 | 水平角 / 俯角 / 滚转角 | 主要检查部位
--- | --- | ---
[正后方](checks/model-photo-full-rear.png) | 179.99° / 8.25° / −0.20° | 尾翼跨度、开口高度、扩散器转角
[右斜后方](checks/model-photo-rear-quarter-steered.png) | −146.45° / 1.78° / 2.63° | 本田 042。按照片将前轮转约 32°，车身不变
[近正侧面](checks/model-photo-full-side.png) | 90.84° / 0.99° / −0.29° | 翼端侧影、后杠开口的前倾量
[左斜后方](checks/model-photo-opposite-rear-quarter.png) | 143.11° / 0.82° / −0.46° | 另一侧翼座、后杠开口和扩散器

正后方、近正侧面和左斜后方取自 Michael Simari 为 [Car and Driver 拍摄的 2023 美规实车](https://www.caranddriver.com/photos/g41957006/2023-honda-civic-type-r-by-the-numbers-gallery/)，原图编号依次为 3988、3208、4061。行驶照有运动模糊，只用来复核轮廓。日规车型尺寸仍以本田资料为准。

- 两侧翼端各内收 36 mm，模型翼展从 1404 mm 改为 1332 mm。保留翼座和中段高度，末端下沿增加一道折面。
- 后杠两侧开口上沿从 541 mm 抬至 580 mm，下沿从 328 mm 抬至 344 mm。开口、内壁和底面与车壳共边。
- 扩散器上沿中央离地 410 mm，水平段向两侧各延伸至距中线 485 mm，再经两道短折面下收。三根尾管的位置和口径不变。

## 侧窗与 C 柱

[侧窗局部对照](checks/model-window-detail.png)上图为修改前，下图为修改后。按[近正侧面实拍](checks/model-photo-full-side.png)抬高侧窗上沿，保留后门之后下沿向上收的转折。每侧玻璃仍为完整一片。玻璃在 Z = −1492 mm 处收口，黑色饰板在 C 柱上延伸到 Z = −1676 mm，末段下沿近乎水平。前窗框和前风挡外侧折点随之调整。两侧斜后方分别见[本田 042](checks/model-photo-rear-quarter-steered.png)和[左斜实拍](checks/model-photo-opposite-rear-quarter.png)。

[投影复核](docs/checks.py)沿用照片 3208 的固定机位和 1300 × 550 px 裁图。玻璃上沿 22 个位置的平均绝对偏差由 10.67 px 降为 0.89 px，下沿 12 个位置由 2.22 px 降为 0.58 px。这些点也用于调整轮廓，数值仅表示该机位的贴合程度。局部对照使用原图分辨率，模型不透明度为 25%。

## 网格校验

**[精细档，1500 面（最高档）](../../车辆设计规范.md#造型与面数)**。原厂带翼车身 **1500 个三角面**，用满本档预算。拆掉尾翼和两只支座后为 **1378 面**。两种状态共用同一套车身，均计入轮拱内衬、灯罩收边、扩散器和三根尾管的内外壁。

[游戏装配脚本](docs/assembly.mjs)调用实际的 `makeCar`，按三角形顺序比对世界坐标，最大顶点偏差小于 0.001 mm。原厂 A 款四套轮组含轮胎、轮圈和刹车，共 17040 面。原厂带翼车身连轮组合计 18540 面，不含驾驶员。轮组单列，不占车身预算。

材质组 | 三角面
--- | ---
paint / roof / frame / glass | 458 / 34 / 62 / 70
trim / grille / accent / metal / chrome / red | 224 / 214 / 30 / 152 / 72 / 4
housing / mirror / head / tail / wing | 16 / 8 / 18 / 16 / 122

[投影校验脚本](docs/checks.py)使用实装轮组、车身和玻璃法线生成[正](checks/model-front.png)、[侧](checks/model-side.png)、[后](checks/model-rear.png)、[俯](checks/model-top.png)、[灯组局部](checks/model-lamps.png)与[旋转光源](checks/model-light.png)检查图。投影用简化光照和近似色。工作区的参考图片、PDF、打包底图的 Blender 工程和复核图只供本地建模使用，不随游戏发布。
