# Toyota Chaser Tourer V JZX100

1998 年 8 月日规 5MT，四门三厢，游戏编号 `tour01`。原厂装配 **800 个三角面**，其中车壳 748 面，带制动灯的可拆尾翼 52 面。轮组另计。

[实车、上版与本次同机位对比](checks/model-revision.png) · [同车八个角度](checks/model-eight-angles.png) · [新增 19 张实车照](checks/model-references.png) · [风挡换光对照](checks/model-windscreens.png) · [六角度装配](checks/model-views.png)

**[打开 58 个视图的叠图对照](checks/model-overlay.html)** · [逐点测量](docs/measurements.csv) · [机位与取样坐标](docs/calibration.json)

- **这次怎么看**　先看白车的[低机位正前](checks/model-overlay.html#jc-front)，核对两道进气口和雾灯。再看深色车的[左前斜](checks/model-overlay.html#green-fl)，留意机盖筋线接入翼子板的位置。用[左侧](checks/model-overlay.html#jc-left)核对四门比例和轮拱，用[右后斜](checks/model-overlay.html#bf-rr)及[正后](checks/model-overlay.html#jc-rear)看牌照凹槽、后杠下折和右侧排气。
- **原有实车对照**　[同代三款](checks/model-trims.png) · [同一台 Tourer V 四个角度](checks/model-tourer.png) · [Tourer V 前斜](checks/model-pair.png)
- **共用车身**　用 2.5 Avante、2.5 Avante G 和 2.5 Tourer S 的[正侧实拍](checks/model-shared.png)和[型录前后斜照](checks/model-catalog.png)交叉检查机盖、灯罩外形、风挡、侧窗、车顶和后挡落点。各图中的模型都装 Tourer V 的轮组、包围和尾翼，这些部件排除在跨版本读数之外。
- **Tourer V**　按实车调整[前后杠转角、进气口和下沿](checks/model-bumper.png)、[灯罩与中网](checks/model-fascia.png)、[风挡、侧窗和镜壳](checks/model-glass.png)。[原厂尾翼](checks/model-wing.png)与上版几何相同，保留[装拆功能](checks/model-mounts.png)。
- **尺寸图**　[四处放大](checks/model-corners.png)和[四视叠图](checks/model-overlay.png)使用同一套标定。另保留[两张侧图按同一轴距对比](checks/model-scale.png)和[1996 年线稿](checks/model-overlay-1996.png)。

叠图默认打开 Japanese Classics 6891 正前。选“原图对模型”左右拖动查看底图与实色模型，选“两版对比”在同一底图上比较两版轮廓线或游戏车身。可调透明度、放大并显示取样点。上版为提交 `7127ad09` 的 800 面装配。仅两个尾翼特写沿用更早的 44 面翼作对照，CSV 记作 `pre-wing-fix`。两版共用底图、比例、机位和裁框。把手下缘已在车身上建模，门缝、B 柱、灯芯和灯内分色来自底图。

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
- 第 3 页[前斜](photos/front-three-quarter-tourer-v.png)和第 16 页左上[后斜](photos/rear-three-quarter-tourer-v.png)均标为 2.5 Tourer V，同侧能辨认前后门及各自把手。第 3 页保留纸张装订线。另用 [Car Sensor 1998 年改款图](https://ccsrpcma.carsensor.net/CSphoto/cat/TO/S102/TO_S102_F003_M003_1_L.jpg)的[白底前斜](photos/front-three-quarter.jpg)交叉核对。[AE-Trading 的 1999 Tourer V](https://ae-t.jp/used-cars-for-sale-587/) 另装前唇，仅取灯罩和中网。
- 同期的 [2.5 Tourer S](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001365/)、[2.5 Avante](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001270/) 和 [2.5 Avante G](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001271/) 均为 JZX100。型录第 16 页取 Tourer S 前斜，第 17 页取 Avante 前斜和 Avante G 后斜。另取 [Avante G BF90859](https://www.beforward.jp/toyota/chaser/bf90859/id/85135/) 的正面和侧面、Tourer S 的[正面 BF84227](https://www.beforward.jp/toyota/chaser/bf84227/id/78330/)和[侧面 BF807529](https://sp.beforward.jp/toyota/chaser/bf807529/id/940477/)。共用车身只按可见外缘交叉校对，灯具内部、格栅和附件可能随配置变化。
- 旧的 [1996 年线稿](https://drawingdatabase.com/toyota-chaser-1996/)保留[原 GIF](source-chaser-1996.gif)与[四张原分图](auxiliary/1996/)。侧图以轮心 917 和 3405 px 定轴距，地面 1307 px，车顶约 104 px，换算车高约 1320 mm。按车宽标定，正、后视的车高分别约 1318、1296 mm。三个方向相互矛盾，且均低于标称 1400 mm。原图沿用旧版标定以便回看，车顶完整留在画框内，**保留真实错位**。这组线稿不参与原厂尺寸图的误差统计。[上次隐藏尾翼的截图原件](checks/model-1996-body-only.png)中，左侧蓝线是早期车身，右侧红线是修翼前车身。该图仅供回查车壳偏差。
- 另查了 [Outlines 1998–2001 图纸](https://getoutlines.com/vector-drawings/10651/1998-2001-toyota-chaser-drawings)和 [CarGeometry 车身修复尺寸](https://cargeometry.org/toyota/2227-toyota-chaser-x100-19962001-rh-japanese-market-body-dimensions.html)。前者公开预览分辨率有限，后者的样图主要标出车体定位孔，均未用作灯罩和外覆盖件的测量底图。

### 新增实车参考

[按车辆分组的 19 张原比例照片](checks/model-references.png)补充了低机位、另一侧车身和深色漆面。总计 34 张实车照，其中 30 张标定相机并取点，4 张用于辨认钣金细节。按同一辆车的两侧把手、前后门缝、后门开口及 B 柱位置核对四门版本。正面、尾部和局部特写由同车侧面或原图注佐证。左右均按车内朝前的方向标记。

车源 | 新增 | 采用的部位与限制
--- | ---: | ---
[Japanese Classics 6891，2000 Tourer V 4AT](https://www.japaneseclassics.com/vehicle/2000-toyota-chaser-tourer-v/) | 8 | 珍珠白，1000 × 668。正前、正后、左右侧和四个小角度斜视，用于检查灯角、开口、窗线、轮拱和尾管。带雨挡，轮圈换成 17 英寸 Stern，轮圈外沿不作原厂尺寸依据。
[BE FORWARD BF74927，1999 Tourer V](https://www.beforward.jp/toyota/chaser/bf74927/id/69018/) | 4 | 白色，640 × 480。原有正前、左前斜、左侧和正后，本次补右前斜、右侧、左后斜和右后斜。轮圈已更换。高机位重点看机盖、尾灯与厢盖、后杠的交接。
[BE FORWARD BF845000，2000 年 6 月 Tourer V 4AT](https://www.beforward.jp/toyota/chaser/bf845000/id/980532/) | 3 | 深绿色，640 × 480。左前斜、左侧、左后斜可见机盖筋线、把手、肩线、侧窗和后挡。前唇、侧裙和后包角加装件排除在取点之外。
[Car Sensor，1998 年 Tourer V 5MT](https://www.carsensor.net/contents/testdrive/category_123/_68326.html) | 4 | [机盖](https://www.carsensor.net/contents/article_images/_68326/0020.jpg)、[前后车门](https://www.carsensor.net/contents/article_images/_68326/0021.jpg)、[后侧围](https://www.carsensor.net/contents/article_images/_68326/0015.jpg)、[无翼厢盖](https://www.carsensor.net/contents/article_images/_68326/0022.jpg)。改装包围、车高和排气，生产月份及原始配置不明。只看板件关系，四张均不计入误差。

这些照片跨年份、变速箱和改装配置，未找到目标年月原装 5MT 的整套同车多角度照片。车高、轮组与尾翼仍以丰田规格和当年型录为准。实拍覆盖前后、左右及四角，缺少可作正投影的垂直俯拍，车顶平面轮廓沿用第 21 页俯视图。

### 分图和投影

分图均直接裁自原页，未镜像、去装订线或局部拉伸。按 PyMuPDF 左上角坐标，前斜裁框为 (86, 345, 1090, 770)，后斜为 (29, 36, 576, 211)，另三张 2.5 车型的裁框分别为 (29, 440, 576, 621)、(611, 36, 1160, 217)、(29, 441, 576, 622)。这五张均按 2.77778 倍渲染。第 21 页以 (414, 583) 为起点，放大 7 倍后，侧、俯、正、后裁框依次为 (132, 548, 989, 959)、(172, 135, 991, 540)、(110, 960, 575, 1288)、(615, 960, 1030, 1288)。原稿扫描精度有限，放大只方便读数。

[标定与取样坐标](docs/calibration.json)按各自分图左上角为零点。游戏和 Blender 的尺寸原点为前后轴中点在地面的投影。游戏坐标 +Z 朝前，+X 朝车辆左侧，+Y 朝上。每个视图只用一个等比系数，同一视图两版共用原点和比例。正、后视的左右方向相反。

视图 | 图上原点（px） | px/m | 定标
--- | --- | ---: | ---
侧 | (437.1, 303.6) | 144.689 | 前后轮心横坐标 239.6 和 634.6，轴距 2730 mm，地面取两轮接地点
俯 | (382.582, 243.3) | 144.857 | 全长约 683 px，前端横坐标 61，车头至轴中点 2220 mm
正 | (230.5, 236.4) | 141.311 | 不含镜壳，宽约 248 px，按车身中线和地面定位
后 | (213, 237.6) | 142.450 | 不含镜壳，宽约 250 px，按车身中线和地面定位

侧图按轮心定标，前后端读数约为 111 和 800.5 px。用标称车长约束总长后，估计前后悬约为 864 / 1121 mm。[1999 年 JAF JS-020 认证资料第 2 页](https://www.supertouring.tv/_files/ugd/133226_a208f6f98e5e4d69a588f545494e7493.pdf#page=2)给出 845 / 1130 mm，其轴距 2740 mm，车宽 1760 mm，仅作独立参考。综合侧图和实车前后斜投影，取 **855 / 1130 mm**，与上版一致。两轴仍在 ±1365 mm。

## 轮廓和测量结果

[测量脚本](docs/measure.mjs)对游戏实装网格逐三角形求截线。四视外缘取钣金、灯、车顶、窗框、玻璃的投影，轮组、后视镜、底板、尾管和翼面均不计入钣金外缘。侧面下沿取车漆终止处，轮拱取轴心正上方的开口。侧窗上下缘和两块风挡单独从连通的玻璃面取点。下表是固定点的绝对偏差，单位 mm，表示按图换算的距离。线宽、扫描变形、版本差异和人工读点都会影响结果。

部位 | 点数 | 上版均值 | 本次均值 | 本次最大值
--- | ---: | ---: | ---: | ---:
侧面上缘 | 21 | 10.5 | 9.3 | 19.0
前后杠及门槛车漆下沿 | 10 | 9.2 | 9.0 | 24.9
前后轮拱顶 | 2 | 7.6 | 2.1 | 3.8
侧窗上下缘 | 14 | 7.9 | 6.8 | 16.2
俯视两侧 | 26 | 14.1 | 12.1 | 34.6
俯视前后风挡四条边 | 20 | 8.0 | 6.8 | 25.6
正视两侧 | 22 | 13.8 | 13.1 | 52.0
后视两侧 | 20 | 9.7 | 10.8 | 52.8
正视车顶高度 | 7 | 18.1 | 17.5 | 29.1
后视车顶高度 | 8 | 4.9 | 5.1 | 13.6
两端镜壳外缘 | 4 | 3.5 | 3.5 | 6.8
[侧视车头和前杠](checks/model-overlay.html#side-nose) | 19 | 23.9 | 23.3 | 43.3
[俯视车头包角](checks/model-overlay.html#top-nose) | 17 | 12.3 | 13.4 | 25.8
[正视灯罩、中网和雾灯口](checks/model-overlay.html#front-lights) | 28 | 16.2 | 16.4 | 47.6
[后视尾灯](checks/model-overlay.html#rear-lights) | 18 | 12.7 | 13.4 | 27.3

正视和后视图 y = 40 px 处均接近车顶切线。正视左缘原图 158.5 px、模型 165.85 px，偏内 52.0 mm。后视右缘原图 272 px、模型 279.52 px，偏外 52.8 mm。两图折算的车顶宽度不一致，沿竖直方向量车顶高度，最大差分别为 29.1 和 13.6 mm。保留后视两侧均值从 9.7 增至 10.8 mm 的偏差。正视 x = 118 px 处，灯罩上缘仍比 3.0 Avante G 线稿低 6.73 px，折合 47.6 mm。另用 Tourer V 的低机位正前和左右斜照约束灯眉，避免只依一张共用图上移前灯。

### 实车照片

用近侧前后轮面中心和可见直径、接地点、前后杠、车顶及玻璃转折估算透视。参考点为 (0, 0.7, −0.175) m。两版共用相机、原厂车漆、光照及轮组，照片比较均带原厂尾翼。表中方向从车头向车辆左侧转为正，俯角向下为正，焦距以分图像素表示。

底图 | 方向 / 俯角 / 滚转 | 距离 | 焦距 | 参考点投影（px）
--- | --- | ---: | ---: | ---
第 3 页，2790 × 1181 | 47.05° / 1.61° / 0.29° | 9.31 m | 5587 px | (1556.7, 477.2)
第 16 页，1521 × 487 | 133.46° / −0.50° / 1.21° | 18.29 m | 5222 px | (731.1, 251.6)
白底前斜，640 × 480 | 46.43° / 3.99° / 0.64° | 9.31 m | 1318 px | (353.9, 231.9)

[前后斜实车与两版模型](checks/model-frame.png) · [三张实车叠图](checks/model-photo-overlay.png) · [灯角与保险杠放大](checks/model-zoom.png) · [左右后斜换光](checks/model-rear-light.png)

以下数字为平均绝对偏差，单位为各自原图的像素，箭头左侧为上版。上缘含尾翼。灯罩只量外接框的四边，门槛取近侧漆面与深色下折面的交界。

底图 | 上缘 | 近侧灯罩 | 门槛
--- | ---: | ---: | ---:
第 3 页 | 8.8 → 9.0（14 点） | 2.5 → 3.5（4 点） | 2.9 → 3.0（5 点）
第 16 页 | 5.7 → 5.9（13 点） | 2.2 → 2.7（4 点） | 0.4 → 0.4（4 点）
白底前斜 | 4.3 → 3.9（14 点） | 0.7 → 0.8（4 点） | 1.1 → 1.1（6 点）

### 同代车身与 Tourer V 局部

BF74927 原有的[正前](checks/model-overlay.html#full-bf-front)、[左前斜](checks/model-overlay.html#full-bf-quarter)、[左侧](checks/model-overlay.html#full-bf-side)和[正后](checks/model-overlay.html#full-bf-tail)同时提供整图和特写，取样点只计一次。`calibration.json` 的 `photos` 与 `extraPhotos` 保存采样照片的文件、来源或裁框和机位。`pose` 依次为方向角、俯角、距离、焦距、参考点横纵坐标和滚转角。先估算整车机位，再在同一投影上截取局部。取样点以原分图为准，像素偏差只在同一行内比较。

侧窗只取朝向相机一侧的玻璃。轮拱与门槛只取近侧外板，排除对侧车身、轮胎与内衬。前后杠下缘分别只取前轴以前和后轴以后的车漆面。低机位正后照从车底下方也能投影到前杠，若混用两端，9 个后杠下缘读数中会有 7 个落在前杠上。表内两版都按同一端重算。模糊边缘取明暗交界中部，遮挡处参考两侧可见边缘和另一机位，无法分辨的开口跳过。反光、阴影、镜头畸变和估算机位均会引入偏差。量到的是选定边界的投影，未覆盖整块曲面。

**其他 2.5 车型，单位 px**

部位 | 点数 | 上版均值 | 本次均值 | 本次最大值
--- | ---: | ---: | ---: | ---:
[Avante G 侧面与窗线](checks/model-overlay.html#av-side) | 38 | 3.9 | 3.6 | 7.8
[Tourer S 侧面与窗线](checks/model-overlay.html#s-side) | 38 | 3.2 | 2.8 | 7.0
[Avante G 正面、前挡和灯罩](checks/model-overlay.html#av-front) | 58 | 5.1 | 4.7 | 9.7
[Tourer S 正面、前挡和灯罩](checks/model-overlay.html#s-front) | 52 | 4.3 | 4.1 | 8.8
[第 16 页 Tourer S 前斜](checks/model-overlay.html#s-catalog) | 36 | 8.1 | 7.4 | 19.5
[第 17 页 Avante 前斜](checks/model-overlay.html#av-catalog) | 36 | 6.9 | 6.0 | 17.2
[第 17 页 Avante G 后斜](checks/model-overlay.html#avg-catalog) | 45 | 6.5 | 6.6 | 16.7

**Tourer V，单位 px**

部位 | 点数 | 上版均值 | 本次均值 | 本次最大值
--- | ---: | ---: | ---: | ---:
[第 3 页前挡与 A 柱](checks/model-overlay.html#tour-glass) | 18 | 6.2 | 6.1 | 16.7
[第 3 页侧窗](checks/model-overlay.html#tour-side-glass) | 26 | 8.2 | 8.8 | 19.0
[第 16 页侧窗与后挡](checks/model-overlay.html#tour-back-glass) | 34 | 6.4 | 6.5 | 14.0
[第 3 页近侧镜壳](checks/model-overlay.html#tour-mirror) | 11 | 3.9 | 3.9 | 8.6
[第 3 页前灯包角](checks/model-overlay.html#tour-head) | 24 | 4.6 | 5.5 | 12.4
[AE-Trading 灯罩与中网](checks/model-overlay.html#ae-nose) | 38 | 4.2 | 4.3 | 10.7
[BF74927 正前灯罩、中网、开口与杠底](checks/model-overlay.html#bf-front) | 63 | 3.8 | 4.3 | 13.7
[BF74927 高位前斜车头和上缘](checks/model-overlay.html#bf-quarter) | 48 | 3.7 | 4.3 | 13.0
[第 3 页前杠转角与雾灯口](checks/model-overlay.html#tour-bumper) | 20 | 4.4 | 5.2 | 22.1
[第 3 页两道进气口与下唇](checks/model-overlay.html#tour-slots) | 43 | 11.3 | 12.0 | 30.4
[第 16 页尾灯包角](checks/model-overlay.html#tour-tail) | 20 | 2.1 | 2.6 | 7.6
[BF74927 正后两侧尾灯](checks/model-overlay.html#bf-tail) | 26 | 2.3 | 1.9 | 5.8
[BF74927 正后杠角与下缘](checks/model-overlay.html#bf-bumper) | 23 | 3.0 | 1.9 | 4.6
[第 16 页后杠侧缘与下沿](checks/model-overlay.html#tour-rear-bumper) | 19 | 11.9 | 12.5 | 24.1
[BF74927 前后悬](checks/model-overlay.html#bf-side) | 20 | 5.0 | 5.2 | 10.2

**新增同车多角度，15 张共 763 点，单位 px**

来自原照片的完整画面，无局部缩放。选择角度可直接打开相应机位。

车源、方位与取样范围 | 方向 / 俯角 | 点数 | 上版均值 | 本次均值 | 上版最大值 | 本次最大值
--- | ---: | ---: | ---: | ---: | ---: | ---:
[6891 正前，灯组、格栅、进气口和雾灯](checks/model-overlay.html#jc-front) | -0.34° / -0.68° | 82 | 5.4 | 4.3 | 22.6 | 16.7
[6891 左前斜，灯角与前杠](checks/model-overlay.html#jc-fl) | 12.85° / -0.69° | 64 | 3.9 | 3.0 | 17.3 | 13.1
[6891 右前斜，灯角与前杠](checks/model-overlay.html#jc-fr) | -12.94° / -0.71° | 70 | 3.8 | 3.2 | 16.6 | 14.7
[6891 左侧，侧窗、轮拱和两端](checks/model-overlay.html#jc-left) | 90.13° / -1.71° | 46 | 5.2 | 5.5 | 15.2 | 15.2
[6891 右侧，侧窗、轮拱和两端](checks/model-overlay.html#jc-right) | -88.88° / -1.44° | 47 | 5.5 | 5.7 | 16.4 | 15.3
[6891 正后，尾灯和后杠](checks/model-overlay.html#jc-rear) | 179.93° / -1.31° | 61 | 6.5 | 5.8 | 17.3 | 16.7
[6891 左后斜，尾灯与杠角](checks/model-overlay.html#jc-rl) | 167.13° / -0.81° | 45 | 3.5 | 3.2 | 13.3 | 12.7
[6891 右后斜，尾灯与杠角](checks/model-overlay.html#jc-rr) | -166.94° / -0.85° | 45 | 4.1 | 4.9 | 16.6 | 17.0
[BF74927 左后斜，厢盖和尾灯](checks/model-overlay.html#bf-rl) | 153.56° / 9.82° | 44 | 3.7 | 3.4 | 13.6 | 13.5
[BF74927 右后斜，厢盖和尾灯](checks/model-overlay.html#bf-rr) | -150.87° / 10.23° | 46 | 6.3 | 5.5 | 39.0 | 17.6
[BF74927 右侧，侧窗和车侧轮廓](checks/model-overlay.html#bf-right) | -88.52° / 6.27° | 40 | 4.7 | 4.9 | 14.1 | 14.1
[BF74927 右前斜，近侧灯罩与车头](checks/model-overlay.html#bf-fr) | -28.45° / 8.88° | 47 | 6.8 | 6.8 | 19.9 | 20.6
[BF845000 左前斜，机盖与灯角](checks/model-overlay.html#green-fl) | 28.64° / 13.57° | 40 | 3.3 | 3.4 | 10.4 | 10.0
[BF845000 左侧，侧窗与轮拱](checks/model-overlay.html#green-side) | 89.81° / 8.22° | 40 | 3.5 | 3.4 | 16.2 | 14.8
[BF845000 左后斜，侧窗与车尾](checks/model-overlay.html#green-rl) | 139.96° / 13.72° | 46 | 4.6 | 4.5 | 17.7 | 15.6

低机位正前和左右前斜的均值与最大值均下降。正后照上，BF74927 后杠从 3.0 降至 1.9 px，6891 的尾灯与后杠合计从 6.5 降至 5.8 px。BF74927 右后斜的最大偏差从 39.0 降至 17.6 px。6891 的右后斜均值从 4.1 增至 4.9 px，左右侧也略有增加。左侧 x = 311、445、548、649 px 四处门槛漆面下缘高出约 7–8 px，照片中的轮组已换装，保留按原厂尺寸图确定的离地高度。型录第 3 页 x = 173 px 处远侧下进气口下缘仍偏低约 30.4 px，第 16 页 x = 1352 px 处后杠下缘仍偏低约 24.1 px。

## 建模和复核

沿用标准档的简化规则和本车既定的 **800 面**预算。面数优先给影响外轮廓、遮挡和高光的结构。下列毫米数来自模型，实物未逐点实测。

- **车头**　机盖从中网上角向后展开，筋线两侧高差约 20 mm，向前挡逐渐收尽。把原来跨过前轮拱的斜折线移到翼子板实际转角。前灯与钣金共用边，前杠保留上下两道进气口，向外转折处单独做雾灯口和白色灯面。前灯白、尾灯红，每盏灯一个连续轮廓。
- **车侧**　前后轮拱顶分别离地 688 和 681 mm。门板窄折面的上下沿从前轮拱的 559 / 516 mm 升至后轮拱的 583 / 540 mm。车侧在 320 mm 处转入深色门槛，222 mm 处向内收至底板。四处同色把手以下缘阴影表示，宽 118 mm、高 17 mm，沿折面向外偏 2 mm。侧窗后下角后移 25 mm，保持每侧一整片玻璃，窗面不加 B 柱或门缝。镜座前端与 A 柱下角共点。
- **风挡**　前后玻璃下沿中点的 Z 坐标为 1008 / −1860 mm。改用向外微凸的中部截面，避免所有折线交汇在玻璃中央。每块风挡按中线下沿、中部、顶沿和周边取点拟合曲率，将各顶点处的法线同时写入 Blender 和游戏玻璃。只在同一片玻璃内平滑。其余钣金、车顶、窗框与灯罩各自保留平面法线。[两组光向的对照](checks/model-windscreens.png)可检查中央反光是否分叉。
- **车尾**　C 柱下方的肩线沿后翼子板接到灯眉。牌照槽上下沿分别压入 52 / 43 mm，带折边、槽底和独立牌面。后杠中央从 625 mm 高的最外点向下，在 475 mm 向内收，在 404 mm 转向外，在 359 mm 折回车底，至 315 mm 收口。末端两道折边沿侧角延续到轮拱方向。[右侧单出尾管](checks/model-overlay.html#jc-rear)按 6891 和 BF74927 低处可见的管口估算。模型管口中心 (−540, 253, −2415) mm，外口 86 × 62 mm，八边形外壁和卷口向内过渡到深色四边形管底，纵深 98 mm。原厂尾翼和翼内制动灯保持不变。

[建模脚本](model.py) · [独立 Blender 工程](docs/JZX100.blend) · [截面取点，mm](docs/JZX100-meta.json) · [唯一游戏网格](../../../src/js/simulation/vehicle-dynamics/jzx100-mesh.mjs)

用 `python3 tools/blender-bg.py` 在独立目录执行当前车型脚本，检查闭合、面向、退化面、共面性与相交。核对四向投影和实车照后，同步工程、取点和网格，从游戏装配重新计数和出图。车漆 365、底板及深色件 110、车顶 28、窗框 50、玻璃 49、镜壳 26、镜面 8、前灯 18、雾灯 4、尾灯 14、格栅和开口 32（含管内 14）、尾管金属 32、牌照和把手 12、原厂翼面 50、高位制动灯 2。拆翼后 748 面。

[整车测试](../../../tests/vehicle-dimensions.test.mjs)检查装配、灯具、轮系和轮廓。[局部测试](../../../tests/vehicle-chaser.test.mjs)逐组核对 41 组共 1581 点的数量、平均绝对偏差和单点上限，另检查前后杠取样互不干扰、牌照槽、后杠回折、雾灯、把手、机盖筋线、翼子板和玻璃法线。保留原 26 组上限。新增照片按原分辨率分别设限，在本轮读数上给均值约 1–1.7 px、极值约 2–4.5 px 余量，容纳阴影与短斜边的读点差异。上限用于防止后续模型偏离这些相机下的选定边界，不能当作制造公差。

轮拱按 8 套可选轮组各轴的最大半径和最大半宽组合复查。前轮半径 / 半宽取 318.60 / 112.5 mm，后轮取 317.85 / 127.5 mm。前轮在 ±37.442° 间等分检查 385 个转角，后轮直行。车身分别降低 0、20、40 mm 时，前轮至钣金或内衬的最小间隙为 13.9、13.9、10.7 mm，后轮为 32.3、27.2、7.5 mm。数值为静态网格扫描结果。

从项目根目录执行下列命令。第一条从游戏网格复算 CSV 的 1843 个读数，其中 1803 点与 `7127ad09` 比较，尾翼 40 点沿用修翼前对照。第二条需要 Node 可载入的 Playwright、Chromium、本地参考图和已归档的二维对照投影。原图与导出图按项目约定保存在本地。整车视图检查画框余量，特写使用固定裁框。游戏只加载当前网格。

```sh
MEASURE_ONLY=1 node reference/blueprints/Toyota-Chaser-JZX100/docs/checks.mjs
node reference/blueprints/Toyota-Chaser-JZX100/docs/checks.mjs
node --test --test-name-pattern JZX100 tests/vehicle-dimensions.test.mjs tests/vehicle-chaser.test.mjs
```

[早期 478 面](checks/model-478.png) · [早期 499 面](checks/model-499.png) · [返回车型索引](../README.md)
