# BMW X6 M Competition F96 LCI

车型编号 `x6mf96` · 长 × 宽 × 高 4948×2019×1695 mm · 轴距 2972 mm

2023 年欧规五门版。2019 年 G06 的同代线稿用于核对座舱、窗线、轴心与车身收分。M 版的灯罩、双肾格栅、进气口、后杠及四出排气按下方 F96 LCI 实车照简化。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 图源

- [source-bmw-x6-2019.gif](source-bmw-x6-2019.gif) · [来源](https://drawingdatabase.com/wp-content/uploads/2019/08/BMW_X6_2019.gif)

[车型资料](https://www.auto-data.net/en/bmw-x6-m-f96-lci-facelift-2023-competition-4.4-v8-625hp-mild-hybrid-m-xdrive-m-steptronic-47723) · [返回索引](../README.md)

## 尺寸与轮组依据

[BMW X6 M Competition F96 LCI](https://www.auto-data.net/en/bmw-x6-m-f96-lci-facelift-2023-competition-4.4-v8-625hp-mild-hybrid-m-xdrive-m-steptronic-47723)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1699 / 1688 | 295/35 R21 · 315/30 R22 | 10.5J / 11.5J

## 2023 F96 LCI 五门版外观参考

G06 分图车头向左，侧视前后轮心横坐标约 675、2162 px，地面 y=1009 px。按 2972 mm 轴距等比定位，车顶最高处取 1695 mm。侧面可见两个独立门把手和后门开口。侧窗按整片玻璃简化。实车前后斜照可见同侧前后门把手、B 柱和后门开口。正后照与斜照来自同一车型相册。以下 Auto-Data 照片仅用于核对外观，透视照片不用于量取车身尺寸。

- [front-quarter](photos/front-quarter.jpg) · [原图](https://www.auto-data.net/images/f121/BMW-X6-M-F96-LCI-facelift-2023.jpg)
- [front](photos/front.jpg) · [原图](https://www.auto-data.net/images/f112/BMW-X6-M-F96-LCI-facelift-2023.jpg)
- [rear-quarter](photos/rear-quarter.jpg) · [原图](https://www.auto-data.net/images/f80/BMW-X6-M-F96-LCI-facelift-2023.jpg)
- [rear](photos/rear.jpg) · [原图](https://www.auto-data.net/images/f129/BMW-X6-M-F96-LCI-facelift-2023.jpg)

## 取点与核对

原始 GIF 为 2749×4054 px。分图按原像素裁切，未镜像或透视矫正。前后视的左右轮胎接地点基本齐平，按车宽归一后车顶、轮胎外缘和镜壳位置接近。侧视图的轮心距与车长之比约为 0.602，原图标注为 2975 / 4935。俯视图沿车身中线检查前后宽度，两侧未见明显透视汇聚。

视角 | 裁切左上角（px） | 比例和对齐基准 | 同机位叠图
--- | --- | --- | ---
正视 | 0, 0 | 中线 x=614，地面 y=953，不含镜宽约 1084 px | [修前](checks/overlay-before-front.png) · [修后](checks/overlay-after-front.png)
侧视 | 0, 1303 | 两轴中点 x=1418.5，地面 y=1009，1487 px 对应 2972 mm | [修前](checks/overlay-before-side.png) · [修后](checks/overlay-after-side.png)
后视 | 1292, 0 | 中线 x=759，地面 y=951，不含镜宽约 1078 px | [修前](checks/overlay-before-rear.png) · [修后](checks/overlay-after-rear.png)
俯视 | 0, 2838 | 车头朝左，x=90 到 2721 为全长，中线 y≈607，轴中点按前悬 890 mm 加半轴距定位 | [修前](checks/overlay-before-top.png) · [修后](checks/overlay-after-top.png)

橙线为 G06，蓝线为游戏网格的可见边。正后视按 F96 车宽 2019 mm、俯视按车长 4948 mm 等比叠合。原图宽 2004 mm、车高 1696 mm，前后悬 878 / 1082 mm。F96 沿用项目的 890 / 1086 mm 和 1695 mm 车高，不对图纸作非等比拉伸。距前后杠端点各 100 mm，G06 俯视的半宽约为 690 / 700 mm。M 版两端的折线按包围形状另取，轮眉外侧达到 1009.5 mm 半宽。

灯罩与车漆共用顶点，侧窗保持整片玻璃。下表是模型验收用的近似截面。横向从中线算起，纵向从两轴中点向车头或车尾量取。灯罩及包围的折角根据实车照估算，未作原厂尺寸标定。

灯罩 | 离地高度（mm） | 横向（mm） | 纵向（mm）
--- | --- | --- | ---
前 | 854 | 525–825 | 2165–2310
前 | 882 | 505–905 | 2075–2315
前 | 930 | 605–963 | 2000–2265
后 | 1053 | 270–820 | 2340–2500
后 | 1105 | 225–954 | 2070–2505
后 | 1144 | 705–905 | 2170–2405

改用弧面玻璃前，车身共 524 个三角面，含后视镜、灯组、底板、轮拱内衬和外饰，不计车轮与驾驶员。车壳、玻璃、内衬及灯罩组成的 432 面主体在 Blender 5.3.1 中合并同坐标顶点后，非流形边和朝向冲突均为 0。对照实车后斜照检查左右灯角、后窗下沿及尾门，转动光源检查车肩和门槛。在车库及昼夜追车视角核对轮廓，制动时左右灯面均连续可见。车尾薄唇与尾门一体，排气口采用深色六边形简化。

## 弧面玻璃

[正视叠图](checks/overlay-glass-front.png) · [侧视叠图](checks/overlay-glass-side.png) · [后视叠图](checks/overlay-glass-rear.png) · [俯视叠图](checks/overlay-glass-top.png)

在 Blender 中保留前后风挡轮廓，侧窗与窗框沿用同一组边界顶点。每块玻璃新增三个内部控制点，车窗合计由 24 个三角面增加到 48 个。按上述口径统计，当前车身为 **548 个三角面**。上表的「修后」对应改玻璃前的 524 面版本。

对照 G06 侧视图，侧窗下沿前后端分别降低 19 和 20 mm，上沿中央抬高 16 mm，后窗角向后延伸 25 mm。单侧玻璃正侧投影面积由 0.564 m² 增至 0.642 m²，约增 13.8%。车顶外轮廓、前后风挡和侧窗内的三个拱点保持不变。

前、后风挡中央相对上下沿连线分别抬高 18、12 mm，两侧控制点取中央拱高的 70%。侧窗由前至后向外拱 18、26、18 mm。拱高按外观估算，控制点记录在 [车身参数](../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs) 的 `x6mf96.glassCurve` 中。仅同一片玻璃内部共用法线，窗框、车柱及车顶保持平面折角。

核对了游戏网格与 Blender 控制点、四片窗框的共边、车库转光以及昼夜行驶和制动。玩家车和道路车流采用相同的玻璃几何与法线。
