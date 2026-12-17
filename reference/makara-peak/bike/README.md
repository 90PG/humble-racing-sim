# Mākara 29

**几何原型为 Specialized Stumpjumper EVO Comp（S3）。** Mākara 29 是游戏中的车型名。车架网格、涂装和悬挂连杆由项目自行建模。

尺寸取自 [Specialized Stumpjumper EVO Comp 官方几何表和部件表](https://www.specialized.com/us/en/stumpjumper-evo-comp-sram-gx-eagle-fox-rhythm/p/199749) 的 S3 尺码。未使用厂商网格、标识或贴图。

| 项目 | 采用值与依据 |
| --- | --- |
| 车架 | 轴距 1216 mm、后下叉 438 mm、前伸量 448 mm、堆高 626 mm、中轴高 340 mm、头管角 64.5°。按这些尺寸布置前三角，站点截面和涂装自行设计。 |
| 操控 | 曲柄 170 mm、把立 50 mm，车把宽 780 mm 取部件表，几何表标为 800 mm。 |
| 悬挂 | 前叉 160 mm、后轮 150 mm。摇臂、连杆和气室的枢轴及运动为简化估计。 |
| 车轮 | 前 32 辐、后 28 辐，622 mm 胎圈直径，30 mm 内宽。游戏选配 29 × 2.4 外胎，参考车型原配 2.3。估计外径 744 mm，轴距加外径给出总长 1960 mm。 |
| 人车 | 估计车重 15 kg，骑手按项目统一取 75 kg，座面高 992 mm。 |
| 传动 | 32 齿牙盘配 10–52 齿十二速飞轮。70–101 rpm 自动选挡，踩踏功率上限 400 W。力矩上限、阻尼、抓地力和风阻均为游戏调校值。 |

[frame.py](frame.py) 在 Blender 里生成异形管截面、封盖和连接片，将三角网按 0.1 mm 精度烘焙到 [mtb-frame.mjs](../../../src/js/simulation/vehicle-dynamics/mtb-frame.mjs)。在仓库根目录运行以下命令即可重新生成。游戏运行时直接读取网格。

```sh
blender --background --python-exit-code 1 --python reference/makara-peak/bike/frame.py
```

车轮、避震机构、变速器和曲柄在 [311-mountain-bike.js](../../../src/js/presentation/three-renderer/311-mountain-bike.js) 装配。自行车、摩托和敞篷汽车都调用 [buildDriver](../../../src/js/presentation/three-renderer/300-car-body.js)，使用同一组关节、服装截面和头盔。自行车将把套和脚踏的实时位置交给共用人物，按肘、膝弯曲方向解算手脚位置。颜色和骑手显隐沿用现有按车型存档。

[骑行物理](../../../src/js/simulation/vehicle-dynamics/mountain-bike-motion.mjs) 采用 240 Hz 步进。两轮独立采样路面，弹簧阻尼器仅在接触时受力，刹车向前叉转移载荷。车辆在低速自动保持平衡，停车不倒溜。手动骑行时车把只接收玩家的转向输入。建议在急弯前减速。未模拟摔车、骑手疲劳及完整的多连杆受力。

## 骑手装备

全盔外形参考 [Fox Proframe](https://www.foxracing.com/product/proframe-helmet/31468.html)。保留后脑包覆、上扬帽檐、开放式护颚和独立护目镜。各截面按游戏骑手头部估算，通风口与镜带简化，镜片颜色自定。模型由共用驾驶员的头部关节驱动。
