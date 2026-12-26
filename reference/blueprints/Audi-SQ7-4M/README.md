# Audi SQ7 TDI 4M · 2017

游戏编号 `sq7`，德国市场改款前五门七座 SUV。资料只供本地建模。车库默认雪邦蓝珠光，按[蓝车侧照](photos/tdi-side.jpg)选用 22 英寸原厂选装轮组。各市场标配有差异。

## 图纸与取点

[奥迪德国 2017 Q7 / SQ7 目录](https://autocatalogarchive.com/wp-content/uploads/2017/06/Audi-Q7-2017-GER.pdf)的[本地完整手册](docs/Audi-Q7-2017-GER.pdf)第 77 页（PDF 第 39 张右页）见[整页原图](source-77.png)。以每 PDF 点 5 像素输出右下 SQ7 TDI 7-Sitzer，未镜像或非等比缩放。侧视两只门把手、独立后门缝、B 柱与俯视两侧门位对应。四图同一组，正后车轮接地齐平，镜体跨度约 402 像素，前后中线和车顶、两侧外轮廓相符，无明显透视汇聚。

| 分图 | 分图内像素基准 | 等比尺 |
|---|---|---|
| [正](front.png) | 中线 228，地面 341 | 车宽 356 px / 1968 mm |
| [后](rear.png) | 中线 226，地面 328 | 车宽 356 px / 1968 mm |
| [侧](side.png) | 前后轴 200、742，地面 341 | 542 px / 2996 mm |
| [俯](top.png) | 车头 26，中线 210，轴距中点按前悬加半轴距定位 | 915 px / 5069 mm |

侧视图轴距占总长约 59.5%，标注值 59.1%，按标注保留前后悬 978 / 1095 mm。车宽不含镜 1968 mm，含镜 2212 mm，高 1741 mm，前后轮距均为 1679 mm。

用手册第 26–29 页[黑车前斜照](photos/front-quarter-black.jpg)、[红车后斜照](photos/rear-quarter-red.jpg)核对六角中网、前后灯转角、尾门玻璃、短顶翼和后杠下沿。两车同代同车身，颜色和轮圈不同，照片不用于测量。第 62–65、76 页提供颜色和轮面参考。
## 原厂轮组与车漆

[德国 2017 年 3 月价目表](https://www.auto-preisliste.de/component/phocadownload/category/1239-audi-q7-4m-2015?download=19435%3A2017-03-preisliste-audi-q7-q7-e-tron-quattro-sq7-tdi%2Famp)和德国目录第 64–65、75 页给出轮组参考。游戏保留轮面和尺寸独立选择，推荐以下搭配。

| 轮面 | 前后轮圈 | 轮胎 | 胎壁高度 | 标称外径 |
|---|---|---|---|---|
| A · 46R Audi Sport 钛灰五 V 星形，亮银切削边 | 10J×22 | 285/35 R22 | 99.75 mm | 758.3 mm |
| B · Tornado | 9.5J×21 | 285/40 R21 | 114 mm | 761.4 mm |
| C · S 平行五双辐 / D · 十组 Y 辐 | 9J×20 | 285/45 R20 | 128.25 mm | 764.5 mm |

[同机位轮组对比](checks/model-wheel-comparison.png)从左至右为实车、旧版 20 英寸、新版 22 英寸。两版共用侧照机位和裁切框。复查时将旧版装配数据保留在工作目录的 `r20/sq7.json`，再运行下文的游戏装配检查并加 `--overlay`。

[奥迪澳洲 SQ7 TDI 配置表第 4–5 页](https://www.australiancar.reviews/_pdfs/Audi_SQ7_4M_Specifications_201612.pdf#page=4)列出 46R 和车身颜色。[车库色卡](checks/model-paints.svg)收录 13 种颜色，含 Audi exclusive 石榴红珠光。数字色值为游戏显示近似，金属漆、珠光等名称沿用目录，未模拟各自漆层的光学特性。

## 参数与近似

手册第 74–75 页给出 3956 cm³ V8 柴油、双涡轮和电动压气机，900 N·m / 1000–3250 rpm，320 kW / 3750–5000 rpm。游戏采用分段线性扭矩，平台首个峰值为 435 PS / 3750 rpm。EU 七座质量 2405 kg 按脚注 3 扣除 75 kg 驾驶员后为 2330 kg。原厂限速 250 km/h，原厂 0–100 km/h 为 4.9 秒。

同代七座[奥迪澳洲技术表第 1 页](https://www.australiancar.reviews/_pdfs/Audi_SQ7_4M_TechnicalData_201612.pdf)补充缸径、行程、压缩比、八挡 tiptronic 齿比、2.848 主减速比与 9J×20、285/45 R20 基准轮组。21 和 22 英寸胎规见德国手册第 75 页。滚动半径、制动盘、重心、悬挂、差速器、增压响应和合成声浪为游戏近似。电动压气机效果并入低转输出。

## 建模与复核

[独立 Blender 场景](docs/4M.blend)以米为单位，内嵌四张正交底图。[建模脚本](docs/model.py)以毫米取点，导出时将 Blender 的 X、Z、−Y 对应到游戏的 X、Y、Z。轮拱内壁封闭，机盖增加中段折线，尾门收进后杠，灯面与周围车漆共用两段平面，玻璃逐片计算法线。车侧玻璃依规范省略中柱。车顶纵轨和灯内细节省略。

这轮复核按专项预算 550 面验收。游戏装配共 **548 个车身三角面**，含镜、灯和一体式顶翼，不计车轮。逐组回读顶点相对导出误差小于 0.001 mm。[四视叠图](checks/model-overlay.png)中橙色为目录，蓝色为装配边线。[灯角](checks/model-lamps.png) · [前后斜视](checks/model-quarters.png) · [左右后斜视](checks/model-rear-quarters.png) · [转动光源](checks/model-light.png)。检查图使用蓝色便于辨认折面。

### 半透明叠图复核

[交互对比页](checks/model-compare.html)可切换七张照片、调整透明度、开关边线和切换模型。[50% 叠图](checks/model-blend-all.png)保留原背景，只在模型投影内等量混合。[轮廓修订对照](checks/model-trace-revision.png)左列 540 面，右列 548 面。黄色标记游戏装配的外缘，青色标记车窗、灯具和饰件边界。两版相机参数完全相同，未对照片做局部变形。

- 低机位和转弯照片中，远侧前杠提前向轮拱收回。在两边进气口各加一道折边，共增加 8 面。按 640 × 400 参考画幅，在低机位图从上向下第 280 像素处，实车右边缘约为 x = 584，模型由 570.0 移至 583.8。转弯图 y = 245 时，模型右边缘由 550.6 移至 555.6。单个截面仅用于定位，不能代表整车误差。
- 正面与户外照用于核对灯罩、进气口上沿及镜壳。同步移动前灯与转向灯的发光位置，保持灯罩外侧包角。侧视复核镜壳长度、侧窗尾角和后杠下沿。后斜和正后复核后窗顶边、短顶翼和牌照位。
- 户外照的远侧前杠仍稍向内收。转向、悬架姿态、轮圈款式和镜头透视也造成局部双影。轴距、轮距、轮胎尺寸均保持原值。

在导出前保存旧版装配到工作目录的 baseline 子目录，保留 sq7.json 和 sq7-glass.json。重建对比页时，在 game 检查命令末尾加 `--overlay`。baseline 对应本轮 540 面原版，before 单独用于早期 500 面修订图。

### 七组同机位照片复核

[照片与最终装配](checks/model-tdi-all.jpg) · [照片、原 500 面、现 548 面](checks/model-tdi-revision.jpg)。每行固定一台透视相机。在 640 × 400 参考画幅选取两轴轮心、车窗角点、灯角、中网或尾门折点，以最小二乘估算方位、俯仰、横滚、投影尺度和距离。相机参数保存在 [checks.py](docs/checks.py) 的 cameras 中。画幅按比例还原到 1024 × 640，不变形。试驾照与宣传照的轮圈、转向、车身姿态和地面阴影不同。转弯照没有模拟悬架压缩，远侧车轮和灯角还有偏差。

照片来自 Le Guide de l’auto 的 [2017 SQ7 TDI 图库](https://www.guideautoweb.com/galeries/37966/audi-sq7-tdi-2017-a-l-essai-cette-semaine/)、[含侧面的第二组图库](https://www.guideautoweb.com/en/galleries/37408/audi-sq7-tdi-all-the-torque-all-the-time/)与[2017 首试](https://www.guideautoweb.com/en/galleries/39778/first-drive-2017-audi-sq7-tdi/)。前两组重叠的照片只用一次。

原照与图号 | 同机位对照 | 观察与调整
---|---|---
[正面 247157](photos/tdi-front.jpg) | [正面](checks/model-tdi-front-revision.jpg) | 原前唇中间上提，补连续下沿并放宽两个侧进气口的外角。
[转弯 247158](photos/tdi-turn.jpg) | [转弯](checks/model-tdi-turn-revision.jpg) | 修正机盖前缘和靠近轮拱的前杠转折。保留中网统一的后倾角。
[低机位 247156](photos/tdi-low.jpg) | [低机位](checks/model-tdi-low-revision.jpg) | 让下唇延伸到轮拱前，减少从低处看到的尖角。
[户外 260375](photos/tdi-road.jpg) | [户外](checks/model-tdi-road-revision.jpg) | 近侧机盖前段过直，增加一段短折面，补齐镜壳内角。
[侧面 240924](photos/tdi-side.jpg) | [侧面](checks/model-tdi-side-revision.jpg) | 减弱风挡到车顶的尖折，调整侧窗后下角与车顶最高点的纵向位置。
[后斜 247155](photos/tdi-rear-quarter.jpg) | [后斜](checks/model-tdi-rear-quarter-revision.jpg) | 后杠银色围边沿两侧收回，保留尾门牌照凹位。
[正后 247162](photos/tdi-rear.jpg) | [正后](checks/model-tdi-rear-revision.jpg) | 扩大四个排气口并降低中央暗色区域，校正下沿比例。

复现三列图时，把上一版的 sq7.json 和 sq7-glass.json 放在工作目录的 before 子目录，再执行下方 game 检查命令。缺少旧版时仅重建两列对照。

### 灯角和中网复核

按第 77 页七座版线稿，沿灯罩与漆面交界取点。前灯内角向中网上沿收窄，尾灯内角靠近尾门中心。侧视中前灯上角向后伸，尾灯上角向前伸。以下取点用侧视图左上角为原点，横坐标沿车头到车尾递增。

| 灯罩外端 | 线稿上角和下角 u（px，近似） | 装配上角和下角 u（px） |
|---|---|---|
| 前灯 | 127 / 106 | 126 / 109 |
| 尾灯 | 856 / 873 | 852 / 871 |

两块折面在灯罩内部共边，灯边与机盖、翼子板或保险杠直接共边，省去原有的窄漆边。同步调整前后杠转角、光源与转向灯位置。六边形中网只留窄边和深色开口，去掉五道横条。[原灯角](checks/model-lamps-before.png)与[修正后灯角](checks/model-lamps.png)使用同一机位，新图只突出灯罩轮廓，排除金属饰边。[原车身](checks/model-quarters-before.png)与[修正后车身](checks/model-quarters.png)均取自游戏装配。

### 原厂手册前脸复核

[实车与游戏装配全车对比](checks/model-photo-full.png)上为原厂照片，下为游戏模型。[前脸局部](checks/model-photo-nose.png)左为实车，右为模型。以第 26–27 页黑色 SQ7 的照片为准，按可见侧两轮、车窗角点、后视镜、灯角及中网边界估计透视相机。原图 1328 × 744 px，方位约 −33.8°、俯角 2.9°、横滚 −0.17°，焦距约 4442 px。两图使用同一裁切框。照片未提供相机标定，轮圈款式、车身高度和光照有差异。远侧灯角和下唇仍有折线近似。

[前脸修订前后](checks/model-grille-revision.png)左列为 500 面旧版，右列为 548 面新版。按第 77 页四视图调整机盖筋线、灯角回折和前杠宽度。六角银框内的深色面统一后倾约 6°，去掉中央凸折。两侧进气口与前杠共边，后视镜壳简化。保留玻璃曲率、尾门牌照凹位和四个排气口。装配计入底板、内衬及饰件，不计车轮和驾驶员。

[前脸多角度检查](checks/model-nose-angles.png)按列从正面转到 80°，按行分别为 −5°、5°、24° 俯角。这张拼图只检查模型，独立的照片对比见上方七组图。每侧前后灯边缘分别在 0°、15°、35°、50°、65°、80° 和 90° 检查遮挡。重建修订前后图时，在 game 检查命令后追加 `--nose` 和旧版装配的 sq7.json 路径，同目录须有旧版 sq7-glass.json。

### 侧面板与后轮拱复核

[后轮拱局部，左旧右新](checks/model-quarter-revision.png) · [整车侧面，上旧下新](checks/model-side-revision.png)。两次游戏装配均沿用同一机位与光照。参照第 28–29 页后斜照及第 77 页侧视图，让窗下腰线与门槛分别延伸至两侧轮拱。车门和后轮拱上方的侧板共面，距中线 960 mm，轮眉最宽处距中线 984 mm。前后轮眉单独外扩，轮拱内壁改用矩形内侧封板。尾灯尖角与轮拱之间增加独立折边，后杠的上下折面沿水平方向相接。排气口贴合下杠。灯罩和光源坐标保持不变。

车身由 510 面调整为 550 面。用双侧射线检查门板、后轮拱上方和尾灯下三段转角。对比图可在 game 检查命令末尾附加上次装配的 sq7.json 路径重建。

### 弧形玻璃与尾门牌照位

[后窗和尾门近景](checks/model-tailgate.png)。对照目录第 28–29 页后斜照和第 77 页尺寸图，前后风挡加入中间截面，每侧车窗在前后排各设一个外凸取点。各片玻璃独立插值法线，检查图使用游戏装配读回的逐顶点法线。玻璃从 28 面增至 48 面。简化车底、车顶和机盖的部分分面后，当时整车共 548 面。

前风挡沿纵向、后窗和侧窗沿竖向测量中点相对两端连线的外凸量。按 tests/vehicle-windows.test.mjs 中的采样位置，前风挡约 12–16 mm、后窗约 10–13 mm、侧窗约 10–19 mm。这些弧度是造型估算。牌照位保留漆面上沿、侧斜面和下沿，内嵌 528 × 112 mm 的深色空白安装面。安装面尺寸按模型取点，未添加牌号。

在项目根目录按 AGENTS.md 的后台流程导出。授权快照与工作区不同时，按审批流程运行下列工作区脚本。先检查草模，确认后再将导出的 sq7-mesh.mjs 和 4M.blend 分别同步至 src/js/simulation/vehicle-dynamics 和本车 docs 目录，最后回读游戏装配。

```sh
python3 tools/blender-bg.py --factory-startup -P reference/blueprints/Audi-SQ7-4M/docs/model.py -- /tmp/sqwork/out
python3 reference/blueprints/Audi-SQ7-4M/docs/checks.py /tmp/sqwork draft
node reference/blueprints/Audi-SQ7-4M/docs/assembly.mjs /tmp/sqwork/game
python3 reference/blueprints/Audi-SQ7-4M/docs/checks.py /tmp/sqwork game
```
