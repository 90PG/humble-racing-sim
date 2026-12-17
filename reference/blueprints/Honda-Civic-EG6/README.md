# Honda Civic SiR EG6 1993 5MT

游戏编号 eg6。按[1993 年 9 月日规三门 SiR](https://www.carsensor.net/catalog/honda/civic/F002/M003G009/)和[本田日本主要诸元表](https://global.honda/jp/news/1991/4910910.html)核对。原厂长宽高 4070 × 1695 × 1350 mm，轴距 2570 mm，前后轮距 1475 / 1465 mm。车宽、轮距用原厂毫米值，避免目录按厘米取整产生 5 mm 偏差。前后 195/55 R15，游戏轮辋 6J。

前驱，1040 kg，B16A 1595 cc，170 PS / 7800 rpm，16.0 kgf·m（156.9 N·m）/ 7300 rpm。五挡齿比 3.230、2.105、1.458、1.107、0.848，倒挡 3.000，终传 4.400。重心、悬架阻尼、轮胎有效滚动半径及峰值之间的扭矩曲线沿用游戏标定。

## 四视图

[本田 1991 年 9 月 Fact Book 第 32 页](https://www.honda.co.jp/factbook/auto/CIVIC/19910910/cv91-032.html)上方三门 SiR 栏。侧面仅一扇长门、一个把手，后侧窗下无独立门缝。四图均按原像素转为 PNG，无镜像或拉伸。保留[原有合图](source-4994.gif)及[出处](https://getoutlines.com/blueprints/4994/1992-honda-civic-sir-hatchback-blueprints)备查。

视角 | 原图 | 分图 | 修前 | 修后 | 游戏网格
---|---|---|---|---|---
俯视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19910910/image3/031-011.jpg) · [原件](source-031-011.jpg) | [线稿](top.png) | [之前](checks/overlay-before-top.png) | [之后](checks/overlay-after-top.png) | [投影](checks/model-top.png)
正视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19910910/image3/031-012.jpg) · [原件](source-031-012.jpg) | [线稿](front.png) | [之前](checks/overlay-before-front.png) | [之后](checks/overlay-after-front.png) | [投影](checks/model-front.png)
侧视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19910910/image3/031-013.jpg) · [原件](source-031-013.jpg) | [线稿](side.png) | [之前](checks/overlay-before-side.png) | [之后](checks/overlay-after-side.png) | [投影](checks/model-side.png)
后视 | [本田](https://www.honda.co.jp/factbook/auto/CIVIC/19910910/image3/031-014.jpg) · [原件](source-031-014.jpg) | [线稿](rear.png) | [之前](checks/overlay-before-rear.png) | [之后](checks/overlay-after-rear.png) | [投影](checks/model-rear.png)

橙色为线稿，蓝色为模型。侧视轮心约在 88 / 301.5 px，地面 y=146，按轴距等比定位。侧视车长约 337 px，轴距占比 0.634，原厂为 0.631。按两端余量估算前后悬 800 / 700 mm。俯视按全长 345.5 px，鼻端 x=7.65，中心 y=86.4，以前悬推算轴心。正后视分别以 180.5 / 199 px 对应裸车宽，中线 x=140 / 147，地面 y=159.7 / 176.4。两图轮胎接地线水平，镜壳总宽约 1910 mm，顶高约 1360 mm，差异约一至两像素。车高以原厂数据为准。

## 实车核对

[1993 年 9 月 SiR 目录](https://www.carsensor.net/catalog/honda/civic/F002/)前后斜照核对灯组、车肩和包围。另借 1991 SiR II 自动挡实拍核对共用灯罩、车窗、镜座、尾翼与尾门，忽略附加雾灯、轮圈与排气差异。

- [front-1991-sir-ii](photos/front-1991-sir-ii.jpg) · [来源](https://ccsrpcml.carsensor.net/CSphoto/ml/611/211/U00052611211/U00052611211_3_001.jpg)
- [front-quarter-1993-sir](photos/front-quarter-1993-sir.jpg) · [来源](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S019/HO_S019_F002_M003_1_L.jpg)
- [front-right-1991-sir-ii](photos/front-right-1991-sir-ii.jpg) · [来源](https://ccsrpcml.carsensor.net/CSphoto/ml/611/211/U00052611211/U00052611211_1_001.jpg)
- [rear-1991-sir-ii](photos/rear-1991-sir-ii.jpg) · [来源](https://ccsrpcml.carsensor.net/CSphoto/ml/611/211/U00052611211/U00052611211_9_001.jpg)
- [rear-left-1991-sir-ii](photos/rear-left-1991-sir-ii.jpg) · [来源](https://ccsrpcml.carsensor.net/CSphoto/ml/611/211/U00052611211/U00052611211_7_001.jpg)
- [rear-quarter-1993-sir](photos/rear-quarter-1993-sir.jpg) · [来源](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S019/HO_S019_F002_M003_2_L.jpg)
- [rear-right-1991-sir-ii](photos/rear-right-1991-sir-ii.jpg) · [来源](https://ccsrpcml.carsensor.net/CSphoto/ml/611/211/U00052611211/U00052611211_11_001.jpg)
- [side-1991-sir-ii](photos/side-1991-sir-ii.jpg) · [来源](https://ccsrpcml.carsensor.net/CSphoto/ml/611/211/U00052611211/U00052611211_6_001.jpg)

## 建模与验收

[独立 Blender 场景](docs/EG6.blend)已打包四张原厂线稿。[建模脚本](docs/model.py)在 Blender 中按米建模，按 (X, Z, −Y) 导出[毫米坐标](docs/eg6-mesh.json)与[游戏网格](../../../src/js/simulation/vehicle-dynamics/eg6-mesh.mjs)。从仓库根目录运行以下命令即可重建。

    blender -b --python-exit-code 1 -P reference/blueprints/Honda-Civic-EG6/docs/model.py -- /tmp/eg6-export

机盖与前翼子板共面收至灯眉，前杠独立包角，保留三段进气口和侧防擦条。后窗下缘、分体尾门及后杠分层收折。短翼直接接车顶，侧窗连续，仅四块玻璃内部平滑。游戏车身共 546 个三角面，含镜壳、底板及内衬，不含车轮。两侧各 23 处半宽偏差小于 20 mm。最大轮胎包络下降低 40 mm，扫舵时前后最小间隙约 24.4 / 24.5 mm。

[返回索引](../README.md)
