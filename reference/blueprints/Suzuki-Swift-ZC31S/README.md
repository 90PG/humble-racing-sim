# Suzuki Swift ZC31S Sport

2005 年日规五门 · `zc31s` · 3765 × 1690 × 1510 mm · 轴距 2390 mm
前后轮距 1460 / 1470 mm · 195/50 R16 · 6J · 十五辐 · 精细档 · 原厂车身 1442 → 1398 个三角面（本轮），轮组另计

[同向实车与模型放大对照](checks/model-photo.png) · [实车交互对照](../swift/review.html#ZC31S) · [实车与新旧模型](checks/model-comparison.png) · [四视叠图](checks/model-overlay.png) · [正投影](checks/model-orthographic.png) · [局部](checks/model-details.png) · [Blender](docs/ZC31S.blend)

按[铃木发布资料](https://www.suzuki.co.jp/release/a/a050907.htm)和特写单独制作前唇、雾灯框、侧裙、后围和双出尾管。原厂尾翼可拆，拆下后为 1354 面，后窗和高位制动灯均留在尾门上。

尺寸取自[铃木规格表](https://www.suzuki.co.jp/suzuki_digital_library/pdf/1_auto/swiftsports/160.pdf)（[存档](docs/spec-2005.pdf)）。[原厂前斜照](photos/launch-2005.jpg)与 [Goo-net 同年款](https://www.goo-net.com/catalog/SUZUKI/SWIFT/10029640/)的[后斜照](photos/rear-2005.jpg)用于校核透视。其余[照片](photos/)仅作辅助，未核实来源的 front-three-quarter.jpg 不用于量尺寸。

[铃木发布资料](https://www.suzuki.co.jp/release/a/a050907.htm)列出专用 16 英寸铝轮毂。[原厂轮毂特写](photos/wheel-2005.jpg)可见五根细辐从螺栓座延伸到轮缘。相邻螺栓座之间各有一个抬高的宽辐根部，向外分成两支，共十五辐。[同年款 5MT 轮辋数据](https://spectank.jp/whl/008102693.html)为 16 × 6J、5 × 114.3 mm。

[原厂轮面与游戏装车对照](checks/model-rim.png) · [宽辐根部放大对照](checks/model-fork.png) · [轮心放大对照](checks/model-roots.png) · [轮心正视和斜视](checks/model-hub.png) · [正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [共用五门线稿的标定、局限和导出步骤](../swift/README.md)

## 原厂车漆

2005 年 10 月日规 5MT 共六色，见[对应年款目录](https://gazoo.com/catalog/maker/SUZUKI/SWIFT/200411/10029643/)及[铃木原厂补漆色号表](https://www.suzuki.co.jp/accessory_car/touch_up_paint.pdf)。冠军黄为 ZFT（Champion Yellow 4），同代[铃木 2007 年附件目录](https://www.suzuki.co.jp/accessory_car/catalog-library/swift200707.pdf)也明确标注该色号。数字色样分别给出 [#F3D100](https://carpaintcode.com/paint-code/suzuki/zft) 和 [#F6EA26](https://petroljunky.com/paint-codes/suzuki/color/zft/bright-yellow/)。结合首发照片及 ZC32S、ZC33S 已采用的同色号车漆，游戏统一使用 `#eed848`。HEX 为渲染近似值。

## 车尾复核

[车尾侧影](checks/model-profile.png) · [拖动叠合实车和线稿](../swift/review.html#ZC31S-profile-blend) · [尾灯放大](checks/model-taillight.png) · [尾灯外沿](checks/model-tail-outline.png) · [正后与左右 35° 转光检查](checks/model-tail-angles.png)

[2006 年日规五门 Sport](https://www.goo-net-exchange.com/usedcars/SUZUKI/SWIFT/700040388830240529002/) 的[白车侧照](photos/side-sport-2006.jpg)用于核对后窗、尾翼和后杠。轮心约在 (116, 327)、(531, 321)，估计方位 89.57°、俯角 2.10°。车轮和窗眉附件不作尺寸依据。另用[黄色五门 Sport](https://www.goo-net-exchange.com/usedcars/SUZUKI/SWIFT/700090030430250508001/) 的[后斜照](photos/rear-side-sport-2006.jpg)确认玻璃下角和翼下刹车灯。

2005 年同款后斜照按方位 −149.55°、俯角 3.70°估算。右尾灯用原图 (165, 70) 起的 84 × 64 px，手描外沿与可见灯面的交并比约从 81% 升至 87%。只比较这一角度，背光处按灯罩与车漆的交界取点。

两侧尾灯共 32 面，高位制动灯 2 面，玻璃 92 面，窗框 40 面，车顶 72 面，车漆 594 面，尾翼 44 面。其余 530 面包含前灯、格栅、饰件、轮拱内衬、后视镜及两根立体尾管。 [共用测点、误差和导出记录](../swift/README.md#后窗尾门与灯罩)。

## 投影复核

以下为 2007 年旧底图的历史记录。文中的目录尺寸、分面数和误差均沿用旧值，仅供追溯。旧分图见 [auxiliary](auxiliary/)。

**四视图暂作辅助参考。** ZC21S 与 ZC31S 归档的四张分图逐一相同，不构成两套独立证据。以下数字是图上换算值，不能据此调整模型或通过外形验收。

[前后视外轮廓叠图](checks/projection-audit.png)

- 正、后视分图的不含镜车宽约为 1015、1013 px，接地线约在 y = 1001、1000 px。分别按 1695 mm 等比缩放，后视左右翻转后对齐中线和地面。离地 500 mm 处两图宽度相近，830 和 1220 mm 处后视总宽均多约 53 mm。不能据此确定车肩、车顶宽度或灯角。透视、绘图简化或不同版本拼图均有可能。
- 侧视分图轮心 x 约为 492、1891 px，前后端约为 67、2239 px。按 2390 mm 轴距折算全长约 3711 mm，比本车目录值 3765 mm 短约 54 mm。前后轮外径相近，未见明显近大远小。需另核两端悬长，不能把差异直接归因于透视。
- 俯视分图取自另一文件。车长约 1075 px，不含镜的车身宽约 493 px。按本车车长折算约 1727 mm，与目录车宽 1695 mm 有差异。待同版本尺寸图复核，不据此判定毫米级截面偏差。

## 旧图复核记录

**投影待核。** 旧图对照仅用于追溯，不能据此验收。重做前需先核实对应版本的正投影。

日规版本使用 1.6 L M16A、五速手动和 16 英寸轮组。按运动版实车调整前后杠、侧裙和车顶尾翼，前悬比普通版长 10 mm。原图按轴距 2390 mm、车宽 1695 mm 缩放，前悬 / 后悬取 755 / 620 mm。该次复核的车身为 492 面，轮组另计。前、中、后三段最大半宽偏差分别为 12.9、10.0、14.4 mm。

与普通版共用五门座舱、灯组与玻璃边界，详见[普通版旧图记录](../Suzuki-Swift-ZC21S/README.md#旧图复核记录)。

[两款 Swift 三视叠图](../Suzuki-Swift-ZC21S/checks/swift-orthographic.png) · [整车俯视对比](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-swift-plan.png) · [机盖](../Suzuki-Swift-ZC21S/checks/swift-front-profile.png) · [正面轮廓](../Suzuki-Swift-ZC21S/checks/swift-front-comparison.png) · [门板](../Suzuki-Swift-ZC21S/checks/swift-door-comparison.png) · [前灯](../Suzuki-Swift-ZC21S/checks/swift-front-orthographic.png)

## 图源

- [source-swift-2007.png](source-swift-2007.png) · 2465 × 2346 px · [出处](https://drawingdatabase.com/suzuki-swift-2007/) · 正视 · 侧视 · 后视
- [source-swift-five-door.gif](source-swift-five-door.gif) · 2265 × 1069 px · [出处](https://carblueprints.info/eng/prints/suzuki/suzuki-swift-5-door-2007) · 俯视

[返回车型索引](../README.md)
