# BMW M3 Sedan (E90, 2009)

游戏编号 `e90m3`，7DCT，欧规后驱。[E9x 全系列与复核步骤](../BMW-E92-335i/docs/E9x.md) · [车辆](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)

## 车辆设定

- S65B40，3.999 L，420 PS（309 kW）/ 8300 rpm，400 N·m / 3900 rpm。另见 [S65 培训手册](docs/s65-training.pdf#page=48)。
- 欧规整备质量 1700 kg。长、宽、高为 4580 × 1817 × 1447 mm，轴距 2761 mm，前后轮距 1540 / 1539 mm。模型前后悬取 805 / 1014 mm。
- 前进挡 4.78 / 2.933 / 2.153 / 1.678 / 1.39 / 1.203 / 1，倒挡 4.454，主减速比 3.154。后桥用预载和加减速锁止率近似 M 可变差速锁。
- 前 245/40 R18，8.5J，后 265/40 R18，9.5J。轮面 A 至 D 依次为 219M · 18″、220M · 19″、359M · 19″、260M · 18″，按当前轮组尺寸缩放。前后通风盘分别为 360 × 30 和 350 × 24 mm。
- 默认漆色为英特拉格斯蓝（A30）。排气为双边四出，管口与后围开孔在同一份模型中制作。

[M DKG 技术附表，第 17 页](https://www.press.bmwgroup.com/global/article/attachment/T0012025EN/16683#page=17)。原厂 0–100 km/h 为 4.7 s，游戏原厂物理基线为 4.89 s。额定点以外的扭矩、传动效率、换挡点、轮胎滚动半径、风阻、悬架、配重和声学管路为游戏估算。定位数据中的同平台参考值逐项标在 `steering.json`。

## 线稿与实车

2009 年美规 M3 Sedan，[BMW 手册](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%20M3_2009.pdf#page=31) 第 31 页，[本地原件](source-M3_2009.pdf#page=31)。参照第 11 页[前斜照](photos/front-quarter-2009-E90-M3.jpg)和第 9 页[后斜照](photos/rear-quarter-2009-E90-M3.jpg)。

采用四门 M3 专属侧围、短厢盖和改款尾灯。前脸按 M3 双门造型，车身长度、后窗和行李厢按三厢图单独制作。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)。分图按 PDF 坐标等比输出，像素原点在左上角。正后视按不含后视镜的车宽标定，侧视按轴距，俯视按车长。不同视图独立定标。

| 视图 | 对齐基准 | 原点 u, v（像素） | 像素/mm |
|---|---|---:|---:|
| 前 | 车身中线与地面 | 414.00, 538.47 | 0.31106 |
| 后 | 车身中线与地面 | 411.30, 574.02 | 0.31057 |
| 侧 | 轴距中点与地面 | 799.56, 549.90 | 0.31430 |
| 俯 | 轴距中点与车身中线 | 798.40, 366.30 | 0.31343 |

## 建模与验收

[底图取点](docs/e9x_refs.py) · [车身截面](docs/panels.py) · [Blender 导出](docs/model.py) · [本地场景](docs/e90m3.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/e90m3-mesh.mjs) · [装配核对](docs/checks.py)

通过项目后台启动器在独立目录中导出，再从 Three.js 原厂装配提取各部件，按顶点顺序与源网格逐一核对。车身为精细档 **1362 个三角面**，不含轮组及驾驶员。原厂小尾翼可拆，拆除后为 1310 面，保留完整厢盖。两侧各为一整片连续玻璃，无分隔或覆盖物。头灯沿用改款前 E92 335i Coupé 的轮廓，车顶、后窗和厢盖按四门版侧视图取点。尾灯按第 31 页四门版后视图取点。2009 款采用[两片式 L 形尾灯](https://www.press.bmwgroup.com/usa/article/attachment/T0020093EN_US/38756#page=57)，外灯高于内灯，模型以连续红面保留上沿台阶和外侧弧线。牌照座内凹，尾厢盖下沿直接接到后杠台面，两角向灯下逐渐上收，灯下钣金单独向后杠过渡。按第 31 页四门版后视图，后杠中央上沿高 626 mm，格栅上下沿高 450 和 377 mm，两组尾管分别嵌入下沿开口。灯罩与车漆共边，灯光和转向信号的坐标取自灯面交点。

[四视投影](checks/model-views.png) · [线稿叠图](checks/model-overlay.png) · [灯角放大](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [实车机位对照](checks/model-photos.png) · [转光检查](checks/model-light.png) · [后肩修正前后](checks/model-deck-revision.png)
