# Mazda RX-8 Type E · 2006 6AT

游戏编号 `rx8e06`，日本市场 ABA-SE3P。四门四座，前中置后驱。[马自达日本发布资料](https://newsroom.mazda.com/ja/publicity/release/2006/200608/060822.html) · [本年款规格与车漆](https://www.carsensor.net/catalog/mazda/rx-8/F001/M003G003/) · [全系选型和取点记录](../Mazda-RX-8-SE3P/series.md)

本次改款给自动版换上六进气口发动机与六速自动变速箱。一挡从 2.785 变为 3.538，扭矩峰值转速提高 500 rpm。保留前期车壳与 16 英寸轮，未套用后期前杠。

## 原厂配置

- 长宽高 4435 × 1770 × 1340 mm，轴距 2700 mm，前后悬 830 / 905 mm，前后轮距 1500 / 1505 mm。两轴中点地面为原点，前后轮心 Z = ±1350 mm。整备质量 1340 kg。
- [发动机与传动](vehicle.json)采用 13B-MSP RENESIS 双转子，654 cm³ × 2，6 个进气口。215 PS（158 kW）/ 7450 rpm，216 N·m / 5500 rpm。红区 7500 rpm。6AT 前进挡 3.538、2.060、1.404、1.000、0.713、0.582，倒挡 3.168，终传 4.300。
- [轮组](wheels.json)前后均为 225/55 R16、16 × 7.5J，原厂 A 款开槽五辐。默认车漆为风暴蓝云母。前后[通风盘](brakes.json)为 303 × 24 和 302 × 18 mm。[定位和转向](steering.json)依同代北美维修资料满油空载行取值，见[手册第 175 页](docs/service-2004.pdf#page=175)。装配及调校假设见车系说明。
- [原厂物理基线](../../physics-baseline.json)测得沥青路面 0–100 km/h 7.77 s、80–120 km/h 连续加速 5.33 s。数值来自游戏。

## 造型和验收

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)取自[马自达技术报告 2003 年第 21 期第 39 页图 1](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2003/2003_no007.pdf#page=2)（[原图](source-mazda-2003-no007.pdf)），用于同代前期四门车壳，按本车配置选择雾灯和轮组。保留对开后门对应的短侧窗，按规范每侧连续一片玻璃。侧、俯视车头向左。[裁切](docs/crop.py)保留原方向和等比尺度。侧视按 179 px / 2700 mm、正后视按 117 px / 1770 mm、俯视按 297 px / 4435 mm 对齐。以中线、地面及前后轴心为基准，按前悬定位俯视轴心中点。

同机位参考为日规 Type S 的[前斜照](photos/type-s-front-quarter.jpg)和[后斜照](photos/type-s-rear-quarter.jpg)。方位角、俯角、距离估计为前斜 49.7°、10.5°、3.62 m，后斜 148.9°、3.6°、6.57 m。借图核对轮拱和舱盖，排除照片中的 18 英寸轮及选装雾灯。 本车参照图见 [front-option-mazda](photos/front-option-mazda.jpg)、[rx8base-wheel-16](photos/rx8base-wheel-16.jpg)。

[Blender 场景](docs/SE3P.blend)和[建模源](docs/model.py)按米建模，脚本选择 `rx8`。网格以毫米导出至 [rx8-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/rx8-mesh.mjs)，装配选用 `rx8e06`。采用 1500 面档，原厂实装 **1332 个三角面**，计入镜体、车底、排气及原厂翼，车轮和驾驶员另计。

按实际满舵 ±0.624636 rad 扫掠 257 个角度。采用可选轮组最大宽度 235 mm、最大半径 331.30 mm 的包络，车身降低 40 mm 后前后最小径向间隙为 23.53 / 17.43 mm。

A 前期16寸开槽五辐 · B 前期18寸宽五辐 · C 后期18寸转子十辐 · D RS 19寸锻造十辐。B 至 D 为车系内借用轮面，保留本车胎规。

[四视叠图](checks/model-overlay.png) · [灯罩取点](checks/model-lamps.png) · [四角投影](checks/model-quarters.png) · [左右后斜视](checks/model-rear-quarters.png) · [旋转光源](checks/model-light.png) · [同机位实车对照](checks/model-photo-comparison.png)

共享文件用目录间相对链接。手册、照片、场景和验收图仅保存在本地。完整复现步骤、资料追溯和误差见[车系说明](../Mazda-RX-8-SE3P/series.md)。
