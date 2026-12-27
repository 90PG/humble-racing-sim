# Toyota 86 GT Limited · 2012 年 4 月 · DBA-ZN6

游戏编号 `gt86`，日本市场首发前期型，双门四座、前置后驱、6MT。日本车名为 86，车库也支持搜索 `GT86 2012`、`ZN6` 和 `FA20`。原厂车身按标准档建模，实装 **668 个三角面**，包括独立的 24 面低翼。拆下尾翼后为 **644 面**，行李厢盖保持封闭。车轮另计。

左右尾管各有十边形金属管身，外径 108 mm，口沿向内收至 94 mm，深色管口内退 4 mm。后杠开孔与管身根部共边。

[六角度调整前后](checks/photo-adjustment.png) · [两代同机位对照](checks/model-generations.png) · [门板、后轮拱与尾灯](checks/model-shoulders.png) · [车头车尾实车同透视](checks/photo-perspective-comparison.png) · [四视叠图](checks/model-overlay.png) · [Blender 场景](docs/ZN6.blend) · [车型索引](../README.md)

## 日本版取值

[丰田日本 GT Limited 6MT 目录](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-86/201204/10074301/)和[Goo-net 同款规格](https://www.goo-net.com/catalog/TOYOTA/86/10074301/)用于核实年款、FA20、质量、尺寸、轮距、后桥 LSD 和齿比。原厂[日本车主手册](https://manual.toyota.jp/pdf/86/86_201203.pdf)中，[PDF 第 156 页](docs/86-201203.pdf#page=156)（印刷 154）给出左侧机械车速表和中央转速表布局，[第 354 页](docs/86-201203.pdf#page=354)（印刷 352）列出 17 × 7J、215/45 R17 87W。备胎及低配 16 英寸轮组不用于基准车。

长 × 宽 × 高（mm） | 轴距（mm） | 前 / 后悬估值（mm） | 前 / 后轮距（mm） | 前后原厂轮组
--- | --- | --- | --- | ---
4240 × 1775 × 1300 | 2570 | 845 / 825 | 1520 / 1540 | 215/45 R17，7J

- 以两轴中点的地面投影为原点，车头朝 +Z，+Y 向上。前后轮心 Z = ±1285 mm，X 分别为 ±760 和 ±770 mm，前后杠 Z = +2130 和 −2110 mm。轮胎几何半径 312.65 mm。
- FA20 水平对置四缸 1998 cm³，1230 kg，147 kW（200 PS）/ 7000 rpm，205 N·m / 6400–6600 rpm。[游戏原厂基线](../../physics-baseline.json)记录 0–100 km/h 为 7.85 s，80–120 km/h 连续加速为 4.99 s。
- [原厂轮面](../../../src/js/simulation/vehicle-dynamics/rim-styles.mjs) A 参考切削亮面的双五辐，下凹处留暗色。B 深灰十辐、C 双六辐、D 古铜六辐为游戏选款。四款均为五孔。

## 线稿取点

正、侧、后视取 [Outlines 29192](https://getoutlines.com/blueprints/29192/2012-toyota-gt-86-coupe-blueprints) 的[完整 GIF](source-outlines-29192.gif)（[原始文件](https://getoutlines.com/blueprints/car/toyota/toyota-gt-86-2012-2.png)，871 × 650 px，网址后缀为 png）。俯视来自 [Outlines 31840](https://getoutlines.com/vector-drawings/31840/2012-2015-toyota-86-drawings) 的[完整 PNG](source-outlines-31840.png)（[原始文件](https://getoutlines.com/vectors/car/toyota/preview/Toyota-GT86-1-Gen-ZN-6-Coupe-2012-Top-View.png)，448 × 448 px）。均为初代前期双门车身。侧视每侧一个门把手、一条长车门后缝，B 柱后为固定角窗。正后图与侧面出自同一组，俯视按同代双门图注、车顶、窗框和翼子板复核。**俯视为无翼版**，只取车壳、灯组与玻璃开口。GT Limited 的翼面和两端小翼按有翼侧后视及实拍定位。

裁切框从整图左上角量起，右、下端不含在内。定位点以分图左上角为原点。车头朝左，原像素裁切，各图单独等比缩放，无镜像或拉伸。

分图 | 裁切框（px） | 中线、轮心与地面（px） | px/m
--- | --- | --- | ---
[正视](front.png) | 0,287,420,578 | 中线 u = 205.5，地面 v = 281，车宽约 356 | 200.563
[侧视](side.png) | 0,0,871,286 | 前后轮心 u = 179.8 / 695.6，中点 437.7，地面 v = 277.8 | 200.700
[后视](rear.png) | 451,287,871,578 | 中线 u = 209.8，地面 v = 281，车宽约 356 | 200.563
[俯视](top.png) | 22,218,274,337 | 中线 v = 58.6，前后杠 u ≈ 24.6 / 234.7，轴心中点 u = 130.15 | 49.552

- 侧视前后杠约在 u = 9 / 859。轴距与车长之比约 515.8 / 850 = 0.6068，目录为 2570 / 4240 = 0.6061。按图上悬长比例分配 1670 mm，取整至 5 mm。玻璃中线的前风挡下沿、上沿和后窗上沿、下沿依次取 Z = +879、+147、−921、−1664 mm。
- 正、后视分别依 1775 mm 车宽标定，反向观察对齐中线和地面。金属顶板在 v ≈ 26–29，侧视约 v = 24，图示高度比目录值约低 25–45 mm。两侧后视镜外端距中线约 200 px，轮胎外缘约 175–177 px。轮胎落在同一接地带，外轮廓未见明显透视汇聚。以目录车高为准，省略细杆天线。含镜宽约 2002 mm 为图上估值。
- 俯视按 210.1 px 对应 4240 mm，从车头向后量 845 + 1285 mm 确定两轴中点。轮拱附近车宽约 88 px，与侧面比例相符。每像素约 20.2 mm，灯角另以分辨率较高的侧后图复核。23 个纵向截面中，前、中、后段左右最大半宽偏差约为 12.2、14.2、13.3 mm。测量排除轮胎和后视镜。

## 实车与细节

英国丰田 [2012–2014 GT86 外观](https://media.toyota.co.uk/images/uk-gt86-static-2012-2014/)与[细节图集](https://media.toyota.co.uk/images/gt86-detail-2012-2014/)仅用于辨认初代前期的灯具、翼子板、轮面和带翼车尾。英牌比例、车名标识及当地配置不用于日规参数。

版本与照片 | 原始文件
--- | ---
英规 [前斜](photos/uk-front-quarter.jpg) | [丰田英国 GT86_STAT_18_DPL_2012](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/05/GT86_STAT_18_DPL_2012-1024x481.jpg)
英规 [左前斜](photos/uk-front-left.jpg) | [丰田英国 GT86_STAT_28_DPL_2012](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/05/GT86_STAT_28_DPL_2012-1024x683.jpg)
英规 [高位车头](photos/uk-front-high.jpg) | [丰田英国 GT86_STAT_15_DPL_2012](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/05/GT86_STAT_15_DPL_2012-683x1024.jpg)
英规 [正前](photos/uk-front.jpg) | [丰田英国 T_9952_FS](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/08/T_9952_FS-1024x684.jpg)
英规 [正侧](photos/uk-side.jpg) | [丰田英国 T_10196](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/12/T_10196-1024x683.jpg)
英规 [后斜](photos/uk-rear-quarter.jpg) | [丰田英国 T_10198](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/12/T_10198-1024x683.jpg)
英规 [侧后](photos/uk-rear-side.jpg) | [丰田英国 T_10197](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/12/T_10197-1024x683.jpg)
英规 [左后](photos/uk-rear-left.jpg) | [丰田英国 T_10201](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/12/T_10201-1024x683.jpg)
英规 [高位后斜](photos/uk-rear-high.jpg) | [丰田英国 T_10200](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/12/T_10200-1024x683.jpg)
英规 [前灯](photos/uk-headlight.jpg) | [丰田英国 GT86_DET_09_DPL_2012](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/05/GT86_DET_09_DPL_2012-680x1024.jpg)
英规 [尾灯](photos/uk-taillight.jpg) | [丰田英国 GT86_DET_11_DPL_2012](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/05/GT86_DET_11_DPL_2012-680x1024.jpg)
英规 [轮面](photos/uk-wheel.jpg) | [丰田英国 GT86_DET_14_DPL_2012](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/05/GT86_DET_14_DPL_2012-1024x683.jpg)
英规 [尾翼](photos/uk-spoiler.jpg) | [丰田英国 GT86_DET_15_DPL_2012](https://media.toyota.co.uk/wp-content/uploads/sites/5/2012/05/GT86_DET_15_DPL_2012-1024x683.jpg)

## 建模与验收

[前脸三机位对比](checks/model-front-shape.png)与[实车同机位叠图](checks/model-front-overlay-2012.png)左列为返修前，右列为本次导出。两版使用相同的橙色车漆、连续白色灯罩和深色中网。三机位按偏航和俯角分别为 0° / 4°、56° / 14°、72° / 5°。叠图红线为轮廓和前杠折线，蓝线为中网与雾灯座，绿线为灯罩。参照[丰田日本 2012 GT Limited 实拍](https://global.toyota/pages/news/older/images/2012/02/02/20210202_02_03.jpg)（[本地原图](photos/jp-front-quarter.jpg)），按 1588 × 1092 图中的前后轮心 (736,708)、(1309,658)、轮圈上下缘和风挡角点拟合透视。偏航约 46°、俯角约 2.61°、滚转约 0.34°，距车身基准点约 8.70 m。单张照片无法唯一确定深度，远侧轮廓、机盖高度与下唇纵深另用四视图交叉核对。英国站原图本次访问返回 403，未用于本轮复核。

左右距中线 545 mm 处，从离地 523 到 555 mm 量取漆面纵深差，约从 113 mm 降至 25 mm。另测 ±489、±575 mm 两个截面，用 45 mm 上限防止灯下再形成近水平台阶。该上限用于识别突阶，约相当于 32 mm 高差内沿 1.4 倍斜率后退。机盖中段在 Z = 1530 mm 处从 765 升至 786 mm，前唇最前点从 Z = 2086 移至 2116 mm。主灯内尖取 (±389,566,2039) mm，中网上沿高 445 mm，中央后退 42 mm。雾灯中心约为 (±713,320,1895) mm，灯座及周边钣金共面。相较上版增加 12 面，用于中网两端的转折、开口侧壁与杠角收口。全车长度、轴距和轮组不变。

车门折线在 Z = −400 mm 处约高 637 mm，在后轮前方 Z = −786 mm 处降到 590 mm。后轮拱独立外扩，最宽处高约 836 mm，越过后轴后向内收。尾灯包角前端约在 X = ±758、Y = 868、Z = −1730 mm。原厂低翼与两个短翼片可一并卸下。两个翼片最高处离地 1036 mm。车库还可换装车身同色街道低翼或哑光黑 GT 高翼，整车分别为 520 和 528 个车身三角面。侧窗按规范合为整片，省略门缝、徽标、前翼子板小饰条和灯内纹理。

### 早期 500 面版本的英国实拍复核

[六角度调整前后](checks/photo-adjustment.png) · [高位车头](checks/photo-front-high.png) · [高位车尾](checks/photo-rear-high.png) · [前后斜视叠图](checks/photo-perspective-overlay.png) · [另一侧前灯与后轮拱](checks/photo-side-comparison.png) · [正侧后灯罩放大](checks/model-lamps.png)

透视图使用丰田英国照片的原像素坐标。由轮心、车窗、镜端等参照点估计相机位置、焦距和滚转角，灯位不参与相机拟合。前俯视看不到轮心，改用两镜端和风挡两角复核。每张照片修前修后共用同一组参数、画幅与裁切。普通斜视轮心投影偏差约 0.6–2.8 px，高位两图的参照点偏差约 1.7–6.5 px。原照片没有可靠的完整相机标定，未对照片做非等比缩放或局部变形。

下表取靠近相机的一侧。车头量主灯内尖、最高角和雾灯中心，车尾量尾灯上内角、包角前端和最低点。数值为投影与手工标点之间的平均距离，单位为原图像素。标点也用于调形，只反映这些照片上三个局部点的吻合程度。两版均为原厂 500 面。

机位 | 调整前 | 本次
--- | ---: | ---:
高位车头 | 10.9 | 3.0
前斜 | 8.3 | 2.3
左前斜 | 15.7 | 6.9
后斜 | 9.4 | 1.1
高位车尾 | 8.3 | 2.6
侧后 | 11.1 | 4.4

左前斜的灯尖仍有约 9 px 偏差。正、侧线稿的灯角与实拍有出入，尤其是前灯内尖、尾灯下沿和翼片高度。按日规目录固定尺寸、轮心和地面后，灯罩边缘结合实拍定位。保留原比例线稿叠图供核查。

### 当前版本的装配与检查

[建模脚本](docs/model.py)在独立米制 Blender 场景中装入四张正交线稿。两代共用建模方法，各自标定轮心、玻璃、灯座与钣金。门板折线、轮拱外沿与灯座分别取点，灯罩与相邻漆面共用边界。四块玻璃各自拟合法线，其余三角面保持平面着色。导出时将 Blender 坐标 (X, Y, Z) 换为游戏 (X, Z, −Y)，[网格模块](../../../src/js/simulation/vehicle-dynamics/gt86-mesh.mjs)保存毫米顶点、分组索引和玻璃法线。装配脚本逐顶点核对游戏 `makeCar` 的 13 个材质分组，顺序一致，坐标差小于 0.001 mm。此数值仅代表导出精度。

投影 | 游戏装配 | 线稿叠图
--- | --- | ---
正视 | [装配正视](checks/model-front.png) | [叠图](checks/overlay-game-front.png)
侧视 | [装配侧视](checks/model-side.png) | [叠图](checks/overlay-game-side.png)
后视 | [装配后视](checks/model-rear.png) | [叠图](checks/overlay-game-rear.png)
俯视 | [装配俯视](checks/model-top.png) | [叠图](checks/overlay-game-top.png)

叠图以橙色标出外部线稿，蓝色为游戏网格的可见边。另见[四角投影](checks/model-quarters.png)、[左右后斜视](checks/model-rear-quarters.png)与[旋转光源](checks/model-light.png)。[车身测试](../../../tests/vehicle-dimensions.test.mjs)分别测量两侧门板折线、轮拱隆起、灯前收窄和尾灯包角，同时检查中网内凹深度、灯座贴合、0° / 35° / 90° 遮挡、轮拱接缝与车流玻璃。在前后斜视的估算相机位置，另用光线投射复核远侧灯罩上半段的可见宽度。[车窗测试](../../../tests/vehicle-windows.test.mjs)检查各片反光连续性。

两代均用 6MT，六个前进挡为 3.626、2.188、1.541、1.213、1.000、0.767，倒挡 3.437，终传 4.100，分别保存改装。[动力参数](../../../src/js/simulation/vehicle-dynamics/310-car-specs.mjs)按[项目日规规则](../../车辆设计规范.md)模拟 180 km/h 限速，制动基线从 160 km/h 起测。FA20 中段扭矩谷的深度、非额定扭矩采样、悬挂、配重、差速器锁止、空气阻力和声浪均含游戏估值。加速时间取自仿真。

在浏览器中对照 DC5、Supra 和 R33 的 264 × 148 选车卡，核对峰值、个性仪表、17 英寸 A 换到 18 英寸 B、刷新存档、另一代轮组独立、还原、上路加速和转向。按[候选轮组](../../../src/js/simulation/vehicle-dynamics/wheel-fitment.mjs)取最大宽 225 mm、最大半径 318.6 mm 的包络，前轮在 ±0.56 rad 之间等距取 257 个转向角，后轮直行。

降低量 | 前轮最小径向间隙 | 后轮最小径向间隙
--- | --- | ---
0 mm | 33.55 mm | 50.91 mm
20 mm | 29.20 mm | 41.28 mm
40 mm | 18.03 mm | 27.43 mm

## 本地复现

通过相对链接共用 [model.py](docs/model.py)、[assembly.mjs](docs/assembly.mjs) 和 [checks.py](docs/checks.py)。按[两代复现步骤](../Toyota-GR86/README.md#本地复现)选用 `gt86`。参考媒体、场景和检查图仅在本机保存。
