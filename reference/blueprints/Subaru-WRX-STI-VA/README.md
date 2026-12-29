# Subaru WRX STI Type S · VA 前期日规

游戏编号 `wrxsti`，保留旧存档键。采用 2014 年 8 月日本首发 CBA-VAB Type S 四门轿车。大尾翼、带进气口的机盖、银色镜壳和锻造双五辐轮圈均按这一版本取形。[同代 WRX](../Subaru-WRX-VA/README.md) 共用基础车身。[双车对照](checks/model-pair.png) · [可编辑场景](docs/VAB.blend) · [资料索引](../README.md)

| 项目 | 游戏标定及依据 |
| --- | --- |
| 尺寸 | 4595 × 1795 × 1475 mm，轴距 2650 mm。车顶 1465 mm，含鲨鱼鳍天线 1475 mm。镜外沿间距按线稿约 2020 mm。 |
| 底盘 | [Type S 规格](https://www.goo-net.com/catalog/SUBARU/WRX_STI/10092475/)给出 1490 kg，前后轮距 1530 / 1540 mm。[轮组](https://cars-japan.net/wheel/n007103850.html)为 18 × 8.5J，245/40 R18。 |
| 动力 | EJ20（EJ207）1994 cm³，92 × 75 mm，压缩比 8.0。308 PS / 6400 rpm，422 N·m / 4400 rpm。 |
| 传动 | [日规 6MT](https://www.carsensor.net/catalog/subaru/wrx/F001/M001G004/)，前进挡 3.636、2.375、1.761、1.346、1.062、0.842，倒挡 3.545，终传 3.900。DCCD 基准分配前 41% 后 59%，前后桥限滑。 |

模拟保留 180 km/h 限速。发动机中间扭矩点、转速上限、增压响应、差速器锁止、弹簧和阻尼、滚动半径及空气阻力均为游戏估算。挡位由现有驾驶逻辑控制。原厂柏油测试 0–100 km/h 为 4.76 s，80–120 km/h 连续加速为 3.20 s。旧模型按 1370 kg 和 2.5T 标定。新版的制动测试随限速从 200 改为 160 km/h 起测，刹停距离和旧结果不能直接对比。

## 灯眉与前杠

[灯边线框和车头近景](checks/model-front-topology.png) · [两车发布照与前后对照](checks/model-front-revision.png) · [标定后的 GLB 与前后对照](checks/model-front-reference.png) · [整车同机位](checks/model-panel-revision.png)

WRX 与 STI 共用这部分钣金。旧版把灯眉上方整块漆面交给自动三角化。多条细长的对角线都落到距中线 334 mm、高 735 mm 的同一点上。现在参照 [FL5 灯座](../Honda-Civic-FL5/docs/model.py)，把每侧灯罩分成内、中、外三个平面，三个平面延伸到周围漆面。按 [S4 规格页](../Subaru-WRX-VA/docs/2014_8_wrx_s4_specifications.pdf)的矢量图，正视图第 457 条路径从中网外角接到灯眉。取两端的横向距离和高度约 (423, 670)、(540, 710) mm，用一条共边连接。第 452 条路径确定灯罩，第 458 条确定灯下折线。灯眉上方保留大平面，灯下台阶转向前杠和翼子板。每侧仍是一整块白灯。

线框采用正交正视，白色为灯罩，橙色为格栅，灰色为漆面。深度测试仅去掉被遮挡的边，共面三角形的边全部保留。蓝色实装近景偏航 23°、俯角 11.5°。按实装三角形的三维顶点量内角，统计两侧灯罩及与灯罩共边的漆面。前者最小内角从 0.34° 提高到 13.87°，后者从 0.98° 提高到 8.38°。小于 5° 的三角形由 14 个减至 0 个。[实装测试](../../../tests/va-lamps.test.mjs)还检查所有接触灯罩顶点的漆面、灯眉两侧的法线差及灯下台阶的共面性。

中网、下进气口和两个侧开口取自第 448、449、490、463 条路径。侧视图第 304 条路径约束侧开口的后掠量。四个开口都有与车身共边的内壁和背板。中网背板相对基准面后移 36 mm，下进气口和侧开口分别后移 29、31 mm，均为结合照片与斜视遮挡的估值。按第 295 条侧视路径把前唇前缘放在离地 247 mm 处。沿 Type S 俯图从前端向后 50、100、150、200、250、300、400、500、600、750 mm 核对左右半宽，最大绝对偏差约 7.4 mm。原图每像素约 5.8 mm，验收容差沿用 20 mm。

以轴距标定的 skyfaltus 模型单独展示前杠及附属件。对照图上排正视，下排偏航 36°、俯角 10°，三列使用相同光照、车漆和比例。以下按离地高度取横截面。各格依次为距中线 520、650、760 mm 处的车身前伸量，单位 mm，从两轴中点向前量至最外侧漆面或灯罩。

| 高度 | 参考 GLB | 修前 | 修后 |
| --- | --- | --- | --- |
| 740 | 2071.6 / 1984.2 / 1914.1 | 2089.7 / 1997.4 / 1855.9 | 2089.7 / 1997.4 / 1855.9 |
| 670 | 2086.4 / 2007.1 / 1937.0 | 2123.3 / 2031.0 / 1892.3 | 2113.9 / 2031.0 / 1892.3 |
| 565 | 2134.0 / 2076.1 / 1994.9 | 2173.7 / 2081.4 / 1946.9 | 2167.9 / 2102.3 / 1998.3 |

参考车前悬较短，包围有改动。只参考灯罩的后掠和下方钣金向前转出的趋势。外侧 760 mm 处，灯下高度 565 mm 的漆面向前移了 51.4 mm。日规前悬、灯光中心与前唇轮廓仍由四视图和发布照约束。

以三角形重心在前轴之前为车头统计范围，轮组另计。每车车头从 290 面增至 452 面，其中漆面 219 → 322，进气口 12 → 76，灯罩 26 → 22，内衬与底板 33 → 32。四根尾管由十边改八边，后围开孔、内衬和管壁合计省出 88 面，原厂整车净增 74 面。车窗、轮拱、腰线、尾灯及两套原厂尾翼沿用上次修订。

## 车身折面复核

[后翼子板近景与 GLB 对照](checks/model-quarter-revision.png) · [实车与腰线近景](checks/model-waist-revision.png) · [FL5 与两版 STI 同角度对照](checks/model-fl5-panels.png) · [两车前后对照](checks/model-panel-revision.png) · [STI 四视叠图](checks/model-four.png) · [S4 侧视叠图](../Subaru-WRX-VA/checks/overlay-game-side.png)

[Subaru 日本 S4 发布照](https://www.subaru.co.jp/news/archives/contents/pdf_102444.pdf)中，车门把手上方的高光经过后轮上方，直接接到红色尾灯最靠车头的一角。轮拱外扩的折面在这条线下方。[STI 发布照](https://www.subaru.co.jp/news/archives/contents/pdf_102443.pdf)用于复核高翼下的同一处收口。两款车用同一组折边，灯罩和腰线上下的钣金共用角点，灯罩两段外缘分别与相邻漆面共面。

按 [2014 S4 规格页](https://carmodelchange.net/data/subaru/wrx_s4/2014_8_wrx_s4_specifications.pdf)侧视图的两段连续矢量线取样。PDF 点坐标 (u, v) 以 (405.416, 785.304) 为原点，车头向左，按 89.410 点对应轴距 2650 mm 等比换算。用下列六个顶点构成五条直边。两段原线各采样 1001 点，在重合区间内，模型侧投影与线稿的最大高度差约 3.1 mm。这个差值只表示与图线的吻合程度。横向收窄量另用俯视、后视和实车照片复核。

| 腰线位置 | 纵向 Z（mm） | 离地高度（mm） | 距中线（mm） |
| --- | ---: | ---: | ---: |
| 前翼子板后方 | 824 | 823 | 865 |
| 两轴中点 | 0 | 891 | 863 |
| 后门 | −765 | 935 | 861 |
| 后轮上方 | −1230 | 959 | 861 |
| 后翼子板转折 | −1620 | 979.5 | 825.6 |
| 尾灯前角 | −1797 | 994 | 756 |

参照 [Civic Type R FL5](../Honda-Civic-FL5/README.md) 的分面方式，轮口用十段直边，车门保留大平面，轮拱外沿、腰线、下门槛及车顶两侧各自转折。机盖前缘与进气口用直边收角。前后灯保持整块单色，沿用原有玻璃和尾翼。漆面各三角形的三个顶点使用同一法线。

腰线近景取自 [S4 后斜照](../Subaru-WRX-VA/photos/launch-rear.jpeg)，在 723 × 501 像素原图上以 (132, 170) 为左上角，截取 260 × 126 像素。用轮心、窗角、灯角等位置拟合整车透视，偏航、俯角及画面旋转约为 −136°、−1.9°、6°，旧版和新版的相机参数及裁框一致。近景与 FL5 对照中的上一版已将腰线接到尾灯，仍保留灯下的三角形亮斑。四视叠图和[前脸对照](checks/model-front-revision.png)的修前列使用后翼子板修订完成后的装配。

### 后翼子板与后轮拱

[实车、公开模型与两版游戏装配](checks/model-quarter-revision.png)上排采用同一裁框，中排为 S4 修前和修后，底排为 STI 在 106° 方位、6° 仰角下的斜侧对照。同一行两版的漆色、光源、比例和相机完全相同。[同代美规 STI 后上方照片](photos/2017-US-STI-overhead-rear.jpg)用于复核轮拱到后杠的收窄方向。

上一版以灯座向外延长的交点支撑侧板，轮拱上方多了一个凸点。两片相邻漆面沿长对角线突然换向。现在只用该交点定位后杠底边。参照 [FL5 后翼子板](../Honda-Civic-FL5/docs/model.py) 的取形方式，腰线下方的主平面直接落在轮拱后半段两条外沿上。轮拱顶与轮拱前段共面。将尾灯两片灯罩平面的交线延长到灯尖下方，让灯尖下方的漆面和灯座下沿共面。侧板、灯座前方的短折面和后杠三面相交，定出轮拱后沿上方的转折点。每侧净增两个三角面，保留十段直边轮口、五段腰线、灯罩轮廓和车窗。没有给漆面加平滑法线、倒角装饰或贴图。

按车长方向从两轴中点向后量取，表中为离地 810 mm 的车身半宽，单位为 mm。左右侧独立求交。轮拱张开量另用高 780 和 840 mm 的截面复核。

| 距两轴中点 | 1325（后轴） | 1580 | 1670 | 1800（灯前角下方） | 1900 |
| --- | ---: | ---: | ---: | ---: | ---: |
| skyfaltus GLB | 850.8 | 837.1 | 820.8 | 792.5 | 768.9 |
| VA 修前 | 874.4 | 871.7 | 864.8 | 847.1 | 817.8 |
| VA 修后 | 870.1 | 849.4 | 841.6 | 831.5 | 814.8 |

从后轴到灯尖附近，每侧内收量由 27.3 增至 38.6 mm。参考车收进 58.3 mm，后杠和车宽均与日规图有差异，故只采用内收起点和相邻截面的变化方向。按 Type S 俯图另查从中点向后 1520、1670、1820、1920 mm 四处最外侧漆面，左右半宽与取点差分别约 −6.8、−12.2、−2.9、+3.7 mm。原图每像素约 5.8 mm，整车车宽与定尺相差约 4 像素，单侧取点误差按约 2–3 像素判断。后窗遮挡处用两侧轮廓和实车后斜照核对。

[实装检查](../../../tests/va-lamps.test.mjs)在每侧从腰线下方到轮拱外沿取八个点，校验三角面的几何法线和到同一平面的距离。距离容差 0.1 mm，涵盖导出取整与射线求交的浮点误差。从灯尖到灯底另取三点检验共面，复核向车尾的收窄方向和转到后杠时的夹角。

### 公开三维参考

两份文件均从 Sketchfab 作者发布页的下载入口取得，文件内署名许可为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。原件及[独立对照场景](refs-3d/VA-reference.blend)只存在本地 `refs-3d/`，VAG 目录使用相对链接。场景内以中性色显示参考车外壳和轮组，可单独开关参考车前杠，以及后翼子板修前、前脸修前和当前实装三个线框集合。游戏模型由本车的 [model.py](docs/model.py) 独立建模，导出不读取这些参考集合。

- **已标定并用于截面对照**　Skyborg（skyfaltus）的 [Subaru WRX STI](https://sketchfab.com/3d-models/subaru-wrx-sti-36f4a47b619a49bda4c1870e7833b25b) 为作者用 Blender 制作的 VA 四门高翼车。[原始 GLB](refs-3d/source-wrx-sti-36f4a47b619a49bda4c1870e7833b25b.glb) 共 7,762,120 个三角面。前杠、后杠侧开口、轮组和左右舵配置与日规车有别。用于核对大灯后掠、灯下折面、后轮拱、后翼子板和尾灯包角。SHA-256 为 `badf308da8e26a937333424f9adcb5a1563025576e46c70b9ffc94c91ea1b1e5`。
- **已下载和检查，未用于标定**　Merc_TV（szymonpasterczyk734）的 [Subaru WRX STI VA 2015](https://sketchfab.com/3d-models/subaru-wrx-sti-va-2015-8ec5a3959d194d5da08db81ce26ac81d) 包含多套重叠的翼子板、包围和改装件。[原始 GLB](refs-3d/source-wrx-sti-va-2015-8ec5a3959d194d5da08db81ce26ac81d.glb) 中没有可直接配成四轮的轮心，另有 `sunburst_display` 等节点，无法确认所有部件的出处。SHA-256 为 `495e4ed0c0c4ffea3b3957a3923941d7b3f261b52cb5de4d863f216dca862556`。

按 VA、VAB、VAG、WRX S4 和年款检索，未确认有匹配 2014 日规 S4 原厂低尾唇的可下载 GLB 或 OBJ。排除宽体和明确取自其他游戏的版本。两款 VA 共用的钣金以原厂资料为准，尾翼分别按各自版本取形。

[标定脚本](docs/quarter_reference.py)按 GLB 的父子矩阵换算坐标。用轮胎节点 15/16、264/265、231/232、250/251 分别取四个外包框中心。原车朝 +X，轴距约 2.7864 个文件单位。原点取 (0.072485, 0.390327, 0)，横向采用距四轮中心平均值约 2 mm 的车壳对称面。三个方向统一乘 951.04166 mm，转为游戏的 (−Z, Y, X)，将平均轴高对齐到 326.6 mm。门槛最低点为 186.3 mm，游戏为 190 mm。取两轴中点处侧窗下沿和上沿，参考为 981.7 / 1365.6 mm，游戏为 992.5 / 1364.3 mm，未再单独移动窗框或抬高车身。

对齐后参考车身宽约 1760 mm，前后悬约 923 / 971 mm（含后杠下饰板，不计尾管），轮距约 1452 / 1481 mm。灯罩前缘距中点约 1802 mm。游戏保留日规 1795 mm 车宽、950 / 995 mm 悬长、1530 / 1540 mm 轮距和 1797 mm 灯尖位置。

### 四视和实车机位

正、侧、后、俯均等比叠合。STI 正侧取[国际版图册](docs/2015-international-WRX-STI.pdf#page=14)第 14 页，裁框 (820,470,907,549) 和 (914,470,1080,549)，12 px/点。正视车宽 58.161 点，侧视轴距 86.393 点。后视用 Type S 25360 原图 (870,450,1240,770)，中线 185.5、接地线 298、车宽约 309 px，仅复核轮廓。俯视沿用下文标定。旧日规手册本次无法下载，旧裁框与灯具记录保留供追溯。

实车对照以灯角、两侧开口、镜壳、车顶及可见轮心估算透视，同一行用同一视角、焦距、光照和裁框。STI 偏航、俯角、画面旋转约 7.3°、12.4°、6.3°，S4 约 37.9°、1.4°、0.3°。两张原图取点的平均投影偏差约 5 和 7 px。照片只校核可见关系，不能直接量凹深。

## 图源与取点

[正视](auxiliary/spec-front.png) · [侧视](auxiliary/spec-side.png) · [后视](auxiliary/spec-rear.png) · [俯视](top.png)

- [日本原厂手册](https://ucar.subaru.jp/img/catalog/201408_wrx_sti.pdf)的 PDF 第 4 页，印刷页码 32，图注为 STI Type S。旧版取点记录所列的 `docs/201408_wrx_sti.pdf` 和 `source-201408-p32.png` 本地缺失。整页每点 3 px，分图每点 12 px。正、后、侧裁切框按 PDF 点分别为 (185,574,266,647)、(287,574,358,647)、(375,574,535,647)。车头本来朝左，未镜像。
- [The Blueprints 25360](https://www.the-blueprints.com/vectordrawings/show/25360/subaru_wrx_sti_type_s/) 的 [2014 Type S 原图](source-type-s-25360.jpg)取俯视，裁切框 (17,438,858,829)，保留水印。整车中线 v = 193.5 px，前后杠 u = 29 / 818 px。按 789 px 对应 4595 mm 均匀缩放。轴心中点 u = 419.637 px，由前悬与半轴距定位。
- [日本发布资料](https://www.subaru.co.jp/news/archives/contents/pdf_102443.pdf)第 1 页的[前斜照](photos/launch-front.jpeg)和[后斜照](photos/launch-rear.jpeg)用于确认原厂轮圈、灯罩边缘、进气口和翼座。[本地发布稿](docs/20140825-release.pdf)。
- [原有双视图](https://getoutlines.com/blueprints/28973/2014-subaru-impreza-wrx-sti-tag-blueprints)保留[原图](source-28973.gif)作历史参考。[美规手册](docs/2015-US-WRX-STI-brochure.pdf)末页侧视的轴距占车长约 0.602，日规尺寸为 0.577。俯视来源同页的侧视标注 2623 mm，均不用于轴距、灯位或断面标定。

侧视前后轮心在原页 u = 414.512、495.281 点，保险杠端点约 385.552、525.423 点。按轴距换算约得前悬 950 mm，后悬取车长闭合值 995 mm。正后视分别以车宽标定，中线与接地线相交于分图像素 (558.420,627.804)、(430.188,627.804)，比例 365.362 px/m。侧视原点为 (958.758,627.804)，比例 365.746 px/m。

侧面可见两个门把手、独立后门及 B 柱。正后视由同页车型图注确认，按同一车宽反向核对轮胎接地点、车顶、翼子板和外后视镜。俯视左右肩线和轮拱对称，未见明显汇聚。俯图外轮廓约 312 px，按车长推算应约 308 px，横向取点据钣金宽度复核，排除镜壳。保留等比例原图叠合。前挡开口和上下黑边按俯视图分别取点，按国际版侧视图复核斜度。进气口纵向取自国际版第 27 页侧视图。车身、后翼子板和窗框取点须在俯、侧、正、后视线稿间交叉核对，不以单一视图定轮廓。每侧玻璃按规范合并为一整片，省略 B 柱和门缝。

## VA 俯视修订

- 以 [Type S 25360](top.png) 的前后杠及中线等比标定。原图裁切后机盖后沿约 u = 204，后挡下沿约 u = 744。按 789 px 对应 4595 mm 换算，两轴中点为原点，取 z = 1260、−1885 mm。保留日规车长、轴距和轮距。美规手册四视图有透视和比例偏差，侧视轴距占车长约 60.2%，实车约 57.7%。该页只辨认部件，不用于标定。
- 同代美规 2020 WRX 的 [NHTSA 侧碰前照片，图 A-15](https://lindseyresearch.com/wp-content/uploads/2020/03/NHTSA-2019-0087-0018-M20205502-2020_Subaru_WRX_4Dr_Sedan-SINCAP-Final_Report.pdf#page=44) 和 [柱碰前照片，图 A-15](https://lindseyresearch.com/wp-content/uploads/2020/03/NHTSA-2019-0087-0017-M20205501-2020_Subaru_WRX_4Dr_Sedan-SPNCAP-Final_Report.pdf#page=40) 用于确认进气口前方的凹面、雨刷槽、玻璃和车顶的衔接。两张照片都有透视和测试设备，不能据此量尺寸、复原前期保险杠或推断 STI 翼型。[2014 S4 前斜俯拍](https://www.motortrend.com/news/jdm-subaru-wrx-s4-details-revealed-makes-296-hp) 和 [2017 STI 后斜俯拍](https://www.autoevolution.com/news/2017-subaru-wrx-and-2017-subaru-wrx-sti-priced-in-the-united-states-106597.html) 分别用于看进气口和高翼支座。
- 后挡与车顶交界中点取 z = −1260 mm。镜壳、轮拱及侧窗下沿按折面重排。以上为低模近似值。[8731adf 叠图](checks/overlay-8731adf-top.png) · [当前叠图](checks/overlay-game-top.png)

### 机盖侧影

[修订前](checks/overlay-before-bonnet-side.png) · [修订后](checks/overlay-bonnet-side.png) · [全车叠图](checks/overlay-wing-side.png)。沿用高翼校核所用的[国际版图册](docs/2015-international-WRX-STI.pdf#page=14)第 27 页侧视图。用 PDF 第 14 页的轮心十字和接地线标定，轴距 2650 mm。图上每点约 30.68 mm，两轴中点 u ≈ 995.16，接地线 v ≈ 529.68。

中网上方的机盖前缘从 z ≈ 2143 mm 移到 2224 mm，离地 735 mm。前灯座向两侧后掠，灯光中心同步贴合新灯面。两侧隆起在 z = 1815 mm 处高 914 mm，进气口上唇在 z = 1784 mm 处高 955 mm，后接机盖中线高 990 mm 的末端。前挡、车顶和尾翼坐标保持不变。

尺寸测试取车身各横截面的最高漆面，按侧视图从 z = 2220 至 1270 mm 校核十处高度，容差 10 mm。进气口前方的凹面低于两侧隆起，另用正面射线核对开口。灯眉和机盖折线以直线段近似。

### 前挡开口

[修订前](checks/overlay-before-windshield.png) · [修订后](checks/overlay-game-windshield.png)。放大图只标出游戏装配的材质分界，蓝线为模型，橙色为原图。两款 VA 共用前挡。以两轴中点为原点，沿车身中线由前向后量取四条边。

| 分界 | 俯图 u 约值（px） | 模型 z（mm） |
| --- | --- | --- |
| 机盖与雨刷槽 | 204 | 1260 |
| 雨刷槽与玻璃 | 217 | 1184 |
| 玻璃与上黑边 | 342 | 462 |
| 上黑边与车顶 | 370 | 298 |

雨刷槽中线纵深 76 mm，上黑边沿车长方向投影为 164 mm。玻璃两侧向 A 柱收窄，另在左右各 400 mm 处按原图 u ≈ 222、345 px 检查玻璃下沿和上沿。角部以直线段近似圆角。

## 可拆式尾翼

- [2015 年国际版 WRX STI 图册](https://autocatalogarchive.com/wp-content/uploads/2017/06/Subaru-Impreza-WRXSTi-2015-INT.pdf#page=14)印刷页 27 的[尺寸图](auxiliary/2015-international-dimensions.png)用于高翼侧影，页 4–5 的后斜照用于确认短底座、前伸端板和翼下开口。侧视两轮心 u ≈ 820.5 / 1298.5，地面 v ≈ 362，前后杠约 648 / 1477。按 478 px 对应 2650 mm 校准，推算车长约 4596 mm。此图与上文美规透视图来源不同。[侧影叠图](checks/overlay-wing-side.png) · [俯视叠图](checks/overlay-game-top.png)
- 端板前端取 z = −1812 mm，底边离地 1144 mm，后上角取 z = −2216 mm。按 Type S 俯视图将翼宽估为 1240 mm，翼面中央向后扫，后缘最高处离地约 1386 mm。高翼与低尾唇都是独立封闭网格，随车漆改色。两个底座嵌进厢盖约 7 mm。
- [车库装配图](checks/model-wing-options.png)自上而下为 Type S 高翼、S4 低尾唇、无翼、同色街道低翼和哑光黑 GT 高翼。两车共用装配后 1440 面的无翼车身，直接取另一车型的尾翼网格即可互换。街道低翼版实装 1484 面，GT 高翼版实装 1492 面。装配脚本在输出目录后可选填 `swap`、`none`、`street` 或 `gt`，省略时导出各自原厂状态。

## 建模与验收

Blender 米制正交场景以两轴中点为原点，车头在游戏中朝 +Z。机盖口、轮拱内衬和底板与车身共边。前后挡及两侧玻璃沿用原网格和原法线。车漆、灯罩与窗框保留平面硬边。前灯沿正视大灯罩外轮廓取点，每侧一整块白色灯面。每侧尾灯是一整块红色灯面，向前包过后翼子板。[左右后斜视](checks/model-rear-quarters.png)可检查两侧灯角与腰线的连接。

精细档原厂装配由 1426 增至 1500 个三角面，不含轮组。最初版本为 1068 面。漆面含翼和窗框 783，车顶 44，内衬和饰板 273，玻璃 42，镜壳和镜面 18，前灯 22，尾灯 26，金属件 128，格栅与管腔 164。Blender 源网格 1124 面，[后围开孔与四出尾管](../exhausts.md)净增 376 面，沿用管口坐标和 78 mm 外径。按最大轮胎包络、原高及降低 20 / 40 mm、105 个前轮转角检查，最小间隙约 13.3 mm。

| 视角 | 修前 | 修后 | 装配投影 |
| --- | --- | --- | --- |
| 正 | [叠图](checks/overlay-before-front.png) | [叠图](checks/overlay-game-front.png) | [模型](checks/model-front.png) |
| 侧 | [叠图](checks/overlay-before-side.png) | [叠图](checks/overlay-game-side.png) | [模型](checks/model-side.png) |
| 后 | [叠图](checks/overlay-before-rear.png) | [叠图](checks/overlay-game-rear.png) | [模型](checks/model-rear.png) |
| 俯 | [叠图](checks/overlay-before-top.png) | [叠图](checks/overlay-game-top.png) | [模型](checks/model-top.png) |

[实车与模型](checks/model-comparison.png) · [左右后斜](checks/model-rear-quarters.png) · [旋转照明](checks/model-light.png)。橙色为参考原图，蓝色为装配投影。照片有透视，仅用于造型核对。

## 本地重建

按仓库 AGENTS.md 优先使用已核准的独立导出器。本次旧快照缺后视图，未修改快照。以下是工作区脚本经审核后使用的四视流程。使用 Blender 5.2 LTS、Node、PyMuPDF、Pillow、NumPy 和 OpenCV。将两份发布稿各放在本车 `docs/20140825-release.pdf`，S4 规格页存为 `docs/2014_8_wrx_s4_specifications.pdf`，国际版图册与俯视原图见上文。底图、照片、场景和对照图仅在本地归档。

```sh
va_docs=reference/blueprints/Subaru-WRX-STI-VA/docs
va_work=$(mktemp -d)
python3 "$va_docs/drawings.py" --spec-sheets
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$va_docs/model.py" -- "$va_work/out" --spec-sheets
python3 "$va_docs/checks.py" "$va_work" draft
```

有旧装配时先用 `node "$va_docs/assembly.mjs" "$va_work/before"` 留样，再执行 `python3 "$va_docs/checks.py" "$va_work" before`。检查草图、导出网格和两车的 `exhaust-cuts.json` 面索引后，同步 `va-mesh.mjs` 到 `src/js/simulation/vehicle-dynamics/`，VAB 和 VAG 场景分别放回本车 docs。灯眉和发布照对照读取 `before` 子目录。后翼子板和 FL5 对照读取 `previous` 子目录中的 `wrx.json` 和 `wrxsti.json`，可单独保留后翼子板修订前的装配。当前版本直接复核实装可用以下命令。

```sh
node "$va_docs/assembly.mjs" "$va_work/game"
node reference/blueprints/Honda-Civic-FL5/docs/assembly.mjs "$va_work/game"
# 已在本地保存 skyfaltus 的 GLB 时，生成独立场景及近景对照所需的参考数据。
if test -f "$va_docs/../refs-3d/source-wrx-sti-36f4a47b619a49bda4c1870e7833b25b.glb"
then
    python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$va_docs/quarter_reference.py" -- "$va_work"
fi
for style in swap none street gt
do
    node "$va_docs/assembly.mjs" "$va_work/$style" "$style"
done
python3 "$va_docs/checks.py" "$va_work" game
node --test tests/va-lamps.test.mjs tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs
```

## 尾翼互换

两款 VA 共用完整厢盖。Type S 高翼为 60 面，可换装 S4 的 20 面低尾唇。拆下翼面和支座后保留厢盖漆面。
