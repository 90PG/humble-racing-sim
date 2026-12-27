# Mitsubishi Lancer Evolution VI GSR · GF-CP9A

游戏编号 `evo6`，1999 年 1 月日规四门三厢，GSR 5MT，无天窗，原厂色选兰斯蓝。采用首发版包围和双层尾翼。2000 年 Tommi Mäkinen Edition 的前杠、灯位和轮圈不在本车范围。搜 `EVO6`、`Evo VI` 或「进化六代」可直达，与[五代](../Mitsubishi-Lancer-Evo-V/README.md)在 CP9A 卡内分别选择和改装。

[四视叠图](checks/model-overlay.png) · [实车同机位](checks/model-comparison.png) · [六个斜视角](checks/model-quarters.png) · [灯罩放大](checks/model-lamps.png) · [旋转光源](checks/model-light.png) · [独立场景](docs/CP9A-VI.blend) · [共用建模与复现](../cp9a/README.md)

## 实车型号

[1999 年 GSR 目录](https://www.carsensor.net/catalog/mitsubishi/lancer_evolution/F002/M003G001/)与三菱[技术增补册 N9806CNCP9-A](source-N9806CNCP9-A.pdf)的 [PDF 第 36–38 页](https://www.tuningevo.club/manuals/EVO_6/1999_Lancer_Evo_6_Technical_Infomation_Manual.pdf#page=36)给出车身、轴荷与传动数据。取 GF-CP9A SNGF **052**。对照六代线稿后沿用 [FIA A-5585](https://historicdb.fia.com/sites/default/files/car_attachment/1601044202/homologation_form_number_5585_group_a.pdf#page=2) 的 CP9A 轴距、悬长和轮拱处宽度。

长 × 宽 × 高 | 轴距 | 前 / 后悬 | 前 / 后轮距 | 前 / 后轴荷 | 轮胎与轮辋
--- | --- | --- | --- | --- | ---
4350 × 1770 × 1415 mm | 2510 mm | 890 / 950 mm | 1510 / 1505 mm | 820 / 540 kg | 225/45 ZR17，17 × 7.5JJ，ET38

- [动力与涂装](vehicle.json)采用 1360 kg、4G63 1997 cm³ 单涡轮双涡管、全时四驱。第 5–6 页列出相对五代的改动，钛铝合金涡轮为 RS 专用。车库峰值 280 PS / 6500 rpm、373 N·m / 3000 rpm。原厂游戏基线 0–100 km/h 为 5.13 s，80–120 km/h 连续加速为 3.36 s。
- [轮组](wheels.json)取第 20、41 页的 17 英寸 GSR、[孔距和偏距](https://cars-japan.net/wheel/yea00400101999.html)。A 按新款银色十五辐建模。B 枪灰双五辐、C 白色八辐、D 铜色十辐为风格选款。
- [制动](brakes.json)按[五代基础册](docs/N9806CNCP9.pdf#page=83)第 83–84 页和六代第 21 页录入。六代对 Brembo 销和垫片的修订保留相同的盘钳规格。第 18–19 页确认前滚心下移、铝合金后悬臂和后减振器行程加长，建模时小幅降低前侧倾刚度占比，增加 10 mm 后行程，两项幅度均为估计。
- [转向与定位](steering.json)的最小转弯半径见本册第 38 页。其余转角、总圈数、前后定位和轮胎有效滚动半径，依照[六代维修增补册](https://www.cc4a.ch/images/PDF/1999_Lancer_Evo_6_Workshop_Manual.pdf)与基础册的关系，参考[五代维修手册](docs/workshop-V.pdf)和[技术手册第 80、111、138 页](https://www.tuningevo.club/manuals/EVO_4-5/1998_Lancer_Evo_4_and_Evo_5_Technical_Information_Manual.pdf#page=80)。相关项标为同车系参考。[本地增补册](docs/workshop.pdf)保留原文。

## 线稿与标定

四张图均取自[六代技术增补册第 34 页，书内 8-2](https://www.tuningevo.club/manuals/EVO_6/1999_Lancer_Evo_6_Technical_Infomation_Manual.pdf#page=34)。侧图的前后把手、车门开口、门缝和 B 柱对应四门三厢。正、后、俯视用同页的车型标注、偏置牌架、外侧雾灯和大翼轮廓交叉核对。选用 17 英寸、大尾翼组合。略去图中的座椅剖线、尺寸引线和普通尾翼重影。

[取点记录](docs/stations.json)的裁框以 108 dpi 的 PDF 页面左上角为原点，顺序为左、上、右、下。分图按 432 dpi 输出，车头向左，未做镜像或局部缩放。下表 u、v 均从分图左上角起算。

分图 | 裁框 | 对齐基准（px） | px/m
--- | --- | --- | ---:
[正](front.png) | 287,522,488,681 | 中线 u 391，接地 v 592，宽约 670 | 378.531
[侧](side.png) | 536,525,970,682 | 轮心 u 376 / 1339，中点 857.5，接地 v 581 | 383.665
[后](rear.png) | 282,199,487,360 | 中线 u 412，接地 v 586，宽约 676 | 381.921
[俯](top.png) | 535,193,974,392 | 中线 v 394，轴心中点 u 862.48，前后杠 u 39 / 1709 | 383.908

- 侧图前后杠 u 约 32 / 1705，轴距占比 963 / 1673 ≈ 0.576，实车为 2510 / 4350 ≈ 0.577。接地线 v 约 578 / 584，取均值。两端悬长分别读得约 897 / 954 mm，采用实车基准 890 / 950 mm。
- 正、后图车顶 v 约 61 / 50，按各图车宽标定高约 1403 / 1403 mm。两侧轮胎接近轮眉外缘，展开的镜体均略宽于翼子板。沿车身中线反向对读，排除图上文字后轮廓相符，未见明显汇聚。俯视两轴中点按距前端 2145 mm 定位。车头起 50 / 150 / 400 mm 处图上半宽约 390 / 720 / 832 mm。
- 第 26–27 页用于区分六代前保险杠、下唇及双层尾翼，第 35 页核对各灯高度。小雾灯移至 |X| 668、Y 395 mm，两侧进风口收在灯内侧，牌照移至车身左侧。后翼双层独立翼面，下翼抬高中部，保留中央短支撑和左右锥形端板。后窗、厢盖、尾灯与后杠按六代四视单独复核，尾管仍为左侧单出。

## 三菱实拍与装配

照片均来自[三菱汽车历史档案](https://www.mitsubishi-motors.com/en/company/history/car/)。同代四门车的带雾灯罩照片只核对轮廓，最终灯面按无罩蓝车制作。

本地照片 | 原图与核对部位
--- | ---
[蓝车前斜](photos/front-quarter.jpg) | [109_01](https://www.mitsubishi-motors.com/en/company/history/car/images/109_01.jpg) · 牌架、格栅、雾灯、轮面，拟合偏航 34.97°、俯仰 2.27°
[行驶中后斜](photos/rear-quarter-moving.jpg) | [109_02](https://www.mitsubishi-motors.com/en/company/history/car/images/109_02.jpg) · 后轮眉、翼端板和后杠下缘
[带灯罩前斜](photos/front-fog-covers.jpg) | [109_03](https://www.mitsubishi-motors.com/en/company/history/car/images/109_03.jpg) · 包围外角和前唇
[蓝车后斜](photos/rear-quarter.jpg) | [109_04](https://www.mitsubishi-motors.com/en/company/history/car/images/109_04.jpg) · 后窗、下层翼、厢盖和灯角，拟合偏航 127.20°、俯仰 0.82°

[脚本](../cp9a/model.py)生成[唯一游戏网格](../../../src/js/simulation/vehicle-dynamics/evo6-mesh.mjs)。按 EVO III 的表现粒度扩展标准档，额外保留双层翼的厚度、翼间开口、灯杯和中空尾管。原厂车壳共 **866 个三角面**，含 `wing` 112、`accent` 38，其余见[共用分组统计](../cp9a/README.md)。拆翼 754 面，低翼 798 面，GT 翼 806 面，轮组另计。对照[首轮草模](checks/model-draft-overlay.png)与[最终装配](checks/model-overlay.png)，调整了轮眉顶点和镜座长度。分视角查看[正](checks/model-front.png)、[侧](checks/model-side.png)、[后](checks/model-rear.png)、[俯](checks/model-top.png)。
