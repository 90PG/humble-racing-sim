# Toyota Aqua S · 2012 年日规初代前期型 NHP10

游戏编号 `hybrid12`。五门两厢，单片后窗，车顶尾翼。装配车身 **550 个三角面**，含底板、内衬、玻璃、灯组、镜壳和尾翼，车轮另计。

[整车实拍与修前修后](checks/model-perspective.png) · [C 柱与尾灯](checks/model-c-pillar.png) · [同漆面转光视频](checks/model-c-pillar-sweep.mp4) · [WebGL 整车](checks/model-webgl.png) · [与两代普锐斯等比例对照](../Toyota-Prius-NHW20/checks/model-hybrids.png) · [Blender 场景](docs/NHP10.blend) · [返回索引](../README.md)

## 日规尺寸

[丰田日本 2011 年 12 月 Aqua S 目录](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-AQUA/201112/10073781/)用于核实初代上市版本。前后悬按侧视轮心、车长和轴距分配。原厂轮面 A 按[实车侧照](photos/side.jpg)保留八道宽辐、八个通风口和四个固定孔。

长 × 宽 × 高（mm） | 轴距（mm） | 前 / 后悬估值（mm） | 前 / 后轮距（mm） | 前后轮组
--- | --- | --- | --- | ---
3995 × 1695 × 1445 | 2550 | 810 / 635 | 1480 / 1475 | 175/65 R15，5.5J

## 四视取点

