# Toyota Chaser Tourer V JZX100

1998 年 8 月日规 5MT，四门三厢，游戏编号 `tour01`。原厂装配 **800 个三角面**，其中车壳 748 面，带制动灯的可拆尾翼 52 面。轮组另计。

[同代三款与游戏模型](checks/model-trims.png) · [同一台 Tourer V 四角度](checks/model-tourer.png) · [Tourer V 前斜实车与模型](checks/model-pair.png) · [车库前斜](checks/model-garage-front.png) · [车库后斜](checks/model-garage.png) · [六角度装配](checks/model-views.png)

**[打开 43 个视图的叠图对照](checks/model-overlay.html)** · [逐点测量](docs/measurements.csv) · [机位与取样坐标](docs/calibration.json)

- **共用车身**　用 2.5 Avante、2.5 Avante G 和 2.5 Tourer S 的[正侧实拍](checks/model-shared.png)和[型录前后斜照](checks/model-catalog.png)交叉检查机盖、灯罩外形、风挡、侧窗、车顶和后挡落点。各图中的模型都装 Tourer V 的轮组、包围和尾翼，这些部件排除在跨版本读数之外。
- **Tourer V**　按实车调整[前后杠转角、进气口和下沿](checks/model-bumper.png)、[灯罩与中网](checks/model-fascia.png)、[风挡、侧窗和镜壳](checks/model-glass.png)。[原厂尾翼](checks/model-wing.png)与上版几何相同，保留[装拆功能](checks/model-mounts.png)。
- **尺寸图**　[四处放大](checks/model-corners.png)和[四视叠图](checks/model-overlay.png)使用同一套标定。另保留[两张侧图按同一轴距对比](checks/model-scale.png)和[1996 年线稿](checks/model-overlay-1996.png)。

叠图默认打开 Avante G 正面。“原图对模型”用滑杆直接比较左侧底图与右侧实色模型。“两版对比”在同一底图上滑动查看上版和本次，可选轮廓线或游戏车身，调透明度、放大并显示取样点。上版为提交 `0731480` 的 800 面装配。仅有两个尾翼特写沿用更早的 44 面翼作对照，CSV 中记为 `pre-wing-fix`。两版共用底图、比例、相机和裁框。门线、把手、B 柱、灯芯和分色来自照片或线稿。

## Tourer V 原厂尾翼

