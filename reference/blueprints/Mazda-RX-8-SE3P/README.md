# Mazda RX-8 Type S · LA-SE3P

游戏编号 `rx8`，2003 年 4 月日本市场首发，四门四座、前中置后驱、6MT，无外置尾翼。[马自达发布资料](https://newsroom.mazda.com/ja/publicity/release/2003/200304/0409.html)与[Goo-net 规格](https://www.goo-net.com/catalog/MAZDA/RX8/10003877/)。

[四角投影](checks/model-quarters.png) · [前后斜照对照](checks/model-photo-comparison.png) · [四视叠图](checks/model-overlay.png) · [灯罩边界](checks/model-lamps.png) · [左右后斜视](checks/model-rear-quarters.png) · [旋转光源](checks/model-light.png) · [Blender 场景](docs/SE3P.blend) · [车型索引](../README.md)

## 原型与装配

- 长、宽、高 4435 × 1770 × 1340 mm，轴距 2700 mm，前后轮距 1500 / 1505 mm。前后悬依侧视取 830 / 905 mm。以两轴中点的地面投影为原点，车头朝 +Z，车顶朝 +Y。轮心 X 为 ±750 / ±752.5 mm，Z 为 +1350 / −1350 mm，车身两端 Z 为 +2180 / −2255 mm。
- [马自达日本](https://newsroom.mazda.com/ja/publicity/release/2003/200304/0409.html)列出 18×8JJ、225/45 R18。游戏沿用 8J 宽度记法，几何半径 329.85 mm。A 款按下方日规照片的银色五辐设计。B 石墨双五辐、C 弯十辐、D 铜色六辐及 17 / 19 英寸替换组合为游戏选项。七种车漆参考 [Car Sensor 同款目录](https://www.carsensor.net/catalog/mazda/rx-8/F001/M001G004/)，默认速度红云母，色值为屏幕近似。
- 整备质量 1310 kg。13B-MSP RENESIS 自吸双转子，654 × 2 cm³，250 PS（184 kW）/ 8500 rpm，216 N·m / 5500 rpm。六个前进挡为 3.760、2.269、1.539、1.187、1.000、0.843，倒挡 3.564，终传 4.444，后桥 LSD。按项目日规车规则限速 180 km/h。
- 红区 9000 rpm，仪表采用中央转速和数字车速。[声音模型](../../../src/js/presentation/audio/474-audio.js)按两只转子每轴转合计两次点火，在 720° 周期排布四个脉冲。沿用现有排气合成器近似声浪。曲线中间点、限转、差速器锁止、制动、悬挂、风阻和车流权重含游戏估值。[物理基线](../../physics-baseline.json)原厂沥青路面 0–100 km/h 为 6.16 s，80–120 km/h 连续加速 4.12 s，均为游戏模拟。

## 线稿与实车

四图取自 [FindBlueprints · Mazda RX-8 Coupe 2003](https://findblueprints.com/catalog/cars/mazda/mazda-rx-8-coupe-2003) 的[原始预览](https://findblueprints.s3.us-west-1.amazonaws.com/preview/1595664948009/Mazda%20RX-8%20Coupe%202003)（[本地原图](source-findblueprints.jpg)，561 × 392 px）。侧视可见一只外把手，前门后缝与后轮前的独立短后门开口。俯视门缝、座舱宽度标线与两侧窗开口对应。前后视同页前期车灯和车身，与[马自达四门说明](https://newsroom.mazda.com/en/publicity/release/2003/200304/0409e.html)和日规实车交叉核对。侧视图有选装尾翼，未用于标定车顶、尾厢末端或灯组。

分图 | 左上、右下裁切边界（px） | 分图定位点（px） | 等比尺度
--- | --- | --- | ---
[正视](front.png) | 58,80,192,180 | 中线 66.5，地面 94.5 | 117 px / 1770 mm
[后视](rear.png) | 58,198,192,298 | 中线 66，地面 92.5 | 117 px / 1770 mm
[侧视](side.png) | 202,80,512,181 | 前后轴 63.5 / 242.5，中点 153，地面 96.5 | 179 px / 2700 mm
[俯视](top.png) | 202,182,512,309 | 纵向中线 v = 63，前杠 u ≈ 6 | 297 px / 4435 mm

原像素裁切，侧俯车头均向左，未镜像或拉伸。侧视轴距占车长约 179 / 297 = 0.603，目录为 0.609。余长按图中前后悬比例分配。俯视从前杠向后 2180 mm 定位轴心中点，u ≈ 152。正后视按不含镜壳的车宽对齐中线、地面，车顶约高 87–88 px，轮胎外缘距中线约 57–58 px，镜端约 63 px。左右接地点与车顶线基本水平，反向观察未见明显汇聚。俯视轮拱宽约 116–118 px。线稿每像素约 15 mm，局部取点有约 1–3 px 判读差异，采用目录整车尺寸。

另查 [Outlines 7422](https://getoutlines.com/vector-drawings/7422/2002-2008-mazda-rx-8-blueprints) 的侧图轮心间距约 175 px、全长 276 px，比例偏大。[8896](https://getoutlines.com/blueprints/8896/2003-mazda-rx8-coupe-blueprints) 标有 2009 及改绘俯视，前杠不符。[13130](https://getoutlines.com/blueprints/13130/2003-mazda-rx-8-coupe-blueprints) 分辨率更低。这三份候选原图仅留在 auxiliary/，均未用于标定。

[日规前斜照](photos/front-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S010/MA_S010_F001_M001_1_L.jpg)）核对前灯外沿、低位中网、轮拱和前翼子板出风口。[日规后斜照](photos/rear-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S010/MA_S010_F001_M001_2_L.jpg)）核对后窗、短厢盖、灯角、后杠和左右排气。照片为前期同车身目录图，具体选装件以照片为准。对照图按可见轮心和保险杠估算相机透视，使用相同裁切。照片只用于观察造型。

## 建模与复核

[建模脚本](docs/model.py)在独立米制场景中装入四张正交线稿，先构造左右轮拱及内衬，再接侧板、前后围、车肩、机盖和座舱。前后拱顶外缘分别高 842 和 853 mm。灯罩与邻接钣金共边。后窗下沿中线 Z 为 −1735 mm，接入无外置翼短厢盖。两侧对开门玻璃各合成一片，省略窗中立柱、门缝、徽标与灯内纹理。镜座插入车门漆面。仅同片车窗使用连续法线。

Blender 坐标 (X,Y,Z) 转为游戏 (X,Z,−Y)。[网格](../../../src/js/simulation/vehicle-dynamics/rx8-mesh.mjs)保留毫米顶点、逐组索引、玻璃法线及米制窗框轮廓。复用 [86 的通用装配提取脚本](../Toyota-GR86/docs/assembly.mjs)对照实际 makeCar 结果。原厂车身 **544 个三角面**，含底板、内衬、灯组、镜体及外饰，不含车轮。12 个分组逐顶点顺序一致，最大坐标差约 0.00012 mm，只表示导出与装配的数值精度。

[正视](checks/model-front.png) · [侧视](checks/model-side.png) · [后视](checks/model-rear.png) · [俯视](checks/model-top.png)。叠图橙线为外部线稿，蓝线为游戏装配网格。以 [车辆尺寸测试](../../../tests/vehicle-dimensions.test.mjs) 核对灯面正向及 35° 遮挡、镜像灯位、双出排气、街道低翼和 GT 高翼支脚、玻璃与车流装配。车库缩略图对照 DC5、Supra 与 R33。

取候选轮组最大宽 235 mm、最大半径 334.35 mm，前轮在 ±0.56 rad 间等距检查 257 个转向角，后轮直行。按测试中的轮胎截面计算最小径向间隙。

降低量 | 前轮 | 后轮
--- | --- | ---
0 mm | 42.77 mm | 60.65 mm
20 mm | 38.33 mm | 51.79 mm
40 mm | 19.07 mm | 32.59 mm

## 本地复现

使用 Blender 5.2、Node 和带 NumPy、Pillow 的 Python。参考媒体、场景与检查图按项目约定只留本地。新环境先将上方原始线稿和两张照片按本地文件名放回本目录。仓库根目录运行以下命令，先看草模投影，确认后再同步导出的网格和场景。

```sh
d=reference/blueprints/Mazda-RX-8-SE3P
work=$(mktemp -d)
python3 "$d/docs/crop.py"
blender -b --factory-startup --python-exit-code 1 -P "$d/docs/model.py" -- "$work/out"
python3 "$d/docs/checks.py" "$work" draft
cmp "$work/out/rx8/rx8-mesh.mjs" src/js/simulation/vehicle-dynamics/rx8-mesh.mjs
node reference/blueprints/Toyota-GR86/docs/assembly.mjs "$work/game" rx8
python3 "$d/docs/checks.py" "$work" game
```
