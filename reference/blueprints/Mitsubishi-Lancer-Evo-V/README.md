# Mitsubishi Lancer Evolution V GSR · GF-CP9A

游戏编号 `evo5`，1998 年 1 月日规四门三厢，GSR 5MT，无天窗，原厂色选蒲公英黄。在三菱拉力车组搜 `EV05`、`EVO 5` 或「进化五代」可直达。与[六代](../Mitsubishi-Lancer-Evo-VI/README.md)共用 CP9A 车型卡，分别保存改装和成绩。

[四视叠图](checks/model-overlay.png) · [实车同机位](checks/model-comparison.png) · [六个斜视角](checks/model-quarters.png) · [灯罩放大](checks/model-lamps.png) · [旋转光源](checks/model-light.png) · [独立场景](docs/CP9A-V.blend) · [共用建模与复现](../cp9a/README.md)

## 实车型号

按 [1998 年 GSR 目录](https://www.carsensor.net/catalog/mitsubishi/lancer_evolution/F002/M002G001/)与三菱技术手册 GF-CP9A SNGF **028** 标定。[原始手册 N9806CNCP9](source-N9806CNCP9.pdf) 的 [PDF 第 116、118、121 页](https://www.tuningevo.club/manuals/EVO_4-5/1998_Lancer_Evo_4_and_Evo_5_Technical_Information_Manual.pdf#page=116)给出车身、轴荷和传动数据。仅取标有 EVOLUTION-V 的图表，排除同册 CN9A 和小轮辋 RS。悬长及轮拱处宽度另核[三菱 FIA A-5585 第 2 页](https://historicdb.fia.com/sites/default/files/car_attachment/1601044202/homologation_form_number_5585_group_a.pdf#page=2)。

长 × 宽 × 高 | 轴距 | 前 / 后悬 | 前 / 后轮距 | 前 / 后轴荷 | 轮胎与轮辋
--- | --- | --- | --- | --- | ---
4350 × 1770 × 1415 mm | 2510 mm | 890 / 950 mm | 1510 / 1505 mm | 820 / 540 kg | 225/45 ZR17，17 × 7.5JJ，ET38

- [动力与涂装](vehicle.json)采用 1360 kg、4G63 1997 cm³ 单涡轮双涡管、全时四驱。手册第 18、111、121 页对应发动机曲线、滚动半径和齿比，车库峰值 280 PS / 6500 rpm、373 N·m / 3000 rpm。原厂游戏基线 0–100 km/h 为 5.13 s，80–120 km/h 连续加速为 3.36 s。
- [轮组](wheels.json)用第 79 页及[孔距和偏距表](https://cars-japan.net/wheel/n004100957.html)的 17 英寸组合。原厂 A 为银色六对双辐，见[六代增补册第 20 页的 V 对照图](docs/N9806CNCP9-A.pdf#page=20)。B 灰色十二辐、C 白色六辐、D 金色五辐为风格选款。
- [制动](brakes.json)按第 83–84 页录入前四后双活塞 Brembo 和通风盘。[转向与定位](steering.json)查第 70、75、80、138 页及[维修手册](https://www.cc4a.ch/images/PDF/1998_Lancer_Evo_4_and_Evo_5_Workshop_Manual.pdf)第 241、251–252、307 页。[本地维修手册](docs/workshop.pdf)中 37A-2 列出前轮内外转角。

## 线稿与标定

四张图均裁自[技术手册第 106 页，书内 8-4](https://www.tuningevo.club/manuals/EVO_4-5/1998_Lancer_Evo_4_and_Evo_5_Technical_Information_Manual.pdf#page=106)。采用大尾翼、加宽翼子板和 17 英寸轮组的轮廓。侧视前后门把手、后门开口、门缝及 B 柱可辨。正、后、俯视由同页车型标注、轮拱与大翼确认。排除尺寸引线、内部座椅轮廓和选装件的重影。

[取点记录](docs/stations.json)中的裁框按 PDF 108 dpi 页面左上角记像素，顺序为左、上、右、下。原分图按 432 dpi 输出，未镜像或变形。下表 u、v 在分图内从左上角起算。

分图 | 裁框 | 对齐基准（px） | px/m
--- | --- | --- | ---:
[正](front.png) | 323,485,531,648 | 中线 u 418，接地 v 600，宽约 668 | 377.401
[侧](side.png) | 636,485,1068,646 | 轮心 u 374 / 1328，中点 851，接地 v 588 | 380.080
[后](rear.png) | 322,150,529,312 | 中线 u 417，接地 v 581，宽约 675 | 381.356
[俯](top.png) | 629,136,1072,343 | 中线 v 412，两轴中点 u 873.51，前后杠 u 52 / 1718 | 382.989

- 侧图两端 u 约 32 / 1696，轴距占比 954 / 1664 ≈ 0.573，实车为 2510 / 4350 ≈ 0.577。图上前、后轮接地 v 约 589 / 587，取平均。扫描线宽及偏斜造成的差异保留在叠图中，车长、悬长以实车资料为准。
- 正后图沿相反方向看，车顶约 v 65 / 47，按各自车宽换算约 1418 / 1400 mm。镜外缘距中线约 360 px，轮胎外缘约 330 px，两侧接地线大致同高。去掉标注后未见明显透视汇聚。俯图车头朝左，车头至车尾的中线从 v 约 417 漂移至 407，取平均并对读左右边缘。两轴中点按距车头 2145 mm 定位。
- 第 96 页给出外扩后轮眉与大包围，第 107 页提供灯具安装高度。车头向后 50 / 150 / 400 mm，俯图半宽约 475 / 670 / 840 mm。前灯下沿和前杠各自收转，大圆雾灯中心取 |X| 487、Y 390 mm。前号牌居中，雾灯外侧各留一进气口。厢盖上保留一片高翼、两块带折角的端板和通透下方，尾管为车身左侧单出。

## 三菱实拍与装配

照片均来自[三菱汽车历史档案](https://www.mitsubishi-motors.com/en/company/history/car/)，为同代四门量产车。银车与黄车的涂装差异用于核对折面，实拍只作造型复核。

本地照片 | 原图与核对部位
--- | ---
[银车前斜](photos/front-quarter-silver.jpg) | [103_01](https://www.mitsubishi-motors.com/en/company/history/car/images/103_01.jpg) · 灯角、轮眉与镜壳
[前斜高机位](photos/front-high.jpg) | [103_02](https://www.mitsubishi-motors.com/en/company/history/car/images/103_02.jpg) · 机盖散热口、车顶与风挡
[黄车前斜](photos/front-quarter.jpg) | [103_03](https://www.mitsubishi-motors.com/en/company/history/car/images/103_03.jpg) · 正面大雾灯、牌照、轮面，拟合偏航 35.83°、俯仰 −0.02°
[银车后斜](photos/rear-quarter.jpg) | [103_04](https://www.mitsubishi-motors.com/en/company/history/car/images/103_04.jpg) · 后窗、翼座、灯角和后杠，拟合偏航 134.15°、俯仰 3.37°

按[建模脚本](../cp9a/model.py)生成[唯一游戏网格](../../../src/js/simulation/vehicle-dynamics/evo5-mesh.mjs)。以 EVO III 为粒度参照，按标准档扩展，保留外扩轮眉、灯杯、立体尾翼和中空尾管。原厂车壳共 **826 个三角面**，含 `wing` 68、`accent` 42，其余分组与六代见[共用记录](../cp9a/README.md)。拆翼 758 面，低翼 802 面，GT 翼 810 面，轮组另计。对照[首轮草模](checks/model-draft-overlay.png)与[最终装配](checks/model-overlay.png)，轮眉上缘改用短平段，镜座缩短。分视角查看[正](checks/model-front.png)、[侧](checks/model-side.png)、[后](checks/model-rear.png)、[俯](checks/model-top.png)。
