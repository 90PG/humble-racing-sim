# Mazda RX-8 SPIRIT R · 2011 6AT

游戏编号 `rx8spiritat`，日本市场 ABA-SE3P。四门四座，前中置后驱。[马自达日本发布资料](https://newsroom.mazda.com/ja/publicity/release/2011/201110/111007a.html) · [本年款规格与车漆](https://www.carsensor.net/catalog/mazda/rx-8/F001/M005G005/) · [全系选型和取点记录](../Mazda-RX-8-SE3P/series.md)

终版于 2011 年 11 月上市，2012 年停产。自动版以 Type E 为基础，加装运动悬挂、大径制动器、雾灯、枪灰色 18 英寸轮及红色卡钳。保留基础包围和无翼厢盖，按 6AT 标定发动机和红区。

## 原厂配置

- 长宽高 4470 × 1770 × 1340 mm，轴距 2700 mm，前后悬 840 / 930 mm，前后轮距 1500 / 1505 mm。两轴中点地面为原点，前后轮心 Z = ±1350 mm。整备质量 1370 kg。
- [发动机与传动](vehicle.json)采用 13B-MSP RENESIS 双转子，654 cm³ × 2，6 个进气口。215 PS（158 kW）/ 7450 rpm，216 N·m / 5500 rpm。红区 7500 rpm。6AT 前进挡 3.538、2.060、1.404、1.000、0.713、0.582，倒挡 3.168，终传 4.300。
- [轮组](wheels.json)前后均为 225/45 R18、18 × 8J，原厂 A 款双五辐。默认车漆为星耀黑云母。前后[通风盘](brakes.json)为 323 × 24 和 302 × 18 mm。[定位和转向](steering.json)依同代北美维修资料满油空载行取值，见[手册第 108 页](docs/service-2009.pdf#page=108)。装配及调校假设见车系说明。
- [原厂物理基线](../../physics-baseline.json)测得沥青路面 0–100 km/h 7.97 s、80–120 km/h 连续加速 5.41 s。数值来自游戏。

## 造型和验收

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)取自[马自达 2008 年日规规格表第 1 页](https://newsroom.mazda.com/ja/publicity/release/2008/200803/0310.pdf)（[原页](source-mazda-0310.pdf)），用于同代后期四门车壳，按各版本另配包围、尾翼和轮组。保留对开后门对应的短侧窗，按规范每侧连续一片玻璃。侧、俯视车头向左。[裁切](docs/crop.py)保留原方向和等比尺度。侧视按 1207.66 px / 2700 mm、正后视按 790.18 与 795.84 px / 1770 mm、俯视按 1992.24 px / 4470 mm 对齐。以中线、地面及前后轴心为基准，按前悬定位俯视轴心中点。

同机位参考为日规 Type RS 的[前斜照](photos/type-rs-front-quarter.jpg)和[后斜照](photos/type-rs-rear-quarter.jpg)。方位角、俯角、距离估计为前斜 45.3°、2.9°、14.91 m，后斜 133.9°、4.6°、7.93 m。借图核对前后灯、玻璃、车肩及后围，排除 RS 专有下唇、侧裙和后翼。马自达终版官图为手动版，红色卡钳及黑色灯框参考该图，轮圈和包围另按具体版本取舍。 本车参照图见 [rx8s08-wheel-18](photos/rx8s08-wheel-18.jpg)、[rx8spirit-front-mazda](photos/rx8spirit-front-mazda.jpg)。

[Blender 场景](docs/SE3P-S2.blend)和[建模源](docs/model.py)按米建模，脚本选择 `rx8s08`。网格以毫米导出至 [rx8s08-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/rx8s08-mesh.mjs)，装配选用 `rx8spiritat`。采用 1500 面档，原厂实装 **1230 个三角面**，计入镜体、车底、排气及原厂翼，车轮和驾驶员另计。

按实际满舵 ±0.624496 rad 扫掠 257 个角度。采用可选轮组最大宽度 235 mm、最大半径 334.35 mm 的包络，车身降低 40 mm 后前后最小径向间隙为 19.68 / 16.46 mm。

A SPIRIT R · 18″ · B 前期18寸宽五辐 · C 后期17寸侧翼五辐 · D RS 19寸锻造十辐。B 至 D 为车系内借用轮面，保留本车胎规。

[四视叠图](checks/model-overlay.png) · [灯罩取点](checks/model-lamps.png) · [四角投影](checks/model-quarters.png) · [左右后斜视](checks/model-rear-quarters.png) · [旋转光源](checks/model-light.png) · [同机位实车对照](checks/model-photo-comparison.png)

共享文件用目录间相对链接。手册、照片、场景和验收图仅保存在本地。完整复现步骤、资料追溯和误差见[车系说明](../Mazda-RX-8-SE3P/series.md)。
