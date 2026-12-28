# Honda CR-X SiR · EF8 · 1989

游戏编号 `ef8`。1989 年 9 月日规 E-EF8，右舵，前驱五挡手动。2300 mm 轴距的三门轿跑。长斜背玻璃下接三点支撑的低翼，翼下保留两个通孔，竖直辅助窗下缘直接接尾灯。

[同机位交互叠图](../ef-review.html#ef8) · [车尾修前修后](checks/model-rear-audit.jpg) · [玻璃顶尾翼近照与左右后斜](checks/model-rear-detail.jpg) · [四视蓝图叠图](checks/model-blueprint-audit.png) · [全部车色](checks/model-rear-colors.png)

## 规格和标定

[日规目录](https://gazoo.com/catalog/maker/HONDA/CRX/198808/10053721/)给出的长宽高为 3800 × 1675 × 1270 mm，轴距 2300 mm，前后轮距 1440 / 1455 mm，整备质量 970 kg。前后悬据同代侧图和改款保险杠估为 810 / 690 mm。前后均为 195/60 R14，外径 589.6 mm，轮辋 [14 × 5.5J](https://cars-japan.net/wheel/n003103446.html)。原厂转向无助力，最小转弯半径 4.8 m。

[本田 1989 年发布资料](https://global.honda/jp/news/1989/4890921.html)与日规目录核对第一代 B16A，1595 cc，压缩比 10.2，160 PS / 7600 rpm，152 N·m / 7000 rpm。五挡为 3.166、2.052、1.416、1.103、0.870，倒挡 3.000，终传 4.266。参照 [FIA EF9 A-5400 第 6、7、9 页](https://historicdb.fia.com/sites/default/files/car_attachment/1601053801/homologation_form_number_5400_group_n.pdf)。前盘按 [Brembo 09.5509.1X 适配表](https://store.shopping.yahoo.co.jp/auto-craft/brembo-03-0024-01-r-x-f.html)取 262 × 21 mm，后盘 239 × 10 mm 和前进挡齿比借同年 EF9。

[车辆参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)。曲线中间点、换挡和高凸轮切换、有效滚动半径、重心、转向比、定位、卡钳、悬架和风阻为游戏估值。限速开关沿用项目默认关闭，开启后为 180 km/h。沿用 B16A 声库，仪表、轮面及色值按年代和照片近似，黑色为目录展示色。

## 1989 年日规车漆

[EF8-1005225 尾门零件表](https://www.crxsi.com/jdm/ef8-1005225/Body-Parts-Tailgate.htm)第 5 项列出 SiR 尾翼 71700-SH2-000 的五种漆号。按 ZA、ZB、ZC、ZD、ZE 分别对应 NH512Z、NH95M、NH526M、NH537M、R72P。[日规零件目录](https://jp-carparts.com/honda/partlist.php?maker=honda&type=CR-X&cartype=16801&fig=B&fig1=5300)还列出其他批次的零件，本车按早期车架号取值。[1989 年 EF8 实车记录](https://gazoo.com/ilovecars/introduce/1980s/honda/22/10/01/)也可对照红色的深酒红外观。

漆号 | 中文名 | 英文名
---|---|---
NH526M | 燧石黑金属漆 | Flint Black Metallic
R72P | 都灵红珍珠漆 | Torino Red Pearl
NH512Z | 新极地白 | New Polar White
NH537M | 锡灰金属漆 | Pewter Gray Metallic
NH95M | 刀锋银金属漆 | Blade Silver Metallic

[车尾换色对照](checks/model-rear-colors.png)使用游戏装配和车库灯光。色卡 RGB 为屏幕近似值，金属与珍珠效果共用游戏车漆材质。

[右外后视镜零件目录](https://jp-carparts.com/honda/partlist.php?maker=honda&type=CR-X&cartype=16801&fig=B&fig1=4300)中，76200-SH2-014 的 ZA、ZC、ZH、ZJ、ZK 对应 NH512Z、NH526M、NH95M、NH537M、R72P。按白色实车采用车身同色镜壳、深色镜座。此表覆盖多个配置，仅用于交叉核对。

## 线稿与实车

使用 [Honda Fact Book 1987.09 第 44 页](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/cv87-044.html) 的 CR-X 1.5X 原厂四视图。单侧仅一个门把手和一扇长门，后侧窗下无独立后门缝。四张独立原图按原像素转 PNG，侧图及俯图车头朝左，无裁切、镜像或拉伸。借用同车身的轴距、顶线、窗框和轮拱，按改款后 SiR 的目录照和实车照修订机盖、灯角、包围及扰流板。

轮心 x≈66 / 241，地面 y≈119.5。图示车长 3755 mm，轴距占比约 0.613。俯图以 297 px 对应 3755 mm，鼻尖 x≈2，所借线稿的前悬估计 760 mm。正、后视图的车宽分别约 146 / 169 px，后图车顶贴边，用车宽定标后顶高偏低约 60 mm，按侧图和目录确定高度。正后图均按裸车宽、中线和轮胎接地线等比标定。接地点齐平，轮廓无明显透视汇聚。图纸的线宽、前后改款与遮挡使取点存在误差。下表原点在侧图为轴心中点正下方，俯图为两轴中点，正后图为中线与地面的交点。

视角 | 原图 | 分图 | 原点 x，y（px） | px/m | 游戏装配核对
---|---|---|---|---:|---
后视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/image3/039-005.jpg) · [原件](source-039-005.jpg) | [后视图](rear.png) | 100.00，121.50 | 100.90 | [首版](checks/model-before-rear.png) · [定稿](checks/model-overlay-rear.png) · [实装](checks/model-rear.png)
俯视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/image3/039-006.jpg) · [原件](source-039-006.jpg) | [俯视图](top.png) | 153.07，74.00 | 79.09 | [首版](checks/model-before-top.png) · [定稿](checks/model-overlay-top.png) · [实装](checks/model-top.png)
正视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/image3/039-007.jpg) · [原件](source-039-007.jpg) | [正视图](front.png) | 87.00，109.50 | 87.16 | [首版](checks/model-before-front.png) · [定稿](checks/model-overlay-front.png) · [实装](checks/model-front.png)
侧视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19870909/image3/039-008.jpg) · [原件](source-039-008.jpg) | [侧视图](side.png) | 153.50，119.50 | 76.09 | [首版](checks/model-before-side.png) · [定稿](checks/model-overlay-side.png) · [实装](checks/model-side.png)

[1989 年目录](https://www.carsensor.net/catalog/honda/cr-x/F001/)的[前斜原图](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S049/HO_S049_F001_M003_1_L.jpg)和[后斜原图](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S049/HO_S049_F001_M003_2_L.jpg)作为改款依据。[本地前斜](photos/front-quarter-1989.jpg) · [本地后斜](photos/rear-quarter-1989.jpg) · [同机位并排](checks/model-photo.png) · [左右斜视](checks/model-quarters.png)。目录图片可能跨配置共用。表内首版为最早的四视投影，交互页“修前”保留本次返修开始时的游戏装配。

## 车尾返修

正后照能看到翼下的两段天空和中间支脚，右后照能看到尾灯上方还有一块近直立的玻璃。原来的深色折面把这两处合在一起，灯组也偏低。重建时把长斜背玻璃、三脚低翼和辅助窗分开，保留辅助窗上部的高位制动灯。模型中低翼顶高 1069 mm，开口高度范围 992–1028 mm，中间脚宽 30 mm。辅助窗上沿高 981 mm，下接 765–637 mm 的灯带。中间反光板宽 668 mm，两侧灯组独立发光。后杠防擦条高 512–547 mm，黑色下包围高 304–378 mm。

[1991 年 7 月日规 CR-X SiR](https://einkraft.co.jp/site/zaiko/?pt=jisseki_detail&zc=100200000000580)提供正前、正后、两侧前后斜照及右前侧照，原相册编号分别为 19、20、01–04、15。白车装有非原厂轮圈和排气，用它判断窗框、尾门、灯带及包围分色。1989 年目录照用于确认首发版本的翼、侧裙和左侧双出。目录后斜照中翼面遮挡窗上沿，保留目视叠合，未计入三条分界的误差统计。没有正侧和实车俯拍，正投影以同代线稿为准。

正后原图 x = 515 px 处，辅助窗上沿、灯带上下沿依次为 y ≈ 175、302、377 px。修前为 166、318、401 px，修后为 176、301、377 px。新翼两个开口在模型中贯通，正投影时能从中看到斜背玻璃，低角度才能透出背景。

[1991 年玻璃顶 CR-X SiR](https://toprankglobal.jp/stockdetail/94959/1991%20Honda%20CR-X)另提供左后、右后与尾翼近照，车源号 94959，相册 29、26、24。样车用 15 英寸改装轮圈。两张后斜照按车身外缘、轮心、翼顶、牌照和保险杠等独立拟合，留出辅助窗和尾灯分界另行核对。左后取点平均偏差 3.7 px，右后 5.7 px。近照能看到低翼的三只支脚、翼下两段开口和辅助窗上部的制动灯。模型保留普通车顶和 14 英寸轮组，叠图用游戏 NH526M，样车漆号未核实。

[交互页](../ef-review.html#ef8)支持原图、模型、透明叠合和分屏对比。在有采样的照片上点“显示取点”，再选横坐标，黄线代表实车，青线代表当前模型。按 A / B 切换修前、修后。照片与模型共用同一个裁切框、缩放和平移。只归档旧稿的投影和读数，游戏始终使用一套车身。

### 实车机位与误差

12 张照片全部按原幅配准。利用轮心、车顶、包围、窗框和灯带等可见转折拟合方形像素针孔相机，同车身共享几何约束。有 EXIF 时参考记录的焦距。未保留 EXIF 的车源照片、扫描件和目录照按透视估算，放宽焦距约束。修前修后固定机位、车漆和灯光。照片没有局部拉伸。方位角从车头向车辆左侧为正。距离是光轴方向到轴距中点上方 650 mm 基准点的深度。完整的照片分辨率、取点、焦距以及方位角、仰角、滚转角、基准点 u / v、深度和焦距见[机位记录](docs/EF8-poses.json)。前三项用度，u / v 和焦距用像素，深度用毫米。

照片 | 方位角 / 仰角（°） | 深度（m） | 修前 → 修后平均绝对偏差（px） | 修后最大偏差（px） | 同机位透明层
---|---:|---:|---:|---:|---
[1991 SiR 正后](photos/rear-1991.jpg) | 179.55 / -0.03 | 3.73 | 15.2 → 0.6 | 1 | [修前](checks/model-prior-fit-rear-1991.png) · [修后](checks/model-fit-rear-1991.png)
[1991 SiR 左后](photos/rear-left-1991.jpg) | 157.98 / 4.69 | 4.00 | 11.4 → 1.3 | 3 | [修前](checks/model-prior-fit-rear-left-1991.png) · [修后](checks/model-fit-rear-left-1991.png)
[1991 SiR 右后](photos/rear-right-1991.jpg) | -137.89 / 1.83 | 3.31 | 14.7 → 4.9 | 11 | [修前](checks/model-prior-fit-rear-right-1991.png) · [修后](checks/model-fit-rear-right-1991.png)
[1991 SiR 右前侧](photos/side-1991.jpg) | -63.71 / 1.58 | 3.55 | 4.0 → 4.0 | 6 | [修前](checks/model-prior-fit-side-1991.png) · [修后](checks/model-fit-side-1991.png)
[1989 目录 左后](photos/rear-quarter-1989.jpg) | 126.70 / 11.77 | 15.57 | 目视 | — | [修前](checks/model-prior-fit-rear-quarter-1989.png) · [修后](checks/model-fit-rear-quarter-1989.png)
[1991 SiR 正前](photos/front-1991.jpg) | 0.09 / 2.97 | 5.27 | 目视 | — | [修前](checks/model-prior-fit-front-1991.png) · [修后](checks/model-fit-front-1991.png)
[1991 SiR 右前](photos/front-right-1991.jpg) | -32.49 / 2.86 | 6.55 | 目视 | — | [修前](checks/model-prior-fit-front-right-1991.png) · [修后](checks/model-fit-front-right-1991.png)
[1991 SiR 左前](photos/front-left-1991.jpg) | 14.97 / 12.46 | 4.84 | 目视 | — | [修前](checks/model-prior-fit-front-left-1991.png) · [修后](checks/model-fit-front-left-1991.png)
[1989 目录 左前](photos/front-quarter-1989.jpg) | 58.58 / -0.34 | 33.05 | 目视 | — | [修前](checks/model-prior-fit-front-quarter-1989.png) · [修后](checks/model-fit-front-quarter-1989.png)
[玻璃顶 SiR 左后](photos/rear-left-1991-glass.jpg) | 153.24 / 0.69 | 9.44 | 14.1 → 3.7 | 8 | [修前](checks/model-prior-fit-rear-left-1991-glass.png) · [修后](checks/model-fit-rear-left-1991-glass.png)
[玻璃顶 SiR 右后](photos/rear-right-1991-glass.jpg) | -137.81 / -0.26 | 9.45 | 14.0 → 5.7 | 10 | [修前](checks/model-prior-fit-rear-right-1991-glass.png) · [修后](checks/model-fit-rear-right-1991-glass.png)
[玻璃顶 SiR 尾翼近照](photos/detail-1991-glass.jpg) | -155.41 / 3.82 | 4.58 | 目视 | — | [修前](checks/model-prior-fit-detail-1991-glass.png) · [修后](checks/model-fit-detail-1991-glass.png)

[修前读数](docs/EF8-prior-slices.json) · [修后读数](docs/EF8-slices.json)。图像左上为原点，向下为正。每张有读数的后照在左、中、右三列各量辅助窗上沿和灯带上下沿，共 9 个纵向差值。侧面按可见窗框量上下缘，避开立柱、镜座和强反光，遮挡处沿相邻线段估读。误差按原始分辨率计算。早期机位的部分中央取点参与拟合，两侧留作复核。近照只覆盖局部，配准用了灯组接缝，未计入统计。照片受焦距估算、悬架高度、折射和扫描误差影响，数字只反映这些分界在各自照片上的偏差。

5 张后视及后斜照共 45 个分界读数，平均绝对偏差从 13.9 px 降至 3.2 px，最大偏差为 11 px。各图分辨率不同，汇总值只用于比较同一组照片的修前修后结果。测试按清晰正后照 4 px、侧窗 9 px、其余后照 12 px 检查。斜视远端的焦距、镜头畸变和遮挡不确定性较高。

### 游戏装配与尺寸

[Blender 工程](docs/EF8.blend)内嵌四视图。[生成脚本](../civic_ef.py)以两轴中点下方地面为原点，游戏 X 向左、Y 向上、Z 向前，毫米坐标按 (X, −Z, Y) 换为 Blender 米坐标。[截面与取点](docs/EF8-meta.json) · [毫米网格](docs/EF8.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/ef8-mesh.mjs)。

标准档实装 **600 个三角面**，按原厂车壳统计，包含内衬、底板、外后视镜和双出尾管，轮组和驾驶员另计。翼下两个贯通开口、独立辅助窗和双出内壁占用额外面数。两根尾管在同一个开口内共用中间隔板，各保留六边形金属口沿和 85 mm 深的暗色内腔。管口尺寸和位置为估值。按项目规范，灯罩采用简化单色轮廓，侧窗各为一片。实装分组为 paint 222、head 12、red 3、tail 12、trim 181、grille 24、accent 20、metal 24、glass 38、frame 40、roof 12、stop 2、mirror 4、housing 6。

[尺寸及装配测试](../../../tests/vehicle-dimensions.test.mjs)逐侧量 23 个俯视半宽，以下为左右对称的毫米读数，四舍五入至整数。外后视镜下方按相邻轮廓插值，保险杠差异参考改款照片。前段从车头向后、中段按 Z 坐标、后段从车尾向前取值。按线宽约 1.5 px 设 20 mm 容差。

位置 | 取样距离 | 参考半宽 | 实装半宽
---|---|---|---
前段 | 50、100、150、200、250、300、400、500、600、750 | 580、700、742、756、778、790、810、827、835、835 | 568、693、732、765、782、787、804、819、830、838
中段 | 1000、500、0、-500、-1000 | 835、835、835、830、835 | 838、838、838、838、838
后段 | 100、180、250、300、400、500、650、800 | 770、790、806、814、827、826、835、835 | 765、787、795、801、824、833、838、838

前后玻璃与车身交界检查中线及左右 400 mm，按原图约 2 px 取 25 mm 纵向容差。灯罩在三个高度复核横向和纵向范围，从 0°、15°、35°、50°、65°、80°、90° 检查两侧灯缘遮挡。按全部可选轮组的最大包络扫舵，原高、降低 20、40 mm 时前后最小间隙分别为 36.7 / 51.3、36.7 / 44.6、30.5 / 31.1 mm。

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
