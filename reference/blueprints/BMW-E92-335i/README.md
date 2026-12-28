# BMW 335i Coupé (E92, 2008)

游戏编号 `e92335i`，6MT，欧规后驱。[E9x 全系列与复核步骤](../BMW-E92-335i/docs/E9x.md) · [车辆](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)

## 车辆设定

- N54B30，2.979 L，306 PS（225 kW）/ 5800 rpm，400 N·m / 1300–5000 rpm。
- 欧规整备质量 1600 kg。长、宽、高为 4580 × 1782 × 1375 mm，轴距 2760 mm，前后轮距 1500 / 1507 mm。按美规线稿校正后，模型顶点高 1421 mm。模型前后悬取 771 / 1049 mm。
- 前进挡 4.055 / 2.396 / 1.582 / 1.192 / 1 / 0.872，倒挡 3.677，主减速比 3.077。原厂后桥按开放式差速器模拟。
- 前 225/45 R17，8J，后 255/40 R17，8.5J。轮面 A 至 D 依次为 188 · 17″、189 · 18″、197 · 18″、230 · 19″，按当前轮组尺寸缩放。前后通风盘分别为 348 × 30 和 336 × 22 mm。
- 默认漆色为太空灰（A52）。排气为双边双出，管口与后围开孔在同一份模型中制作。

[欧规技术表](https://www.treffseiten.de/bmw/info/daten/daten_325i_330i_335i_coupe_07_09.pdf) · [本地副本](docs/specs-2007-09.pdf)。原厂 0–100 km/h 为 5.5 s，游戏原厂物理基线为 5.36 s。额定点以外的扭矩、传动效率、换挡点、轮胎滚动半径、风阻、悬架、配重和声学管路为游戏估算。定位数据中的同平台参考值逐项标在 `steering.json`。

## 线稿与实车

2009 年美规 3 系 Coupé，前后斜照为 335i，[BMW 手册](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%203SeriesCoupe_2009.pdf#page=24) 第 24 页，[本地原件](source-3SeriesCoupe_2009.pdf#page=24)。参照第 2 页[前斜照](photos/front-quarter-2009-E92-335i.jpg)和第 3 页[后斜照](photos/rear-quarter-2009-E92-335i.jpg)。

采用同代改款前的双门固定车顶、侧窗和后窗轮廓，前后悬按欧规车长回算。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)。分图按 PDF 坐标等比输出，像素原点在左上角。正后视按不含后视镜的车宽标定，侧视按轴距，俯视按车长。不同视图独立定标。

| 视图 | 对齐基准 | 原点 u, v（像素） | 像素/mm |
|---|---|---:|---:|
| 前 | 车身中线与地面 | 424.50, 584.76 | 0.34646 |
| 后 | 车身中线与地面 | 420.00, 557.52 | 0.34007 |
| 侧 | 轴距中点与地面 | 819.21, 579.84 | 0.34215 |
| 俯 | 轴距中点与车身中线 | 816.27, 376.80 | 0.35633 |

## 建模与验收

[底图取点](docs/e9x_refs.py) · [车身截面](docs/panels.py) · [Blender 导出](docs/model.py) · [本地场景](docs/e92335i.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/e92335i-mesh.mjs) · [装配核对](docs/checks.py)

通过项目后台启动器在独立目录中导出，再从 Three.js 原厂装配提取各部件，按顶点顺序与源网格逐一核对。车身为精细档 **1118 个三角面**，不含轮组及驾驶员。厢盖提供低翼、高翼和适配宽度内的通用翼安装点。左右侧玻璃分别保持连续反光，窗框保留硬边。灯罩与车漆共边，灯光和转向信号的坐标取自灯面交点。

[四视投影](checks/model-views.png) · [线稿叠图](checks/model-overlay.png) · [灯角放大](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [实车机位对照](checks/model-photos.png) · [转光检查](checks/model-light.png) · [后肩修正前后](checks/model-deck-revision.png)

## 车身返修

与同款 E93 共用风挡前方的灯罩、前围和机盖。按固定顶侧视收紧后侧窗回勾，车顶最高截面从轴距中点后 709 mm 前移至 556 mm，后玻璃中线下缘保留在后方 1921 mm。补充[同代尺寸图](docs/dimensions-Coupe-2010-USA.png)、[前视](photos/front-E92-2010-USA.jpg)、[侧视](photos/side-E92-2010-USA.jpg)、[后视](photos/rear-E92-2010-USA.jpg)及[侧视同机位对照](checks/model-supplement.png)。

[实车、修前、修后](checks/model-revision-photos.png) · [修前与修后线稿叠图](checks/model-revision-overlay.png) · [四款 335i 同角度](../BMW-E92-335i/checks/model-family.png) · [补充图册、取点与核验](../BMW-E92-335i/docs/E9x.md#车身取点与交叉核对)

## 灯罩复核

[前后期 M Sport 后杠实拍](../BMW-E92-335i/checks/model-msport-rear-generations.png) · [装车对照](../BMW-E92-335i/checks/model-msport-rear-fit.png)

同年款 E92、E93 共用前围和 M Sport 下包围。前期的雾灯位置较低，外侧风道向下展开。尾灯沿厢盖接缝下折后再转入后翼子板。[前后期 M Sport 对照](../BMW-E92-335i/checks/model-msport-generations.png) · [同代 M Sport 前灯](../BMW-E92-335i/checks/model-msport-front.png) · [M Sport 尾部](../BMW-E92-335i/checks/model-msport-rear.png) · [灯罩投影比较](../BMW-E92-335i/checks/model-lamp-trace-coupe.png) · [照片来源和取点方法](../BMW-E92-335i/docs/E9x.md#灯罩和运动包围)

[车身与车顶对照](../BMW-E92-335i/checks/model-inspect.html) · [实车、图纸与机构说明](../BMW-E92-335i/docs/roofs.md)
