# Nissan Skyline GT-R BCNR33（1995）

车型编号 `sport95` · 长 × 宽 × 高 4675 × 1780 × 1360 mm · 轴距 2720 mm · 前后悬 949 / 1006 mm

[车库改前和改后](checks/model-garage.png) · [实车与模型](checks/model-photos.png) · [四视叠图](checks/model-overlay.png) · [斜视](checks/model-quarters.png) · [灯组](checks/model-lamps.png) · [四向光照](checks/model-light.png) · [尾翼切换](checks/model-wing.png)

## 取图与定标

[1996 双门四视图](https://getoutlines.com/blueprints/7196/1996-nissan-skyline-r33-gt-r-coupe-blueprints) · [原始 GIF](source-r33-1996.gif) · [正](front.png) · [侧](side.png) · [后](rear.png) · [俯](top.png) · [1995 双门图](https://getoutlines.com/blueprints/16307/1995-nissan-skyline-gt-r-r33-coupe-blueprints) · [1995 原图](source-r33-1995.png)

以 1995 年日规 GT-R 为准。1996 年图的分辨率更高，用它提取截面，再用 1995 年图核对后窗、车尾和原厂高翼。侧视前后轮心横坐标 282 / 1025 px，地面在第 380 行。用轴距定标后每像素约 3.66 mm，图上的车顶约高 1369 mm，模型取市售车的 1360 mm。正后图去掉镜壳后车身宽约 508 px，分别在第 293 和 312 列对中。

俯视图车长从第 24 列到第 1293 列，最宽处约 510 px，长宽比例与实车有出入。叠图保持原图等比，按全长对齐，所以两边最宽处各有约 13 px 的差距。[取样脚本](docs/drawings.py)计算半宽时按 1780 mm 还原横向比例，沿前后轴处的中点连线分别读取两侧。后视镜遮挡的 Z = 400 至 500 mm 用 350 和 550 mm 处的车身外沿插值。

[CarSensor 前斜](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F002_M001_1_L.jpg)和[后斜](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F002_M001_2_L.jpg)用于校对轮心、灯角、车顶和翼座。[同期实车前杠](https://toprankglobal.jp/picture/vehicle/105882_9.jpg)用于确认下唇风道。目录图的前斜机位估计为水平 46.9°、俯角 5.62°，后斜从另一侧看，水平 −129.9°、俯角 9.5°。完整投影参数见[标定文件](docs/stations.json)。[本地照片](photos/)中的座舱图仅供内饰参考。

## 模型与验收

[车型脚本](docs/model.py) · [共享建模工具](../skyline_coupe.py) · [独立场景](docs/BCNR33.blend) · [导出三角面](docs/r33-mesh.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r33-mesh.mjs)

- 车头的窄梯形格栅接两片向外收尖、转进翼子板的白色灯罩。前牌照宽 330 mm、高 165 mm，中冷开口内收 43 mm，角风道内收 26 mm。深色下唇另开两条窄槽。
- 机盖从鼻端向风挡逐段隆起。长侧窗末端转圆，玻璃沿后肩缓慢上扬。后轮上方的折面通过腰线接回前门，车门下沿留浅压条和外翻裙边。
- 车尾保留深色横饰条。四圆灯内外半径为 65 / 68 mm，中心分别距中线 431 / 594 mm、离地 777 / 783 mm。高翼两端的斜端板直接承重。左侧两根尾管各有八边形翻边和 98 mm 深的管腔。

原厂车身 1498 个三角面，拆翼后 1422 面。原厂含车漆 815、底板和饰件 248、车顶 52、窗框 70、玻璃 84、镜壳和镜面 36、格栅及管腔 58、金属件 67、前灯 28、尾灯 40。翼座与行李厢盖共边，拆翼或换翼时封回两个安装孔。轮组和驾驶员另计。

每隔 50 mm 用平面切游戏装配。表中列出相对[轮廓](docs/profile.json)、[侧窗](docs/side-window.json)和[腰线](docs/waist.json)的绝对偏差，单位为 mm。外轮廓计入原厂翼和前唇，排除后视镜与车轮。读数描述对这套线稿的贴合度，精度受像素与图纸比例限制。

| 测量位置 | 截面数 | 修改前平均 | 修改后平均 | 修改后最大 |
| --- | ---: | ---: | ---: | ---: |
| 上轮廓 | 93 | 29.01 | 2.72 | 9.15 |
| 左半宽 | 93 | 24.83 | 2.28 | 10.64 |
| 右半宽 | 93 | 26.42 | 1.91 | 10.17 |
| 每侧窗下沿 / 上沿 | 34 | 45.86 / 11.83 | 0.19 / 0.40 | 0.56 / 1.49 |
| 腰线 | 60 | — | 1.33 | 3.47 |

旧侧窗有两个截面落在分隔处，旧均值按 32 个有效截面计算。现车左右各有一片连续侧窗，34 个截面全部覆盖。

## 复核方法

场景单位为米。网格以两轴中点的地面投影为原点，单位为毫米，X 向左、Y 向上、Z 向前。按项目风格简化标识、门缝和灯内结构，转向信号由游戏独立点亮。轮拱为转向、替换轮胎和降低车身留出空间。机盖与后杠主要折面的两片三角形之间的夹角须小于 0.1°，以免漆面高光出现斜折痕。

在项目根目录操作。取样需要本地参考资料和 Pillow。更改脚本后按项目审批流程通过后台启动器导出到独立目录。

```sh
python3 reference/blueprints/Nissan-Skyline-BCNR33/docs/drawings.py /tmp/r33/measure
python3 tools/blender-bg.py --python-exit-code 1 --python reference/blueprints/Nissan-Skyline-BCNR33/docs/model.py -- /tmp/r33/export
```

核对取样与导出结果后，将 `BCNR33.blend` 放入 `docs/`，`BCNR33.json` 存为 `docs/r33-mesh.json`，`r33-mesh.mjs` 同步到 `src/js/simulation/vehicle-dynamics/`。底图、场景、照片与检查图片仅留本地。以下命令读取游戏实装，逐材质核对顶点与三角面，允许的坐标偏差为 0.001 mm。

```sh
node reference/blueprints/Toyota-GR86/docs/assembly.mjs /tmp/r33/live sport95
python3 reference/blueprints/skyline_checks.py /tmp/r33/live sport95
node --test tests/skyline-body.test.mjs
```

[验收脚本](../skyline_checks.py)需要 NumPy、Pillow 和本地图片，输出 `/tmp/r33/live/sport95-error-mm.json`。若保留旧版装配，追加 `--before 旧版装配目录` 可生成[同机位前后对照](checks/model-comparison.png)。叠图蓝线为装配轮廓，橙线为底图。

[返回车型索引](../README.md)

## 尺寸与轮组依据

[Nissan Skyline GT-R R33](https://www.carsensor.net/catalog/nissan/skyline_gt-r/F002/M001G001/)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1480 / 1490 | 245/45 R17 · 245/45 R17 | 9J / 9J

## 市售车动力标定

[1995 年日规标准版](https://www.goo-net.com/catalog/NISSAN/SKYLINE/1501496/)整备质量 1530 kg，五速手动。峰值为 280 PS / 6800 rpm 和 367.7 N·m / 4400 rpm，曲线形状参考[同代 1998 年手册](../../gt-r-powertrains.md)。[游戏物理基线](../../physics-baseline.json)中 0–100 km/h 为 5.18 秒，80–120 km/h 连续加速为 3.39 秒。

按 [MotorTrend 的原装 1995 款路试](https://www.motortrend.com/reviews/nissan-skyline-gt-r)模拟一挡 6000 rpm 起步。游戏内静止起步 400 米为 13.48 秒，按[分挡升挡点](../../gt-r-powertrains.md#各挡升挡点)跑完[四分之一英里](../../gt-r-powertrains.md#实测对照)用时 13.53 秒。该刊实测 13.58 秒，未注明具体配置，尾速差异见路试对照。
