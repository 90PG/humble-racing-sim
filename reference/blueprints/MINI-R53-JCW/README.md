# MINI John Cooper Works R53 · 2006

`r53jcw` · 欧规三门掀背 · 前驱 6MT · [交互复核](../mini/review.html#r53jcw) · [Blender 工程](docs/R53JCW.blend) · [车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)

长 × 宽 × 高 3655 × 1688 × 1416 mm，轴距 2467 mm，前 / 后悬 642 / 546 mm，前 / 后轮距 1453 / 1460 mm。车宽不含外后视镜。四轮 205/45 R17，7J。

牛津原厂安装的 John Cooper Works 调校套件，2006 年款三门 Cooper S。沿用同代 S 的车身、机盖进气口、短翼和保险杠。深银色车身配黑顶、银色 R85 和红色前卡钳。保留标准三门尾翼，未采用限量版 GP 的大翼、包围和后排拆除配置。

### 线稿与版本依据

- [MINI 2005 车主手册第 143 页](https://www.miniusa.com/content/dam/mini/PDF/archiveownermanuals/MY02-07/2005_Owners_Manual_All_Models.pdf#page=143) · [本地手册](docs/mini-owners-2005.pdf#page=143)。三门共用图只核对车身比例、车顶、玻璃与灯罩。正后视车宽 1601 px，轴距 2348 px。手册的下进气口与单出排气不适用于本车。
- [BMW R53 Cooper S 三门资料](https://www.oeamtc.at/aux/technik/rettungskarte/Mini_Mini_R53_2001-2006_Cooper_S.pdf#page=1) · [完整 PDF](../MINI-R53-Cooper-S/source-bmw-r53.pdf)。俯视全长 2215 px，轴线原点 (1201, 613.5)，侧视轴距 1471 px。机盖开口、尾门和后杠按 [Cooper S 底图及截面](../MINI-R53-Cooper-S/README.md)复核。
- [原厂安装范围](https://www.press.bmwgroup.com/canada/article/detail/T0025035EN/mini-power-made-in-uk-mini-cooper-s-models-now-also-available-with-the-john-cooper-works-tuning-kit-readily-fitted-at-the-oxford-plant?language=en)和 [BMW 2005 年资料第 18 页](https://www.press.bmwgroup.com/italy/article/attachment/T0014616IT/31168#page=18)用于定版。游戏采用 1598 cc W11 机械增压四缸，154 kW / 210 PS @ 6950 rpm、245 Nm @ 4500 rpm，终传 3.65，最高车速参数 230 km/h。按带限滑差速器的版本调校，质量暂用同代 S 的 1140 kg。
- [BMW 轮组规格](https://myair-bdr.bmwgroup.com/static/manual/RadReif/RadReif/00/mj2006/r50_2006a2.htm)和 [Brembo 制动目录](https://www.bremboparts.com/europe/en/catalogue/mini-mini-r50-r53-john-cooper-works/000028363-1)。四孔 R85 S Spoke 八辐。前盘 294 × 22 mm，后盘 259 × 10 mm，后卡钳保留标准灰色。中置双尾管中心高 242 mm，模型外径 94 mm。

## 造型复核

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [原厂尺寸叠图](checks/model-overlay.png) · [S 版四视叠图](checks/model-sport-overlay.png) · [2003 年线稿叠图](checks/model-cooper-overlay.png) · [灯罩边界](checks/model-lamps.png) · [前后斜视](checks/model-views.png) · [车头对比 S](checks/model-front-comparison.png) · [车尾对比 S](checks/model-camera-comparison.png) · [拆翼对照](checks/model-garage.png) · [赛车条纹](checks/model-stripes.png)

[建模脚本](../mini/r53.py)按照[三门 MINI 装配方法](../mini/README.md#复现)导出。[车身网格](../../../src/js/simulation/vehicle-dynamics/r53-mesh.mjs)和[排气开孔](exhaust-cuts.json)分开保存。复用同代 Cooper S 的源工程及运行时车壳，分别读取制动、轮组和排气参数。精细档，共 773 个可编辑面，游戏三角化副本 1040 面，加上排气开口、管壁及管腔后为 **1200 面**，拆翼 1172 面，轮组和驾驶员另计。条纹沿现有漆面计算。

[23 个俯视测站](docs/stations.csv)对比前段、中段、后段的漆面半宽，最大绝对偏差分别为 7.0 / 9.0 / 7.0 mm。[底图标定](../mini/calibration.json)按各视图独立等比缩放。半宽只衡量所列位置，未将照片中的透视尺寸用作正投影。

## 实车照片

[同机位对照](checks/model-photos.png) · [实车资料](https://bringatrailer.com/listing/2006-mini-cooper-s-147/)。以轮心、灯位、镜壳和车顶估计相机方向、距离与画幅，未拉伸照片。该车有改装轮圈、降低车身的避震和辅助灯，外观对照只用于检查原厂灯位、玻璃、肩线和保险杠。

- [前斜视](photos/front-three-quarter-2006.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2026/06/IV5A2319-83633-scaled.jpg?w=940)
- [后斜视](photos/rear-three-quarter-2006.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2026/06/IV5A2193-83577-scaled.jpg?w=620)
- [侧视](photos/side-2006.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2026/06/IV5A2266-83594-scaled.jpg?w=620)
