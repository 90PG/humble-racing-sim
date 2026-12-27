# BMW M5 E60 LCI 2007 SMG III

游戏编号 `e60m5`。欧规改款四门轿车，S85B50 自然吸气 V10，七速 SMG III，后轮驱动。**原厂装配 1408 个车身三角面**，采用 1500 面精细档。

[同坐标车身与轮距叠图](checks/model-registration.png) · [535d / M5 同机位](checks/model-family.jpg) · [装配四角](checks/model-assembly.png) · [线稿叠图](checks/model-orthographic.png) · [实车对照](checks/model-photomatch.jpg) · [实车叠合](checks/model-photo-overlay.jpg)

## 车身与轮距

[BMW 欧洲技术表 03/2007 第 2 页](https://tomic.ba/fs/cjenik/E60%20ACEA%20Technik%200307.pdf#page=2)末列给出车长 4855 mm、车宽 1846 mm、车高 1469 mm。前悬、轴距、后悬分别为 857、2889、1109 mm。[本地资料](../BMW-E60-535d/docs/E60-ACEA-0307.pdf)第 3 页为 535d。两车沿车身中线和地面对齐，不根据轮距缩放车身。

| 原厂轮组 | 前轴 | 后轴 |
|---|---:|---:|
| 轮距 | 1580 mm | 1566 mm |
| 左右轮心 X | ±790 mm | ±783 mm |
| 轴心 Z | +1444.5 mm | −1444.5 mm |
| 轮胎 | 255/40 ZR19 | 285/35 ZR19 |
| 轮辋 | 8.5J × 19 | 9.5J × 19 |
| 名义外径 | 686.6 mm | 682.1 mm |
| 相对 535d 的单侧轮心 | 向外 11 mm | 向内 7.5 mm |
| 相对 535d 的单侧胎外缘 | 向外 26 mm | 向外 22.5 mm |

[BMW 原厂轮圈表](https://myair-bdr.bmwgroup.com/static/manual/RadReif/RadReif/00/M-GmbH/MJ2007/e60_m5_2007.htm)用于核对尺寸，样式 A 参考 [166M](docs/166M.jpg)，样式 B 参考 [167M](docs/167M.jpg)。[2009 年同代技术表](https://www.treffseiten.de/bmw/info/daten_M5_04_09.pdf)第 1 页及[本地副本](docs/M5-specs.pdf)用于复核轮辋和前 374 × 36、后 370 × 24 mm 通风盘。前双活塞、后单活塞浮动钳。转向和定位参数的车型对应关系及估值见 [steering.json](steering.json)。

[BMW M 的车型回顾](https://www.bmw-m.com/en/topics/magazine-article-pool/the-bmw-m5-of-2005.html)说明前翼子板加宽 25 mm。模型结合正视图和 1846 mm 总宽，将这 25 mm 分到左右两侧，各加宽 12.5 mm，最宽处从 1821 变为 1846 mm。后轮眉主体、车门上部、玻璃和前后灯罩与 535d 共用。侧裙下沿、后视镜、侧进气口与包围独立。含镜宽从 535d 的 2030 变为 2037 mm。轮辋宽、胎宽、轮距和含镜宽分别校核。

## 四视图与实车

[Outlines 6789](https://getoutlines.com/blueprints/6789/2007-bmw-m5-e60-saloon-sedan-blueprints) 的 [2921 × 1717 原图](source-6789.gif)。裁切坐标依次为左、上、右、下，右下不计入。未镜像、未拉伸。俯视与侧视均车头朝左。

| 视角 | 像素裁切框 | 标定 |
|---|---|---|
| [正视](front.png) | 1, 1, 1090, 895 | 中线 587，地面 675，632 px / 1846 mm |
| [侧视](side.png) | 1090, 0, 2921, 895 | 轮心 381、1371，地面 676.5，990 px / 2889 mm |
| [后视](rear.png) | 1, 895, 1090, 1717 | 中线 597.5，地面 601，634 px / 1846 mm |
| [俯视](top.png) | 1090, 895, 2921, 1717 | 车头 91，中线 405，1666 px / 4855 mm |

- [前斜照](photos/LCI-front.jpg)与[后斜照](photos/LCI-rear.jpg)分别来自 Auto-Data 的 [M5 LCI 前围](https://www.auto-data.net/images/f65/BMW-M5-E60-LCI-facelift-2007.jpg)和[后围](https://www.auto-data.net/images/f129/BMW-M5-E60-LCI-facelift-2007.jpg)。车牌为澳洲版，后视镜折起。镜体外伸量按正视图核对。缺少相反一侧同机位照片。
- [翼子板辅助照片](photos/fender.jpg)来自[另一辆 E60 M5](https://www.auto-data.net/images/f93/BMW-M5-E60.jpg)，只取侧进气口的位置和横向饰条。轮圈和车高以原厂数据为准。
- [相机取点](../BMW-E60-535d/docs/cameras.json)覆盖轮心、接地点、风挡边缘、灯角和行李厢盖。前 / 后相机水平角 −30.16° / −146.37°，俯角 1.49° / 1.27°。各自一台透视相机，照片宽 1700 px，标定点重投影均方根误差 13.5 / 11.4 px。侧窗、风挡和俯视半宽的逐段读数及线稿误差见 [共用车身取点记录](../BMW-E60-535d/README.md#共用车身的复核)。

## 结构与面数

[双肾位置](checks/model-grille.png)与 [前杠改动](checks/model-front-comparison.png)按正面、侧面和斜前复核。两车的双肾共用 20 个深色三角面，外角顺灯座向后收。M5 前围为三个有深度的开口，535d 为长进气口和雾灯。灯尖与前轮眉共面，灯下直接接到前杠上缘。

[车尾近照与后视](checks/model-rear-comparison.jpg)对照厢盖下的台阶。台阶只沿厢盖底部展开，绕过圆角后在尾灯下过渡到斜面。M5 后杠下半部向内折进中央开口，两侧围住四个直径 80 mm 的管口，管口中心离地 305 mm。厚度和阴影来自网格，没有使用黑线。

[早期与当前网格](checks/model-panel-comparison.jpg) · [旋转光照](checks/model-panels.jpg) · [材质与面数分组](../BMW-E60-535d/README.md#制作与导出) · [Blender 源文件](docs/e60m5.blend) · [共用建模脚本](../BMW-E60-535d/docs/model.py) · [装配图脚本](../BMW-E60-535d/docs/render.mjs)

原厂 1408 面包含 26 面的厢盖小尾翼和 204 面的尾管及连接部分。拆翼后厢盖完整，车身 1382 面。换装街道低翼 1426 面，GT 高翼 1434 面。均不计轮组和驾驶员。

## 游戏标定

[车辆数据](vehicle.json)采用欧洲技术表的 P500 输出，DIN 质量 1755 kg，7750 rpm 时为 507 PS，6100 rpm 时为 520 N·m，红线 8250 rpm，主减速比 3.62。中间扭矩点、离合换挡时间、差速锁、悬挂和声学管长采用游戏估值。点火节奏参考 [S85 V10](https://www.bmwblog.com/2020/08/23/bmw-s85-v10-engine/)。默认配色为银石银 II，色值按[原厂配色目录](https://bimmertips.com/bmw-e60-m5-e61-m5-touring-oem-paint-options/)近似。

[返回索引](../README.md)
