# BMW 218i Active Tourer F45

游戏编号 `f45tourer`。2016 年款欧规前期五门 218i，B38 1.5T 三缸、前驱、六速自动。长 × 宽 × 高 4342 × 1800 × 1555 mm，轴距 2670 mm。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 四视图与定位

[GetOutlines 22933](https://getoutlines.com/blueprints/22933/2014-bmw-2-series-active-tourer-tag-blueprints) · [原图](source-22933.gif) · [返回索引](../README.md)

借用 2014 年同代前期 F45 短轴五门的车身、玻璃、灯罩和保险杠轮廓。侧视可见同侧两个把手、独立后门开口、门缝及 B 柱。四图均从 1730 × 1115 px 原图直接裁切，保留原比例与朝向。裁切框以原图左上角为原点，不含右、下边界。标定基准相对于各分图，橙线为线稿，蓝线为游戏网格投影。重建前后使用相同的相机和标尺。

视角 | 裁切框（左、上、右、下） | 等比标定基准 | 对照图
--- | --- | --- | ---
正视 | 0, 0, 545, 430 | 中线 x=270.5，地面 y=417，车宽 460 px | [重建前](checks/overlay-before-front.png) · [当前](checks/overlay-after-front.png) · [投影](checks/model-front.png)
侧视 | 545, 0, 1730, 430 | 车头向左，轮心 x=236.5、920.5，地面 y=417，轴距 684 px | [重建前](checks/overlay-before-side.png) · [当前](checks/overlay-after-side.png) · [投影](checks/model-side.png)
后视 | 1168, 430, 1730, 988 | 中线 x=288，地面 y=456，车宽 460 px | [重建前](checks/overlay-before-rear.png) · [当前](checks/overlay-after-rear.png) · [投影](checks/model-rear.png)
俯视 | 0, 430, 1168, 996 | 车头向左，x=14 到 1128 对应全长，中线 y=263，前端至轴中点 2185 mm | [重建前](checks/overlay-before-top.png) · [当前](checks/overlay-after-top.png) · [投影](checks/model-top.png)

侧图轴距与车长之比为 684/1113，与 2670/4342 接近。正后视轮胎接地点齐平，按不含镜的车宽对齐并反向比较，肩部、轮胎外沿和车顶接近，镜壳外缘相差约 5 px。俯视车宽约 1790 mm。车顶按目录高度建模，省略高出车顶的行李架和天线。按侧图估算前悬 850 mm、后悬 822 mm，俯视按此对齐轴中点。

## 尺寸与实车照片

[BMW 218i Active Tourer F45](https://www.auto-data.net/en/bmw-2-series-active-tourer-f45-218i-136hp-steptronic-19201)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1561 / 1562 | 205/60 R16 · 205/60 R16 | 7J / 7J

实车照片来自上述 Auto-Data 车型图集。前斜照用于区分灯罩、机盖缝与双肾格栅，后斜照用于核对后窗、尾灯、尾门和后杠的衔接。两张后斜照可辨 218i 尾标，具体市场、年份和选装套件未核实。照片只用于辨认轮廓，尺寸取自线稿和车型资料。

- [前斜视](photos/front-quarter.jpg) · [来源](https://www.auto-data.net/images/f38/BMW-2-Series-Active-Tourer-F45.jpg)
- [后斜视](photos/rear-quarter.jpg) · [来源](https://www.auto-data.net/images/f73/BMW-2-Series-Active-Tourer-F45.jpg)
- [白色 218i 后斜视](photos/rear-quarter-218i-white.jpg) · [来源](https://www.auto-data.net/images/f130/BMW-2-Series-Active-Tourer-F45.jpg)

## 建模与复核

在 Blender 中以米标定四视图。[建模脚本](docs/model.py)以毫米记录取点，游戏局部 +Z 向前、+Y 向上，前后轴心 Z 为 ±1335 mm。下表按灯罩与车漆的交界估读，横向为距车身中线的距离，纵向为距两轴中点的距离。

灯罩 | 离地高度（mm） | 横向（mm） | 纵向（mm）
--- | --- | --- | ---
前 | 660 | 438–812 | 1846–2090
前 | 720 | 458–843 | 1718–2077
前 | 760 | 507–837 | 1677–2016
后 | 870 | 383–832 | 1743–2042
后 | 950 | 427–845 | 1641–2006
后 | 1000 | 530–849 | 1597–1958

车门和车肩各用一块平板，轮拱直接开在侧板上。白色前灯和红色尾灯与灯座共用转折边。尾门随玻璃向前收，后杠另定最外点，短扰流板与车顶连成一体。每侧一整片侧窗，省略 B 柱和门缝。侧窗两个控制点各向外拱约 17 mm，前后风挡分别设中央控制点，拱度按线稿估计。仅同一块玻璃内部平滑着色，车顶独立改色，窗框和镜盖随车漆。

在仓库根目录用 Blender 5.3.1 复现，最后一个参数为独立输出目录。

```sh
blender -b --python-exit-code 1 -P reference/blueprints/BMW-F45-218i/docs/model.py -- /tmp/f45-export
```

输出包括内嵌四视图的 `F45.blend`、分材质的 `draft.json` 和 [游戏网格模块](../../../src/js/simulation/vehicle-dynamics/f45-mesh.mjs) 的同名文件。车身静态抬升为零。核对网格后同步模块，轮廓或相机基准改变时一并更新 [车身截面](../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs)。

游戏实际车身从 514 个三角面减至 **404 个**，Blender 初稿为 562 个。计入玻璃、灯、镜组、轮拱内衬、底板和外饰，车轮另计。除独立格栅和牌照饰面外，车壳和镜壳闭合，只有镜座接入下窗框。按材质和绕序核对游戏三角面，坐标差小于 0.001 mm。俯视两侧各 23 个截面的车壳半宽误差均小于 20 mm。

按可选最大轮径和最大胎宽组合，分别检查原高、降低 20 和 40 mm，前轮从左满舵到右满舵取 27 档。最低车身时前后最小间隙均约 20 mm。核对左右后斜视角、旋转光源、车库缩略图和昼夜追车制动，灯具外缘按 0°、35°、90° 检查可见性。玩家与车流的玻璃位置和法线一致。
