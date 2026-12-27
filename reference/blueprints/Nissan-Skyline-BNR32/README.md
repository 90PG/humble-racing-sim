# Nissan Skyline GT-R BNR32（1989）

游戏编号 `r32`，日规双门四驱量产车。[CarSensor 市售配置](https://www.carsensor.net/catalog/nissan/skyline_gt-r/F001/M001G001/) · [Goo-net 齿比与发动机参数](https://www.goo-net.com/catalog/NISSAN/SKYLINE/1501472/)。[日产原厂资料](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/skyline_gt-r_1989.html)给出的整备质量为 1430 kg。RB26DETT 直列六缸双涡轮，五速手动，280 PS / 6800 rpm，353 N·m / 4400 rpm。前后均为 225/50 R16、8J 五辐轮圈。

长宽高 4545 × 1755 × 1340 mm，轴距 2615 mm，前后轮距 1480 / 1480 mm。按侧视图估计前后悬为 947.5 / 982.5 mm。

## 本地建模资料

[Outlines 四视图](https://getoutlines.com/blueprints/7169/1989-nissan-skyline-gt-r-r32-coupe-blueprints) · [完整原图](source-7169.gif) · [正](front.png) · [侧](side.png) · [后](rear.png) · [俯](top.png)

正、侧、后、俯的裁切框依次为 `0,175,180,135 · 175,176,371,134 · 0,0,180,160 · 180,0,366,170`，每组为原图左上角 x、y 与宽、高，单位为像素。保留原比例，侧视和俯视车头向左。侧面每侧只有一个车门开口。前后图按不含镜壳的车宽对中，侧视以轮心中点和地面定原点，俯视按全长和前悬定轴线。正后图的轮胎和镜体外缘存在绘图差异，未对分图拉伸。保留低而窄的上格栅、平直前灯、近等大的两对圆尾灯及低尾翼。原图像素较少，后视镜和灯座以同代前后斜照辅助估计。侧视轮心约 84 / 289 px，前后视车身宽各约 139 px，俯视全长约 360 px。

CarSensor 当期车型目录图用于核对外形和仪表布局，照片未单独标明选装件。[前斜](photos/front-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F001_M001_1_L.jpg)） · [后斜](photos/rear-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F001_M001_2_L.jpg)） · [座舱](photos/cockpit.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F001_M001_3_L.jpg)）。参考媒体仅供本地检查。

## 模型与验收

[标定坐标](docs/stations.json) · [Blender 脚本](docs/model.py) · [独立场景](docs/BNR32.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r32-mesh.mjs)

R32 和 R35 共用导出脚本，以 `r32` 读取本车数据。在独立 Blender 场景内按四视图建模，转换为游戏的 Y 向上、Z 向前坐标系。通过项目规定的后台审核流程导出到独立目录，核对后同步。使用[装配脚本](../Toyota-GR86/docs/assembly.mjs)输出两车的游戏网格 JSON，再将目录传给[投影检查](docs/checks.py)。原厂车身 446 个三角面，计入尾翼、灯、玻璃和镜壳，不计车轮。装配前后顶点误差小于 0.001 mm。

[四视叠图](checks/model-overlay.png) · [左右斜视](checks/model-quarters.png) · [实车对照](checks/model-photos.png) · [灯组](checks/model-lamps.png) · [四向光照](checks/model-light.png)

蓝线为游戏装配，橙线为参考。实车机位由两轴、车顶和车身端点估计。低模简化了门缝、车侧折线及后杠下沿，轮拱为降低车身和满舵留出空间。四驱分配、差速器、极速与悬架采用游戏估值。

## 市售车加速标定

[《Car Graphic》路试（Shinoda Automobile 转述的长期测试）](https://www.shinodaautomobile.com/Details/49y37bvh6hkm7yqeqpg8e5gvnq)记录的 0–100 km/h 为 4.9 秒，静止起步 400 米为 13.2 秒。R32 与 R34 的数据来自不同场次。标定保留目录中的质量、齿比和发动机峰值，按[日产手册](../../gt-r-powertrains.md)读取扭矩曲线，按 NISMO 原厂飞轮资料取与 R33 相同的发动机侧等效惯量，固定起步与换挡参数，再按两项成绩拟合传动系数。

游戏内用原厂配置、干燥柏油、最佳胎温和驾驶辅助，从静止全油门起步。[物理基线](../../physics-baseline.json)中 0–100 km/h 为 4.90 秒，80–120 km/h 连续加速为 3.29 秒。[直线回归测试](../../../tests/skyline-gtr.test.mjs)中 400 米用时 13.23 秒，按[分挡升挡点](../../gt-r-powertrains.md#各挡升挡点)跑完[四分之一英里](../../gt-r-powertrains.md#实测对照)用时 13.29 秒。

[返回车型索引](../README.md)
