# 本田思域 Type R EP3 · 2001 日规前期

游戏编号 `ep3`。英国生产、日本销售的三门掀背标准版，右舵，前驱 6MT。与 [2004 年款](../Honda-Civic-EP3-2004/README.md)共用车系卡、七辐轮面造型和原厂动力参数，调校、外观、圈速按编号保存。前期采用横向一体下进气口、较浅的上格栅。原车为反射式前灯，游戏按每侧一块白色前灯、一块红色尾灯表现。标准版提供冠军白、米兰红和夜鹰黑珍珠。

[日规前期零件目录](https://partsouq.com/en/catalog/genuine/parts?c=Honda&gid=512&q=EP3-1100088&ssd=%24DRcYX1ZaWnICBQZbVUEKTUZ1WE1aUhMlS0xVRlRfVnRzO1YHbXNrcW1RbnUIEh5_YhU%24&vid=236005)列有白色和闪亮银两种轮毂及中心盖，未逐项标注车身色对应关系。游戏参照[后期配色表](https://www.honda.co.jp/auto-archive/civic/type-r/2005/color/)推定冠军白配白轮，米兰红和夜鹰黑珍珠配闪亮银轮。

## 规格和取舍

- [本田规格表](https://www.honda.co.jp/factbook/auto/civic-r/200110/08.html)、[日规配置与车色](https://www.carsensor.net/catalog/honda/civic_type_r/F002/M001G001/)。长宽高 4135 × 1695 × 1430 mm，轴距 2570 mm，前后轮距均为 1470 mm。采用不带空调的 1190 kg 版本。
- [普利司通适配表](https://tire.bridgestone.co.jp/search/car/3/440/5518/19137/21838/)给出四轮 205/45 R17 84W、7.0JJ。胎外径 616.3 mm，轮心横坐标 ±735 mm，纵坐标 ±1285 mm。
- K20A 1998 cm³，215 PS / 8000 rpm，202 N·m / 7000 rpm。齿比 3.266、2.130、1.517、1.212、0.972、0.780，倒挡 3.583，终传 4.764。扭矩曲线中间点、转速限制、制动、重心、悬架、限滑和阻力均为游戏标定。[物理台架](../../physics-baseline.json)原厂 0–100 km/h 6.84 s，80–120 km/h 4.22 s。

## 外部图源

[2002–03 Civic Si Service Manual，第 2-14 页（PDF 第 26 页）](https://www.integra-type-r.com/documentations/atelier/manuel/Honda%20Civic%20EP3%20%2802-03%29%20Service%20Manual.pdf#page=26)提供[完整原页](source-civic-si-2-14.png)及[正](front.png)、[侧](side.png)、[后](rear.png)、[俯](top.png)四视图。分图顺时针旋转 90°，没有拉伸或透视校正。手册四图同页，俯视及侧视仅一条侧门后缘，侧视每侧一只把手、固定后侧窗，前后视车宽、轮心和镜位成对对齐。四图均为同代三门 Si，原图标注车长 4210 mm，含不同包围与天窗，用于校准车舱、轮心、主要轮廓和灯罩开口。

在原图像素下，侧视前后轮心约 x=285、1107，地面 y=516，按 822 px / 2570 mm 标定。正、后视中线 x≈352、354，地面 y≈516，车宽约 548 px。俯视按原车长 1314 px / 4210 mm 标定，以两轴中点 x≈690、车身中线 y≈326 对齐。扫描和各视图绘图比例有少量差异。以日规规格为准，前后悬按侧视及实车估计分为 825 / 740 mm，不照搬 Si 的车头和尾门附件。

[Car Sensor F002](https://www.carsensor.net/catalog/honda/civic_type_r/F002/) 对应 M001 影像包括[前斜](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F002_M001_1_L.jpg)、[后斜](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F002_M001_2_L.jpg)和[座舱](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F002_M001_3_L.jpg)。本地归档在 [photos](photos/)。灯罩包角、保险杠、三门车窗、镜座、侧裙、尾翼和双出排气按实车复核。省略天线与细小字标，侧窗按项目规则用连续玻璃。

## 车尾与实车对照

[两款实车侧面叠图](checks/model-hatch-comparison.png)中左栏为实拍，中栏橙线为本次修正前的 600 面模型，右栏蓝线为当前模型。另见[本款整车与实车并排图](checks/model-hatch-photos.png)、[车尾侧视与后斜视](checks/model-hatch-form.png)、[三门 Si 侧视局部](checks/model-hatch-drawing.png)和[可旋转的车尾模型](checks/model-budget.html#hatch)。

- [HMR 614，2001 年前期](https://hm-r.co.jp/shop/civic_type_r/ep3/614)和 [HMR 933，2005 年后期](https://hm-r.co.jp/shop/civic_type_r/ep3/933)的配置表将后杠、尾翼、减振器及排气列为原厂。本款采用 2001 年前期实车左侧与左后方照片。本地可看[侧面](photos/hmr-614-side.jpg)、[正后](photos/hmr-614-rear.jpg)和[后斜](photos/hmr-614-quarter.jpg)。
- 两张侧照均为 1200 × 800 px。前期轮心约在 (195, 608) 和 (997, 618)，后期约在 (985, 614) 和 (223, 616)。按 2570 mm 轴距、轮心和照片记录的 20 / 60 mm 焦距分别估算机位。同一行的模型使用同一相机，车身未作局部缩放。轮拱顶部比照片略高，保留车身降低及换胎时的间隙。
- 尾门中段接近竖直，尾灯外侧沿车角向前收。后窗两侧的钣金接到尾翼端板，后三角窗后角增加一段短边。后轮拱靠后杠的端点由 155 mm 抬至 242 mm，后杠对应边高 245 mm，侧裙仍高 155 mm。后杠在高度 386 mm 处向内收，再接到底部包围。截面见 [rearTurn、rearApron 和 spoiler](docs/stations.json)。
- 按 Si 侧视原图的 y=117–157 和 241–281 px 两段，每 8 px 取一行，共 12 行。对比 x=1160–1336 px 内最右侧深色线带的中点（8 位灰度低于 140）与同高度后窗、尾门钣金的最外轮廓。横向平均绝对偏差由 15.6 px 减到 2.6 px。此项仅衡量扫描图中的后窗及尾门，避开雨刷、尾翼、后杠和排气。

## 灯罩与后翼子板

[前期](https://www.icbmotorsport.com/ep3cityrguhe.html)和[后期](https://www.icbmotorsport.com/jdmciep304ty.html)日规 Type R 原厂非 HID 前灯的适配说明分别列出同年段的美规三门 Si。[英规 Type R 尾灯装到美规后期 Si 的记录](https://www.reddit.com/r/EP3/comments/1lgks5l/)显示外壳贴合，但转向灯座需要处理。结合[本田改款说明](https://global.honda/jp/news/2004/4040122-civic.html)和日规前后斜照，两款模型共用灯罩开口。这是外形近似，不能据此认定各市场总成或插头相同。

- 正后视按 548 px / 1695 mm 换算。前灯下沿约在原图 y=329–332 px，模型取离地 574 mm。尾灯下沿约 y=290–293 px，模型取 695 mm。左右按中线镜像，灯面沿车身折边转向侧面，省略灯芯、分色和描边。
- 正视在原图 y=270、278、286、294、302、310、318、322 px 取样，后视在 y=217 至 281 px 每隔 8 px 取样。逐行比较左右灯罩的内外边界，前灯横向平均绝对偏差约 1.1 px，最大约 2.7 px。尾灯平均约 1.2 px，最大约 4.6 px。这些值仅表示与 Si 扫描线稿的吻合程度。
- 侧视按轮心标定。尾灯外角向前包到距轴距中点约 1.66 m 处，内侧下角约 1.90 m。后窗边框和侧窗后的 C 柱各自共面，后杠各高度的转角分别接到轮拱侧板。所有漆面保留硬边，不跨折面平均法线。
- [灯罩与 Si 线稿](checks/model-lamp-fit.png)上排为前灯，下排为尾灯。左列橙线为原模型，右列蓝线为本次修正。另见[尾灯外角](checks/model-corner.png)、[尾部转动光源](checks/model-rear-light.png)、[前灯至轮拱](checks/model-front-corner.png)和[整车修正前后](checks/model-gallery.png)。同一行使用相同机位、车漆和光源。

## 车顶与侧窗

俯视图上，车顶两道纵向折线在侧窗上沿的内侧。沿车长分别量取左右折线之间的距离，再用正、后视图校准前风挡、后窗和 C 柱。下表给出三门 Si 扫描图上的近似读数，以及同一截面上游戏模型的折线间距。模型尺寸用于对照，未作为原厂实测数据。

| 位置 | 距轴距中点向后 | Si 原图横坐标 | Si 折线间距 | 调整前 | 调整后 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 前段 | 138 mm | 733 px | 约 320 px | 1132 mm | 1028 mm |
| 中段 | 702 mm | 909 px | 约 315 px | 1136 mm | 1004 mm |
| 后段 | 1282 mm | 1090 px | 约 296 px | 1120 mm | 952 mm |

- [车顶折线与 Si 俯视图](checks/model-roof-fit.png)中，左橙为减面前的车壳，右蓝为调整后的车壳，车尾朝右。粗线沿实装网格的折边绘制。折线间距从前段到后段收窄 76 mm，车身最宽处仍为 1695 mm。
- [正视与后视局部叠图](checks/model-roof-ends.png)上排为前风挡，下排为后窗。后窗上沿两角的间距从 1190 mm 调至 982 mm。侧窗上沿、车顶折线和尾翼分别取点。[俯视与后斜视对比](checks/model-roof-revision.png)使用同一组机位和光照，灰蓝色仅用于观察折面。
- [共用截面](docs/stations.json)保存车顶折线 `roofCrease`、车顶侧缘 `rail`、侧窗轮廓 `window` 及后窗上缘 `back`。两年款共用这些截面。

## 前挡风玻璃

[俯视修改前后与蓝图叠合](checks/model-windscreen.png)中车头朝左，右栏灰线为三门 Si 蓝图，蓝线为实装模型的可见边界。玻璃下沿沿雨刷后方的玻璃轮廓取点。在原图中线 y≈326 px 处，玻璃边缘约在 x=349 px。旧模型中点投影在 x≈319 px，靠近雨刷。下沿中点后移 98 mm，改为五段，中央 316 mm 展平，两侧依次向后收 27 mm 和 63 mm。上沿改为三段，中央平段宽 392 mm。上述尺寸是模型取值。

在 Si 俯视原图 y=126 至 526 px 之间，每隔 10 px 取一行。在 x=304 至 391 px 内，取最靠近玻璃内部的深色线带中点（8 位灰度低于 140），与同一行从上向下投射到游戏玻璃的前缘比较。41 处横向平均绝对偏差由 10.3 px 降至 1.2 px，中线处由 29.6 px 降至 1.0 px。统计只针对这张扫描图上的前风挡下沿，未涵盖两端圆角。

[俯视、前斜与正视](checks/model-windscreen-angles.png)使用同一组机位和光照。网格共用玻璃和机盖的交线，A 柱及相邻顶板各自共面。前风挡从 4 面增加到 8 面，底板和上格栅各省 2 面。共用截面中的 `cowl`、`screen`、`roofCentre` 依次记录风挡下沿、上沿和车顶中央面板的半宽及高度。引擎盖视角跟随新的下沿位置。

## 原厂尾翼与右侧双出

[本田原厂配置表](https://www.honda.co.jp/factbook/auto/civic-r/200110/07.html)列出大型尾门扰流板和 LED 高位制动灯。对照[该年款后斜照](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F002_M001_2_L.jpg)，翼面中段平缓，外端沿后窗两角下收。模型后缘中央 328 mm 为单色红色高位制动灯，占 2 面，随制动点亮，拆下原厂翼时一并移除。前灯仍为整块白色，尾灯仍为整块红色。

[三车正后照与排气叠图](checks/model-hatch-tips.png)使用上述两辆白车和 [HMR 2184 后期银车](https://hm-r.co.jp/shop/civic_type_r/ep3/2184)的[正后照](../Honda-Civic-EP3-2004/photos/hmr-2184-silver.jpg)。按车宽、尾灯边界和照片焦距估算，两只管口中心距车身中线约 390–400 mm 和 470–485 mm。模型从 438 / 530 mm 调至 396 / 480 mm，右侧共用开口随管口移动。尺寸按照片估计，未作实车测量。

两管中心相隔 84 mm，离地 268 mm，外径取 74 mm。内侧管口比外侧向后多伸 12 mm。管口至管底的纵深分别为 108 mm、96 mm。每只八边形尾管外壁 12 面、金属口沿 16 面、深色内腔 8 面。内腔向管底收拢，省下的 8 面用于后杠折线。管壁与车壳在 Blender 中共用接边，装配时跳过通用尾管切割，避免重复生成。

- [实车与修改前后对照](checks/model-tail-compare.png)与[同机位放大图](checks/model-tail-reference.png)采用后斜照估算的机位。另见[尾翼三个角度](checks/model-spoiler.png)和[管口三个角度](checks/model-exhaust.png)。
- [后斜视对比](checks/model-rear-update.png)、[前斜视对比](checks/model-front-update.png)与[底部对比](checks/model-underbody.png)均按同一行相同视角、相同光照渲染。

## 车壳三角面分配

[交互预览](checks/model-budget.html)按游戏中实际装配的车壳统计。可切换前后期、切换修改前后、隐藏车轮、显示线框、单独查看部件及预览制动。下表的调整前对应「减面初版」，即重做尾管和前风挡之前的版本。切到「车尾侧面」可在「车尾修正前」与「当前版」之间对比同为 600 面的两版。每个三角面只统计一次，车轮与驾驶员另计。

| 部件 | 调整前 | 调整后 |
| --- | ---: | ---: |
| 钣金、车顶与窗框 | 347 | 310 |
| 前后灯罩 | 38 | 38 |
| 车窗玻璃 | 23 | 28 |
| 格栅、风口、牌照、徽标与门把手 | 30 | 28 |
| 后视镜含镜座 | 32 | 20 |
| 四个轮拱内衬 | 52 | 44 |
| 底板及后杠开口内侧 | 32 | 24 |
| 双出尾管 | 16 | 72 |
| 可拆尾翼含高位灯 | 24 | 36 |
| **合计** | **594** | **600** |

轮拱内衬由每处 13 面减到 11 面，每处外沿的九个轮廓点保留。原厂和改装轮胎按最大半径与半宽包络检查，车身降低 0、20 和 40 mm，前轮从左满舵到右满舵检查 27 个角度。测得最小间隙为前轮约 21.7 mm，后轮约 22.1 mm。

## 导出与复核

[Blender 建模脚本](docs/model.py)在独立场景中放置底图，按[共用截面](docs/stations.json)和各年款前杠放样。以两轴中点地面为原点，坐标依次为左、上、前，单位 mm。工作区入口按项目审核流程执行，一次导出两个版本到独立目录。核对 [.blend](docs/EP3-2001.blend) 和材质流后同步到 [ep3-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/ep3-mesh.mjs)。

实装车壳从 798 个三角面减至 **600 个三角面**，共减少 198 个。拆下原厂翼后为 564 个三角面。实装顶点与导出位置最大误差小于 0.001 mm。车身与车窗测试覆盖轮心及轮胎接地、转向扫掠、降低 0/20/40 mm、对称灯位、正对和 35° 视线、灯罩下沿、前风挡上下沿、车顶中央及三处折边、后窗宽度、原厂翼灯位、尾管口沿与内腔、尾门倾角、后轮拱末端高度、C 柱与后杠平整度、边界闭合和车流玻璃。

- [四视图并排对照](checks/model-four-view.png)从左至右为三门 Si 线稿、游戏模型与两者叠图。[四视叠图](checks/model-orthographic.png)中蓝色为实装模型，灰色为三门 Si 底图。查看[前](checks/model-front.png)、[侧](checks/model-side.png)、[后](checks/model-rear.png)、[俯](checks/model-top.png)。
- [照片与实装对照](checks/model-reference.png)按轮心、徽标与镜体估计偏航和俯仰，前斜 37° / −0.3°，后斜 139° / −1°。左右图使用同一构图比例。另见[四个斜视角](checks/model-oblique.png)和[移动光源](checks/model-light.png)。
- 底图、照片、Blender 工程和检查图片按仓库约定仅留本地。交互预览和检查材料均不随游戏打包。
