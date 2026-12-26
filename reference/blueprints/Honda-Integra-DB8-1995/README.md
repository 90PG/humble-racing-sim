# Honda Integra Type R DB8 四门硬顶 · 96 spec.R 前期

在车库搜 `DB8 前期`，或打开 DB8 车系卡选择 `96 spec.R`。本车编号为 `db8r96`，对应 1995 年 10 月的日规 E-DB8。与[同车身后期版](../Honda-Integra-DB8/README.md)及[同年款 DC2](../Honda-Integra-DC2-1995/README.md)分别保存车漆、轮圈、尾翼和调校。

[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=db8r96&drive=manual&autostart=1&imagery=0) · [四款对照](../Honda-Integra-DB8/checks/model-variants.png) · [四孔与五孔](../Honda-Integra-DB8/checks/model-wheels.png) · [同机位车身](../Honda-Integra-DB8-1995/checks/model-bodies.png) · [前后期轮组与后杠](../Honda-Integra-DB8/checks/model-rear-detail.png) · [Blender 工程](docs/DB8-1995.blend)

![DB8 96 spec.R 车身四角视图](checks/model-views.png)

## 版本与原厂数据

本田于 [1995 年 8 月公布、10 月 16 日发售](https://global.honda/jp/news/1995/4950824.html)日规 Type R。车库的年份按首发日期写作 1995，`96 spec.R` 是前期规格的通称。车重取[首发规格表](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-012.html)中四门硬顶的基础值，未加算 ABS、SRS 和空调。

| 项目 | E-DB8 · 96 spec.R |
| --- | --- |
| 长 × 宽 × 高 | 4525 × 1695 × 1355 mm，宽度不含后视镜 |
| 轴距、前 / 后悬 | 2620 mm，915 / 990 mm |
| 前 / 后轮距 | 1480 / 1470 mm |
| 整备质量、最低离地间隙、最小转弯半径 | 1100 kg，130 mm，5.4 m |
| 发动机 | B18C 自然吸气直列四缸，1797 cm³，缸径 × 行程 81 × 87.2 mm，压缩比 11.1∶1 |
| 峰值输出 | 147 kW（200 PS）/ 8000 rpm，181 N·m / 7500 rpm |
| 传动 | 前驱、螺旋齿限滑差速器、5MT，终传 4.400 |
| 一至五挡、倒挡 | 3.230 / 2.105 / 1.458 / 1.107 / 0.848，倒挡 3.000 |
| 四轮原配 | 195/55 R15，公称外径 595.5 mm，15 × 6J，银色八辐 |
| 螺栓孔距 | 4 × 114.3 mm，原厂偏距 +50 mm |
| 悬架与制动盘 | 前后双叉臂，前通风、后实心，前 262 × 21、后 239 × 9 mm |
| 车漆 | 冠军白、格拉纳达黑珍珠、时尚银，默认时尚银 |

### 轮组与制动

[轮圈规格出处](https://dc2.club16.net/about)与本田[前期资料](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-012.html)和[后期公告](https://global.honda/jp/news/1998/4980129-1.html)交叉核对。两代都用直径 114.3 mm 的螺栓分布圆。本车四孔等分 90°，轮圈外唇较宽。后期为五孔十辐，换装更大的制动盘。 轮心红 H、螺母和暗色孔座均由[轮组装配器](../../../src/js/presentation/three-renderer/car-wheels.mjs)生成。换样式或直径时保留本车的孔数和分布圆。偏距只作资料记录，轮心按前后轮距布置。

[轮组参数](wheels.json)中的 A 为原配，B、C、D 为游戏备选款。[制动盘资料](brakes.json)逐轴列出尺寸与来源。前盘按四孔车型目录，后盘直径取 239 mm，后盘厚度和卡钳外形为估计。 轮胎滚动半径按游戏负载近似计算。

### 动力与仪表

- [本田发动机曲线](docs/source-008-009.jpg)和[行驶性能图](docs/source-008-010.jpg)来自[首发规格页](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-012.html)。按首发曲线估读 2000、4000、6000 rpm 分别约 146、160、170 N·m。7500 rpm 用原厂 18.5 kgf·m 折算后取整。 8000 rpm 取 175.468 N·m，保证相邻插值段的峰值为 200 PS。按[发动机说明](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-003.html)从 8400 rpm 起标红。怠速 900 rpm、8600 rpm 断油、180 km/h 限速和曲线两端为游戏设定。
- [模拟参数](../../../src/js/simulation/vehicle-dynamics/310-car-specs.mjs)中的轴荷、重心高度、风阻、弹簧及阻尼、限滑锁止量和换挡响应为调校值。原厂状态的[物理基线](../../physics-baseline.json)测得 0–100 km/h 约 7.00 s，80–120 km/h 约 4.60 s，仅用于游戏回归检查。
- [四连表照片](photos/cluster.jpg)取自本田 1995 年 Type R 图片 `am199508_intg23_02004H`。黑底、黄针、暖色刻度，左转速 10000 rpm，右车速 180 km/h。两侧小表显示实时转速和车速，窄屏保留双主表。车漆和轮圈颜色按发布照近似。

## 四视图与取点

[本田 Integra Fact Book 1995.08，Type R 尺寸图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-011.html)按三门与四门分两组。侧视能辨出独立后门和两只把手，每侧把手在 Z = −91、−1108 mm。比三门多出的 145 mm 分给轴距 50 mm 和后悬 95 mm。后窗更陡，厢盖更长，尾灯内缘向外收。 正后视通过同组图号、灯组和轮廓辨认。保留 JPEG 原件，逐张按原像素转为 PNG，未裁切、镜像或拉伸。多版本共用图由相对链接引用。按当年图纸对齐 15 英寸四孔轮组及无横槽后杠。

图像原点在左上，u 向右，v 向下。侧视和俯视的车头朝左。正、后视独立以不含后视镜的车宽等比定标，按车身中线和两轮接地点定位。左右车肩和镜壳外缘相对中线对称，前后视均为水平投影。侧视按轮心定轴距，俯视按前后杠定总长。

| 底图 | 原始文件 | 像素定位 | 像素 / mm |
| --- | --- | --- | --- |
| [正视](front.png) | [008-006](source-008-006.jpg) · [本田原图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/image3/008-006.jpg) | 中线 148.5，地面 178 | 199 / 1695 |
| [侧视](side.png) | [008-007](source-008-007.jpg) · [本田原图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/image3/008-007.jpg) | 前 / 后轮心 148、461，地面 207.5 | 313 / 2620 |
| [后视](rear.png) | [008-008](source-008-008.jpg) · [本田原图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/image3/008-008.jpg) | 中线 149.5，地面 183.5 | 201 / 1695 |
| [俯视](top.png) | [008-005](source-008-005.jpg) · [本田原图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/image3/008-005.jpg) | 车头 15，中线 128 | 537 / 4525 |

[正、后视叠图](checks/model-ends.png) · [侧、俯视叠图](checks/model-profiles.png) · [转动光源检查](checks/model-lighting.png) · [前后杠与灯组](checks/model-bumper.png)

游戏坐标用 mm 表示，以两轴之间的地面中点为原点，X 向车左、Y 向上、Z 向车头。前杠 Z = 2225，后杠 Z = −2300。车轮中心 Z = ±1310。车身最大半宽 847.5 mm，含后视镜总宽 1936 mm。裙边离地 155 mm，与整车最低点分开处理。

| 车漆外缘检查 | 取点位置（mm） | 俯视半宽读数（mm） |
| --- | --- | --- |
| 前杠向后 | 50、100、150、200、250、300、400、500、600、750 | 480、615、699、750、775、792、817、834、851、850 |
| 车身中部 Z | 1000、500、0、−500、−1000 | 848、848、848、848、848 |
| 后杠向前 | 100、180、250、300、400、500、650、800 | 726、780、799、807、818、830、845、850 |

[尺寸测试](../../../tests/vehicle-dimensions.test.mjs)对左右车漆面分别切片，排除镜壳与轮胎，遮挡处沿相邻外缘估读。每像素约 8.4 mm，给图线宽度和折面近似留出 20 mm 容差。最大偏差约 15 mm，在后杠向前 180 mm。在 X = 0 / ±400 mm 采样，前挡下沿、前挡上沿、后窗上沿、后窗下沿的 Z 依次为 1061 / 1020、142 / 117、−1028 / −1006、−1820 / −1780 mm。每条边前后各偏移 25 mm 投射检查，确认玻璃与车顶、机盖或厢盖交界。

## 造型与同机位核对

- 前脸保留日规窄灯、低前唇、上下两道进气口和两侧开口。车头与车尾的红底银 H 分层。灯罩按项目规范采用连续单色面，前期卤素前灯的亮度为游戏表现值。每侧用一片连续玻璃，门数通过侧窗长度、车柱位置和把手数量辨认。
- 后杠为独立牌照凹槽，左右保持车漆面，底边收紧。 槽底比后杠最外点内收 63 mm，牌照内收 56 mm。高翼支座接入厢盖，拆翼后补齐两处开口。改装翼座以 X = ±485 mm、Y = 955 mm、距车尾 264 mm 定位。
- 右侧单出尾管切入后杠下沿，管口中心为 (−395, 275, −2242) mm。十边形外径 92 mm、内径 81 mm，内口再退 3 mm。按照片和图纸估算管径及内收量，金属管壁、暗色内口与开孔随车壳一起导出。

本田 [1995 年图片库](https://global.honda/jp/news/1995/4950824/image_download.html) 的 `am199508_intg19_01001`、`01002` 为四门硬顶前后斜照。EPS 用 Ghostscript `-dEPSCrop -sDEVICE=jpeg -r300` 转存，检查时仅去掉下方图注。

[实车与模型并排](checks/model-photo.png) · [轮廓叠图](checks/model-alignment.png)

按轮心、车顶和灯角估计机位，统一透视与缩放。角度以度为单位，0° 正前、90° 侧面、180° 正后。表内位置对应裁切前的原图，裁切范围见[检查脚本](docs/checks.mjs)。

| 参照 | 偏航 / 俯仰 / 滚转 | 距离（m） | 像素 / m | u，v |
| --- | --- | --- | --- | --- |
| [本田 96 前斜](photos/front-96.jpg) | 40.96 / -1.003 / -.846 | 33.721 | 320.56 | 726.98，376.18 |
| [本田 96 后斜](photos/rear-96.jpg) | 142.275 / -.088 / .704 | 27.736 | 319.05 | 680.03，367.70 |

## Blender 与实装验收

[本车脚本](docs/model.py)载入四张正交底图，调用 [DC2 / DB8 建模脚本](../integra_dc2.py)生成车身，沿用 [DC5 的尾管及导出工具](../integra_dc5.py)。[按材质展开的三角形](docs/db8r96-mesh.json)与[游戏网格](../../../src/js/simulation/vehicle-dynamics/db8r96-mesh.mjs)用同一份顶点数据。检查脚本按材质组逐点核对实装位置，最大偏差小于 0.001 mm。

精细档上限 1500 面。原厂 `model.shell` 共 **1048 个三角面**，拆下原厂翼后 1012 面。轮胎、轮圈、制动件和驾驶员另计。排除把手、车牌、徽标和前格栅贴面后，封闭主体含 958 面、1437 条边，每边由两个三角面共用。

| 材质组 | 三角面 |
| --- | ---: |
| 车漆（含原厂翼） / 窗框 / 车顶 | 506 / 60 / 20 |
| 玻璃 / 镜面 / 镜壳 | 61 / 12 / 14 |
| 前灯 / 尾灯 | 34 / 40 |
| 内衬与饰板 / 牌照与把手 | 159 / 20 |
| 金属尾管 / 进气口与管腔 | 44 / 54 |
| 红底 / 银色标志 | 4 / 20 |

在项目根目录按 [Blender 后台流程](../../../AGENTS.md)导出到独立目录。受信启动器尚未收录新车型时，工作区脚本经现有审核流程运行。对照图需要能加载 Playwright 的 Node 与 Chrome。

```sh
dir=reference/blueprints/Honda-Integra-DB8-1995
out=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P "$dir/docs/model.py" -- "$out"
node "$dir/docs/checks.mjs" "$out" --raw
cmp "$out/db8r96-mesh.json" "$dir/docs/db8r96-mesh.json"
cmp "$out/db8r96-mesh.mjs" src/js/simulation/vehicle-dynamics/db8r96-mesh.mjs
node "$dir/docs/checks.mjs" "$out"
```

原图、照片、Blender 工程与检查图只用于本地建模，游戏包使用导出的网格与车辆参数。
