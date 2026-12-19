# Mitsubishi Lancer Evolution III GSR · CE9A

游戏编号 `evo3`，1995 年 2 月日规 E-CE9A 四门三厢，4G63 涡轮、五速手动、全时四驱。游戏车身由 250 面重建为 **550 个三角面**，包含玻璃、轮拱内衬、底板、灯罩、后视镜、尾翼和外饰，车轮另计。

[实车及同机位前后对照](checks/model-comparison.png) · [四视叠图](checks/model-overlay.png) · [四角投影](checks/model-quarters.png) · [Blender 场景](docs/CE9A.blend) · [车型索引](../README.md)

## 版本与尺寸

[CarSensor 日规 GSR III 4WD](https://www.carsensor.net/catalog/mitsubishi/lancer_evolution/F001/M003G001/) 与[车辆设计规范](../../车辆设计规范.md)给出下列基准。目录尺寸以 0.01 m 为单位。本次按项目登记值建模，悬长由侧视图估读。

长 × 宽 × 高（mm） | 轴距（mm） | 前 / 后悬（mm） | 前 / 后轮距（mm） | 前后轮组
--- | --- | --- | --- | ---
4310 × 1700 × 1420 | 2510 | 845 / 955 | 1470 / 1470 | 205/60 R15，6J

- 游戏原点在两轴中点的地面投影，车头朝 +Z，+Y 朝上。前后杠最外点 Z 为 +2100 / −2210 mm，轮心 Z 为 ±1255 mm、X 为 ±735 mm。原厂轮胎几何半径 313.5 mm，动力模型用有效滚动半径 306.6 mm。
- [原厂标定](../../../src/js/simulation/vehicle-dynamics/310-car-specs.mjs)为 1260 kg、270 PS / 6250 rpm、309 N·m / 3000 rpm，日规限速 180 km/h。扭矩由 31.5 kgf·m 换算。原厂柏油基线 0–100 km/h 为 5.20 s，80–120 km/h 连续加速为 3.42 s。
- 按[项目轮面表](../../../src/js/simulation/vehicle-dynamics/rim-styles.mjs)保留四孔轮面，A 拉力十五辐、B 白色六辐、C 环撑十二辐、D 金色五辐。参考车有白色五辐轮圈，游戏的 A–D 为既有选款，不能据此推定原厂供货清单。

## 四视图与取点

[Outlines 3741](https://getoutlines.com/blueprints/3741/2000-mitsubishi-lancer-evo-iii-wrc-sedan-blueprints) 的[完整 GIF](source-3741.gif)为 2000 × 921 px。网站标题带有 2000 和 WRC 字样，图内为 Evo III Rally Art 赛车。取同代四门车的车身、玻璃开口、灯罩、翼子板及包围主转角。两侧均能看到前后门把手、独立后门开口、门缝和 B 柱。正后俯三图由同张原图和下列 GSR 照片交叉确认。排除天线、车顶附件、挡泥板、赛车轮胎、贴花、防滚架和赛事排气。

[Outlines 27387](https://getoutlines.com/blueprints/27387/1995-mitsubishi-lancer-4-door-tag-blueprints) 的[普通 Lancer 四门图](source-27387.gif)仅复核车门、车窗和外后视镜。普通版镜壳宽度与钣金宽度约为 144 / 128 px。结合 GSR 照片，估算含镜总宽 1914 mm。普通版的保险杠、灯组和厢盖未用于 Evo III 标定。

分图沿用原像素，无镜像。裁切框以整图左上角为原点，不含右、下端。定位点以分图左上角为原点。各视角只作等比缩放。

分图 | 裁切框（px） | 中线、轴心与地面（px） | 比例（px/m）
--- | --- | --- | ---
[正视](front.png) | 1000,493,1510,921 | 中线 u = 256，接地 v = 406，车宽约 383 | 225.294
[侧视](side.png) | 0,0,1000,493 | 前后轮心 u = 203 / 768.5，中点 485.75，接地线取 v = 444 | 225.299
[后视](rear.png) | 1510,493,2000,921 | 中线 u = 264，接地 v = 406，车宽约 383 | 225.294
[俯视](top.png) | 0,493,1000,921 | 中线 v = 217.5，前后杠 u ≈ 14.5 / 981.5，两轴中点 u = 485.66 | 224.362

- 侧视轴距占车长约 565.5 / 967 = 0.5848，项目为 2510 / 4310 = 0.5824。按轴距换算，线稿车长约 4292 mm。前后轮胎下缘相差约 5 px，取平均接地线。将 1800 mm 悬长按前后图上距离 188.5 ∶ 213 分配，取整到 5 mm。旧版前后悬为 925 / 875 mm。
- 正后视按车宽标定并左右反向对齐，排除挡泥板后，两者车顶约 v = 85，镜体外沿距中线约 185 px，轮胎外沿约 188 px。车顶、翼子板和两侧轮胎接地点基本重合。车宽按 v = 244 附近的钣金外缘量取。车顶天线未计入高度。
- 俯视车头朝左。以 967 px 对应 4310 mm，从前杠向后量 845 + 1255 mm 定位轴心中点。轮拱附近全宽约 378–380 px，按车长推算约 1685–1694 mm。前后视及俯视未见明显汇聚。叠图保留图纸比例，为容纳量产镜壳，仅在俯视画布上下各补 20 px 白边。
- 车头分别定位保险杠、灯罩和机盖。以距前端 50 / 150 / 400 mm 为例，线稿半宽约 495 / 745 / 818 mm。尾部从后杠向前 100 / 250 / 500 mm，半宽约 752 / 803 / 823 mm。按 23 个截面复核两侧钣金，镜壳和车轮另计。风挡在中线处从 Z = +1038 到 +252 mm，后窗从 −1060 到 −1687 mm。玻璃边缘和 A、C 柱取点同时参考侧视。风挡上方的赛车遮阳条容易与车顶混淆，前挡上沿取近似值。

## 量产车实拍

五张参考照片均来自 Wikimedia Commons。实车照带有透视，只用于辨认配置与形状。[前后对照](checks/model-comparison.png)中的两张照片经裁切和等比缩小，原始照片保留在本车目录。

本地照片 | 原始页面及作者 | 核对部位
--- | --- | ---
[白车前斜](photos/front-quarter.jpg) | [Tokumeigakarinoaoshima](https://commons.wikimedia.org/wiki/File:Mitsubishi_LANCER_GSR_Evolution_III_%28CE9A%29_front.JPG) · [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | GSR III 的上格栅、灯罩外缘、前杠三开口、前唇小风道与右侧机盖风口
[白车右后近景](photos/rear-quarter-high.jpg) | [Tokumeigakarinoaoshima](https://commons.wikimedia.org/wiki/File:Mitsubishi_LANCER_GSR_Evolution_III_%28CE9A%29_rear.JPG) · CC0 | 后窗下沿、车肩、翼座前伸量和尾灯包角
[黑车左后](photos/rear-quarter.jpg) | [Guyon，1995 GSR 04](https://commons.wikimedia.org/wiki/File:1995_Mitsubishi_Lancer_Evolution_III_GSR_%28CE9A_SNGF%29_04.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 两端翼板、中央支撑、牌照凹位、后杠下沿和左侧双排气
[黑车右后](photos/rear-quarter-right.jpg) | [Guyon，1995 GSR 03](https://commons.wikimedia.org/wiki/File:1995_Mitsubishi_Lancer_Evolution_III_GSR_%28CE9A_SNGF%29_03.jpg) · CC BY 4.0 | 后门、侧裙、轮拱与尾灯间的腰线，另一侧翼座的贴合
[展车前斜](photos/front-exhibit.jpg) | [Kabu Sawsaw，1995 Evo III](https://commons.wikimedia.org/wiki/File:1995_Mitsubishi_Lancer_Evolution_III_%282%29.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 同代展车，复核双散热口、前杠与白色五辐轮圈

## 建模与验收

[Blender 建模脚本](docs/model.py)在独立米制场景中放置四张正交参考图。先定轮拱、车肩、车顶和风挡，沿前后灯座折面分出灯罩。每侧前灯一片白色，尾灯一片红色。后轮上方的肩面一直延伸到灯眉。高翼两端和中央支撑与厢盖连成一体，保留左右开口。每侧车窗是一整片玻璃，省去中柱和门缝。四块玻璃分别计算法线，其他面保留硬边。机盖散热口、格栅和排气口用少量色面表示。

从 Blender 的 (X, Y, Z) 转为游戏的 (X, Z, −Y)，将毫米顶点、分组索引及玻璃法线导出到[网格模块](../../../src/js/simulation/vehicle-dynamics/evo3-mesh.mjs)。[车身配置](../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs)登记外廓、镜头和灯位。对比独立场景与游戏 `makeCar` 的 12 个分组，三角形顶点顺序一致，装配坐标最大误差小于 0.001 mm。该误差只表示导出精度。

视角 | 旧版叠图 | 新版叠图 | 游戏装配投影
--- | --- | --- | ---
正 | [旧正视](checks/overlay-before-front.png) | [新正视](checks/overlay-game-front.png) | [正视](checks/model-front.png)
侧 | [旧侧视](checks/overlay-before-side.png) | [新侧视](checks/overlay-game-side.png) | [侧视](checks/model-side.png)
后 | [旧后视](checks/overlay-before-rear.png) | [新后视](checks/overlay-game-rear.png) | [后视](checks/model-rear.png)
俯 | [旧俯视](checks/overlay-before-top.png) | [新俯视](checks/overlay-game-top.png) | [俯视](checks/model-top.png)

橙色为外部线稿，蓝色为可见网格折线。另见[左右后斜视](checks/model-rear-quarters.png)及[旋转光源](checks/model-light.png)。在车库 264 × 148 缩略图中与 Chaser、W211、VA STI、DC5、R33 和 Supra 对照。浏览器验证 15 英寸 A 换 16 英寸 B、重载、还原后上路及转向。

[尺寸测试](../../../tests/vehicle-dimensions.test.mjs)覆盖侧窗与轮拱接缝、车肩、灯位、两层尾翼、车流玻璃和 0° / 35° / 90° 灯面遮挡。[车窗测试](../../../tests/vehicle-windows.test.mjs)核对窗框投影与反光。另以轮组候选最大宽度 215 mm、最大半径 315.95 mm 的包络，从 −0.595 到 +0.595 rad 取 257 个前轮转角，后轮保持直行。

车身降低量 | 前轮最小径向间隙 | 后轮最小径向间隙
--- | --- | ---
0 mm | 28.63 mm | 28.02 mm
20 mm | 19.73 mm | 19.86 mm
40 mm | 10.82 mm | 11.69 mm

## 本地复现

从仓库根目录执行。需要 Blender 5.3.1、Node 和装有 Pillow、NumPy、OpenCV 的 Python。线稿、实拍、场景与检查图依项目约定保留在本机。

```sh
car=reference/blueprints/Mitsubishi-Lancer-Evo-III
work=$(mktemp -d)
blender -b --factory-startup --python-exit-code 1 -P "$car/docs/model.py" -- "$work/out"
python3 "$car/docs/checks.py" "$work" draft
cmp "$work/out/evo3-mesh.mjs" src/js/simulation/vehicle-dynamics/evo3-mesh.mjs
node "$car/docs/assembly.mjs" "$work/game"
python3 "$car/docs/checks.py" "$work" game
```

[装配脚本](docs/assembly.mjs)从当前游戏网格提取车身与原厂车轮。[投影脚本](docs/checks.py)读取同一场景的标定。旧版投影在替换前用旧车身生成，保存在 `checks/` 中。需要重建对照图时，在旧版源码上先将装配输出到 `$work/before`，执行 `python3 "$car/docs/checks.py" "$work" before`，再用新版执行 game 步骤。
