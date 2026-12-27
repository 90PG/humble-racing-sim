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

## 原厂轮毂

[游戏轮毂正面图](docs/wheels.png)按行排列 A3、S3、RS3，按列排列原厂 A 至 D。对照图统一缩放轮圈，灰色背景盘仅用来衬托辐条。A 对应德国版标配，B 按宣传车照片的造型选配。以下尺寸是目录搭配，游戏里换轮辐不会自动换胎。

车型 | A 标配 | B 宣传车 | C | D
---|---|---|---|---
A3 | C5X 银色五双臂，16×7J | C8X 黑色车削五星臂，19×8J | 41R 银色五臂，17×8J | C9M 银色五 V 辐，17×8J
S3 | F30 石墨灰车削五双辐，18×8J | 49D 炭黑车削 S 多辐，19×8J | V29 十辐星形，18×8J | C2T 双辐 Edge，19×8J
RS3 | 哑黑五 Y 辐 | 64U 缎灰十交叉辐 | 64T 金属黑十交叉辐 | 2WM 冬季缎灰十交叉辐

[Audi A3 / S3 德国价目册](https://autocatalogarchive.com/wp-content/uploads/2024/05/Audi-A3-2024-GER-.pdf#page=33)第 33–36 页列出规格和适配版本。第 4 页绿色 A3 和第 21 页灰色 S3 的轮毂按照片比对。两款宣传车使用 235/35 R19 的目录搭配。

[Audi RS 3 德国价目册](https://autocatalogarchive.com/wp-content/uploads/2024/08/Audi-RS3-2024-GER.pdf#page=24)第 24–25 页列出夏季和冬季轮组，第 4 页为绿色 Sportback 侧面广告。四款均为前 19×9J、后 19×8J。D 复用缎灰交叉辐的基本造型，选择轮毂不会切换冬季胎。各款轮辐截面和漆色按图片估算。

## 传动与声音

[35 TFSI 六速手动](https://uploads.audi-mediacenter.com/system/production/car_motorizations/1176/file_en/3000505d34f50bbc9d409c309f9c8c5692e635f8/eTD-Audi-A3-Sportback-35-TFSI-110kW_240424.pdf?1713950500=#page=1)、[S3 七速 S tronic](https://uploads.audi-mediacenter.com/system/production/car_motorizations/1379/file_en/e2281ed9fb8afcc729639afaf68c9f7dd649d659/eTD-Audi-S3-Sportback-TFSI_240924.pdf?1729259375=&disposition=attachment#page=1)、[RS3 七速 S tronic](https://uploads.audi-mediacenter.com/system/production/car_motorizations/241/file_en/28776b93cf213d6a3c2e4336e62484200208389e/eTD-Audi-RS3-Sportback-TFSI_240829.pdf?disposition=attachment#page=1) 采用各自的发动机曲线和齿比。游戏使用单一终传，双离合的 2、3、6、7 挡按第二输出轴折算到第一轴。S3 用 4.471 / 3.304，RS3 原厂表仅列 4.059，第二轴按 3.450 估算，倒挡按第二轴计算。

声音由 `tools/ek9-sound-lab/audi8y.py` 生成。A3 和 S3 在现有 EA211、EA888 四缸合成素材上分别调整消声和负载响应。RS3 按曲轴每两圈五次点火合成，随转速和负载改变谐波与增益。三款均为游戏模拟音色。
