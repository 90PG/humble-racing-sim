# Toyota Crown Majesta C-type · UZS186 前期

游戏编号 `majesta04`，2004 年 7 月日规 DBA-UZS186，S180 系四门三厢、后驱。车身 4950 × 1795 × 1465 mm，轴距 2850 mm，前后轮距均为 1535 mm。

[四角预览](checks/model-quarters.png) · [灯罩近景](checks/model-lamps.png) · [灯罩修改前后](checks/model-lens-revision.png) · [Blender 工程](docs/UZS186.blend)

## 两套四视图

| 来源 | 正视 | 侧视 | 后视 | 俯视 | 装配叠图 |
| --- | --- | --- | --- | --- | --- |
| [Watabe 第 1 页上半页](https://watabe.co.jp/pdffiles/cars/car15.pdf#page=1) | [正](watabe/front.png) | [侧](watabe/side.png) | [后](watabe/rear.png) | [俯](watabe/top.png) | [主图](checks/model-overlay.png) |
| [Carblueprints 2004 Majesta IV](https://carblueprints.info/eng/prints/toyota/toyota-crown-majesta-2004) | [正](front.png) | [侧](side.png) | [后](rear.png) | [俯](top.png) | [复核](checks/model-overlay-2004.png) |

[Watabe 原件](source-watabe-car15.pdf)上半页标注的长宽高与日规目录一致。下半页是 Land Cruiser，未取用。用 [watabe.py](docs/watabe.py) 按每点 8 像素等比裁出四视图。[旧原图](source-majesta-2004.gif)只有 525 × 533 px。[Outlines 收录图](https://getoutlines.com/blueprints/7411/2004-toyota-crown-majesta-iv-sedan-blueprints)与这份 GIF 逐字节相同，只计一次。PDF 与 GIF 有不同的图幅、轮心标记和比例，无法确认底稿是否同源。

两组侧视和俯视均为车头朝左，未镜像或拉伸。侧面能辨认同侧两个门把手、B 柱及独立后门开口。正后视按中线、左右胎接地点、车顶和去镜车宽对齐，镜壳及局部折角有绘制差异。俯视用两端及车身最宽处复核。两图都用于确认车身形式，轮圈与 C-type 配置另查照片和目录。

### 标定与取点

以两轴中点在地面的投影为原点，正视画面向右为 X 正方向，Y 向上，Z 指向车头。表内 PDF 坐标相对整页左上角，以 pt 计。旧图坐标相对各分图左上角，以 px 计。

| 视图 | Watabe | 旧图 |
| --- | --- | --- |
| 正视 | 中线 453.96，地面 215.88，车宽 101.76 | 中线 115，地面 151.5，车宽 191 |
| 后视 | 中线 453.96，地面 371.52，车宽 101.76 | 中线 118，地面 152，车宽 191 |
| 侧视 | 轮心 (97.68, 352.56)、(259.44, 352.56)，地面 371.52，轴距 161.76 | 轮心横坐标 91、394.5，地面 160.5，轴距 303.5 |
| 俯视 | 车头至车尾 48.24 至 328.80，中线 165 | 车头至车尾 4 至 522，中线 105.5 |

目录轴距与车长之比为 0.5758。PDF 约 0.5766，旧图侧视约 0.587，按轴距对齐后旧图的前后端偏短。选 PDF 定灯角和车身截面，保留旧图对照车顶、窗框及两端的大致位置。按 PDF 轮心到端点的距离估算前后悬约为 871 / 1222 mm，按目录总长取 875 / 1225 mm，车头和车尾分别在 Z = 2300 / −2650 mm。保险杠转角和车侧折面保留约一至两厘米的局部简化。

## 灯罩与车身

[灯罩叠图](checks/model-lens-overlay.png)从左至右为正视前灯、后视尾灯、侧视前灯、侧视尾灯。橙色为图纸，蓝色为游戏灯罩外沿。[修改对比](checks/model-lens-revision.png)上排为第一版灯罩，下排为定稿。对同一高度的前后视和侧视轮廓取点，再将顶点落到相邻车身折面。图纸里的灯碗、灯带和反光片均留在参考层。

| 部位 | 距中线 mm | 离地 mm | 纵向 Z mm | 主要修正 |
| --- | --- | --- | --- | --- |
| 前灯 | 436–828 | 616–840 | 1829 至 2138 | 内角贴近中网，眉线向外抬起，外侧圆顶下接近竖直的短边 |
| 尾灯 | 461–785 | 703–957 | −2568 至 −2233 | 整体上移，顶边缩短，内边斜向牌照下角，外侧包到后翼子板 |

[侧视对照](checks/model-waist.png)中，绿色机盖侧边线与头灯共用最高点（距中线 757 mm、离地 840 mm、Z = 1832 mm），经前轮上方延伸到前风挡下角。蓝色车门腰线从前轴后方 135 mm 起笔，沿橙色图纸线向后缓升，在尾灯前约 67 mm 处收平。按侧视图估算，腰线首末端离地约 774 和 896 mm。机盖中央从前挡下缘到灯眉高度的横向折线为一整块平面，前缘向下折至中网。两侧内折线从中网两角向后渐宽，到前挡处距中线 530 mm。

中网保留深色开口，取消横条、圆标与亮框。每侧一整片侧窗，前后灯分别使用白、红两种单色面。前风挡下缘高 1012 mm，车顶最高点在 Z = −612 mm，后窗下缘高 1104 mm。车身含后视镜共 511 个三角面，车轮另计。[转光检查](checks/model-light.png) · [旧车身与定稿](checks/model-comparison.png) · [首轮 Blender 叠图](checks/model-overlay-first.png)。旧车身对比图排除了顶点坐标无效的历史三角面。

## 实车与参数

- [Toyota 车型目录](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CROWN_MAJESTA/200407/10022162/)给出车重 1690 kg，3UZ-FE 4292 cc V8，280 PS（206 kW）/ 5600 rpm，430 N·m / 3400 rpm，后驱 6AT。扭矩曲线其余点、传动比、悬架、声浪及游戏限速属模拟标定。
- [普利司通](https://tire.bridgestone.co.jp/search/car/1/258/3135/10812/12655/)和 [Cars Japan](https://cars-japan.net/mobile/wheel/n001100630.html)用于核对 215/55 R17、7 英寸轮宽及五孔。A 款按实车前轮取银色十四辐，B、C、D 为游戏改装样式。
- [Toyota 发布照](https://global.toyota/jp/download/3509730/)用于核对[选装车外形](photos/toyota-c-type-options.jpg)。[Carsensor 同期目录](https://www.carsensor.net/catalog/toyota/crown_majesta/F004/M001G001/)用于核对车色、[前斜照](photos/front-quarter.jpg)、[后斜照](photos/rear-quarter.jpg)、[尾灯](photos/rear-lamp.jpg)、[内饰](photos/interior.jpg)与[仪表](photos/instruments.jpg)。仪表按可见刻度估作左侧 180 km/h、右侧 8000 rpm。
- [2005 年 C-type 改装车](https://www.carsensor.net/usedcar/detail/AU7140094197/index.html)的[正面](photos/2005-modified-front.jpg)、[前灯](photos/2005-modified-lamp.jpg)、[背面](photos/2005-modified-rear.jpg)及[后斜照](photos/2005-modified-rear-quarter.jpg)只用来复核灯罩外沿。改装中网、包围、轮圈与尾唇均未采用。

## 复现

在项目根目录运行，使用 Blender 5.2、Node.js 及装有 PyMuPDF、NumPy、Pillow 的 Python。图片、PDF 和 Blender 文件按项目约定保存在本机。新工作区先将上述 Watabe 原件保存为本目录的 `source-watabe-car15.pdf`。

```sh
M=reference/blueprints/Toyota-Crown-Majesta-S180
W=$(mktemp -d)
python3 "$M/docs/watabe.py"
blender -b --factory-startup --python-exit-code 1 -P "$M/docs/model.py" -- "$W/out"
python3 "$M/docs/checks.py" "$W" draft
```

核对 `$W/draft` 中的正交叠图和光照，再更新工程与游戏网格并检查实际装配。

```sh
cp "$W/out/UZS186.blend" "$M/docs/"
cp "$W/out/uzs186-mesh.mjs" src/js/simulation/vehicle-dynamics/
node "$M/docs/assembly.mjs" "$W/game"
python3 "$M/docs/checks.py" "$W" game
```

[装配检查](docs/assembly.mjs)逐组核对 Three.js 顶点与导出坐标，本次最大误差小于 0.001 mm。此值仅反映导出精度。[投影脚本](docs/checks.py)会重建当前四视图、灯罩与四角预览。两张历史对比图另需工作目录中的初版灯罩 `review.json` 和旧车身 `before/majesta04.json`，缺少时保留已有对比图。
