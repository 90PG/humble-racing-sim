# 四代 Honda Fit 建模与传动

四车均为日规五门前驱，排量 1496 cm³，自然吸气。沿用存档编号，实际年款以车型表为准。

![各代车型及游戏网格面数](../../Honda-Fit-GD3/checks/four-generations.png)

| 年款与车型 | 游戏 ID | 发动机 | 变速箱 | 质量 kg | 功率 PS / rpm | 扭矩 N·m / rpm | 车身三角面 |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [2004 GD3 1.5W](../../Honda-Fit-GD3/README.md) | `fit01` | L15A | 5MT | 1000 | 110 / 5800 | 143 / 4800 | 450 |
| [2007 GE8 RS](../../Honda-Fit-GE8/README.md) | `fit08` | L15A | 5MT | 1050 | 120 / 6600 | 145 / 4800 | 460 |
| [2017 GK5 RS](../../Honda-Fit-GK5/README.md) | `fit14` | L15B | 6MT | 1070 | 132 / 6600 | 155 / 4600 | 470 |
| [2022 GS4 HOME](../../Honda-Fit-GS4/README.md) | `fit20` | L15Z | CVT | 1090 | 118 / 6600 | 142 / 4300 | 474 |

| 日规资料 | 前进挡速比 | 倒挡 | 终传 |
| --- | --- | ---: | ---: |
| [GD3 1.5W](https://www.honda.co.jp/auto-archive/fit/2007/grade-data/index.html) | 3.142 / 1.750 / 1.241 / 0.969 / 0.756 | 3.230 | 4.111 |
| [GE8 RS](../../Honda-Fit-GE8/docs/fit-spec.pdf) | 3.461 / 1.869 / 1.303 / 1.054 / 0.853 | 3.307 | 4.294 |
| [GK5 RS](../../Honda-Fit-GK5/source-fit-spec-2017.pdf) | 3.461 / 1.869 / 1.303 / 1.054 / 0.853 / 0.727 | 3.307 | 4.625 |
| [GS4 HOME](../../Honda-Fit-GS4/docs/fit-spec-gs4.pdf) | 2.526–0.408 | 2.706–1.466 | 4.992 |

[本田 2004 年发布资料](https://global.honda/jp/news/2004/4040610-fit.html)确认 1.5W FF 有五速手动版。第四代采用[2022 年改款](https://global.honda/jp/news/2022/4221006-fit.html)后的 1.5 汽油版。日规规格表列出汽油版 CVT 和混动版电气式无级变速器，未列手动版。游戏按油门开度和车速在汽油版的连续范围内选取速比。额定点之间的扭矩和变速时机为仿真估值。

## 图纸、建模与复查

- [取点记录](测量取点.md)汇总四车尺寸。各车 `docs/stations.py` 中的 `images` 按水平像素、垂直像素、每米像素数排列。车长、轮距和取点坐标以毫米记录。正、后视用车宽，侧视用轴距，俯视用图示车长等比标定。
- [Blender 脚本](model.py)以米为单位。导出到游戏时 +Z 向前、+Y 向上，原点为两轴中点在地面上的投影。每代使用独立的几何取点。保留一整片侧窗，仅玻璃使用平滑法线。镜座与车门和窗框共边，灯罩替代同一位置的钣金。轮拱内衬和底板计入车身。
- 每侧前灯沿一道折线包到翼子板。灯罩与周围车漆共面共边，灯座与前杠共用同一排折点。机盖中部用大平面，GD3 和 GS4 在灯肩处各保留一道横折线。可对照[同机位灯区近照](../checks/model-headlights.png)与[游戏车库缩略图](../checks/garage-headlights.png)，左列为本次调整前，右列为简化后。
- 脚本检查钣金共面性、封闭接缝、非相邻面相交、灯罩及镜面朝向、外廓尺寸和每车 500 个三角面的上限。输出四个带内嵌线稿的场景和 `fit-mesh.mjs`。完整命令见[复现说明](../../Honda-Fit-GD3/README.md#验收与复现)。
- 游戏装配后逐侧检查 23 个俯视截面，四车半宽最大偏差约 13、18、18、18 mm。检查车灯可见性、轮胎在原高及降低 20、40 mm 时从左满舵到右满舵的间隙，并比对交通车与玩家车的车窗。各车 `checks/` 下有四角模型、同机位修改前后叠图及正投影。

[GE8 原厂规格](https://www.honda.co.jp/auto-archive/fit/2010/webcatalog/spec/pdf/fit-spec-list.pdf) · [GK5 原厂规格](https://www.honda.co.jp/auto-archive/fit/2020/common/pdf/fit_spec_list.pdf) · [GS4 原厂规格](https://www.honda.co.jp/auto-archive/fit/2026/common/pdf/fit_spec_list.pdf)
