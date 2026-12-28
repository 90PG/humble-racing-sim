# BMW M3 Coupé (E92, 2008)

游戏编号 `e92m3`，6MT，欧规后驱。[E9x 全系列与复核步骤](../BMW-E92-335i/docs/E9x.md) · [车辆](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json)

## 车辆设定

- S65B40，3.999 L，420 PS（309 kW）/ 8300 rpm，400 N·m / 3900 rpm。另见 [S65 培训手册](docs/s65-training.pdf#page=48)。
- 欧规整备质量 1655 kg。长、宽、高为 4615 × 1804 × 1418 mm，轴距 2761 mm，前后轮距 1540 / 1539 mm。车顶与同代双门版共用轮廓，游戏网格顶点高 1421 mm。模型前后悬取 805 / 1049 mm。
- 前进挡 4.055 / 2.369 / 1.582 / 1.192 / 1 / 0.872，倒挡 3.678，主减速比 3.846。后桥用预载和加减速锁止率近似 M 可变差速锁。
- 前 245/40 R18，8.5J，后 265/40 R18，9.5J。轮面 A 至 D 依次为 219M · 18″、220M · 19″、359M · 19″、260M · 18″，按当前轮组尺寸缩放。前后通风盘分别为 360 × 30 和 350 × 24 mm。
- 默认漆色为阿尔卑斯白（300）。排气为双边四出，管口与后围开孔在同一份模型中制作。

[M DKG 技术附表，第 15 页](https://www.press.bmwgroup.com/global/article/attachment/T0012025EN/16683#page=15)。原厂 0–100 km/h 为 4.8 s，游戏原厂物理基线为 4.96 s。额定点以外的扭矩、传动效率、换挡点、轮胎滚动半径、风阻、悬架、配重和声学管路为游戏估算。定位数据中的同平台参考值逐项标在 `steering.json`。

## 线稿与实车

2009 年美规 M3 Coupé，[BMW 手册](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%20M3_2009.pdf#page=31) 第 31 页，[本地原件](source-M3_2009.pdf#page=31)。参照第 2 页[前斜照](photos/front-quarter-2009-E92-M3.jpg)和第 4 页[后斜照](photos/rear-quarter-2009-E92-M3.jpg)。

按双门 M3 独立取点。保留碳纤维顶的深色外观、隆起的机盖、两处机盖通风口、翼子板侧鳃与四根尾管。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)。分图按 PDF 坐标等比输出，像素原点在左上角。正后视按不含后视镜的车宽标定，侧视按轴距，俯视按车长。不同视图独立定标。

| 视图 | 对齐基准 | 原点 u, v（像素） | 像素/mm |
|---|---|---:|---:|
| 前 | 车身中线与地面 | 405.90, 539.55 | 0.31330 |
| 后 | 车身中线与地面 | 414.90, 575.10 | 0.31280 |
| 侧 | 轴距中点与地面 | 796.32, 535.86 | 0.31234 |
| 俯 | 轴距中点与车身中线 | 795.62, 364.50 | 0.31339 |

## 建模与验收

[底图取点](docs/e9x_refs.py) · [车身截面](docs/panels.py) · [Blender 导出](docs/model.py) · [本地场景](docs/e92m3.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/e92m3-mesh.mjs) · [装配核对](docs/checks.py)

通过项目后台启动器在独立目录中导出，再从 Three.js 原厂装配提取各部件，按顶点顺序与源网格逐一核对。车身为精细档 **1376 个三角面**，不含轮组及驾驶员。原厂小尾翼可拆，拆除后为 1324 面，保留完整厢盖。左右侧玻璃分别保持连续反光，窗框保留硬边。灯罩与车漆共边，灯光和转向信号的坐标取自灯面交点。

[四视投影](checks/model-views.png) · [线稿叠图](checks/model-overlay.png) · [灯角放大](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [实车机位对照](checks/model-photos.png) · [转光检查](checks/model-light.png) · [后肩修正前后](checks/model-deck-revision.png)

## 车身返修

与同款 E93 共用风挡前方的灯罩、前围和机盖。按固定顶侧视收紧后侧窗回勾，车顶最高截面位于轴距中点后 489 mm，后玻璃中线下缘保留在后方 1921 mm。

后备箱盖上沿与[前期及 LCI 双门版](../BMW-E92-335i/checks/model-e92-roll.png)共用俯视轮廓，随 M3 后肩降低 8 mm。原厂小尾翼单独可拆，中心高出盖板 17 mm，两端收至盖板表面。尺寸均为游戏模型取值。[厢盖实车与修改前后对照](checks/model-lid-photo.png)

按 2009 年手册第 31 页复核这次厢盖调整前后的单侧尾灯投影，正后方交并比从 92.6% 变为 92.0%，侧面保持在 87.4%。误差主要集中在外角和侧面下沿。

[实车、修前、修后](checks/model-revision-photos.png) · [修前与修后线稿叠图](checks/model-revision-overlay.png) · [四款 335i 同角度](../BMW-E92-335i/checks/model-family.png) · [补充图册、取点与核验](../BMW-E92-335i/docs/E9x.md#车身取点与交叉核对)

## 灯罩复核

两侧头灯与改款前 E92 335i Coupé 逐三角面相同，光束中心和前转向灯坐标一致。尾灯按双门和敞篷 M3 的线稿定形，在厢盖下缘保留短台阶。[三款 M3 同机位](../BMW-E92-335i/checks/model-m3.png) · [灯罩投影比较](../BMW-E92-335i/checks/model-lamp-trace-cabrio.png) · [照片来源和取点方法](../BMW-E92-335i/docs/E9x.md#灯罩和运动包围)

[车身与车顶对照](../BMW-E92-335i/checks/model-inspect.html) · [实车、图纸与机构说明](../BMW-E92-335i/docs/roofs.md)
