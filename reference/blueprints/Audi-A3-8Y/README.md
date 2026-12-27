# Audi Sportback 8Y 改款公路版

[四视图叠合与前后斜视](docs/compare.html) · [侧视对照](docs/side-check.png) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/car-shapes/audi-a3.mjs)

尺寸按奥迪 2024 年欧洲五门版图纸，单位为毫米。车长不含排气装饰件，车宽不含后视镜。三款车的镜外宽均为 1984。

车型 | 长 × 宽 × 高 | 前悬 / 轴距 / 后悬 | 前后轮距 | 图纸与照片
---|---|---|---|---
A3 35 TFSI | 4352 × 1816 × 1441 | 906 / 2635 / 811 | 1554 / 1525 | [03/24](../Audi-A3-Sportback-Rally/docs/a3-pa-2024/source-a3-pa-sportback.pdf) · [CompleteCar](https://www.completecar.ie/car-reviews/article/Audi/A3/A3_Sportback_35_TFSI_%282024%29/2327/13212/2024-Audi-A3-Sportback-35-TFSI-%282024%29-review.html)
S3 | 4354 × 1816 × 1431 | 907 / 2631 / 816 | 1549 / 1518 | [04/24](docs/s3.pdf) · [AutoScout24](https://www.autoscout24.at/informieren/testberichte/audi/s3/test-audi-s3-sportback-facelift-2024-reife-leistung/)
RS3 | 4381 × 1851 × 1430 | 912 / 2631 / 838 | 1592 / 1524 | [06/24](docs/rs3.pdf) · [车头](https://www.angurten.de/is/fotos/2032-audi-rs-3-sportback/32733) · [车尾](https://www.coches.com/noticias/noticias-motor/audi-rs-3-sportback-2024-precio/531566)

沿用拉力版的车顶曲线、侧窗、前后挡和部分灯组拓扑。公路版重新收窄两侧钣金，封闭后门风道，按各自尺寸调整车头、前翼子板、轮拱和尾部。照片用于识别进气口、尾嘴和下包围形式，尺寸由原厂线稿确定。窗面按游戏惯例连续，省略标识、格栅网孔和灯腔内部结构。轮拱为最低车高和选配胎留有余量。

修改网格后运行 `node reference/blueprints/Audi-A3-8Y/docs/compare.mjs` 刷新对照页中的游戏装配。页面统一使用蓝灰漆以便比较轮廓。四视图取自相应 PDF 整页按长边 3450 像素栅格化的 PNG。可拖动滑块核对投影，斜视图用于检查面片接缝。
