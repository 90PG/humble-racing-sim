# Mazda MX-5 ND3 2.0 Spirit Racing 12R · 2025 日规

游戏编号 `nd12r`，软顶、右舵、六速手动、后驱。3915 × 1735 × 1245 mm，轴距 2310 mm，前后轮距 1495 / 1505 mm。205/45 R17，7J。1050 kg，PE-VP[RS-R]，147 kW（200 PS）/ 7200 rpm，215 N·m / 4700 rpm。模拟零百 6.34 秒。

[日规参数](docs/jp-2025-msr.pdf#page=2) · [实车仪表](docs/jp-2025-cat.pdf#page=47) · [全油门曲线](docs/jp-2026-tech-12r.pdf#page=3) · [八个版本对照与建模方法](../Mazda-MX-5-ND/README.md)

## 日规 12R

[2026 年马自达技报第 98 页图 3](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2026/giho_all2026.pdf#page=107)给出 12R 全负荷曲线。按红色扭矩线读数取整，按原厂表 1 固定 4700 rpm 的 215 N·m 和 7200 rpm 的 147 kW。保留 3500 rpm 附近的扭矩低谷。7200 rpm 以上及怠速为模拟延伸。[藤壶对照测试](https://www.fujitsubo.co.jp/products/detail/3123)原厂端峰值为 135.4 kW / 7190 rpm、200.9 N·m / 4890 rpm，测量口径不同，仅核对峰值区域。未按零百调整动力。

[原厂目录第 41–43 页](docs/jp-2025-cat.pdf#page=41)和[技报摘页](docs/jp-2026-tech-12r.pdf#page=7)说明铝合金塔顶拉杆、整车落地状态下的 1G 紧固及高精度四轮定位。两款均配专用 Bilstein 避震、Brembo、非对称 LSD 和 KPC。按[原厂车况规范](../../车辆设计规范.md#原厂车况与装配误差)，所有软顶 ND（含普通 MSR 和 12R）都采用设计定位，默认关闭衬套预扭和定位装配误差。12R 的精调工艺仅在[专项试验](../Mazda-MX-5-ND/README.md#悬挂装配)中模拟。减重 20 kg 计入刚体质量，单质量飞轮与节气门的综合响应按加油 18、收油 35 s⁻¹ 估算，未模拟独立飞轮惯量。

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

车头朝左，俯视用前悬 755 mm、后悬 850 mm 对齐。侧面每边一个开口，正后视车轮接地点齐平，镜体按单独的外伸量检查。风挡上沿按本车手册的 1245 mm 装配。

[前斜照](photos/nd3-front.jpg) · [后斜照](photos/nd3-rear.jpg)。[2024 英规手册](https://media-assets.mazda.eu/raw/upload/mazdauk/globalassets/uk/pdfs/fy159/p2/4.09.24/mx-5/mx-5-price-and-spec-sept-2024.pdf#page=21)第 21 页的白色开篷选装车用于核对改款格栅、灯角及后保险杠。附加下裙、尾翼和轮面不用于确定原厂尺寸。第 5 页核对[防滚架](photos/nd3-hoops.jpg)。[日规合篷前斜照](photos/nd3-front-closed.jpg)只用于前脸，见 [Carsensor](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F004_M009_1_L.jpg)。

## 装配

[Blender 工程](docs/nd.blend)使用[共用脚本](../Mazda-MX-5-ND/docs/model.py)绘制机盖、轮拱、双座舱、风挡和尾灯。改款保险杠收窄下方开口，保留格栅单侧雷达盖。12R 与普通 MSR 共用车壳，按手册上移 15 mm，使用带切削外圈的黑色六辐轮。按米建模，以毫米导出到[游戏网格](../../../src/js/simulation/vehicle-dynamics/nd-mesh.mjs)，游戏实装 **500 面**，不含驾驶员和车轮。仅风挡平滑，其余为平面折角。

[本车实装四视叠图](checks/model-overlay.png) · [轮廓截面](docs/sections.csv) · [灯角](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [同版车壳旋光](checks/model-light.png) · [实车对照](checks/model-photos.png) · [同机位局部](checks/model-photo-details.png)
