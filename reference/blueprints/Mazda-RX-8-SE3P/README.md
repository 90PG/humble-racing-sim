# Mazda RX-8 Type S · LA-SE3P

[RX-8 日规 13 个版本对照](series.md) · [前后期车身对比](checks/model-series.png)

游戏编号 `rx8`，2003 年 4 月日本市场首发，四门四座、前中置后驱、6MT，无外置尾翼。[马自达发布资料](https://newsroom.mazda.com/ja/publicity/release/2003/200304/0409.html)与[Goo-net 规格](https://www.goo-net.com/catalog/MAZDA/RX8/10003877/)。

[修前修后](checks/model-revision.png) · [线稿对比](checks/model-overlay-revision.png) · [四角投影](checks/model-quarters.png) · [前后斜照对照](checks/model-photo-comparison.png) · [四视叠图](checks/model-overlay.png) · [灯罩边界](checks/model-lamps.png) · [左右后斜视](checks/model-rear-quarters.png) · [旋转光源](checks/model-light.png) · [Blender 场景](docs/SE3P.blend) · [车型索引](../README.md)

## 原型与装配

- 长、宽、高 4435 × 1770 × 1340 mm，轴距 2700 mm，前后轮距 1500 / 1505 mm。前后悬依侧视取 830 / 905 mm。以两轴中点的地面投影为原点，车头朝 +Z，车顶朝 +Y。轮心 X 为 ±750 / ±752.5 mm，Z 为 +1350 / −1350 mm，车身两端 Z 为 +2180 / −2255 mm。
- A 前期18寸宽五辐 · B 后期17寸侧翼五辐 · C 后期18寸转子十辐 · D RS 19寸锻造十辐。A 款采用 225/45 R18、8J。
- 整备质量 1310 kg。13B-MSP RENESIS 自吸双转子，654 × 2 cm³，250 PS（184 kW）/ 8500 rpm，216 N·m / 5500 rpm。六个前进挡为 3.760、2.269、1.539、1.187、1.000、0.843，倒挡 3.564，终传 4.444，后桥 LSD。日规电子限速设定为 180 km/h，游戏默认关闭限速器。
- 红区 9000 rpm，仪表采用中央转速和数字车速。[声音模型](../../../src/js/presentation/audio/474-audio.js)按两只转子每轴转合计两次点火，在 720° 周期排布四个脉冲。沿用现有排气合成器近似声浪。曲线中间点、限转、差速器锁止、制动、悬挂、风阻和车流权重含游戏估值。[物理基线](../../physics-baseline.json)原厂沥青路面 0–100 km/h 为 6.17 s，80–120 km/h 连续加速 4.13 s，均为游戏模拟。

## 线稿与实车

四视图采用[马自达技术报告 2003 年第 21 期第 39 页图 1](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2003/2003_no007.pdf#page=2)。用 [crop.py](docs/crop.py) 从[原始 PDF](source-mazda-2003-no007.pdf)提取 253 × 336 原图，按 [versions.py](docs/versions.py) 的像素边界等比裁切。正后车宽均约 90 px 对应 1770 mm，侧视轴心 49.5 / 186.5 px 对应 2700 mm，俯视长 225.7 px 对应 4435 mm。每像素约 20 mm。[旧预览](auxiliary/source-findblueprints.jpg)的尾杠与灯组属改款外形，已移出前期标定。

[前照](photos/front-uk.jpg)、[侧照](photos/side-uk.jpg)、[后照](photos/rear-uk.jpg)借同车英规照片核对灯角及尾管，中央保留日规暗色转子形嵌件。

另查 [Outlines 7422](https://getoutlines.com/vector-drawings/7422/2002-2008-mazda-rx-8-blueprints) 的侧图轮心间距约 175 px、全长 276 px，比例偏大。[8896](https://getoutlines.com/blueprints/8896/2003-mazda-rx8-coupe-blueprints) 标有 2009 及改绘俯视，前杠不符。[13130](https://getoutlines.com/blueprints/13130/2003-mazda-rx-8-coupe-blueprints) 分辨率更低。这三份候选原图仅留在 auxiliary/，均未用于标定。

[日规前斜照](photos/front-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S010/MA_S010_F001_M001_1_L.jpg)）核对前灯外沿、低位中网、轮拱和前翼子板出风口。[日规后斜照](photos/rear-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S010/MA_S010_F001_M001_2_L.jpg)）核对后窗、短厢盖、灯角、后杠和左右排气。照片为前期同车身目录图，具体选装件以照片为准。对照图按可见轮心和保险杠估算相机透视，使用相同裁切。照片只用于观察造型。

## 建模与复核

[修前修后](checks/model-revision.png)和[四视叠图对比](checks/model-overlay-revision.png)左列为原装配，右列为本次装配。统一用速度红、原厂五辐轮、相同灯光和等比投影。三对斜侧图的方位角 / 俯角分别为 59° / 14°、90° / 2°、143° / 9°，从车头向车辆左侧量方位角。叠图橙色为线稿，蓝色为装配网格。

### 本次修订

前期车身从 1472 减至 1312 个三角面，合并轮拱下沿、轮罩内侧、门把手及侧标志灯周边的碎面。前杠收窄中网，下部进气口加宽。后杠以两侧斜肋分隔横向格栅和尾管凹槽。前期双尾管口径取 [76 mm](https://minkara.carview.co.jp/userid/270702/car/164232/380324/note.aspx)，中心 (±613,348,−2105) mm。后期按[马自达改款资料第 2 页](https://news.mazdausa.com/download/2009-RX-8-Release.pdf#page=2)取 90 mm，中心 (±613,302,−2160) mm。中心坐标依线稿和实车估读，内腔深 102 mm。

[灯具叠图](checks/model-lamps-revision.png)按正、后、侧视核对。下表为正半车灯罩与水平面相交范围，单位 mm，纵向距离取绝对值。

灯具 | 高度 | 距中线 | 距轴距中点
--- | ---: | ---: | ---:
前灯 | 607 | 444–644 | 1858–2003
前灯 | 648 | 477–756 | 1756–1960
前灯 | 686 | 508–771 | 1709–1919
尾灯 | 800 | 382–707 | 1987–2154
尾灯 | 840 | 396–745 | 1904–2155
尾灯 | 880 | 418–739 | 1859–2152

[共用尾灯叠图](checks/model-tail-series2.png)采用后期线稿，左侧为正后视，右侧为侧视。蓝线取自实装可见灯面，橙线为线稿。

更多版本的轮圈、装配面数、转向和降低车身后的间隙见[车系复核表](series.md)。

## 本地复现

使用 Blender 5.2、Node 和带 NumPy、PyMuPDF、Pillow 的 Python。参考媒体、场景和检查图按项目约定保留在本机。新环境需先按本目录文件名放回原始线稿和照片。已核准快照可单独运行 `/Users/junhao/.codex/blender-racing/export Mazda-RX-8-SE3P`。本次脚本有变动，旧快照仍会生成旧车壳，复现本次模型按项目审批流程运行工作区脚本。

```sh
d=reference/blueprints/Mazda-RX-8-SE3P
work=$(mktemp -d)
python3 "$d/docs/crop.py"
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$d/docs/model.py" -- "$work/out"
python3 "$d/docs/checks.py" "$work" draft
cmp "$work/out/rx8/rx8-mesh.mjs" src/js/simulation/vehicle-dynamics/rx8-mesh.mjs
node reference/blueprints/Toyota-GR86/docs/assembly.mjs "$work/game" rx8
python3 "$d/docs/checks.py" "$work" game
```

返修前可先运行 `node reference/blueprints/Toyota-GR86/docs/assembly.mjs "$work/before" rx8` 保存原装配。核对独立导出目录的草模后再同步网格和场景。若有 `before` 数据，最后一步会同时生成同机位返修对照图。
