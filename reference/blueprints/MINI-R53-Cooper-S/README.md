# MINI Cooper S R53 · 2004

`r53` · 改款 1.6 机械增压 · 三门掀背 · 前驱 6MT

[交互叠图](../mini/review.html#r53) · [Blender 源文件](docs/R53.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r53-mesh.mjs) · [车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json)

长 × 宽 × 高 3655 × 1688 × 1416 mm，轴距 2467 mm，前 / 后悬 642 / 546 mm，前 / 后轮距 1453 / 1460 mm。车宽不含外后视镜。两轴原配 195/55 R16、6.5J。

按标准档建模，本次预算 500–800 三角面。Blender 基础车身 638 面，装入双尾管、管腔、开孔及原厂短翼后为 **798 面**，拆翼 786 面。轮组与驾驶员另计。漆面 290、金属 84、格栅及暗部 98 面。其余分组与三代共用的[计数和验收方法](../mini/README.md#面数与装配)一致。

## 复核记录

[车顶和灯罩局部对照](checks/model-roof-light.png)左侧为上轮机盖修正后，右侧为本轮灯罩修正后。维持 1416 mm 车高，调整顶肩和前后窗上缘。机盖前角从离地 814 mm 降至 740 mm，侧视沿纵向 1420 至 1735 mm 检查九处轮廓。前灯俯视按 BMW 图外圈取点，每侧横向 520、540、580、620、660、700、740 mm 处检查灯罩前后界。[灯罩无填色对照](checks/model-traces.png)可单独检查外沿。旧正视按车宽换算的顶线仍比原厂标注低约 40 mm，因此保留两套叠图独立检查。

[第一次反馈原图](checks/model-first-review.png) · [同机位返修前后](checks/model-comparison.png) · [四视图](checks/model-overlay.png) · [机盖近看](checks/model-bonnet.png) · [前后及两侧斜视](checks/model-views.png) · [实车同机位](checks/model-photos.png) · [三代并排](checks/model-generations.png)

保留短前悬、近直立上格栅、两道横条、分开的下进气口和窄直尾灯。重新布置灯座和前轮拱接点，机盖中央收低，左右灯肩沿翼子板升起。距轴间中点向前 1360 / 1440 mm 处，灯肩比内侧机盖分别高 48.4 / 58.4 mm。尾灯上缘和 C 柱一起向前收，下面留出后杠折面。原厂白顶、镜壳和短翼可统一改色。

[返修前游戏原车与本次成品](checks/model-before-after.png)记录从原有 709 面车身到新网格的变化。[早期三门线稿上的返修对照](checks/model-cooper-s.png)便于与首次反馈逐项核对。

[截面记录](docs/stations.csv)中前 / 中 / 后三段的单侧最大半宽误差为 15.6 / 15.4 / 15.9 mm。按两端保险杠和轴心定位 23 个截面，左右均检查。半宽容差 20 mm。风挡四道边缘按前下、前上、后上、后下排列，数值分别为中线与两侧 400 mm 处的 Z 坐标。实装为 928 / 884、512 / 409、−1314 / −1256、−1572 / −1544 mm。边缘容差 25 mm。

[灯罩放大图](checks/model-lamp-detail.png)上排为上轮，下排为本轮。细线沿实际灯罩网格边缘绘制。头灯检查离地 580、610、665、765 mm，尾灯检查 650、700、795、878 mm。旧正、后图每像素约 14 mm，早期线稿与 BMW 侧图的灯角略有差别，按两张图的包角和 2006 年实车综合取点。正对、斜向 35° 和侧视的遮挡检查使用游戏实装网格。前后斜照估计机位依次为偏航 +55.5°、俯角 11.3°、距离 3.88 m，以及偏航 −130.8°、俯角 11.0°、距离 3.06 m。照片与游戏模型的轮圈、色卡、附件可能不同。车身下降 0 / 20 / 40 mm 时，转向扫掠的最小间隙分别为 32.6 / 29.1 / 9.1 mm。

## 四视图来源

[正视](front.png) · [BMW 侧视](docs/side-bmw.png) · [后视](rear.png) · [BMW 俯视](docs/top-bmw.png) · [旧侧视](side.png) · [旧俯视](top.png)

- [MINI 2005 手册第 143 页](https://www.miniusa.com/content/dam/mini/PDF/archiveownermanuals/MY02-07/2005_Owners_Manual_All_Models.pdf#page=143) · [本地 PDF](docs/mini-owners-2005.pdf#page=143)。三门共用图用于车顶和灯罩，包围与排气以 S 版资料为准。长边 10800 px，按左、上、宽、高裁切[正视](docs/front-manual.png) (3420,1650,1940,1550)、[后视](docs/rear-manual.png) (5640,1650,1940,1550)、[侧视](docs/side-manual.png) (3590,3700,3800,1550)。正后视按车宽 1601 px，侧视按轴距 2348 px 等比标定。
- [BMW R53 Cooper S 三门资料，第 1 页](https://www.oeamtc.at/aux/technik/rettungskarte/Mini_Mini_R53_2001-2006_Cooper_S.pdf#page=1) · [完整 PDF](source-bmw-r53.pdf)。适用 2001 年 12 月至 2006 年 11 月。长边渲染为 4050 px，按左、上、宽、高裁切侧视 (300, 1630, 2350, 985)，俯视 (300, 410, 2350, 1220)。单侧一扇长门，后侧窗无独立门把手。彩色救援标记遮挡处沿相邻轮廓取点。
- [原 S 版四视叠图](checks/model-sport-overlay.png)的正后视沿用 2003 年图纸，原点 (72, 108.5)、(75, 109)，车宽 119 px。两张图虽然同宽，后图中线比前图向右 3 px，以两胎接地点、尾灯、车牌槽和排气口的对称轴复核。侧视轴间原点 (1201.5, 965)，轴距 1471 px。俯视原点 (1201, 613.5)，全长 2215 px。各视图独立等比标定，未拉伸。旧图来源见下。
- 保留原有 170 PS / 6000 rpm、220 Nm / 4000 rpm 和 1140 kg 标定，实装模拟 0–100 km/h 约 7.71 s。前 276 × 22 mm 通风盘、后 259 × 10 mm 实心盘，四孔轮面。中置双出中心高 242 mm。

## 早期线稿与照片

- [source-cooper-s-2003.gif](source-cooper-s-2003.gif) · 409 × 251 px · [出处](https://carblueprints.info/eng/prints/mini/mini-cooper-s-2003-2) · 正视 · 侧视 · 后视
- [source-cooper-s-plan.gif](source-cooper-s-plan.gif) · 443 × 277 px · [出处](https://carblueprints.info/eng/prints/mini/mini-cooper-s-2003a) · 俯视

## 相关资料

- [2006 Cooper S 前斜视](photos/front-three-quarter-2006.jpg)（[出处](https://bringatrailer.com/wp-content/uploads/2026/10/IMG_8956-scaled-copy-2026-12-01-ju7-7a84869ace805e2b43670d948b38f806.jpg?w=940)）
- [2006 Cooper S 后斜视](photos/rear-three-quarter-2006.jpg)（[出处](https://bringatrailer.com/wp-content/uploads/2026/10/IMG_9585-scaled-copy-2026-12-01-3o6-af80b3ab176f76572c27c6cade69aaf1.jpg?w=620)）
- [2006 Cooper S 侧视](photos/side-2006.jpg)（[出处](https://bringatrailer.com/wp-content/uploads/2026/10/IMG_9583-scaled-1-copy-2026-12-01-d58-d1828010d3c18e0a244835168426d1ff.jpg?w=620)）
- [实车照片](photos/)（5 份）
- [模型与验收对照](checks/)

- [同代外观参考](photos/front-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/MN/S001/MN_S001_F001_M003_1_L.jpg)）
- [同代外观参考](photos/rear-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/MN/S001/MN_S001_F001_M003_2_L.jpg)）

## 尺寸与轮组依据

[MINI Cooper S R53 2004 6MT](https://www.auto-data.net/en/mini-hatch-r50-r53-cooper-s-1.6-i-16v-170hp-15332)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1453 / 1460 | 195/55 R16 · 195/55 R16 | 6.5J / 6.5J

## 历史联合复核

此前留档的联合复核使用较早的 541 面车身和低分辨率俯视图，其数值仅供追溯。

[23 个截面与风挡取点](../Honda-Accord-CL7-Euro-R/README.md#联合复核取点) · [俯视对照](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-swift-plan.png) · [三视叠图](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-overlay.png) · [灯组正侧视放大](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-lamps.png) · [车尾局部](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-tail.png)

## 模拟说明

两轴滚动半径取 0.3036 m。额定点以外的扭矩曲线、换挡时机、风阻、质心、悬挂阻尼、转向助力、制动钳包络、仪表、声浪与色卡为游戏近似。轮面、加大制动和轮胎替换组合仅供模拟使用。实车规格与游戏计时分开记录。

[三代取点与复现步骤](../mini/README.md) · [车型基准](../车型基准.md) · [返回索引](../README.md)
