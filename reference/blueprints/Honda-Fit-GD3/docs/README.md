# 四代 Honda Fit 建模与传动

四车均为日规五门前驱，排量 1496 cm³，自然吸气。沿用存档编号，实际年款以车型表为准。

![各代车型及游戏网格面数](../../Honda-Fit-GD3/checks/four-generations.png)

| 年款与车型 | 游戏 ID | 发动机 | 变速箱 | 质量 kg | 功率 PS / rpm | 扭矩 N·m / rpm | 车身三角面 |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| [2004 GD3 1.5W](../../Honda-Fit-GD3/README.md) | `fit01` | L15A | 5MT | 1000 | 110 / 5800 | 143 / 4800 | 500 |
| [2007 GE8 RS](../../Honda-Fit-GE8/README.md) | `fit08` | L15A | 5MT | 1050 | 120 / 6600 | 145 / 4800 | 500 |
| [2017 GK5 RS](../../Honda-Fit-GK5/README.md) | `fit14` | L15B | 6MT | 1070 | 132 / 6600 | 155 / 4600 | 500 |
| [2022 GS4 HOME](../../Honda-Fit-GS4/README.md) | `fit20` | L15Z | CVT | 1090 | 118 / 6600 | 142 / 4300 | 496 |

| 日规资料 | 前进挡速比 | 倒挡 | 终传 |
| --- | --- | ---: | ---: |
| [GD3 1.5W](https://www.honda.co.jp/auto-archive/fit/2007/grade-data/index.html) | 3.142 / 1.750 / 1.241 / 0.969 / 0.756 | 3.230 | 4.111 |
| [GE8 RS](../../Honda-Fit-GE8/docs/fit-spec.pdf) | 3.461 / 1.869 / 1.303 / 1.054 / 0.853 | 3.307 | 4.294 |
| [GK5 RS](../../Honda-Fit-GK5/source-fit-spec-2017.pdf) | 3.461 / 1.869 / 1.303 / 1.054 / 0.853 / 0.727 | 3.307 | 4.625 |
| [GS4 HOME](../../Honda-Fit-GS4/docs/fit-spec-gs4.pdf) | 2.526–0.408 | 2.706–1.466 | 4.992 |

[本田 2004 年发布资料](https://global.honda/jp/news/2004/4040610-fit.html)确认 1.5W FF 有五速手动版。第四代采用[2022 年改款](https://global.honda/jp/news/2022/4221006-fit.html)后的 1.5 汽油版。日规规格表列出汽油版 CVT 和混动版电气式无级变速器，未列手动版。游戏按油门开度和车速在汽油版的连续范围内选取速比。额定点之间的扭矩和变速时机为仿真估值。

## 原厂轮组

![四代默认运动轮组与装车效果](../../Honda-Fit-GD3/checks/wheels-sport.png)

| 车型 | 车库原厂 A | 前后胎规 | 轮面取形 |
| --- | --- | --- | --- |
| GD3 | [1.5S 和 1.5W 的 15 × 6JJ 选装件](https://www.honda.co.jp/auto-archive/fit/2005/equipment/) | [185/55 R15](https://www.honda.co.jp/auto-archive/fit/2005/grade-data/) | 五组银色双辐，长槽两侧接近平行，每条辐的外端有一个圆点。按[同代 2005 年 12 月 GD3 的 15 英寸实物](https://store.shopping.yahoo.co.jp/k-partscenter/250226502047210.html)取形，尚未逐项核实与 2004 年发布图的差别。 |
| GE8 | [RS 前驱 5MT 16 × 6J](https://www.honda.co.jp/factbook/auto/fit/200710/13.html) | 185/55 R16 | [银色双五辐](https://autoparts.beforward.jp/detail/Tires---Wheels/Wheels/PA99902176/)的槽口更窄，外沿为宽倒角。 |
| GK5 | [后期 RS 16 × 6J](https://www.honda.co.jp/customer/auto-archive/fit/2013/faq/qa006/) | 185/55 R16 | [十道切削面](https://store.shopping.yahoo.co.jp/taiheishopping/a052506285.html)在中心连成一圈，五根暗辐各自延伸到轮唇。 |
| GS4 | [汽油 RS 16 × 6J](https://www.honda.co.jp/customer/auto/fit/faq/qa011/) | 185/55 R16 | [十道切削面](https://store.shopping.yahoo.co.jp/taiheishopping/a052607586.html)分成五对，朝黑色轮心收尖。车身、发动机与 CVT 保留 HOME 配置。 |

轮面和尺寸分开选择。GD3 改为「原厂 B · 1.5W」及 14 英寸，可复现[发布图上的银色五辐](../../Honda-Fit-GD3/checks/model-reference-14.png)和 175/65 R14 轮胎。GS4 改为「原厂 B · HOME」及 15 英寸，可查看[发布照中的轮罩](../../Honda-Fit-GS4/photos/front-home-ehev-2022.jpg)和 185/60 R15 轮胎。点还原轮组即可回到各车的运动配置。

![GD3 与 GS4 的小直径轮组](../../Honda-Fit-GD3/checks/wheels-standard.png)

GD3 按 15 英寸选装车设置轮距及后轮盘刹。游戏中更换轮组时，轮距、转向限位和车重沿用本车设定，制动盘只随后续制动升级变化。四车用同一套车库接口生成[轮面](../../../../src/js/simulation/vehicle-dynamics/rim-styles.mjs)和[装配几何](../../../../src/js/presentation/three-renderer/car-wheels.mjs)。[轮组测试](../../../../tests/fit-wheels.test.mjs)沿轮面圆周投射射线，检查辐条、切削面、GD3 外端凹点和中心盖遮挡，同时验证原厂尺寸和旧存档。

## GD3 与 GE8 的侧面与车尾

![同一轮组与机位下的两代侧面修订，左旧右新](../../Honda-Fit-GD3/checks/bonnet-profile.png)

[侧视线稿叠图](../../Honda-Fit-GD3/checks/bonnet-overlay.png)以 `91d5081` 为修订前版本，按轴距和接地线对齐。GD3 的机盖在前轴附近收尾，GE8 的雨刷槽更深，前风挡起点更靠前。两车在后侧窗与尾灯之间各用一整块平面，腰线延伸到灯罩，避免光线沿三角面内部的对角线突变。

[GD3 局部](../../Honda-Fit-GD3/checks/model-revision-quarter.png)保留尾灯下方外凸的后杠。[GE8 局部](../../Honda-Fit-GE8/checks/model-revision-quarter.png)按 RS 包围重做尾门下沿的台阶，深色饰板藏在两侧车漆之间。GD3 对照使用更换轮组后、修订侧面前的中间稿。GE8 对照使用 `415b6a9`，另检查每侧头灯的 11 个俯视截面、尾灯的 12 个侧视高度，以及后窗在侧视和俯视下的可见边界。

## 图纸、建模与复查

- [取点记录](测量取点.md)汇总四车尺寸。各车 `docs/stations.py` 中的 `images` 按水平像素、垂直像素、每米像素数排列。车长、轮距和取点坐标以毫米记录。正、后视用车宽，侧视用轴距，俯视用图示车长等比标定。
- [Blender 脚本](model.py)以米为单位。导出到游戏时 +Z 向前、+Y 向上，原点为两轴中点在地面上的投影。每代使用独立的几何取点。保留一整片侧窗，仅玻璃使用平滑法线。镜座与车门和窗框共边，灯罩替代同一位置的钣金。轮拱内衬和底板计入车身。
- 每侧前灯沿一道折线包到翼子板。灯罩与周围车漆共面共边，灯座与前杠共用同一排折点。GD3 和 GE8 的机盖沿车头中线分段取高，后缘与前风挡之间留有深色雨刷槽。可对照[同机位灯区近照](../../Honda-Fit-GD3/checks/model-headlights.png)与[游戏车库缩略图](../../Honda-Fit-GD3/checks/garage-headlights.png)，两图记录上一轮前灯简化。当前网格见上方四代对照。
- 脚本检查钣金共面性、封闭接缝、非相邻面相交、灯罩及镜面朝向、外廓尺寸和每车 500 个三角面的上限。输出四个带内嵌线稿的场景和 `fit-mesh.mjs`。完整命令见[复现说明](../../Honda-Fit-GD3/README.md#验收与复现)。

## 同机位验收

[装配脚本](../../Honda-Fit-GD3/docs/assembly.mjs)对照游戏实际加载的顶点和材质分组，四车最大坐标差小于 0.001 mm。这个数值仅反映导出及装配精度。车身修改前后使用同一套原厂 A 轮组。上方总图前两列由游戏车库的 `garagePhoto` 渲染，后两列用相同正后机位。[四代后斜视图](../../Honda-Fit-GD3/checks/garage-rear.png)使用车库尾翼预览机位，四车均为一体式顶翼，无单独的尾翼选项。各车型的斜视对照上旧下新，四视和实车叠图左橙为旧版、右蓝为新版。

| 车型 | 车身面数变化 | 前段 / 中段 / 后段最大半宽差（mm） | 牌照槽深（mm） | 前斜照方位 / 仰角 | 后斜照方位 / 仰角 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [GD3](../../Honda-Fit-GD3/checks/model-photos.png) | 450 → 500 | 16.3 / 7.5 / 8.6 | 54 | 41.4° / −0.5° | 131.3° / −0.9° |
| [GE8](../../Honda-Fit-GE8/checks/model-photos.png) | 460 → 500 | 13.4 / 5.8 / 14.4 | 52 | 29.7° / 2.0° | 150.1° / 0.6° |
| [GK5](../../Honda-Fit-GK5/checks/model-photos.png) | 470 → 500 | 13.1 / 9.5 / 9.5 | 57 | −27.0° / 2.0° | −151.4° / 3.3° |
| [GS4](../../Honda-Fit-GS4/checks/model-photos.png) | 474 → 496 | 8.9 / 11.5 / 12.8 | 44 | 35.6° / 3.0° | 132.0° / 3.9° |

按[取点记录](测量取点.md)切 23 个截面，分别量左右漆面。表中为各段最大绝对差，受线宽、镜壳遮挡和共用图版本影响。牌照槽深为沿 Z 方向的建模值，取自实车明暗和斜视透视估计。灯罩、窗沿及后杠转折也有近似。每张整车照按轮心、接地线、车顶及牌照位置估算一个透视机位，局部图沿用整张照片的投影。角度从车头起算，正角朝 +X。详见[投影脚本](../../Honda-Fit-GD3/docs/checks.mjs)。

GD3 用同年 [1.5A 后斜照](../../Honda-Fit-GD3/checks/model-tail.png)核对尾门，以 [1.3A 特写](../../Honda-Fit-GD3/checks/model-lens.png)单独核对灯罩。1.5W 的标配短顶翼按[本车前斜照](../../Honda-Fit-GD3/checks/model-reference.png)和俯视图估计。GE8 借用同年 RS CVT 外观。GK5 以后期日规 RS 实车为主，Jazz 后视只补足正后轮廓。GS4 采用 2022 HOME e:HEV 前斜照和 2020 双色版后斜照，后杠细节以改款线稿为准。四车均按单色灯罩处理，省略灯内分色、徽标和细小缝线。

[飞度专项测试](../../../../tests/fit-mesh.test.mjs)从正面、后面和两侧以 5 mm 步长检查可见灯面，各灯至少取三档高度。GD3 与 GE8 另按 50 mm 间隔检查车头至前风挡的侧面上轮廓，比较尾灯周围两侧漆面法线，并量取 GE8 后杠饰板的内凹深度。GD3 在离地 620、700、750、800、830 mm 处检查头灯正面宽度和侧面长度。另沿车长每隔 20 mm 检查灯罩上下边缘，防止灯眉越过机盖缝线。后灯从左右后斜机位检查远侧尾灯是否可见，沿后窗边缘检查灯尖、漆面和顶翼，并量取尾门下缘与后杠之间的深度变化。GK5 额外检查竖段，离地 1010 mm 时单侧灯罩横向约 609–781 mm，1280 mm 时收至约 531–601 mm。另从车后测量牌照、凹槽底面与左右漆面的相对深度。通用测试检查共边、斜向遮挡、原高及降车身 20、40 mm 的满舵间隙和交通车玻璃。

[GE8 原厂规格](https://www.honda.co.jp/auto-archive/fit/2010/webcatalog/spec/pdf/fit-spec-list.pdf) · [GK5 原厂规格](https://www.honda.co.jp/auto-archive/fit/2020/common/pdf/fit_spec_list.pdf) · [GS4 原厂规格](https://www.honda.co.jp/auto-archive/fit/2026/common/pdf/fit_spec_list.pdf)
