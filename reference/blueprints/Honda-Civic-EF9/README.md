# Honda Civic SiR · EF9 · 1989

游戏编号 `ef9`。1989 年 9 月日规 E-EF9，右舵，前驱五挡手动。2500 mm 轴距的三门掀背。后窗下方依次保留横贯后窗的黑边、与车身同色的窄板和红色灯带。顶翼下方的高位制动灯单独点亮。

[同机位交互叠图](../ef-review.html#ef9) · [车尾修前修后](checks/model-rear-audit.jpg) · [红车尾门近照与左右后斜](checks/model-rear-detail.jpg) · [四视蓝图叠图](checks/model-blueprint-audit.png) · [全部车色](checks/model-rear-colors.png)

## 规格和标定

[日规目录](https://gazoo.com/catalog/maker/HONDA/CIVIC/198903/2002024/)给出的长宽高为 3995 × 1680 × 1335 mm，轴距 2500 mm，前后轮距 1440 / 1445 mm，整备质量 990 kg。[FIA A-5400 第 2 页](docs/FIA-A5400.pdf#page=2)标注前悬 794 mm、后悬 701 mm，与轴距相加为 3995 mm，取代初稿的估算值。前后均为 195/60 R14，外径 589.6 mm，轮辋 [14 × 5.5J](https://spectank.jp/whl/003101141.html)。原厂转向无助力，最小转弯半径 5.1 m。

[本田 1989 年发布资料](https://global.honda/jp/news/1989/4890921.html)与日规目录核对第一代 B16A，1595 cc，压缩比 10.2，160 PS / 7600 rpm，152 N·m / 7000 rpm。五挡为 3.166、2.052、1.416、1.103、0.870，倒挡 3.000，终传 4.266。参照 [FIA EF9 A-5400 第 6、7、9 页](https://historicdb.fia.com/sites/default/files/car_attachment/1601053801/homologation_form_number_5400_group_n.pdf)。前盘 262 × 21 mm，后盘 239 × 10 mm，直径和最大厚度见认证表第 9 页。

[车辆参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)。曲线中间点、换挡和高凸轮切换、有效滚动半径、重心、转向比、定位、卡钳、悬架和风阻为游戏估值。限速开关沿用项目默认关闭，开启后为 180 km/h。沿用 B16A 声库，仪表、轮面及色值按年代和照片近似，黑色为目录展示色。

## 1989 年日规车漆

按 [EF9-100 系列 SiR](https://jp-carparts.com/honda/carequiplist.php?maker=honda&type=CIVIC+3D&fst=1000001&fed=1099999&mkg=E-EF9)的[尾翼 74900-SH3-960](https://jp-carparts.com/honda/partlist.php?maker=honda&type=CIVIC+3D&cartype=16881&fig=B&fig1=5300)和[前保险杠 71101-SH3](https://jp-carparts.com/honda/partlist.php?maker=honda&type=CIVIC+3D&cartype=16881&fig=B&fig1=4600)交叉核对。尾翼后缀 ZA、ZC、ZJ、ZN 分别对应 NH512Z、NH526M、NH537M、R72P。目录混列多批次和配置，[1989 年 10 月同车系 SiR II 白色实车](https://einkraft.co.jp/site/zaiko/?pt=jisseki_detail&zc=100200000000464)用于核对可见漆色与同车身的窗框、尾门和灯带。未找到 1989 年 9 月 SiR 的完整选色页，这四款是据零件和同期资料整理的候选色。未将 EF8 的刀锋银或 [1990 年 9 月目录](https://gazoo.com/catalog/maker/HONDA/CIVIC/198903/2001962/)的蓝绿色直接列入。[本田 1990 年图片说明](https://global.honda/jp/news/1990/4900900-civic_3door.html)能确认绿色的 SiR II，蓝绿色的示例车则是 25XT Formula，两者都不能单独证明 1989 年首发 SiR 的选色。

漆号 | 中文名 | 英文名
---|---|---
NH526M | 燧石黑金属漆 | Flint Black Metallic
R72P | 都灵红珍珠漆 | Torino Red Pearl
NH512Z | 新极地白 | New Polar White
NH537M | 锡灰金属漆 | Pewter Gray Metallic

[车尾换色对照](checks/model-rear-colors.png)使用游戏装配和车库灯光。色卡 RGB 为屏幕近似值，金属与珍珠效果共用游戏车漆材质。

[右外后视镜零件目录](https://jp-carparts.com/honda/partlist.php?maker=honda&type=CIVIC+3D&cartype=16881&fig=B&fig1=4300)中，76200-SH3-J01 的 ZA、ZE、ZK、ZN 对应 NH512Z、NH526M、R72P、NH537M。按白色实车采用车身同色镜壳、深色镜座。此表覆盖多个配置，仅用于交叉核对。

## 线稿与实车

使用 [Honda Fact Book 1987.09 第 41 页](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/cv87-041.html) 的 Civic 25X 原厂四视图。单侧仅一个门把手和一扇长门，后侧窗下无独立后门缝。四张独立原图按原像素转 PNG，侧图及俯图车头朝左，无裁切、镜像或拉伸。借用同车身的轴距、顶线、窗框和轮拱，按改款后 SiR 的目录照和实车照修订机盖、灯角、包围及扰流板。

轮心 x≈82.5 / 271.5，地面 y≈127。图示车长 3965 mm，轴距占比约 0.631。俯图以 296 px 对应 3965 mm，鼻尖 x≈1，所借线稿的前悬估计 780 mm。正、后视图的车宽分别约 142 / 151 px，图示前后轮距 1450 / 1455 mm，按 SiR 目录修正。正后图均按裸车宽、中线和轮胎接地线等比标定。接地点齐平，轮廓无明显透视汇聚。图纸的线宽、前后改款与遮挡使取点存在误差。下表原点在侧图为轴心中点正下方，俯图为两轴中点，正后图为中线与地面的交点。

视角 | 原图 | 分图 | 原点 x，y（px） | px/m | 游戏装配核对
---|---|---|---|---:|---
后视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/image3/036-005.jpg) · [原件](source-036-005.jpg) | [后视图](rear.png) | 99.50，126.50 | 89.88 | [首版](checks/model-before-rear.png) · [定稿](checks/model-overlay-rear.png) · [实装](checks/model-rear.png)
俯视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/image3/036-006.jpg) · [原件](source-036-006.jpg) | [俯视图](top.png) | 152.55，71.50 | 74.65 | [首版](checks/model-before-top.png) · [定稿](checks/model-overlay-top.png) · [实装](checks/model-top.png)
正视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/image3/036-007.jpg) · [原件](source-036-007.jpg) | [正视图](front.png) | 94.00，118.00 | 84.52 | [首版](checks/model-before-front.png) · [定稿](checks/model-overlay-front.png) · [实装](checks/model-front.png)
侧视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/image3/036-008.jpg) · [原件](source-036-008.jpg) | [侧视图](side.png) | 177.00，127.00 | 75.60 | [首版](checks/model-before-side.png) · [定稿](checks/model-overlay-side.png) · [实装](checks/model-side.png)

[1989 年目录](https://www.carsensor.net/catalog/honda/civic/F001/)的[前斜原图](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S019/HO_S019_F001_M003_1_L.jpg)和[后斜原图](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S019/HO_S019_F001_M003_2_L.jpg)作为改款依据。[本地前斜](photos/front-quarter-1989.jpg) · [本地后斜](photos/rear-quarter-1989.jpg) · [同机位并排](checks/model-photo.png) · [左右斜视](checks/model-quarters.png)。目录图片可能跨配置共用。表内首版为最早的四视投影，交互页“修前”保留本次返修开始时的游戏装配。

## 车尾返修

[1989 年 10 月日规 Civic SiR II](https://einkraft.co.jp/site/zaiko/?pt=jisseki_detail&zc=100200000000464)的正后照显示，透光区到尾灯之间还有黑色窗边和车身色窄板。旧稿把窗下黑边涂成了车漆，钣金中央还多出一道斜折。按正后、左右后斜和认证照重建横向截面。模型中玻璃开口止于地上 911 mm，黑边延伸到 859 mm，车身色板接到 796 mm。灯带下沿为 667 mm，中央反光板宽 730 mm，与左右刹车灯分组。后杠上沿高 589 mm，细红线高 555–564 mm，黑色下唇高 304–356 mm。尺寸为拟合所得的游戏取值。

正后原图 x = 526 px 处，玻璃下沿、黑边下沿、灯带上下沿分别在 y ≈ 288、319、358、438 px。修前为 284、284、361、448 px，前两条线重合。修后为 288、319、358、438 px。该列黑边约 31 px，车身色板从 77 px 收窄至 39 px。侧窗下沿按白车照片重新取斜率，右侧照片 x = 566 px 处的偏差从 16 px 降至 7 px。

- 白车的前后斜照为原相册 01–04，右侧、正前和正后分别为 17、21、22。样车有尾部修复记录，轮圈和排气改过，防擦条也与目录车有别。红线和左侧双出按首发目录及认证照处理。
- [FIA A-5400 原件](https://historicdb.fia.com/sites/default/files/car_attachment/1601053801/homologation_form_number_5400_group_n.pdf)的[本地存档](docs/FIA-A5400.pdf)第 1 页有左前和右后照。以长边 3150 px 栅格化，按左上角 x、y、宽、高分别取 134、1016、974、640 和 1160、1005、985、648。保留扫描变形，无翻转和透视校正。
- [另一辆 1991 年日规 SiR](https://carshopchannel.com/shop/detail.html?item_number=0224)的后照与左侧照对应 0J8A8772、0J8A8775。该车降低过车身，尾翼、灯罩和排气已换。正后机位只用保险杠左右外缘、饰条和车牌估算，留出后窗和灯带另行检查。照片中同色板约 21 px，修后为 20 px，三条边整体偏高约 6 px。没有可用的同期实车俯拍。
- [1990 年红色 SiR II](https://www.goo-net-exchange.com/usedcars/HONDA/CIVIC/700070087630251114005/)的右后、左后、左侧、右侧和尾门特写取自相册 03、06、05、02、16。样车加装了大尾翼、包围和单出排气，车身降低。配准时轮心只取横坐标，后斜照用车标、锁孔、雨刷轴和尾门下角等定位，留出黑边、尾灯分界单独核对。右后最大偏差 4 px，左后 6 px。四张侧照共同用于修正后侧窗上角和 C 柱，斜边沿车长方向向车尾移约 20 mm，轮拱高度和改装包围没有照搬。叠图用游戏 R72P 便于辨认窄板，样车漆号未知。

[交互页](../ef-review.html#ef9)支持原图、模型、透明叠合和分屏对比。在有采样的照片上点“显示取点”，再选横坐标，黄线代表实车，青线代表当前模型。按 A / B 切换修前、修后。照片与模型共用同一个裁切框、缩放和平移。只归档旧稿的投影和读数，游戏始终使用一套车身。

### 实车机位与误差

18 张照片全部按原幅配准。利用轮心、车顶、包围、窗框和灯带等可见转折拟合方形像素针孔相机，同车身共享几何约束。有 EXIF 时参考记录的焦距。未保留 EXIF 的车源照片、扫描件和目录照按透视估算，放宽焦距约束。修前修后固定机位、车漆和灯光。照片没有局部拉伸。方位角从车头向车辆左侧为正。距离是光轴方向到轴距中点上方 650 mm 基准点的深度。完整的照片分辨率、取点、焦距以及方位角、仰角、滚转角、基准点 u / v、深度和焦距见[机位记录](docs/EF9-poses.json)。前三项用度，u / v 和焦距用像素，深度用毫米。

照片 | 方位角 / 仰角（°） | 深度（m） | 修前 → 修后平均绝对偏差（px） | 修后最大偏差（px） | 同机位透明层
---|---:|---:|---:|---:|---
[SiR II 正后](photos/rear-1989-sir2.jpg) | 180.49 / 3.85 | 3.59 | 15.2 → 0.8 | 2 | [修前](checks/model-prior-fit-rear-1989-sir2.png) · [修后](checks/model-fit-rear-1989-sir2.png)
[FIA 右后](photos/rear-right-fia.png) | -149.64 / 1.44 | 12.64 | 8.3 → 2.7 | 5 | [修前](checks/model-prior-fit-rear-right-fia.png) · [修后](checks/model-fit-rear-right-fia.png)
[SiR II 右后](photos/rear-right-1989-sir2.jpg) | -141.40 / -0.56 | 4.16 | 10.0 → 5.3 | 10 | [修前](checks/model-prior-fit-rear-right-1989-sir2.png) · [修后](checks/model-fit-rear-right-1989-sir2.png)
[SiR II 左后](photos/rear-left-1989-sir2.jpg) | 147.26 / 2.75 | 3.22 | 13.4 → 4.4 | 8 | [修前](checks/model-prior-fit-rear-left-1989-sir2.png) · [修后](checks/model-fit-rear-left-1989-sir2.png)
[SiR II 右侧](photos/side-1989-sir2.jpg) | -80.58 / 3.85 | 3.89 | 6.9 → 3.6 | 7 | [修前](checks/model-prior-fit-side-1989-sir2.png) · [修后](checks/model-fit-side-1989-sir2.png)
[1989 目录 左后](photos/rear-quarter-1989.jpg) | 146.50 / 2.92 | 14.65 | 5.0 → 1.9 | 4 | [修前](checks/model-prior-fit-rear-quarter-1989.png) · [修后](checks/model-fit-rear-quarter-1989.png)
[SiR II 正前](photos/front-1989-sir2.jpg) | 0.06 / -0.07 | 4.81 | 目视 | — | [修前](checks/model-prior-fit-front-1989-sir2.png) · [修后](checks/model-fit-front-1989-sir2.png)
[FIA 左前](photos/front-left-fia.png) | 27.63 / 3.97 | 10.13 | 目视 | — | [修前](checks/model-prior-fit-front-left-fia.png) · [修后](checks/model-fit-front-left-fia.png)
[SiR II 右前](photos/front-right-1989-sir2.jpg) | -33.30 / -0.53 | 5.79 | 目视 | — | [修前](checks/model-prior-fit-front-right-1989-sir2.png) · [修后](checks/model-fit-front-right-1989-sir2.png)
[SiR II 左前](photos/front-left-1989-sir2.jpg) | 24.89 / 1.22 | 4.91 | 目视 | — | [修前](checks/model-prior-fit-front-left-1989-sir2.png) · [修后](checks/model-fit-front-left-1989-sir2.png)
[改装车 正后](photos/rear-1991-modified.jpg) | 179.63 / 0.16 | 7.50 | 10.1 → 6.4 | 8 | [修前](checks/model-prior-fit-rear-1991-modified.png) · [修后](checks/model-fit-rear-1991-modified.png)
[改装车 左侧](photos/side-1991-modified.jpg) | 86.14 / -1.93 | 7.61 | 5.7 → 2.4 | 7 | [修前](checks/model-prior-fit-side-1991-modified.png) · [修后](checks/model-fit-side-1991-modified.png)
[1989 目录 左前](photos/front-quarter-1989.jpg) | 51.34 / 11.03 | 28.82 | 目视 | — | [修前](checks/model-prior-fit-front-quarter-1989.png) · [修后](checks/model-fit-front-quarter-1989.png)
[红色 SiR II 右后](photos/rear-right-1990-red.jpg) | -148.56 / 17.20 | 3.33 | 8.3 → 2.6 | 5 | [修前](checks/model-prior-fit-rear-right-1990-red.png) · [修后](checks/model-fit-rear-right-1990-red.png)
[红色 SiR II 左后](photos/rear-left-1990-red.jpg) | 131.58 / 21.50 | 2.89 | 11.8 → 3.4 | 6 | [修前](checks/model-prior-fit-rear-left-1990-red.png) · [修后](checks/model-fit-rear-left-1990-red.png)
[红色 SiR II 左侧](photos/side-1990-red.jpg) | 90.61 / 14.52 | 3.51 | 4.3 → 2.1 | 7 | [修前](checks/model-prior-fit-side-1990-red.png) · [修后](checks/model-fit-side-1990-red.png)
[红色 SiR II 右侧](photos/side-right-1990-red.jpg) | -90.97 / 7.97 | 3.89 | 4.4 → 1.4 | 6 | [修前](checks/model-prior-fit-side-right-1990-red.png) · [修后](checks/model-fit-side-right-1990-red.png)
[红色 SiR II 窗下近照](photos/detail-1990-red.jpg) | 147.02 / 8.39 | 2.54 | 目视 | — | [修前](checks/model-prior-fit-detail-1990-red.png) · [修后](checks/model-fit-detail-1990-red.png)

[修前读数](docs/EF9-prior-slices.json) · [修后读数](docs/EF9-slices.json)。图像左上为原点，向下为正。每张有读数的后照在左、中、右三列各量黑边下沿和灯带上下沿，共 9 个纵向差值。两辆白车的正后照和 1989 年白车的左右后斜照另列玻璃透光区下沿，独立计算黑边厚度。该项未混入三线统计。黑边厚度按原图纵向差值计算，12 处的修后平均绝对偏差是 1.6 px，最大为 3 px。红车玻璃颜色较深，认证照也有过渡阴影，难以辨认透光区边缘，所以这几张只记录黑边下沿和灯带位置。侧面按可见窗框量上下缘，避开立柱、镜座和强反光，遮挡处沿相邻线段估读。误差按原始分辨率计算。早期机位的部分中央取点参与拟合，两侧留作复核。近照只覆盖局部，配准用了灯组接缝，未计入统计。照片受焦距估算、悬架高度、折射和扫描误差影响，数字只反映这些分界在各自照片上的偏差。

8 张后视及后斜照共 72 个分界读数，平均绝对偏差从 10.3 px 降至 3.4 px，最大偏差为 10 px。黑边厚度单列，测试容差为 4 px。各图分辨率不同，汇总值只用于比较同一组照片的修前修后结果。测试按清晰正后照 4 px、认证照 6 px、侧窗 9 px、其余后照 12 px 检查。斜视远端的焦距、镜头畸变和遮挡不确定性较高。

### 游戏装配与尺寸

[Blender 工程](docs/EF9.blend)内嵌四视图。[生成脚本](../civic_ef.py)以两轴中点下方地面为原点，游戏 X 向左、Y 向上、Z 向前，毫米坐标按 (X, −Z, Y) 换为 Blender 米坐标。[截面与取点](docs/EF9-meta.json) · [毫米网格](docs/EF9.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/ef9-mesh.mjs)。

标准档实装 **594 个三角面**，按原厂车壳统计，包含内衬、底板、外后视镜和双出尾管，轮组和驾驶员另计。顶翼下缘、后窗黑边及后杠折线和双出内壁占用额外面数。两根尾管在同一个开口内共用中间隔板，各保留六边形金属口沿和 85 mm 深的暗色内腔。管口尺寸和位置为估值。按项目规范，灯罩采用简化单色轮廓，侧窗各为一片。实装分组为 paint 182、head 12、red 32、tail 10、trim 169、grille 24、accent 12、metal 24、glass 39、frame 48、roof 28、stop 4、mirror 4、housing 6。

[尺寸及装配测试](../../../tests/vehicle-dimensions.test.mjs)逐侧量 23 个俯视半宽，以下为左右对称的毫米读数，四舍五入至整数。外后视镜下方按相邻轮廓插值，保险杠差异参考改款照片。前段从车头向后、中段按 Z 坐标、后段从车尾向前取值。按线宽约 1.5 px 设 20 mm 容差。

位置 | 取样距离 | 参考半宽 | 实装半宽
---|---|---|---
前段 | 50、100、150、200、250、300、400、500、600、750 | 550、697、750、781、795、807、821、830、836、838 | 540、691、739、781、795、800、814、827、836、840
中段 | 1000、500、0、-500、-1000 | 838、840、840、838、838 | 840、840、840、840、840
后段 | 100、180、250、300、400、500、650、800 | 790、811、818、824、832、838、838、838 | 790、810、827、830、831、840、840、840

前后玻璃与车身交界检查中线及左右 400 mm，按原图约 2 px 取 25 mm 纵向容差。灯罩在三个高度复核横向和纵向范围，从 0°、15°、35°、50°、65°、80°、90° 检查两侧灯缘遮挡。按全部可选轮组的最大包络扫舵，原高、降低 20、40 mm 时前后最小间隙分别为 35.3 / 48.1、34.5 / 42.8、30.6 / 32.8 mm。

## 复现

[建模](../civic_ef.py) · [相机标定](../ef-survey.py) · [游戏装配投影](../ef-checks.mjs) · [射线测量](../ef-measure.mjs) · [对照板与取点图层](../ef-compare.mjs)。仅作本地建模参考，不随游戏分发。

从仓库根目录分步运行。当前工作区脚本通过项目批准的后台入口导出到独立目录。先核验网格、坐标和面数，再同步两车工程、毫米网格、截面记录与游戏模块。若要重新标定，使用 NumPy 和 SciPy，核对结果后更新两车的 `docs/*-poses.json`。现有机位可以直接复用。

```sh
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P reference/blueprints/civic_ef.py -- /tmp/honda-ef-export
python3 reference/blueprints/ef-survey.py /tmp/honda-ef-poses
```

投影与对照板使用 Playwright 和离线 Chrome。核对投影及读数后，将每辆车的新投影存入 `checks/`，读数存入 `docs/`，再运行最后一条命令生成对照板和交互取点文件。保留 `model-prior-*` 与 `*-prior-slices.json`，只在对应的原始机位下对比修前修后。

```sh
node reference/blueprints/ef-checks.mjs /tmp/honda-ef-review
node reference/blueprints/ef-measure.mjs /tmp/honda-ef-readings
node reference/blueprints/ef-compare.mjs /tmp/honda-ef-boards
```

[返回索引](../README.md)

[白车尾部叠图](checks/model-profile-revision.png)（左旧右新）。按 1989 SiR II 右侧原图收进后窗外缘，保留中线弧度。尾灯绕到侧面的前缘在离地 692、726、757 mm 处改按实车核对，距轴距中点约 1595、1600、1600 mm。上表侧窗读数只测玻璃上下沿，不包括尾灯和尾门外轮廓。

[后窗与 C 柱侧视对照](checks/model-hatch-bow.png)（左旧右新）。离地 1080 mm 的后窗中心与外缘纵向差由 142 mm 改为 18 mm，车顶侧梁后端向后移 75 mm。这些是模型控制尺寸。另在离地 980、1080 和 1200 mm 处检查中线与左右 560、560、510 mm 处的玻璃纵向差，避免仅靠侧窗上下沿校准时漏检后窗隆起。

[右后窗缘对照](checks/model-hatch-edge.png)（旧稿叠图、新稿叠图、实车）。按白色 SiR II 右后原图，在 y = 210、245、285、315、330 px 横扫后窗及黑边与 C 柱的交界，目标 x = 484、474、465、461、461 px，允许偏差 5 px。

[C 柱下方修订前后](checks/model-pillar.png)。沿尾灯上缘和 C 柱下端确定车身平面，取它和尾门的交线定位窗下黑边外角，使两侧车身在尾灯上方连续。

[后轮拱到尾灯的侧视对照](checks/model-quarter-crease.png)（左旧右新）。EF9 的腰线延伸到尾灯侧面，后翼子板下半段与车门下半段共面。保留 C 柱与尾灯上方的转角，所有车漆面均使用平面法线。

[俯视车尾修订对比](checks/model-top-corner.png)（左旧右新）。尾翼上下缘在 C 柱处共用端点，去掉狭长反光面。后杠调整两侧转角，后段八个截面的最大半宽偏差为 9 mm。
