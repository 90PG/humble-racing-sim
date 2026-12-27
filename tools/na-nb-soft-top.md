# MX-5 NA、NB 手动软顶校准

游戏中的 NA6、NA8、NB1、NB2 默认开篷。O 键将手动降窗、NA 后窗分离和篷架翻转合并为一次操作。收起后用折叠的篷布和深色内衬概括前横梁与锁扣。另行扣上的软顶罩不随篷架翻动。

## NA 影像

[1994 Miata M Edition 实车视频](https://archive.org/details/youtube-3cithk6EPMs) 的前斜角镜头记录了翻篷过程。按约 29.97 帧每秒查看 34.60 至 38.30 秒，以风挡上沿为高度参照。下表是以 34.60 秒为零点的代表帧。镜头有透视和移动，角度与深度是游戏估计值。录像中的美规 M Edition 仅用作同代机构参考。

| 相对帧 | 实拍时间（秒） | 可见特征 |
| --- | --- | --- |
| 0 | 34.60 | 前沿刚离开风挡 |
| 13–26 | 35.03–35.47 | 横梁略抬后短暂停顿，能看见黑色内衬 |
| 39–52 | 35.90–36.34 | 前沿继续抬高，内侧露出面积增加 |
| 65–78 | 36.77–37.20 | 横梁转过高点，前段接近竖直，随后向后翻 |
| 91–104 | 37.64–38.07 | 前横梁下降，拉手一侧转为朝上 |
| 约 222 | 42.00 | 俯拍可见两端锁扣，中央拉手和后方一条浅棕色篷布 |

[NA 操作手册第 2-17 至 2-18 页](https://www.mx5frbe.com/wp-content/uploads/2026/01/NA-1989-Owners-Manual-EN.pdf#page=28) 给出了先分离后窗再开前锁的顺序。上述实拍没有展示完整拉链动作。游戏用 0.8 秒表现后窗单独放平，省略手和拉链头。

[NA6 和 NA8 的开合篷演示](../reference/blueprints/Mazda-MX-5-NA8C/checks/model-na-motion.mp4)中，已放平的后窗随篷架下沉。收篷最后约 0.45 秒，前横梁减速落入槽内。以 30 帧每秒检查，切换到静态收篷模型前，横梁两端已落到折叠篷布下方。收纳深度按模型的装配间隙估计。

## NB 收篷

[2002 年原厂手册第 3-18 至 3-19 页](https://www.mazdausa.com/siteassets/global-resources/vehicle-resources/owner-manuals/2002/mx-5/2002-mx-5-miata-owners-manual.pdf#page=52) 展示抬起前缘、向后翻折和装罩的先后关系。[NB 机构与实车俯拍](https://mx-5nb.com/2024/02/26/softtop-2/) 和 [篷罩安装照片](https://mx-5nb.com/2020/12/21/top-cover/) 用来区分裸篷与另装的罩子。[1999 年 NB 影像](https://archive.org/details/NJY-016_103019-103919) 约 22 秒只显示开篷外形。

[NB 实车折叠分解照](https://minkara.carview.co.jp/userid/822412/car/1057371/1957329/note.aspx) 的第 6、7 张用于定位正常折叠状态。后两根篷弓先靠拢，前横梁还在高处时后窗已经放平，随后一起降入收纳槽。第 4、5 张是车主演示的异常状态。游戏中玻璃、加热线和两侧导电条一起运动，玻璃与篷布保持连接。

[NB Mk2 / Mk2.5 操作视频](https://www.youtube.com/watch?v=Cef9mrU68v0) 未能播放。两根后篷弓的间距和靠拢时机按照片估计，翻折时长暂用 3.6 秒。尚未从连续的 NB 实拍逐帧标定时间。两代的侧连杆均为简化模型。

## 闭篷玻璃

[NA6 与 NA8 同机位复核](../reference/blueprints/Mazda-MX-5-NA8C/README.md#同机位复核) · [实车与装配模型](../reference/blueprints/Mazda-MX-5-NA8C/checks/model-na-model.png) · [开合篷高度差](../reference/blueprints/Mazda-MX-5-NA8C/checks/model-na-original.png) · [目录及蓝图叠合](../reference/blueprints/Mazda-MX-5-NA8C/checks/model-na-drawings.png)

NA 开篷风挡最高点 1207 mm，软顶 1227 mm，DHT 1230 mm。先确定门线、翼子板和后舱落点，再按风挡顶框定位前横梁。两代可拆硬顶使用同一套首段曲面。装上硬顶后，折叠的篷布留在车内。前角比合篷铰点向内折约 7 mm（NA）和 3 mm（NB），NA 两侧后缘前移 6 mm 让开锁扣。双向检查收篷布面和内衬与硬顶各部件的边和面是否相交。

[后斜与侧视](../reference/blueprints/Mazda-MX-5-NB1/checks/model-glazing.png) · [正后视](../reference/blueprints/Mazda-MX-5-NB1/checks/model-glazing-rear.png) · [原图叠合](../reference/blueprints/Mazda-MX-5-NB1/checks/model-glazing-traces.png) · [开合对照](../reference/blueprints/Mazda-MX-5-NB1/checks/model-glazing-motion.mp4)

两套开篷四视图只确定车身、固定三角窗和风挡。闭篷时，门玻璃前缘连接三角窗的分隔条。切换软顶和硬顶时保留每辆车原来的门玻璃位置，车顶和密封条分别接到同一条上沿。

| 部件 | 图源和取点 | 模型处理 |
| --- | --- | --- |
| NA 软顶 | [1993 年日规目录第 10 页](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=10)和 [1990 年实车后照](https://smclassiccars.com/mazda/366070-1990-mazda-miata-19k-miles-showroom-condition.html) | 拉链式透明软窗，下沿接近平直。对照图采用 V Special Type II 的浅棕色篷布。 |
| NB 软顶 | [1998 年日规目录第 10 页](https://atelier-nii.com/cars/rs_catalog/jp/1998jp_Roadster_brochure.pdf#page=10)、[侧上方照片](https://atelier-nii.com/cars/rs_catalog/jp/1998jp_Roadster_brochure.pdf#page=14)、[拆下的玻璃](https://www.ebay.com/itm/166265596858)和[换篷后照](https://www.goo-net.com/pit/shop/1002680/blog/353881) | 独立的加热玻璃轮廓，两下角更圆，下沿从中央向两侧上扬。换篷照片只复核开口。 |
| 门玻璃与后柱 | [1990 年美规目录第 9 页](https://atelier-nii.com/cars/rs_catalog/us/1990us_Miata_brochure.pdf#page=9)同页的两款车顶和 [NB 闭篷侧视图](https://getoutlines.com/vector-drawings/3591/1998-2001-mazda-mx-5-drawings) | 按门玻璃后缘、后柱和密封条内外沿取点。NB 侧图分辨率较低，仅用于核对轮廓。 |
| 共用硬顶 | [NA 硬顶线稿](https://pxlsrs.com/1989-1997-mazda-na-mx-5-miata-hardtop-vector-template/)、[NB 硬顶线稿](https://pxlsrs.com/1998-2005-mazda-nb-mx-5-miata-hardtop-vector-template-mx5/)和 [Mazda 原厂后窗零件照片](https://treasurecoastmiata.com/i-23790589-new-mazda-oem-90-05-glass-rear-window-with-defroster-for-factory-hard-top-nb40-63-931d.html) | 玻璃中心向车尾凸出，两端绕到后柱旁。前缘、硬顶壳、后柱和后窗刚性安装在共用顶框。NB 的 1.49° 倾角只保留在软顶弓架和侧窗的取点中。 |

### 叠图与回归测量

[NA8C 玻璃校准场景](../reference/blueprints/Mazda-MX-5-NA8C/docs/NA8C-glazing.blend)和 [NB1 玻璃校准场景](../reference/blueprints/Mazda-MX-5-NB1/docs/NB1-glazing.blend)包含从游戏导回的网格和内嵌底图。切换 Blender 的四个场景可依次查看软顶后视、软顶侧视、硬顶后视、硬顶侧视。相机背景透明度可调。车身四视图放在单独的参考图集合中。

青线由游戏网格的开口边缘投影得到，橙线标记硬顶后窗密封条。下表尺寸来自模型，宽取最大开口，高沿窗面中线测量。照片中的上下沿坐标按原图像素记录，向下为正。

| 软顶 | 开口宽 × 高（mm） | 照片中线 x | 照片上下沿 y | 模型投影上下沿 y |
| --- | --- | ---: | --- | --- |
| NA | 942 × 386 | 319 | 55、131 | 56.1、128.8 |
| NB | 834 × 322 | 291 | 108、157 | 108.7、157.8 |

- 软顶后照分别估算透视。NA 后舱基准点 (0, 863, −1235) mm 对应 (319, 145) px，局部比例 316 px/m，视距 7.04 m，俯角 0.075 rad。NB 取 (291, 175)、225 px/m、3.45 m、0.223 rad。每张照片各取四条横线和四条竖线，开口边缘容差 3 px。
- NA 侧照在目录页长边 3400 px、左上裁切点 (140, 860) 的坐标系下测量。车长约 1418 px，近侧两轮心相距约 849 px。软顶与 DHT 分别按前后轮圈拟合透视，绕竖轴 90.097° 和 90.270°，俯仰约 −1.10°，视距 17.17 和 15.03 m。两版网格沿用各照片的机位。NB 软顶侧图的两轮心相距 140 px，硬顶侧图按 0.222 px/mm 和固定三角窗分隔条上端 (509, 306) 定位。
- 硬顶后视按不含后视镜的车宽缩放。NA 取 384 px 对应 1675 mm，NB 取 373 px 对应 1680 mm。各自对齐车身中线和后舱台面，四条竖向截面的上下沿容差 5 px。侧视另检验后柱两侧和黑边内缘。

照片有透视，线稿的车高和开篷底图也存在差别。以上误差限于抽样位置，尺寸和角度用于游戏建模，不能当作原厂裁片或安装数据。

## 篷脚和横梁

[实车与模型](../reference/blueprints/Mazda-MX-5-NB1/checks/model-sill-reference.png) · [调整前后](../reference/blueprints/Mazda-MX-5-NB1/checks/model-sill.png) · [软顶后柱](../reference/blueprints/Mazda-MX-5-NB1/checks/model-sail.png)

按 [NA 硬顶侧照](https://www.car.info/en-se/eunos/roadster)、[NA 软顶目录侧照](https://atelier-nii.com/cars/rs_catalog/us/1990us_Miata_brochure.pdf#page=9)、[NB 硬顶后斜照](https://mx-5nb.com/2025/01/25/hardtop/)和 [NB 软顶侧照](https://www.olx.ro/d/oferta/mazda-mx-5-nb-1-6-laser-blue-IDklPdx.html)核对门后至后窗下沿的走势。用轮心距换算比例，校正照片中的车身倾斜。后斜照只估计相机位置。

模型水平向后量取 500 mm，起点距门后密封条前端 10 mm。NA 和 NB 的硬顶下沿均升高约 34 mm。软顶分别升高约 41 和 45 mm。后舱中央高于两侧，篷脚沿外侧较低的钣金走。侧窗到后窗之间保留两块主要布面，后柱内的连杆按侧面投影简化。横梁仍带动前两段篷布翻转。收起后，篷布沿车宽连续铺到两侧，内衬沿外缘下翻到后舱台面。[开篷俯视与斜后方对照](../reference/blueprints/Mazda-MX-5-NB1/checks/model-fold.png)

## 车尾与排气

[前次转光检查](../reference/blueprints/Mazda-MX-5-NB1/checks/model-fine-orbit.mp4) · [后翼子板转角](../reference/blueprints/Mazda-MX-5-NB1/checks/model-fine-corners.png) · [牌照槽与尾灯](../reference/blueprints/Mazda-MX-5-NB1/checks/model-fine-rear.png) · [排气实车参照](../reference/blueprints/Mazda-MX-5-NB1/checks/model-exhaust-reference.png)

后翼子板沿三条肩面绕过灯角。每条沿车长方向分五段，折线和灯座在各自平面上求交，避免三角扇集中到一个亮点。厢盖、灯座、后杠分别在俯视图上取轮廓。尾灯及中央刹车灯与漆面共边，牌照为宽 330、高 165 mm 的内嵌面，四周为有纵深的漆面。灯罩按游戏惯例保留整块红色。NB 的槽口更宽，底角收得更多。后杠下沿绕到轮眉后脚，保持原有十边形尾管和右侧开口。

[NA 后视图](../reference/blueprints/Mazda-MX-5-NA8C/rear.png)和 [NB 后视图](../reference/blueprints/Mazda-MX-5-NB1/rear.png)均为车身右侧单出。以车身中线为横向零点，+X 指向车身左侧，Y 从地面向上量。位置和管径取自后视图比例、[NA 后斜照](../reference/blueprints/Mazda-MX-5-NA8C/photos/rear-three-quarter.jpg)和 [NB 后斜照](../reference/blueprints/Mazda-MX-5-NB1/photos/rear-three-quarter.jpg)，均为游戏近似值。

| 车型 | 后视图管口中心 (px) | X / Y (mm) | 管口距后杠最后端 (mm) | 外径 / 内径 (mm) |
| --- | --- | --- | ---: | --- |
| NA6、NA8 | 210、146 | −505 / 267 | 96 | 64 / 54 |
| NB1、NB2 | 244、178 | −512 / 257 | 112 | 80 / 69 |

纵深以各代后杠最后端为基准。[NB 侧视图](../reference/blueprints/Mazda-MX-5-NB1/side.png)中，后杠、管口和管根约在第 643、625、600 列。用轮心距 366 px 对应 2270 mm 换算，管口向前退约 112 mm，管身接近水平。[NA 侧视图](../reference/blueprints/Mazda-MX-5-NA8C/side.png)无法看清完整管身，按后杠下沿转角和后斜照估算。

按 [DC5 排气](../reference/blueprints/Honda-Integra-DC5/README.md#造型与验收)的十边形管身分面。金属管壁、薄边和管根占 44 个三角面，内口退后 3 mm。后杠右下角切出弧形让位，槽内壁、管根和底板共边。左侧围板完整。管槽内衬和深色内口另计 28 面。

## 验证

工作区脚本由项目根目录的后台启动器依次执行，使用各车型的四张分图。`roadster.py` 负责两代后围、门把手、后视镜和 NB 前舱，会调用 NB1 目录的 `nb_front.py`。`model.py` 负责 NA 前舱与翻灯。`windscreens.py` 负责两代风挡。生成的网格分别为 `early-roadster-mesh.mjs`、`na-nose.mjs` 和 `mx5-windscreens.mjs`。

```sh
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 --python reference/blueprints/Mazda-MX-5-NA8C/docs/roadster.py
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 --python reference/blueprints/Mazda-MX-5-NA8C/docs/model.py
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 --python reference/blueprints/Mazda-MX-5-NA8C/docs/windscreens.py
```

运行 `node --test tests/vehicle-dimensions.test.mjs tests/na-body.test.mjs`。以 60 Hz 检查开闭方向的横梁位置、后窗距离、头盔间隙、收纳高度和车身面数。另查灯座后倾、后杠轮廓、管口凹进深度和尾部每一条共边的朝向。测试保证几何和时序的一致性，不能验证被遮挡的机械结构。

## 开篷俯视轮廓复核

按原图像素读取，车头朝左。以轴间中点为原点，纵向列号随向车尾移动而增加。NA 的 [俯视底图](../reference/blueprints/Mazda-MX-5-NA8C/top.png) 取 (284.35, 133)，556 px 对应 3955 mm。NB 的 [俯视底图](../reference/blueprints/Mazda-MX-5-NB1/top.png) 取 (326.75, 161)，638 px 对应 3960 mm。

| 车型 | 靠背后缘 x | 软顶中央前沿 x | 两侧前端 x | 后缘中心 x |
| --- | ---: | ---: | ---: | ---: |
| NA | 380 | 386 | 365 | 458 |
| NB | 438 | 445 | 427 | 521 |

两侧沿车门上缘向前伸出，中央让开座椅。底图用于确定占地范围。黑色和浅棕色软顶都保留选定的布色，省略金属横条和锁扣的小分件。测试按车身中线两侧各四条纵向扫描线，从上方检查前后边缘附近的首个可见面，容差为原图 3 px。

## 车壳和可拆硬顶

[NA8C 四视图及照片](../reference/blueprints/Mazda-MX-5-NA8C/README.md)与 [NB1 四视图及照片](../reference/blueprints/Mazda-MX-5-NB1/README.md) 分别定标。NA 保留较直的门板横线，NB 的腰部内收，后轮上方的肩面更圆。两个车身的肩面都从座舱边缘向外分段下落，收篷轮廓不参与车身截面的计算。NA 侧视轮心距 321 px，NB 侧视轮心距 366 px。NB 后轮后方下沿约在 y=178，距地约 217 mm。

| 车型 | 主车壳含前舱 | 整车去掉顶篷组件 | 开篷 | 软顶闭合 | 装硬顶 |
| --- | ---: | ---: | ---: | ---: | ---: |
| NA6、NA8 | 752 | 1466 | 1496 | 1868 | 1868 |
| NB1 | 810 | 1460 | 1490 | 1930 | 1862 |
| NB2 | 810 | 1468 | 1498 | 1938 | 1870 |

各列独立计数，排除轮组和驾驶员。主车壳统计 `shell` 第一块车漆网格和 NA 的独立前舱，含门把手凹位，不含活动翻灯、后视镜、车顶、轮舱内衬、独立底板、玻璃、座舱、灯具、尾管和管槽内衬。车身同色的后杠下翻边计入主车壳。末三列分别统计各状态下的可见网格。按[车辆设计规范](../reference/车辆设计规范.md#造型与面数)对照预算时使用整套装配数，主车壳一列用于单独复核钣金。开篷有 30 面收篷组件，软顶闭合时篷布和黑色内衬各绘制一次，装硬顶时下方仍保留收篷组件。

### 全车新增面数

以下对照使用最初升级到 1500 面档前的原厂开篷车为基线。前部含机盖、灯具和前杠，后部含灯座、凹槽、后杠和排气。中段为总增量扣除两端，包括后视镜、门把手、侧向灯、门槛及翼子板接缝。轮眉未增加密集封边。车顶、车轮和驾驶员没有参与增量分配。

| 车型 | 修改前 | 前部增加 | 中段增加 | 后部增加 | 当前开篷 |
| --- | ---: | ---: | ---: | ---: | ---: |
| NA6、NA8 | 1103 | 115 | 142 | 136 | 1496 |
| NB1 | 1034 | 170 | 136 | 150 | 1490 |
| NB2 | 1044 | 168 | 136 | 150 | 1498 |

NA 后围 434 面，其中车漆 300 面、尾灯 40 面。NB 后围 432 面，其中车漆 296 面、尾灯 42 面。两代均含牌照 2 面、侧反光片 8 面、底板 12 面、管槽内衬 28 面和尾管 44 面。NA 前舱 362 面，含翻灯与示宽灯。NB 共用机盖和前灯 172 面，前期下围 170 面，后期下围 178 面。门把手替换原肩面，独立零件面数不能重复加到车身上。

[机盖修正图](../reference/blueprints/Mazda-MX-5-NB1/checks/model-fine-bonnet.png)的左栏是早期试做时过高的机盖。这一组历史图的四视图分别按轴距、车长、车宽等比叠合。照片按轮心、接地点、车宽、风挡及车牌估计透视机位，灯口和机盖线条留作独立对照。前斜约 46°、后斜约 47°，NA8 的正、后视有约 6° 俯角。后期 NB 的 SP 前后斜照各偏约 27°。照片中的车牌、改装轮组、软顶状态和曝光并不完全相同。

[马自达换代发布资料](https://newsroom.mazda.com/en/publicity/release/1997/9710/971015.html)给出的新车轴距为 2265 mm，车宽增加 5 mm。[日规 NB1 RS 量产目录](https://www.carsensor.net/catalog/mazda/roadster/F002/M001G008/)按米列出 2.27 m。游戏沿用各自底图的轴距基准，不改物理参数。

[Redline 零件互换记录](https://www.redlineautoparts.com/blog/nb-to-na-miata-compatibility-guide/)列出风挡和硬顶的跨代兼容情况，后期前锁扣有差异。[原厂硬顶后锁座](https://www.mx5parts.co.uk/hardtop-latch-plate-mk1-25)适配 Mk1、Mk2 和 Mk2.5。游戏中前风挡主玻璃和顶框共用同一组局部坐标，保留两代各自的前围和三角窗。安装点在 Blender 生成玻璃时确定，NB 的安装原点相对 NA 向上 33 mm、向后 42 mm。该偏移按图估算，不能当作原厂安装尺寸。正视图主玻璃轮廓与两套底图的抽样偏差在 5 px 内。

车库沿用 NC 的软顶和可拆硬顶切换。硬顶装在收起的软顶上方，安装期间收篷键停用，拆下后恢复开篷状态。密封条和后扣为近似造型，未模拟年款间锁扣内部差异。

软顶颜色保存在 `roof`，收起后外露的篷布沿用这个颜色。硬顶默认跟随当前车漆，改车身颜色时同步更新。单独选色会写入 `hardtop`，即使选择的颜色和车身相同也会独立保存。点硬顶色板的首格“跟随车身颜色”可恢复联动。