[丰田配置表](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001331/)将后扰流板列为标配。[1998 年日规型录第 16 页](https://autocatalogarchive.com/wp-content/uploads/2019/05/Toyota-Chaser-1998-JPN.pdf#page=16)给出带 LED 高位制动灯的尾翼特写。第 19 页脚注 5 说明可选取消尾翼，此时高位制动灯移至车内。游戏的拆翼选项只拆下翼和灯，不模拟另一套车内灯。

修翼前的 44 面尾翼由平板和两块独立支座组成。上版和本次沿用同一套 52 面尾翼。翼面中央略高，两端连续下弯并向前收进厢盖。横向弧度、开口和灯条主要参照型录第 16 页，翼端与厢盖的关系同时参考第 3 页。[标为 JZX100 Tourer V 的拆车件照片](https://jp.mercari.com/shops/product/2JWB5b4qKPCau2msFqhF57)用于判断俯视弯曲方向和安装脚形状。模型翼展 1354 mm，翼顶离地 1085 mm。两侧安装面随厢盖倾斜，中央单色红灯与翼面共边，随制动点亮。这些是模型尺寸，实物没有逐点实测数据。

两张局部图沿用下文整车机位，均从原分图截取 380 × 135 px。前斜左上角为 (2340, 211)，后斜为 (1016, 111)。每个横坐标取翼面上缘，能看清开口时再取下缘。表内偏差按原分图像素计算，不使用放大后的显示尺寸。

角度 | 取样点 | 修翼前均值 | 本次均值 | 本次最大值
--- | ---: | ---: | ---: | ---:
[前斜](checks/model-overlay.html#wing-tour-front) | 18 | 11.8 | 6.2 | 12.8
[后斜](checks/model-overlay.html#wing-rear-tourer) | 22 | 5.1 | 3.7 | 8.4

前斜在靠近 C 柱的 x = 2430 px 处，翼面上缘仍偏低 12.8 px。后斜在 x = 1160 px 处，开口上沿偏高 8.4 px。两张照片都有透视，结果也受机位估计、扫描和读点误差影响。

## 尺寸和资料

[丰田 Tourer V 5MT 规格](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001331/) · [轮胎规格](https://www.goo-net-exchange.com/catalog/TOYOTA__CHASER/1001331/) · [轮组配置](wheels.json)

长 × 宽 × 高（mm） | 轴距（mm） | 前后轮距（mm） | 前轮 | 后轮
--- | ---: | --- | --- | ---
4715 × 1755 × 1400 | 2730 | 1485 / 1490 | 205/55 R16 · 6.5J | 225/50 R16 · 7.5J

- [丰田 1998 年日本型录](https://autocatalogarchive.com/wp-content/uploads/2019/05/Toyota-Chaser-1998-JPN.pdf)的[完整存档](source-chaser-1998.pdf)共 23 页。以下页码为 PDF 页序。第 21 页的[正视](front.png)、[侧视](side.png)、[后视](rear.png)、[俯视](top.png)标注为 3.0 Avante G。该[同代四门车身 JZX101](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001273/)与 Tourer V 的长宽高和轴距一致，用来核对机盖、座舱、轮拱和主要外缘。图中后轮距 1495 mm，车上按 Tourer V 的 1490 mm 装配。该尺寸图未画尾翼，叠图保留两版模型的尾翼，车身取点则单独排除尾翼。格栅、包围、灯角与尾翼按改款 Tourer V 实车核对。
- 第 3 页[前斜](photos/front-three-quarter-tourer-v.png)和第 16 页左上[后斜](photos/rear-three-quarter-tourer-v.png)均标为 2.5 Tourer V，同侧能辨认前后门及各自把手。第 3 页保留纸张装订线。另用 [Car Sensor 1998 年改款图](https://ccsrpcma.carsensor.net/CSphoto/cat/TO/S102/TO_S102_F003_M003_1_L.jpg)的[白底前斜](photos/front-three-quarter.jpg)交叉核对。另取 [1999 Tourer V BF74927](https://www.beforward.jp/toyota/chaser/bf74927/id/69018/) 的正前、前斜、侧面和正后照片，轮圈已改装，仅核对车身。[AE-Trading 的 1999 Tourer V](https://ae-t.jp/used-cars-for-sale-587/) 另装前唇，仅取灯罩和中网。
- 同期的 [2.5 Tourer S](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001365/)、[2.5 Avante](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001270/) 和 [2.5 Avante G](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001271/) 均为 JZX100。型录第 16 页取 Tourer S 前斜，第 17 页取 Avante 前斜和 Avante G 后斜。另取 [Avante G BF90859](https://www.beforward.jp/toyota/chaser/bf90859/id/85135/) 的正面和侧面、Tourer S 的[正面 BF84227](https://www.beforward.jp/toyota/chaser/bf84227/id/78330/)和[侧面 BF807529](https://sp.beforward.jp/toyota/chaser/bf807529/id/940477/)。共用车身只按可见外缘交叉校对，灯具内部、格栅和附件可能随配置变化。
- 旧的 [1996 年线稿](https://drawingdatabase.com/toyota-chaser-1996/)保留[原 GIF](source-chaser-1996.gif)与[四张原分图](auxiliary/1996/)。侧图以轮心 917 和 3405 px 定轴距，地面 1307 px，车顶约 104 px，换算车高约 1320 mm。按车宽标定，正、后视的车高分别约 1318、1296 mm。三个方向相互矛盾，且均低于标称 1400 mm。原图沿用旧版标定以便回看，车顶完整留在画框内，**保留真实错位**。这组线稿不参与原厂尺寸图的误差统计。[上次隐藏尾翼的截图原件](checks/model-1996-body-only.png)中，左侧蓝线是早期车身，右侧红线是修翼前车身。该图仅供回查车壳偏差。
- 另查了 [Outlines 1998–2001 图纸](https://getoutlines.com/vector-drawings/10651/1998-2001-toyota-chaser-drawings)和 [CarGeometry 车身修复尺寸](https://cargeometry.org/toyota/2227-toyota-chaser-x100-19962001-rh-japanese-market-body-dimensions.html)。前者公开预览分辨率有限，后者的样图主要标出车体定位孔，均未用作灯罩和外覆盖件的测量底图。

### 分图和投影

分图均直接裁自原页，未镜像、去装订线或局部拉伸。按 PyMuPDF 左上角坐标，前斜裁框为 (86, 345, 1090, 770)，后斜为 (29, 36, 576, 211)，另三张 2.5 车型的裁框分别为 (29, 440, 576, 621)、(611, 36, 1160, 217)、(29, 441, 576, 622)。这五张均按 2.77778 倍渲染。第 21 页以 (414, 583) 为起点，放大 7 倍后，侧、俯、正、后裁框依次为 (132, 548, 989, 959)、(172, 135, 991, 540)、(110, 960, 575, 1288)、(615, 960, 1030, 1288)。原稿扫描精度有限，放大只方便读数。

[标定与取样坐标](docs/calibration.json)按各自分图左上角为零点。游戏和 Blender 的尺寸原点为前后轴中点在地面的投影。游戏坐标 +Z 朝前，+Y 朝上。每个视图只用一个等比系数，同一视图两版共用原点和比例。正、后视的左右方向相反。

视图 | 图上原点（px） | px/m | 定标
--- | --- | ---: | ---
侧 | (437.1, 303.6) | 144.689 | 前后轮心横坐标 239.6 和 634.6，轴距 2730 mm，地面取两轮接地点
俯 | (382.582, 243.3) | 144.857 | 全长约 683 px，前端横坐标 61，车头至轴中点 2220 mm
正 | (230.5, 236.4) | 141.311 | 不含镜壳，宽约 248 px，按车身中线和地面定位
后 | (213, 237.6) | 142.450 | 不含镜壳，宽约 250 px，按车身中线和地面定位

侧图按轮心定标，前后端读数约为 111 和 800.5 px。用标称车长约束总长后，估计前后悬约为 864 / 1121 mm。[1999 年 JAF JS-020 认证资料第 2 页](https://www.supertouring.tv/_files/ugd/133226_a208f6f98e5e4d69a588f545494e7493.pdf#page=2)给出 845 / 1130 mm，其轴距 2740 mm，车宽 1760 mm，仅作独立参考。综合侧图和实车前后斜投影，取 **855 / 1130 mm**，与上版一致。两轴仍在 ±1365 mm。

## 轮廓和测量结果

[测量脚本](docs/measure.mjs)对游戏实装网格逐三角形求截线。四视外缘取钣金、灯、车顶、窗框、玻璃的投影，轮组、后视镜、底板、格栅贴面和尾翼单独处理。侧面下沿取车漆终止处，轮拱取轴心正上方的开口。侧窗上下缘和两块风挡单独从连通的玻璃面取点。下表是固定点的绝对偏差，单位 mm，表示按图换算的距离。线宽、扫描变形、版本差异和人工读点都会影响结果。

部位 | 点数 | 上版均值 | 本次均值 | 本次最大值
--- | ---: | ---: | ---: | ---:
侧面上缘 | 21 | 9.5 | 9.9 | 20.1
前后杠及门槛车漆下沿 | 10 | 11.9 | 9.4 | 16.2
前后轮拱顶 | 2 | 3.6 | 7.6 | 13.8
侧窗上下缘 | 14 | 4.6 | 7.7 | 16.2
俯视两侧 | 26 | 11.9 | 11.5 | 35.4
俯视前后风挡四条边 | 20 | 6.3 | 7.2 | 18.7
正视两侧 | 22 | 14.1 | 12.9 | 54.6
后视两侧 | 20 | 11.9 | 8.9 | 49.7
正视车顶高度 | 7 | 19.2 | 18.2 | 29.5
后视车顶高度 | 8 | 3.6 | 4.8 | 12.2
两端镜壳外缘 | 4 | 3.5 | 3.5 | 6.8
[侧视车头和前杠](checks/model-overlay.html#side-nose) | 19 | 31.1 | 23.9 | 41.7
[俯视车头包角](checks/model-overlay.html#top-nose) | 17 | 19.0 | 12.3 | 28.9
[正视灯罩、中网和雾灯口](checks/model-overlay.html#front-lights) | 28 | 25.2 | 16.0 | 49.4
[后视尾灯](checks/model-overlay.html#rear-lights) | 18 | 18.0 | 12.8 | 28.5

正视图 y = 40 px 处，车顶左缘原图为 158.5 px，模型为 166.22 px，横向偏内约 54.6 mm。该点接近车顶切线，同图沿竖直方向测量的车顶高度最大差 29.5 mm。正面灯罩外侧 x = 118 px 处，上缘仍比 3.0 Avante G 线稿低约 7 px，折合 49.4 mm。Tourer V 前斜照的近侧灯罩上缘反而偏高，因此没有按这张线稿单独抬高整组大灯。

### 实车照片

用近侧前后轮面中心和可见直径、接地点、前后杠、车顶及玻璃转折估算透视。参考点为 (0, 0.7, −0.175) m。两版共用相机、原厂车漆、光照及轮组，照片比较均带原厂尾翼。表中方向从车头向侧面转，俯角向下为正，焦距以分图像素表示。

底图 | 方向 / 俯角 / 滚转 | 距离 | 焦距 | 参考点投影（px）
--- | --- | ---: | ---: | ---
第 3 页，2790 × 1181 | 47.05° / 1.61° / 0.29° | 9.31 m | 5587 px | (1556.7, 477.2)
第 16 页，1521 × 487 | 133.46° / −0.50° / 1.21° | 18.29 m | 5222 px | (731.1, 251.6)
白底前斜，640 × 480 | 46.43° / 3.99° / 0.64° | 9.31 m | 1318 px | (353.9, 231.9)

[前后斜实车与两版模型](checks/model-frame.png) · [三张实车叠图](checks/model-photo-overlay.png) · [灯角与保险杠放大](checks/model-zoom.png) · [左右后斜换光](checks/model-rear-light.png)

以下数字为平均绝对偏差，单位为各自原图的像素，箭头左侧为上版。上缘含尾翼。灯罩只量外接框的四边，门槛取近侧漆面与深色下折面的交界。

底图 | 上缘 | 近侧灯罩 | 门槛
--- | ---: | ---: | ---:
第 3 页 | 9.7 → 9.0（14 点） | 1.9 → 2.5 | 2.1 → 2.0（5 点）
第 16 页 | 5.4 → 4.9（13 点） | 3.0 → 2.0 | 0.4 → 0.4（4 点）
白底前斜 | 3.2 → 3.7（14 点） | 1.1 → 0.7 | 0.7 → 0.6（6 点）

### 同代车身与 Tourer V 局部

共 15 张照片。BF74927 的[正前](checks/model-overlay.html#full-bf-front)、[前斜](checks/model-overlay.html#full-bf-quarter)、[侧面](checks/model-overlay.html#full-bf-side)和[正后](checks/model-overlay.html#full-bf-tail)可整张查看，整车和局部沿用相同取样点，不重复计数。新增 12 张的来源、裁框或文件地址以及机位见 `calibration.json` 的 `extraPhotos`。每组 `pose` 依次为方向角、俯角、距离、焦距、参考点横纵坐标和滚转角。先估算整车机位，再在同一投影上截取局部。取样点按原图可见边缘人工读取，阴影和遮挡处有不确定性。不同照片的分辨率、透视不同，像素误差只在同一行内比较。

**其他 2.5 车型，单位 px**

部位 | 点数 | 上版均值 | 本次均值 | 本次最大值
--- | ---: | ---: | ---: | ---:
[Avante G 侧面与窗线](checks/model-overlay.html#av-side) | 38 | 3.7 | 3.9 | 8.4
[Tourer S 侧面与窗线](checks/model-overlay.html#s-side) | 38 | 2.8 | 3.1 | 7.7
[Avante G 正面、前挡和灯罩](checks/model-overlay.html#av-front) | 58 | 6.8 | 5.2 | 11.7
[Tourer S 正面、前挡和灯罩](checks/model-overlay.html#s-front) | 52 | 6.0 | 4.3 | 8.9
[第 16 页 Tourer S 前斜](checks/model-overlay.html#s-catalog) | 36 | 8.7 | 7.9 | 18.5
[第 17 页 Avante 前斜](checks/model-overlay.html#av-catalog) | 36 | 7.4 | 6.6 | 15.9
[第 17 页 Avante G 后斜](checks/model-overlay.html#avg-catalog) | 45 | 6.9 | 6.7 | 16.3

**Tourer V，单位 px**

部位 | 点数 | 上版均值 | 本次均值 | 本次最大值
--- | ---: | ---: | ---: | ---:
[第 3 页前挡与 A 柱](checks/model-overlay.html#tour-glass) | 18 | 15.3 | 5.8 | 12.9
[第 3 页侧窗](checks/model-overlay.html#tour-side-glass) | 26 | 11.0 | 8.3 | 16.4
[第 16 页侧窗与后挡](checks/model-overlay.html#tour-back-glass) | 34 | 7.3 | 6.5 | 14.0
[第 3 页近侧镜壳](checks/model-overlay.html#tour-mirror) | 11 | 23.5 | 2.7 | 6.2
[第 3 页前灯包角](checks/model-overlay.html#tour-head) | 24 | 4.9 | 4.6 | 10.9
[AE-Trading 灯罩与中网](checks/model-overlay.html#ae-nose) | 38 | 8.5 | 4.2 | 11.8
[BF74927 正前灯罩、中网、开口与杠底](checks/model-overlay.html#bf-front) | 63 | 5.5 | 3.9 | 13.8
[BF74927 高位前斜车头和上缘](checks/model-overlay.html#bf-quarter) | 48 | 4.9 | 3.8 | 13.0
[第 3 页前杠转角与雾灯口](checks/model-overlay.html#tour-bumper) | 20 | 11.7 | 4.4 | 21.2
[第 3 页两道进气口与下唇](checks/model-overlay.html#tour-slots) | 43 | 24.1 | 11.3 | 32.8
[第 16 页尾灯包角](checks/model-overlay.html#tour-tail) | 20 | 3.3 | 2.0 | 7.9
[BF74927 正后两侧尾灯](checks/model-overlay.html#bf-tail) | 26 | 2.5 | 2.3 | 5.5
[BF74927 正后杠角与下缘](checks/model-overlay.html#bf-bumper) | 23 | 3.2 | 3.1 | 6.4
[第 16 页后杠侧缘与下沿](checks/model-overlay.html#tour-rear-bumper) | 19 | 11.8 | 11.8 | 24.8
[BF74927 前后悬](checks/model-overlay.html#bf-side) | 20 | 4.3 | 5.0 | 9.0

第 3 页 x = 173 px 的远侧下进气口下缘仍偏低 32.8 px。第 16 页 x = 1352 px 处的后杠下缘偏低 24.8 px。两张侧面实拍的上缘与窗线、BF74927 的前后悬、尺寸图的侧窗和轮拱顶均值较上版增加。保留这些差异以便后续复核。以上取样只描述选定边界的投影，无法证明整块曲面吻合。

## 建模和复核

按照 DB8 的折面粒度重建，沿用标准档的简化规则，本车按指定的 800 面预算保留机盖和车顶折角、前后杠回折、灯面包角、轮拱内衬及有厚度的低翼。机盖前缘在中网上方分段下卷，两侧隆起从中网上角向后延伸，逐渐融入前挡下缘。车侧肩线在轮拱上方转折，轮拱外缘向门板过渡，门板下部经一道前低后高的窄折面向门槛内收。前杠包角与灯面分别转折，前挡上角与顶边也分开处理。前轮拱顶 678 mm，后轮拱顶 680 mm。侧面在 320 mm 高处转入深色门槛，222 mm 高处向内收至中央底板。风挡下缘中点距轴中点向前 1008 mm，后窗下缘中点向后 1860 mm。每侧用一片连续玻璃，省去门线、把手、分隔柱和防擦条。每个灯罩与钣金共边，前白后红，保持单色。

[建模脚本](model.py) · [独立 Blender 工程](docs/JZX100.blend) · [截面取点，mm](docs/JZX100-meta.json) · [唯一游戏网格](../../../src/js/simulation/vehicle-dynamics/jzx100-mesh.mjs)

用项目的 `tools/blender-bg.py` 在独立目录执行当前车型脚本，检查闭合、面向、退化面、共面性与相交。核对四向投影和实车照后，同步工程、取点和网格，再从游戏装配重新计数和出图。车漆 377、底板及深色件 108、车顶 30、窗框 62、玻璃 53、镜壳 26、镜面 8、前灯 24、尾灯 18、格栅和开口 34、牌照 8、原厂翼面 50、高位制动灯 2。拆翼后 748 面。

从项目根目录执行下列命令可复核本车。[整车测试](../../../tests/vehicle-dimensions.test.mjs)检查装配、灯具和轮廓。[局部测试](../../../tests/vehicle-chaser.test.mjs)检查 26 组共 818 个取样点的数量、平均绝对偏差和单点上限。第一条命令复算 CSV 的全部 1080 个读数。第二条生成图片时需要能从 Node 载入 Playwright 和 Chromium，以及本地参考图和归档的对照轮廓与车身投影。历史版本只留二维投影和取点，游戏中只有当前网格。整车视图会检查画框余量，局部特写使用固定裁框。

```sh
MEASURE_ONLY=1 node reference/blueprints/Toyota-Chaser-JZX100/docs/checks.mjs
node reference/blueprints/Toyota-Chaser-JZX100/docs/checks.mjs
node --test --test-name-pattern JZX100 tests/vehicle-dimensions.test.mjs tests/vehicle-chaser.test.mjs
```

[早期 478 面](checks/model-478.png) · [早期 499 面](checks/model-499.png) · [返回车型索引](../README.md)
