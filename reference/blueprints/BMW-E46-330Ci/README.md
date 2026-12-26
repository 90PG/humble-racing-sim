# BMW E46 330Ci 前期双门

车型编号 `e46330ci` · 长 × 宽 × 高 4488×1757×1369 mm · 轴距 2725 mm

正、侧、后视取自 2002 年款双门手册第 133 页。俯视另存前期图作核对，分图沿用校准时的清晰版共用车身轮廓。前脸按前期手册。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 双门车身重建

[侧窗调整前的车身对照](checks/model-comparison.png) · [四视叠图](checks/model-views.png) · [实车、模型、叠图](checks/model-photos.png) · [实车、旧版叠图、新版叠图](checks/model-overlays.png) · [Blender 场景](docs/E46330Ci.blend) · [建模脚本](docs/model.py) · [投影脚本](../BMW-E46-330Ci/docs/checks.py)

游戏装配共 **548 个车身三角面**，含玻璃、镜壳、灯具和轮拱内衬，不含车轮和驾驶员。两车共用双门车顶和侧窗。灯罩在三块相邻平面上与漆面共边，每侧单色。前杠在灯座下方独立转角，下沿从 260 mm 高度开始内收。尾厢上折线在 909 mm 高度，选装尾翼支脚基面在 993 mm。

