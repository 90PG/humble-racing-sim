# Honda Fit GK5 RS Honda SENSING（2017 后期日规 6MT）

车型编号 `fit14`。五门掀背、前置前驱、L15B、六速手动，采用后期 RS / Honda SENSING 外饰。GK5 采用 4045 mm 的日规 S/RS 车长，未误用普通版 3990 mm。

[四角模型](checks/model-oblique.png) · [前灯调整对比](../Honda-Fit-GD3/checks/model-headlights.png) · [重建前后](checks/model-comparison.png) · [四视叠图](checks/model-orthographic.png) · [Blender 场景](docs/GK5.blend) · [脚本](docs/model.py) · [车型索引](../README.md)

![GK5 RS 重建](checks/model-oblique.png)

## 车身复核

按 2017 日规 RS 后斜照重做尾灯。下半段包到后翼子板，在离地 1050 mm 处折向后窗两侧的窄竖段。后窗下角向外放宽，银色饰条从牌照上方沿两侧折面延伸到灯旁。尾门牌照座内收，后杠保留中央下开口与两侧斜切口。侧门下部从前门槛向后轮拱斜向折入。

[同机位车尾](checks/model-hatch.png) · [后斜照局部叠图](checks/model-tail.png) · [前后实车叠图](checks/model-photos.png) · [转动主灯](checks/model-light.png) · [环绕 36 视角](checks/model-orbit.png) · [四代取点与验收](../Honda-Fit-GD3/docs/README.md#同机位验收)

## 尺寸与版本

| 长 × 宽 × 高 | 轴距 | 前 / 后轮距 | 前后轮胎 | 车身三角面 |
| --- | --- | --- | --- | ---: |
| 4045 × 1695 × 1525 mm | 2530 mm | 1475 / 1465 mm | 185/55 R16 | 500 |

按[本田轮胎与轮辋规格](https://www.honda.co.jp/customer/auto-archive/fit/2013/faq/qa006/)采用 16 × 6J 的后期 RS 轮组。十条切削亮面延伸到中心，五条较细的暗辐分隔各对亮辐。[四代轮组实装](../Honda-Fit-GD3/docs/README.md#原厂轮组)

尺寸取日规 [Honda 2017 规格表](source-fit-spec-2017.pdf) 与 [Carsensor F003](https://www.carsensor.net/catalog/honda/fit/F003/M006G028/)。前悬 / 后悬为 845 / 670 mm。轮心横向为 ±737.5 / ±732.5 mm。

L15B 1496 cm³ 自然吸气，整备质量 1070 kg，132 PS / 6600 rpm，155 N·m / 4600 rpm。齿比取[日规规格表](source-fit-spec-2017.pdf)的 RS FF 六速手动列。

## 参考图与标定

- `source-fit-gk-facelift-views.png` 是 2017 改款 RS 正、侧、俯视主图，`source-fit-gk-three-view.png` 为同代三视比例补充。裁图见 [front](front.png)、[side](side.png)、[top](top.png)。
- `source-jazz-19127.jpg` / [原图](https://www.the-blueprints.com/vectordrawings/show/19127/honda_jazz/) 补充同代后视，裁为 [rear](rear.png)，尾灯包角和后窗下沿再由日规 RS 照片核对。
- `docs/stations.py` 记录像素锚点、车窗、尾灯和 23 处半宽。前视 `(431.5,628)`、后视 `(187,284)`、侧视轮心 `(875.5,609.5)`。

GK5 保留细长上挑的大灯。灯罩内角顺着中网收口，灯下的两块平面在前杠上沿交接。RS 前唇和后杠单独分面，尾灯向上包过 C 柱。镜壳固定在门板，前后灯罩与相邻钣金共边。

## 日规照片与验收

[RS 前视](photos/front-rs-2017.jpg)、[RS 后视](photos/rear-rs-2017.jpg) 用于包围、灯角和尾翼核对。`checks/overlay-before-*.png` 与 `overlay-after-*.png` 保留修改前后投影，模型正投影和斜视图为最终游戏装配结果。复现命令见 [GD3 说明](../Honda-Fit-GD3/README.md#验收与复现)。
