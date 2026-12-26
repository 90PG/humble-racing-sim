# BMW 135i E82 双门

游戏编号 `e82135i`。2007 年欧规 135i，N54B30 双涡轮直六、六速手动、后轮驱动。车长 4360 mm，车宽 1748 mm，车高 1408 mm，轴距 2660 mm，含后视镜宽 1934 mm。前后悬 751 / 949 mm。

[当前整车](checks/model-current.png) · [车尾切角](checks/model-tail.png) · [车头切角](checks/model-nose.png) · [上次改款对照](checks/model-comparison.png) · [车窗反射对照](../BMW-E87-120i/checks/model-glass.png) · [与 120i E87 对照](checks/model-e82-e87.png) · [Blender 场景](docs/E82.blend) · [建模脚本](docs/model.py) · [车型索引](../README.md)

## 线稿与实车

[2008 年美规 BMW 1 Series Coupé 手册第 21 页](https://www.auto-brochures.com/makes/BMW/1%20Series/BMW_US%201SeriesCoupe_2008.pdf#page=21) · [本地手册](docs/BMW-1-Coupe-2008.pdf#page=21) · [完整原页](source-2008-p21.png) · [2007 年欧规 135i 6MT 参数](https://www.auto-data.net/en/bmw-1-series-coupe-e82-135i-306hp-9839)

尺寸图为 128i 与 135i 共用。侧面有一只门把手和一条长车门后缝，后侧窗下方没有后门开口。其余视图与该页双门车对应。车高按图中 135i 的 55.4 英寸标注及欧规车型参数取 1408 mm。前后轮距 1470 / 1497 mm，前轮 215/40 R18、7.5J，后轮 245/35 R18、8.5J。

原页 2800 × 1600 px。各图单独等比换算，正后视按不含后视镜的车宽和地面校准，检查左右轮胎接地、车顶和后视镜的投影。侧视、俯视均车头向左。裁切框按左、上、右、下排列，右下端不含在框内。

视图 | 原页取图范围（px） | 分图基准（px）
--- | --- | ---
[正视](front.png) | 74, 53, 921, 615 | 中线 x = 389.5，地面 y = 554，车宽 632 px
[侧视](side.png) | 1180, 58, 2780, 619 | 两轮心 x ≈ 313.5 / 1232.5，地面 y = 556，轴距 919 px
[后视](rear.png) | 62, 1010, 859, 1600 | 中线 x = 402，地面 y = 575，车宽 640 px
[俯视](top.png) | 从 (1200, 986) 取宽 1580 px 的上半幅，沿中线镜像 | 中线 y = 361，前后杠 x ≈ 58 / 1540，车长 1482 px

侧视中点 x = 773，按悬长反推杠端约为 x = 54 / 1560。俯视从前杠向后量 2081 mm 定两轴中点。镜像仅用于车身外形。按 Carsensor 的前期 135i [前斜照](photos/front-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S032/BM_S032_F001_M001_1_L.jpg)）核对三段进气口和灯角，用[后斜照](photos/rear-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S032/BM_S032_F001_M001_2_L.jpg)）核对后窗、短厢盖、尾灯内阶和后杠下沿。日规牌照和透视照片不参与尺寸标定。

## 从灯角到翼子板

与 [E87 五门](../BMW-E87-120i/README.md) 共用机盖、前翼子板、灯座和前风挡。按外罩和漆面的交界选线，旧模型止于灯内分隔线，外角只到 Z = 1775 mm。现模型灯尖位于 (±805, 709, 1624) mm。翼子板上方的折点沿车头方向前移 59 mm，落在前轮拱上方的 Z = 1484 mm 处。灯眉、灯罩外侧和翼子板共面，保险杠单独切角。机盖中线以 Z = 1450、1840 mm 处的两个折点分成三段，双肾之间保留车漆。135i 前杠的两条斜向分隔带将中央进气口和两侧开口分开。前唇从离地 252 mm 处折向前方，到 223 mm 高处收回。

灯罩 | 离地高度（mm） | 距中线横向范围（mm） | 距轴中点纵向范围（mm）
--- | ---: | ---: | ---:
前灯 | 620 | 365–750 | 1766–1960
前灯 | 660 | 365–777 | 1696–1960
前灯 | 700 | 384–794 | 1635–1954
前灯 | 720 | 393–774 | 1641–1945
尾灯 | 803 | 445–750 | 1870–2180

双门车独立取点的部位包括车顶、连续侧窗、C 柱、后风挡及三厢车尾。后风挡下缘中央 Z = −1795 mm，距中线 400 mm 处 Z = −1733 mm。前挡和后挡各在中段取中线及左右两点，侧窗每侧一片。按每块玻璃的实际顶点拟合二次曲面，导出玻璃法线。窗框、车顶和 C 柱各折面保持独立着色。

[车窗反射对照](../BMW-E87-120i/checks/model-glass.png)比较本轮调整前后的玻璃。按[车窗测试](../../../tests/vehicle-windows.test.mjs)的纵向区间，测量玻璃中点比两端连线高出的距离。中线上前挡为 14.7 mm、后挡为 23.7 mm，距中线左右各 400 mm 处分别为 15.2、19.6 mm。

后肩从后轮拱延伸到尾灯上方。厢盖外折点从 (±592, 917, −2103) mm 移至 (±669, 1015, −2041) mm。后风挡下缘、厢盖外角与灯座转折线交出的四边形共面。[斜后方对照](checks/model-tail.png)采用相同机位和光照。比较离地 623 和 692 mm 处的后杠突出量，距中线 410、670、780 mm 处依次约为 45、32、17 mm。

## 投影与验收

橙色为尺寸图，蓝色为游戏装配网格的轮廓、材质交界和主要折边。四视图的改前版本为 540 面，本次切角调整前后均为 **498 个三角面**。按[车辆设计规范](../../车辆设计规范.md)的 23 处俯视半宽截面比较，前段、中段、后段最大绝对偏差分别为 9.4、7.4、13.4 mm，平均绝对偏差 4.6 mm。旧版多车合图的相对链接保留在 [checks](checks/)。

视角 | 原模型叠图 | 新模型叠图 | 游戏网格正投影
--- | --- | --- | ---
正视 | [改前](checks/overlay-before-front.png) | [改后](checks/overlay-after-front.png) | [正视模型](checks/model-front.png)
侧视 | [改前](checks/overlay-before-side.png) | [改后](checks/overlay-after-side.png) | [侧视模型](checks/model-side.png)
后视 | [改前](checks/overlay-before-rear.png) | [改后](checks/overlay-after-rear.png) | [后视模型](checks/model-rear.png)
俯视 | [改前](checks/overlay-before-top.png) | [改后](checks/overlay-after-top.png) | [俯视模型](checks/model-top.png)

游戏车身包括车漆、窗框和车顶 282 面，内衬与底板等 74 面，玻璃 48 面，前后灯 32 面，镜壳与镜面 8 面，格栅、饰件和牌照 54 面。共 12 个材质组，逐面复核导出误差小于 0.001 mm。镜座计入深色件，车轮单独装配。

最大胎宽与半径组合按前轮 27 个转向位置扫掠，降低 0 / 20 / 40 mm 时，前轮最小间隙依次为 28.9 / 20.8 / 12.7 mm，后轮为 48.1 / 37.1 / 23.7 mm。另查车库缩略图、移动光源、左右后斜视、玻璃反光和灯面遮挡。见[车身测试](../../../tests/vehicle-dimensions.test.mjs)和[车窗测试](../../../tests/vehicle-windows.test.mjs)。

## 整车联合复核

[同代双门照片](https://www.carsensor.net/catalog/bmw/1_series_coupe/F001/)用于核对平直灯眉。手册第 21 页标出前后悬与轴距，俯视半图沿中线镜像。后斜视核对短厢盖和内收下沿。下列合图保留整车复核时的版本，后续灯角调整见本页单车对照。

前悬 / 后悬为 751 / 949 mm。该次复核的车身为 498 面，轮组另计。前、中、后三段的最大半宽偏差为 9.4 / 7.4 / 13.4 mm。单侧容差为 20 mm。

[23 个截面与风挡取点](../Honda-Accord-CL7-Euro-R/README.md#联合复核取点) · [俯视对照](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-swift-plan.png) · [三视叠图](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-overlay.png) · [灯组正侧视放大](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-lamps.png) · [车尾局部](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-tail.png) · [三厢车尾俯视对比](../BMW-E46-330Ci/checks/e46-e82-cl7-plan.png)

## 重建

Blender 场景内嵌四张分图。脚本与 E87 共用，按调用路径选车型。从项目根目录用 Blender 5.0.1 执行以下命令，比较生成的[游戏网格](../../../src/js/simulation/vehicle-dynamics/e82-mesh.mjs)。

```sh
out="$(mktemp -d)"
blender -b --factory-startup --python-exit-code 1 -P reference/blueprints/BMW-E82-135i/docs/model.py -- "$out"
cmp "$out/e82-mesh.mjs" src/js/simulation/vehicle-dynamics/e82-mesh.mjs
```
