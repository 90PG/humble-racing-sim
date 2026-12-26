# BMW M3 Competition G80

游戏编号 `m3g80`。2020 年发布的欧规四门三厢 Competition，改款前，510 PS，后驱自动挡。项目长宽高为 4794 × 1903 × 1433 mm，轴距 2857 mm，前后悬分别为 860 和 1077 mm。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [返回索引](../README.md)

## 四视图与定位

[Drawing Database](https://drawingdatabase.com/bmw-m3-competition-2020/) · [原始 GIF](https://drawingdatabase.com/wp-content/uploads/2020/11/BMW_M3_Competition_2020.gif) · [本地原图](source-2020.gif)

四张分图由同一张 3009 × 3400 px 的尺寸图按原像素裁切，未镜像。下表的裁切框以原图左上角为原点，右、下边界不计入。标定坐标相对于分图。橙线为原图，蓝线为游戏网格的可见边，前后对照使用相同的正交相机。

视角 | 裁切框（左、上、右、下） | 等比标定基准 | 叠图和当前投影
--- | --- | --- | ---
正视 | 0, 0, 1180, 869 | 中线 x=591，地面 y=847，1024 px 对应不含镜车宽 1903 mm | [重建前](checks/overlay-before-front.png) · [当前](checks/overlay-after-front.png) · [模型](checks/model-front.png)
侧视 | 150, 1103, 2828, 1939 | 车头向左，两轴中点 x=1287，地面 y=814，1552 px 对应轴距 2857 mm | [重建前](checks/overlay-before-side.png) · [当前](checks/overlay-after-side.png) · [模型](checks/model-side.png)
后视 | 1795, 0, 2986, 869 | 中线 x=595，地面 y=847，1026 px 对应不含镜车宽 1903 mm | [重建前](checks/overlay-before-rear.png) · [当前](checks/overlay-after-rear.png) · [模型](checks/model-rear.png)
俯视 | 134, 2223, 2792, 3393 | 车头向左，x=26 至 2632 对应全长，中线 y=587，前端到轴中点为 2288.5 mm | [重建前](checks/overlay-before-top.png) · [当前](checks/overlay-after-top.png) · [模型](checks/model-top.png)

侧视可见同侧两个门把手、B 柱、独立后门开口及门缝。轴距与全长之比约 0.596。正视、后视左右轮胎接地点基本齐平，按车宽归一并反向对照，车顶、轮胎外缘和肩宽接近，镜体轮廓略有差异。俯视沿纵向中线检查车宽及两端收分。图示高 1437 mm，模型沿用项目车高 1433 mm。前后悬按侧视分配。

## 外观与轮组

[Auto-Data 车型与尺寸](https://www.auto-data.net/en/bmw-m3-g80-competition-3.0-510hp-steptronic-41302) · [BMW M 原厂 826 M 轮面](https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-rims-wheels.html)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1617 / 1605 | 275/35 R19 · 285/30 R20 | 9.5J / 10.5J

下列实车照取自同一 G80 图集，斜视照片用于确认四门车身、格栅和灯罩外沿、后翼子板与后杠过渡。透视照片仅用于外观核对。

- [前斜视](photos/front-quarter.jpg) · [来源](https://www.auto-data.net/images/f92/BMW-M3-G80.jpg)
- [前侧视](photos/front-side.jpg) · [来源](https://www.auto-data.net/images/f119/BMW-M3-G80.jpg)
- [后斜视](photos/rear-quarter.jpg) · [来源](https://www.auto-data.net/images/f41/BMW-M3-G80.jpg)
- [后视](photos/rear.jpg) · [来源](https://www.auto-data.net/images/f112/BMW-M3-G80.jpg)

## 建模与验收

[Blender 建模脚本](docs/model.py)按米标定四张正交参考图。取点以两轴中点和地面为基准，横向向右、高度向上、纵向向前，单位为 mm。以下是灯罩截面的近似范围，横向从中线起算，纵向取到两轴中点的距离。

灯罩 | 离地高度（mm） | 横向（mm） | 纵向（mm）
--- | --- | --- | ---
前 | 640 | 435–850 | 1955–2190
前 | 660 | 405–865 | 1915–2190
前 | 720 | 560–905 | 1800–2110
后 | 835 | 335–765 | 2205–2375
后 | 880 | 310–790 | 2190–2385
后 | 930 | 625–780 | 2205–2320

车门和肩线各用一块平板。灯罩与翼子板共享转折边，两侧窗各为一整片。仅玻璃内部做平滑着色。车顶顶板的 14 个三角面独立着色，默认黑色。窗框的 26 个三角面随车柱、车门使用同一车漆，切换引擎盖视角时随座舱一起隐藏。双肾格栅、下进气口和四出排气以简化轮廓表示，镜壳、玻璃拱度和局部折角按图估算。

从仓库根目录用 Blender 5.3.1 复现，最后一个参数为独立输出目录。

```sh
blender -b --python-exit-code 1 -P reference/blueprints/BMW-G80-M3/docs/model.py -- /tmp/g80-export
```

输出包括内嵌四视图的 `G80.blend`、按材质分组的 `draft.json` 和 [游戏网格模块](../../../src/js/simulation/vehicle-dynamics/g80-mesh.mjs) 的同名文件。游戏组装时加回 10 mm 静态抬升。核对坐标、绕序、材质和投影后再同步模块。

按游戏最终车身网格统计，重建前的占位车为 220 个三角面，重建过程的细分稿为 560 个，当前为 **464 个三角面**，含玻璃、灯组、后视镜、内衬、底板和外饰，不计车轮。独立贴饰之外的主体网格和镜壳闭合。核对 Blender 与游戏输出时，各顶点坐标差小于 0.001 mm。按可选轮组中的最大半径和最大宽度组合检查，车身降低 40 mm 并扫过转向范围时，前后轮最小间隙约为 12.3、13.0 mm。另在车库和昼夜追车视角检查车身折线、玻璃反光及制动灯。

## 原厂轮组依据

BMW M 的[轮胎访谈](https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-tyres.html)用于确认 19/20 英寸轮辋宽度，也列有 18/19 英寸组合。
