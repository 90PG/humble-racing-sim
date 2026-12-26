# Toyota RAV4 GX 2.5 AWD 6AT 新西兰版

车型编号 `utility16` · 2016 年款 XA40 中期改款五门 SUV · 长 × 宽 × 高 4605×1845×1685 mm · 轴距 2660 mm

[正视](front.png) · [侧视](side.png)（镜像） · [后视](rear.png) · [俯视](top.png)（镜像）

## 图源与标定

- [Get Outlines 19554](https://getoutlines.com/blueprints/19554/2016-toyota-rav4-suv-blueprints) 的 [2016 年款原图](source-19554.gif)含四个视角。沿用原像素分图，侧视和俯视水平镜像，车头向左。侧面两套门把手、独立后门开口和俯视门柱位置对应。保留改款前脸、后侧窗折线和顶翼轮廓，省略天窗、天线、灯内分色与门线。
- [丰田英国 2016 年款手册第 53 页](https://autocatalogarchive.com/wp-content/uploads/2019/05/Toyota-Rav4-2016-UK.pdf#page=53)的尺寸图中车头向右。由左到右为后悬 1015、轴距 2660、前悬 930 mm。借用同代同车长五门版的悬长划分。车高和轮组沿用下表 GX 规格。
- [CarsGuide 澳规 GX 2WD 试驾](https://www.carsguide.com.au/car-reviews/toyota-rav4-gx-2wd-2016-review-road-test-45911)的[前斜照](photos/au-gx-2wd-front-quarter.jpg)与[后斜照](photos/au-gx-2wd-rear-quarter.jpg)用于复核灯罩外沿、窄上格栅、轮眉、后侧窗和黑色后杠下沿。照片为同年款两驱车，只参考外观。游戏保留[新西兰版](https://www.toyota.co.nz/about-toyota/toyota-news/2015/december/latest-toyota-rav4-hits-the-ground-running/)的 2.5 AWD 与 6AT。

取点原点为分图左上角，各视角独立等比缩放。侧视两轴中心横坐标约 137、480 px，接地线 y≈222 px。图示轴距与车长之比约 0.562，实车约 0.578。按轴距标定，图上两端合计多出约 13 cm，保留此偏差，车长按手册取值。

正后视车身中线均约 x=144 px，接地线分别约 y=222、244 px。两图不含后视镜宽约 251 px，按 1845 mm 标定。翻转对齐后轮胎接地点、车肩和镜壳外缘接近，车顶线有少量像素偏差，未见明显偏航或单侧放大。俯视宽约 251 px，车长取 611 px，中线 y≈140 px。按前悬与半轴距之和 2260 mm 将轴间原点定位到 x≈300 px。图中未标注精确截面，机盖、镜座、后柱和保险杠转角为近似取点。

## 模型与复核

[同机位对比](checks/model-comparison.png)上排为旧版，下排为重建版。[调整前四视叠图](checks/overlay-before.png)和[调整后四视叠图](checks/overlay-after.png)使用实际游戏装配网格，比例、轴心与机位一致。蓝线标车壳，青绿标车窗，橙色和红色分别标前灯与尾灯，深灰标轮组。车轮另计，车身由 476 面增至 **524 个三角面**。

取点（mm） | 调整前 | 调整后
--- | ---: | ---:
前悬 / 后悬 | 940 / 1005 | 930 / 1015
前灯最靠近前轴处的纵坐标 | +1936 | +1636
尾灯最靠近后轴处的纵坐标 | −2075 | −1673
尾灯下缘离地高度 | 896 | 1004

纵向原点在前后轴中点，向前为正。侧窗连续，后角上扬，顶翼从车顶向后伸出。前后灯罩与相邻漆面共边，后窗两侧的柱面按折线分面。下护板自离地 507 mm 处转黑。用多方向光照检查折面，核对了游戏选车卡、车库和跟车视角。自动检查覆盖左右灯面正视与侧视截线、灯角遮挡、网格接缝、车窗法线、车流玻璃、轮胎转向与车身降低 0、20、40 mm 的间隙。

[前后灯局部调整对比](checks/model-lamp-detail.png)上排为第一版 Blender 网格，下排为本次调整。腰线末端从后轴后方 160 mm 延伸到约 321 mm，高度从 1058 mm 抬至 1175 mm，与尾灯座前上角共用顶点。灯罩前端上沿高 1172 mm。侧窗下方的车肩延续至灯眉，取消原来灯前的三角过渡。前灯外侧与轮拱前缘共面，前杠转角直接接入轮眉，省去灯下的斜向折线。调整后由 548 面减至 524 面，灯罩本身仍为前灯 14 面、尾灯 16 面，均为两侧合计。

[Blender 场景](docs/RAV4.blend)内嵌四张参考图。[建模脚本](docs/model.py)以毫米记录取点，在 Blender 内按米建面。从本目录执行以下命令可生成场景和网格。

```sh
blender -b -t 1 --python-exit-code 1 -P docs/model.py -- /tmp/rav4-export
```

核对后将输出的 `rav4-mesh.mjs` 同步到[游戏网格](../../../src/js/simulation/vehicle-dynamics/rav4-mesh.mjs)。导出按 Blender 的 (X, Y, Z) 到游戏的 (X, Z, −Y) 换轴，保留材料分组、三角形顺序和玻璃顶点索引。照片、线稿、场景与对比图按仓库规则仅保存在本地。

[返回索引](../README.md)

## 尺寸与轮组依据

[Toyota RAV4 GX 2.5 AWD 6AT 新西兰版](https://www.toyota.co.nz/about-toyota/toyota-news/2015/december/latest-toyota-rav4-hits-the-ground-running/) [尺寸](https://www.carsales.com.au/research/toyota/rav4/2016/gx/239ffd8f-a07c-40f9-93ba-d9664fd079d3/)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1570 / 1570 | 225/65 R17 · 225/65 R17 | 6.5J / 6.5J

## 版本与轮廓补充

RAV4 GX 按新西兰右舵版本建模。[RAV4 试驾照片](https://www.drivencarguide.co.nz/reviews/review-toyota-rav4-road-tested/)为同年 GXL，GX 用黑色后杠下饰板和 17 英寸轮罩。尺寸、轮距、轮辋宽度和整备质量参考澳洲同代同动力的 RAV4 GX ASA44R。

前后悬为 930 / 1015 mm。后侧窗下缘向后抬高，腰线延续至尾灯前上角。横向尾灯包过转角，前灯外侧与轮拱前缘共面。该次复核的车身为 524 面，轮组另计。
