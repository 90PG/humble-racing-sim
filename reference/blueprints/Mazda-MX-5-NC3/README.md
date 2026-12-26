# Mazda MX-5 NC3 RS · 2014

游戏编号 `nc` · NCEC 后期 · 日规双门软顶 · 右舵开篷 · 2.0 LF-VE · 6MT

[三款同步绕车](../Mazda-MX-5-NC1/checks/model-compare.html) · [年款对照](checks/model-generations.png) · [Blender 场景](docs/NC3.blend) · [游戏四视叠图](checks/model-overlay.png) · [风挡放大](checks/model-windscreen.png) · [机盖修正](checks/model-bonnet.png) · [后轮拱修正](checks/model-rear-quarter.png) · [车流对照](checks/model-traffic.png) · [修前修后](checks/model-before-after.png)

游戏保留原编号 `nc`，既有存档继续对应 2014 年款。2012 年 7 月改款后，前灯延用中期外沿。重做五边形中网、上部横梁、短侧孔和两段下唇。尾灯、侧裙和后围沿用中期的主要折线。

## 尺寸与轮组依据

[马自达发布资料](https://newsroom.mazda.com/ja/publicity/release/2012/201207/120705a.html) · [日规 RS 详细参数](https://www.goo-net.com/catalog/MAZDA/ROADSTER/10086059/) · [同配置目录](https://gazoo.com/catalog/maker/MAZDA/ROADSTER/200508/10086059/)

长 × 宽 × 高（mm） | 轴距（mm） | 前后悬（mm） | 前后轮距（mm） | 轮胎 | 轮辋
--- | --- | --- | --- | --- | ---
4020×1720×1245 | 2330 | 805 / 885 | 1490 / 1495 | 205/45 R17 · 205/45 R17 | 7J / 7J

1120 kg，170 PS / 7000 rpm，189 N·m / 5000 rpm，六挡 0.787，主减速比 4.100。原厂轮面为枪灰色立体十辐。后悬取[同车身型式资料及定标记录](../Mazda-MX-5-NC1/docs/README.md)。

## 线稿与标定

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

采用 [马自达日本 2013 年 5 月规格表](https://www2.mazda.co.jp/cars/roadster/contents/108_spec/pdf/spec.pdf#page=7)（[完整 PDF](source-roadster-jp-2013.pdf) 第 7 页）的软顶 RS 四视图，配置参见第 2 页。第 6 页为 RHT。四视图中闭篷顶布和后窗不加入开篷模型。

- 侧视轮心 x = 346.5 / 1261，地面 y = 515。轴距 914.5 px，车长约 1579 px，换算约 4023 mm。
- 正视中线 x = 401，地面 y = 515，车宽 672 px。后视分别为 397.5、515、675 px。镜体半宽约 962 / 958 mm，前后视翻转比较时排除天线。闭篷侧影仅用于风挡前缘和腰线以下。
- 俯视杠端 x = 25 / 1598，中线 y = 401。按 4020 mm 校准，分别跟踪灯角、前杠、车肩及后翼子板。

另以 [NC1 开篷俯视](top-open-nc1.png) 核对风挡、座舱开口、防滚架与软顶收纳位置，见[开篷叠图](checks/model-top-open.png)。该图取自[马自达 30 周年资料](source-mazda-30th.pdf)的 [PDF 第 51 页](https://www.automobiles-japonaises.com/Mazda/MX-5/References/2019_Mazda_MX-5_30th_PressKit.pdf#page=51)，沿用其 3995 mm 定标，仅取共用座舱。

[旧版 GIF](source-nc-2014.gif) 来自 [GetOutlines 2014](https://getoutlines.com/blueprints/26886/2014-mazda-mx-5-roadster-blueprints)，缺少俯视，仅供回看旧版。

PDF 页面按[统一比例裁切](../Mazda-MX-5-NC1/docs/drawings.py)，保留原朝向与纵横比。像素坐标从左上角起算。正后视左右轮胎接地齐平，中线穿过格栅或牌照中心，未见明显汇聚。侧视和实车每侧可辨一只门把手，门后接后翼子板，无独立后门或固定 B 柱。

## 实车取点

- [日规前斜](photos/front-three-quarter.jpg)和[开篷后斜](photos/rear-three-quarter.jpg)来自 CarSensor 的[前图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F003_M006_1_L.jpg)和[后图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F003_M006_2_L.jpg)，用于灯罩与翼子板交界。
- [2012 年发布照](photos/front-launch-2012.jpg)取自[30 周年资料第 22 页](https://www.automobiles-japonaises.com/Mazda/MX-5/References/2019_Mazda_MX-5_30th_PressKit.pdf#page=22)。核对横梁厚度、格栅下沿与侧孔。
- [美规 Club 前斜](photos/front-club-us-2013.jpg)和[低机位后斜](photos/rear-low-club-us-2013.jpg)来自马自达美国的[前视](https://news.mazdausa.com/download/2013-MX-5-43-2.jpg)和[后视](https://news.mazdausa.com/download/2013-MX-5-52-1.jpg)。只取钣金与灯角，忽略黑镜壳、贴条、附加唇边和车牌。
- [座舱细节](photos/cockpit-us-2011.jpg)借用[马自达美国 2011 年软顶版](https://news.mazdausa.com/download/2011-MAZDA-MX-5-extdetail_01Hi.jpg)，核对防滚架银色前面、座椅和折叠软顶相对位置，保留日规右舵。

## 装配验收

- [建模叠图](checks/model-blender-overlay.png)与游戏实装的[正面](checks/model-front.png)、[侧面](checks/model-side.png)、[后面](checks/model-rear.png)、[俯视](checks/model-top.png)使用相同标定。[两侧半宽](docs/sections.csv)共 37 个截面，两侧最大半宽差约 13.3 mm，位于后轴后方 435 mm。
- [实车与半透明叠图](checks/model-photos.png)共 5 组机位。实车集中在左前、左后，右侧及高机位主要按线稿和对称车身核对。另见[灯角与包围放大图](checks/model-detail.png)、[高低机位](checks/model-angles.png)及[移动主光](checks/model-light.png)。
- 软顶收起时实装 597 个车身三角面，含镂空防滚架和独立高位刹车灯。旧车身 546 面。修前修后使用同车漆、机位和光照，橙线为旧轮廓。原厂车高下，按可选轮组最大宽度、半径和转向范围检查，前轮最小余量约 23.3 mm，后轮约 33.1 mm。降低 40 mm 后前后轮各约 13.8 mm。

[共用建模脚本与复核步骤](../Mazda-MX-5-NC1/docs/README.md) · [车型索引](../README.md) · [设计规范](../../车辆设计规范.md)

## 灯位与开篷叠图

灯罩按[三期共用截面](../Mazda-MX-5-NC1/README.md#灯位与开篷叠图)复核。

合图中的旧线稿仅供回看修前造型，现行标定见本页原厂图。

旧版合图中，侧视前后轮心横坐标约为 164.5 / 595.5 px，正、后视不含镜车宽约为 317 / 318 px。

[前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)
