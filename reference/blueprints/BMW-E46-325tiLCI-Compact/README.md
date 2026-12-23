# BMW 325ti Compact M Sport (E46, 2004)

游戏编号 `e46325tilci` · M54B25 · 192 PS · 6MT · 后轮驱动

[游戏装配四视叠图](checks/model-views.png) · [Blender 场景](docs/E46325tiLCI.blend) · [建模脚本](docs/model.py) · [标定数据](../BMW-E46-330Ci/docs/e46_refs.py) · [投影脚本](../BMW-E46-330Ci/docs/checks.py)

## 车身

三门车保留 2725 mm 轴距，缩短后悬。两对分离式圆灯、双肾、翼子板和前杠均单独定位，长门后的侧窗向上收，掀背尾门两侧为三角尾灯。Compact 专用 M Sport 前杠，雾灯开口、中央进气口和前唇单独布置。

车身共 **590 个三角面**，含玻璃、镜壳、灯具和轮拱内衬，不含车轮和驾驶员。每侧使用连贯的玻璃面，省略门缝和中柱分色。灯罩保持单色。

长 × 宽 × 高为 4262 × 1751 × 1408 mm，轴距 2725 mm，前后悬分别为 757 和 780 mm。前后轮距为 1474 / 1483 mm。轮组为97M 双五辐，轮圈宽度 7.5J / 8.5J，前后轮胎为 225/45 R17 · 245/40 R17。

[车型参数](https://www.treffseiten.de/bmw/info/daten_316ti_318ti_325ti_compact_03.pdf) · [BMW 运动套件及轮组表](https://www.treffseiten.de/bmw/info/preise_3er_compact_04_03.pdf)。游戏车重 1405 kg，按欧规含驾驶员及行李的质量减去 75 kg 换算。悬架、制动和配重参数用于游戏调校，未经实车测试。

## 底图与标定

[四视原图](source-bmw-3-series-compact-2004.gif) · [图源](https://carblueprints.info/eng/prints/bmw/bmw-3-series-compact-2004) · [补充线稿](../BMW-E46-325ti-Compact/source-bmw-3-compact.gif) · [补充图源](https://carblueprints.info/eng/prints/bmw/bmw-3-compact)

同一车身的两个年份共用标为 2004 的轮廓底图，仅校核整车尺度、轮心和玻璃轮廓。年款与套件以对应实车照为准。下表以裁切后左上角为原点，单位为像素。按各视图的基准等比缩放。

| 视图 | 原图裁切框（左上至右下） | 定位点 | 定标长度 |
|---|---|---|---|
| [侧视](side.png) | (0, 0, 920, 320) | 轴距中点与地面 (457, 316) | 轴距 568 |
| [正视](front.png) | (930, 0, 1366, 320) | 中线与地面 (217, 316) | 不含镜宽 364 |
| [后视](rear.png) | (930, 320, 1366, 645) | 中线与地面 (218, 310) | 不含镜宽 365 |
| [俯视](top.png) | (0, 320, 920, 745) | 前杠与中线 (11, 211) | 车长 889 |

## 实车参考

同车身的 316ti M Sport 用于核对 Compact 后期运动包围、侧窗和尾门。动力与传动配置取自车型参数。

- [实车图 1](photos/BMW_316ti_Compact_M-Sportpaket_%28E46%29_Facelift_front_20100627.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_316ti_Compact_M-Sportpaket_%28E46%29_Facelift_front_20100627.jpg)
- [实车图 2](photos/BMW_316ti_Compact_M-Sportpaket_%28E46%29_Facelift_rear_20100627.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_316ti_Compact_M-Sportpaket_%28E46%29_Facelift_rear_20100627.jpg)
- [实车图 3](photos/BMW_316ti_Compact_M-Sportpaket_%28E46%29_Facelift_front-2_20100627.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_316ti_Compact_M-Sportpaket_%28E46%29_Facelift_front-2_20100627.jpg)
- [实车图 4](photos/BMW_316ti_Compact_M-Sportpaket_side-2004.jpg) · [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BMW_316ti_Compact_M-Sportpaket_side-2004.jpg)
