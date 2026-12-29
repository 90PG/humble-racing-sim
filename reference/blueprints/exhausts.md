# 外露尾管与后围开孔

[原 36 个车型版本的 90 个管口](exhausts.png)按当时的游戏装配网格投影。三门 MINI 的中置双出见 [R53](MINI-R53-Cooper-S/checks/model-views.png)、[R56](MINI-R56-Cooper-S/checks/model-views.png) 和 [F56](MINI-F56-Cooper-S/checks/model-views.png)。每格左侧隐藏管身和管腔，显示车身开孔，右侧为装配后的斜视。Viper 在两侧门槛开孔，其他车型在车尾开孔。为了方便比较，车漆统一显示为橙色。

## 结构与尺寸

[尾管参数](../../src/js/simulation/vehicle-dynamics/exhausts.mjs)使用毫米坐标，+X 为车辆左侧，+Z 朝前。EF8、EF9、两版 EP3、FL5、两款 E60、13 个新增 E9x 版本、SE3P、R35、JZX100、四款 Swift 和两款 CP9A 的原始车壳已经包含开孔、管壁和内腔。其余车型沿各自车身的实际折面切割，涉及底板或外层饰板时一并开孔。内衬从开孔边界延伸到管根，接上金属外壁、内折口沿和深色内壁。Viper 的内腔深 38 mm，以避开轮拱内衬。X7 保留随包角倾斜的梯形口。

EF8 和 EF9 的左侧双出共用下围开口和中央隔板，外壁为深色，每个管口均有六边形金属口沿和独立的 85 mm 深暗色内腔。详见 [EF8 后围](Honda-CR-X-EF8/checks/model-rear-audit.jpg)和 [EF9 后围](Honda-Civic-EF9/checks/model-rear-audit.jpg)。

