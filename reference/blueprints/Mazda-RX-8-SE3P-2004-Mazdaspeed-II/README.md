# Mazda RX-8 Mazdaspeed Version II · 2004 6MT

游戏编号 `rx8ms`，日本市场 ABA-SE3P。四门四座，前中置后驱。[马自达日本发布资料](https://newsroom.mazda.com/ja/publicity/release/2004/200408/0820.html) · [本年款规格与车漆](https://www.carsensor.net/catalog/mazda/rx-8/F001/M001G008/) · [全系选型和取点记录](../Mazda-RX-8-SE3P/series.md)

以 Type S 为基础，2004 年 10 月开售，计划限量 180 台。按原厂图重建前保、下唇、侧裙、后包围和双座高翼。车重按 [Goo-net](https://www.goo-net.com/catalog/MAZDA/RX8/10022904/) 取 1340 kg。厂家披露了 PCM 和轻量飞轮改动，未公布独立的峰值，游戏借用同期 Type S 的功率与扭矩。响应速度、悬挂和声浪惯性另作标定。翼宽 1492 mm，最高点离地 1138 mm，拆除后保留完整厢盖。

## 原厂配置

- 长宽高 4435 × 1770 × 1340 mm，轴距 2700 mm，前后悬 830 / 905 mm，前后轮距 1500 / 1505 mm。两轴中点地面为原点，前后轮心 Z = ±1350 mm。整备质量 1340 kg。
- [发动机与传动](vehicle.json)采用 13B-MSP RENESIS 双转子，654 cm³ × 2，6 个进气口。250（估） PS（184 kW）/ 8500 rpm，216 N·m / 5500 rpm。红区 9000 rpm。6MT 前进挡 3.760、2.269、1.539、1.187、1.000、0.843，倒挡 3.564，终传 4.444。
- [轮组](wheels.json)前后均为 225/45 R18、18 × 8J，原厂 A 款宽五辐。默认车漆为平流层蓝云母。前后[通风盘](brakes.json)为 323 × 24 和 302 × 18 mm。[定位和转向](steering.json)依同代北美维修资料满油空载行取值，见[手册第 175 页](docs/service-2004.pdf#page=175)。装配及调校假设见车系说明。
- [原厂物理基线](../../physics-baseline.json)测得沥青路面 0–100 km/h 6.28 s、80–120 km/h 连续加速 4.21 s。数值来自游戏。

## 造型和验收

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)取自[马自达技术报告 2003 年第 21 期第 39 页图 1](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2003/2003_no007.pdf#page=2)（[原图](source-mazda-2003-no007.pdf)），用于前期 Type S 钣金及座舱，套件用本车照片另定。保留对开后门对应的短侧窗，按规范每侧连续一片玻璃。侧、俯视车头向左。[裁切](docs/crop.py)保留原方向和等比尺度。侧视按 179 px / 2700 mm、正后视按 117 px / 1770 mm、俯视按 297 px / 4435 mm 对齐。以中线、地面及前后轴心为基准，按前悬定位俯视轴心中点。

前后斜照取自 [Active Auto](https://activeauto.seesaa.net/article/89920255.html) 的[实车前斜照](photos/front-quarter.jpg)、[后斜照](photos/rear-quarter.jpg)、[侧面](photos/side.jpg)和[翼座](photos/wing.jpg)。照片中的金色改装轮与侧出风口饰件未照搬，原装轮和包围以[马自达官图](photos/front-mazda.jpg)为准。前斜方位角、俯角、距离约 −33.4°、−1.4°、6.85 m，后斜约 −150.8°、2.0°、4.95 m。

[Blender 场景](docs/SE3P-MS.blend)和[建模源](docs/model.py)按米建模，脚本选择 `rx8ms`。网格以毫米导出至 [rx8ms-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/rx8ms-mesh.mjs)，装配选用 `rx8ms`。采用 1500 面档，原厂实装 **1354 个三角面**，计入镜体、车底、排气及原厂翼，车轮和驾驶员另计。

按实际满舵 ±0.622681 rad 扫掠 257 个角度。采用可选轮组最大宽度 235 mm、最大半径 334.35 mm 的包络，车身降低 40 mm 后前后最小径向间隙为 17.97 / 11.52 mm。

A MS II · 18″ · B 后期17寸侧翼五辐 · C 后期18寸转子十辐 · D RS 19寸锻造十辐。B 至 D 为车系内借用轮面，保留本车胎规。

[四视叠图](checks/model-overlay.png) · [灯罩取点](checks/model-lamps.png) · [四角投影](checks/model-quarters.png) · [左右后斜视](checks/model-rear-quarters.png) · [旋转光源](checks/model-light.png) · [同机位实车对照](checks/model-photo-comparison.png)

共享文件用目录间相对链接。手册、照片、场景和验收图仅保存在本地。完整复现步骤、资料追溯和误差见[车系说明](../Mazda-RX-8-SE3P/series.md)。
