# Volkswagen Golf R Mk7 五门版 2014 4MOTION 6MT

游戏编号 `golf7r`，采用欧规前期五门版，EA888 CJXC 2.0 TSI、六速手动、4MOTION。与 [GTI](../Volkswagen-Golf-GTI-Mk7/README.md) 共用五门车身上部、灯罩和玻璃，车高低 6 mm。前杠中央开口下宽，侧进气口加大，保留银色镜壳、银色饰条和两侧各两只排气口。

[五门 R 参数](https://www.auto-data.net/en/volkswagen-golf-vii-5-door-r-2.0-tsi-300hp-4motion-52616) · [英国手册第 38 页](https://autocatalogarchive.com/wp-content/uploads/2019/06/VW-Golf-2013-UK-.pdf#page=38) · [蓝针仪表](https://autocatalogarchive.com/wp-content/uploads/2019/06/VW-Golf-2013-UK-.pdf#page=16) · [原厂轮圈](https://autocatalogarchive.com/wp-content/uploads/2019/06/VW-Golf-2013-UK-.pdf#page=28)

长宽高 4276 × 1799 × 1436 mm，含镜宽 2027 mm。轴距 2630 mm，前后轮距 1541 / 1515 mm。五门空车质量按手册三门 1476 kg 加 30 kg、扣除驾驶员与行李 75 kg，得 1431 kg。两轴均用 225/40 R18、7.5J。原厂 A 为 Cadiz 开槽五辐，B 参考选装 Pretoria 的双五辐。仪表量程估为 320 km/h。

欧规发动机在 1800–5500 rpm 输出 380 N·m。按扭矩换算，5500 rpm 约为 298 PS，游戏在 5550 rpm 首达 300 PS，保持到约 6200 rpm。六速手动速比参考[同代日规手册第 14 页，印刷页 26](https://autocatalogarchive.com/wp-content/uploads/2019/06/VW-Golf-R-2016-JPN.pdf#page=14)的 6MT 列，1–4 挡主减速比 4.235，5–6 挡和倒挡为 3.272。动力按欧规。游戏用前轴 60% 的初始分配和中央耦合器近似带载四驱，未复刻原车控制程序。

[两车外形对照](checks/model-comparison.png) · [实车与局部细节](checks/model-detail.png) · [转动光源](checks/model-lighting.png) · [Blender 场景](docs/Golf7R.blend) · [共用脚本](docs/model.py) · [返回索引](../README.md)

## 四视图与标定

[大众英国 Golf 2013 年 12 月手册，PDF 第 45 页](https://autocatalogarchive.com/wp-content/uploads/2019/06/VW-Golf-2013-UK-.pdf#page=45) · [完整原页](source-uk-2013-p45.png)

取本页右侧标有 R 的一组尺寸图。侧视可见同侧两只把手、B 柱下方的门缝和后缘弯向轮拱的独立后门。正、后、俯视与它同组，按该组尺寸线和对应实车照片复核。各车的杠角和悬长独立量取。

用 PyMuPDF 将原页等比放大 12 倍输出 12288 × 9216 px 灰度图。裁切框按左、上、右、下排列，右下边界不含在内。俯视逆时针转 90° 使车头向左。各图未镜像，按各自基准等比标定。

视图 | 原页裁切框（px） | 分图基准（px）
--- | --- | ---
[正视](front.png) | 7850, 6981, 8920, 7891 | 中线 x = 559.5，地面 y = 652，裸车宽 713.5 px 对应 1799 mm
[侧视](side.png) | 7810, 5789, 10090, 6917 | 轮心 x = 595 / 1656，地面 y = 877，轴距 1061 px 对应 2630 mm
[后视](rear.png) | 8950, 6981, 10060, 7891 | 中线 x = 511.5，地面 y = 652，裸车宽 706 px 对应 1799 mm
[俯视](top.png) | 10310, 5801, 11710, 7931 | 中线 y = 691.5，前后杠 x = 189 / 1904，全长 1715 px 对应 4276 mm

正、后视按相反方向对照轮胎接地点、两侧轮拱、镜壳外缘和车顶，未见明显偏航或汇聚。离地 420、705、1140、1320 mm 处两图外轮廓半宽相差约 1–12 mm。图中轮胎和车顶线存在简化，取标注尺寸，不单独拉伸。侧视以 x = 1125.5 定轴中点，俯视从前端向后量 2190 mm 定同一原点。

## 实车照片

[Carsensor 2014](https://www.carsensor.net/usedcar/detail/AU6172498755/index.html) 的蓝色日规五门 R 有 APR 尾标、REMUS 排气和加装的后护板。仅据此核对原车保留的部位。四出排气的布局按英国手册和下面的黑车后视图。

照片 | 核对部位
--- | ---
[正前](photos/front-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/869/997/U00047869997/U00047869997_1_001.jpg?ver=detail001&impolicy=car_002) | 银色饰条、下宽进气口及侧开口
[左前](photos/front-left-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/869/997/U00047869997/U00047869997_2_001.jpg?ver=detail001&impolicy=car_002) | 灯罩外角和前杠转折
[侧面](photos/side-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/869/997/U00047869997/U00047869997_7_001.jpg?ver=detail001&impolicy=car_002) | 前后门把手、门缝、侧窗尾端和短顶翼
[左后](photos/rear-left-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/869/997/U00047869997/U00047869997_4_001.jpg?ver=detail001&impolicy=car_002) | 后窗下缘、灯座和车肩
[正后](photos/rear-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/869/997/U00047869997/U00047869997_5_001.jpg?ver=detail001&impolicy=car_002) | 尾门宽度和两侧尾灯内角
[右后](photos/rear-right-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/869/997/U00047869997/U00047869997_6_001.jpg?ver=detail001&impolicy=car_002) | 右后翼子板、顶翼和后杠收口
[Cadiz 轮圈](photos/cadiz-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/869/997/U00047869997/U00047869997_41_001.jpg?ver=detail001&impolicy=car_002) | 直五辐、辐条中槽和黑色卡钳

[Carsensor 2014](https://www.carsensor.net/usedcar/detail/AU7590760731/index.html) 的黑色日规五门 R 用于复核灯罩、后杠和尾管。车身高度按欧规尺寸图。

照片 | 核对部位
--- | ---
[黑车侧面](photos/side-black-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/124/119/U00055124119/U00055124119_7_001.jpg?ver=detail001&impolicy=car_002) | 五门窗线、后柱与镜壳
[黑车正后](photos/rear-black-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/124/119/U00055124119/U00055124119_9_001.jpg?ver=detail001&impolicy=car_002) | 尾灯、后杠与四出排气
[前灯近照](photos/headlight-black-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/124/119/U00055124119/U00055124119_11_001.jpg?ver=detail001&impolicy=car_002) | 灯眉、外罩与中网饰条边界
[尾灯近照](photos/taillight-black-jp-2014.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/124/119/U00055124119/U00055124119_30_001.jpg?ver=detail001&impolicy=car_002) | 绕过车肩的外角与尾门分缝

## 车身与灯罩

局部坐标 X 为横向，Y 为离地高度，Z 向前，单位 mm。两轴位于 Z = ±1315，前后杠极值为 +2190 / −2086，对应前后悬 875 / 771 mm。共用的轮拱折线以 GTI 轴心为基准，两车轮心按各自轴距和轮距放置。

风挡中线从下缘 Z = 1130 收到上缘 329，车顶在尾门上方形成短翼。后窗中线上缘 Z = −1632，翼尖 Z = −1676，后窗下缘 Z = −1923，给后杠留出 163 mm 的突出量。每侧玻璃连成一片，镜座落在窗下台阶。四片玻璃共 48 面，法线按各片曲面单独计算。其余面保留硬边。

按灯罩与车漆相接的外沿统一取点，排除机盖缝和灯芯。前灯外侧尖端为 (±796, 728, 1665)，尾灯尖端为 (±800, 801, −1648)。灯罩与翼子板共用折边。下表为线稿同高截面读数，横向取正、后视距中线的范围，纵向取侧视距轴中点的绝对值。

灯罩 | 高度（mm） | 横向（mm） | 纵向（mm）
--- | ---: | ---: | ---:
前灯 | 624 | 427–790 | 1782–2084
前灯 | 674 | 453–799 | 1725–2051
前灯 | 709 | 520–799 | 1692–2003
尾灯 | 839 | 488–791 | 1661–1950
尾灯 | 874 | 361–775 | 1684–1977
尾灯 | 904 | 357–757 | 1703–1966

## 导出与验收

从仓库根目录用 Blender 5.3.1 运行下列命令。脚本分别装入两组等比线稿，在米制场景用 Python 建模，以 BMesh 检查接缝、相交和法线，再按游戏坐标导出。输出目录含两个打包场景、分材质三角面和[游戏网格](../../../src/js/simulation/vehicle-dynamics/golf7-mesh.mjs)。两车共用主体索引与玻璃法线，坐标和装饰件分别导出。

```sh
blender -b --factory-startup --python-exit-code 1 -P reference/blueprints/Volkswagen-Golf-GTI-Mk7/docs/model.py -- /tmp/golf7-export
cmp /tmp/golf7-export/golf7-mesh.mjs src/js/simulation/vehicle-dynamics/golf7-mesh.mjs
```

实际装配车身 **546 个三角面**，含车壳、内衬、底板、车窗、灯罩、外后视镜、顶翼和排气口，排除车轮与驾驶员。R 为新增车，初稿列使用本车首版 Blender 网格和原厂轮组。两列共用同一标定，橙色为手册，蓝色为网格。俯视排除后视镜和轮胎，23 个截面的车漆半宽最大偏差约 9.6 mm。

视图 | 初稿叠图 | 定稿叠图 | 装配网格
--- | --- | --- | ---
正视 | [初稿](checks/overlay-before-front.png) | [定稿](checks/overlay-after-front.png) | [模型](checks/model-front.png)
侧视 | [初稿](checks/overlay-before-side.png) | [定稿](checks/overlay-after-side.png) | [模型](checks/model-side.png)
后视 | [初稿](checks/overlay-before-rear.png) | [定稿](checks/overlay-after-rear.png) | [模型](checks/model-rear.png)
俯视 | [初稿](checks/overlay-before-top.png) | [定稿](checks/overlay-after-top.png) | [模型](checks/model-top.png)

[车身测试](../../../tests/vehicle-dimensions.test.mjs)覆盖轮廓、灯位、正面及斜向遮挡、轮组和内衬间隙。[车窗测试](../../../tests/vehicle-windows.test.mjs)复核曲率。另用最大可选轮胎半径和半宽在左右两侧扫过 1025 个前轮转角，后轮保持直行。原高、降低 20、40 mm 时前后最小间隙分别约为 25.6 / 28.4、15.0 / 16.9、4.7 / 5.3 mm。车库与 Swift ZC21S 同屏核对，实机检查了左右后斜视、后灯可见性、顶翼贴合和旋转光照。
