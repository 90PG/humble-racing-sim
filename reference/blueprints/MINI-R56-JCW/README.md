# MINI John Cooper Works R56 · 2010

`r56jcw` · 欧规三门掀背 · 前驱 6MT · [交互复核](../mini/review.html#r56jcw) · [Blender 工程](docs/R56JCW.blend) · [车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)

长 × 宽 × 高 3714 × 1683 × 1407 mm，轴距 2467 mm，前 / 后悬 682 / 565 mm，前 / 后轮距 1453 / 1461 mm。车宽不含外后视镜。四轮 205/45 R17，7J。

2010 年改款前的 John Cooper Works 三门掀背，配当时可选的 JCW 空力套件。胡椒白配黑顶、黑色 R112 轮组。保留车顶短翼与两侧雾灯。黑色中网下方分开中冷器入口、左右制动风道和雾灯凹槽，前唇向前挑出。重新连接侧裙，在后杠中央及两角留下三处凹进的开口。

### 线稿与版本依据

- [MINI 三门发布资料第 72 页](https://www.autospies.com/images/users/Agent001/presskit_new_mini_engl_fv.pdf#page=72) · [本地原件](source-mini-2006.pdf#page=72)。按[同代 Cooper S](../MINI-R56-Cooper-S/README.md)的四视图校核车壳、灯具和轮位。正后视车宽 801 px，侧视轴距 1172 px，俯视全长 1761 px。套件开口大小、前唇伸出和后杠拐角另据实车估计。
- [2009 年带制动风道的空力套件](https://www.motoringfile.com/2009/02/11/new-jcw-aero-kit-to-include-brake-ducts/)和 [MINI UK 2012 年 JCW 图册](https://autocatalogarchive.com/wp-content/uploads/2017/05/Mini-Range-JCW-2012-UK.pdf) · [本地图册](docs/jcw-uk-2012.pdf)。较晚图册仅用于查验前后包围、侧裙和交叉辐轮圈。照片用同年 WC50 的套件造型，省略辅助灯和纪念版配色。
- [2010 年 1 月 BMW 参数表](https://www.press.bmwgroup.com/global/article/attachment/T0076947EN/114942#page=1)给出 DIN 质量 1130 kg。N14 1598 cc 涡轮四缸，155 kW / 211 PS @ 6000 rpm、260 Nm @ 1850–5600 rpm，终传 3.647，最高车速参数 238 km/h。采用持续扭矩，未模拟临时增压到 280 Nm。
- [JCW R112 零件图](https://www.realoem.com/bmw/enUS/showparts?diagId=36_1255&id=MF91-EUR---R56-Mini-Coop.S+JCW)和 [四活塞制动器](https://minigenuineparts.co.uk/info-bm34-10-6-784-366.html)。四孔 Cross Spoke Challenge 双八辐。前盘 316 × 22 mm，前四活塞 Brembo 卡钳，后盘 280 × 10 mm。中置双尾管中心高 254 mm，模型外径 88 mm。

## 造型复核

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [四视叠图](checks/model-overlay.png) · [灯罩边界](checks/model-lamps.png) · [前后斜视](checks/model-views.png) · [车头对比 S](checks/model-front-comparison.png) · [车尾对比 S](checks/model-camera-comparison.png) · [拆翼对照](checks/model-garage.png) · [赛车条纹](checks/model-stripes.png)

[建模脚本](../mini/r56_jcw.py)按照[三门 MINI 装配方法](../mini/README.md#复现)导出。[车身网格](../../../src/js/simulation/vehicle-dynamics/r56jcw-mesh.mjs)和[排气开孔](exhaust-cuts.json)分开保存。原厂格栅、灯座与舱体沿用同代基准，空力套件在独立工程里建模。精细档，共 927 个可编辑面，游戏三角化副本 1224 面，加上排气开口、管壁及管腔后为 **1384 面**，拆翼 1348 面，轮组和驾驶员另计。条纹沿现有漆面计算。

[23 个俯视测站](docs/stations.csv)对比前段、中段、后段的漆面半宽，最大绝对偏差分别为 3.3 / 4.9 / 3.6 mm。[底图标定](../mini/calibration.json)按各视图独立等比缩放。半宽只衡量所列位置，未将照片中的透视尺寸用作正投影。

## 实车照片

[同机位对照](checks/model-photos.png) · [实车资料](https://bringatrailer.com/listing/2010-mini-cooper-s-29/)。以轮心、灯位、镜壳和车顶估计相机方向、距离与画幅，未拉伸照片。该车为 WC50，辅助灯与配色不同。后斜视是广角近摄，原图下缘截断了左后轮。

- [前斜视](photos/front-three-quarter-2010-wc50.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2024/10/2010_mini_cooper-s_img_6210-09677.jpg?w=940)
- [后斜视](photos/rear-three-quarter-2010-wc50.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2024/10/2010_mini_cooper-s_img_6059-08953.jpg?w=620)
- [侧视](photos/side-2010-wc50.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2024/10/2010_mini_cooper-s_img_6217-09715.jpg?w=620)
