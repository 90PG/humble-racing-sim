# Nissan GT-R R35（2007）

游戏编号 `r35`，日规双门四驱量产车。[CarSensor 市售配置](https://www.carsensor.net/catalog/nissan/gt_r/F001/M001G001/) · [Goo-net 齿比与发动机参数](https://www.goo-net.com/catalog/NISSAN/GTR/10043801/)。[日产原厂资料](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/418_nissan_gt-r.html)给出的整备质量为 1740 kg。VR38DETT V6 双涡轮，六速双离合，480 PS / 6400 rpm，588 N·m / 3200–5200 rpm。前轮 255/40 R20、9.5J，后轮 285/35 R20、10.5J。

长宽高 4655 × 1895 × 1370 mm，轴距 2780 mm，前后轮距 1590 / 1600 mm。按侧视图估计前后悬为 955 / 920 mm。

## 本地建模资料

[Outlines 四视图](https://getoutlines.com/blueprints/7273/2008-nissan-skyline-r35-gt-r-coupe-blueprints) · [完整原图](source-7273.gif) · [正](front.png) · [侧](side.png) · [后](rear.png) · [俯](top.png)

正、侧、后、俯的裁切框依次为 `0,0,293,215 · 294,0,639,205 · 0,265,293,220 · 293,211,640,282`，每组为原图左上角 x、y 与宽、高，单位为像素。保留原比例，侧视和俯视车头向左。侧面每侧只有一个车门开口。前后图按不含镜壳的车宽对中，侧视以轮心中点和地面定原点，俯视按全长和前悬定轴线。正后图的轮胎和镜体外缘存在绘图差异，未对分图拉伸。日规 2007 年 12 月发售。借用 2008 年前期量产车四视图的轮廓、进气口和灯组，按日产名称独立称 GT-R。保留宽中网、上挑前灯、双机盖开口、前轮后方出风口、低翼和四出排气。侧视轮心约 137 / 505 px，正后视车宽各约 259 px，俯视全长约 625 px。

CarSensor 当期车型目录图用于核对外形和仪表布局，照片未单独标明选装件。[前斜](photos/front-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S154/NI_S154_F001_M001_1_L.jpg)） · [后斜](photos/rear-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S154/NI_S154_F001_M001_2_L.jpg)） · [座舱](photos/cockpit.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S154/NI_S154_F001_M001_3_L.jpg)）。参考媒体仅供本地检查。

## 模型与验收

[标定坐标](docs/stations.json) · [Blender 脚本](../Nissan-Skyline-BNR32/docs/model.py) · [独立场景](docs/R35.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r35-mesh.mjs)

R32 和 R35 共用导出脚本，以 `r35` 读取本车数据。在独立 Blender 场景内按四视图建模，转换为游戏的 Y 向上、Z 向前坐标系。通过项目规定的后台审核流程导出到独立目录，核对后同步。使用[装配脚本](../Toyota-GR86/docs/assembly.mjs)输出两车的游戏网格 JSON，再将目录传给[投影检查](../Nissan-Skyline-BNR32/docs/checks.py)。原厂车身 494 个三角面，计入尾翼、灯、玻璃和镜壳，不计车轮。装配前后顶点误差小于 0.001 mm。

[四视叠图](checks/model-overlay.png) · [左右斜视](checks/model-quarters.png) · [实车对照](checks/model-photos.png) · [灯组](checks/model-lamps.png) · [四向光照](checks/model-light.png)

蓝线为游戏装配，橙线为参考。实车机位由两轴、车顶和车身端点估计。低模简化了门缝、车侧折线及后杠下沿，轮拱为降低车身和满舵留出空间。

## 动力与路试

[发动机曲线](../../gt-r-powertrains.md)按 08MY 原厂曲线与日规首发参数拟合。按[三挡轮上测功、原配轮组质量与日规车路试](../../gt-r-powertrains.md#r35-传动标定)估算传动系数和转动惯量。四驱分配、差速器、换挡时间、极速与悬架采用游戏估值。[原厂物理基线](../../physics-baseline.json)中 0–100 km/h 为 3.60 秒，80–120 km/h 连续加速为 2.29 秒。[直线回归测试](../../../tests/skyline-gtr.test.mjs)中干地静止起步 400 米为 11.68 秒，四分之一英里为 11.73 秒，均未扣除首英尺。[路试对照](../../gt-r-powertrains.md#r35-分段与计时口径)另列扣除首英尺后的用时及冲线速度。

[返回车型索引](../README.md)