[2002 年 330Ci 前斜照](photos/front-330ci-2002.jpg)来自 [Classic.com 年款页](https://www.classic.com/m/bmw/3-series/e46/330ci/year-2002/)（[原图](https://images.classic.com/vehicles/da585a6d121d0c4cddc3751bffbf63e1ed54aa58.jpg?ar=16%3A9&auto=format&fit=crop)）。照片上的格栅颜色和前唇仅供参考。低机位沿用下方 Carsensor 328Ci，核对同代前期双门的平灯眉和下沿两处浅下切。

正、后视中线和地面为 (239,325)、(217,330)，车宽 374、368 px。侧视轮心 x ≈ 204 / 767，地面 y = 325。俯视两杠 x ≈ 13 / 957，中线 y = 211。 侧视按 2725 mm 轴距标定，俯视按 4488 mm 车长和 768 mm 前悬定位。图中侧面只有一扇长门，未移植四门版车顶或后窗。装配网格与 23 处俯视取点的前、中、后段最大半宽差分别为 14.6 / 5.0 / 18.6 mm。

实拍两行按各自全幅轮心、风挡、双肾和灯角拟合透视，修前修后共用机位，之后统一裁切。偏航与俯仰估值依次为 −41.5° / 16.0°、23.2° / −1.1°，对应点的中位投影误差约 12.9 / 2.6 px（首行等比缩至 1000 px 宽，次行按原图）。照片用于检查转角和遮挡，车长、车宽、轴距仍以手册和参数为准。车库卡片使用正交投影，另在两侧对称机位检查远侧灯面和前杠外沿。

## 双门侧窗

[车库正侧与前后斜视对照](checks/model-window.png) · [两款车与原厂线稿叠图](../BMW-E46-330Ci/checks/e46-window-overlay.png) · [公开模型测量对照](../BMW-E46-330Ci/checks/e46-window-measurements.png)

两车共用一片式侧窗。按原厂侧视图的轮心距标定，保持车顶最高点 1369 mm。窗下沿前端为 899 mm，向后升至 950 mm，再沿 C 柱回折。后视镜底座随窗台下移。尾厢盖在尾翼支脚处保持原安装平面。

下表比较侧窗正投影的竖向净高。测点从前后轴中点向车尾量取，单位均为 mm。用各模型前后轮中心将轴距等比归一到 2725 mm，在对应的纵向位置取侧窗三角形与竖直平面的交线，以最高和最低点之差计量。前期参考取前后侧窗玻璃，后期参考取前后侧窗及其边缘。公开模型的车高、窗框材料划分与游戏有差异，取点以两款 BMW 双门手册的轮廓为准。

| 侧窗投影 | 后移 350 | 后移 950 | 后移 1250 |
| --- | ---: | ---: | ---: |
| [Cartoon 的 2000 BMW 320Ci Coupe](https://3dwarehouse.sketchup.com/model/6ba97653-715f-470d-8053-93c515dcebef/2000-BMW-320Ci-Coupe) | 398 | 334 | 195 |
| [David X. 的 BMW 330ci M Sport](https://3dwarehouse.sketchup.com/model/1313c20c-05ff-47ae-b022-fd37ff68029e/BMW-330ci-M-Sport) | 375 | 311 | 184 |
| 两款游戏模型调整前 | 301 | 217 | 63 |
| 两款游戏模型调整后 | 380 | 317 | 180 |

两份 3D Warehouse 模型仅用于测量。游戏保留独立构建的连续侧窗，未导入参考网格或材质。每侧将玻璃中间的两个凸起控制点合并为一个，留出一个点刻画后侧窗回折。车身三角面总数不变。

## 机盖横截面

取前轴前方 187.5 mm（Z = 1550 mm）的车身上表面，从车身中线向两侧各量 740 mm。上一版下降约 20.7 mm，本版下降约 91.5 mm，参考网格下降约 87 mm。另在 Z = 1400 和 1700 mm 检查这个落差。机盖折线沿双肾外侧向后展开，翼子板在轮拱上方逐渐降低。前杠上沿在 526 mm 高处起折，至 481 mm 处最突出。

横截面参考 [Merc_TV 的 BMW 3 Series Cabriolet MK2 (E46/2C) 2004–2006](https://sketchfab.com/3d-models/bmw-3-series-cabriolet-mk2-e462c-2004-2006-a3a297798c784c289b4c4a6b7a32e8e2)（原署名 szymonpasterczyk734，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。测量使用 [litedash 第 26 号议题](https://github.com/IrvingGuerra/litedash/issues/26)中公开的修改版，按 2725 mm 轴距定标。该版改动过车顶、车轮和前杠外饰，只比较机盖和翼子板的相对高度。双门车身尺寸、灯罩及前杠另按手册和实拍取形。游戏及 Blender 场景均未导入第三方网格或贴图。

## 整车联合复核

[同期 E46 双门照片](https://www.carsensor.net/catalog/bmw/3_series_coupe/F002/)用于核对平灯眉和双弧下沿。[328Ci 后斜实拍](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S013/BM_S013_F002_M004_2_L.jpg)用于核对同代双门的厢盖和尾灯内阶。

前悬 / 后悬为 768 / 995 mm。该次复核的车身为 548 面，轮组另计。前、中、后三段的最大半宽偏差为 14.6 / 5.0 / 18.6 mm。单侧容差为 20 mm。

[23 个截面与风挡取点](../Honda-Accord-CL7-Euro-R/README.md#联合复核取点) · [俯视对照](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-swift-plan.png) · [三视叠图](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-overlay.png) · [灯组正侧视放大](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-lamps.png) · [车尾局部](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-tail.png) · [三厢车尾俯视对比](checks/e46-e82-cl7-plan.png)

## 图源

- [source-2002-p133.png](source-2002-p133.png) · 1788 × 1263 px · [出处](https://www.bmwsections.com/docs/d.php?file=2002_3_series_coupe) · 正视 · 侧视 · 后视
- [source-coupe-2004.gif](source-coupe-2004.gif) · 1450 × 779 px · [出处](https://carblueprints.info/eng/prints/bmw/bmw-3-series-coupe-2004) · 俯视
- [source-coupe-early.gif](source-coupe-early.gif) · 2500 × 1328 px · [出处](https://carblueprints.info/eng/prints/bmw/bmw-3-coupe-e46)

[返回车型索引](../README.md)

## 相关资料

- [实车照片](photos/)（3 份）
- [旧版多车对照及本次投影](checks/)

- [车头](photos/front-three-quarter-328ci.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S013/BM_S013_F002_M004_1_L.jpg)）
- [车尾](photos/rear-three-quarter-328ci.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S013/BM_S013_F002_M004_2_L.jpg)）
- 实拍为同代 328Ci，仅核对前期双门共用轮廓。
- [手册与建模文件](docs/)

## 尺寸与轮组依据

[BMW 330Ci E46 2002 5MT](https://www.auto-data.net/en/bmw-3-series-coupe-e46-330ci-231hp-10003)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1471 / 1483 | 225/45 R17 · 225/45 R17 | 8J / 8J
