# BMW M3 Cabriolet（E46，2004）

游戏编号 `e46m3cab` · 欧规 6MT · S54B32 · 343 PS · 365 N·m · 后驱

[四视叠图](checks/model-views.png) · [三车实装](../BMW-E46-M3/checks/model-M3-Cabriolet.png) · [Blender 场景](docs/E46M3Cab.blend) · [建模脚本](docs/model.py) · [标定数据](../BMW-E46-330Ci/docs/e46_refs.py) · [检查脚本](../BMW-E46-330Ci/docs/checks.py)

[原厂技术表](https://www.treffseiten.de/bmw/info/daten_M3_cabrio.pdf) · [本地 PDF](docs/BMW-E46M3Cab.pdf)

车身 4492 × 1780 × 1320 mm，轴距 2731 mm，前后轮距 1508 / 1525 mm。按轮心和两端轮廓估算前后悬为 778 / 983 mm。游戏车重 1580 kg，按欧规质量扣除 75 kg。前后轮胎分别为 225/45 R18 和 255/40 R18，轮圈为 8J / 9J 的 67M。悬挂、轴荷分配、声浪和仪表为游戏近似。

游戏装配共 **1210 个车身三角面**，含玻璃、灯具、镜壳、内衬和可见座椅，不含车轮和驾驶员。车身坐标按 X 横向、Y 向上、Z 向前计，原点在两轴中点正下方的地面。

## M3 车身

[BMW M 的车型介绍](https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-e46-portraet.html)和[实车前后斜视图](https://www.carsensor.net/catalog/bmw/m3/F002/)用于区分 M3、CSL 与普通双门 M Sport。保留 M3 的双弧灯罩、外扩轮眉、侧鳃、隆起的铝制机盖、前杠内收的中央进气口、两侧雾灯以及车身同色后下围。四出排气简化为两组深色开口和金属边，未建排气管内部。前、后轮眉最宽处分别距中线 883 和 890 mm，门板中段约 840 mm。轮眉法线只在外扩区域内插值。

[同角度 M3 与 330Cd M Sport](../BMW-E46-M3/checks/model-M3-bumpers.png) · [双门车前后实拍与叠图](../BMW-E46-M3/checks/model-photos.png) · [公开模型机盖截面](../BMW-E46-M3/checks/model-M3-sections.png)

## 敞篷座舱

默认开篷，风挡框高 1320 mm。电动软篷和选装可拆硬顶均高 1372 mm。车顶和收纳盖在游戏中联动。

参考 [Merc_TV 的 E46/2C](https://sketchfab.com/3d-models/bmw-3-series-cabriolet-mk2-e462c-2004-2006-a3a297798c784c289b4c4a6b7a32e8e2)（原作者 szymonpasterczyk734，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）的公开修改版测量风挡和腰线。按普通双门车轴距归一后，风挡玻璃上沿约 1290 mm，模型取 1287 mm。参考网格的附加侧窗和顶篷未移植。

M3 敞篷和[双门](../BMW-E46-M3/)共享前后杠、轮眉和机盖，后排后方改用软顶收纳盖。银色敞篷实车照用于核对翼子板和后侧围，两张黄色双门照仅核对共用包围。

## 线稿和照片

[线稿页](https://carblueprints.info/eng/prints/bmw/bmw-m3-convertible-2004) · [原图](source-bmw-m3-convertible-2004.gif)

裁切框按原图左、上、右、下给出，坐标单位为像素。标定点相对于各自裁图，缩放保持原比例。

| 视图 | 裁切框 | 标定点 | 参考跨度 |
|---|---|---|---|
| [侧视](side.png) | (0, 0, 1039, 340) | 轴距中点与地面 (497, 334) | 轴距 625 |
| [正视](front.png) | (1039, 0, 1500, 358) | 中线与地面 (228, 335) | 车宽 408 |
| [后视](rear.png) | (1039, 358, 1500, 797) | 中线与地面 (232, 351) | 车宽 406 |
| [俯视](top.png) | (0, 340, 1039, 797) | 前杠与中线 (3, 222) | 车长 1029 |

- [实车图 1](photos/BMW_M3_E46_Cabriolet.JPG) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_M3_E46_Cabriolet.JPG)
- [实车图 2](photos/BM_S014_F002_M005_1_L.jpg) · [CarSensor](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S014/BM_S014_F002_M005_1_L.jpg)
- [实车图 3](photos/BM_S014_F002_M005_2_L.jpg) · [CarSensor](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S014/BM_S014_F002_M005_2_L.jpg)

合篷 1472 面，开合中最多 1820 面，包含连杆、盖板内衬与收纳槽。可拆硬顶装车 1496 面。

[车身与车顶对照](../BMW-E92-335i/checks/model-inspect.html) · [实车、图纸与机构说明](../BMW-E92-335i/docs/roofs.md)
