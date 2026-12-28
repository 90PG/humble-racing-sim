# Mazda RX-8 Type RS · 2008 6MT

游戏编号 `rx8rs`，日本市场 ABA-SE3P。四门四座，前中置后驱。[马自达日本发布资料](https://newsroom.mazda.com/ja/publicity/release/2008/200803/080310.html) · [本年款规格与车漆](https://www.carsensor.net/catalog/mazda/rx-8/F001/M004G005/) · [全系选型和取点记录](../Mazda-RX-8-SE3P/series.md)

2008 年新增的 Type RS，配 19 英寸锻造轮及 Bilstein 减振器。重做外伸前唇、侧裙及带开口的原厂后翼。翼宽 1304 mm，最高点离地 1094 mm，两侧支座插入独立厢盖，拆下后保留完整漆面。

## 原厂配置

- 长宽高 4470 × 1770 × 1340 mm，轴距 2700 mm，前后悬 840 / 930 mm，前后轮距 1505 / 1510 mm。两轴中点地面为原点，前后轮心 Z = ±1350 mm。整备质量 1350 kg。
- [发动机与传动](vehicle.json)采用 13B-MSP RENESIS 双转子，654 cm³ × 2，6 个进气口。235 PS（173 kW）/ 8200 rpm，216 N·m / 5500 rpm。红区 9000 rpm。6MT 前进挡 3.815、2.260、1.536、1.177、1.000、0.787，倒挡 3.603，终传 4.777。
- [轮组](wheels.json)前后均为 225/40 R19、19 × 8J，原厂 A 款锻造双五辐。默认车漆为极光蓝云母。前后[通风盘](brakes.json)为 323 × 24 和 302 × 18 mm。[定位和转向](steering.json)依同代北美维修资料满油空载行取值，见[手册第 108 页](docs/service-2009.pdf#page=108)。装配及调校假设见车系说明。
- [原厂物理基线](../../physics-baseline.json)测得沥青路面 0–100 km/h 6.32 s、80–120 km/h 连续加速 4.33 s。数值来自游戏。

## 造型和验收

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)取自[马自达 2008 年日规规格表第 1 页](https://newsroom.mazda.com/ja/publicity/release/2008/200803/0310.pdf)（[原页](source-mazda-0310.pdf)），用于同代后期四门车壳，按各版本另配包围、尾翼和轮组。保留对开后门对应的短侧窗，按规范每侧连续一片玻璃。侧、俯视车头向左。[裁切](docs/crop.py)保留原方向和等比尺度。侧视按 1207.66 px / 2700 mm、正后视按 790.18 与 795.84 px / 1770 mm、俯视按 1992.24 px / 4470 mm 对齐。以中线、地面及前后轴心为基准，按前悬定位俯视轴心中点。

同机位参考为日规 Type RS 的[前斜照](photos/front-quarter.jpg)和[后斜照](photos/rear-quarter.jpg)。方位角、俯角、距离估计为前斜 45.3°、2.9°、14.91 m，后斜 133.9°、4.6°、7.93 m。 本车参照图见 [exhaust](photos/exhaust.jpg)、[front-mazda](photos/front-mazda.jpg)、[headlamp](photos/headlamp.jpg)、[intake](photos/intake.jpg)、[rear-detail](photos/rear-detail.jpg)、[side](photos/side.jpg)、[taillamp](photos/taillamp.jpg)、[vent](photos/vent.jpg)、[wheel-19](photos/wheel-19.jpg)。

[Blender 场景](docs/SE3P-RS.blend)和[建模源](docs/model.py)按米建模，脚本选择 `rx8rs`。网格以毫米导出至 [rx8rs-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/rx8rs-mesh.mjs)，装配选用 `rx8rs`。采用 1500 面档，原厂实装 **1300 个三角面**，计入镜体、车底、排气及原厂翼，车轮和驾驶员另计。

按实际满舵 ±0.624496 rad 扫掠 257 个角度。采用可选轮组最大宽度 235 mm、最大半径 334.35 mm 的包络，车身降低 40 mm 后前后最小径向间隙为 18.36 / 14.90 mm。

A RS 19寸锻造十辐 · B 前期18寸宽五辐 · C 后期18寸转子十辐 · D 后期17寸侧翼五辐。B 至 D 为车系内借用轮面，保留本车胎规。

[四视叠图](checks/model-overlay.png) · [灯罩取点](checks/model-lamps.png) · [四角投影](checks/model-quarters.png) · [左右后斜视](checks/model-rear-quarters.png) · [旋转光源](checks/model-light.png) · [同机位实车对照](checks/model-photo-comparison.png)

共享文件用目录间相对链接。手册、照片、场景和验收图仅保存在本地。完整复现步骤、资料追溯和误差见[车系说明](../Mazda-RX-8-SE3P/series.md)。
