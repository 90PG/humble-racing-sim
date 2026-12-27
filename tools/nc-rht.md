# NC1、NC2、NC3 日规 RS RHT

在车库搜索 RHT 或电动硬顶。三款车默认闭顶，按 O 或点击车顶按钮。保留原来的 RS 软顶及独立改装记录。

| 年款与日规目录 | 车型 ID | 整备质量 | 同代游戏软顶 | 最高输出 |
| --- | --- | ---: | ---: | --- |
| [NC1 2006](https://toyota.jp/ucar/catalog/brand-MAZDA/car-ROADSTER/200608/10035712/) | nc1rht | 1140 kg | 1100 kg | 170 PS / 6700 rpm |
| [NC2 2009](https://toyota.jp/ucar/catalog/brand-MAZDA/car-ROADSTER/200909/10058865/) | nc2rht | 1150 kg | 1120 kg | 170 PS / 7000 rpm |
| [NC3 2014](https://toyota.jp/ucar/catalog/brand-MAZDA/car-ROADSTER/201404/10089980/) | nc3rht | 1160 kg | 1120 kg | 170 PS / 7000 rpm |

三款都是 6MT，最大扭矩 189 N·m / 5000 rpm。沿用同代 RS 的曲线、轮胎及配色。轮辋边缘和盘深为造型估计。硬顶车高 1255 mm，软顶车高 1245 mm。表中差值是整车差值，含机构及车身结构变化，不能直接作为顶板重量。仿真把增量集中在轴距中心向后 850 mm、离地 910 mm 处，近似两种状态下的平均重心。没有单独按开闭状态动态改变轴荷。

## 造型和动作

- [马自达技报 No.26 第 72–74 页](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2008/2008_no012.pdf#page=2) 的图 4–6 给出侧视照片、顶板分缝和座后收纳空间。图 8–11 给出后斜视、后盖轮廓、连杆分解和动作顺序。共用原有三款车的风挡、轮拱和尾灯，替换收折软顶台面，单独构造收纳槽和更高的后盖。
- [Mazda USA PRHT 技术介绍](https://news.mazdausa.com/download/2007-MX-5-PRHT-Release.pdf) 说明前顶和中顶相合，后窗进入两片之间，活动盖板独立于行李厢。开闭单程约 12 秒。游戏采用 3 秒升盖、6 秒折叠、3 秒回盖，逆序闭合。参考[实车开合视频](https://www.youtube.com/watch?v=4a2aox3SqiQ)，后窗先转至接近竖直，再由下沿向座椅方向翻入两片顶板之间。盖板会遮挡部分行程，关键帧位置、角度与连杆尺寸为估算。
- 游戏把侧窗完全降下，沿用单次触发，未模拟实车的手动锁扣、停车空挡与持续按键要求。

[顶板和机构](../src/js/presentation/three-renderer/nc-hard-top.mjs) · [收纳槽](../src/js/simulation/vehicle-dynamics/car-shapes/nc-deck.mjs) · [回归测试](../tests/vehicle-dimensions.test.mjs)

## 后窗与接缝复核

[马自达日本 2013 年 5 月规格表](../reference/blueprints/Mazda-MX-5-NC3/source-roadster-jp-2013.pdf) 第 6 页为 RHT，第 7 页为软顶。以 1720 mm 车宽、2330 mm 轴距分别标定正后视图和侧视图。玻璃可视区域按后视投影估读，软顶约 826 × 170 mm，RHT 约 1070 × 250 mm。这些数值不代表玻璃展开尺寸。三代共用同一座舱，前两代沿用该图的窗形。RHT 后窗两角前收，板件接边与活动盖板共用顶点位置。软顶窗框周围布面共面。

可拆硬顶 DHT 参考[实车侧视](https://minkara.carview.co.jp/userid/3722885/car/3736382/13473629/parts.aspx)及[原厂附件介绍](https://www.roadster.blog/2013/09/the-detachable-hardtop.html)。保留原软顶车的行李厢和延伸到车身的宽后窗。缺少带比例的 DHT 正后视图，尺寸为估算。
