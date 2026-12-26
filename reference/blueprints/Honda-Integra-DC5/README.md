# Honda Integra Type R DC5 前期 · 2001 年 7 月

车库搜索 `DC5`，选择 `Type R 前期`。这台 `dc5` 对应日规 LA-DC5 三门 Type R，带空调、原厂高尾翼和 6MT。与同卡片的[2001 澳新前期 Type R](../Honda-Integra-DC5-Type-R-AU-NZ/README.md)、[2004 日规后期 Type R](../Honda-Integra-DC5-2004/README.md)、[2001 日规 iS 5MT](../Honda-Integra-DC5-iS/README.md)、[2004 日规 Type S](../Honda-Integra-DC5-Type-S/README.md)、[2005 澳新 Type S](../Honda-Integra-DC5-Type-S-AU-NZ/README.md) 分别保存漆色、轮圈、尾翼、升级和调校。[六款原厂车色与漆号](../Honda-Integra-DC5-Type-S-AU-NZ/README.md#dc5-原厂车色)

[同机位整车对照](../Honda-Integra-DC5-2004/checks/model-generations.png) · [前后期尾管与后杠](../Honda-Integra-DC5-2004/checks/model-exhaust.png) · [前期重建前后](checks/model-revision.png) · [Blender 工程](docs/DC5.blend)

![前期白车和北极蓝车的四角视图](checks/model-views.png)

## 原厂数据与游戏取值

以本田 [2001 年 7 月 2 日发布资料](https://global.honda/jp/news/2001/4010702-integra.html)、[日规规格表](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/13.html)、[装备表](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/12.html) 和 [Type R 发动机资料](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/06.html) 为准。下表采用 Type R 栏，避开同页的 iS 车型。

| 项目 | LA-DC5 Type R |
| --- | --- |
| 长 × 宽 × 高 | 4385 × 1725 × 1385 mm，宽度不含后视镜 |
| 轴距、前 / 后轮距 | 2570 mm，1490 / 1490 mm |
| 整备质量 | 1180 kg，未装空调的版本为 1170 kg |
| 最低离地间隙、最小转弯半径 | 130 mm、5.7 m |
| 发动机 | K20A 自然吸气直列四缸，1998 cm³，缸径 × 行程 86 × 86 mm，压缩比 11.5∶1 |
| 峰值输出 | 162 kW（220 PS）/ 8000 rpm，206 N·m / 7000 rpm |
| 传动 | 前驱、螺旋齿限滑差速器、6MT，终传 4.764 |
| 一至六挡、倒挡 | 3.266 / 2.130 / 1.517 / 1.212 / 0.972 / 0.780，倒挡 3.583 |
| 轮胎、轮圈 | 四轮 215/45 ZR17，17 × 7JJ，白色双五辐 |
| 底盘 | 前麦弗逊、后双叉臂，前轮 Brembo 红色四活塞卡钳 |

前后期的车长、车宽和车高一致。早期目录以厘米取整，曾使前期三项尺寸各多出 5 mm。两款均按带空调的规格计算，前期比后期轻 10 kg。

- **发动机。** 对照本田的[性能曲线 054](docs/engine-am_it0107054.eps)和[六挡车速及扭矩图 063](docs/engine-am_it0107063.eps)，对 1000 至 8400 rpm 的输出取样。2000、4000、6000 rpm 处约为 175、185、200 N·m。7000 rpm 按公布的扭矩峰值定标，8000 rpm 按 162 kW 反推约 193.15 N·m。两款车在游戏里共用这组读图值。900 rpm 怠速点和 8400 rpm 红线以外的曲线为模拟延伸，按游戏通用逻辑在 8400 至 8600 rpm 间逐步断油。
- **操控。** 180 km/h 限速、前后悬架各 117 mm 的压缩行程、差速器锁止参数和转向响应采用游戏设定。改款的后悬行程和转向响应单独设置。130 mm 为整车最低离地间隙，外侧裙边按图取 148 mm。
- **仪表和漆色。** [金属色四连表](photos/cluster.jpg)左转速、右车速，表底起针，量程分别为 9000 rpm、180 km/h。两侧小表改示实时转速和车速，窄屏保留双主表。[日规配色](https://www.carsensor.net/catalog/honda/integra_r/F002/M001G001/)有冠军白、米兰红、夜鹰黑珍珠、缎面银和北极蓝珍珠。游戏按照片估色，后期的蓝色为鲜蓝珍珠。

## 四视图与定标

本田 [2001 年 Integra 新闻图片库](https://global.honda/jp/news/2001/4010702-integra/image_download.html) 的 Type R 四面图编号为 `am_it0107074` 至 `077`。用 Ghostscript 的 `-dEPSCrop -sDEVICE=pnggray -r432 -dGraphicsAlphaBits=4 -dTextAlphaBits=4` 生成底图。图像左上角为原点，u 向右、v 向下。侧视和俯视的车头均朝左。

| 原图 | 底图 | 标定位置（像素） | 像素 / mm |
| --- | --- | --- | --- |
| [074](source-am_it0107074.eps) | [正视](front.png) | 车身中线 u = 837，地面 v = 963.5 | 1214 / 1725 |
| [075](source-am_it0107075.eps) | [俯视](top.png) | 车头 u = 2，车身中线 v = 723 | 3188 / 4385 |
| [076](source-am_it0107076.eps) | [侧视](side.png) | 前后轮心 u = 733、2548，地面 v = 1192 | 1815 / 2570 |
| [077](source-am_it0107077.eps) | [后视](rear.png) | 车身中线 u = 1030，地面 v = 1429.5 | 1804 / 1725 |

建模使用毫米。地面上两轴中点为原点，X 向车左，Y 向上，Z 向前，轮心横向 ±745、纵向 ±1285。侧视图的胎底略低于地面标线，按地面线确定车高。以轴距定标的侧视轮廓比标注全长多约 37 mm，长向轮廓以标注的 4385 mm 和俯视图为准。前、后悬估为 925 / 890 mm，车头 Z = 2210，车尾 Z = −2175。车身最宽处半宽 862.5 mm，镜壳外缘约 984 mm。

[俯视与侧视叠线](checks/model-profiles.png)排除轮胎和镜壳后，在距前端 50 至 750 mm 的 10 个截面、轴间 5 个截面和距后端 100 至 800 mm 的 8 个截面比较车漆外沿。最大半宽差约 13 mm，位于 Z = −1675 mm。[前后投影](checks/model-ends.png)按两张图各自的车宽标定，用侧面图检查灯角延伸的深度。前后风挡在中线和距中线 400 mm 处分别取样。

## 造型与验收

- **前脸和车尾。** 前后灯保留早期双弧下沿，每侧灯罩连成一片。前脸保留浅 V 形中网和圆角侧进气口。后杠采用同色漆，牌照下方无横饰条。两侧各有一扇长门，后侧窗按[项目规范](../../车辆设计规范.md)与门窗连成一片。
- **后杠。** 对照[原厂后侧照 002 与修改前后模型](checks/model-rear-photo.png)，从牌照上方到尾灯下沿保持连续斜面。两道灯弧直接嵌入斜面，与车漆共用边界。按 075 至 077 估读，车身中线附近离地 678 mm 的位置比后端内收约 23 mm，灯下接缝约高 740 mm，灯弧最低约 712 mm。见[左右斜后方对照](checks/model-bumper.png)。
- **尾门。** [尾门与后窗对照](checks/model-hatch.png)中，尾门后缘和后窗下沿在中线两侧各约 210 mm 内横向放平，往外分段降低。高翼支座与尾门共边，拆翼时封回支座开口。局部截面取自图纸和照片，折面位置为建模近似。
- **排气。** 根据[后视图](rear.png)、[消声器图](photos/exhaust.jpg)和[后侧照片](photos/rear-white.jpg)，右侧单出尾管取外径 92 mm，内径 81 mm，内口后退 3 mm。薄边和弧形让位与后期共用，中心横向距车身中线 436 mm、离地 260 mm。这些局部尺寸是建模近似值。[调整前后](checks/model-rear-comparison.png)和[前后期近照](../Honda-Integra-DC5-2004/checks/model-rear-detail.png)采用相同的米兰红车漆。
- **模型。** [Blender 文件](docs/DC5.blend)内嵌四张底图。[三角面数据](docs/dc5-mesh.json)与[游戏网格](../../../src/js/simulation/vehicle-dynamics/dc5-mesh.mjs)同源。共 1052 个三角面，不含四轮。扣除贴面的格栅、牌照和红标后，含尾管的车壳为 1002 个三角面，1503 条边各连接两个面。脚本检查闭合、表面朝向和面片相交。装车后逐组对比，顶点坐标最大差异小于 0.001 mm。
- **核对图。** [实车与模型](checks/model-photo.png) · [实车叠线](checks/model-alignment.png) · [多角度光照](checks/model-lighting.png)。实车机位按轮心、灯角和轮廓拟合，目标位于轴距中点上方 0.69 m。车身尺寸以图纸与规格表为准。

| 实装材质 | 三角面数 |
| --- | --- |
| 车漆（含原厂翼）、车顶 | 522、20 |
| 前灯、尾灯 | 50、54 |
| 暗色内衬及底板、窗框、玻璃 | 157、60、61 |
| 镜面、镜壳 | 12、14 |
| 中网、进气口和尾管内口 | 48 |
| 牌照、红标、金属排气 | 6、4、44 |

| 照片 | 水平角 | 俯仰 | 滚转 | 距目标 | 目标像素 (u, v) | 目标平面比例 |
| --- | --- | --- | --- | --- | --- | --- |
| 白车前侧 001 | 38.19° | 3.25° | −0.87° | 11.693 m | 946.20, 599.72 | 412.01 px/m |
| 白车后侧 002 | 131.53° | 2.60° | −0.43° | 11.010 m | 803.62, 680.15 | 377.52 px/m |

## 日规照片

[白车前侧 001](photos/front-white.jpg)、[白车后侧 002](photos/rear-white.jpg)、[仪表 004](photos/cluster.jpg)、[北极蓝 018](photos/arctic-blue.jpg)、[消声器 039](photos/exhaust.jpg)、[前轮与制动剖面 040](photos/front-wheel.jpg)、[头灯与制动细节 042](photos/headlamp.jpg) 均出自本田图片库，编号为 `am_it0107` 后的三位数。

目录照用于核对原厂包围、尾翼与灯组。环车照取自 [Carsensor 2001 年白色 Type R 实车 AU7582997319](https://www.carsensor.net/usedcar/detail/AU7582997319/index.html)，左右侧均只见一扇长门和固定后侧窗。实车照片有透视，展示牌、车贴及可能更换的附件不作为尺寸依据。照片和线稿仅供本地建模。

角度 | 本地照片 | 来源
--- | --- | ---
目录左前 | [catalog-front-2001](photos/catalog-front-2001.jpg) | [Carsensor 原图](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S010/HO_S010_F002_M001_1_L.jpg)
目录左后 | [catalog-rear-2001](photos/catalog-rear-2001.jpg) | [Carsensor 原图](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S010/HO_S010_F002_M001_2_L.jpg)
左前 | [front-left-2001-jp](photos/front-left-2001-jp.jpg) | [Carsensor 原图](https://ccsrpcma.carsensor.net/CSphoto/bkkn/097/000/U00055097000/U00055097000_002L.JPG)
正前 | [front-2001-jp](photos/front-2001-jp.jpg) | [Carsensor 原图](https://ccsrpcml.carsensor.net/CSphoto/ml/097/000/U00055097000/U00055097000_1_002.jpg)
右前 | [front-right-2001-jp](photos/front-right-2001-jp.jpg) | [Carsensor 原图](https://ccsrpcml.carsensor.net/CSphoto/ml/097/000/U00055097000/U00055097000_2_002.jpg)
左侧 | [side-left-2001-jp](photos/side-left-2001-jp.jpg) | [Carsensor 原图](https://ccsrpcml.carsensor.net/CSphoto/ml/097/000/U00055097000/U00055097000_3_002.jpg)
右后 | [rear-right-2001-jp](photos/rear-right-2001-jp.jpg) | [Carsensor 原图](https://ccsrpcml.carsensor.net/CSphoto/ml/097/000/U00055097000/U00055097000_4_002.jpg)
正后 | [rear-2001-jp](photos/rear-2001-jp.jpg) | [Carsensor 原图](https://ccsrpcml.carsensor.net/CSphoto/ml/097/000/U00055097000/U00055097000_5_002.jpg)
左后 | [rear-left-2001-jp](photos/rear-left-2001-jp.jpg) | [Carsensor 原图](https://ccsrpcml.carsensor.net/CSphoto/ml/097/000/U00055097000/U00055097000_6_002.jpg)
右侧 | [side-right-2001-jp](photos/side-right-2001-jp.jpg) | [Carsensor 原图](https://ccsrpcml.carsensor.net/CSphoto/ml/097/000/U00055097000/U00055097000_7_002.jpg)

原有 [The-Blueprints 7590](https://www.the-blueprints.com/vectordrawings/show/7590/honda_integra_dc5/) 的 [2002 年公用图](source-7590.jpg)、[2002 GT 改装图](source-7512.gif)和 [Acura RSX Type-S 改装图](source-acura-rsx-type-s.gif)仅留作版本辨识。现行的四视图、标定和叠图均使用本田 2001 年 Type R 原图。

## 本地复核

实际车库截图使用米兰红、原厂轮圈和原厂高尾翼。见[正后方](checks/garage-straight.png)与[斜后方](checks/garage-rear.png)。

从项目根目录按 [Blender 后台任务说明](../../../AGENTS.md) 执行。已核准的快照使用专用启动器。当前工作区脚本经单独审核后可用以下命令导出到新目录。装车核对需能加载 Playwright，并已安装 Chrome。

```sh
dir=reference/blueprints/Honda-Integra-DC5
out=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P "$dir/docs/model.py" -- "$out"
node "$dir/docs/checks.mjs" "$out"
cmp "$out/dc5-mesh.mjs" src/js/simulation/vehicle-dynamics/dc5-mesh.mjs
cmp "$out/dc5-mesh.json" "$dir/docs/dc5-mesh.json"
```

前后期[共用车身建模函数](../integra_dc5.py)与[装车核对程序](../dc5-checks.mjs)。首次接入前可给 [核对脚本](docs/checks.mjs) 追加 `--raw` 单看 [建模脚本](docs/model.py) 直接导出的外壳。装车后去掉该选项生成包含轮组的最终对照图。核对后仅同步需要的文件，原厂底图和复核图片不随游戏发布。

如需比较两个版本，可在改动前给各车的核对脚本传入同一临时目录和 `--snapshot`，分别保存装车状态。改动后以新导出目录运行核对脚本，追加 `--before 旧状态目录`。后期脚本读到两份旧状态时会同时生成[前后期后杠对照图](../Honda-Integra-DC5-2004/checks/model-exhaust.png)。
