# Subaru WRX · VA 2.0T 6MT

游戏编号 `wrx`。车身、轮组、质量和动力按 2014 年 8 月日本首发 DBA-VAG WRX S4 2.0GT-S EyeSight 四门版建模。日规原车配 Sport Lineartronic CVT。游戏采用同代海外 WRX 2.0T 的六速手动变速箱和中央黏性限滑四驱，属于组合配置。[与 STI 对照](../Subaru-WRX-STI-VA/checks/model-pair.png) · [可编辑场景](docs/VAG.blend) · [资料索引](../README.md)

| 项目 | 游戏标定及依据 |
| --- | --- |
| 车身 | 4595 × 1795 × 1475 mm，轴距 2650 mm，车顶 1465 mm，含鲨鱼鳍高 1475 mm。含镜宽按线稿约 2020 mm。 |
| 底盘 | [日本 2.0GT-S 目录](https://www.goo-net.com/catalog/SUBARU/WRX_S4/10092474/)给出整备质量 1540 kg，前后轮距 1530 / 1540 mm。保留日规质量，未另估手动移植减重。[轮组](https://cars-japan.net/wheel/n007103848.html)为 18 × 7.5J，225/45 R18。 |
| 动力 | FA20 DIT，1998 cm³，86 × 86 mm，压缩比 10.6。300 PS / 5600 rpm，400 N·m / 2000–4800 rpm。 |
| 传动 | [2015 美规 WRX 规格表](https://s3.amazonaws.com/subarumedia.iconicweb.com/mediasite/specs/2015_WRX_specs.pdf)第 1 页的手动版齿比依次为 3.454、1.947、1.296、0.972、0.780、0.666，倒挡 3.636，终传 4.11。前后基本分配 50% / 50%，前后桥开放式。[本地规格表](docs/2015_WRX_specs.pdf)。 |

沿用游戏的换挡控制。180 km/h 限速按日规模拟。扭矩平台之外的中间点、转速上限、增压、轮胎滚动半径、锁止、制动、悬挂与风阻均为估算。原厂配置柏油实测 0–100 km/h 为 5.43 s，80–120 km/h 连续加速为 3.68 s。

## 四视图与照片

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

- [日本原厂手册](https://ucar.subaru.jp/img/catalog/201408_wrx_s4.pdf)的 PDF 第 5 页，印刷页码 48，图注为 2.0GT-S EyeSight。[本地手册](docs/201408_wrx_s4.pdf) · [整页](source-201408-p48.png)。原页每点 3 px，正、后、侧按每点 12 px 等比裁切，PDF 点坐标分别为 (137,699,218,772)、(239,699,310,772)、(327,699,487,772)。侧视原图车头向左。
- [The Blueprints 25360](https://www.the-blueprints.com/vectordrawings/show/25360/subaru_wrx_sti_type_s/) 的 [2014 Type S 原图](source-type-s-25360.jpg)与[同代 STI](../Subaru-WRX-STI-VA/README.md)共用，保留水印与相对链接。裁切框 (17,438,858,829)。只借用基础车身、机盖、前后风挡、车顶和翼子板平面位置。尾唇、轮圈和车尾用 S4 自身侧后图及斜照核对。
- [日本发布资料](https://www.subaru.co.jp/news/archives/contents/pdf_102444.pdf)第 1 页的[前斜照](photos/launch-front.jpeg)与[后斜照](photos/launch-rear.jpeg)展示近轮拱、侧裙和低尾唇。[本地发布稿](docs/20140825-release.pdf)。另核对 Car Sensor 的[车头](https://ccsrpcma.carsensor.net/CSphoto/cat/SB/S053/SB_S053_F001_M001_1_L.jpg)及[车尾](https://ccsrpcma.carsensor.net/CSphoto/cat/SB/S053/SB_S053_F001_M001_2_L.jpg)，本地存为[前斜](photos/front-three-quarter.jpg)与[后斜](photos/rear-three-quarter.jpg)。照片仅作轮廓核对。
- [美规手册](docs/2015-US-WRX-STI-brochure.pdf)末页的侧图轴距占车长约 0.602，与日规尺寸的 0.577 有差异，仅作辅助资料。

[测试前俯拍](photos/2020-US-WRX-overhead.jpeg)和[另一机位](photos/2020-US-WRX-overhead-pole.jpeg)均为 2020 美规 WRX，只参照共用车身的结构。美规手册尺寸页有透视，不用于标定。

同侧可见两个门把手、独立后门和 B 柱，正后图由同页车型图注确认。正后视对齐轮胎接地点与中线后，车顶与镜外侧吻合。侧视前后轮心在原页 u = 366.071 / 447.012 点，杠端约 337.049 / 477.218 点。按轴距量取前悬约 950 mm，车长闭合得到后悬 995 mm。

正后视原点分别为分图像素 (557.016,623.964)、(427.896,625.548)，比例 366.137 px/m。侧视原点 (954.498,625.548)，比例 366.525 px/m。俯视前后杠 u = 29 / 818 px，中线 v = 193.5 px，轴心中点 u = 419.637 px，按车长 4595 mm 均匀缩放。俯图车宽比按长推算值约多 4 px，镜外沿也稍宽。以日规三视校准宽度。[机盖及进气口](checks/overlay-bonnet-side.png)按[共用侧视取点](../Subaru-WRX-STI-VA/README.md#机盖侧影)复核。[前挡开口](../Subaru-WRX-STI-VA/README.md#前挡开口)按俯图原比例单独核对雨刷槽、玻璃及上黑边。[前挡叠图](checks/overlay-game-windshield.png)。

## 建模与验收

[尾翼装配图](checks/model-wing-options.png)自上而下为 S4 原厂低尾唇、STI Type S 原厂高翼、无翼、同色街道低翼、哑光黑 GT 高翼。低尾唇为 20 面，拆除后保留完整厢盖。两车的[原厂尾翼可互换](../Subaru-WRX-STI-VA/README.md#可拆式尾翼)。

按[共用建模与导出步骤](../Subaru-WRX-STI-VA/README.md#本地重建)生成。两款 VA 在 Blender 中分别载入各自四视图，共用车肩、轮拱、六角格栅、机盖进气、包角灯罩、镜壳、连续侧窗与四出排气。WRX 采用独立可拆的低尾唇，轮面取宽双五辐。游戏原厂装配为 560 个车身三角面，含灯、镜、玻璃、底板和尾唇，不含车轮。本次按[共用俯视修订](../Subaru-WRX-STI-VA/README.md#va-俯视修订)更新雨刷槽、进气口、玻璃、镜壳和轮拱，并加宽 S4 低尾唇。[8731adf 叠图](checks/overlay-8731adf-top.png) · [当前叠图](checks/overlay-game-top.png)。

| 项目 | 正视 | 侧视 | 后视 | 俯视 |
| --- | --- | --- | --- | --- |
| 外部线稿叠图 | [正](checks/overlay-game-front.png) | [侧](checks/overlay-game-side.png) | [后](checks/overlay-game-rear.png) | [俯](checks/overlay-game-top.png) |
| 装配模型 | [正](checks/model-front.png) | [侧](checks/model-side.png) | [后](checks/model-rear.png) | [俯](checks/model-top.png) |

[前后斜照与模型](checks/model-comparison.png) · [左右后斜](checks/model-rear-quarters.png) · [旋转照明](checks/model-light.png)。上次四视图验收检查了灯下肩线、镜脚、后杠收口与尾唇。正向和 35° 检查左右灯面遮挡。前后轮按最大选装包络检查原高、降低 20 / 40 mm 及前轮 105 个转向角，最小余量约 2.9 mm。

## 尾翼互换

两款 VA 共用完整厢盖。S4 低尾唇为 20 面，可换装 STI Type S 的 60 面高翼。拆下翼面和支座后保留厢盖漆面。
