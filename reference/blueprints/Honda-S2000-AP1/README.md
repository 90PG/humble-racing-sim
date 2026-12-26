# Honda S2000 AP1

1999 年日规 GH-AP1 · `s2000` · 右舵双座

默认开篷。驾驶时按 **O** 或点 **车顶** 开合软顶。进入车库的 **自定义 → 外观 → 车顶类型** 可选 **软顶** 或 **可拆硬顶 DHT**。装上 DHT 后，游戏收好软顶并停用开合按钮。选择按车型保存，拆下硬顶后回到开篷状态。

[三种车顶](checks/model-roofs.png) · [与三款 NC 同比例对照](checks/model-nc.png) · [软顶后侧布线对照](checks/model-cloth-corner.png) · [开合动画](checks/model-folding.mp4) · [型录动作对照](checks/model-folding.png) · [DHT 后窗修前修后](checks/model-dht-corner.png) · [DHT 实车叠图](checks/model-dht-photos.png)

[整车前后对照](checks/model-comparison.png) · [四视叠图](checks/model-overlay.png) · [开篷实车叠图](checks/model-photos.png) · [灯罩外轮廓](checks/model-lamps.png) · [灯角与翼子板侧光](checks/model-light.png) · [后杠与双出排气](checks/model-exhaust.png)

## 尺寸和实装面数

