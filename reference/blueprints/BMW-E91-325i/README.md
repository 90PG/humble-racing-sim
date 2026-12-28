# BMW 325i Touring (E91, 2008)

游戏编号 `e91325i`，6MT，欧规后驱。[E9x 全系列与复核步骤](../BMW-E92-335i/docs/E9x.md) · [车辆](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)

## 车辆设定

- N53B30U0，2.996 L，218 PS（160 kW）/ 6100 rpm，270 N·m / 2400–4200 rpm。另见 [N53 培训手册](docs/n53-manual.pdf#page=11)。
- 欧规整备质量 1565 kg。长、宽、高为 4520 × 1817 × 1442 mm，轴距 2760 mm，前后轮距 1500 / 1513 mm。模型前后悬取 755 / 1005 mm。
- 前进挡 4.323 / 2.456 / 1.659 / 1.23 / 1 / 0.848，倒挡 3.938，主减速比 3.071。原厂后桥按开放式差速器模拟。
- 前后均为 225/45 R17，8J。轮面 A 至 D 依次为 159 · 17″、161 · 17″、189 · 18″、197 · 18″，按当前轮组尺寸缩放。前后通风盘分别为 330 × 24 和 300 × 20 mm。
- 默认漆色为钛银（354）。排气为左侧双出，管口与后围开孔在同一份模型中制作。

[欧规技术表](https://www.treffseiten.de/bmw/info/daten/daten_318i_320i_325i_touring_07_09.pdf) · [本地副本](docs/specs-2007-09.pdf)。原厂 0–100 km/h 为 6.9 s，游戏原厂物理基线为 7.24 s。额定点以外的扭矩、传动效率、换挡点、轮胎滚动半径、风阻、悬架、配重和声学管路为游戏估算。定位数据中的同平台参考值逐项标在 `steering.json`。

## 线稿与实车

2007 年美规 328i / 328xi Sports Wagon，[BMW 手册](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%203SeriesWagon_2007.pdf#page=16) 第 16 页，[本地原件](source-3SeriesWagon_2007.pdf#page=16)。参照第 4 页[前斜照](photos/front-quarter-2007-E91-328i-328xi.jpg)和第 3 页[后斜照](photos/rear-quarter-2007-E91-328i-328xi.jpg)。

同为改款前的四侧门旅行车。沿用尾门、行李架和灯组，轴距、轮距、轮组和动力查欧规表。 游戏计入两条纵向行李架，高 1442 mm。不同市场的天线、行李架高度标注有出入，不单独建天线。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)。分图按 PDF 坐标等比输出，像素原点在左上角。正后视按不含后视镜的车宽标定，侧视按轴距，俯视按车长。不同视图独立定标。

| 视图 | 对齐基准 | 原点 u, v（像素） | 像素/mm |
|---|---|---:|---:|
| 前 | 车身中线与地面 | 374.60, 510.32 | 0.32185 |
| 后 | 车身中线与地面 | 370.40, 510.32 | 0.32207 |
| 侧 | 轴距中点与地面 | 761.74, 539.16 | 0.32413 |
| 俯 | 轴距中点与车身中线 | 755.68, 359.00 | 0.32416 |

## 建模与验收

[底图取点](docs/e9x_refs.py) · [车身截面](docs/panels.py) · [Blender 导出](docs/model.py) · [本地场景](docs/e91325i.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/e91325i-mesh.mjs) · [装配核对](docs/checks.py)

通过项目后台启动器在独立目录中导出，再从 Three.js 原厂装配提取各部件，按顶点顺序与源网格逐一核对。车身为精细档 **1036 个三角面**，不含轮组及驾驶员。行李架、后窗上沿及尾门下沿均计入。左右侧玻璃分别保持连续反光，窗框保留硬边。灯罩与车漆共边，灯光和转向信号的坐标取自灯面交点。

[四视投影](checks/model-views.png) · [线稿叠图](checks/model-overlay.png) · [灯角放大](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [实车机位对照](checks/model-photos.png) · [转光检查](checks/model-light.png) · [后肩修正前后](checks/model-deck-revision.png)

## 车身返修

[前部接合脚本](../BMW-E92-335i/docs/touring.py)读取 [E90 335i M Sport](../BMW-E90-335i/README.md) 的前部网格，沿前轮罩后缘和风挡下缘与旅行版侧围接合。前灯、双肾、机盖、前杠及前轮拱与前期 E90 共用。美规旅行版照片用来核对后侧窗、行李架和尾门，前包围沿用 E90 M Sport。

[实车、修前、修后](checks/model-revision-photos.png) · [修前与修后线稿叠图](checks/model-revision-overlay.png) · [四款 335i 同角度](../BMW-E92-335i/checks/model-family.png) · [补充图册、取点与核验](../BMW-E92-335i/docs/E9x.md#车身取点与交叉核对)

## 灯罩复核

[前后期 M Sport 后杠实拍](../BMW-E92-335i/checks/model-msport-rear-generations.png) · [装车对照](../BMW-E92-335i/checks/model-msport-rear-fit.png)

车头保留修前的网格。尾灯沿旅行版尾门上缘起折，灯下接装载台阶、内凹牌照位和 M Sport 后杠。[旅行版 M Sport 后斜照和模型](../BMW-E91-335i/checks/model-msport-rear.png) · [灯罩投影比较](../BMW-E92-335i/checks/model-lamp-trace-coupe.png) · [照片来源和取点方法](../BMW-E92-335i/docs/E9x.md#灯罩和运动包围)

[车身与车顶对照](../BMW-E92-335i/checks/model-inspect.html) · [实车、图纸与机构说明](../BMW-E92-335i/docs/roofs.md)
