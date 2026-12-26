# Mazda MX-5 NC1 RS · 2005

游戏编号 `nc1` · NCEC 前期 · 日规双门软顶 · 右舵开篷 · 2.0 LF-VE · 6MT

[三款同步绕车](../Mazda-MX-5-NC1/checks/model-compare.html) · [年款对照](checks/model-generations.png) · [Blender 场景](docs/NC1.blend) · [游戏四视叠图](checks/model-overlay.png) · [风挡放大](checks/model-windscreen.png) · [机盖修正](checks/model-bonnet.png) · [后轮拱修正](checks/model-rear-quarter.png) · [车流对照](checks/model-traffic.png) · [修前修后](checks/model-before-after.png)

短车鼻保留椭圆中网、独立下进气缝和圆形雾灯窝。前灯靠中网一端较圆，车门下沿直接收向门槛，尾灯外端收圆。

## 尺寸与轮组依据

[马自达发布资料](https://newsroom.mazda.com/ja/publicity/release/2005/200508/050825.html) · [日规 RS 详细参数](https://www.goo-net.com/catalog/MAZDA/ROADSTER/10029342/) · [同配置目录](https://gazoo.com/catalog/maker/MAZDA/ROADSTER/200508/10029342/)

长 × 宽 × 高（mm） | 轴距（mm） | 前后悬（mm） | 前后轮距（mm） | 轮胎 | 轮辋
--- | --- | --- | --- | --- | ---
3995×1720×1245 | 2330 | 780 / 885 | 1490 / 1495 | 205/45 R17 · 205/45 R17 | 7J / 7J

1100 kg，170 PS / 6700 rpm，189 N·m / 5000 rpm，六挡 0.832，主减速比 4.100。原厂轮面为银色窄十辐。后悬取[同车身型式资料及定标记录](../Mazda-MX-5-NC1/docs/README.md)。

## 线稿与标定

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

采用 [Mazda MX-5 30 周年资料](https://www.automobiles-japonaises.com/Mazda/MX-5/References/2019_Mazda_MX-5_30th_PressKit.pdf#page=51)（[完整 PDF](source-mazda-30th.pdf) 第 51 页，印刷页 50）上半页的软顶版。正、后、俯为开篷，侧视的闭篷顶布只用于辨认车身，风挡最高处按日规尺寸确定。下半页 RHT 没有混用。

- 侧视轮心 x = 462.5 / 1741.5，地面 y = 729。轴距 1279 px，车长约 2192 px，折合约 3993 mm。
- 正视中线 x = 564，地面 y = 721，车宽 952 px。后视分别为 564、725、958 px。镜体半宽约 964 / 961 mm，镜面未折起。后视天线单独突出，避开天线后对照风挡两角。
- 俯视杠端 x = 31.5 / 2219.5，中线 y = 572.5。按车长等比定标后，后轴附近的线稿半宽约 878 mm。保留该读数，实体车宽按 1720 mm 控制。

[另一份英规手册](source-mx5-uk-2009.pdf)的第 19 页（印刷页 36）虽标 2009 年 2 月，仍画前期短车鼻。其[开篷侧视](auxiliary/side-open-uk.png)轮心约 x = 309 / 1241，杠端约 33 / 1563。按轴距换算仅约 3830 mm，与标注的 3995 mm 相差过大。此图单列待核，不参与标定或验收。[原网页](https://autocatalogarchive.com/wp-content/uploads/2017/04/Mazda-MX-5-2009-UK.pdf#page=19)。

[旧版 GIF](source-nc-2006.gif) 来自 [GetOutlines 2006](https://getoutlines.com/blueprints/3214/2006-mazda-mx-5-miata-cabriolet-blueprints)，只供查阅旧版对照。

PDF 页面按[统一比例裁切](../Mazda-MX-5-NC1/docs/drawings.py)，保留原朝向与纵横比。像素坐标从左上角起算。正后视左右轮胎接地齐平，中线穿过格栅或牌照中心，未见明显汇聚。侧视和实车每侧可辨一只门把手，门后接后翼子板，无独立后门或固定 B 柱。

## 实车取点

- [日规前斜](photos/front-three-quarter.jpg)和[闭篷后斜](photos/rear-three-quarter.jpg)来自 CarSensor 的[前图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F003_M001_1_L.jpg)和[后图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F003_M001_2_L.jpg)，用于灯罩与翼子板交界。
- [2005 年发布照](photos/front-launch-2005.jpg)来自[马自达日本](https://newsroom.mazda.com/ja/publicity/release/2005/200508/0825.jpg)。核对雾灯窝及短前悬。
- [低机位前斜](photos/front-low-road.jpg)与[开篷后斜](photos/rear-open-rs.jpg)取自[30 周年资料第 19 页](https://www.automobiles-japonaises.com/Mazda/MX-5/References/2019_Mazda_MX-5_30th_PressKit.pdf#page=19)。后斜原图分辨率较低，灯角以线稿为准。
- [座舱细节](photos/cockpit-us-2011.jpg)借用[马自达美国 2011 年软顶版](https://news.mazdausa.com/download/2011-MAZDA-MX-5-extdetail_01Hi.jpg)，核对防滚架银色前面、座椅和折叠软顶相对位置，保留日规右舵。

## 装配验收

- [建模叠图](checks/model-blender-overlay.png)与游戏实装的[正面](checks/model-front.png)、[侧面](checks/model-side.png)、[后面](checks/model-rear.png)、[俯视](checks/model-top.png)使用相同标定。[两侧半宽](docs/sections.csv)共 36 个截面，两侧最大半宽差约 20.5 mm，位于后轴前方 265 mm。
- [实车与半透明叠图](checks/model-photos.png)共 4 组机位。闭篷后斜只比较腰线以下，开篷照未覆盖另一侧的后上方。另见[灯角与包围放大图](checks/model-detail.png)、[高低机位](checks/model-angles.png)及[移动主光](checks/model-light.png)。
- 软顶收起时实装 595 个车身三角面，含镂空防滚架和独立高位刹车灯。旧车身 546 面。修前修后使用同车漆、机位和光照，橙线为旧轮廓。原厂车高下，按可选轮组最大宽度、半径和转向范围检查，前轮最小余量约 23.7 mm，后轮约 33.1 mm。降低 40 mm 后前后轮各约 13.8 mm。

[共用建模脚本与复核步骤](../Mazda-MX-5-NC1/docs/README.md) · [车型索引](../README.md) · [设计规范](../../车辆设计规范.md)

## 灯位与开篷叠图

[同代 NC 外观](https://www.carsensor.net/catalog/mazda/roadster/F003/)用于核对上挑灯角与胶囊形尾灯。三期共用风挡、座舱和门肩。前灯按离地 600、640、675、700 mm，尾灯按 655、720、760 mm 核对正侧视同高截面。两侧灯沿从 0° 到 90° 各查七个方向。

合图中的旧线稿仅供回看修前造型，现行标定见本页原厂图。

旧版合图中，侧视前后轮心横坐标约为 127.5 / 491.5 px，正、后视不含镜车宽约为 269 / 270 px。

[前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)
