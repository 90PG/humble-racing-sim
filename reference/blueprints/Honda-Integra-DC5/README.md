# Honda Integra Type R DC5 2001 6MT

`dc5` · 2001 年 7 月日本市场前期 LA-DC5 · 双侧门、掀背尾门 · K20A、前驱、六速手动

[四角视图](checks/model-oblique.png) · [实车与重建前后对照](checks/model-comparison.png) · [Blender 工程](docs/DC5.blend) · [建模与导出脚本](docs/model.py) · [车型索引](../README.md)

![2001 年日规 DC5 的游戏装配网格，原厂漆色](checks/model-oblique.png)

## 版本和尺寸

年款、尺寸和轮组取自 [Carsensor 日规 Type R 目录](https://www.carsensor.net/catalog/honda/integra_r/F002/M001G001/)，前期外形按目录照片和 2001 年实车核对。[车辆设计规范](../../车辆设计规范.md)另列本田发布资料。游戏沿用原有动力、轮组选择与车漆。

长 × 宽 × 高 | 轴距 | 前 / 后轮距 | 前后轮胎 | 轮辋
--- | --- | --- | --- | ---
4390 × 1730 × 1390 mm | 2570 mm | 1490 / 1490 mm | 215/45 R17 | 7J

车宽不含外后视镜。游戏以地面上的两轴中点为原点，车头朝 +Z，+Y 向上，+X 为车辆左侧。四轮中心横向在 ±745 mm，前后轴纵向在 ±1285 mm。按侧视图的轮心和两端最凸点估计前悬 925 mm、后悬 895 mm，按目录车长闭合。前后杠最外点分别在 +2210、−2180 mm。前后悬为近似取点，目录未单列。

## 共用线稿与标定

使用 [The-Blueprints 7590](https://www.the-blueprints.com/vectordrawings/show/7590/honda_integra_dc5/) 的 [2002 DC5 三门车原图](source-7590.jpg)（[图片来源](https://www.the-blueprints.com/modules/vectordrawings/preview-wm/honda_integra_dc5_2002.jpg)）。侧视每侧一只长门把手，门缝止于 B 柱，后侧窗下没有独立的后门开口。俯视两侧各一个门把手。正、后视来自同张整车图，车顶与车肩同宽度基准，左右镜位与侧视一致。

共用图标注 4374 × 1725 × 1394 mm、轴距 2570 mm。侧视轮心间约 448 px，整车约 754 px，两者之比约 0.594，图注比例约 0.588。轮心和笔画有数像素误差。按轴距等比标定后保留车长差，采用日规尺寸。前后视按车宽分别对齐后反向比较，车顶离地均约 240 px，镜间约 340 px，两侧轮胎接地齐平，外缘约在中线左右 147 px 处。俯视车身宽约 298 px，左右外缘和轮拱收分对称。四图无明显平行线汇聚，适用于车身比例、窗沿、灯角和车肩的取点。

共用图有小尾翼、天窗、五辐轮面和不同的下包围。Type R 的高尾翼、前唇、进气口、侧裙、后杠下缘、牌照和单侧排气位置另按下方日规实车校正。游戏保留原厂 A 六辐轮面，前格栅与尾门中央采用无字红标，省略天窗、门把手与灯内分色。侧窗按[设计规范](../../车辆设计规范.md)连成整片。

原图为 1280 × 905 px。下表裁框为原图左、上、右、下边界，右和下不含在内。基准为分图处理后的像素坐标，左上为原点，向右、向下为正。只做裁切、镜像或整图旋转，各视角独立等比缩放。

视图 | 裁框 | 处理 | 基准 (u, v) | 标定
--- | --- | --- | --- | ---
[正](front.png) | 862, 58, 1252, 369 | 原向 | 194.5, 273 | 车宽 300 px / 1730 mm
[侧](side.png) | 44, 57, 844, 395 | 水平镜像 | 402, 274 | 轴距 448 px / 2570 mm
[后](rear.png) | 860, 474, 1250, 785 | 原向 | 194.5, 275 | 车宽 300 px / 1730 mm
[俯](top.png) | 44, 430, 844, 830 | 旋转 180° | 403.573, 200 | 全长 753 px / 4390 mm

侧视原图后、前轮心横坐标约 218、666 px，地面纵坐标 331 px。镜像后前轮在左。俯视无轴心标注，按前杠起点 24.5 px 加上 2210 × 753 / 4390 px 定两轴中点。俯视和侧视均朝左，图内尺寸字样随图一起翻转。

原有 [2002 GT 改装图](source-7512.gif)（[GetOutlines](https://getoutlines.com/blueprints/7512/2002-honda-integra-iv-dc5-type-r-gt-coupe-blueprints)）和 [Acura RSX Type-S 改装图](source-acura-rsx-type-s.gif)（[Drawing Database](https://drawingdatabase.com/wp-content/uploads/2015/11/acura-rsx-type-s.gif)）只作版本辨识。两份的空力套件、轮拱和轮面有改动，未用于标定或叠图。

## 日规照片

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

## 造型和游戏复核

前灯下沿的两道弧、浅 V 形中网与前唇各有独立折线。车肩从前轮拱延伸到后灯眉，侧窗后端逐折收圆。尾灯与后翼子板共用边线，尾门斜面直接接入两侧尾翼支座，牌照贴在后杠中央。每侧前后灯各一块色面。玻璃只在同一窗面内平均法线，其余各面独立着色。

[同机位对照图](checks/model-comparison.png)中，左列为实车，中、右列为重建前后游戏装配网格。灰蓝色方便检查折面，原厂色见[游戏网格斜视](checks/model-oblique.png)。下表叠图以棕色表示共用线稿、蓝色表示游戏外轮廓、主要折边和材质边界。每组使用相同机位、标尺和基准点，包括游戏实际装配的轮胎。

角度 | 重建前 | 重建后 | 游戏正投影
--- | --- | --- | ---
正视 | [原叠图](checks/overlay-before-front.png) | [新叠图](checks/overlay-after-front.png) | [模型](checks/model-front.png)
侧视 | [原叠图](checks/overlay-before-side.png) | [新叠图](checks/overlay-after-side.png) | [模型](checks/model-side.png)
后视 | [原叠图](checks/overlay-before-rear.png) | [新叠图](checks/overlay-after-rear.png) | [模型](checks/model-rear.png)
俯视 | [原叠图](checks/overlay-before-top.png) | [新叠图](checks/overlay-after-top.png) | [模型](checks/model-top.png)

- 俯视在前部 10 处、中部 5 处和后部 8 处取左右车壳半宽，排除后视镜及车轮。相对线稿近似读数的最大偏差约 11 mm。前风挡下、上沿和后窗上、下沿在中线取 +1158、+270、−837、−1862 mm，在两侧距中线 400 mm 处取约 +1124、+235、−850、−1809 mm。
- 正、侧视在前灯离地 640、700、755 mm 和尾灯 790、840、885 mm 处核对灯罩边界。左右分别从正对、斜向 35° 和正侧 90° 检查灯边遮挡与相邻漆面。转动光源检查车顶、侧板、机盖、后杠和两侧尾翼支座。车库检查选车卡、轮组侧视图和原厂漆色。
- 实际装配车身从 519 个三角面变为 **550 个**。车壳含尾翼 286，内衬、底板及镜座 86，窗框 40，玻璃 40，车顶 16，前灯 20，尾灯 18，镜壳 8，镜面 6，格栅、进气口及排气口 24，后牌照 2，前后红标共 4。车轮另计。前后红标和牌照已同步到 Blender 工程、三角面数据与游戏网格。
- 取可用胎组的最大宽度和半径，前轮从左满锁至右满锁取 27 个角度。按车身降低 0 / 20 / 40 mm 的顺序，前轮最小静态间隙为 32.4 / 32.2 / 20.0 mm，后轮为 40.7 / 37.8 / 18.7 mm。玩家与街车玻璃位置、法线一致。

## 复现

在仓库根目录用 Blender 5.2.0 LTS 运行下列命令。脚本按上述四张分图创建独立场景，在 Blender 中以米建模，Z 向上，车头朝 −Y。场景已打包四张底图，切换正、右、后、顶正交视图即可查看对应基准。脚本检查共面、法线、封闭边、相交和尺寸，再按游戏坐标 (X, Z, −Y) 导出毫米值和材质索引。

```sh
dc5dir=reference/blueprints/Honda-Integra-DC5
dc5out=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$dc5dir/docs/model.py" -- "$dc5out"
cmp "$dc5out/dc5-mesh.json" "$dc5dir/docs/dc5-mesh.json"
cmp "$dc5out/dc5-mesh.mjs" src/js/simulation/vehicle-dynamics/dc5-mesh.mjs
node --test tests/vehicle-windows.test.mjs tests/vehicle-dimensions.test.mjs tests/wheel-fitment.test.mjs tests/traffic-body.test.mjs
```

[原始三角面](docs/dc5-mesh.json)用于复核。[游戏网格](../../../src/js/simulation/vehicle-dynamics/dc5-mesh.mjs)含车顶和侧窗投影点，由[车身定义](../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs)和[车辆装配](../../../src/js/presentation/three-renderer/car-object.mjs)与[车身网格](../../../src/js/presentation/three-renderer/car-body.mjs)完成。后续修改请同步保存工程、三角面和游戏网格，重新核对四视图。
