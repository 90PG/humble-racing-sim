# Mazda MX-5 ND1 1.5 S · 2015 日规

游戏编号 `nd115`，双门软顶、右舵、六速手动、后驱，后桥开放式。长宽高 3915 × 1735 × 1235 mm，轴距 2310 mm，前后轮距 1495 / 1505 mm，四轮 195/50 R16，轮辋 6.5J。原厂 131 PS / 7000 rpm，150 N·m / 4800 rpm，整备质量 990 kg。

[规格来源](https://www.mobi-navi.com/pdf/201505_mazda_roadster.pdf#page=1) · [本地副本](docs/jp-2015.pdf#page=1) · [八个版本对照与建模方法](../Mazda-MX-5-ND/README.md) · [返回车型索引](../README.md)

2015 年 5 月上市资料第 1 页及[日规 S 目录](https://toyota.jp/ucar/catalog/brand-MAZDA/car-ROADSTER/201505/10097414/)。基础版不配限滑差速器。 游戏原厂设定在柏油路上从静止到 100 km/h 约需 8.49 秒。

## 对齐与实车

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

前、侧、后视取自[2015 年软顶三视图](https://drawingdatabase.com/mazda-mx-5-2015/)的[原图](source-nd-2015.gif)，与 [2016 英规手册第 18 页](https://autocatalogarchive.com/wp-content/uploads/2017/04/Mazda-MX-5-2016-UK.pdf#page=18)交叉核对。俯视取自[Mazda 救援图第 1 页](https://media-assets.mazda.eu/raw/upload/mazdaat/globalassets/mmd-local-pages/rettungskarten/mx-5/mazda-mx-5_nd.pdf#page=1)的[原始文件](source-mazda-rescue-2015.pdf)。共用软顶双门外廓、灯罩外缘、玻璃与轮拱位置，按各期实车区分前围。

原图按像素裁切，保持长宽比和方向。表中原点为正后视中线落地点、侧视两轴中点落地点或俯视两轴中点。PDF 坐标为从左上角量取的点。

| 视角 | 裁切左上 | 分图宽 × 高 px | 分图原点 px | 统一比例 |
| --- | --- | --- | --- | --- |
| 正 | 235,115 | 579 × 382 | 291.5,364 | 车身 468 px / 1735 mm |
| 后 | 2160,108 | 580 × 387 | 287.5,371 | 车身 468 px / 1735 mm |
| 侧 | 918,90 | 1132 × 408 | 560.5,389 | 轮心 249、872，相距 623 px / 2310 mm |
| 俯 | 72,167 至 524,391 | 1808 × 896 | 881.135,449.096 | 车长 1719.236 px / 3915 mm |

车头朝左，俯视用前悬 755 mm、后悬 850 mm 对齐。侧面每边一个开口，正后视车轮接地点齐平，镜体按单独的外伸量检查。风挡上沿按本车手册的 1235 mm 装配。

[前斜照](photos/nd1-front.jpg) · [后斜照](photos/nd1-rear.jpg)。[Carsensor 2015 日规软顶前视](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F004_M001_1_L.jpg)与[后视](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F004_M001_2_L.jpg)用于开篷姿态、风挡、灯角与前后杠。轮面与动力按各自市场登记。

## 装配

[Blender 工程](docs/nd12.blend)使用[共用脚本](../Mazda-MX-5-ND/docs/model.py)绘制机盖、轮拱、双座舱、风挡和尾灯。前期保险杠保留两侧较宽的灯窝。日规 S 按手册在装配时上移车身 5 mm。按米建模，以毫米导出到[游戏网格](../../../src/js/simulation/vehicle-dynamics/nd-mesh.mjs)，游戏实装 **500 面**，不含驾驶员和车轮。仅风挡平滑，其余为平面折角。

[本车实装四视叠图](checks/model-overlay.png) · [轮廓截面](docs/sections.csv) · [灯角](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [同版车壳旋光](checks/model-light.png) · [实车对照](checks/model-photos.png) · [同机位局部](checks/model-photo-details.png)
