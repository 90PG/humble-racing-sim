# Nissan Skyline GT-R V·spec BNR34（1999）

游戏编号 `r34`，日规双门四驱量产车。[CarSensor 市售配置](https://www.carsensor.net/catalog/nissan/skyline_gt-r/F003/M001G002/) · [Goo-net 齿比与发动机参数](https://www.goo-net.com/catalog/NISSAN/SKYLINE/1501419/)。日规市售 V·spec，整备质量 1560 kg。RB26DETT 直列六缸双涡轮，六速手动，280 PS / 6800 rpm，392.3 N·m / 4400 rpm。前后均为 245/40 R18、9J 六辐轮圈。

长宽高 4600 × 1785 × 1360 mm，轴距 2665 mm，前后轮距 1480 / 1490 mm。前后悬为 930 / 1005 mm。

[车库改前和改后](checks/model-garage.png) · [实车与模型](checks/model-photos.png) · [四视叠图](checks/model-overlay.png) · [斜视](checks/model-quarters.png) · [灯组](checks/model-lamps.png) · [四向光照](checks/model-light.png) · [尾翼切换](checks/model-wing.png)

## 取图与定标

[CAD素材.com 四视图](https://cad-freed-rawingsamples.com/skyline/) · [DXF 压缩包](https://cad-freed-rawingsamples.com/wp-content/uploads/2023/03/skyline-dxf.zip) · [正](front.png) · [侧](side.png) · [后](rear.png) · [俯](top.png)

[取图脚本](docs/drawings.py)读取本地 `../Nissan-Skyline-BNR32/auxiliary/skyline-dxf.zip` 中的 BNR34-1、BNR34-21、BNR34-3、BNR34-4 图块，依次为正、侧、俯、后。脚本在 DXF 毫米坐标中按 0.1 mm 公差离散曲线，直接求截面与线段的交点。侧窗沿实体 `184838` 和 `184834` 取样，后翼子板两道折线取自 `18483C`。俯视图 Z = 350 至 600 mm 的镜壳范围按 300 和 650 mm 两处的车宽插值。

四图均按 0.5 px/mm 输出。前后图的中线与地面交点是 (550, 735)，侧图两轴中点在地面的投影是 (1190, 735)，俯视原点是 (1190, 560)。侧图与俯视图车头向左，两轴中点距车头 2262.5 mm。[原 Outlines 四视图](https://getoutlines.com/blueprints/12725/1999-nissan-skyline-r34-gt-r-v-spec-coupe-blueprints)和[完整原图](source-12725.png)保留作交叉核对。

CarSensor 当期车型目录图用于核对外形和仪表布局，照片未单独标明选装件。[前斜](photos/front-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F003_M001_1_L.jpg)） · [后斜](photos/rear-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F003_M001_2_L.jpg)） · [座舱](photos/cockpit.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F003_M001_3_L.jpg)）。参考媒体仅供本地检查。

按轮心、灯角和车顶配准的前斜机位约为水平 56.72°、俯角 11.08°，后斜为水平 128.7°、俯角 14.43°。完整投影参数见[标定文件](docs/stations.json)。前杠角风道和下唇另用[同期实车照片](https://toprankglobal.jp/picture/vehicle/90818_3.jpg)核对。

## 模型与验收

[车型脚本](docs/model.py) · [共享建模工具](../skyline_coupe.py) · [独立场景](docs/BNR34.blend) · [导出三角面](docs/r34-mesh.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r34-mesh.mjs)

- 方形白色灯罩绕前角后掠，灯眉随翼子板升高。上下格栅以车色横梁隔开，中冷开口内收 32 mm。两边各有独立的转向灯位、内收 22 mm 的风道和下唇槽。
- 机盖两侧折线接入前风挡。车门腰线近水平，后轮前方分出两道向上延伸的折线，在尾灯外角汇合。侧窗下缘向后抬起，尾端与 C 柱之间保留车身色窗框。
- 四圆灯外大内小，内外半径 74 / 98 mm，中心分别距中线 449 / 639 mm、离地 815 / 840 mm。原厂翼由两个短支架托住翼面，两端有独立端板。下方为深色扩散器和左侧双出，尾管翻边为八边形，管腔深 98 mm。

原厂车身 1494 个三角面，拆翼后 1378 面。原厂含车漆 896、底板和饰件 180、车顶 52、窗框 66、玻璃 80、镜壳和镜面 36、格栅及管腔 52、金属件 64、前灯 28、尾灯 40。翼座与行李厢盖共边，拆翼或换翼时封回两个安装孔。轮组和驾驶员另计。

每隔 50 mm 用平面切游戏装配。表中列出相对 DXF [轮廓](docs/profile.json)、[侧窗](docs/side-window.json)和[后肩折线](docs/quarter.json)的绝对偏差，单位为 mm。外轮廓计入原厂翼和前唇，排除后视镜与车轮。所用 DXF 为第三方绘图，数值只衡量模型与该图的贴合度。

| 测量位置 | 截面数 | 修改前平均 | 修改后平均 | 修改后最大 |
| --- | ---: | ---: | ---: | ---: |
| 上轮廓 | 92 | 14.00 | 1.49 | 6.08 |
| 左半宽 | 92 | 27.25 | 1.81 | 6.19 |
| 右半宽 | 92 | 27.25 | 1.81 | 6.19 |
| 每侧窗下沿 / 上沿 | 32 | 53.08 / 20.72 | 0.51 / 1.07 | 1.08 / 3.24 |
| 后肩下缘 / 上缘 | 30 | — | 0.86 / 1.17 | 2.18 / 2.71 |

旧侧窗有一个截面落在分隔处，旧均值按 31 个有效截面计算。现车左右各有一片连续侧窗，32 个截面全部覆盖。

## 复核方法

场景单位为米。网格以两轴中点的地面投影为原点，单位为毫米，X 向左、Y 向上、Z 向前。按项目风格简化标识、门缝和灯内结构，转向信号由游戏独立点亮。轮拱为转向、替换轮胎和降低车身留出空间。机盖与后杠主要折面的两片三角形之间的夹角须小于 0.1°，以免漆面高光出现斜折痕。

在项目根目录操作。取样需要本地参考资料和 ezdxf、Pillow。更改脚本后按项目审批流程通过后台启动器导出到独立目录。

```sh
python3 reference/blueprints/Nissan-Skyline-BNR34/docs/drawings.py /tmp/r34/measure
python3 tools/blender-bg.py --python-exit-code 1 --python reference/blueprints/Nissan-Skyline-BNR34/docs/model.py -- /tmp/r34/export
```

核对取样与导出结果后，将 `BNR34.blend` 放入 `docs/`，`BNR34.json` 存为 `docs/r34-mesh.json`，`r34-mesh.mjs` 同步到 `src/js/simulation/vehicle-dynamics/`。底图、场景、照片与检查图片仅留本地。以下命令读取游戏实装，逐材质核对顶点与三角面，允许的坐标偏差为 0.001 mm。

```sh
node reference/blueprints/Toyota-GR86/docs/assembly.mjs /tmp/r34/live r34
python3 reference/blueprints/skyline_checks.py /tmp/r34/live r34
node --test tests/skyline-body.test.mjs
```

[验收脚本](../skyline_checks.py)需要 NumPy、Pillow 和本地图片，输出 `/tmp/r34/live/r34-error-mm.json`。若保留旧版装配，追加 `--before 旧版装配目录` 可生成[同机位前后对照](checks/model-comparison.png)。叠图蓝线为装配轮廓，橙线为底图。

[返回车型索引](../README.md)

## 市售车加速标定

[《Car Graphic》路试（Wheels 转述的 V·spec 测试）](https://www.whichcar.com.au/features/gt-r-retrospective-skylines-new-limit-nissan-gt-r)记录的 0–100 km/h 为 4.9 秒，静止起步 400 米为 13.1 秒。R32 与 R34 的数据来自不同场次。标定保留目录中的质量、齿比和发动机峰值，按[日产手册](../../gt-r-powertrains.md)读取扭矩曲线和分挡驱动力，结合两项成绩估算起步、换挡和转动惯量。

游戏内用原厂配置、干燥柏油、最佳胎温和驾驶辅助，从静止全油门起步。[物理基线](../../physics-baseline.json)中 0–100 km/h 为 4.81 秒，80–120 km/h 连续加速为 3.32 秒。[直线回归测试](../../../tests/skyline-gtr.test.mjs)中 400 米用时 13.19 秒，按[分挡升挡点](../../gt-r-powertrains.md#各挡升挡点)跑完[四分之一英里](../../gt-r-powertrains.md#实测对照)用时 13.24 秒。

[返回车型索引](../README.md)
