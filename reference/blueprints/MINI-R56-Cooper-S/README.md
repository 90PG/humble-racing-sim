# MINI Cooper S R56 · 2010

`r56` · 欧规改款前 N18 1.6 涡轮增压 · 三门掀背 · 前驱 6MT

[交互叠图](../mini/review.html#r56) · [Blender 源文件](docs/R56.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r56-mesh.mjs) · [车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [JCW 版](../MINI-R56-JCW/README.md) · [可选赛车条纹](checks/model-stripes.png)

长 × 宽 × 高 3714 × 1683 × 1407 mm，轴距 2467 mm，前 / 后悬 682 / 565 mm，前 / 后轮距 1453 / 1461 mm。车宽不含外后视镜。两轴原配 195/55 R16、6.5J。

按精细档重建。车身保留 782 个 Blender 可编辑面，三角化后为 1068 面。游戏装入双尾管、管腔、开孔及原厂短翼后为 **1228 面**，拆翼 1192 面。轮组与驾驶员另计。见[分组与验收方法](../mini/README.md#面数与装配)。

## 复核记录

[第一次反馈原图](checks/model-first-review.png) · [前后侧轮廓](checks/model-contours.png) · [四视叠图](checks/model-overlay.png) · [重建前后](checks/model-comparison.png) · [车头](checks/model-front-comparison.png) · [车尾](checks/model-camera-comparison.png) · [减面线框](checks/model-cleanup.png) · [斜视](checks/model-views.png) · [实车同机位](checks/model-photos.png) · [车库拆翼](checks/model-garage.png)

[车身建模脚本](../mini/r56.py)分别求出机盖折面与内外灯座的交线，再接到上格栅和保险杠。以两轴中点为原点，Z = 1345 / 1440 mm 处的灯肩分别比机盖内侧高 34.0 / 39.5 mm。Z = 1800 mm 处的机盖轮廓从图纸读出约 735 mm，实装 734 mm。车顶收窄，离地 1300 mm 处的单侧半宽为 568 mm，图纸约 567 mm。

后窗、尾门和后杠用独立的纵剖线定位。离地 600 mm 的尾门距原点 1711 mm，后杠最远处为 1798.5 mm。离地 795 mm 的尾灯前后边约在后方 1526 / 1621 mm，网格为 1524 / 1615 mm。短翼与镜壳随车顶变色。初版重建的 1330 个实装三角面经合并共面区域和重排交线后减少 102 个。没有重复面或面积低于 100 mm² 的三角面。

[截面记录](docs/stations.csv)中前 / 中 / 后三段的单侧最大半宽误差为 3.3 / 4.7 / 3.6 mm。按两端保险杠和轴心定位 23 个截面，左右均检查。半宽容差 20 mm。风挡四道边缘按前下、前上、后上、后下排列，数值分别为中线与两侧 400 mm 处的 Z 坐标。实装为 938 / 880、497 / 421、−1331 / −1280、−1583 / −1551 mm。边缘容差 25 mm。

灯罩取外沿。前灯取离地 640、730、808 mm，尾灯取 700、795、878 mm，尾灯右侧紧邻的尾门缝另计。正对、斜向 35° 和侧视的遮挡检查使用游戏实装网格。前后斜照估计机位依次为偏航 −30.0°、俯角 4.4°、距离 4.17 m，以及偏航 +146.5°、俯角 7.9°、距离 5.16 m。照片与游戏模型的轮圈、色卡、附件可能不同。车身下降 0 / 20 / 40 mm 时，转向扫掠的最小间隙分别为 34.3 / 34.3 / 20.9 mm。

## 四视图与实车

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

- [MINI 2006 年发布资料，PDF 第 72 页、印刷页 73](https://www.autospies.com/images/users/Agent001/presskit_new_mini_engl_fv.pdf#page=72) · [原件](source-mini-2006.pdf)。使用三门 Cooper S 的改款前外形。侧视每边一扇长门，俯视只有一对车门把手。2006 年图纸仅用于车身，发动机按 2010 年资料。
- 长边渲染至 4500 px，按左、上、宽、高裁出正视 (861, 1098, 966, 747)、后视 (1911, 1098, 960, 747)、侧视 (969, 2190, 1830, 750)、俯视 (969, 3144, 1830, 972)。正、后视原点 (486, 724.5)、(478.5, 724.5)，车宽 801 px。侧视原点 (941.5, 725)，轴距 1172 px。俯视原点 (941, 485.5)，全长 1761 px。保持原图方向与纵横比。
- [2009 年改款前三门 Cooper S](https://bringatrailer.com/listing/2009-mini-cooper-s-5/) 的[前斜视](photos/front-three-quarter-2009.jpg)、[后斜视](photos/rear-three-quarter-2009.jpg)和[侧视](photos/side-2009.jpg)用于核对灯座、翼板、腰线和后杠。美规反光标、选装轮圈和车漆不作为欧规配置。
- [2007 年美版手册，第 3 页](https://www.auto-brochures.com/makes/Mini/Mini_US%202007.pdf#page=3) · [本地手册](docs/mini-us-2007.pdf) · [前部照片](photos/front-2007.jpg)。另存改款后[前视](photos/front-lci.jpg)和[后视](photos/rear-lci.jpg)，来源为 Carsensor [前部](https://ccsrpcma.carsensor.net/CSphoto/cat/MN/S001/MN_S001_F002_M004_1_L.jpg)与[后部](https://ccsrpcma.carsensor.net/CSphoto/cat/MN/S001/MN_S001_F002_M004_2_L.jpg)。改款后照片仅用于识别代际差异，不用于画本车包围。

## 动力与轮组

[BMW 2010 年 Cooper S 参数表](https://www.press.bmwgroup.com/deutschland/article/attachment/T0076947DE/114926)给出 135 kW / 5500 rpm（184 PS），240 Nm / 1600–5000 rpm，DIN 质量 1130 kg。按持续扭矩平台建曲线，不额外叠加短时超增压。6MT 齿比为 3.308、2.130、1.483、1.139、0.949、0.816，主减速比 3.706。倒挡按 3.231 × 3.706 录入。实装模拟 0–100 km/h 约 7.33 s。

[Brembo R56 Cooper S 目录](https://www.bremboparts.com/europe/en/catalogue/mini-mini-r56-cooper-s/000033054-1)用于核对前 294 × 22 mm 通风盘、后 259 × 10 mm 实心盘。四孔轮面，原厂 A 用五辐近似。中置双出中心高 262 mm。

## 模拟说明

两轴滚动半径取 0.3036 m。额定点以外的扭矩曲线、换挡时机、风阻、质心、悬挂阻尼、转向助力、制动钳包络、仪表、声浪与色卡为游戏近似。轮面、加大制动和轮胎替换组合仅供模拟使用。实车规格与游戏计时分开记录。

[三代取点与复现步骤](../mini/README.md) · [车型基准](../车型基准.md) · [返回索引](../README.md)
