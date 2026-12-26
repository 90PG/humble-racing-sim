# Honda S2000 AP1

车型编号 `s2000` · 长 × 宽 × 高 4135×1750×1240 mm · 轴距 2400 mm

分图取自开篷四视图，另存前期尺寸图供核对。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 图源

- [source-s2000.gif](source-s2000.gif) · 1000 × 539 px · [出处](https://www.the-blueprints.com/blueprints/cars/honda/395/view/honda_s2000/) · 正视 · 侧视 · 后视 · 俯视
- [source-ap1-2000.gif](source-ap1-2000.gif) · 692 × 452 px · [出处](https://getoutlines.com/blueprints/5044/2000-honda-s2000-targa-blueprints)

[返回车型索引](../README.md)

## 相关资料

- [实车照片](photos/)（2 份）
- [模型与验收对照](checks/)（6 份）

- [车头](photos/front-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S013/HO_S013_F001_M001_1_L.jpg)）
- [车尾](photos/rear-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S013/HO_S013_F001_M001_2_L.jpg)）

## 尺寸与轮组依据

[Honda S2000 AP1](https://www.carsensor.net/catalog/honda/s2000/F001/M001G001/)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1470 / 1510 | 205/55 R16 · 225/50 R16 | 6.5J / 7.5J

## 1999 日规 AP1 开篷车身

[实装前后对照](checks/model-comparison.png) · [四视叠图](checks/model-overlay.png) · [实车斜视对照](checks/model-photos.png)

一套高模，风挡外框最高点为 1240 mm。前悬 800 mm、后悬 935 mm。保留原车灯罩、保险杠和轮拱内沿的标定，重建机盖、后厢盖、门肩和侧裙。风挡玻璃按横向弧度分段，外框独立着色。两个防滚架后方增加折叠篷。车漆使用平面法线。

| 实装分组 | 三角面 |
| --- | ---: |
| 车漆 paint | 468 |
| 内衬、座舱和折叠篷 trim | 114 |
| 风挡框 frame | 76 |
| 风挡 glass | 16 |
| 座椅 seat | 36 |
| 双防滚架 bar | 96 |
| 镜壳 housing / 镜面 mirror | 20 / 4 |
| 前灯 head / 尾灯 tail | 20 / 20 |
| 进气口和牌照底板 grille | 28 |
| **合计（不含车轮与驾驶员）** | **898** |

[Blender 脚本](docs/model.py) 读取[原车保留部件及轮拱边界](docs/ap1-base.json)，在米制场景中放样并导出毫米坐标。按项目后台流程运行后，先核对脚本目录内的导出文件，再同步到 [s2000-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/s2000-mesh.mjs)。

### 机位与误差

- 新旧车身采用相同材质和正交机位。以前方为 0°，前斜视方位角 47°、俯角 15°，后斜视 136°、14°，比例 163 px/m。
- 四视图叠加游戏装配网格，透明度 52%。侧面按前后轮心横坐标 135.5 和 518 px 标定，接地线 207 px。正面、后面按车宽 287 和 286 px 标定，接地线 215 px。俯视按 660 px 对应 4135 mm 标定。各视图均等比投影。
- 实车照上排为原图，下排为银色车漆叠图。按 640 × 480 px 画幅估计透视。前斜视方位角 55°、俯角 13°、距离 10 m，焦距约 1450 px。后斜视 121°、11°、14 m，焦距约 1988 px。目标高 0.6 m，后斜视目标向车尾偏 150 mm。
- 四视线稿各视图并不完全一致。俯视图的前灯位置比正侧视更靠后，风挡与座舱后沿也有偏差。灯罩优先按正侧同高截面定位，座舱按开篷侧视与实车照估读。未对叠图做局部拉伸。
