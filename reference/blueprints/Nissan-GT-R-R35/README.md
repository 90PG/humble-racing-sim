# Nissan GT-R 2008 日规（CBA-R35）

游戏编号 `r35`。采用 2007 年 12 月在日本上市的 **08MY 标准车**，双门四座，右舵，VR38DETT 双涡轮 V6、六速双离合、四轮驱动。480 PS / 6400 rpm，588 N·m / 3200–5200 rpm，整备质量 1740 kg。上市时间见[日产典藏 418 号车](https://www2.nissan.co.jp/HERITAGE/DETAIL/418.html)，年款和动力见 [08MY 原厂曲线](../../gt-r-powertrains.md)、[CarSensor 日规目录](https://www.carsensor.net/catalog/nissan/gt_r/F001/M001G001/)和 [Goo-net](https://www.goo-net.com/catalog/NISSAN/GTR/10043801/)。

[本次侧面调整](checks/model-flank-camera.png) · [前斜、侧面、后斜近看](checks/model-flank-revision.png) · [侧面与实车对照](checks/model-flank-photo.png) · [整车修前修后](checks/model-revision.png) · [实车同机位](checks/model-photo.png) · [轮拱、后肩与排气口修前修后](checks/model-surface-revision.png) · [独立 Blender 场景](docs/R35.blend)

## 比例与轮组

长宽高 4655 × 1895 × 1370 mm，轴距 2780 mm，轮距前 1590、后 1600 mm。按[日产 FAQ 的非 NISMO 首发数据](https://faq2.nissan.co.jp/faq/show/6298?category_id=768&site_domain=default)取前悬 915、后悬 960、展开后视镜宽 2020 mm。旧车把前后悬估为 955 / 920 mm，车壳相对两根车轴向前偏了 40 mm。保留两轴位置，重定车头、车尾和座舱。

部位 | 前轴 | 后轴
--- | --- | ---
轮心位置 X / Y / Z（mm） | ±795 / 356 / 1390 | ±800 / 353.75 / −1390
原厂胎 | 255/40 R20 | 285/35 R20
七辐锻造轮圈 | 20 × 9.5J，ET45 | 20 × 10.5J，ET25

[日产使用手册第 7-7 页](https://www.nissan.co.jp/SP/OM/GT-R/1211/manual_t00umjf07a-all.pdf#page=302)列有早期七辐轮圈数据，取该行及 5 × 114.3 孔距。原厂 A 轮面采用七支单辐。车轮和制动器独立装配，见[轮组](wheels.json)和[制动器](brakes.json)。[转向参数](steering.json)沿用同代北美、英国车型的资料和游戏估值。

## 线稿与取点

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [标定](docs/stations.json) · [侧视与俯视 93 个截面](docs/profile.json) · [侧窗 33 个截面](docs/side-window.json) · [腰线 57 个截面](docs/waist.json) · [翼子板出风口 7 个截面](docs/side-vent.json)

取前后轴中点的地面投影为原点。X 向车左，Y 向上，Z 向前。以下投影坐标按左上角起算，单位为像素。分图保留各自宽高比，侧视和俯视都朝左。

- **侧视与俯视**取自[車の塗り絵・CADデータ，日産 GT-R（R35）2008 年式](https://nurie-cad.matrix.jp/modules/d3downloads/index.php?cid=2&intree=0&orderby=titleA&perpage=10)的[原始 DXF 压缩包](source-R35_DXF.lzh)（条目 110）。侧面每侧一扇门，门把手在侧窗后半段下方，门缝落在后轮前，俯视的窗角、镜脚和翼座对应同一双门车身。两轴轮圈同径，圆心 X 约 15428.69、18208.69，差 2780.00 mm。地面 Y 约 11805.45 mm。按每米 500 px 输出，侧视原点 (1200, 730)，前后轮心横坐标 505、1895。原图侧视总长约 4650.06 mm、高 1370 mm，前后悬约 917.7 / 952.4 mm，端点以日产数据为准。
- 俯视按中线和全长标定，左右车身边缘对称，轮轴由侧视和日产前悬定位。原稿标长 4650 mm，各方向统一乘 4655 / 4650。原点 (1200, 540)，车头 Z = 2305 mm，车尾 Z = −2350 mm。每 50 mm 记录车身两侧最外点，同时记录侧视上沿。镜脚遮住门板的 Z = 200–400 mm 区间由 150 和 450 mm 两端线性内插。车轮与镜壳不参加车身半宽比较，镜壳另量。可用 [drawings.py](docs/drawings.py) 从原始图重建分图与截面表，依赖 7zz、ezdxf、Pillow。
- **正视与后视**取自 [Outlines 7273 的前期 GT-R](https://getoutlines.com/blueprints/7273/2008-nissan-skyline-r35-gt-r-coupe-blueprints)。[完整原图](source-7273.gif) 933 × 493，正视裁切 (0, 0, 293, 215)，后视 (0, 265, 293, 220)，括号内依次是左、上、宽、高。两图中线均为 142，地面分别为 208 和 195。车身两侧描线中心相距约 258 px，按 1895 mm 等比换算。反向对齐后逐行核对轮胎接地点、车肩和车顶，两端轮廓基本重合，未见明显透视汇聚。展开镜宽约 274 px，换算约 2012 mm。图上车高约 180 px，折算比标称低约 48 mm，车高和顶线采用日产规格和侧视 CAD。保留同页[旧侧视](auxiliary/7273/side.png) (294, 0, 639, 205) 和[旧俯视](auxiliary/7273/top.png) (293, 211, 640, 282) 作为辅助。
- [ChargeSpeed 说明书](https://chargespeed.com/products/manual/R35_R_OVF.pdf#page=2)（[本地副本](docs/source-chargespeed-r35.pdf#page=2)）第 2 页的正后图转正后核对早期格栅、灯位和尾翼。第 1 页写明后轮眉每侧加宽 20 mm，图中总宽 1935 mm，只用于交叉检查未改动的部位。原厂后肩宽度取 2008 年 CAD。

## 形体与验收

[建模源文件](docs/model.py) · [Blender 顶点和分组](docs/r35-mesh.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r35-mesh.mjs) · [实装核对](docs/checks.mjs) · [外形回归](../../../tests/r35-body.test.mjs)

车库、玩家与车流使用同一套原厂车壳。先在独立 Blender 场景按四张等比底图建模，沿折边切分平面。翼子板、玻璃、灯罩、进气口、尾翼脚和尾管都与相邻面共用边界。车身硬边用平面法线，只有各片玻璃内部共用法线。保留大轮廓，省略门缝、徽标、灯内透镜与格栅网纹。

- **车头**　前唇最前点 Z = 2305 mm，格栅上沿中央 Z = 2202 mm。大灯沿机盖两侧从 Z = 2155 mm 掠至 1488 mm，外沿独立转入翼子板。机盖两个开口、早期上窄下宽的进气口及横梁按各自平面建模。前翼子板由轮拱外板、上肩、向前下折的灯座和杠角交接。轮拱翻边采用两圈平行弦，减少斜光下轮拱顶端的三角反光。
- **座舱与后肩**　前风挡中央下缘和上缘的 Z 为 955、193 mm，外侧为 737、64 mm。后窗中央上缘和下缘为 −969、−1723 mm，外侧为 −897、−1610 mm。后侧窗尖端约在 Z = −1087 mm，宽 C 柱接入后翼子板上方的肩线。前窗柱黑色，车顶与车身同色。侧窗按项目约定保留连续深色玻璃面。
- **[车门和后肩](checks/model-flank-revision.png)**　门板上沿沿着 DXF 的 `27E1D` 圆弧取点，从出风口上方约 766 mm，经车门中段 848 mm，上扬到后肩 925 mm，再向尾灯放平。门板最宽处的转折在 792–797 mm 之间，消除原来从门中段向后轮拱下折的亮边。下沿按 `27DCA` 自出风口下方沿 326 mm 等高线向后收，至后轮前方结束。侧裙上方的凹面在 Z 约 −541 至 −768 mm 之间逐渐收窄。
- **[翼子板出风口](checks/model-flank-photo.png)**　以前翼子板的斜边 `27DCB` 和开口内沿 `27E20` 定位两侧边缘。沿车长方向量，槽宽约 46–47 mm，后沿向车内收约 19–20 mm。内收量按前后斜照估计。前斜看见细缝，后斜能看见内壁。
- **车尾**　从后轮拱到灯角取连续折面。后窗、翼座、四个灯面、牌照槽和下围分别定位。后视投影中内灯圆心约在 (±478, 844)，半径 82 mm，外灯圆心约在 (±683, 861)，半径 99 mm。每只灯用单个十二边形开口，保留外大内小的关系。原厂翼与后盖共边，卸下后沿两组支脚底边封回盖板。
- **[四出排气](checks/model-exhaust-revision.png)**　侧视 DXF 中两只口沿的投影约高 120、宽 37.6 mm，中心离地约 340 mm，Z 约为 −2252 和 −2208 mm。结合后视图取每侧两个中心的横向距离 140 mm，内外管中心距中线各 553、693 mm。外管向车头收 44 mm，口沿沿后杠斜切。外露金属壁从初稿的 110 mm 缩至 12 mm，暗色内腔保留 88 mm 纵深。外露量与内腔深度是模型取值。后围凹槽、口沿与管壁直接从[本车参数](vehicle.json)生成，跳过通用尾管切割。
- **轮拱**　CAD 中轮拱顶端离地约 722 / 726 mm。为保留游戏的最大胎宽、满舵和降低车身行程，前后开口顶端取 760 / 755 mm。轮心、轮距和胎径保持原值。取前轮最大半径 360、半宽 132.5 mm，后轮最大半径 357.25、半宽 147.5 mm。在前轮 ±0.54 rad 内取 193 个角度，原高、降 20、降 40 mm 的前轮最小间隙约 4.68 / 4.68 / 4.31 mm，后轮约 15.75 / 13.80 / 4.00 mm。

### 轮廓与面数

[侧视和俯视](checks/model-profiles.png) · [正视和后视](checks/model-ends.png) · [侧俯修前修后](checks/model-profiles-revision.png) · [前后修前修后](checks/model-ends-revision.png)

红线是游戏装配投影。按轮轴对齐旧车和新车，分别与同一套 DXF 线稿比较。[车身截面](docs/profile.json)从 Z = −2300 至 2300 mm，按三角形边与横截面的交点求最外轮廓。下表单位为 mm，偏差只描述相对线稿的形状，不能视作实车测量精度。

项目 | 原车壳平均绝对偏差 | 重做后平均绝对偏差 | 重做后最大绝对偏差
--- | ---: | ---: | ---:
侧视上沿，含原厂翼 | 35.15 | 2.72 | 8.00
俯视左半宽 | 31.45 | 1.90 | 4.90
俯视右半宽 | 31.45 | 1.90 | 4.90
侧窗上沿，两侧分别测量 | 19.43 | 2.20 | 7.17
侧窗下沿，两侧分别测量 | 40.84 | 0.51 | 1.94

侧窗从 Z = −1050 至 550 mm 每 50 mm 取一个截面，分别量两侧玻璃三角形的最高和最低交点。上沿沿 DXF 侧窗开口的六段弧线取点，下沿取门板上缘。侧镜遮挡处从 Z = 217 mm 的可见下沿向前窗角 Z = 557 mm 直线内插。前窗角和后窗尖另外在三维空间复核。

车身与侧窗截面的回归限值取单点 10 mm、平均 4 mm 以下。侧视和俯视每像素约 2 mm，两像素宽的线条约占 4 mm。平均偏差控制在一条线宽内，弧线改用直线段的局部偏差最多允许 5 个像素。轮拱内缘不计入外轮廓，另做轮胎间隙检查。

这次侧面调整另按[同一机位](checks/model-flank-camera.png)比较前后两版。银色车漆，偏航 35°、仰角 8°，主光偏航 −6°，每米 148 px。腰线从 Z = 900 至 −1900 mm 每 50 mm 取肩面下缘，平均绝对偏差由 2.43 降至 0.91 mm，最大偏差由 8.67 降至 2.73 mm。出风口从离地 400 至 700 mm 每 50 mm 分别取前后两条边，两边最大偏差为 2.62 和 3.21 mm。腰线和槽边都在一条线宽内，回归限值取 4 mm。

采用精细档。原厂 `model.shell` 共 **1492 个三角面**，拆翼 1432，街道翼 1476，GT 翼 1484，均不计车轮、制动器与驾驶员。造型投入集中在主要转折、轮拱内衬、进气口纵深、翼座和四个开孔的管腔。按共享边且法线夹角不超过 0.1° 合并相邻三角形统计，车漆和车顶的连续面由初稿 601 块降至上版 373 块，本次侧面调整后为 369 块。这个统计衡量表面分割，预算始终按实装三角形计算。

分组 | 三角面 | 分组 | 三角面
--- | ---: | --- | ---:
车漆（含原厂翼） | 689 | 车顶 | 60
底板、内衬和深色饰板 | 274 | 格栅、风道、牌照槽与管腔 | 133
金属口沿、管壁与侧出风口 | 134 | 车窗 | 78
镜壳 | 42 | 镜面 | 8
前灯 | 18 | 尾灯 | 40
黑色前窗柱 | 16 | 合计 | 1492

[左右侧视](checks/model-sides.png) · [四向斜视](checks/model-views.png) · [低机位与俯斜视](checks/model-oblique.png) · [灯面正对与斜向 35°](checks/model-lamps.png) · [板面近看](checks/model-surfaces.png) · [转动光源](checks/model-lighting.png) · [侧面不同光向](checks/model-flank-light.png)

### 实车对照

[同机位并排](checks/model-photo.png) · [投影叠照](checks/model-alignment.png)。以轮心、轮辋上下沿、侧窗尖端、翼尖等共同取点估计透视相机，对准 (0, 690, 0) mm。各图只作等比裁切。偏航以正前方为 0°，仰角为相机离水平面的角度。原始镜头参数和具体选装情况未知，照片用于核对比例与衔接。

照片 | 偏航 / 仰角 | 估计距离 | 主要取点
--- | --- | ---: | ---
[日产典藏首发车前斜](photos/heritage-front.jpg)（[原图](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/img/modelDetail/418/high.jpg)） | 38.05° / 4.97° | 11.38 m | 前唇、灯角、镜脚、玻璃和轮圈
[2008 年后斜](photos/rear-2008.jpg)（[原图](https://www.motordesktop.com/pictures/nissan/2008-nissan-gt-r/2008-Nissan-GT-R-02-1280x960.jpg)） | 135.18° / 11.23° | 9.73 m | 后肩、尾翼、灯位和排气口
[2008 年近侧视](photos/side-2008.jpg)（[原图](https://www.planetcarsz.com/assets/uploads/images/VEICULOS/N/NISSAN/2008_NISSAN_GTR/NISSAN_GTR_2008_017.jpg)） | 99.92° / 2.44° | 15.23 m | 轴距、顶线、侧窗下沿及轮拱

另存 CarSensor 同期目录的[前斜](photos/front-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S154/NI_S154_F001_M001_1_L.jpg)）、[后斜](photos/rear-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S154/NI_S154_F001_M001_2_L.jpg)）和[座舱](photos/cockpit.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S154/NI_S154_F001_M001_3_L.jpg)），用于核对版本、门数和仪表。线稿和照片仅供本地建模检查。

### 复核流程

按项目的 Blender 后台审核流程将 [model.py](docs/model.py) 的输出放入独立目录。脚本打包四张底图，核查共边、朝向、退化和相交，再按游戏坐标导出。以 `out` 指向该目录，从项目根目录运行以下命令。原厂装配逐材质和逐顶点复核，最大坐标差小于 0.001 mm。

```sh
node reference/blueprints/Nissan-GT-R-R35/docs/checks.mjs "$out" --raw
# 核对独立导出，接入对应的 r35-mesh.mjs 后复查实装。
node reference/blueprints/Nissan-GT-R-R35/docs/checks.mjs "$out"
node --test tests/r35-body.test.mjs tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs
```

返修前用 `--snapshot` 在独立目录记录当时的装配。实装检查可加 `--before <原版目录> --detail-before <初稿目录>` 输出相同机位、色板和光照的对比图。单独加 `--before <上版装配目录> --side` 可输出侧面调整前后的整车和局部对照。旧车和初稿只用于离线核对。

## 动力与路试

[发动机曲线](../../gt-r-powertrains.md)按 08MY 原厂曲线与日规首发参数拟合。按[三挡轮上测功、原配轮组质量与日规车路试](../../gt-r-powertrains.md#r35-传动标定)估算传动系数和转动惯量。四驱分配、差速器、换挡时间、极速与悬架采用游戏估值。[原厂物理基线](../../physics-baseline.json)中 0–100 km/h 为 3.60 秒，80–120 km/h 连续加速为 2.29 秒。[直线回归测试](../../../tests/skyline-gtr.test.mjs)中干地静止起步 400 米为 11.68 秒，四分之一英里为 11.73 秒，均未扣除首英尺。[路试对照](../../gt-r-powertrains.md#r35-分段与计时口径)另列扣除首英尺后的用时及冲线速度。

[返回车型索引](../README.md)
