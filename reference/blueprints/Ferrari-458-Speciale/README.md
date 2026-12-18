# Ferrari 458 Speciale

`f458speciale` · F142 · 2013 年发布的欧规 4.5 V8 双门硬顶，605 PS。采用 Speciale 的机盖排风口、前杠两侧导流口、后轮前导流片、贯通尾网和左右双出排气。车顶和前后盖沿用游戏的蓝白条纹。

长 × 宽 × 高（mm） | 前悬 / 轴距 / 后悬（mm） | 前后轮距（mm） | 前后轮胎 | 前后轮辋
---|---|---|---|---
4571 × 1951 × 1203 | 1127 / 2650 / 794 | 1679 / 1632 | 245/35 R20 · 305/30 R20 | 9J / 11J

[Auto-Data 规格](https://www.auto-data.net/en/ferrari-458-speciale-4.5-v8-605hp-21994) · [Drawing Database 尺寸图](source-dimensions-2013.gif)（[出处](https://drawingdatabase.com/ferrari-458-speciale-2013/)），用于核对尺寸标注和侧面轮廓。

## 四视图与实车依据

视角 | 外部线稿 | 修前叠图 | 修后叠图 | 游戏网格
---|---|---|---|---
正视 | [原图分裁](front.png) | [修前](checks/overlay-before-front.png) | [修后](checks/overlay-after-front.png) | [投影](checks/model-front.png)
侧视 | [原图分裁](side.png) | [修前](checks/overlay-before-side.png) | [修后](checks/overlay-after-side.png) | [投影](checks/model-side.png)
后视 | [原图分裁](rear.png) | [修前](checks/overlay-before-rear.png) | [修后](checks/overlay-after-rear.png) | [投影](checks/model-rear.png)
俯视 | [原图分裁](top.png) | [修前](checks/overlay-before-top.png) | [修后](checks/overlay-after-top.png) | [投影](checks/model-top.png)

橙色为外部线稿，蓝色为游戏网格的可见轮廓和主要折边。修前取自 `efe0f63`，修后从游戏重新取网格，沿用相同的正交机位、缩放和基准点。分图按原像素裁切，以下裁切框依次为左、上、右、下，右下边界不计入。侧、俯视车头朝左，各图均未镜像。

- [GetOutlines 24754](https://getoutlines.com/blueprints/24754/2013-ferrari-458-speciale-tag-blueprints) 的 [2013 年原图](source-24754.gif)取正视 (0, 0, 871, 467)、侧视 (0, 467, 1814, 941)。每侧只有一处车门把手和一道车门开口，后侧小窗下无独立后门。
- [The-Blueprints 10600](https://www.the-blueprints.com/vectordrawings/show/10600/ferrari_458_speciale/) 的 [硬顶原图](source-2013-top.jpg)取后视 (826, 515, 1254, 756)、俯视 (20, 405, 835, 828)。图题标 2014，固定车顶、机盖排风口、尾网和左右排气对应 Speciale。图中误标了 Italia 的 4527 × 1937 × 1213 mm，采用上表尺寸等比标定。
- Auto-Data 的[正面](photos/front.jpg)（[出处](https://www.auto-data.net/images/f85/Ferrari-458-Speciale.jpg)）和[前斜照](photos/front-quarter.jpg)（[出处](https://www.auto-data.net/images/f88/Ferrari-458-Speciale.jpg)）用于分清灯罩、机盖折线和风口。[左后](photos/rear-quarter.jpg)（[出处](https://www.auto-data.net/images/f119/Ferrari-458-Speciale.jpg)）与[右后](photos/rear-quarter-right.jpg)（[出处](https://www.auto-data.net/images/f74/Ferrari-458-Speciale.jpg)）用于核对尾灯、尾唇、扩散器和双排气高度。照片中的黑车使用意大利三色拉花，取其车身形状。

## 投影复核与取点

[原后视分图](auxiliary/rear-24754.png)取自 24754 的 (871, 0, 1814, 467)。按车宽缩放，正视高 426 / 684 × 1951 ≈ 1215 mm，原后视高 422 / 718 × 1951 ≈ 1147 mm。相差约 68 mm，原后视只作疑点记录，未参与截面、灯位或叠图标定。

改用上表后视后，正、后图车宽分别取 684、326 px，中线与地面交点为 (404, 434)、(214.5, 220.5) px。轮胎接地点齐平，镜壳外缘和车肩反向对照，图示高度约 1215、1206 mm。侧视轴心横坐标 460、1431 px，地面 y = 446 px。轴距和车长之比为 971 / (1721 − 47) ≈ 0.580，与实车相符。按 2650 mm 标轴距，前后悬按图示比例分配车长余量。

俯视车头、车尾 x = 24、791 px，按 4571 mm 等比缩放。沿 y = 213.5 px 中线从车头向后量 2452 mm 定轴距中点。图示车壳最大宽约 1930 mm，模型按实车宽 1951 mm，含镜宽 2252 mm。俯视线宽及外轮廓有近似误差，未单轴拉伸。

## 车身与验收

游戏车身由 192 增至 **548 个三角面**，含底板、轮拱内衬、玻璃、灯、后视镜、饰件和条纹。共用两款硬顶的窗框形状，车顶降低 10 mm。前后风挡和每侧整片玻璃各自平滑。蓝白条纹在玻璃前后断开，沿车漆各折面上移 2.5 mm，车顶部分随顶板在机盖视角隐藏。排气中心距中线 337 mm、高 390 mm。

前灯按高度 575、640、745 mm 核对，横向范围约为距中线 598–705、594–760、738–818 mm。圆尾灯中心距中线 780 mm、高 832 mm，灯罩外沿与尾网、翼子板共边。已核对左右灯正向、35° 斜向和正侧向可见性，以及车库缩略图、日夜追车、制动增亮和车流车窗。以可选最大胎宽和最大半径组合扫掠转向，降低 0、20、40 mm 后前后最小间隙均为 17 mm。

在本目录运行以下命令可重建两款车。两车共用[建模脚本](docs/model.py)，在 Blender 5.3.1 中标定四视图、建截面、闭合轮拱和底板、检查面朝向及相交，再导出带四张内嵌线稿的场景和[游戏网格](../../../src/js/simulation/vehicle-dynamics/f458-mesh.mjs)。场景只含车身，车轮由游戏按所选胎规装配。

```sh
blender -b --factory-startup --python-exit-code 1 -P docs/model.py -- /tmp/f142
cmp /tmp/f142/f458-mesh.mjs ../../../src/js/simulation/vehicle-dynamics/f458-mesh.mjs
```

[设计规范](../../车辆设计规范.md) · [尺寸与灯位测试](../../../tests/vehicle-dimensions.test.mjs) · [车窗测试](../../../tests/vehicle-windows.test.mjs) · [返回索引](../README.md)
