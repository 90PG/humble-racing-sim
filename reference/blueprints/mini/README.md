# 三门 MINI Cooper S 与 John Cooper Works

[打开四视对照页](review.html) · [R53](../MINI-R53-Cooper-S/README.md) · [R56](../MINI-R56-Cooper-S/README.md) · [F56](../MINI-F56-Cooper-S/README.md) · [三代同机位](../MINI-F56-Cooper-S/checks/model-fleet.png)

[R53 JCW](../MINI-R53-JCW/README.md) · [R56 JCW](../MINI-R56-JCW/README.md) · [F56 JCW](../MINI-F56-JCW/README.md) · [六车原厂装配](../MINI-R53-JCW/checks/model-all-models.png) · [六车条纹](../MINI-R53-JCW/checks/model-all-stripes.png) · [贯穿款前后斜视](../MINI-R53-JCW/checks/model-works-stripes.png)

五门 [F60 Countryman JCW ALL4](../MINI-F60-JCW/README.md) 有独立的车身脚本、车漆和轮组目录。[F60 复核页](review.html#f60jcw)可查看四视叠图、修改前后、原厂配色、机盖与车侧成套条纹和五款轮面。下文三门车的尺寸、拉花和轮组仅对应 R53、R56、F56。

每款车只装配一套车身。三代均按[精细档](../../车辆设计规范.md#造型与面数)保留车肩折面、牌照凹槽、进气口和排气开孔。将增加的面用在独立灯座、机盖折线、风挡弓形上沿、轮拱内衬和有深度的尾管上。侧窗整片，头灯白、尾灯红，省略灯芯、门缝、天线、徽标和细小饰条。

## 原厂轮圈

在车库的轮毂样式图册中点选轮圈，或从下拉菜单按原厂编号查找。选装会同时装入对应胎规，之后可在「轮组」里单独调尺寸。图卡上的英寸数始终表示原型直径。轮圈编号、截面与配色保存在各车的 `wheels.json`，图卡和实车使用同一组轮辐截面。

车系 | Cooper S | John Cooper Works | 适配资料
--- | --- | --- | ---
R53 | [14 款](../MINI-R53-Cooper-S/checks/model-wheel-catalogue.png) | [8 款](../MINI-R53-JCW/checks/model-wheel-catalogue.png) | [BMW 2006 轮组表](https://myair-bdr.bmwgroup.com/static/manual/RadReif/RadReif/00/mj2006/r50_2006a2.htm)
R56 | [20 款](../MINI-R56-Cooper-S/checks/model-wheel-catalogue.png) | [8 款](../MINI-R56-JCW/checks/model-wheel-catalogue.png) | [BMW Cooper S](https://myair-bdr.bmwgroup.com/static/manual/RadReif/downloads/Rad-Reifen/mj2010/R55_R56_R57/r56_2010_CooperS.pdf)、[BMW JCW](https://myair-bdr.bmwgroup.com/static/manual/RadReif/downloads/Rad-Reifen/mj2010/R55_R56_R57/r56_2010_CooperJCW.pdf)
F56 | [12 款](../MINI-F56-Cooper-S/checks/model-wheel-catalogue.png) | [5 款](../MINI-F56-JCW/checks/model-wheel-catalogue.png) | [BMW F56 轮胎表](https://myair-bdr.bmwgroup.com/static/manual/RadReif/downloads/Rad-Reifen/Zulassungsinfo/F55_F56_F57/2016_07_22_F56_EURO_CN_ZuLa_ab_11_2016.pdf)、[MINI 日本附件册](https://dealer-blog.mini.jp/mini_alc/d2da549cae8fd86b3c836a1e32cc0472c763a69b.pdf#page=2)

图形参考 BMW 的 [R 系列样式表](https://myair-bdr.bmwgroup.com/static/manual/RadReif/downloads/Rad-Reifen/Stylinguebersicht/Uebersicht_MINI.pdf) 和 [501 起样式表](https://myair-bdr.bmwgroup.com/static/manual/RadReif/downloads/Rad-Reifen/Stylinguebersicht/Uebersicht_550.pdf)。轮辐、轮唇、中心盖和车削亮面按游戏精度简化。清单合并同代不同年份及市场的原厂轮圈和附件，不代表某一地区某一年的完整出厂配置。R53 的 R90 有两个直径。F56 JCW 的 501 区分银色和黑色。附件册中注明不适用于 JCW 整车的 506 只放在 Cooper S。

## 看图

用浏览器直接打开本地对照页。首屏是正、侧、后、俯四视图。拖动滑块调整覆盖量，点「线稿」或「模型」查看单层。青线和红线来自实际前后灯三角网格的外边界。单视图只裁切相应区域，缩放对两层同时生效。R53 Cooper S 和 R53 JCW 都可以切换原厂尺寸图、原 S 版四视图和 2003 年线稿。F56 Cooper S 可以切换到 S 版线稿，俯视始终用同代三门原厂图。三代 Cooper S 另有车身轮廓、车尾机位和减面线框对照。三台 Cooper S 的「初次反馈原图」保留第一次叠图，返修前后对照另用同一套新标定重新投影。

照片、底图、对照图和已打包底图的 Blender 工程按项目规则保存在各车目录，仅作本地参考。游戏和代码仓库不分发这些图片。当前版本的脚本、标定参数、截面记录和运行时网格随代码保存。

## John Cooper Works

在车库搜索 R53、R56 或 F56，进入相应车系选择 Cooper S 或 John Cooper Works。也可直接搜索 R53 JCW、R56 JCW 或 F56 JCW。三台 JCW 均按欧洲市场三门前驱 6MT 制作。R53 采用 2006 年原厂安装的调校套件，R56 采用 2010 年款配 JCW 空力套件，F56 采用 2015 年款。每个版本独立保存车漆、轮组、尾翼和调校。复核页的 JCW 车头、车尾对比固定同代车漆、镜头和灯光。

项目 | R53 JCW | R56 JCW | F56 JCW
---|---:|---:|---:
发动机 | W11 机械增压 | N14 涡轮增压 | B48 涡轮增压
功率 PS / 稳态扭矩 Nm | 210 / 245 | 211 / 260 | 231 / 320
轴距 mm | 2467 | 2467 | 2495
前 / 后悬 mm | 642 / 546 | 682 / 565 | 782 / 597
前 / 中 / 后最大半宽偏差 mm | 7.0 / 9.0 / 7.0 | 3.3 / 4.9 / 3.6 | 10.3 / 6.0 / 5.9
Blender 编辑面 | 773 | 927 | 831
三角化车身 | 1040 | 1224 | 1172
装配含尾管与原厂翼 | **1200** | **1384** | **1332**
拆翼装配 | 1172 | 1348 | 1292

R53 与同代 S 共享车壳、灯座和原厂翼，单独计算排气开孔。[R56](r56_jcw.py) 加入侧裙、制动风道、雾灯凹槽及三段后杠开口。[F56](f56_jcw.py) 重排下格栅、风道与分流板，改造尾部扩散器及车顶翼。F56 的红色格栅横梁与周围漆面共边。每代沿用本代的门窗和灯罩基准，俯视偏差以沿用的同代三门图和各车前后悬为准。R56 套件的开口深度、F56 翼座与扩散器的凹陷量参照斜视照片估计。

[发动机声浪](../../../tools/ek9-sound-lab/mini_jcw.py)来自游戏原有四缸 Revforge 循环。按负载调整排气共鸣和上部谐波，保留 R53 机械增压声与 F56 的相位对齐。R56 用同系列 N18 的合成循环近似 N14 音色。动力曲线独立设定。这三套音色均为模拟值。

## 赛车条纹

在「车库 → 车型 → 配色」里打开[赛车条纹](../MINI-F56-JCW/checks/model-stripe-editor.png)。六台车默认关闭。机盖款从格栅向风挡略微展开，贯穿款沿纵向平行延伸至车顶、可拆卸原厂尾翼与尾门。选装时会依据当前漆面明暗预选黑或白，也可以独立选白、黑、红。两种布局和三种颜色均可配合同车的车身色与车顶色。条纹为自定义涂装，尺寸是按灯位、发动机盖开口和尾门凹槽设计的近似值。

[材质代码](../../../src/js/presentation/three-renderer/mini-stripes.mjs)使用车身局部坐标，在原来的漆面上绘制双带和 7 mm 窄边。车灯、玻璃、格栅与牌照使用独立材质。六车开关条纹均新增 **0 个三角面**。设置按车型存储，分享格式见[改装分享 v1](../../../tests/garage-share-v1.md)。装配与涂装共用同一套网格。

## 测量方法

原点取两轴中点在地面的投影。游戏向前为 +Z，向上为 +Y。Blender 以米为单位，坐标依次为游戏的 X、−Z、Y。导出顶点使用毫米，车身与碰撞截面保留米。每张图单独等比缩放。[标定文件](calibration.json)中每行依次为文件名、原点像素 u 和 v、基准像素数、对应毫米数。正、后视以车身宽度定比例，侧视用前后轴距，俯视用图示全长和悬长。侧视、俯视车头向左，整图未作透视矫正。

像素坐标从图片左上角的外边界量起，首个像素中心为 (0.5, 0.5)。按车身中线分别定位每张图，再用胎底或图中的接地线定位地面。复核脚本在正、后、俯视原图上以半像素为步长搜索邻近对称轴。若镜像后线条重合度最高的位置与标定中线相差超过 1 px，会停止出图，须回查裁切与标定。此检查不使用网格，也不会自动移动底图。

每车的 `docs/stations.csv` 对比 23 个纵向截面的左右漆面半宽，排除车轮、后视镜与灯面。选线取外轮廓线的中点，左右合并得到线稿半宽，遮挡位置按同一侧相邻轮廓插值。前段从前杠向后量 50、100、150、200、250、300、400、500、600、750 mm。中段取 Z = 1000、500、0、−500、−1000 mm。后段从后杠向前量 100、180、250、300、400、500、650、800 mm。线稿半宽取整至毫米，误差列取左右绝对值较大者。

对每个截面，游戏漆面的半宽误差须小于 20 mm。风挡以 X = 0、±400 mm 三条纵剖线核对，上下缘允许 25 mm。图纸线宽、窗框宽度、翼板遮挡和直边近似是主要误差来源。前灯、尾灯在下部、中部和上部用相同离地高度核对正投影和侧投影，再从正对、35° 斜视和侧视检查遮挡。低分辨率视图和借用版本的差异见各车说明。这些容差仅用于所列测站。

两侧灯肩沿机盖抬起，再向车轮外侧落下。向下投射射线，在同一纵向位置分别测 X 绝对值为 350、674 和 754 mm 的漆面高度。内点避开进气口，第二点取灯座上方，第三点取外翼子板。表中数值为网格量值，未将灯罩整体垂直平移。

车型 | Z 位置 mm | 灯肩高于内侧 mm | 灯肩高于外侧 mm | 前 / 中 / 后最大半宽误差 mm
---|---:|---:|---:|---:
R53 | 1360 / 1440 | 50.6 / 37.6 | 72.2 / 71.1 | 7.0 / 9.0 / 7.0
R56 | 1345 / 1440 | 34.0 / 39.5 | 49.2 / 59.4 | 3.3 / 4.7 / 3.6
F56 | 1397 / 1460 | 42.1 / 36.2 | 40.0 / 54.0 | 5.6 / 6.0 / 6.1

## 面数与装配

按 `model.shell` 统计。前后灯与漆面共边，车窗以外使用平面法线。车顶两侧各用一个平面，中央保留前后坡度。镜壳和原厂短翼随车顶改色，窗柱保留黑色。下表已包含双管开孔、内衬和管壁。四轮、轮圈及制动件与驾驶员另计。

分组 | R53 | R56 | F56
---|---:|---:|---:
漆面 | 483 | 497 | 502
黑色下饰板、底板与内衬 | 329 | 330 | 324
顶板 / 顶侧 / 窗框 / 玻璃 | 24 / 10 / 28 / 40 | 24 / 10 / 28 / 40 | 24 / 10 / 30 / 34
头灯 / 尾灯 / 雾灯 | 26 / 22 / 12 | 26 / 24 / 12 | 24 / 22 / 12
镜壳 / 镜面 | 24 / 8 | 24 / 8 | 24 / 8
金属 / 格栅及暗部 | 68 / 50 | 68 / 50 | 68 / 52
格栅和尾门亮饰 / 后杠反光片 | 48 / 0 | 51 / 0 | 44 / 8
原厂尾翼 | 28 | 36 | 28
Blender 导出三角面 | 1040 | 1068 | 1054
原厂实装 | **1200** | **1228** | **1214**
拆翼实装 | 1172 | 1192 | 1186

[R53](r53.py)、[R56](r56.py) 和 [F56](f56.py) 根据车身横截面重建机盖、灯座、后窗和前后包围。相邻同材质的共面区域在 Blender 中合并，分别保留 773、768 和 690 个可编辑面。游戏使用三角化副本。检查开孔后的实装网格时还要计入排气管内外壁。

轮胎按可装组合的外包络检查。三台 Cooper S 合计 198 个轮胎与半英寸轮辋宽度组合。六车前轴从左满舵到右满舵取 257 个角度，后轴直行，车身下降 0、20、40 mm。最低车身下，按 R53、R56、F56 顺序，Cooper S 轮胎与车壳的最小净空分别为 20.8、20.9、9.1 mm，JCW 分别为 22.9、23.0、12.1 mm。轮组位置、车轮方向及制动间隙沿用项目轮系测试。

## 复现

[截面](sections.mjs)按各代轴距、轮距和可用胎规生成轮拱、灯位及玻璃的起始网格。[Blender 脚本](model.py)放置四视图，用平面交线定位灯肩、机盖折边和翼子板，重新连接车顶、窗沿、尾门及保险杠，生成镜壳、下进气口、短翼等部件。导出前检查定向边、重合点和零面积三角面。

从项目根目录生成独立输出。Blender 后台任务遵循项目的审核流程，工作区脚本由以下入口运行。禁止修改启动器授权或底图快照。

```sh
out=$(mktemp -d)
node reference/blueprints/mini/sections.mjs > "$out/sections.json"
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P reference/blueprints/mini/model.py -- "$out"
```

R53 JCW 复用 R53 的外壳，导出目录共五套网格与独立工程。确认结果后，将 `*-mesh.mjs` 同步至 [vehicle-dynamics](../../../src/js/simulation/vehicle-dynamics/)，对应工程放在各车的 `docs/`。按[尾管开孔说明](../exhausts.md)用新网格重算对应车型的 `exhaust-cuts.json`。六台车均采用中置双出，每个圆形管口用八边形近似。核对切割结果后再检查实装，不能把基础车身面数直接作为成品面数。

```sh
node reference/blueprints/mini/checks.mjs "$out/layers"
node --test tests/mini-body.test.mjs tests/mini-works.test.mjs tests/garage-share.test.mjs tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs tests/wheel-fitment.test.mjs tests/traffic-body.test.mjs tests/car-catalog.test.mjs
node tools/car-registration-audit.mjs
node tests/architecture.js
node verify.js
# 在运行本地预览、已安装 Playwright 的环境执行
node tests/mini-stripes-web.mjs
```

[复核脚本](checks.mjs)使用本地 Playwright 和 Chrome，从实际装配读取材料与车轮，输出四视透明图层、灯罩边界、等比底图及各台 JCW 的叠图。匹配后将各 ID 的图层同步到对应 `checks/`。R53 和 R56 Cooper S 实车对照每格为 600 × 380 px。F56 Cooper S 采用照片原始裁切比例。三台 JCW 的相机偏移量按 600 × 400 px 标定。偏航角从车头正前方起算，向 +X 旋转为正，俯角向下为正。相机对准轴间中点上方 0.73 m，按轮心、灯位、镜壳、门把手及车顶转折估计透视，单幅整体平移或等比裁切。标定文件中相机依次记录偏航、俯角、距离、目标平面横宽、水平和垂直偏移量。F56 Cooper S 的 `photoCrop` 按左、上、宽、高记录原照裁切框，`roll` 为相机滚转角，偏移量按裁切框原始像素计。车头对照使用相同机位和材料。三台 Cooper S 的车尾对照中，F56 取自反馈截图的估计机位，R53、R56 用后方近水平视角。
