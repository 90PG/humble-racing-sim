# Suzuki Swift Sport ZC33S

2017 年 9 月首发日规五门，CBA-ZC33S VBRM。游戏编号 `zc33s`，右舵、前置前驱、六速手动。

[两代对比](checks/model-generations.png) · [实车同机位](checks/model-photo.png) · [四视叠图](checks/model-overlay.png) · [正投影](checks/model-orthographic.png) · [灯角与尾管](checks/model-details.png) · [旋转光源与拆翼](checks/model-lighting.png) · [Blender 场景](docs/ZC33S.blend)

## 原型与装配

- [铃木规格表](https://www.suzuki.co.jp/suzuki_digital_library/pdf/1_auto/swiftsports/162.pdf)（[本地第 1 页](docs/spec-2017.pdf)）给出 3890 × 1735 × 1500 mm，轴距 2450 mm，前后轮距 1510 / 1515 mm，车重 970 kg。K14C 直喷单涡轮直四，1371 cm³，103 kW（140 PS）/ 5500 rpm，230 N·m / 2500–3500 rpm。齿比和终传按日规 6MT 列录入。
- [首发资料](https://www.suzuki.co.jp/release/a/2017/0913/)用于核对六种车色、发动机和外观。默认冠军黄 4 号。[铃木 2017 年法兰克福车展资料第 3 页](https://www.globalsuzuki.com/iaa2017/pdf/iaa2017.pdf#page=3)用于确认短进气道及缸盖集成排气歧管。游戏使用 `K14C` 的独立声浪和涡轮响应，增压压力、响应时间、进气长度及扭矩平台外的中间点为估值。
- 四轮 195/45 R17，外径 607.3 mm，17 × 6.5J，ET50，五孔 114.3 mm。参考 [SSR 第 2 页](docs/ssr-suzuki-2024.pdf#page=2)及 [WEDS 匹配表](https://www.aihiro.com/wp-content/uploads/2024/10/WEDS-2024_MATCHING_BOOK.pdf#page=28)。原厂黑底车削五瓣，对照[日规宣传册第 10 页正视图](source-suzuki-sport-jp-2021.pdf#page=10)及[第 14 页斜视图](source-suzuki-sport-jp-2021.pdf#page=14)，[实装轮面](checks/model-wheel.png)保留五个亮边开口和黑色辐身，五颗螺母分布在相邻开口之间。改装另有偏转十辐、车削双五辐和开槽八辐。
- 前 285 × 24 mm 通风盘、后 252 × 9 mm 实心盘。盘径和单活塞卡钳的依据见[制动记录](brakes.json)。[HKS 原厂基准](https://www.hks-power.co.jp/product_db/hipermax/db/36603)给出前后轴荷 620 / 350 kg，外倾 −0.2° / −1.0°，整轴内束 1 / 4 mm。测量直径未注明，角度仅列入[转向估算](steering.json)。

## 四视图与照片

[铃木日规 Sport 2021 年手册](https://autocatalogarchive.com/wp-content/uploads/2021/12/Suzuki-Swift-Sport-2021-JPN.pdf#page=16)的[原始 PDF](source-suzuki-sport-jp-2021.pdf)第 16 页（印刷页 30）提供同代五门的四向尺寸图。后门缝独立，后门把手藏在 C 柱黑饰板内，俯视图有独立的后排开口。手册对应后期 4BA 车型，采用共同的车身、车窗和运动包围轮廓，前脸和灯罩按 2017 年首发图复核。后期辅助驾驶设备、传感器和配置变动不移植。仪表参考同册第 6 页，双表带红色转速表，量程 260 km/h、8000 rpm。

四图直接等比裁切，无镜像或透视变换。俯视室内尺寸线和座椅虚线不参与取点。完整裁切框及相机参数见[标定记录](docs/calibration.json)。

视图 | 像素原点 (u, v) | 标定
--- | --- | ---
[正视](front.png) | 477.72, 777.00 | 不含后视镜的宽度 860.16 px 对应 1735 mm
[侧视](side.png) | 1039.68, 835.80 | 轮心横坐标 431.40、1647.96 px，相距 2450 mm
[后视](rear.png) | 487.92, 775.32 | 不含后视镜的宽度 860.64 px 对应 1735 mm
[俯视](top.png) | 1052.367, 496.68 | 全长 1933.92 px 对应 3890 mm

侧、俯视均车头向左。侧视前悬和轴距分别约 34.27、101.38 PDF 点，按比例得到前悬约 828 mm。建模取前悬 830 mm、后悬 610 mm，轮心位于纵向 ±1225 mm，前后端分别为 +2055、−1835 mm。正后视按地面和车身中线重合，后视左右翻转比对车顶、镜壳和轮胎外缘。两图宽度相差 0.48 px，分别标定。

[铃木数字档案](https://www.suzuki.co.jp/suzuki_digital_library/images/1_auto/swiftsports/img_3-162.jpg)的[首发前斜照](photos/launch-2017.jpg)取左侧 555 × 359 px。[澳洲 2019 年 Sport 手册](https://gaycarboys.com/wp-content/uploads/2021/01/2019-Suzuki-Swift-Sport-Brochure.pdf#page=9)（[本地第 9 页](docs/swift-sport-au-2019.pdf#page=9)）提取[后斜照](photos/rear-au2019.jpg)。澳规图中车身姿态、牌照和后雾灯配置有别，保留日规车高和后雾灯。前照方位、俯仰、滚转估计为 37.81°、0.59°、−0.63°，后照为 −155.05°、−3.02°、−10.50°。直接旋转相机匹配倾斜道路。

## 车身复核

宽体前后轮拱、短头灯、六边形格栅、黑色前唇和侧裙按独立截面放样。拉开前唇两端，使前杠的外沿从机盖下方独立伸出。侧窗后缘绕过隐藏式把手，后窗连接到横向尾灯上缘。后牌照和中置红色雾灯嵌入黑色扩散器，两侧中空尾管外径估计为 104 mm，中心离地 345 mm，各偏 524 mm。

精细档，原厂 `model.shell` 共 **1478 个三角面**，拆翼后 **1434 面**。漆面 580、车顶 68、窗框 22、玻璃 80、内衬与黑饰件 374、前灯 36、雾灯 12、尾灯 28、高位制动灯 2、后雾灯 2、格栅 98、金属 64、徽标 16、牌照与雨刷 4、镜面 10、镜壳 38、尾翼 44。轮组另计。

俯视 23 个截面的左右半宽对照线稿，平均绝对误差 6.6 mm，最大 14.4 mm。前后风挡在中线及两侧 400 mm 处的标定见[共同复核与导出说明](../swift/sport.md)。[车型数据](vehicle.json) · [轮组](wheels.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/zc33s-mesh.mjs)
