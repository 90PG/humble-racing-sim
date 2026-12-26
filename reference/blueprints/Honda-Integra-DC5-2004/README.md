# Honda Integra Type R DC5 后期 · 2004 年 9 月

车库搜索 `DC5`，在同一张车型卡内选 `Type R 后期`。日规 ABA-DC5 三门版使用 `dc5fl`，带空调和原厂高尾翼。[2001 年前期 LA-DC5](../Honda-Integra-DC5/README.md) 继续用 `dc5`。这两车与[2001 澳新前期 Type R](../Honda-Integra-DC5-Type-R-AU-NZ/README.md)、[2001 日规 iS 5MT](../Honda-Integra-DC5-iS/README.md)、[2004 日规 Type S 5MT](../Honda-Integra-DC5-Type-S/README.md)、[2005 澳新 Type S 6MT](../Honda-Integra-DC5-Type-S-AU-NZ/README.md) 分别保存车漆、轮圈、尾翼、升级和调校。[六款原厂车色与漆号](../Honda-Integra-DC5-Type-S-AU-NZ/README.md#dc5-原厂车色)

![前期与后期在相同机位的车头和车尾](checks/model-generations.png)

## 原厂数据与游戏取值

按本田 [2004 年 9 月 16 日改款公告](https://global.honda/jp/news/2004/4040916-integra.html)、[日规规格表](https://www.honda.co.jp/auto-archive/integra/3door/2006/grade-data/) 和 [Type R 装备表](https://www.honda.co.jp/auto-archive/integra/3door/2006/equipment/typer-equipmentlist.html) 选定规格。公告次日上市。资料链接中的 2006 是本田存档年份。

| 项目 | ABA-DC5 Type R |
| --- | --- |
| 长 × 宽 × 高 | 4385 × 1725 × 1385 mm，不含后视镜宽度 |
| 轴距、前 / 后轮距 | 2570 mm，1490 / 1490 mm |
| 整备质量 | 1190 kg，取消空调的版本为 1180 kg |
| 最低离地间隙、最小转弯半径 | 130 mm、5.7 m |
| 发动机 | K20A 自然吸气直列四缸，1998 cm³，缸径 × 行程 86 × 86 mm，压缩比 11.5∶1 |
| 峰值输出 | 162 kW（220 PS）/ 8000 rpm，206 N·m / 7000 rpm |
| 传动 | 前驱、前轴限滑差速器、6MT，终传 4.764 |
| 一至六挡、倒挡 | 3.266 / 2.130 / 1.517 / 1.212 / 0.972 / 0.780，倒挡 3.583 |
| 轮胎、轮圈 | 四轮 215/45 ZR17，17 × 7JJ，白色双五辐，前轮红色 Brembo 卡钳 |

前后期 Type R 的原厂长、宽、高相同。后期沿用 K20A 的标称输出和传动比，游戏共用按[本田前期性能图](../Honda-Integra-DC5/README.md#原厂数据与游戏取值)读取的扭矩曲线、前差速器参数与 180 km/h 日规限速。改款的鲜蓝珍珠取代前期北极蓝珍珠，另有冠军白、米兰红、夜鹰黑珍珠和缎面银。显示色值按实车照近似。

本田公布了后悬压缩行程增加、衬套与油封调整、转向柱和车身刚度提升，未给出对应的行程增量或转向响应数值。游戏取前 / 后悬压缩行程 117 / 125 mm，后轴比前期多 8 mm，转向响应系数 `steerRate` 取 26。悬架升级按前后轴各自的行程计算。衬套和转向柱没有独立的弹性模型。白底仪表保留左转速、右车速，左右小表位显示游戏的数字读数，窄屏沿用简化布局。

## 四视图与定标

源自本田 [2004 年 Integra 新闻图片库](https://global.honda/jp/news/2004/4040916-integra/image_download.html?from=newslink_media) 的 Type R 图纸。用 Ghostscript 的 `-dEPSCrop -sDEVICE=pnggray -r432 -dGraphicsAlphaBits=4` 转出底图。横坐标 u 向右，纵坐标 v 向下，原点在图片左上角。侧视和俯视均为车头向左。

| 原图 | 底图 | 标定位置（像素） | 像素 / mm |
| --- | --- | --- | --- |
| [054](source-am_it0409054.eps) | [正视](front.png) | 车身中线 u = 812，地面 v = 960 | 1180 / 1725 |
| [055](source-am_it0409055.eps) | [侧视](side.png) | 前后轮心 u = 536.5、1969.5，地面 v = 1026.5 | 1433 / 2570 |
| [056](source-am_it0409056.eps) | [后视](rear.png) | 车身中线 u = 764，地面 v = 949 | 1185 / 1725 |
| [057](source-am_it0409057.eps) | [俯视](top.png) | 车头至车尾 u = 2.5 至 2521.5，中线 v = 568 | 2519 / 4385 |

建模坐标单位为 mm，原点在前后轴中点下方的地面，X 向车左，Y 向上，Z 向前。轮心横向 ±745，纵向 ±1285。轮胎外径按标称尺寸算得 625.3 mm。侧视图的胎底线低于地面标线约 13 px，车高按地面标线计算。前后悬依据轮心和两端投影分配为 915 / 900 mm，车头 Z = 2200，车尾 Z = −2185。车身半宽 862.5 mm，后视镜最外侧约 984 mm。

正、后视按车身中线分别校准，忽略标注引线和外后视镜。离地 805 mm 处两图的车身半宽约 860 和 859 mm，700 mm 处约 867 和 872 mm。线宽、镜壳高度和车顶两角有少量出入。车顶以侧视最高点和俯视顶棚收边为准，轮拱及灯角按相邻视图交叉定位。两张斜照和侧视图均可辨认同侧单个长车门、单门把手和短后三角窗。游戏按[车窗规范](../../车辆设计规范.md)将侧玻璃连成一片。

俯视以距前端 50 至 750 mm 的 10 个截面、轴间 5 个截面、距后端 100 至 800 mm 的 8 个截面比较车漆外沿，排除轮胎和后视镜。中线两侧对称。最大半宽差为 14.38 mm，位于 Z = 1600 mm，即前轮心前方 315 mm。灯位按正后视确定横向范围，侧视和俯视限制包角，翼座后方被遮挡的尾门面从两侧可见的折线延伸。车库和赛道用同一套车壳。

## 造型与验收

- 按后期图纸重建前后灯下缘和翼子板转角，收紧深 V 形中网，分开前杠下部三个进气口。牌照仍在后杠上，牌底比前期高 21 mm。按[后侧照片](photos/rear-white.jpg)将横饰条的深色部分收窄到约 22 mm，两端渐收，牌下留 33 mm 车漆。右侧单出尾嘴与前期统一，外径取 92 mm，金属口沿包住内凹暗面，后杠下缘留弧形开口。这里的局部尺寸是建模取值。见[调整前后对照](checks/model-exhaust.png)与[两个角度的近照](checks/model-rear-detail.png)。原厂尾翼的两只支座与车身共边，拆翼或改装时用封闭盖板替代。
- [尾门与后窗对照](checks/model-hatch.png)按 056、057 的横向轮廓核对中段和两肩。尾门后缘和后窗下沿在中线两侧各约 210 mm 内横向放平，向外分段降低。高翼支座随尾门调整，保留后期直边尾灯、灯下窄立面和原有后杠。
- [白车前侧 007](photos/front-white.jpg)、[白车后侧 008](photos/rear-white.jpg)、[红车前侧 011](photos/front-red.jpg)、[白底表盘 034](photos/cluster.jpg) 和 [前轮细节 037](photos/front-wheel.jpg) 均取自上面的本田图片库，编号为 `am_it0409` 之后的三位数。仅用于本地建模核对。
- [Blender 文件](docs/DC5-2004.blend) 内嵌四视图。[三角面数据](docs/dc5fl-mesh.json) 和 [游戏网格](../../../src/js/simulation/vehicle-dynamics/dc5fl-mesh.mjs) 同源。车身共 954 个三角面，不含独立装配的车轮。脚本检查车壳闭合、接缝、法线和面片相交。装车后逐材质核对顶点坐标与四轮位置。
- [前后投影](checks/model-ends.png) · [侧面和俯视投影](checks/model-profiles.png) · [实车与模型](checks/model-photo.png) · [实车叠线](checks/model-alignment.png) · [四角视图](checks/model-views.png) · [多角度光照](checks/model-lighting.png)。实车视角由照片中的轮心、灯角和轮廓拟合，尺寸以原厂图纸与规格表为准。

### 网格和机位

| 实装材质 | 三角面数 |
| --- | --- |
| 车漆（含原厂翼）、车顶 | 467、20 |
| 前灯、尾灯 | 28、18 |
| 暗色内衬及底板、窗框、玻璃 | 158、60、61 |
| 镜面、镜壳 | 12、14 |
| 中网、进气口和尾管内口 | 40 |
| 饰件、红标、金属排气 | 28、4、44 |

已合并共面的中线和多余共线点。四个轮拱内衬、封闭底板、与尾门相接的翼座以及沿多个折面转角延伸的灯具和开口都计入实装面数。排除贴面的格栅、饰件和红标后，含尾管的封闭车壳有 890 个三角面，1335 条边各与两个面相连。Blender 导出和游戏实装的最大坐标差小于 0.001 mm。[车辆尺寸测试](../../../tests/vehicle-dimensions.test.mjs)覆盖前后灯正面及斜向 35° 的遮挡、轮心和全转向间隙，以及拆翼前的两侧支座。

下表为原厂照片的透视机位估计。相机指向轴距中点上方 0.69 m，水平角自车头向车左为正。前后期红车对比使用 31° 和 148° 的正交视角，俯角均为 7°。白车和蓝车的四角视图另涵盖车身另一侧。没有同场景的另一侧白车实拍用于拟合。

| 照片 | 水平角 | 俯仰 | 滚转 | 距目标 | 目标像素 (u, v) | 目标平面比例 |
| --- | --- | --- | --- | --- | --- | --- |
| 白车前侧 007 | 34.26° | 7.15° | −0.21° | 11.183 m | 628.09, 362.09 | 254.32 px/m |
| 白车后侧 008 | 133.65° | −1.68° | −0.73° | 8.885 m | 520.50, 344.53 | 221.16 px/m |

## 本地复核

实际车库截图使用米兰红、原厂轮圈和原厂高尾翼。见[正后方](checks/garage-straight.png)与[斜后方](checks/garage-rear.png)。

从项目根目录按 [Blender 后台任务说明](../../../AGENTS.md) 执行。已核准的快照使用专用启动器。当前工作区脚本经单独审核后可用以下命令导出到新目录。装车核对需能加载 Playwright，并已安装 Chrome。

```sh
dir=reference/blueprints/Honda-Integra-DC5-2004
out=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P "$dir/docs/model.py" -- "$out"
node "$dir/docs/checks.mjs" "$out"
cmp "$out/dc5fl-mesh.mjs" src/js/simulation/vehicle-dynamics/dc5fl-mesh.mjs
cmp "$out/dc5fl-mesh.json" "$dir/docs/dc5fl-mesh.json"
```

前后期[共用车身建模函数](../integra_dc5.py)与[装车核对程序](../dc5-checks.mjs)。首次接入前可给 [核对脚本](docs/checks.mjs) 追加 `--raw` 单看 [建模脚本](docs/model.py) 直接导出的外壳。装车后去掉该选项生成包含轮组的最终对照图。核对后仅同步需要的文件，原厂底图和复核图片不随游戏发布。

如需比较两个版本，可在改动前给各车的核对脚本传入同一临时目录和 `--snapshot`，分别保存装车状态。改动后以新导出目录运行核对脚本，追加 `--before 旧状态目录`。后期脚本读到两份旧状态时会同时生成[前后期后杠对照图](checks/model-exhaust.png)。
