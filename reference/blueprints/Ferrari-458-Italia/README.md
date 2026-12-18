# Ferrari 458 Italia

`f458italia` · F142 · 2010 年款欧规 4.5 V8 双门硬顶，570 PS。按标准版前杠、两侧独立黑色尾网和中置三出排气建模。

长 × 宽 × 高（mm） | 前悬 / 轴距 / 后悬（mm） | 前后轮距（mm） | 前后轮胎 | 前后轮辋
---|---|---|---|---
4527 × 1937 × 1213 | 1094 / 2650 / 783 | 1672 / 1606 | 235/35 R20 · 295/35 R20 | 8.5J / 10.5J

[Auto-Data 规格](https://www.auto-data.net/en/ferrari-458-italia-4.5-v8-570hp-18350) · [Carsensor 同代轮组交叉核对](https://www.carsensor.net/catalog/ferrari/458_italia/F001/M001G001/)

## 四视图与实车依据

视角 | 外部线稿 | 修前叠图 | 修后叠图 | 游戏网格
---|---|---|---|---
正视 | [原图分裁](front.png) | [修前](checks/overlay-before-front.png) | [修后](checks/overlay-after-front.png) | [投影](checks/model-front.png)
侧视 | [原图分裁](side.png) | [修前](checks/overlay-before-side.png) | [修后](checks/overlay-after-side.png) | [投影](checks/model-side.png)
后视 | [原图分裁](rear.png) | [修前](checks/overlay-before-rear.png) | [修后](checks/overlay-after-rear.png) | [投影](checks/model-rear.png)
俯视 | [原图分裁](top.png) | [修前](checks/overlay-before-top.png) | [修后](checks/overlay-after-top.png) | [投影](checks/model-top.png)

橙色为外部线稿，蓝色为游戏网格的可见轮廓和主要折边。修前取自 `efe0f63`，修后从游戏重新取网格，沿用相同的正交机位、缩放和基准点。分图按原像素裁切，以下裁切框依次为左、上、右、下，右下边界不计入。侧、俯视车头朝左，各图均未镜像。

- [GetOutlines 24745](https://getoutlines.com/blueprints/24745/2013-ferrari-458-italia-coupe-blueprints) 的 [2013 年硬顶原图](source-24745.gif)与 2010 年款同代同车身。取正视 (0, 513, 952, 1034)、侧视 (0, 0, 1867, 513)、后视 (952, 513, 1867, 1034)。核对了前灯、单一进气口和三出排气。
- [The-Blueprints 426](https://www.the-blueprints.com/vectordrawings/show/426/ferrari_458_italia/) 的 [2010 年原图](source-2010-top.jpg)取俯视 (0, 406, 817, 826)，用于前杠包角、灯眉、玻璃、车肩和尾盖。侧面只有一处门把手和一圈车门开口，后侧小窗下方没有后门。俯视可见固定车顶和发动机舱玻璃。
- Auto-Data 的[前斜照](photos/front-quarter.jpg)（[出处](https://www.auto-data.net/images/f126/Ferrari-458-Italia.jpg)）用于辨认灯罩、格栅内导流片和镜座。[后斜照](photos/rear-quarter.jpg)（[出处](https://www.auto-data.net/images/f125/Ferrari-458-Italia.jpg)）用于尾灯外沿、车肩和排气口。照片仅供核对造型。

## 取点与误差

侧视轮心横坐标 468、1535 px，地面 y = 508 px。轴距占图示车长的 1067 / (1853 − 24) ≈ 0.583，实车为 0.585。按 2650 mm 标轴距，车长余量按图示前后悬比例分配。俯视车头、车尾 x = 22、792 px，沿 y = 214 px 的中线按 4527 mm 等比缩放。图上未标轴心，从车头向后量 2419 mm 定轴距中点。

正、后视按车身宽 754、755 px 分别标定 1937 mm，中线与地面交点分别为 (498, 498)、(454, 497) px。两侧轮胎接地点齐平，前后轮廓反向对照后，图示高度约 1241、1242 mm，含镜宽约 2270、2264 mm。取实车高 1213 mm，模型含镜宽 2252 mm。保留图纸高度误差，未对图像单轴拉伸。

## 车身与验收

游戏车身由 162 增至 **520 个三角面**，计入底板、轮拱内衬、玻璃、灯、后视镜和饰件。前后轮心沿纵轴距原点各 1325 mm。独立前风挡、两侧连续玻璃和发动机舱后窗各自平滑，车柱和镜壳随车漆改色。后杠按尾灯平面和牌照区的折线分面，牌照两侧的大面共面。排气中心横向取 0、±112 mm，高 365 mm。

按灯罩外沿取前灯高度 575、640、745 mm，横向范围约为距中线 598–705、594–760、738–818 mm。圆尾灯中心距中线 774 mm、高 837 mm。左右灯均核对了正向、35° 斜向和正侧向可见性。已检查车库缩略图、日夜追车、制动增亮及车流车窗。以可选最大胎宽和最大半径组合做转向扫掠，降低 0、20、40 mm 后，前后最小间隙分别为 16.5、16.2 mm。

在本目录运行以下命令可重建两款车。两车共用[建模脚本](docs/model.py)，在 Blender 5.3.1 中标定四视图、建截面、闭合轮拱和底板、检查面朝向及相交，再导出带四张内嵌线稿的场景和[游戏网格](../../../src/js/simulation/vehicle-dynamics/f458-mesh.mjs)。场景只含车身，车轮由游戏按所选胎规装配。

```sh
blender -b --factory-startup --python-exit-code 1 -P docs/model.py -- /tmp/f142
cmp /tmp/f142/f458-mesh.mjs ../../../src/js/simulation/vehicle-dynamics/f458-mesh.mjs
```

[设计规范](../../车辆设计规范.md) · [尺寸与灯位测试](../../../tests/vehicle-dimensions.test.mjs) · [车窗测试](../../../tests/vehicle-windows.test.mjs) · [返回索引](../README.md)
