# Nissan Skyline GT-R BCNR33

车型编号 `sport95` · 长 × 宽 × 高 4675×1780×1360 mm · 轴距 2720 mm

分图取自 1996 年双门图，另保留 1995 年版用于核对。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 模型与验收

侧视图前后轮心横坐标约 282 / 1025 px，前悬 / 后悬为 949 / 1006 mm。用 1995 年双门图交叉核对车顶弧线和后侧窗，按实车照片保留外端收窄的前灯、角进气口内的圆灯、后围中央深色饰板和带斜端板的高翼。四个尾灯的内外半径约 65 / 68 mm。

[截面与底图坐标](docs/stations.json) · [车型入口](docs/model.py) · [共享建模脚本](../skyline_coupe.py) · [本地场景](docs/BCNR33.blend) · [原始三角面](docs/r33-mesh.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r33-mesh.mjs)

按项目后台审核流程运行车型入口，输出到独立目录。场景单位为米，游戏网格以两轴中点为原点，单位为毫米，X 向左、Y 向上、Z 向前。核对后将 `BCNR33.blend` 放入 `docs/`，将 `BCNR33.json` 存为 `docs/r33-mesh.json`，并同步 `r33-mesh.mjs`。底图、场景和检查图片按项目约定留在本地。

原厂车身 1680 个三角面，包含灯组、玻璃、后视镜、轮拱内衬、可拆尾翼和左侧双出排气，不含车轮和驾驶员。以下命令从项目根目录提取游戏装配，对照源网格逐组检查位置，容差 0.001 mm。

```sh
node reference/blueprints/Toyota-GR86/docs/assembly.mjs /tmp/skyline-checks sport95
python3 reference/blueprints/skyline_checks.py /tmp/skyline-checks sport95
```

[四视叠图](checks/model-overlay.png) · [左右斜视](checks/model-quarters.png) · [实车对照](checks/model-photos.png) · [灯组](checks/model-lamps.png) · [四向光照](checks/model-light.png)

叠图中蓝线为游戏装配，橙线为底图。照片机位由轮心和车身轮廓估算。轮拱为转向和降低车身留有余量，门缝、标识和灯内光学结构做了简化。

## 图源

- [source-r33-1996.gif](source-r33-1996.gif) · 1316 × 1340 px · [出处](https://getoutlines.com/blueprints/7196/1996-nissan-skyline-r33-gt-r-coupe-blueprints) · 正视 · 侧视 · 后视 · 俯视
- [source-r33-1995.png](source-r33-1995.png) · 882 × 1008 px · [出处](https://getoutlines.com/blueprints/16307/1995-nissan-skyline-gt-r-r33-coupe-blueprints)

[返回车型索引](../README.md)

## 相关资料

- [front-three-quarter](photos/front-three-quarter.jpg)（原项目取样，原始网址待核，仅供同代外观参考）
- [rear-three-quarter](photos/rear-three-quarter.jpg)（原项目取样，原始网址待核，仅供同代外观参考）
- [cockpit](photos/cockpit.jpg)（原项目取样，原始网址待核，仅供同代外观参考）
- [实车照片](photos/)（3 份）
- [模型与验收对照](checks/)


## 尺寸与轮组依据

[Nissan Skyline GT-R R33](https://www.carsensor.net/catalog/nissan/skyline_gt-r/F002/M001G001/)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1480 / 1490 | 245/45 R17 · 245/45 R17 | 9J / 9J

## 市售车动力标定

[1995 年日规标准版](https://www.goo-net.com/catalog/NISSAN/SKYLINE/1501496/)整备质量 1530 kg，五速手动。峰值为 280 PS / 6800 rpm 和 367.7 N·m / 4400 rpm，曲线形状参考[同代 1998 年手册](../../gt-r-powertrains.md)。[游戏物理基线](../../physics-baseline.json)中 0–100 km/h 为 5.18 秒，80–120 km/h 连续加速为 3.39 秒。

按 [MotorTrend 的原装 1995 款路试](https://www.motortrend.com/reviews/nissan-skyline-gt-r)模拟一挡 6000 rpm 起步。游戏内静止起步 400 米为 13.48 秒，按[分挡升挡点](../../gt-r-powertrains.md#各挡升挡点)跑完[四分之一英里](../../gt-r-powertrains.md#实测对照)用时 13.53 秒。该刊实测 13.58 秒，未注明具体配置，尾速差异见路试对照。
