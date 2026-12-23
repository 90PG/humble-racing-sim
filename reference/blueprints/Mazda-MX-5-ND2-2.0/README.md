# Mazda MX-5 ND2 2.0 Limited · 2021 新西兰

游戏编号 `nd220`，双门软顶、右舵、六速手动、后驱，后桥LSD。长宽高 3915 × 1735 × 1230 mm，轴距 2310 mm，前后轮距 1495 / 1505 mm，四轮 205/45 R17，轮辋 7J。原厂 184 PS / 7000 rpm，205 N·m / 4000 rpm，整备质量 1058 kg。

[规格来源](https://www.blackwellsmazda.co.nz/i/MX_5_RF/Blackwells_Mazda_MX_5_Brochure_0121.pdf#page=10) · [本地副本](docs/nz-2021.pdf#page=10) · [八个版本对照与建模方法](../Mazda-MX-5-ND/README.md) · [返回车型索引](../README.md)

2021 年 1 月手册第 7、9–12 页。只取前一列的软顶 Roadster Limited，额定 135 kW，六速手动，原厂后桥带限滑。 游戏原厂设定在柏油路上从静止到 100 km/h 约需 6.51 秒。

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

车头朝左，俯视用前悬 755 mm、后悬 850 mm 对齐。侧面每边一个开口，正后视车轮接地点齐平，镜体按单独的外伸量检查。风挡上沿按本车手册的 1230 mm 装配。

[前斜照](photos/nd2-front.jpg) · [后斜照](photos/nd2-rear.jpg)。[2019 英规手册](https://autocatalogarchive.com/wp-content/uploads/2019/04/Mazda-MX-5-2019-UK.pdf#page=38)第 38、39 页的软顶选装车用于前后杠、翼子板和侧影。附加下裙、尾翼及选装轮面不计入原厂轮廓。另见第 11 页的[前灯](photos/nd2-head.jpg)和[尾灯](photos/nd2-tail.jpg)。

## 装配

[Blender 工程](docs/nd12.blend)使用[共用脚本](../Mazda-MX-5-ND/docs/model.py)绘制机盖、轮拱、双座舱、风挡和尾灯。前期保险杠保留两侧较宽的灯窝。2.0 按目录车高装配。按米建模，以毫米导出到[游戏网格](../../../src/js/simulation/vehicle-dynamics/nd-mesh.mjs)，游戏实装 **500 面**，不含驾驶员和车轮。仅风挡平滑，其余为平面折角。

[本车实装四视叠图](checks/model-overlay.png) · [轮廓截面](docs/sections.csv) · [灯角](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [同版车壳旋光](checks/model-light.png) · [实车对照](checks/model-photos.png) · [同机位局部](checks/model-photo-details.png)
