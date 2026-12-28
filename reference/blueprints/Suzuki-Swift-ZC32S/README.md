# Suzuki Swift Sport ZC32S

2011 年 12 月首发日规五门，CBA-ZC32S VFRM。游戏编号 `zc32s`，右舵、前置前驱、六速手动。

[两代对比](checks/model-generations.png) · [实车同机位](checks/model-photo.png) · [四视叠图](checks/model-overlay.png) · [正投影](checks/model-orthographic.png) · [灯角与尾管](checks/model-details.png) · [旋转光源与拆翼](checks/model-lighting.png) · [Blender 场景](docs/ZC32S.blend)

## 原型与装配

- [铃木规格表](https://www.suzuki.co.jp/suzuki_digital_library/pdf/1_auto/swiftsports/161.pdf)（[本地第 1 页](docs/spec-2011.pdf)）给出 3890 × 1695 × 1510 mm，轴距 2430 mm，前后轮距 1470 / 1475 mm，车重 1050 kg。M16A 自然吸气直四，1586 cm³，100 kW（136 PS）/ 6900 rpm，160 N·m / 4400 rpm。齿比和终传按 6MT 列录入。
- [首发资料](https://www.suzuki.co.jp/release/a/2011/1128/index.html)用于核对六种车色、进气机构和外观。默认冠军黄 4 号。发动机声浪单独使用 `M16A-ZC32S`，保留进气 VVT 和升程变化的调校差异。凸轮升程、有效气道长度及非峰值扭矩为模拟值。
- 四轮 195/45 R17，外径 607.3 mm，17 × 6.5J，ET50，五孔 114.3 mm。[SSR 第 2 页](docs/ssr-suzuki-2024.pdf#page=2)与 [WEDS 匹配表](https://www.aihiro.com/wp-content/uploads/2024/10/WEDS-2024_MATCHING_BOOK.pdf#page=28)交叉核对轮辋。原厂轮面参照[新西兰宣传册第 5 页的 17 英寸轮毂特写](docs/swift-sport-nz-2014.pdf#page=5)，[实装正视图](checks/model-wheel.png)可见五组银色三辐，螺母对齐较宽的中辐，改装另有十辐、双五辐、六辐。
- 前 272 × 22 mm 通风盘、后 259 × 9 mm 实心盘。选型和卡钳适用范围见[制动记录](brakes.json)。[HKS 开发车原厂基准，第 15 页](https://www.hks-power.co.jp/product_search/product/download/4609/ja_en/80300-AS001.pdf#page=15)给出前后轴荷 660 / 390 kg，外倾 −0.2° / −1.25°，整轴内束 1 / 4.1 mm。测量直径未注明，角度仅列入[转向估算](steering.json)。
- [新西兰 2014 年手册](https://autocatalogarchive.com/wp-content/uploads/2017/06/Suzuki-Swift-Sport-2014-NZ.pdf)的[本地副本](docs/swift-sport-nz-2014.pdf)第 5 页用于核对动力曲线走势，第 6 页参考银环双圆表、240 km/h 和 8000 rpm 量程，第 9 页另存[后斜照](photos/rear-nz14.jpg)。海外仪表和色值按游戏画面近似。

## 四视图与照片

[铃木加勒比地区 Sport 手册](https://www.suzukicaribbean.com/assets/downloads/Swift-Sport-Specs-Gen-BBL05-001.pdf#page=1)的[原始 PDF](source-suzuki-sport-2011.pdf)第 1 页同时给出四个方向。侧面能分辨两只门把手、B 柱和独立后门，前后视的翼座、双出尾管与同页俯视一致。四图直接等比裁切，无镜像或透视变换。完整裁切框及相机参数见[标定记录](docs/calibration.json)。

视图 | 像素原点 (u, v) | 标定
--- | --- | ---
[正视](front.png) | 512.52, 818.04 | 不含后视镜的宽度 847.8 px 对应 1695 mm
[侧视](side.png) | 1063.56, 821.04 | 轮心横坐标 452.64、1674.48 px，相距 2430 mm
[后视](rear.png) | 530.88, 818.76 | 不含后视镜的宽度 846.0 px 对应 1695 mm
[俯视](top.png) | 1053.464, 495.0 | 全长 1934.76 px 对应 3890 mm

侧、俯视均车头向左，前悬 850 mm、后悬 610 mm。前后轮心位于纵向 ±1215 mm，前唇和后杠分别到 +2065 和 −1825 mm。正后视按接地点与车身中线对齐，轮胎外缘、镜壳和车顶左右对称。海外侧视按轴距推算车高约 1464 mm，低于日规 1510 mm，图中轮组也与日规不同。保留原图比例，车顶和轮组按日规重定，未用海外版高度改动轴距。

[铃木数字档案](https://www.suzuki.co.jp/suzuki_digital_library/images/1_auto/swiftsports/img_2-161.jpg)的[首发前斜照](photos/launch-2011.jpg)取左侧 555 × 359 px。加勒比手册第 2 页提取[前斜照](photos/front-sport-2011.jpg)和[后斜照](photos/rear-sport-2011.jpg)。后者的 16 英寸轮圈只用于定位轮心，轮面按日本首发图制作。前斜照的方位、俯仰、滚转估计为 22.94°、1.92°、−0.80°，后斜照为 −145.44°、0.96°、−0.51°。

## 车身复核

按长上挑灯罩、梯形中网、横向雾灯饰条、车身同色侧裙和高位牌照凹槽分别放样。尾灯上缘向前包至后轮上方。调整前唇两角的收分，使其不沿头灯的包角外扩。左右管口直径约 94 mm，中心离地 330 mm，各偏 433 mm。尾翼拆下后保留完整后窗上沿和高位制动灯。

精细档，原厂 `model.shell` 共 **1466 个三角面**，拆翼后 **1422 面**。漆面 648、车顶 72、窗框 38、玻璃 92、内衬与黑饰件 262、前灯 36、雾灯 12、尾灯 28、高位制动灯 2、格栅 84、雾灯饰条 12、金属 68、徽标 16、牌照与雨刷 4、镜面 10、镜壳 38、尾翼 44。轮组另计。

俯视 23 个截面的左右半宽对照线稿，平均绝对误差 7.9 mm，最大 18.3 mm。前后风挡在中线及两侧 400 mm 处的标定见[共同复核与导出说明](../swift/sport.md)。[车型数据](vehicle.json) · [轮组](wheels.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/zc32s-mesh.mjs)
