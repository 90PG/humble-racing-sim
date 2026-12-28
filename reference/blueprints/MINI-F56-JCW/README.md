# MINI John Cooper Works F56 · 2015

`f56jcw` · 欧规三门掀背 · 前驱 6MT · [交互复核](../mini/review.html#f56jcw) · [Blender 工程](docs/F56JCW.blend) · [车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)

长 × 宽 × 高 3874 × 1727 × 1414 mm，轴距 2495 mm，前 / 后悬 782 / 597 mm，前 / 后轮距 1485 / 1485 mm。车宽不含外后视镜。四轮 205/45 R17，7J。

2015 年 John Cooper Works 三门版。叛逆绿车漆，辣椒红车顶、镜壳和尾翼。保留原有三门座舱和灯座。重新定位前悬和下包围转角，红色横梁嵌入格栅，三段下格栅之间留两根倾斜支撑。原雾灯位置改为左右制动风道，后杠两侧开孔，反光片向扩散器内收。车顶翼加宽、加深，保留中部凹陷和两端折面。

### 线稿与版本依据

- [MINI 原厂尺寸页](https://secure.mini.com.ph/downloads/319_F56F57W_PSL_EAL_web.pdf#page=14) · [完整 PDF](source-jcw-hatch.pdf#page=14)。取第 14 页左侧的三门掀背，排除右侧敞篷车。正视和后视的车身宽 800 px，侧视轮心相距 1126.5 px。长边渲染至 8320 px，按左、上、宽、高裁出正视 (1840,535,1100,950)、后视 (3020,535,1040,950) 和侧视 (1854,1530,2180,975)。这组尺寸页来自较晚年款，原厂 2015 年版的开口与短翼另按实车校核。
- 俯视采用 [BMW 同代三门资料](https://www.oeamtc.at/aux/technik/rettungskarte/Mini_Mini_F56_2014.pdf#page=1) · [本地原件](source-bmw-f56.pdf)。图纸全长 3821 mm 对应 2147 px，原点 (1181, 586.5)。沿用车轴、车窗和车肩基准，保留 JCW 独立悬长。对比 [Cooper S](../MINI-F56-Cooper-S/README.md)，前杠最远处前移 25 mm，后杠前移 1 mm。前后测站从各自包围端点量起。
- [2015 年 BMW 原厂技术资料第 14 页](https://www.press.bmwgroup.com/global/article/attachment/T0215663EN/339452#page=14)用于动力与底盘。DIN 质量 1205 kg，B48 1998 cc 涡轮四缸，170 kW / 231 PS @ 5200–6000 rpm、320 Nm @ 1250–4800 rpm，终传 3.824，最高车速参数 246 km/h。
- [2015 年 MINI 三门选装表](https://minimedia.iconicweb.com/mediasite/attachments/F56_Pricing_Guide_May21-2015.pdf#page=11)和 [Brembo 制动目录](https://www.bremboparts.com/europe/en/catalogue/mini-mini-f56-john-cooper-works/000111113-1)。五孔 Track Spoke 501 双五辐，前盘 335 × 30 mm、前四活塞 Brembo 红钳，后盘 259 × 10 mm。中置双尾管中心高 288 mm，模型外径 90 mm。

## 造型复核

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [四视叠图](checks/model-overlay.png) · [灯罩边界](checks/model-lamps.png) · [前后斜视](checks/model-views.png) · [车头对比 S](checks/model-front-comparison.png) · [车尾对比 S](checks/model-camera-comparison.png) · [拆翼对照](checks/model-garage.png) · [赛车条纹](checks/model-stripes.png)

[建模脚本](../mini/f56_jcw.py)按照[三门 MINI 装配方法](../mini/README.md#复现)导出。[车身网格](../../../src/js/simulation/vehicle-dynamics/f56jcw-mesh.mjs)和[排气开孔](exhaust-cuts.json)分开保存。前唇、格栅横梁、左右风道、侧裙、后杠和尾翼在独立工程里建模。精细档，共 835 个可编辑面，游戏三角化副本 1172 面，加上排气开口、管壁及管腔后为 **1332 面**，拆翼 1292 面，轮组和驾驶员另计。条纹沿现有漆面计算。

[23 个俯视测站](docs/stations.csv)对比前段、中段、后段的漆面半宽，最大绝对偏差分别为 10.3 / 6.0 / 5.9 mm。[底图标定](../mini/calibration.json)按各视图独立等比缩放。半宽只衡量所列位置，未将照片中的透视尺寸用作正投影。

## 实车照片

[同机位对照](checks/model-photos.png) · [实车资料](https://bringatrailer.com/listing/2017-mini-cooper-john-cooper-works-6/)。以轮心、灯位、镜壳和车顶估计相机方向、距离与画幅，未拉伸照片。照片为 2017 年同代三门 JCW，保留车顶、车肩、风道和尾灯外框作对照。

- [前斜视](photos/front-three-quarter-2017.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2026/03/2017_mini_cooper-john-cooper-works_img_0359-79635.jpg?w=940)
- [后斜视](photos/rear-three-quarter-2017.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2026/03/2017_mini_cooper-john-cooper-works_img_0361-79663.jpg?w=620)
- [侧视](photos/side-2017.jpg) · [照片来源](https://bringatrailer.com/wp-content/uploads/2026/03/2017_mini_cooper-john-cooper-works_img_0358-79683.jpg?w=620)
