# BMW 330i Sedan M Sport (E46, 2004)

游戏编号 `e46330i` · M54B30 · 231 PS · 6MT · 后轮驱动

[游戏装配四视叠图](checks/model-views.png) · [Blender 场景](docs/E46330i.blend) · [建模脚本](docs/model.py) · [标定数据](../BMW-E46-330Ci/docs/e46_refs.py) · [投影脚本](../BMW-E46-330Ci/docs/checks.py)

## 车身

与同期 Touring 共用前脸和前门区域。车顶在后排上方收低，后侧窗沿 C 柱折回，后风挡下方留出独立行李厢盖。改款上挑灯角、M Sport 中央进气口、圆雾灯和两侧前唇。

车身共 **580 个三角面**，含玻璃、镜壳、灯具和轮拱内衬，不含车轮和驾驶员。每侧使用连贯的玻璃面，省略门缝和中柱分色。灯罩保持单色。

长 × 宽 × 高为 4471 × 1739 × 1415 mm，轴距 2725 mm，前后悬分别为 735 和 1011 mm。前后轮距为 1471 / 1483 mm。轮组为68M 双五辐，轮圈宽度 7.5J / 8.5J，前后轮胎为 225/45 R17 · 245/40 R17。

[车型参数](https://www.treffseiten.de/bmw/info/daten_320i_325i_330i_limousine_03.pdf) · [BMW 运动套件及轮组表](https://www.treffseiten.de/bmw/info/preise_3er_limousine_04_03.pdf)。游戏车重 1430 kg，按欧规含驾驶员及行李的质量减去 75 kg 换算。悬架、制动和配重参数用于游戏调校，未经实车测试。

## 底图与标定

[四视原图](source-bmw-3-series-sedan-2004.gif) · [图源](https://carblueprints.info/eng/prints/bmw/bmw-3-series-sedan-2004) · [补充线稿](../BMW-E46-325i-Sedan/source-bmw-3-sedan-e46.gif) · [补充图源](https://carblueprints.info/eng/prints/bmw/bmw-3-sedan-e46)

同一车身的两个年份共用标为 2004 的轮廓底图，仅校核整车尺度、轮心和玻璃轮廓。年款与套件以对应实车照为准。下表以裁切后左上角为原点，单位为像素。按各视图的基准等比缩放。

| 视图 | 原图裁切框（左上至右下） | 定位点 | 定标长度 |
|---|---|---|---|
| [侧视](side.png) | (0, 0, 1110, 380) | 轴距中点与地面 (512.5, 367) | 轴距 681 |
| [正视](front.png) | (1120, 0, 1638, 380) | 中线与地面 (256, 367) | 不含镜宽 435 |
| [后视](rear.png) | (1120, 410, 1638, 790) | 中线与地面 (255, 366) | 不含镜宽 435 |
| [俯视](top.png) | (0, 380, 1110, 887) | 前杠与中线 (13, 246) | 车长 1093 |

## 实车参考

330i M Sport 照片用于核对改款前杠，另两张目录照用于核对改款三厢车的车身和尾灯。动力与传动配置取自车型参数。

- [实车图 1](photos/BMW_330i_M-Sportpaket_front.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_330i_M-Sportpaket_front.jpg)
- [实车图 2](photos/BM_S011_F002_M006_1_L.jpg) · [CarSensor](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S011/BM_S011_F002_M006_1_L.jpg)
- [实车图 3](photos/BM_S011_F002_M006_2_L.jpg) · [CarSensor](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S011/BM_S011_F002_M006_2_L.jpg)
