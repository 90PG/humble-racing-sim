# Subaru WRX · VA 2.0T 6MT

游戏编号 `wrx`。车身、轮组、质量和动力按 2014 年 8 月日本首发 DBA-VAG WRX S4 2.0GT-S EyeSight 四门版建模。日规原车配 Sport Lineartronic CVT。游戏采用同代海外 WRX 2.0T 的六速手动变速箱和中央黏性限滑四驱，属于组合配置。[与 STI 对照](../Subaru-WRX-STI-VA/checks/model-pair.png) · [可编辑场景](docs/VAG.blend) · [资料索引](../README.md)

| 项目 | 游戏标定及依据 |
| --- | --- |
| 车身 | 4595 × 1795 × 1475 mm，轴距 2650 mm，车顶 1465 mm，含鲨鱼鳍高 1475 mm。含镜宽按线稿约 2020 mm。 |
| 底盘 | [日本 2.0GT-S 目录](https://www.goo-net.com/catalog/SUBARU/WRX_S4/10092474/)给出整备质量 1540 kg，前后轮距 1530 / 1540 mm。保留日规质量，未另估手动移植减重。[轮组](https://cars-japan.net/wheel/n007103848.html)为 18 × 7.5J，225/45 R18。 |
| 动力 | FA20 DIT，1998 cm³，86 × 86 mm，压缩比 10.6。300 PS / 5600 rpm，400 N·m / 2000–4800 rpm。 |
| 传动 | [2015 美规 WRX 规格表](https://s3.amazonaws.com/subarumedia.iconicweb.com/mediasite/specs/2015_WRX_specs.pdf)第 1 页的手动版齿比依次为 3.454、1.947、1.296、0.972、0.780、0.666，倒挡 3.636，终传 4.11。前后基本分配 50% / 50%，前后桥开放式。 |

沿用游戏的换挡控制。180 km/h 限速按日规模拟。扭矩平台之外的中间点、转速上限、增压、轮胎滚动半径、锁止、制动、悬挂与风阻均为估算。原厂配置柏油实测 0–100 km/h 为 5.43 s，80–120 km/h 连续加速为 3.68 s。

## 灯眉与前杠

[灯眉线框](../Subaru-WRX-STI-VA/checks/model-front-topology.png) · [发布照前后对照](../Subaru-WRX-STI-VA/checks/model-front-revision.png) · [S4 实车同机位](checks/model-launch-front.png) · [GLB 与两版前脸](../Subaru-WRX-STI-VA/checks/model-front-reference.png)

S4 与 STI 共用前脸。按日规规格页把中网外角接到灯眉，灯罩的三个平面延伸到周围漆面。灯下沿向前杠转折，原有四个进气口改为共边凹口。两侧灯罩及共边漆面小于 5° 的三角形从 14 个降到 0 个。[共用前脸的截面与面数](../Subaru-WRX-STI-VA/README.md#灯眉与前杠)列出取点、相机和实装统计。

## 腰线与尾灯

[实车、GLB 与两版后翼子板](../Subaru-WRX-STI-VA/checks/model-quarter-revision.png) · [发布照与两版近景](../Subaru-WRX-STI-VA/checks/model-waist-revision.png) · [四视叠图](checks/model-four.png) · [共用车身折面及腰线取点](../Subaru-WRX-STI-VA/README.md#车身折面复核) · [前斜实车对照](checks/model-launch-front.png)

车门上方的腰线以五段直边跨过后轮，最后一段接到尾灯最靠车头的尖角。轮拱从腰线下方外扩，后门与翼子板交界处保留大平面。钣金和灯罩的两条接缝分别共面，保留整块红色灯面。WRX 与 STI 共用这部分网格。腰线下方的主平面直接接到轮拱外沿，取消原先指向拱顶的凸点。灯尖下方的漆面与灯座下沿共面。每侧净增两个三角面。[后翼子板截面与验收](../Subaru-WRX-STI-VA/README.md#后翼子板与后轮拱)记录了两车共用的取点。

[公开模型及出处](../Subaru-WRX-STI-VA/README.md#公开三维参考)收录两份已下载的 VA 四门高翼版 GLB，本车通过 [refs-3d](refs-3d/) 的相对链接共用。采用 skyfaltus 自建车核对灯罩、灯下台阶和后翼子板收窄趋势。未确认有同年款原厂 S4 低尾唇的独立公开文件，低尾唇和灯尖位置按日规 S4 线稿与[发布照](photos/launch-rear.jpeg)复核。

本轮采用 [日规 2014 年 8 月 S4 规格页](https://carmodelchange.net/data/subaru/wrx_s4/2014_8_wrx_s4_specifications.pdf)的 2.0GT-S EyeSight 三视图。[本地原页](docs/2014_8_wrx_s4_specifications.pdf)。正、后、侧裁框为 (111,718,199,807)、(221,718,299,807)、(318,718,493,807)，每点 12 px。宽度 60.498 点，轴距 89.410 点。正视中线与地面交点 (575.376,805.896) px，后视 (462.78,807.648) px，侧视两轴中点正下方 (1048.992,807.648) px。俯视沿用 Type S。旧日规手册标定记录见下文。

原厂精细档实装由 1386 增至 1460 个三角面，最初 1028 面，均不含轮组。漆面含低尾唇和窗框 743 面，其余材质与 STI 相同。Blender 源网格 1084 面，八边形四出尾管与后围开孔净增 376 面，管口位置与外径不变。按最大轮胎包络、原高及降低 20 / 40 mm 扫过 105 个前轮转角，最小间隙约 7.4 mm。

## 四视图与照片

[正视](auxiliary/spec-front.png) · [侧视](auxiliary/spec-side.png) · [后视](auxiliary/spec-rear.png) · [俯视](top.png)

- [日本原厂手册](https://ucar.subaru.jp/img/catalog/201408_wrx_s4.pdf)的 PDF 第 5 页，印刷页码 48，图注为 2.0GT-S EyeSight。旧版取点记录所列的 `docs/201408_wrx_s4.pdf` 和 `source-201408-p48.png` 本地缺失。原页每点 3 px，正、后、侧按每点 12 px 等比裁切，PDF 点坐标分别为 (137,699,218,772)、(239,699,310,772)、(327,699,487,772)。侧视原图车头向左。
- [The Blueprints 25360](https://www.the-blueprints.com/vectordrawings/show/25360/subaru_wrx_sti_type_s/) 的 [2014 Type S 原图](source-type-s-25360.jpg)与[同代 STI](../Subaru-WRX-STI-VA/README.md)共用，保留水印与相对链接。裁切框 (17,438,858,829)。只借用基础车身、机盖、前后风挡、车顶和翼子板平面位置。尾唇、轮圈和车尾用 S4 自身侧后图及斜照核对。
- [日本发布资料](https://www.subaru.co.jp/news/archives/contents/pdf_102444.pdf)第 1 页的[前斜照](photos/launch-front.jpeg)与[后斜照](photos/launch-rear.jpeg)展示近轮拱、侧裙和低尾唇。[本地发布稿](docs/20140825-release.pdf)。另核对 Car Sensor 的[车头](https://ccsrpcma.carsensor.net/CSphoto/cat/SB/S053/SB_S053_F001_M001_1_L.jpg)及[车尾](https://ccsrpcma.carsensor.net/CSphoto/cat/SB/S053/SB_S053_F001_M001_2_L.jpg)。这两张补充照片保留来源链接，车尾近景采用上面的原厂发布照。
- [美规手册](docs/2015-US-WRX-STI-brochure.pdf)末页的侧图轴距占车长约 0.602，与日规尺寸的 0.577 有差异，仅作辅助资料。

[测试前俯拍](photos/2020-US-WRX-overhead.jpeg)和[另一机位](photos/2020-US-WRX-overhead-pole.jpeg)均为 2020 美规 WRX，只参照共用车身的结构。美规手册尺寸页有透视，不用于标定。

同侧可见两个门把手、独立后门和 B 柱，正后图由同页车型图注确认。正后视对齐轮胎接地点与中线后，车顶与镜外侧吻合。侧视前后轮心在原页 u = 366.071 / 447.012 点，杠端约 337.049 / 477.218 点。按轴距量取前悬约 950 mm，车长闭合得到后悬 995 mm。

正后视原点分别为分图像素 (557.016,623.964)、(427.896,625.548)，比例 366.137 px/m。侧视原点 (954.498,625.548)，比例 366.525 px/m。俯视前后杠 u = 29 / 818 px，中线 v = 193.5 px，轴心中点 u = 419.637 px，按车长 4595 mm 均匀缩放。俯图车宽比按长推算值约多 4 px，镜外沿也稍宽。以日规三视校准宽度。[机盖及进气口](checks/overlay-bonnet-side.png)按[共用侧视取点](../Subaru-WRX-STI-VA/README.md#机盖侧影)复核。[前挡开口](../Subaru-WRX-STI-VA/README.md#前挡开口)按俯图原比例单独核对雨刷槽、玻璃及上黑边。[前挡叠图](checks/overlay-game-windshield.png)。

## 建模与验收

[尾翼装配图](checks/model-wing-options.png)自上而下为 S4 原厂低尾唇、STI Type S 原厂高翼、无翼、同色街道低翼、哑光黑 GT 高翼。低尾唇为 20 面，拆除后保留完整厢盖。两车的[原厂尾翼可互换](../Subaru-WRX-STI-VA/README.md#可拆式尾翼)。

按[共用建模与导出步骤](../Subaru-WRX-STI-VA/README.md#本地重建)生成。两款 VA 在 Blender 中分别载入各自四视图，共用车肩、轮拱、六角格栅、机盖进气、包角灯罩、镜壳、连续侧窗与四出排气。WRX 采用独立可拆的低尾唇，轮面取宽双五辐。上次按[共用俯视修订](../Subaru-WRX-STI-VA/README.md#va-俯视修订)更新雨刷槽、进气口、玻璃、镜壳和轮拱，并加宽 S4 低尾唇。[8731adf 叠图](checks/overlay-8731adf-top.png) · [当前叠图](checks/overlay-game-top.png)。

| 项目 | 正视 | 侧视 | 后视 | 俯视 |
| --- | --- | --- | --- | --- |
| 外部线稿叠图 | [正](checks/overlay-game-front.png) | [侧](checks/overlay-game-side.png) | [后](checks/overlay-game-rear.png) | [俯](checks/overlay-game-top.png) |
| 装配模型 | [正](checks/model-front.png) | [侧](checks/model-side.png) | [后](checks/model-rear.png) | [俯](checks/model-top.png) |

[前后斜照与模型](checks/model-comparison.png) · [左右后斜](checks/model-rear-quarters.png) · [旋转照明](checks/model-light.png)。正向和左右 35° 检查灯面遮挡，沿车身两侧各取 12 个截面核对腰线高度及折面方向。

## 尾翼互换

两款 VA 共用完整厢盖。S4 低尾唇为 20 面，可换装 STI Type S 的 60 面高翼。拆下翼面和支座后保留厢盖漆面。
