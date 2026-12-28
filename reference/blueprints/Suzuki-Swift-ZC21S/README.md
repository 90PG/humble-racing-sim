# Suzuki Swift ZC21S 1.5 XS

2004 年日规五门 · `city13` · 3695 × 1690 × 1510 mm · 轴距 2390 mm
前后轮距 1470 / 1480 mm · 185/60 R15 · 5.5J · 宽五辐 · 精细档 · 原厂车身 1318 → 1274 个三角面（本轮），轮组另计

[同向实车与模型放大对照](checks/model-photo.png) · [实车交互对照](../swift/review.html#ZC21S) · [实车与新旧模型](checks/model-comparison.png) · [四视叠图](checks/model-overlay.png) · [正投影](checks/model-orthographic.png) · [局部](checks/model-details.png) · [Blender](docs/ZC21S.blend)

普通版保留窄下格栅、较高的前杠下缘及右侧单出。后斜照为同款不同车色。

尺寸取自[铃木规格表](https://www.suzuki.co.jp/suzuki_digital_library/pdf/1_auto/swift/156.pdf)（[存档](docs/spec-2004.pdf)）。[原厂前斜照](photos/launch-2004.jpg)与 [Goo-net 同年款](https://www.goo-net.com/catalog/SUZUKI/SWIFT/10024572/)的[后斜照](photos/rear-2004.jpg)用于校核透视。其余[照片](photos/)仅作辅助，未核实来源的 front-three-quarter.jpg 不用于量尺寸。

[铃木发布图](photos/launch-2004.jpg)中的五根宽辐在中段收窄，靠近轮缘时再次展开。[同年款 1.5 XS 4AT 轮辋数据](https://spectank.jp/whl/008102709.html)为 15 × 5.5J、4 × 100 mm。

[原厂轮面与游戏装车对照](checks/model-rim.png) · [轮心正视和斜视](checks/model-hub.png) · [正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [共用五门线稿的标定、局限和导出步骤](../swift/README.md)

## 原厂车漆

2004 年 11 月日规 1.5 XS 共八色（含选装珍珠白），见[对应年款目录](https://gazoo.com/catalog/maker/SUZUKI/SWIFT/200411/10024572/)及[铃木原厂补漆色号表](https://www.suzuki.co.jp/accessory_car/touch_up_paint.pdf)。ZCV 石榴橙金属漆的[2005 Swift 数字色样](https://petroljunky.com/paint-codes/suzuki/color/zcv/garnet-orange-metallic/)为 `#a65c38`，另一[补漆数据库](https://carpaintcode.com/paint-code/suzuki/zcv)为 `#894519`，均呈铜橙棕色。[铃木澳洲 2006 年目录第 10 页](https://autocatalogarchive.com/wp-content/uploads/2023/08/Suzuki-Swift-2006-AU.pdf#page=10)亦列石榴橙金属漆。游戏默认展示采用较明亮的 `#a65c38`；首发照片中的红色也保留为选项。ZK1 薰衣草紫采用[数字色样](https://carpaintcode.com/paint-code/suzuki/27h) `#9b8d94`。HEX 为渲染近似值。

## 车尾复核

[车尾侧影](checks/model-profile.png) · [拖动叠合实车和线稿](../swift/review.html#ZC21S-profile-blend) · [尾灯放大](checks/model-taillight.png) · [尾灯外沿](checks/model-tail-outline.png) · [正后与左右 35° 转光检查](checks/model-tail-angles.png)

[2005 年五门 VVT](https://www.planetcarsz.com/carros/2005-suzuki-swift-vvt) 的[侧照](photos/side-vvt-2005.jpg)仅用于核对同代车窗、后柱和尾门走向。轮心约在 (209, 504)、(850, 502)，估计方位 90.57°、俯角 1.10°。轮组、后杠和细部按日规 XS 资料定位。

2004 年同款后斜照的左尾灯用原图 (136, 70) 起的 84 × 64 px。按轮心、玻璃和徽标位置复核后，局部图使用方位 162.60°、俯角 1.00°，修前修后均用丝缎银显示红色灯罩。手描外沿与可见灯面的交并比约从 81% 升至 87%。只比较这一角度，背光处按灯罩与车漆的交界取点。

两侧尾灯共 32 面，高位制动灯 2 面，玻璃 92 面，窗框 40 面，车顶 72 面，车漆 642 面。其余 402 面包含前灯、格栅、饰件、轮拱内衬、后视镜及右侧立体尾管。 [共用测点、误差和导出记录](../swift/README.md#后窗尾门与灯罩)。

## 投影复核

以下为 2007 年旧底图的历史记录。文中的目录尺寸、分面数和误差均沿用旧值，仅供追溯。旧分图见 [auxiliary](auxiliary/)。

**四视图暂作辅助参考。** ZC21S 与 ZC31S 归档的四张分图逐一相同，不构成两套独立证据。以下数字是图上换算值，不能据此调整模型或通过外形验收。

[前后视外轮廓叠图](checks/projection-audit.png)

- 正、后视分图的不含镜车宽约为 1015、1013 px，接地线约在 y = 1001、1000 px。分别按 1695 mm 等比缩放，后视左右翻转后对齐中线和地面。离地 500 mm 处两图宽度相近，830 和 1220 mm 处后视总宽均多约 53 mm。不能据此确定车肩、车顶宽度或灯角。透视、绘图简化或不同版本拼图均有可能。
- 侧视分图轮心 x 约为 492、1891 px，前后端约为 67、2239 px。按 2390 mm 轴距折算全长约 3711 mm，比本车目录值 3755 mm 短约 44 mm。前后轮外径相近，未见明显近大远小。需另核两端悬长，不能把差异直接归因于透视。
- 俯视分图取自另一文件。车长约 1075 px，不含镜的车身宽约 493 px。按本车车长折算约 1722 mm，与目录车宽 1695 mm 有差异。待同版本尺寸图复核，不据此判定毫米级截面偏差。

## 旧图复核记录

**投影待核。** 旧图对照仅用于追溯，不能据此验收。重做前需先核实对应版本的正投影。

日规版本使用 1.5 L M15A、四速自动和 15 英寸轮组。保留普通版的扁下进气口和较高下沿。原图按轴距 2390 mm、车宽 1695 mm 缩放，前悬 / 后悬取 745 / 620 mm。该次复核的车身为 452 面，轮组另计。前、中、后三段最大半宽偏差分别为 12.9、10.0、14.4 mm。

Swift 机盖从前风挡下缘到灯眉按主折线分面。前灯上窄下宽，内下角与中网底边基本齐平，侧面伸到前轮拱上方。轮拱在翼子板内收口，两拱之间的门板每侧用两个共面的三角形。尾灯上部包过车肩，下部收向尾门，侧面呈倒 L 形。后窗下缘采用经过后雨刷轴、靠近车标的玻璃外边界。尾门上沿随玻璃内收，后杠外角直接接到后轮拱。

[两款 Swift 三视叠图](checks/swift-orthographic.png) · [整车俯视对比](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-swift-plan.png) · [机盖](checks/swift-front-profile.png) · [正面轮廓](checks/swift-front-comparison.png) · [门板](checks/swift-door-comparison.png) · [前灯](checks/swift-front-orthographic.png)

## 图源

- [source-swift-2007.png](source-swift-2007.png) · 2465 × 2346 px · [出处](https://drawingdatabase.com/suzuki-swift-2007/) · 正视 · 侧视 · 后视
- [source-swift-five-door.gif](source-swift-five-door.gif) · 2265 × 1069 px · [出处](https://carblueprints.info/eng/prints/suzuki/suzuki-swift-5-door-2007) · 俯视

[返回车型索引](../README.md)
