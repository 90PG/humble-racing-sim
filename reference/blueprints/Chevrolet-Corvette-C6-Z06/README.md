# Chevrolet Corvette C6 Z06

车型编号 `c6z06` · 长 × 宽 × 高 4460×1928×1237 mm · 轴距 2685 mm

## 2006 款 Z06 双门固定顶

采用 [Action Blueprints ABP32](https://www.icanvas.com/uk/canvas-print/corvette-c6-z06-blueprint-abp32) 的 [750 × 500 原图](source-abp32.jpg)（[图片来源](https://i.icanvas.com/ABP32?d=2&sh=h&t=1748836687)）。同一张图有 Z06 车鼻进气口、前翼子板出风口、后轮前导风口和四圆尾灯。侧面每边只有一处车门开口，门后是宽后翼子板，俯视的固定车顶与后风挡吻合。下列分图均按原像素裁切，未拉伸或镜像。

视角 | 原图裁切框，右下不含 | 分图基准（px）
--- | --- | ---
[正](front.png) | 509,41 至 727,169 | 中线 108.5，地面 126，车宽约 190
[侧](side.png) | 28,39 至 485,169 | 轮心横坐标约 100、362，地面 128
[后](rear.png) | 505,222 至 725,350 | 中线 110，地面 126，车宽约 196
[俯](top.png) | 28,193 至 485,409 | 中线 107，车鼻至车尾约 436，车轴中点约 231

侧视轴距占车长约 262/435，与 2685/4460 相符。按图中前后悬标注 36.2 和 33.7 英寸取整为 920 和 855 mm。正后视左右接地线水平，中线与风挡及牌照中心一致，镜体均伸出车壳，含镜宽度分别约 205 和 210 px。按各自车宽等比归一后，与俯视约 212 px 含镜宽、约 196 px 车宽相近。前后视车顶离地均约 117 px，按车宽换算仍有约 4% 高差，侧视车轮画得偏大。该图是商业线稿，按正交布局参考轮廓，精度有限。车高、轮胎和轮距采用车型数据，未按图中偏差改动。

## 前杠和前唇

[实车、上一版和本次装配](checks/model-nose.png) · [9 秒车头近景](checks/model-nose.mp4) · [20 个实车机位叠图](checks/model-compare.html) · [美规前杠](checks/model-bumper.png) · [英规前唇](checks/model-splitter.png) · [前杠仰视](checks/model-undercut.png)

[15 秒整车环绕](checks/model-orbit.mp4) · [整车 GLB](docs/C6.glb) · [Blender 场景](docs/C6.blend) · [俯视及纵向截面](docs/sections.md)

上一版的中网靠近杠面，雾灯下沿直接接到黑色前唇，侧面看像一块伸到轮拱的斜板。本次用无前牌的黄色 Z06 确认中网上沿和两侧回折，用蓝车的近照与侧照定位黑色前唇。两车的下沿配置有差别，游戏沿用蓝车的唇边。以下数值从本次模型量取，未作为原厂零件尺寸使用。

- **前杠**　中间脊线下方增加向内翻的上沿。沿车长方向，中央格栅上端比开口上沿靠后约 61 mm。开口两侧独立收进，雾灯留在外侧较浅的位置。主灯下方的斜面向外接到轮拱。
- **下沿**　中网下方先向前伸出，接一段接近竖直的车身色折面，再接黑色前唇。前唇中线处下缘离地 144.3 mm，黑色唇边在各折点的竖向高度约 29–40 mm。每侧四段平面，最外端收回前轮拱。离中线 550、800 mm 处，车鼻前缘分别比上一版后收 44、30 mm。
- **导流挡板**　前唇后方另有一块更低的挡板。按[黄色 Z06 仰视](photos/us-low.jpg)、[蓝车正侧](photos/side-left.jpg)与[蓝车右前低机位](photos/front-quarter-low.jpg)拟合成中间直段和两段折回。中段宽 872 mm，底边比车鼻靠后 384.5 mm、离地 86 mm。两端向后收 162 mm，在离中线 843 mm 处抬至 92 mm，与轮拱内衬连接。两个接缝沿折线设置。
- **表面细节**　中网菱形网格和三根竖撑、前唇每侧三格窄口、排气口和尾部饰条用 256 × 128 的 13 色图表示，36 个三角面指定了局部贴图坐标。中网上沿、进气口两侧、漆面下沿、唇边厚度和回折由网格形成。前灯与雾灯按规范各保留一片白色轮廓。

[2006 年 Corvette 车主手册第 2-21 页](https://www.corvsport.com/wp-content/uploads/2018/02/Corvette-2006-Owners-Manual.pdf#page=83)提到前部导流挡板离地很低，通过坡道时可能擦地。[零件适配表](https://store.tracyvette.com/item/12258/)列出 2006 款 Z06 所用的中段 21992641。侧段轮廓按实车照片估算，资料未给出安装尺寸。游戏已有的车身接地框延伸到车鼻，前端仍取唇边的 144.3 mm，后方挡板没有单独的碰撞体。

### 实车对照结果

用[固定取点](docs/bumper.json)检查十张前端照片，另用第十一张贴地仰视图检查中网和挡板。每张原图等比缩放至宽 1220 px，两版使用相同机位、裁切、漆色和灯光。轮廓取同一高度最外侧车身边缘的横向距离，其他组量到最近的对应可见边界。表中误差单位为 px，箭头左侧为上一版，右侧为本次装配。手工取点、透视估算和车况都会影响结果。

部位 | 标记数 | 中位数 | 平均值 | 最大值
--- | ---: | ---: | ---: | ---:
八个斜视和侧视机位的外轮廓 | 98 | 9.25 → 2.50 | 8.84 → 3.40 | 22.00 → 11.50
中网 | 22 | 2.62 → 0.79 | 4.87 → 1.14 | 27.59 → 4.65
雾灯 | 32 | 4.51 → 1.27 | 6.17 → 1.40 | 26.73 → 3.26
漆面与黑色唇边交界 | 45 | 2.51 → 1.03 | 2.95 → 1.30 | 19.00 → 5.06
前唇底边 | 40 | 1.52 → 1.52 | 2.02 → 1.60 | 11.07 → 5.84

[1146 号仰视机位](checks/model-compare.html#1146)按灯角、车标、后视镜和轮胎接地点等估算。中网的位置不参与相机定位。以下按相同横坐标量竖向距离。中网上下沿使用仰视图的同八列。挡板另取 1146、19、49 号照片中的 20、5、8 列，以轮胎或地面上方最后可见的黑色边缘为准。上一版没有单独的挡板，量到前唇或底板。挡板取点也用于调整形状，数字反映这些照片的拟合程度。

部位 | 标记数 | 中位数 | 平均值 | 最大值
--- | ---: | ---: | ---: | ---:
仰视中网上沿 | 8 | 8.50 → 4.25 | 9.06 → 4.19 | 14.00 → 5.50
仰视中网下沿 | 8 | 8.25 → 4.25 | 8.25 → 4.31 | 10.50 → 6.50
导流挡板底边 | 33 | 29.50 → 1.00 | 25.82 → 1.61 | 44.50 → 5.50

[车灯近照](checks/model-lenses.png)和[整车对照](checks/model-comparison.png)中，前灯 40 个标记的中位距离由 2.26 降至 1.84 px，玻璃 42 个标记维持 2.71 px。额外的 10 号左灯近照中，灯组的中位距离略有增加，见下表。

### 与俯视线稿的差异

[上版四视叠图](checks/model-before.png)与[本次四视叠图](checks/model-overlay.png)沿用同一基准。[23 个截面](docs/sections.md)中，前段最大半宽差由 49.0 增至 118.5 mm。最大差出现在距车鼻 100 mm 处，图上的两侧半宽为 666.7 和 669.7 mm，本次模型为 551.2 mm。中段和后段的最大半宽差维持 53.6 和 63.2 mm。

按车长等比标定，ABP32 俯视图每像素约 10.2 mm，后轮拱处约 197 px，折合约 2014 mm，超过整车标称宽度 1928 mm。保留原图比例和实车尺寸，车鼻转角优先采用多张实车照片中可见的后收幅度。前段半宽差反映模型与商业线稿的分歧，无法据此判定实车的毫米级误差。

## 建模与装配

游戏沿用[车型表](../../车辆设计规范.md)的 4460 × 1928 × 1237 mm，车宽不含后视镜。[Chevrolet 2006 美规订购指南，第 22 页 1YY87](https://www.corvsport.com/wp-content/uploads/2019/09/2006-Corvette-Order-Guide.pdf#page=22)的车长、车宽、轴距和前后轮距与表中一致，车高为 1245 mm，比[项目采用的车型资料](https://www.auto-data.net/en/chevrolet-corvette-coupe-c6-z06-7.0-i-v8-505hp-14521)高 8 mm。保留车型表的车高、轴位和胎规，未改发动机、传动、制动和悬挂参数。前唇最低点离地约 144.3 mm，侧裙为 153 mm。

Blender 场景含四张打包底图、车身和四组可单独隐藏的轮组。游戏原点在前后轴中点，正 X 朝车左，正 Y 朝上，正 Z 朝前。原厂车身 **500 个三角面**，其中闭合车壳、内衬、玻璃、灯组与镜体合计 492 面，机盖进气口、后牌照区和高位制动灯旁的饰片合计 8 面。为保留前杠和挡板的转折，合并了底板内部的分面，后视镜保留镜座、外壳和四边形镜片。只在同一块车窗玻璃内部使用平滑法线。

- 固定顶两侧各一整片玻璃，后风挡中央止于 Z −1918 mm，两侧止于 −1754 mm。四个尾灯沿尾板收角布置，每侧内外灯中心距中线 437、661 mm，离地约 792 mm。下围保留中央两对排气口。
- [银色双五辐轮圈](checks/model-wheels.png)的辐条向轮缘靠拢，前卡钳在轮心后方，后卡钳在轮心前方。轮缘及卡钳角度仅用于显示。GLB 含原厂整车，车身加轮胎 1792 面、轮辋 6504 面和制动组件 1648 面，共 10,444 个三角面。
- [建模脚本](docs/model.py)检查 48 组共面关系、面朝向、退化面、镜座连接、相交和尺寸。闭合部分 738 条边均由两个相反绕向的面共用。[装配复核](../Toyota-GR86/docs/assembly.mjs)核对实际材质和顶点，车身最大坐标差小于 0.00012 mm。GLB 整车与游戏装配逐个有向三角面比对，最大差小于 0.00053 mm。
- 原厂及降低 20、40 mm 时测量轮胎间隙，前轮在 ±0.55 rad 内取 27 个转角。前、后最小间隙约 8.8 和 8.2 mm。另查[四角投影](checks/model-quarters.png)、[三个光照方向](checks/model-light.png)、车流贴图、车灯遮挡和车库缩略图。
- 在 1440、844、568 px 宽的车库依次切换原厂、街道和 GT 尾翼，还原后与初始画面逐像素一致。在 1440 × 900 和 844 × 390 窗口出发，检查车轮转动、卡钳方向和制动灯明暗变化。

## 实车照片和机位

[Collecting Cars 的 2006 年英国交付 Z06](https://collectingcars.com/for-sale/2006-chevrolet-corvette-c6-z06)为勒芒蓝双门固定顶、LS7、六挡手动。下表来自同一辆车，编号对应图库 011546 的 OL-corvette 文件名，例如 [48 号原图](https://collectingcars.imgix.net/011546/OL-corvette-48.jpg?auto=format%2Ccompress&cs=srgb&fit=clip&q=85&w=2000)。照片未翻转。门后短立柱旁的黑色开关和加油口均在后轮前，同侧只有一扇车门。左后斜向和垂直俯瞰缺少同车照片，分别以左右装配投影与俯视线稿交叉检查。模型左右对称，省略英规牌照、车标、灯芯分色和小饰条。排气口以贴合下围的色面表示。

用途 | 原照片编号与方向
--- | ---
前端 | [2 正前](photos/front.jpg) · [1 前方高机位](photos/front-high.jpg) · [3 前杠俯角](photos/nose-high.jpg) · [11 右灯近照](photos/front-lamp.jpg)
前斜与侧面 | [48 右前](photos/front-quarter.jpg) · [18 左前](photos/front-left.jpg) · [49 右前低机位](photos/front-quarter-low.jpg) · [19 左侧](photos/side-left.jpg)
后端 | [45 右后](photos/rear-quarter.jpg) · [46 右后低机位](photos/rear-quarter-low.jpg) · [31 正后](photos/rear.jpg) · [32 车尾低机位](photos/rear-low.jpg)
额外检验 | [10 左灯近照](photos/front-lamp-left.jpg) · [20 左侧远景](photos/side-left-low.jpg) · [39 尾灯与排气](photos/rear-lamps-low.jpg)
轮面与卡钳 | [22 前轮](photos/front-wheel.jpg) · [26 后轮](photos/rear-wheel.jpg)

[Bring a Trailer 的美规黄色 Z06](https://bringatrailer.com/listing/2006-chevrolet-corvette-z06-104/)前方没有号牌遮挡，适合检查中网和前杠包角。[原始链接及取点](docs/us-marks.json)记录七张照片。下沿与蓝车不同，黄色车的唇边不参与蓝车前唇分界线和底边的误差统计。

用途 | 原照片编号与方向
--- | ---
前杠机位 | [1104 正前](photos/us-front.jpg) · [1106 左前](photos/us-quarter.jpg) · [1111 前侧](photos/us-flank.jpg) · [1141 俯角](photos/us-nose.jpg)
仰视机位 | [1146 前杠下方](photos/us-low.jpg)
局部参考 | [1149 雾灯](photos/us-fog.jpg) · [1150 中网](photos/us-grille.jpg)

在宽 1220 px 的完整照片坐标系取点。蓝车的 12 张主照片用轴距、轮距、[轮圈椭圆](docs/rims.json)和[车身特征点](docs/points.json)联合估算机位。椭圆数据依次为中心、两条半轴和转角。三维点依次为横向距中线、离地高度和纵向位置。照片取点依次为照片号、左右符号、u 和 v，坐标 −1 表示该轴未参与拟合。黄车的五个机位按可见的灯角、机盖和车身转折定位，能看到轮圈时也用轮圈校核。

[机位记录](docs/cameras.json)的 camera 依次为偏航、俯仰、滚转（度）、距离（mm）、中心比例（px/m）和参考点像素坐标 u、v。参考点为轴间中点上方 620 mm，crop 为左、上、右、下，右下不含。叠图中可切换模型版本、透明度、可见边界和前杠标记。20 个机位共用同一台模型，每个机位只设置一组相机参数。

### 额外检验

[10、20、39 号机位](checks/model-validation.png)用[单独的标记](docs/validation.json)定位和复核。相机定位点与下表检查点分开记录。灯和窗角量到最近可见边界，尾灯与排气口量到各自可见范围的中心。下表为各组中位数。

检验部位 | 标记数 | 上一版（px） | 本次装配（px）
--- | ---: | ---: | ---:
10 号前灯和雾灯 | 6 | 3.42 | 3.76
20 号前后风挡及侧窗 | 5 | 1.77 | 1.77
20 号前灯外角 | 1 | 0.35 | 0.35
39 号尾灯中心 | 4 | 1.60 | 1.60
39 号排气口中心 | 4 | 4.09 | 3.81

20 号照片前后轮圈外沿宽约 107.3、115.7 px。两版装配均为 107.5、116.0 px。机位估计使用了轮圈，外沿宽度仅作对照。39 号排气口中心最大差从 6.52 降至 6.25 px，排气口按平面色块简化。

## 导出与复现

在项目根目录运行。预先核准的版本可用独立导出启动器。工作区脚本按现有审批流程用下列包装器导出，先在独立目录中核对尺寸、接缝与导出结果，再将 `C6.blend` 和 `C6.glb` 放到本车 `docs/`，将 `c6-mesh.mjs` 放到游戏车型目录。省略[轮组采集](docs/wheels.mjs)时，只导出车身场景和网格。底图、照片、预览和整车模型按仓库约定保存在本地，游戏使用[车身网格](../../../src/js/simulation/vehicle-dynamics/c6-mesh.mjs)。

```sh
D=reference/blueprints/Chevrolet-Corvette-C6-Z06
OUT=$(mktemp -d)
node "$D/docs/wheels.mjs" "$OUT"
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$D/docs/model.py" -- "$OUT"
node reference/blueprints/Toyota-GR86/docs/assembly.mjs "$OUT" c6z06
python3 "$D/docs/sections.py" "$OUT/c6z06.json" > "$OUT/sections.md"
```

[相机和投影脚本](docs/render.mjs)使用项目的 esbuild、Playwright 和 Chrome，需让 Node 能加载 playwright。[对照图脚本](docs/checks.py)使用 NumPy 和 Pillow。要重制两版对照图，先让 `OLD` 指向上一版完整工作区，保留上一版网格、车身参数和轮组。只检查当前版时运行第一行即可。

```sh
node "$D/docs/render.mjs" "$OUT/current"
node "$D/docs/render.mjs" "$OUT/previous" "$OLD"
python3 "$D/docs/checks.py" "$OUT/previous" "$OUT/current" "$OUT/checks"
```

[环绕镜头](docs/orbit.mjs)提供两条路径。近景横跨车鼻，整车镜头绕车一周。车漆、玻璃、轮组与灯光取自车库，另加背景和接触阴影。以 2560 × 1440 输出，使用 FFmpeg 编码为 1600 × 900、60 帧每秒的无声视频。

```sh
C6_NOSE=1 C6_ORBIT=540 node "$D/docs/render.mjs" "$OUT/nose"
C6_NOSE=0 C6_ORBIT=900 node "$D/docs/render.mjs" "$OUT/orbit"
for view in nose orbit
do
  ffmpeg -framerate 60 -i "$OUT/$view/%04d.png" -an \
    -vf 'scale=1600:900:flags=lanczos:out_color_matrix=bt709,format=yuv420p' \
    -c:v libx264 -crf 15 -preset medium -threads 4 -colorspace bt709 \
    -color_primaries bt709 -color_trc bt709 -movflags +faststart "$OUT/model-$view.mp4"
done
```

## 投影复核

- **7064 的前后视不能用于标定。** [前视](auxiliary/7064-front.png)的两侧镜体均在车身最大宽度以内，[后视](auxiliary/7064-rear.png)未画出镜体，[俯视](auxiliary/7064-top.png)却显示两侧明显外伸。三者无法作为同一状态下的正投影配套使用。仅凭这些差异无法区分透视、绘图遗漏和拼图误差。
- [7064 侧视](auxiliary/7064-side.png)已镜像。前后轮心 x 约为 348、1436 px，车身两端约为 99、1725 px，轴距占车长约 67%，与 Z06 的 2685 / 4460 ≈ 60.2% 不符。保留整套图供追溯。
- 另取 2010 年普通 C6 的 [23731 前视](auxiliary/23731-front.png)、[后视](auxiliary/23731-rear.png)和[侧视](auxiliary/23731-side.png)交叉检查。原图前后视车身宽度约 453、467 px，含镜宽度约 510、523 px，比值均约 1.12。侧视原图轮心 x 约为 235、955 px，车身两端约为 10、1202 px，轴距占比约 60.4%。侧视分图已镜像。这些比例较一致，仍不能证明投影方式或 Z06 版本匹配。
- 16410 是 Z06 侧剖图，仅参考局部结构。

## 图源

- [source-23731.gif](source-23731.gif) · [2010 普通 C6](https://getoutlines.com/blueprints/23731/2010-chevrolet-corvette-c6-tag-blueprints)
- [source-7064.gif](source-7064.gif) · [来源](https://getoutlines.com/blueprints/7064/2004-chevrolet-corvette-c6-coupe-blueprints)
- [source-16410.png](source-16410.png) · [来源](https://getoutlines.com/blueprints/16410/2011-chevrolet-corvette-z06-coupe-blueprints)

[车型资料](https://www.auto-data.net/en/chevrolet-corvette-coupe-c6-z06-7.0-i-v8-505hp-14521) · [返回索引](../README.md)

## 尺寸与轮组依据

[Chevrolet Corvette C6 Z06](https://www.auto-data.net/en/chevrolet-corvette-coupe-c6-z06-7.0-i-v8-505hp-14521) [补充](https://www.carsensor.net/catalog/chevrolet/corvette/F003/M002G003/)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1613 / 1588 | 275/35 R18 · 325/30 R19 | 9.5J / 12J
