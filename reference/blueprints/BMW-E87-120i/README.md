# BMW 120i E87 LCI 五门掀背

游戏编号 `e87120i`。原型为 2007 年欧规改款 120i，标准包围，N43B20 自然吸气发动机、六速手动变速箱、后轮驱动。长宽高 4239 × 1748 × 1421 mm，轴距 2660 mm，含后视镜宽 1934 mm。

[当前整车](checks/model-current.png) · [车头切角](checks/model-nose.png) · [上次车头与 C 柱调整](checks/model-detail.png) · [车窗反射对照](checks/model-glass.png) · [修前修后对照](checks/model-comparison.png) · [与 E82 的车头对照](checks/model-e82-e87.png) · [Blender 场景](docs/E87.blend) · [建模脚本](docs/model.py) · [返回索引](../README.md)

与 [135i E82](../BMW-E82-135i/README.md) 共用机盖、灯座、前翼子板和前风挡。两车前悬 751 mm，前杠在距中线 280、533、726 mm 处转折。按游戏局部坐标，风挡下沿从 (0, 972.5, 909) mm 经过 (±426.56, 967, 867.42) mm，到外角 (±710, 948, 731) mm。

重新沿灯罩和车漆的交界取点，E87 灯尖在 (±808, 705, 1623) mm，E82 在 (±805, 709, 1624) mm。此前约 161 mm 的差距源于旧 E82 沿灯内分隔线取点。两张图的精度不足以区分毫米级的实车差异。两车的前翼子板折点向车头移动 59 mm，落在 Z = 1484 mm 处。灯座与翼子板共面，保险杠在灯下单独切角。机盖中线从风挡下缘经高度 917、827 mm 两处主折线到达双肾上缘。前杠从离地 252 mm 处折向前唇，在 223 mm 高处前伸至 Z = 2068 mm。E87 灯眉微拱，标准前杠保留贯通式进气口和细银条。E82 灯眉较平，前杠有三段进气口。

## 图源与标定

