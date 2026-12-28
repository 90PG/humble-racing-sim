# BMW 330Ci Cabriolet M Sport（E46，2004）

游戏编号 `e46330cicab` · 欧规 6MT · M54B30 · 231 PS · 300 N·m · 后驱

[四视叠图](checks/model-views.png) · [三车实装](../BMW-E46-M3/checks/model-M3-Cabriolet.png) · [Blender 场景](docs/E46330CiCab.blend) · [建模脚本](docs/model.py) · [标定数据](../BMW-E46-330Ci/docs/e46_refs.py) · [检查脚本](../BMW-E46-330Ci/docs/checks.py)

[原厂技术表](https://www.treffseiten.de/bmw/info/daten_318ci_320ci_325ci_330ci_cabrio_04_03.pdf) · [本地 PDF](docs/BMW-E46330CiCab.pdf)

车身 4488 × 1757 × 1320 mm，轴距 2725 mm，前后轮距 1471 / 1483 mm。按轮心和两端轮廓估算前后悬为 768 / 995 mm。游戏车重 1600 kg，按欧规质量扣除 75 kg。前后轮胎分别为 225/45 R17 和 245/40 R17，轮圈为 7.5J / 8.5J 的 68M。悬挂、轴荷分配、声浪和仪表为游戏近似。

游戏装配共 **612 个车身三角面**，含玻璃、灯具、镜壳、内衬和可见座椅，不含车轮和驾驶员。车身坐标按 X 横向、Y 向上、Z 向前计，原点在两轴中点正下方的地面。

## 敞篷座舱

默认开篷，风挡框高 1320 mm。电动软篷和选装可拆硬顶均高 1372 mm。车顶和收纳盖在游戏中联动。

参考 [Merc_TV 的 E46/2C](https://sketchfab.com/3d-models/bmw-3-series-cabriolet-mk2-e462c-2004-2006-a3a297798c784c289b4c4a6b7a32e8e2)（原作者 szymonpasterczyk734，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）的公开修改版测量风挡和腰线。按普通双门车轴距归一后，风挡玻璃上沿约 1290 mm，模型取 1287 mm。参考网格的附加侧窗和顶篷未移植。

采用后期双门 M Sport 的上挑灯角和前后包围，保持普通双门的 1757 mm 车宽。目录实拍中的普通包围仅用于核对收篷状态、玻璃和尾厢，运动包围另见 [330Cd 的校对记录](../BMW-E46-330Cd/)。

## 线稿和照片

[线稿页](https://carblueprints.info/eng/prints/bmw/bmw-3-cabrio-e46) · [原图](source-bmw-3-cabrio-e46.gif)

裁切框按原图左、上、右、下给出，坐标单位为像素。标定点相对于各自裁图，缩放保持原比例。

| 视图 | 裁切框 | 标定点 | 参考跨度 |
|---|---|---|---|
| [侧视](side.png) | (0, 0, 1710, 640) | 轴距中点与地面 (799, 604) | 轴距 1014 |
| [正视](front.png) | (1710, 0, 2500, 650) | 中线与地面 (412, 547) | 车宽 654 |
| [后视](rear.png) | (1710, 650, 2500, 1387) | 中线与地面 (412, 576) | 车宽 655 |
| [俯视](top.png) | (0, 640, 1710, 1387) | 前杠与中线 (18, 370) | 车长 1684 |

- [实车图 1](photos/BMW_E46_Cabriolet_rear_20080723.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_E46_Cabriolet_rear_20080723.jpg)
- [实车图 2](photos/BM_S015_F002_M004_1_L.jpg) · [CarSensor](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S015/BM_S015_F002_M004_1_L.jpg)
- [实车图 3](photos/BM_S015_F002_M004_2_L.jpg) · [CarSensor](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S015/BM_S015_F002_M004_2_L.jpg)

合篷 874 面，开合中最多 1222 面，包含连杆、盖板内衬与收纳槽。可拆硬顶装车 898 面。

[车身与车顶对照](../BMW-E92-335i/checks/model-inspect.html) · [实车、图纸与机构说明](../BMW-E92-335i/docs/roofs.md)
