# 新西兰公交车与商用车建模参考

2026-12-19 复核。此次调整覆盖 `bus`、`campervan`、`logtruck`、`stocktruck`、`milktruck`。重建 FUSO Shogun 驾驶室，供两款牵引车与三款刚性货车复用，再分别制作原木架、通风畜栏和奶罐。

[房车和货车前后视图及两款公交涂装](checks/models.png)由游戏原始网格经 Chrome WebGL 渲染，包含玩家和 NPC 共用的车身、原装轮组及附件。测试另核对灯窗朝向、左侧车门、轮胎避让和 NPC 网格一致性。

本目录的照片均已打开检查内容。照片版权属于原作者、车辆运营商或所列网站，仅收录作建模研究参考。尚未取得重新分发授权，不能据此声明照片已获商用许可。照片、厂商图及本目录资料不作为游戏运行资源，不应随游戏发布。

## 公交车

[Enviro200 四视图与取点](../blueprints/Alexander-Dennis-Enviro200-11.5m/README.md) · [车队涂装规则](巴士运营方涂装.md) · [五地车队实车与颜色](liveries/README.md) · [游戏涂装](../blueprints/Alexander-Dennis-Enviro200-11.5m/checks/model-liveries.png)

采用 Alexander Dennis Enviro200 柴油两轴低地板公交的造型与 11.5 m 规格包络。Alexander Dennis 在 [2016 年全球业务报告](https://www.alexander-dennis.com/alexander-dennis-grows-its-global-footprint/)中明确记载，新西兰已有 400 辆两轴 Enviro200。由此确认该系列在新西兰的代表性。

数值采用[厂商现行柴油车型页](https://www.alexander-dennis.com/buses/enviro200/)和[厂商规格书](https://www.alexander-dennis.com/site-content/uploads/2026/10/Alexander-Dennis-Enviro200-2026-11.pdf)。长 11500 mm，宽 2470 mm，高 2860 mm，轴距 6500 mm，前悬 2500 mm，轮胎 245/70R19.5。该规格书的标称长度、轴距及四舍五入后的前后悬并不能完全相加，因此模型保留标称长度与轴距，将后悬设为 2500 mm。前后轮距 2090 / 1800 mm 为建模估计。

| 本地照片 | 原始来源 | 用途与限制 |
| --- | --- | --- |
| [柴油公交车头](../blueprints/Alexander-Dennis-Enviro200-11.5m/photos/enviro200-diesel-front.webp) | [Alexander Dennis 原图](https://www.alexander-dennis.com/site-content/uploads/2024/08/Alexander-Dennis-Enviro200-demonstrator-2-scaled-1920x1200-c-default.webp) | 英国厂商示范车。校核大面积前风挡、上置目的地牌、黑色窗带、低位成组灯具及低地板比例。 |
| [Waiheke 实车](../blueprints/Alexander-Dennis-Enviro200-11.5m/photos/enviro200ev-waiheke.jpg) | [Alexander Dennis 原图](https://www.alexander-dennis.com/site-content/uploads/2023/06/BYD-ADL-Enviro200EV-for-Waiheke-Island-1-scaled-960x565-c-default.jpg)及[新西兰交付报道](https://www.alexander-dennis.com/alexander-dennis-delivers-electric-buses-to-aucklands-waiheke-island-and-renews-new-zealand-partnership/) | 确认新西兰城市公交的车身语言、窗带、左侧乘客入口和配色环境。图中为电动版，电池与动力规格不用于柴油模型。 |

模型的左右侧门窗布局属于新西兰式两轴城市公交的简化适配。没有将英国现行示范车或 Waiheke 电动版当作某辆惠灵顿柴油车的精确复刻。站牌、门宽、窗柱、空调和内饰位置均为照片辅助估计。

## 房车

[奔驰改装厂四视图与游戏网格对照](../blueprints/Mercedes-Benz-Sprinter-W906/README.md)

采用 Mercedes-Benz Sprinter W906 313 CDI 长轴高顶车身，结合新西兰常见租赁房车的侧窗与生活舱布局。

[2015 年澳洲 313 CDI 长轴高顶规格页](https://www.carsales.com.au/research/mercedes-benz/sprinter/2015/313cdi/b75887c9-259a-4f95-aeb9-3fde6a8f719b/)给出长 6961 mm，宽 1993 mm，高 2815 mm，轴距 4325 mm，轮距 1710 / 1716 mm，轮胎 235/65R16。原厂四视图标注后悬 1615 mm，前悬按总长推算为 1021 mm。房车设备、改装后质量和质心为模拟设定。

| 本地照片 | 原始来源 | 用途与限制 |
| --- | --- | --- |
| [W906 长轴高顶车头](../blueprints/Mercedes-Benz-Sprinter-W906/photos/sprinter-w906-lwb-front.jpg) | [Carsales 原图](https://carsales.pxcrush.net/car/cil/merc25hl.jpg?width=640) | W906 后期驾驶室与长轴高顶比例。保留原图水印。参考直立多边形大灯、三条横向格栅、倾斜短发动机盖及深色保险杠。 |
| [新西兰房车后侧](../blueprints/Mercedes-Benz-Sprinter-W906/photos/nz-deuce-conversion-rear.jpg) | [Mighty 原图](https://prod-thl-retail.xperience-sites.com/getmedia/b5c0a296-70f0-4854-8570-ae43a4bf70d7/Vehicle-Highlights-Images-1500-x-8703.jpg?height=490) | 实车为较新的 Sprinter 世代，只用于生活舱长方形侧窗、后双开门、深色下裙和竖向尾灯的布置参考。 |
| [新西兰房车左侧入口](../blueprints/Mercedes-Benz-Sprinter-W906/photos/nz-deuce-conversion-side.jpg) | [Mighty 原图](https://prod-thl-retail.xperience-sites.com/getmedia/8312eede-9b54-4057-a823-dee9d49d36d4/Deuce_NZ_Queenstown_Couple-at-doorway_1097.jpg?height=490) | 参考左侧滑门、后舱窗与车身饰条。不能用来标定 W906 前围。 |

[Mighty 新西兰 Deuce 车型页](https://www.mightycampers.com/nz/en/campervan-hire/2-berth-deuce)确认该租赁类别使用 Mercedes 房车，但同时声明车型、布局和照片只供示意。当前类别长 7.05–7.20 m，不能将这一范围直接视为 W906 313 CDI 的厂商尺寸。

## 三款刚性货车

[新西兰原厂技术图、驾驶室和两款牵引车差异](../blueprints/FUSO-Shogun-FV2440T-6x4/README.md)

采用 [FUSO 新西兰 Shogun 6×4](https://www.fuso.co.nz/range/shogun/shogun-6x4)中的 FV2440T 低顶驾驶室与长轴底盘。尺寸来自 [FV2440T 厂商规格书](https://www.fuso.co.nz/sites/default/files/2025-12/FUSO25_Shogun_FV2440T_FV84HT2FBA_6x4_6380mm_Spec%20Sheet_1.0.pdf)和[技术图](https://www.fuso.co.nz/sites/default/files/2025-12/FUSO25_Shogun_FV2440T_FV84HT2FBA_6x4_6380mm_Technical%20Drawing_1.0.pdf)。

共用底盘长 11320 mm，宽 2490 mm，轴距 6380 mm，前悬 1370 mm，后悬 3570 mm，前后轮距 2075 / 1865 mm，后桥间距 1320 mm，轮胎 275/70R22.5。驾驶室高度 3175 mm，底盘整备质量 7720 kg。此处后轮距按双胎组合中心计。

照片中的实车上装安装于不同的 Shogun 或 Volvo 底盘。模型采用同一 FV2440T 驾驶室家族以复用几何，上装属于符合新西兰用途的建模设计，没有声称这些组合由厂商按照片原样生产。

| 本地照片 | 原始来源 | 已检查的造型特征与适用范围 |
| --- | --- | --- |
| [JWI 原木车](../blueprints/FUSO-Shogun-FV2440T-6x4/photos/shogun-jwi-logger.jpg) | [FUSO 原图](https://www.fuso.co.nz/sites/default/files/2020-03/FUSO20_Shogun_FS3146_JWI_Logger_HR_14_641x409.jpg)及[JWI 报道](https://www.fuso.co.nz/news/shogun-logger-cut-above-0) | 新西兰 Te Awamutu 的 FS3146 8×4。参考驾驶室后方高网格护架、成对细长银色立柱、横向承托和深色底架。模型改用 6×4 轴型。 |
| [Maher 畜栏车车头](../blueprints/FUSO-Shogun-FV2440T-6x4/photos/shogun-maher-stock-front.jpg) | [FUSO 原图](https://www.fuso.co.nz/sites/default/files/inline-images/KAT23_Website_LARGE_STORY_Maher-Transport-02_2000x1333.jpg)及[Maher 报道](https://www.fuso.co.nz/news/beast-tame-wilds) | 真实新西兰 FV2651 6×4，报道注明改装为 5100 mm 轴距，24 ft Total Stock Crates 畜栏。参考高通风侧板、水平分层、前护板及驾驶室关系。 |
| [Maher 畜栏车侧面](../blueprints/FUSO-Shogun-FV2440T-6x4/photos/shogun-maher-stock-side.jpg) | [FUSO 原图](https://www.fuso.co.nz/sites/default/files/inline-images/KAT23_Website_LARGE_STORY_Maher-Transport-04_2000x1333.jpg) | 参考分层条板、垂直加强柱及后部整体轮廓。照片的畜栏长度不直接套用于较长的 FV2440T 模型。 |
| [GOfuel Shogun 罐车](../blueprints/FUSO-Shogun-FV2440T-6x4/photos/shogun-gofuel-tanker.jpg) | [FUSO 原图](https://www.fuso.co.nz/sites/default/files/inline-images/KAT23_Website_LARGE_STORY_GOfuel-02_2000x1333.jpg)及[GOfuel 报道](https://www.fuso.co.nz/news/under-pump) | 新西兰 Shogun 6×4 的真实罐体安装。参考驾驶室、底架、双后桥、支架、后梯与轮罩。实车运输燃油，照片不能证明奶罐用途。 |
| [新西兰奶罐车](../blueprints/FUSO-Shogun-FV2440T-6x4/photos/nz-milk-tanker.jpg) | [Fonterra 原图](https://www.fonterra.com/content/dam/fonterra-public-website/fonterra-new-zealand/story-images/fonterra-story-a-day-in-the-life-of-a-tanker-operator-8.jpg)及[Stirling 奶罐车司机报道](https://www.fonterra.com/nz/en/our-stories/articles/a-day-in-the-life-of-a-tanker-operator.html) | 真实新西兰牛奶运输车。驾驶室为 Volvo，取其抛光圆弧罐体、短圆顶端面、下方附件和轮罩布局作为奶罐上装参考。 |

[Patchell Forestry 产品说明](https://www.patchell.co.nz/forestry)另确认，新西兰常见原木车包括 6×4、8×4 双承托上装。该页图片服务在本次环境连接失败，其文字只用于配置核对。

上装尺寸与组合总高均为建模估计。原木车立柱高 2000 mm、总高 3200 mm。畜栏长 8400 mm、高 2700 mm、整车高 3900 mm。奶罐长 8250 mm、宽 2320 mm、高 2180 mm、整车高 3650 mm。护栏、台阶、反光件和管路进行适合实时渲染的简化。

## 复用边界

- FV2440T 的驾驶室轮廓、玻璃、格栅、头灯、后视镜及台阶与现有 Shogun 族共享设计。
- 牵引车与刚性货车按各自底盘尺寸安装驾驶室与车轮，保留各自的轴距、悬长和上装。
- 公交车使用城市公交车身与左侧乘客门，房车保留短发动机盖和改装生活舱的区别。
- 只把来源明确的数值作为车辆标定数据。门窗分割、上装结构和缺少图纸的局部曲面为照片辅助建模。
