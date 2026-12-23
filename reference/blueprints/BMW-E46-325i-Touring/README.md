# BMW 325i Touring (E46, 2001)

游戏编号 `e46325it` · M54B25 · 192 PS · 5MT · 后轮驱动

[游戏装配四视叠图](checks/model-views.png) · [Blender 场景](docs/E46325iT.blend) · [建模脚本](docs/model.py) · [标定数据](../BMW-E46-330Ci/docs/e46_refs.py) · [投影脚本](../BMW-E46-330Ci/docs/checks.py)

## 车身

与同期 Sedan 共用前脸和前门区域。车顶向后延长，侧窗一直伸到 D 柱。尾门接近直立，后风挡、尾灯和后悬按旅行版单独定位。前期灯罩下沿带双弧，标准前杠配窄进气口和矩形雾灯。

车身共 **572 个三角面**，含玻璃、镜壳、灯具和轮拱内衬，不含车轮和驾驶员。每侧使用连贯的玻璃面，省略门缝和中柱分色。灯罩保持单色。

长 × 宽 × 高为 4478 × 1739 × 1409 mm，轴距 2725 mm，前后悬分别为 735 和 1018 mm。前后轮距为 1471 / 1483 mm。轮组为十辐，轮圈宽度 7J / 7J，前后轮胎为 205/55 R16 · 205/55 R16。

[车型参数](https://www.auto-data.net/en/bmw-3-series-touring-e46-325i-192hp-56644)。游戏车重 1460 kg，按手动车型的公开整备质量设定。悬架、制动和配重参数用于游戏调校，未经实车测试。

## 底图与标定

[四视原图](source-bmw-3-series-touring-2004.gif) · [图源](https://carblueprints.info/eng/prints/bmw/bmw-3-series-touring-2004) · [补充线稿](source-bmw-3-touring.gif) · [补充图源](https://carblueprints.info/eng/prints/bmw/bmw-3-touring)

同一车身的两个年份共用标为 2004 的轮廓底图，仅校核整车尺度、轮心和玻璃轮廓。年款与套件以对应实车照为准。下表以裁切后左上角为原点，单位为像素。按各视图的基准等比缩放。

| 视图 | 原图裁切框（左上至右下） | 定位点 | 定标长度 |
|---|---|---|---|
| [侧视](side.png) | (0, 0, 1096, 380) | 轴距中点与地面 (507, 368) | 轴距 670 |
| [正视](front.png) | (1096, 0, 1600, 374) | 中线与地面 (249, 368) | 不含镜宽 433 |
| [后视](rear.png) | (1096, 374, 1600, 744) | 中线与地面 (249, 360) | 不含镜宽 435 |
| [俯视](top.png) | (0, 391, 1096, 887) | 前杠与中线 (17, 246) | 车长 1089 |

## 实车参考

同车身 318i 用于核对前期标准包围、车顶与尾门。动力与传动配置取自车型参数。

- [实车图 1](photos/BMW_318i_touring_%28E46%29_front.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_318i_touring_%28E46%29_front.jpg)
- [实车图 2](photos/BMW_318i_touring_%28E46%29_rear.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_318i_touring_%28E46%29_rear.jpg)
