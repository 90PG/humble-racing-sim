# BMW M3 Coupé（E46，2004）

游戏编号 `e46m3` · 欧规 6MT · S54B32 · 343 PS · 365 N·m · 后驱

[四视叠图](checks/model-views.png) · [三车实装](../BMW-E46-M3/checks/model-M3-Cabriolet.png) · [Blender 场景](docs/E46M3.blend) · [建模脚本](docs/model.py) · [标定数据](../BMW-E46-330Ci/docs/e46_refs.py) · [检查脚本](../BMW-E46-330Ci/docs/checks.py)

[原厂技术表](https://www.treffseiten.de/bmw/info/daten_M3.pdf) · [本地 PDF](docs/BMW-E46M3.pdf)

车身 4492 × 1780 × 1372 mm，轴距 2731 mm，前后轮距 1508 / 1525 mm。按轮心和两端轮廓估算前后悬为 778 / 983 mm。游戏车重 1495 kg，按欧规质量扣除 75 kg。前后轮胎分别为 225/45 R18 和 255/40 R18，轮圈为 8J / 9J 的 67M。悬挂、轴荷分配、声浪和仪表为游戏近似。

游戏装配共 **702 个车身三角面**，含玻璃、灯具、镜壳、内衬和可见座椅，不含车轮和驾驶员。车身坐标按 X 横向、Y 向上、Z 向前计，原点在两轴中点正下方的地面。

## M3 车身

[BMW M 的车型介绍](https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-e46-portraet.html)和[实车前后斜视图](https://www.carsensor.net/catalog/bmw/m3/F002/)用于区分 M3、CSL 与普通双门 M Sport。保留 M3 的双弧灯罩、外扩轮眉、侧鳃、隆起的铝制机盖、前杠内收的中央进气口、两侧雾灯以及车身同色后下围。四出排气简化为两组深色开口和金属边，未建排气管内部。前、后轮眉最宽处分别距中线 883 和 890 mm，门板中段约 840 mm。轮眉法线只在外扩区域内插值。

[同角度 M3 与 330Cd M Sport](../BMW-E46-M3/checks/model-M3-bumpers.png) · [双门车前后实拍与叠图](../BMW-E46-M3/checks/model-photos.png) · [公开模型机盖截面](../BMW-E46-M3/checks/model-M3-sections.png)

## 网格测量

用 [Lexyc16 的 BMW M3 E46](https://sketchfab.com/3d-models/bmw-m3-e46-a067132c75f5456daa4f60c4001337d7)（CC BY-NC）公开的 Blender 文件测量。仅使用几何测量值，项目不包含该模型的网格、贴图和材质。读取原场景中 body、FRwheel 和 RRwheel 的世界坐标，按两个轮心间距等比归一至 2731 mm。原网格车宽和离地高有偏差，绝对尺寸取 BMW 技术表。

在 Z 截面上求车身三角形与竖线的最高交点，以中线高度减去距中线 300 mm 处的高度。数值为毫米，表示同一截面的局部落差。330Ci 一列是游戏里的前期双门，三个截面相对于本车前后轴中点定位。

| Z | Lexyc16 M3 | 游戏 M3 | 游戏 330Ci |
|---:|---:|---:|---:|
| 1250 | 13.7 | 12.9 | 12.2 |
| 1410 | 18.8 | 20.8 | 15.5 |
| 1550 | 24.3 | 24.8 | 15.5 |

前后实拍取自 CarSensor 的 M3 目录。先在原幅上以轮心、风挡、灯角与前后杠等对应点拟合透视，再统一裁切。两张原图均为 640 × 480。对应点的中位投影误差约为 6.4 / 3.7 px。该误差用于判断机位对齐程度，不代表车身尺寸公差。前灯外角、轮拱折面和后下围保留低面数简化。

## 线稿和照片

[线稿页](https://carblueprints.info/eng/prints/bmw/bmw-m3-2004) · [原图](source-bmw-m3-2004.gif)

裁切框按原图左、上、右、下给出，坐标单位为像素。标定点相对于各自裁图，缩放保持原比例。

| 视图 | 裁切框 | 标定点 | 参考跨度 |
|---|---|---|---|
| [侧视](side.png) | (0, 0, 1039, 321) | 轴距中点与地面 (488.5, 317) | 轴距 619 |
| [正视](front.png) | (1039, 0, 1500, 358) | 中线与地面 (228, 318) | 车宽 406 |
| [后视](rear.png) | (1039, 358, 1500, 770) | 中线与地面 (229, 351) | 车宽 407 |
| [俯视](top.png) | (0, 321, 1039, 770) | 前杠与中线 (2, 221) | 车长 1023 |

- [实车图 1](photos/2003_BMW_M3_2.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2003_BMW_M3_2.jpg)
- [实车图 2](photos/2004_BMW_M3_1.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2004_BMW_M3_1.jpg)
- [实车图 3](photos/BM_S014_F002_M005_1_L.jpg) · [CarSensor](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S014/BM_S014_F002_M005_1_L.jpg)
- [实车图 4](photos/BM_S014_F002_M005_2_L.jpg) · [CarSensor](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S014/BM_S014_F002_M005_2_L.jpg)
