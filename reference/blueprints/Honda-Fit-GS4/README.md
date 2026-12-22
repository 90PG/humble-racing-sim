# Honda Fit GS4 1.5 HOME（2022 日规 CVT）

车型编号 `fit20`。2022 年 10 月改款 5BA-GS4，五门前驱，L15Z 1496 cm³ 自然吸气，整备质量 1090 kg。最大功率 118 PS / 6600 rpm，最大扭矩 142 N·m / 4300 rpm。

[四角模型](checks/model-oblique.png) · [前灯调整对比](../Honda-Fit-GD3/checks/model-headlights.png) · [重建前后](checks/model-comparison.png) · [四视叠图](checks/model-orthographic.png) · [Blender 场景](docs/GS4.blend) · [脚本](docs/model.py) · [车型索引](../README.md)

![GS4 HOME 重建](checks/model-oblique.png)

## 车身复核

HOME 的上格栅贴近前灯内角，前杠下开口的两端抬高。后窗下沿与横向尾灯一起向外展开，尾灯靠车宽中线的一端收尖。牌照移到灯组下方，上窄下宽的槽口与前两代方向相反。后杠两端保留窄反光片。

[同机位车尾](checks/model-hatch.png) · [后斜照局部叠图](checks/model-tail.png) · [前后实车叠图](checks/model-photos.png) · [转动主灯](checks/model-light.png) · [环绕 36 视角](checks/model-orbit.png) · [四代取点与验收](../Honda-Fit-GD3/docs/README.md#同机位验收)

## 尺寸与传动

| 长 × 宽 × 高 | 轴距 | 前 / 后轮距 | 前后轮胎 | 车身三角面 |
| --- | --- | --- | --- | ---: |
| 3995 × 1695 × 1540 mm | 2530 mm | 1485 / 1475 mm | 185/55 R16 | 496 |

游戏保留 HOME 车身和汽油 CVT，默认配同代日规 RS 的 16 × 6J 黑底切削双五辐。车库选「原厂 B · HOME」和 15 英寸可换回 HOME 轮罩与 185/60 R15 轮胎。参见[本田两款轮组规格](https://www.honda.co.jp/customer/auto/fit/faq/qa011/)和[实装对照](../Honda-Fit-GD3/docs/README.md#原厂轮组)。

[本田 2022 改款说明](https://global.honda/jp/news/2022/4221006-fit.html)、[日规目录](https://www.carsensor.net/catalog/honda/fit/F004/M003G012/)和[本田规格表](docs/fit-spec-gs4.pdf)列出 1.5 HOME FF 汽油版。液力变矩器式 CVT 的前进速比为 2.526–0.408，倒车为 2.706–1.466，终传为 4.992。游戏中前进显示 D，目标转速随油门从经济巡航的 1250 rpm 向 6600 rpm 过渡。控制曲线为仿真估算。

## 四视图与标定

- [本田存档规格表第 1 页](https://www.honda.co.jp/auto-archive/fit/2026/common/pdf/fit_spec_list.pdf)的第一行尺寸图为同年型的 e:HEV HOME FF。汽油版与其共用 3995 mm 普通包围、车窗与轮距。采用 HOME 汽油 FF 的质量和动力。车顶天线计入 1540 mm 高度，前后悬约 815 / 650 mm，轮心横向为 ±742.5 / ±737.5 mm。
- 以 9 像素/点等比栅格化 PDF 区域 (92,548,574,643)，再裁[正视](front.png)、[侧视](side.png)、[俯视](top.png)。裁框分别为 (60,139,785,697)、(1088,132,2514,700)、(2721,27,4142,713)，左上角为原点。四视标定与取点见 [stations.py](docs/stations.py)。
- [后视](rear.png)取自同代五门 [Jazz e:HEV 后视补图](https://www.the-blueprints.com/vectordrawings/show/19038/honda_jazz_e-hev/)，保留原件 [source-jazz-19038.jpg](source-jazz-19038.jpg)。[2022 HOME 前斜照](photos/front-home-ehev-2022.jpg)来自[本田发布图册](https://global.honda/jp/news/2022/4221006-fit/image_download.html)第 8 项，用于改款前杠和灯角。前灯内下角用短斜边收口，保留饱满的灯罩和窄上格栅。灯肩处的横折线贯穿机盖，两侧车门板比轮拱处收进 11 mm。
- [同代后斜照](photos/rear-two-tone-2020.jpg)和[尾灯近照](photos/tail-hybrid.jpg)仅用于尾门及灯罩外沿。2020 年发布资料、原始 HOME 线稿和 Crosstar 对照图保留作年款和宽度对照。

复现及装配检查见 [GD3 说明](../Honda-Fit-GD3/README.md#验收与复现)。