[RX-8 前后期](Mazda-RX-8-SE3P/series.md) 前期双尾管口径取 [76 mm](https://minkara.carview.co.jp/userid/270702/car/164232/380324/note.aspx)，中心 (±613,348,−2105) mm。后期按[马自达改款资料第 2 页](https://news.mazdausa.com/download/2009-RX-8-Release.pdf#page=2)取 90 mm，中心 (±613,302,−2160) mm。中心坐标依线稿和实车估读，内腔深 102 mm。

[2008 年 R35](Nissan-GT-R-R35/checks/model-exhaust-revision.png) 每侧两个管口共用一个后围凹槽。按侧视 CAD，管口高 120 mm，中心离地 340 mm，外侧口比内侧口向车头收 44 mm。口沿沿后围斜切，金属外壁沿 Z 方向外露 12 mm，深色内腔从口沿向内延伸 88 mm。

[E60 共用脚本](BMW-E60-535d/docs/model.py)直接按各车的 `vehicle.json` 生成尾管和包围，跳过通用切割。[535d](BMW-E60-535d/checks/model-rear-comparison.jpg) 左侧两个管口中心高 291 mm，直径按照片估为 70 mm。[M5](BMW-E60-M5/checks/model-rear-comparison.jpg) 双侧四个管口中心高 305 mm，直径 80 mm。两车均保留八边形翻边和 107 mm 深的管腔。

[BMW E9x 新增的 13 个版本](BMW-E92-335i/docs/E9x.md)在 Blender 车身脚本中直接生成管腔。325i 和 330i 左侧双出，335i 和 335d 左右各一根，M3 为两侧各两根。管口中心高度按普通版 306 mm、M3 297 mm 估算，内壁深 100 mm。E90 和 E92 M3 的原厂小尾翼计入 68 个三角面。

[WRX STI 与 WRX S4](Subaru-WRX-STI-VA/README.md#灯眉与前杠) 每侧两根尾管，管口中心距地 333 mm，外径 78 mm。八边形截面保留金属翻边与独立内腔，四根管及后围开孔净增 376 面。

三代三门 MINI 的尾管中心高度分别为 242、262、248 mm。每根尾管以八边形近似圆口，开孔、内衬和管壁共用同一组边界。GRS184 从 277 mm 调到 284 mm，Golf GTI 从 294 mm 调到 300 mm，保留开孔下沿。C6 的后围不再采样旧的排气纹理，A3 的尾管与拉花开关相互独立。

[R33 与 R34](skyline_coupe.py)在 Blender 中直接将左侧双管连到后围。按后视图估算，两车管口中心距地分别为 287、307 mm，外径均约 80 mm。八边形金属翻边与深 98 mm 的内壁共用顶点，无需再切割。

[787B](Mazda-787B/docs/body.py) 的单管从右侧裙排出。八边形隔热板包围开口，管口中心距地 210 mm，内壁向车内延伸 87 mm。原车壳已留孔，跳过通用后围切割。

[Swift 车壳脚本](swift/body.py)将八边形管口和后围连在一起，内腔深 101 mm。按实车照估算，XS 右侧单管直径 62 mm，中心离地 252 mm，偏右 350 mm。Sport 两管直径 92 mm，中心离地 251 mm，左右各偏 422 mm。

[后两代五门 Sport](swift/sport.py)同样在后围上开孔。根据后视尺寸图和斜照估算，ZC32S 管口外径 94 mm、离地 330 mm、左右偏 433 mm，ZC33S 外径 104 mm、离地 345 mm、左右偏 524 mm。

[Chaser Tourer V JZX100](Toyota-Chaser-JZX100/checks/model-revision.png) 的单管从右后杠下方伸出。按 [Japanese Classics 6891](https://www.japaneseclassics.com/vehicle/2000-toyota-chaser-tourer-v/) 的低机位正后照和 [BF74927](https://www.beforward.jp/toyota/chaser/bf74927/id/69018/) 的右后斜照估算管口中心为 (−540, 253, −2415) mm。八边形口沿宽 86 mm、高 62 mm，内腔底距外口 98 mm。[车壳脚本](Toyota-Chaser-JZX100/model.py)直接把管根焊到下围内衬，跳过通用切割。

## 更新开孔

修改车壳三角面、尾管位置或尺寸后，在项目根目录执行 `python3 reference/blueprints/exhausts/cut.py`。需要 Node 22.15 以上、Shapely 2.1 以上和 GEOS 3.10 以上。[源面提取脚本](exhausts/source.mjs)跳过已有开孔数据，读取原始面。[切割脚本](exhausts/cut.py)对每个受影响的三角面做差集和约束三角剖分，将折线交点和切割后的索引写入各车型目录内的 `exhaust-cuts*.json`，同步生成文件索引 [exhaust-cuts.mjs](../../src/js/simulation/vehicle-dynamics/exhaust-cuts.mjs)。游戏装配时复用已有顶点，保留其余面的位置与材质。执行 `node --test tests/vehicle-dimensions.test.mjs` 检查接缝、口沿和管腔深度。

## 原厂装配面数

含原厂尾翼，不含车轮和驾驶员。车型文档中的历史导出面数可能早于这次开孔。

车型 | 游戏编号 | 布局 | 车身三角面
---|---|---|---:
马自达 RX-8 标准版（SE3P，2003 5MT） | `rx8base` | 双边双出 | 1336
马自达 RX-8 Type E（SE3P，2003 4AT） | `rx8e` | 双边双出 | 1336
马自达 RX-8 Type S（SE3P，2003 6MT） | `rx8` | 双边双出 | 1336
马自达 RX-8 Mazdaspeed Version II（SE3P，2004 6MT） | `rx8ms` | 双边双出 | 1378
马自达 RX-8 Type E（SE3P，2006 6AT） | `rx8e06` | 双边双出 | 1336
马自达 RX-8 转子 40 周年（SE3P，2007 6MT） | `rx840mt` | 双边双出 | 1336
马自达 RX-8 转子 40 周年（SE3P，2007 6AT） | `rx840at` | 双边双出 | 1336
马自达 RX-8 标准版（SE3P，2008 5MT） | `rx8base08` | 双边双出 | 1254
马自达 RX-8 Type E（SE3P，2008 6AT） | `rx8e08` | 双边双出 | 1254
马自达 RX-8 Type S（SE3P，2008 6MT） | `rx8s08` | 双边双出 | 1254
马自达 RX-8 Type RS（SE3P，2008 6MT） | `rx8rs` | 双边双出 | 1324
马自达 RX-8 SPIRIT R（SE3P，2011 6MT） | `rx8spirit` | 双边双出 | 1324
马自达 RX-8 SPIRIT R（SE3P，2011 6AT） | `rx8spiritat` | 双边双出 | 1254
马自达 787B（1991） | `787b` | [右侧单出](Mazda-787B/checks/model-details.png) | 1678
丰田 Chaser Tourer V（JZX100，1998 5MT） | `tour01` | [右侧单出](Toyota-Chaser-JZX100/checks/model-overlay.html#jc-rear) | 800
丰田 Crown Athlete G Package（GRS184，2005） | `grs184` | 双边双出 | 735
丰田 Crown Majesta C-type（UZS186，2004） | `majesta04` | 双边双出 | 703
铃木 Swift 1.5 XS（2004） | `city13` | [右侧单出](Suzuki-Swift-ZC21S/checks/model-details.png) | 1282
铃木 Swift Sport（2005） | `zc31s` | [双边双出](Suzuki-Swift-ZC31S/checks/model-details.png) | 1406
铃木 Swift Sport（2011） | `zc32s` | [双边双出](Suzuki-Swift-ZC32S/checks/model-details.png) | 1466
铃木 Swift Sport（2017） | `zc33s` | [双边双出](Suzuki-Swift-ZC33S/checks/model-details.png) | 1478
丰田 GR Yaris Circuit Pack（2020） | `gryaris` | 双边双出 | 744
本田 CR-X SiR（EF8，1989） | `ef8` | [左侧双出](Honda-CR-X-EF8/checks/model-quarters.png) | 600
本田 Civic SiR（EF9，1989） | `ef9` | [左侧双出](Honda-Civic-EF9/checks/model-quarters.png) | 594
本田思域 Type R（EP3 前期，2001） | `ep3` | 右侧双出 | 600
本田思域 Type R（EP3 后期，2004） | `ep3fl` | 右侧双出 | 600
本田思域 Type R（FD2，2007） | `fd2` | 右侧单出 | 626
本田思域 Type R（FL5，2022） | `fl5` | [中置三出，十二边管身与扩散器共边](Honda-Civic-FL5/README.md#灯沿与中置三出) | 1381
宝马 M3 双门（E46，2004） | `e46m3` | 双边四出 | 1148
宝马 M3 敞篷（E46，2004） | `e46m3cab` | 双边四出 | 1210
宝马 535d（E60 LCI，2007） | `e60535d` | 左侧双出 | 1256
宝马 M5（E60 LCI，2007） | `e60m5` | 双边四出 | 1408
宝马 120i（E87 LCI，2007） | `e87120i` | 左侧单出 | 604
宝马 335i M Sport（E90，2007） | `e90` | 双边双出 | 978
宝马 323i M Sport（E90，2007） | `e90323` | 左侧双出 | 966
宝马 M3 三厢（E90，2009） | `e90m3` | 双边四出 | 1362
宝马 325i 旅行版（E91，2008） | `e91325i` | 左侧双出 | 1036
宝马 330i 旅行版 后期（E91，2009） | `e91330i` | 左侧双出 | 1200
宝马 335i 旅行版（E91，2008） | `e91335i` | 双边双出 | 1028
宝马 325i 双门（E92，2008） | `e92325i` | 左侧双出 | 1260
宝马 330i 双门 后期（E92，2010） | `e92330i` | 左侧双出 | 1268
宝马 335i 双门（E92，2008） | `e92335i` | 双边双出 | 1252
宝马 335d 双门（E92，2008） | `e92335d` | 双边双出 | 1252
宝马 M3 双门（E92，2008） | `e92m3` | 双边四出 | 1376
宝马 325i 敞篷（E93，2008） | `e93325i` | 左侧双出 | 1438
宝马 330i 敞篷 后期（E93，2010） | `e93330i` | 左侧双出 | 1442
宝马 335i 敞篷（E93，2008） | `e93335i` | 双边双出 | 1430
宝马 M3 敞篷（E93，2008） | `e93m3` | 双边四出 | 1498
宝马 M3 Competition（G80，2021） | `m3g80` | 双边四出 | 928
宝马 X7 xDrive30d（G07，2019） | `x7g07` | 双边双出 | 660
日产 Skyline GT-R（R32，1989） | `r32` | 左侧双出 | 1298
日产 Skyline GT-R（R33，1995） | `sport95` | 左侧双出 | 1498
日产 Skyline GT-R V·spec（R34，1999） | `r34` | 左侧双出 | 1494
日产 GT-R（R35，2008） | `r35` | 双边四出 | 1492
三菱 Lancer Evolution III GSR（CE9A，1995） | `evo3` | 左侧双出 | 738
三菱 Lancer Evolution V GSR（CP9A，1998） | `evo5` | 左侧单出 | 826
三菱 Lancer Evolution VI GSR（CP9A，1999） | `evo6` | 左侧单出 | 866
道奇 Viper GTS（VX I，2013） | `vipervx` | 左右侧出 | 696
法拉利 458 Italia（2009） | `f458italia` | 中置三出 | 816
法拉利 458 Speciale（2013） | `f458speciale` | 双边双出 | 752
保时捷 Cayman S（987，2006） | `cayman987` | 中置双出 | 718
保时捷 Cayman 2.7（987，2007） | `cayman98727` | 中置单出 | 590
福特 福克斯 RS（Mk3，2016） | `focusrs` | 双边双出 | 708
MINI Countryman JCW ALL4（F60，2019） | `f60jcw` | 双边双出 | 1490
雪佛兰 Corvette C6 Z06（2006） | `c6z06` | 中置四出 | 916
奥迪 SQ7 TDI（4M，2017） | `sq7` | 双边四出 | 868
奥迪 A3 Sportback 拉力版（2024） | `a3rally` | 中置单出 | 742
大众 Golf GTI（Mk7，2013） | `gti7` | 双边双出 | 754
大众 Golf R（Mk7，2014） | `golf7r` | 双边四出 | 984
斯巴鲁翼豹 WRX（GC8，1999） | `gc8wrx` | 左侧双出 | 1498
斯巴鲁翼豹 WRX STi Version VI（GC8，1999） | `gc8sti` | 左侧单出 | 1494
斯巴鲁翼豹 WRX Type R STi Version VI（GC8 双门，1999） | `gc8r` | 左侧单出 | 1486
斯巴鲁 WRX STI Type S（VAB，2014） | `wrxsti` | 双边四出 | 1500
斯巴鲁 WRX S4 2.0GT-S（VAG，2014） | `wrx` | 双边四出 | 1460
本田 Accord Euro-R（CL7，2006） | `cl7` | 双边双出 | 740
MINI Cooper S（R53，2004） | `r53` | 中置双出 | 1200
MINI John Cooper Works（R53，2006） | `r53jcw` | 中置双出 | 1200
MINI Cooper S（R56，2010） | `r56` | 中置双出 | 1228
MINI John Cooper Works（R56，2010） | `r56jcw` | 中置双出 | 1384
MINI Cooper S（F56，2014） | `f56` | 中置双出 | 1214
MINI John Cooper Works（F56，2015） | `f56jcw` | 中置双出 | 1332
宝马 X6 M Competition（F96 LCI，2023） | `x6mf96` | 双边四出 | 1004
