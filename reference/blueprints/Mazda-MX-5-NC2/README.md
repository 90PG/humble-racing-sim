# Mazda MX-5 NC2 RS · 2009

游戏编号 `nc2` · NCEC 中期 · 日规双门软顶 · 右舵开篷 · 2.0 LF-VE · 6MT

[三款同步绕车](../Mazda-MX-5-NC1/checks/model-compare.html) · [年款对照](checks/model-generations.png) · [Blender 场景](docs/NC2.blend) · [游戏四视叠图](checks/model-overlay.png) · [风挡放大](checks/model-windscreen.png) · [机盖修正](checks/model-bonnet.png) · [后轮拱修正](checks/model-rear-quarter.png) · [车流对照](checks/model-traffic.png)

2008 年 12 月在日本发布的中期款，游戏按 2009 年标记。前悬加长 25 mm，灯罩内角变尖，中网两角上扬。侧进气口上宽下窄，向外挑至灯下。门板下方增加外扩侧裙，后杠下部改用深色。

## 尺寸与轮组依据

[马自达发布资料](https://newsroom.mazda.com/ja/publicity/release/2008/200812/081209a.html) · [日规 RS 详细参数](https://www.goo-net.com/catalog/MAZDA/ROADSTER/10052482/) · [同配置目录](https://gazoo.com/catalog/maker/MAZDA/ROADSTER/200508/10052482/)

长 × 宽 × 高（mm） | 轴距（mm） | 前后悬（mm） | 前后轮距（mm） | 轮胎 | 轮辋
--- | --- | --- | --- | --- | ---
4020×1720×1245 | 2330 | 805 / 885 | 1490 / 1495 | 205/45 R17 · 205/45 R17 | 7J / 7J

1120 kg，170 PS / 7000 rpm，189 N·m / 5000 rpm，六挡 0.787，主减速比 4.100。原厂轮面为银色立体十辐。后悬取[同车身型式资料及定标记录](../Mazda-MX-5-NC1/docs/README.md)。

## 线稿与标定

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

正、侧、后视采用 [2011 年 5 月英规软顶手册](https://xr793.com/wp-content/uploads/2022/10/2011-Mazda-MX-5-UK.pdf#page=15)（[完整 PDF](source-mx5-uk-2011.pdf) 第 15 页，印刷页 28）的开篷三视图。按日规 RS 校准轮距、尺寸和轮组。同期电动硬顶版、英规车牌及饰件不作取点依据。

- 侧视轮心 x = 346.5 / 1276.5，地面 y = 534。轴距 930 px，两杠相距约 1607 px，换算约 4026 mm。
- 正视中线 x = 417.5，地面 y = 518，车宽 676 px。后视分别为 408.5、518、680 px。镜体半宽约 959 / 954 mm。后视图简化了风挡外框，在离地 1020 mm 处单侧比正视少约 65 mm。后视用于尾部，风挡以正、侧视和同代开篷俯视交叉核对。
- 尚无可靠的中期软顶全车俯视原图。借用[日规 NC3 软顶 RS 俯视图](top.png)，取自[马自达日本 2013 年 5 月规格表](https://www2.mazda.co.jp/cars/roadster/contents/108_spec/pdf/spec.pdf#page=7)（[完整 PDF](source-roadster-jp-2013.pdf) 第 7 页）。两车长宽及轴距相同，按杠端 x = 25 / 1598、中线 y = 401 复核翼子板、门肩与后围。前杠开口和侧孔用中期正、侧视及实车另定，俯视前角是同车身近似值。

另以 [NC1 开篷俯视](top-open-nc1.png) 核对风挡、座舱开口、防滚架与软顶收纳位置，见[开篷叠图](checks/model-top-open.png)。该图取自[马自达 30 周年资料](source-mazda-30th.pdf)的 [PDF 第 51 页](https://www.automobiles-japonaises.com/Mazda/MX-5/References/2019_Mazda_MX-5_30th_PressKit.pdf#page=51)，沿用其 3995 mm 定标，仅取共用座舱。

PDF 页面按[统一比例裁切](../Mazda-MX-5-NC1/docs/drawings.py)，保留原朝向与纵横比。像素坐标从左上角起算。正后视左右轮胎接地齐平，中线穿过格栅或牌照中心，未见明显汇聚。侧视和实车每侧可辨一只门把手，门后接后翼子板，无独立后门或固定 B 柱。

## 实车取点

- [日规前斜](photos/front-three-quarter.jpg)和[开篷后斜](photos/rear-three-quarter.jpg)来自 CarSensor 的[前图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F003_M003_1_L.jpg)和[后图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F003_M003_2_L.jpg)，用于灯罩与翼子板交界。
- [2008 年末发布照](photos/front-launch-2008.jpg)取自[30 周年资料第 22 页](https://www.automobiles-japonaises.com/Mazda/MX-5/References/2019_Mazda_MX-5_30th_PressKit.pdf#page=22)。核对中网笑口、前灯内角和侧裙。
- [右前斜](photos/front-right-us-2011.jpg)与[高机位前斜](photos/front-high-us-2011.jpg)来自马自达美国的[右前图](https://news.mazdausa.com/download/2011-MAZDA-MX-5-frnt_03Hi.jpg)和[高机位图](https://news.mazdausa.com/download/2011-MAZDA-MX-5-frnt_06Hi.jpg)。只取软顶版车身，忽略左舵、侧标志灯和轮面差异。
- [座舱细节](photos/cockpit-us-2011.jpg)借用[马自达美国 2011 年软顶版](https://news.mazdausa.com/download/2011-MAZDA-MX-5-extdetail_01Hi.jpg)，核对防滚架银色前面、座椅和折叠软顶相对位置，保留日规右舵。

## 装配验收

- [建模叠图](checks/model-blender-overlay.png)与游戏实装的[正面](checks/model-front.png)、[侧面](checks/model-side.png)、[后面](checks/model-rear.png)、[俯视](checks/model-top.png)使用相同标定。[两侧半宽](docs/sections.csv)共 37 个截面，相对借用俯视图的最大半宽差约 13.3 mm，位于后轴后方 435 mm。
- [实车与半透明叠图](checks/model-photos.png)共 5 组机位。两张黄色前斜构图相近，另有美规右前及高机位。没有独立的日规后上方照片。另见[灯角与包围放大图](checks/model-detail.png)、[高低机位](checks/model-angles.png)及[移动主光](checks/model-light.png)。
- 软顶收起时实装 593 个车身三角面，含镂空防滚架和独立高位刹车灯。新增可选年款。全车没有旧版，局部对照保留本次建模中调整机盖和后翼子板前的形状。原厂车高下，按可选轮组最大宽度、半径和转向范围检查，前轮最小余量约 23.0 mm，后轮约 33.1 mm。降低 40 mm 后前后轮各约 13.8 mm。

[共用建模脚本与复核步骤](../Mazda-MX-5-NC1/docs/README.md) · [车型索引](../README.md) · [设计规范](../../车辆设计规范.md)

## 灯位与开篷叠图

灯罩按[三期共用截面](../Mazda-MX-5-NC1/README.md#灯位与开篷叠图)复核。

本轮共用叠图没有 NC2，改款车鼻以本车侧视、正视和实拍为准。

[前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)