[BMW 德国 2009 年 1 系手册，PDF 第 27 页](https://autocatalogarchive.com/wp-content/uploads/2018/07/BMW-Serie-1-2009-GER.pdf#page=27) · [完整原页](source-2009-de-p27.png) · [2007 欧规 120i 车型参数](https://www.auto-data.net/en/bmw-1-series-hatchback-5dr-e87-lci-facelift-2007-120i-170hp-9818)

手册图注写明「BMW 1er 5-Türer」。侧视可见同侧两只门把手、前后门缝、独立后门和 B 柱。正、后、俯视与侧视属于同一组五门尺寸图。俯视内的三门版后排宽度只是一项对照标注。四图用于同代改款五门车的外形、灯罩和玻璃定位。排气形式按下方 120i 实车照片校正，手册所画双尾管不用于本车。

保留[原先的 GetOutlines 6680](source-6680.gif)及其[来源页](https://getoutlines.com/blueprints/6680/2007-bmw-1-series-e87-hatchback-blueprints)。该图标注车长 4227 mm，属于改款前的尺寸，修前修后均以新的 4239 mm 图为对照。

原页用 PyMuPDF 以 8 倍等比光栅化为 4376 × 5590 px 灰度图。下表裁切框按左、上、右、下排列，右下端不含在框内。分图原像素裁切，未镜像。各视图单独等比缩放，侧、俯视车头向左。

视图 | 原页裁切框（px） | 分图基准（px）
--- | --- | ---
[正视](front.png) | 482, 1790, 1610, 2770 | 中线 x = 551，地面 y = 742，车宽 754 px 对应 1748 mm
[侧视](side.png) | 1830, 1790, 3910, 2770 | 前后轮心 x = 463 / 1590，地面 y = 749，轴距 1127 px 对应 2660 mm
[后视](rear.png) | 490, 2820, 1610, 3790 | 中线 x = 555，地面 y = 743，车宽 755 px 对应 1748 mm
[俯视](top.png) | 1830, 2820, 3910, 3790 | 中线 y = 462，前后杠 x ≈ 159.5 / 1932，全长 1772.5 px 对应 4239 mm

侧视两轴中点 x = 1026.5，按 751 / 828 mm 悬长反推前后杠约在 x = 145 / 1941。俯视用前杠向后 2081 mm 定轴中点。正、后视各以车宽和地面校准，反向对照左右接地点、车顶和后视镜。离地 400、730、1100、1320 mm 处两图的外沿半宽差约 1–5 mm，未见明显偏航或透视汇聚。车高取车顶，排除天线。后视镜、轮胎单独核对。

项目的 2007 年款轮距按[车型基准表](../车型基准.md)和 Auto-Data 取前 1484、后 1497 mm。2009 年德国手册图中通用标值同上，第 6 条脚注另列当年 120i 的轮距为 1480 / 1493 mm。两者每轴相差 4 mm。本车保留 2007 年款标定、原厂七辐轮面和两轴 205/55 R16、7J 轮组。

## 实车照片

[Carsensor 2009 年日规 120i 五门实车](https://www.carsensor.net/usedcar/detail/AU7391268720/index.html)提供下列八张照片。归档版从 2560 × 1920 等比缩至 1280 × 960。用同代标准包围核对外形，日规牌照、方向盘位置和照片透视不参与尺寸标定。

照片 | 核对部位
--- | ---
[正面](photos/front-120i-jp-2009.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/211/175/U00054211175/U00054211175_3_001.jpg?ver=detail001&impolicy=car_002) | 双肾格栅、灯眉与进气口所占高度
[左前](photos/front-left-120i-jp-2009.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/211/175/U00054211175/U00054211175_4_001.jpg?ver=detail001&impolicy=car_002) | 灯角向翼子板回包，前杠单独收折
[左侧](photos/side-120i-jp-2009.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/211/175/U00054211175/U00054211175_5_001.jpg?ver=detail001&impolicy=car_002) | 两个门把手、后门缝、窗尾回勾与后柱宽度
[左后](photos/rear-left-120i-jp-2009.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/211/175/U00054211175/U00054211175_6_001.jpg?ver=detail001&impolicy=car_002) | 短顶唇、后窗下沿与左侧单出排气
[正后](photos/rear-120i-jp-2009.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/211/175/U00054211175/U00054211175_7_001.jpg?ver=detail001&impolicy=car_002) | 120i 尾标、竖向灯罩、后杠牌照区
[右后](photos/rear-right-120i-jp-2009.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/211/175/U00054211175/U00054211175_8_001.jpg?ver=detail001&impolicy=car_002) | 尾门、灯角与后杠的相对突出量
[前灯近照](photos/headlight-120i-jp-2009.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/211/175/U00054211175/U00054211175_11_001.jpg?ver=detail001&impolicy=car_002) | 沿外罩与车漆交界取点，排除灯芯和机盖缝
[进气口近照](photos/intake-120i-jp-2009.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/211/175/U00054211175/U00054211175_12_001.jpg?ver=detail001&impolicy=car_002) | 开口端部上收，银色横条在两端前收尾

[Auto-Data 五门 LCI 前斜照](photos/front-quarter-e87-lci.jpg)（[原图](https://www.auto-data.net/images/f103/BMW-1-Series-Hatchback-5dr-E87-LCI-facelift-2007.jpg)）用于复核前后门和前杠转角。[同代 120d 左后斜照](photos/rear-left-120d-lci.jpg)（[原图](https://www.auto-data.net/images/f83/BMW-1-Series-Hatchback-5dr-E87-LCI-facelift-2007.jpg)）仅核对五门车的后窗、灯座和车肩。

## 车身与灯罩

Blender 用米建模。脚本以毫米记录横向 X、离地高度 Y 和沿车头方向的 Z，原点在两轴中点的地面投影。前后轴 Z = ±1330 mm，前杠最前点 Z = 2081 mm，后杠最后点 Z = −2158 mm。前后悬为 751 / 828 mm。门槛和前杠下缘分别离地 178 / 198 mm。

每侧车窗沿五门车的门框连成一片，保留后端回勾。后轮拱上方的肩线从离地 906 mm 升至 929 mm，在尾灯前折向灯座。车顶延伸出短唇，后窗中心下沿 Z = −2023 mm，距后杠末端 135 mm。后牌照位于后杠，左下用六边形概括单个椭圆排气口。

C 柱外折线从车顶 (±575, 1340, −1405) mm 向后落至腰线 (±773, 1000, −1585) mm。后窗两角与短唇的外端按同一平面求交，移除斜后视时柱面上的三角亮斑。车顶从最高点降至 Z = −1405 mm 处再转向短唇，各段横向共面。

前挡和尾门玻璃各在中段设置中线与左右两个取点，避免玻璃在座位正前方或正后方内凹。各片侧窗保留两个内部取点。用各自的网格拟合二次曲面，将切面法线按顶点索引导出。车流沿用玩家车的玻璃法线。窗框、车柱、车顶和灯罩保持平面着色。[条纹光对照](checks/model-glass.png)采用本轮调整前后的游戏装配网格，每车玻璃由 40 面增至 48 面。

从正上方向下测量，取两端点连线与玻璃在纵向中点的高差。中线上前挡为 14.7 mm、后窗为 21.0 mm，距中线左右各 400 mm 处分别为 15.2 mm、15.9 mm。测量区间见[车窗测试](../../../tests/vehicle-windows.test.mjs)。

前后灯按外罩切入翼子板，共用转折边。每侧各保留连续的白色前灯和红色尾灯。下表为同一离地高度的线稿读数，单位 mm。正、后视给出距中线的横向范围，侧视给出距两轴中点的纵向距离，前后均取绝对值。

灯罩 | 离地高度 | 横向范围 | 纵向范围
--- | ---: | ---: | ---:
前灯 | 640 | 362–770 | 1715–1973
前灯 | 670 | 371–785 | 1665–1967
前灯 | 700 | 386–794 | 1618–1955
尾灯 | 840 | 498–725 | 1788–1993
尾灯 | 910 | 507–722 | 1731–1986
尾灯 | 960 | 512–691 | 1751–1977

## 投影对照

橙色为原厂线稿，蓝色为游戏实际装配的网格轮廓、材质交界和主要折边。本轮对照从 548 面的五门模型开始，两版共用比例、原点与相机。车窗内部的座椅、灯芯和天线等细节仅在线稿中出现。

视角 | 原模型叠图 | 新模型叠图 | 游戏网格正投影
--- | --- | --- | ---
正视 | [改前](checks/overlay-before-front.png) | [改后](checks/overlay-after-front.png) | [正视模型](checks/model-front.png)
侧视 | [改前](checks/overlay-before-side.png) | [改后](checks/overlay-after-side.png) | [侧视模型](checks/model-side.png)
后视 | [改前](checks/overlay-before-rear.png) | [改后](checks/overlay-after-rear.png) | [后视模型](checks/model-rear.png)
俯视 | [改前](checks/overlay-before-top.png) | [改后](checks/overlay-after-top.png) | [俯视模型](checks/model-top.png)

俯视按左右两侧车漆外缘量半宽，排除车轮和后视镜。23 个截面的平均绝对偏差为 5.6 mm。前段、中段和后段的最大偏差分别为 8.7、12.9、12.8 mm。下表为近似取点，单位 mm。

基准 | 纵向取点 | 线稿半宽
--- | --- | ---
距前杠向后 | 50 / 100 / 150 / 200 / 250 | 441 / 555 / 634 / 697 / 739
距前杠向后 | 300 / 400 / 500 / 600 / 750 | 781 / 833 / 845 / 853 / 857
相对两轴中点 Z | 1000 / 500 / 0 / −500 / −1000 | 860 / 857 / 860 / 857 / 865
距后杠向前 | 100 / 180 / 250 / 300 | 604 / 708 / 748 / 766
距后杠向前 | 400 / 500 / 650 / 800 | 806 / 841 / 860 / 867

## 导出和复核

[独立场景](docs/E87.blend)内嵌四视图。用 Blender 5.0.1 在项目根目录运行下列命令可重建车身并校验游戏数据。

```sh
out="$(mktemp -d)"
blender -b --factory-startup --python-exit-code 1 -P reference/blueprints/BMW-E87-120i/docs/model.py -- "$out"
cmp "$out/e87-mesh.mjs" src/js/simulation/vehicle-dynamics/e87-mesh.mjs
```

[脚本](docs/model.py)在 Blender 中以 (X, −Z, Y) 建立车身，检查平面共面性、面朝向、接缝、退化面和非相邻面交叉，再以游戏坐标导出[索引网格、玻璃法线和窗框轮廓](../../../src/js/simulation/vehicle-dynamics/e87-mesh.mjs)。输出目录还包含场景和逐面坐标 `draft.json`。更改形状时同步核对[车身包络与接触点](../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs)。

游戏实测 **500 个三角面**，车身、车顶与窗框 282 面，内衬、底板和深色饰件 78 面，玻璃 48 面，灯罩 32 面，镜壳和镜面 8 面，格栅、金属件和牌照 52 面。镜座计入深色饰件，车轮单独装配。游戏中的 12 个材质组逐面还原后与 Blender 导出的坐标偏差小于 0.001 mm。

[车身测试](../../../tests/vehicle-dimensions.test.mjs)检查左右灯罩边缘的接缝及正对、斜向 35°、侧向 90° 的可见性，并检查前杠开口、排气、后窗、肩线和车流玻璃。[车窗测试](../../../tests/vehicle-windows.test.mjs)检查侧窗连通和各片玻璃的拱度。

最大胎宽和最大半径组合按前轮 27 个转向位置扫掠，降低 0 / 20 / 40 mm 时，前轮最小间隙依次为 30.4 / 22.3 / 14.1 mm，后轮为 44.5 / 33.4 / 18.1 mm。另以 225/45 R17 对比改装前后的同款车流碰撞与轮胎状态。车库缩略图与 Swift ZC21S、E82 对照，并复核左右后斜视、移动光源、昼夜追车与制动时的灯面。

## 灯罩轮廓

[同代车型照片](https://www.carsensor.net/catalog/bmw/1_series/F001/)用于核对灯罩边界。改款五门版上沿略拱，灯角转到翼子板。双门版的灯眉更平直。
