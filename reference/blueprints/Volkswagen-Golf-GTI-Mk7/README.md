# Volkswagen Golf GTI Mk7 五门版 2013 6MT

保留游戏编号 `gti7`，采用欧规前期五门版，2.0 TSI、六速手动、前轮驱动。重做机盖、轮拱、车窗和尾门，灯角沿翼子板向后包。保留红色中网饰条、两侧三道横片、同色镜壳和双出排气。

[五门 GTI 参数](https://www.auto-data.net/en/volkswagen-golf-vii-5-door-gti-2.0-tsi-220hp-18409) · [英国手册第 36 页](https://autocatalogarchive.com/wp-content/uploads/2019/06/VW-Golf-2013-UK-.pdf#page=36) · [同代 Golf R](../Volkswagen-Golf-R-Mk7/README.md)

长宽高 4268 × 1799 × 1442 mm，含镜宽 2027 mm。轴距 2631 mm，前后轮距 1538 / 1516 mm。五门空车质量按手册三门 1351 kg 加 30 kg、扣除驾驶员与行李 75 kg，得 1306 kg。原厂峰值 220 PS、350 N·m，游戏台架分别在 4500 和 1500 rpm 首次达到。

[德国 GTI 手册第 4–6 页](https://autocatalogarchive.com/wp-content/uploads/2019/06/VW-Golf-GTi-2013-GER.pdf#page=6)提供 17 英寸 Brooklyn 弯五辐和 19 英寸 Santiago 的依据。前后原配均为 225/45 R17、7.5J。19 英寸选项采用 225/35 R19，原列表的 235/35 R19 超出本车外径公差。

[两车外形对照](checks/model-comparison.png) · [实车与局部细节](checks/model-detail.png) · [转动光源](checks/model-lighting.png) · [Blender 场景](docs/GTI7.blend) · [共用脚本](docs/model.py) · [返回索引](../README.md)

## 四视图与标定

[大众英国 Golf 2013 年 12 月手册，PDF 第 45 页](https://autocatalogarchive.com/wp-content/uploads/2019/06/VW-Golf-2013-UK-.pdf#page=45) · [完整原页](source-uk-2013-p45.png)

取本页右侧标有 GTI 的一组尺寸图。侧视可见同侧两只把手、B 柱下方的门缝和后缘弯向轮拱的独立后门。正、后、俯视与它同组，按该组尺寸线和对应实车照片复核。各车的杠角和悬长独立量取。

保留[原 29623 五门图](source-29623.gif)及其 [GetOutlines 来源页](https://getoutlines.com/blueprints/29623/2013-volkswagen-golf-gti-5-door-hatchback-blueprints)作交叉核对。三门版 29621 排除。修前与修后都用本页英国手册作底图。

用 PyMuPDF 将原页等比放大 12 倍输出 12288 × 9216 px 灰度图。裁切框按左、上、右、下排列，右下边界不含在内。俯视逆时针转 90° 使车头向左。各图未镜像，按各自基准等比标定。

视图 | 原页裁切框（px） | 分图基准（px）
--- | --- | ---
[正视](front.png) | 7850, 4770, 8920, 5680 | 中线 x = 559.5，地面 y = 652，裸车宽 713.5 px 对应 1799 mm
[侧视](side.png) | 7810, 3578, 10090, 4706 | 轮心 x = 595 / 1656，地面 y = 873，轴距 1061 px 对应 2631 mm
[后视](rear.png) | 8950, 4770, 10060, 5680 | 中线 x = 511.5，地面 y = 652，裸车宽 706 px 对应 1799 mm
[俯视](top.png) | 10310, 3590, 11710, 5720 | 中线 y = 691.5，前后杠 x = 189 / 1904，全长 1715 px 对应 4268 mm

正、后视按相反方向对照轮胎接地点、两侧轮拱、镜壳外缘和车顶，未见明显偏航或汇聚。离地 420、705、1140、1320 mm 处两图外轮廓半宽相差约 2–12 mm。图中轮胎和车顶线存在简化，取标注尺寸，不单独拉伸。侧视以 x = 1125.5 定轴中点，俯视从前端向后量 2185.5 mm 定同一原点。

## 实车照片

[Carsensor 2015](https://www.carsensor.net/usedcar/detail/AU7534178801/index.html) 的日规前期五门 GTI 配 18 英寸 Austin 轮圈。照片用于核对包围和门窗，游戏默认轮组按德国手册。

照片 | 核对部位
--- | ---
[正前](photos/front-jp-2015.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/785/794/U00054785794/U00054785794_53_001.jpg?ver=detail001&impolicy=car_002) | 红色饰条、中央进气口和两侧横片
[右前](photos/front-right-jp-2015.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/785/794/U00054785794/U00054785794_54_001.jpg?ver=detail001&impolicy=car_002) | 机盖转折、灯尖与前轮拱
[前灯](photos/headlight-jp-2015.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/785/794/U00054785794/U00054785794_4_001.jpg?ver=detail001&impolicy=car_002) | 辨别灯罩边缘与灯内红线
[侧面](photos/side-jp-2015.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/785/794/U00054785794/U00054785794_59_001.jpg?ver=detail001&impolicy=car_002) | 两只把手、独立后门和后柱倾角
[左后](photos/rear-left-jp-2015.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/785/794/U00054785794/U00054785794_61_001.jpg?ver=detail001&impolicy=car_002) | 车肩、后窗、顶翼与尾门下缘
[正后](photos/rear-jp-2015.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/785/794/U00054785794/U00054785794_62_001.jpg?ver=detail001&impolicy=car_002) | 尾灯内角与左右各一只排气口

[2015 美规 GTI 厂册](https://www.auto-brochures.com/makes/Volkswagen/Golf/VW_US%20Golf_GTI_2015.pdf)第 1、4 页分别截取[前斜视](photos/front-three-quarter-5door-us.jpg)和[后斜视](photos/rear-three-quarter-5door-us.jpg)。两张照片同侧都有两只把手，用来复核五门车的 C 柱、后窗和尾门。第 9 页的白色三门车排除。

## 车身与灯罩

局部坐标 X 为横向，Y 为离地高度，Z 向前，单位 mm。两轴位于 Z = ±1315.5，前后杠极值为 +2185.5 / −2082.5，对应前后悬 870 / 767 mm。共用的轮拱折线以 GTI 轴心为基准，两车轮心按各自轴距和轮距放置。

风挡中线从下缘 Z = 1130 收到上缘 329，车顶在尾门上方形成短翼。后窗中线上缘 Z = −1632，翼尖 Z = −1676，后窗下缘 Z = −1923，给后杠留出 159.5 mm 的突出量。每侧玻璃连成一片，镜座落在窗下台阶。四片玻璃共 48 面，法线按各片曲面单独计算。其余面保留硬边。

按灯罩与车漆相接的外沿统一取点，排除机盖缝和灯芯。前灯外侧尖端为 (±796, 734, 1665)，尾灯尖端为 (±800, 807, −1648)。灯罩与翼子板共用折边。下表为线稿同高截面读数，横向取正、后视距中线的范围，纵向取侧视距轴中点的绝对值。

灯罩 | 高度（mm） | 横向（mm） | 纵向（mm）
--- | ---: | ---: | ---:
前灯 | 630 | 430–793 | 1766–2084
前灯 | 680 | 458–799 | 1713–2041
前灯 | 715 | 518–797 | 1676–1990
尾灯 | 845 | 475–786 | 1673–1958
尾灯 | 880 | 362–770 | 1695–1973
尾灯 | 910 | 361–752 | 1713–1959

## 导出与验收

从仓库根目录用 Blender 5.3.1 运行下列命令。脚本分别装入两组等比线稿，在米制场景用 Python 建模，以 BMesh 检查接缝、相交和法线，再按游戏坐标导出。输出目录含两个打包场景、分材质三角面和[游戏网格](../../../src/js/simulation/vehicle-dynamics/golf7-mesh.mjs)。两车共用主体索引与玻璃法线，坐标和装饰件分别导出。

```sh
blender -b --factory-startup --python-exit-code 1 -P reference/blueprints/Volkswagen-Golf-GTI-Mk7/docs/model.py -- /tmp/golf7-export
cmp /tmp/golf7-export/golf7-mesh.mjs src/js/simulation/vehicle-dynamics/golf7-mesh.mjs
```

实际装配车身 **530 个三角面**，含车壳、内衬、底板、车窗、灯罩、外后视镜、顶翼和排气口，排除车轮与驾驶员。修前列使用旧版 318 面车身。两列共用同一标定，橙色为手册，蓝色为网格。俯视排除后视镜和轮胎，23 个截面的车漆半宽最大偏差约 10.6 mm。

视图 | 修前叠图 | 定稿叠图 | 装配网格
--- | --- | --- | ---
正视 | [修前](checks/overlay-before-front.png) | [定稿](checks/overlay-after-front.png) | [模型](checks/model-front.png)
侧视 | [修前](checks/overlay-before-side.png) | [定稿](checks/overlay-after-side.png) | [模型](checks/model-side.png)
后视 | [修前](checks/overlay-before-rear.png) | [定稿](checks/overlay-after-rear.png) | [模型](checks/model-rear.png)
俯视 | [修前](checks/overlay-before-top.png) | [定稿](checks/overlay-after-top.png) | [模型](checks/model-top.png)

[车身测试](../../../tests/vehicle-dimensions.test.mjs)覆盖轮廓、灯位、正面及斜向遮挡、轮组和内衬间隙。[车窗测试](../../../tests/vehicle-windows.test.mjs)复核曲率。另用最大可选轮胎半径和半宽在左右两侧扫过 1025 个前轮转角，后轮保持直行。原高、降低 20、40 mm 时前后最小间隙分别约为 34.9 / 36.6、24.4 / 25.1、14.0 / 13.6 mm。车库与 Swift ZC21S 同屏核对，实机检查了左右后斜视、后灯可见性、顶翼贴合和旋转光照。
