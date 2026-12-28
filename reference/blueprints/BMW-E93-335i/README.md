# BMW 335i Convertible (E93, 2008)

游戏编号 `e93335i`，6AT，欧规后驱。[E9x 全系列与复核步骤](../BMW-E92-335i/docs/E9x.md) · [车辆](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)

## 车辆设定

- N54B30，2.979 L，306 PS（225 kW）/ 5800 rpm，400 N·m / 1300–5000 rpm。
- 欧规整备质量 1825 kg。长、宽、高为 4580 × 1782 × 1370 mm，轴距 2760 mm，前后轮距 1500 / 1507 mm。合篷模型高 1413 mm。模型前后悬取 771 / 1049 mm。
- 前进挡 4.171 / 2.34 / 1.521 / 1.143 / 0.867 / 0.691，倒挡 3.403，主减速比 3.462。原厂后桥按开放式差速器模拟。开篷增加的风阻为估算。
- 前 225/45 R17，8J，后 255/40 R17，8.5J。轮面 A 至 D 依次为 188 · 17″、189 · 18″、197 · 18″、230 · 19″，按当前轮组尺寸缩放。前后通风盘分别为 348 × 30 和 336 × 22 mm。
- 默认漆色为钛银（354）。排气为双边双出，管口与后围开孔在同一份模型中制作。

[欧规技术表](https://www.treffseiten.de/bmw/info/daten/daten_320i_325i_330i_335i_cabrio_07_09.pdf) · [本地副本](docs/specs-2007-09.pdf)。原厂 0–100 km/h 为 6 s，游戏原厂物理基线为 6.01 s。额定点以外的扭矩、传动效率、换挡点、轮胎滚动半径、风阻、悬架、配重和声学管路为游戏估算。定位数据中的同平台参考值逐项标在 `steering.json`。

## 线稿与实车

2009 年美规 328i / 335i Convertible，[BMW 手册](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%203SeriesConvertible_2009.pdf#page=26) 第 26 页，[本地原件](source-3SeriesConvertible_2009.pdf#page=26)。参照第 6 页[前斜照](photos/front-quarter-2009-E93-328i-335i.jpg)和第 5 页[后斜照](photos/rear-quarter-2009-E93-328i-335i.jpg)。

侧视画的是合篷轮廓。以俯视和两张开篷照片定开口、后排头枕及折叠硬顶舱盖。尺寸表的合篷车高为 1384 mm。 335i 按左右各一根尾管布置。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)。分图按 PDF 坐标等比输出，像素原点在左上角。正后视按不含后视镜的车宽标定，侧视按轴距，俯视按车长。不同视图独立定标。

| 视图 | 对齐基准 | 原点 u, v（像素） | 像素/mm |
|---|---|---:|---:|
| 前 | 车身中线与地面 | 428.40, 573.78 | 0.34613 |
| 后 | 车身中线与地面 | 427.50, 605.76 | 0.34276 |
| 侧 | 轴距中点与地面 | 817.71, 562.56 | 0.34233 |
| 俯 | 轴距中点与车身中线 | 817.41, 408.00 | 0.35463 |

## 建模与验收

[底图取点](docs/e9x_refs.py) · [车身截面](docs/panels.py) · [Blender 导出](docs/model.py) · [本地场景](docs/e93335i.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/e93335i-mesh.mjs) · [装配核对](docs/checks.py)

通过项目后台启动器在独立目录中导出，再从 Three.js 原厂装配提取各部件，按顶点顺序与源网格逐一核对。车身为精细档 **1332 个三角面**，不含轮组及驾驶员。按四座开篷状态装配，驾驶员独立显示，车高量至前挡上框。开篷时侧窗全部降下，只保留前风挡。灯罩与车漆共边，灯光和转向信号的坐标取自灯面交点。

[四视投影](checks/model-views.png) · [线稿叠图](checks/model-overlay.png) · [灯角放大](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [实车机位对照](checks/model-photos.png) · [转光检查](checks/model-light.png) · [后肩修正前后](checks/model-deck-revision.png)

## 车身返修

与对应 E92 共用前围。按[开篷俯视实车](../BMW-E93-335i/photos/open-overhead-Cabrio-2007-USA.jpg)调整风挡上框、四座头枕和折叠硬顶舱盖。前排座椅中心离中线 357 mm，后排为 320 mm。座椅采用照片中的浅色内饰。[补充尺寸图](docs/dimensions-Cabrio-2007-USA.png) · [开篷俯拍对照](checks/model-supplement.png)。

[实车、修前、修后](checks/model-revision-photos.png) · [修前与修后线稿叠图](checks/model-revision-overlay.png) · [四款 335i 同角度](../BMW-E92-335i/checks/model-family.png) · [补充图册、取点与核验](../BMW-E92-335i/docs/E9x.md#车身取点与交叉核对)

## 灯罩复核

[前后期 M Sport 后杠实拍](../BMW-E92-335i/checks/model-msport-rear-generations.png) · [装车对照](../BMW-E92-335i/checks/model-msport-rear-fit.png)

同年款 E92、E93 共用前围和 M Sport 下包围。前期的雾灯位置较低，外侧风道向下展开。尾灯沿厢盖接缝下折后再转入后翼子板。[前后期 M Sport 对照](../BMW-E92-335i/checks/model-msport-generations.png) · [同代 M Sport 前灯](../BMW-E93-335i/checks/model-msport-front.png) · [后期合篷实车尾部](../BMW-E93-330i/checks/model-msport-rear.png) · [灯罩投影比较](../BMW-E92-335i/checks/model-lamp-trace-cabrio.png) · [照片来源和取点方法](../BMW-E92-335i/docs/E9x.md#灯罩和运动包围)

合篷 1696 面，开合中最多 2234 面，包含连杆、盖板内衬与收纳槽。

[车身与车顶对照](../BMW-E92-335i/checks/model-inspect.html) · [实车、图纸与机构说明](../BMW-E92-335i/docs/roofs.md)