[本田 1999 年主要诸元](https://www.honda.co.jp/factbook/auto/s2000/199904/050.html)给出车长 4135、车宽 1750、合篷车高 1285、轴距 2400、前后轮距 1470 / 1510 mm。游戏开篷时风挡框最高点为 1240 mm。以前后轴中点为原点沿车长方向量取，前悬 800、后悬 935 mm。按[前期日规配置](https://www.carsensor.net/catalog/honda/s2000/F001/M001G001/)装配前 205/55 R16、后 225/50 R16，轮辋宽 6.5J / 7.5J。

各状态使用同一套车身。按游戏 `model.shell` 实际可见三角面统计，包含内衬、座舱、灯具和当前车顶，排除车轮及驾驶员。以三款 NC 软顶版的相同状态对照。

| 车型 | 开篷 | 软顶合篷 | 可拆硬顶 |
| --- | ---: | ---: | ---: |
| S2000 AP1 | **666** | **888** | **912** |
| MX-5 NC1 | 595 | 797 | 861 |
| MX-5 NC2 | 593 | 795 | 859 |
| MX-5 NC3 | 597 | 799 | 863 |

开篷状态原为 898 面。车漆 `paint` 258，内衬、底板与管口内壁 `trim` 156，尾管外壁 `surround` 24，风挡框 `frame` 66，风挡 `glass` 12，折叠篷 `folded` 18，座椅 `seat` 24，防滚架 `bar` 32，镜壳与镜面 `housing / mirror` 12 / 4，前灯与尾灯 `head / tail` 16 / 20，进气口、牌照底板与尾管上方内衬 `grille` 24。合篷或安装硬顶时隐藏 18 面的收篷件，分别装配 240 或 264 面的车顶。

## 车身与车灯校正

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [测点与相机](docs/calibration.json) · [逐项误差](docs/sections.csv)

- [开篷四视原图](source-s2000.gif)取自 [The Blueprints](https://www.the-blueprints.com/blueprints/cars/honda/395/view/honda_s2000/)。侧面以轮心横坐标 135.5 和 518 px 标定轴距，接地线 207 px。正后视用 287 / 286 px 车宽，接地线 216.5 / 216 px。俯视用 660 px 标定全长。四图各自等比投影，未局部拉伸。
- [前期尺寸图](source-ap1-2000.gif)取自 [GetOutlines](https://getoutlines.com/blueprints/5044/2000-honda-s2000-targa-blueprints)，闭篷侧视用 240 px 轴距独立复核。开篷线稿的风挡上沿高于尺寸图。风挡按开篷外框和合篷总高约束，保留图间差异。
- [本田日规型录](https://www.s2000.club/OM/HONDA%20S2000%20JAPAN%201999.pdf)的[车头](photos/1999-jp-front.jpg)和[车尾](photos/1999-jp-rear.jpg)用于核对前期灯角、肩线和高位刹车灯。[本地型录](docs/1999-jp.pdf)页码按 PDF 顺序。
- 俯视前灯比正侧视更靠后。车壳半宽取俯视，灯位取正侧视及后侧视的同高截面。每盏灯在三个高度分别量内外横坐标与前后深度。前灯取 575、620、650 mm，尾灯取 710、765、815 mm。翼子板和灯罩共边，灯外角与相邻车漆共面。机盖与风挡底部按平面相交取折线，保留车肩硬边。
- [CarSensor 前斜照](photos/front-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S013/HO_S013_F001_M001_1_L.jpg)）与[后斜照](photos/rear-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S013/HO_S013_F001_M001_2_L.jpg)）各为 640 × 480 px。用轮辋外圈、轮心、轮胎接地点及车身定位点估算透视，拟合相机时排除灯面。前后方位角约 52.61° / 128.74°，俯角 12.30° / 11.12°，距离 16.19 / 16.33 m。新旧车共用机位。近侧灯罩投影与人工描边的面积交并比，头灯从 62.8% 提至 91.2%，尾灯从 75.6% 提至 94.0%。该值只描述这两张照片的投影重合度。

| 测量项 | 样本 | 修前平均绝对差 | 修后平均绝对差 | 修后最大绝对差 |
| --- | ---: | ---: | ---: | ---: |
| 俯视车壳半宽 | 54 | 56.3 mm | 6.8 mm | 18.4 mm |
| 侧视车身上沿 | 47 | 12.0 mm | 6.8 mm | 19.6 mm |
| 侧视风挡上沿 | 10 | 36.6 mm | 14.9 mm | 31.2 mm |
| 前灯截面边界 | 12 | 54.9 mm | 4.8 mm | 10.9 mm |
| 尾灯截面边界 | 12 | 46.0 mm | 4.7 mm | 9.5 mm |
| 合篷侧影 | 14 | 原车无合篷姿态 | 8.6 mm | 20.0 mm |

表中毫米值按线稿比例换算，包含像素量化及人工取点误差。整车对照以车头为 0°，前斜 45°、俯 14°，后斜 137°、俯 13°，165 px/m。四视叠图网格透明度 52%，照片叠图 50%。

## 后杠与双出排气

[本田 1999 年装备表](https://www.honda.co.jp/factbook/auto/s2000/199904/049.html)列出双排气管和双消声器。[日规型录](photos/1999-jp-rear.jpg)显示左右各一个圆形出口。模型保留车外可见的两段尾管，在后杠下沿切出避让口，深色内衬和管根沿同一组边接到底板。

[正后线稿](rear.png)上两侧中心约为 (82, 169.5) 和 (226, 169.5) px。按车宽定标，模型中心取 X = ±440、Y = 282 mm，正后投影与取点相差约 0.42 px。根据[后斜照](photos/rear-three-quarter.jpg)估算，管口距前后轴中点向后 2037 mm，外接圆直径约 94 mm。用车轮及车身标定的相机复核，近、远两侧中心分别偏约 1.3、3.0 px。管径和位置均为建模估值。

每侧用八边形表现圆口，管身长 103 mm，内壁向里收 21 mm。共用的 64 × 1 色带沿内壁标出亮边和暗部。两边的管身、管口和后杠改形合计净增 60 面。[改前改后与投影](checks/model-exhaust.png)使用正后和 126° 后斜视角。[车库近景](checks/model-exhaust-garage.png) · [白天追车视角](checks/model-exhaust-road.png)

## 电动软顶与可拆硬顶

软顶后侧对照 [HMR 的 1999 年 AP1](https://hm-r.co.jp/shop/s2000/ap1/2039) 的[后斜照](https://d39yi0ldspvs90.cloudfront.net/hmr/1732353273_batch%20IMG_3140.JPG)和[正后照](https://d39yi0ldspvs90.cloudfront.net/hmr/1732353272_batch%20IMG_3139.JPG)。从侧窗后缘到排水槽分段转折，保留篷架横棱。后窗左右两半分别沿排水槽放样，同一侧的透明窗、包边和下方篷布共面。照片用于核对布面走向，侧影高度按前期尺寸图复核。

[同机位对照](checks/model-cloth-corner.png)上排为后斜 137°、俯 15° 的游戏原色，中下两排为后斜 123°、俯 13° 的灰色检查和线框。后侧布面从 42 面改成 54 面，后窗包边从 36 面减至 28 面，透明窗从 18 面减至 14 面，车顶总面数不变。合篷时后侧布片相邻三角面的最大法线夹角约 23°。收篷末段，后窗随最后一道篷架下沉，前篷翻到其上方。

[本田电动软顶说明](https://www.honda.co.jp/factbook/auto/s2000/199904/043.html)给出单程约 6 秒。[日规型录第 24 页](photos/1999-jp-roof.png)给出三个姿态。参考[维修手册](https://www.jdmfsm.info/Auto/Japan/Honda/S2000/2000-2003%20S2000%20AP1%20Service%20Manual.pdf) 20-35 和 22-142（[本地 PDF](docs/service-ap1.pdf) 第 715、997 页），开篷时两侧玻璃先降，0.5 秒后前横梁向后翻转。两段等长连杆随篷架收拢，柔性后窗内折，篷布落在防滚架后方。中间轨迹由型录姿态插值，游戏把合篷和升窗合成一次操作。早期软顶采用柔性后窗，[本田 2002 年款说明](https://hondanews.com/en-US/releases/s2000-roadster-continues-to-set-the-pace-with-new-features-for-2002)记录了后续玻璃后窗的变化。

DHT 作为[本田原厂铝制附件](https://hondanews.com/en-US/releases/release-24c480da0a077fd961be58004c34c808-honda-offers-accessory-hardtop-for-s2000)提供。依据[安装说明 AII 22198](https://www.s2000.club/OM/OEM%20Hardtop%20A.pdf)（[本地版](docs/aii-22198.pdf)）及维修手册 20-32、20-54、20-55、22-149 复核安装位置、内饰、后窗和密封条。另借用[美规 2004 型录第 16 页](https://www.auto-brochures.com/makes/Honda/S2000/Honda_US%20S2000_2004.pdf#page=16)的[独立硬顶照片](photos/2004-us-dht.png)检查曲面走向（[本地型录](docs/2004-us.pdf)）。

[HMR 原厂硬顶安装记录](https://hm-r.co.jp/hmr-honda/2020/01/18/s2000-maintenance-47/)的[右后斜照](photos/dht-3395.jpg)，以及[另一辆 AP1](https://hm-r.co.jp/hmr-honda/2018/03/03/id151/)的[左后斜照](photos/dht-1579.jpg)、[正后照](photos/dht-1578.jpg)、[上方近照](photos/dht-1583.jpg)用于复核后立柱。照片里的车辆改过轮组或悬架，仅用于检查车顶。以门角、风挡、灯角、轮心等估算机位，后窗与立柱未参与相机拟合。两机位标志点的平均坐标绝对差约为 6.9 和 8.2 px（840 × 630、945 × 630 画幅）。

硬顶延续风挡和侧窗接缝，后窗向前包住两侧。立柱后脚在两轴中点后方约 1024 mm，比软顶排水槽外端靠前约 137 mm。这个落点按实车斜照与装配图估计。立柱外板保持共面，内侧有独立深色包边，座舱后搁板内衬一直连到后窗下缘。以 78°、126° 和银漆侧光 115° 检查透色、尖角及反光。

## 开篷联合复核

旧版合图的橙线为线稿，蓝线为游戏网格。侧视按轴距等比缩放，对齐两轴中点和接地线。正、后视按裸车宽缩放。

旧版合图中，侧视前后轮心横坐标约为 135.5 / 518 px，正、后视不含镜车宽约为 287 / 286 px。

[前灯与前杠同色对比](checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](checks/s2000-mx5-tail.png) · [线稿叠图](checks/s2000-mx5-overlay.png)

## 复核与导出

[Blender 脚本](docs/model.py) · [本地场景](docs/AP1.blend) · [车身网格](../../../src/js/simulation/vehicle-dynamics/s2000-mesh.mjs) · [车顶机构](../../../src/js/presentation/three-renderer/s2000-top.mjs) · [回归测试](../../../tests/s2000-body.test.mjs)

车身唯一建模源为 `docs/model.py`。Blender 场景按米建模并嵌入四张正交底图。游戏网格用毫米，X 为横向，Y 向上，Z 向前。导出时校验壳体闭合、成对边、面朝向、退化面和非邻接面交叉。车顶在运行时沿导出的风挡、门框、腰线和排水槽装配。

按仓库的 Blender 后台流程使用独立导出目录。运行当前工作区脚本时，从项目根目录执行下列命令。核对后只同步确认过的导出文件。图纸、照片、PDF、Blender 场景和检查图留在本地。

```sh
ap="$PWD/reference/blueprints/Honda-S2000-AP1"
out="$(mktemp -d)"
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P "$ap/docs/model.py" -- "$out"
AP1_MOTION=1 node "$ap/docs/render.mjs" "$out" "$out/s2000-mesh.mjs"
python3 -B "$ap/docs/checks.py" "$out" "$out" --refit
python3 -B "$ap/docs/compare.py" "$out" "$out/checks" --motion \
  --prior-exhaust "$ap/checks/exhaust-first" \
  --prior-cloth "$ap/checks/cloth-first" --prior-dht "$ap/checks/dht-first"
node --test tests/s2000-body.test.mjs tests/vehicle-dimensions.test.mjs
```

[实装渲染](docs/render.mjs)使用 esbuild、Playwright 和 Chromium，支持 `CHROME_BIN`。省略候选网格参数可直接检查游戏当前资产。对照车从 Git 提交 `ad409f0` 读取，仅用于验收。[截面和照片检查](docs/checks.py)需要 NumPy 和 Pillow，重新拟合相机时使用 SciPy。[出图](docs/compare.py)可通过 `AP1_FONT` 指定中文字体，默认使用 macOS 冬青黑体。视频编码需要 FFmpeg。没有改前截图时可省略相应的 `--prior-exhaust`、`--prior-cloth` 或 `--prior-dht` 参数及其目录。

[车型索引](../README.md) · [车辆设计规范](../../车辆设计规范.md)
