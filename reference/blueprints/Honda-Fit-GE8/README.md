# Honda Fit GE8 RS（2007 日规 5MT）

车型编号 `fit08`。五门掀背、前置前驱、L15A、五速手动，采用日规 RS 的裙边、前后包围和尾翼。

[四角模型](checks/model-oblique.png) · [前灯调整对比](../Honda-Fit-GD3/checks/model-headlights.png) · [重建前后](checks/model-comparison.png) · [四视叠图](checks/model-orthographic.png) · [Blender 场景](docs/GE8.blend) · [脚本](docs/model.py) · [车型索引](../README.md)

![GE8 RS 重建](checks/model-oblique.png)

## 车身复核

[后侧窗和尾门玻璃局部](checks/model-quarter-window.png)按[侧视线稿](side.png)和 [RS 后侧照片](photos/rear-rs-cvt-2007.jpg)复核。后侧窗下沿在后门末端降低 29 mm，再分段向上收圆。尾门玻璃下沿也随尾灯上缘调整。

[后视轮廓对比](checks/model-rear-corner.png)左侧橙线为 `cfab6ec`，右侧蓝线为本次调整。窗台从前柱到后柱每侧收窄约 34 mm，后杠从离地 465 mm 处向内折回轮拱。灰线采用同代 Jazz 后视图，RS 包围另对照[实车照片](photos/rear-rs-cvt-2007.jpg)。

[头灯俯视](checks/model-revision-headlamp-plan.png) · [后窗和尾灯侧视](checks/model-revision-hatch-side.png) · [车尾俯视](checks/model-revision-hatch-plan.png)

上一轮的三张局部图中，左侧橙线为 `415b6a9`，右侧蓝线为修订后的游戏模型，灰线为本田线稿。头灯外角沿翼子板向后延伸 60 mm，尾灯前端向前移 60 mm、上移 34 mm。后窗下角独立于尾灯上方的折线。俯视下后杠转角仍较方，灯罩内部分区未单独建模。

按[俯视线稿](checks/overlay-after-top.png)调整前后包围的收角、镜壳方向和后侧窗上缘。车身中段保留原宽，前轮拱向内收。见[俯视修订](checks/model-revision-plan.png)。

机盖前缘沿灯眉抬升，后缘到前风挡之间留出雨刷槽。RS 的下格栅两端切角，低位前唇向前伸，侧裙向外翻。

后柱从顶翼下缘接到尾灯上角，腰线延伸到灯罩前端。灯下整片钣金沿后轮拱收窄。尾门下缘比后杠前收约 59 mm，后杠底边从后轮向车尾抬升，中央深色饰板内凹，两侧保留车身色。

[侧面修订](checks/model-revision-profile.png) · [后柱与后杠近景](checks/model-revision-quarter.png) · [游戏车库](checks/model-garage.png) · [两代侧视线稿叠图](../Honda-Fit-GD3/checks/bonnet-overlay.png)

[同机位车尾](checks/model-hatch.png) · [后斜照局部叠图](checks/model-tail.png) · [前后实车叠图](checks/model-photos.png) · [转动主灯](checks/model-light.png) · [环绕 36 视角](checks/model-orbit.png) · [四代取点与验收](../Honda-Fit-GD3/docs/README.md#同机位验收)

## 尺寸与版本

| 长 × 宽 × 高 | 轴距 | 前 / 后轮距 | 前后轮胎 | 车身三角面 |
| --- | --- | --- | --- | ---: |
| 3920 × 1695 × 1525 mm | 2500 mm | 1475 / 1460 mm | 185/55 R16 | 500 |

按[本田 2007 年发布手册](https://www.honda.co.jp/factbook/auto/fit/200710/13.html)的前驱 RS 5MT 配置，装 16 × 6J 银色双五辐，辐条间留窄槽。下方 RS CVT 发布照只作车身参照。[四代轮组实装](../Honda-Fit-GD3/docs/README.md#原厂轮组)

尺寸取日本 [Carsensor F002](https://www.carsensor.net/catalog/honda/fit/F002/M001G005/) 和本田规格表。前悬 / 后悬为 780 / 640 mm。轮心横向为 ±737.5 / ±730 mm。

L15A 1496 cm³ 自然吸气，整备质量 1050 kg，120 PS / 6600 rpm，145 N·m / 4800 rpm。齿比取[日规规格表](docs/fit-spec.pdf)的 RS FF 五速手动列。

## 参考图与标定

- `source-fit-ge-rs-side.png` 用于确认 GE8 RS 的套件，裙边、尾翼和包围按 RS 照片核对。
- `source-fit-ge-side.png` 作为普通 GE 车窗、A 柱和后窗边界对照。`source-fit-ge-four-view.jpg` 与 `source-jazz-17117.jpg` 提供同代正、后、俯视比例。前后视分别裁为 [front](front.png) 与 [rear](rear.png)，俯视为 [top](top.png)。
- 原图与模型都统一为车头朝左。RS 原始侧视图朝右。当前 [side](side.png) 使用发布资料 `source-am-fi0710193.eps` 中朝左的同代普通版侧视作为车窗与轮心基准，RS 版的差异另参照 [RS 线稿](source-fit-ge-rs-side.png) 和包围照片，脚本中的 `images` 和像素锚点记录在 `docs/stations.py`，侧视轮心锚点为 `(755.5,549.5)`，前后视为 `(380,539)`、`(189,295)`。

GE8 的侧窗仍是一片平滑玻璃，RS 识别点集中在较低的前唇、侧裙、尾翼和尾灯角。门板保留两道平面折线。灯罩与钣金共边，长灯眉沿机盖外缘向后上扬，翼子板在灯尾向下收。

## 日规照片

[RS 前视](photos/front-rs-cvt-2007.jpg)、[RS 后视](photos/rear-rs-cvt-2007.jpg)、[包围](photos/bumper-rs.jpg) 与 [尾灯](photos/tail-rs.jpg) 用于核对同年 RS 外饰。正后视外部线稿借用同代 Jazz 视图，只作比例和灯角参考。

## 验收与复现

`checks/overlay-before-*.png` 与 `checks/overlay-after-*.png` 是同机位叠图，`checks/model-front.png`、`model-side.png`、`model-rear.png`、`model-top.png` 是实际装配网格正投影。脚本复现命令见 [GD3 说明](../Honda-Fit-GD3/README.md#验收与复现)。