[丰田救援手册](https://global.toyota/pages/global_toyota/your-vehicle/er20l0_aqua.pdf)印刷第 9、14 页提供日规侧视和俯视。侧面可见前后门把手、独立后门和后侧窗。正后视取自[菲律宾版 Prius c 图册](https://www.toyotacalamba.com.ph/priusc/priusc.pdf)第 2 页右下的同代五门尺寸图，只核对共用车壳和灯罩外沿。该版车高 1450 mm，轮胎 185/60 R15，前后轮距 1465 / 1460 mm，均比日规 S 窄 15 mm。车高和轮组按上表日规数据。另保留 [Outlines 19539 原图](source-19539.png)与[出处](https://getoutlines.com/blueprints/19539/2012-toyota-prius-aqua-tag-blueprints)供辨认版本。

[裁图脚本](../Toyota-Prius-NHW20/docs/prepare.py)的 `aqua()` 按 PDF 左上角坐标等比裁切，不拉伸或镜像。下表的 u、v 从分图左上角量起。侧视和俯视均车头朝左，原点位于两轴中点正下方的地面，车头朝 +Z。

分图 | PDF 页码、裁切框（pt）、倍率 | 基准点（px） | px/m
--- | --- | --- | ---
[侧视](side.png) | [第 11 页](source-aqua.pdf#page=11) · 80,278,278,357 · 8 倍 | 轮心 u = 363.8 / 1306.9，地面 v = 612 | 369.843
[俯视](top.png) | [第 16 页](source-aqua.pdf#page=16) · 115,79,501,285 · 4 倍 | 前后杠 u = 44 / 1496，轴间中点 u ≈ 801.8，中线 v = 411.2 | 363.454
[正视](front.png) | [第 2 页](source-priusc-ph.pdf#page=2) · 540,476,598,519 · 14 倍 | 中线 u = 397，地面 v = 574，不含镜宽 558 px | 329.204
[后视](rear.png) | [第 2 页](source-priusc-ph.pdf#page=2) · 707,476,762,519 · 14 倍 | 中线 u = 374，地面 v = 574，不含镜宽 553 px | 326.254

俯视按车长定标，从前杠向后量 2085 mm 定位两轴中点。排除车轮和镜壳，前、中、后共 23 个截面的车身半宽与图上取点相差约 10 mm 以内。正后视小图线条较粗，尾灯肩部、灯脚和后窗转角另用日规近照核对。

## C 柱、灯罩和车窗

- 后侧窗尖角至灯罩上段为一块平板，上方沿窗框折向尾翼。腰线接到灯肩，后翼子板接到灯脚和后杠。各面保持硬边，光源旋转时 C 柱中段不应出现斜向明暗分界。见[实车局部对照](checks/model-c-pillar.png)、[游戏材质修前修后](checks/model-c-pillar-webgl.png)和[同粗糙度转光](checks/model-c-pillar-sweep.mp4)。视频固定相机，新旧车漆粗糙度均为 0.48，主光方位从 8° 到 220° 再返回。
- 尾灯按整块灯罩与漆面的交界取点。顶尖从尾翼下沿起，外侧包过车肩，下端斜收至尾门，沿后窗留约 5 mm 漆面。实车透明上段和内部红圈都在这个轮廓内。游戏每侧一块连续红色灯面，制动时只提亮，前灯为整片白色。独立转向灯闪烁时，前灯位在前杠三角区，后灯位在尾灯上段。见[灯组放大](checks/model-lamps.png)与[正前后实拍对照](checks/model-ends.png)。
- [丰田日规车主手册](https://manual.toyota.jp/pdf/aqua/aqua_201112.pdf)的[外观](docs/aqua_201112.pdf#page=9)、[灯位](docs/aqua_201112.pdf#page=299)、[尾灯总成](docs/aqua_201112.pdf#page=307)、[光源规格](docs/aqua_201112.pdf#page=414)对应印刷第 7、297、305、412 页。
- 前风挡、后窗和两侧车窗各自外拱，只在同一片玻璃内平滑法线。侧窗从前门延至后门尖角，省略 B 柱和分隔条。门下折线从前门下方向后轮拱抬升。

## 实车照片

- [爱知县 2012 Aqua 1.5 S](https://www.carsensor.net/usedcar/detail/AU7515683474/index.html)的[前斜](photos/front-quarter.jpg)、[侧面](photos/side.jpg)、[后斜](photos/rear-quarter.jpg)、[正后](photos/rear.jpg)、[正前](photos/front.jpg)、[高位侧面](photos/side-above.jpg)、[高位后斜](photos/rear-above.jpg)用于核对整车比例、轮罩、尾翼和灯角。
- [和歌山县 2012 Aqua 1.5 S](https://www.carsensor.net/usedcar/detail/AU7590760427/index.html)的[前灯与前杠](photos/front-close.jpg)、[银色侧面](photos/side-silver.jpg)、[尾灯与尾门](photos/rear-close.jpg)用于区分透明灯罩、反射和外侧接缝。
- CarSensor 初代前期目录的[前侧](photos/front-side.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/TO/S228/TO_S228_F001_M001_1_L.jpg)）和[后侧](photos/rear-side.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/TO/S228/TO_S228_F001_M001_2_L.jpg)）用于复核五门轮廓。

## 建模与验收

[截面文件](docs/stations.py)存毫米取点和相机参数。[建模脚本](../Toyota-Prius-NHW20/docs/model.py)在独立 Blender 场景中载入四视图，生成车身并检查闭合、相交和共面性，再导出[游戏网格](../../../src/js/simulation/vehicle-dynamics/toyota-hybrid-mesh.mjs)。[装配脚本](../Toyota-Prius-NHW20/docs/assembly.mjs)读取实际 three.js 车身及原厂车轮，[投影脚本](../Toyota-Prius-NHW20/docs/checks.py)逐点核对并生成[四视叠图](checks/model-overlay.png)、[修前修后叠图](checks/model-overlay-comparison.png)、[左右斜视图](checks/model-quarters.png)和[转光图](checks/model-light.png)。

保存旧装配到 `WORK/before/hybrid12.json`，Blender 输出到 `WORK/out`，新装配到 `WORK/game/hybrid12.json`。依次运行 `checks.py WORK before NHP10`、`checks.py WORK game NHP10`。实拍对照按橙车照片拟合六个机位，统一投影和裁切，用于比对外形。尺寸验收仍按四视图和日规数据。原图、实拍、场景和对照媒体仅在本地保存。
