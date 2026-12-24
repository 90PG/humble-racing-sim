# Honda Civic Type R FD2 · 2007 年 3 月日规

游戏编号 `fd2`，ABA-FD2 前期四门三厢、冠军白、带空调、前驱 6MT。使用独立的 [Blender 工程](docs/FD2.blend)和[游戏网格](../../../src/js/simulation/vehicle-dynamics/fd2-mesh.mjs)。本地调研目录记录过旧版撤回，本次从四视线稿重建。没有可用的旧版装配网格。

[四视叠图](checks/model-overlay.png) · [转动光源](checks/model-light.png) · [取点脚本](docs/model.py) · [本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=fd2&drive=manual&autostart=1&imagery=0)

![游戏装配网格的前后斜视图](checks/model-quarters.png)

## 车型和实车依据

[本田 2007 年 Fact Book 第 7 节](https://www.honda.co.jp/factbook/auto/CIVIC_TYPE_R/200703/07.html)给出以下原厂规格。前、后悬按侧视轮心估算，两端取整后闭合至全长。

长 × 宽 × 高 | 前悬 / 轴距 / 后悬 | 前 / 后轮距 | 轮胎与轮辋 | 前 / 后制动盘
--- | --- | --- | --- | ---
4540 × 1770 × 1430 mm | 890 / 2700 / 950 mm | 1505 / 1515 mm | 225/40 R18 · 7.5J | 320 / 282 mm

- K20A 自吸四缸，1998 cc，压缩比 11.7，整备质量 1270 kg。225 PS @ 8000 rpm，215 N·m @ 6100 rpm。六挡速比 3.266、2.130、1.517、1.147、0.921、0.738，倒挡 3.583，主减速比 5.062，前桥螺旋齿轮 LSD。游戏以 PS 定峰值，悬挂、质心、差速器锁止量、声浪和中间扭矩点为模拟标定。游戏内按日规道路状态限速 180 km/h。
- [本田发布照片](https://global.honda/en/newsroom/news/2007/4070329-civic-eng/image_download.html)的[前斜视](photos/front-official.jpg)、[后斜视](photos/rear-official.jpg)和[侧前方](photos/side-official.jpg)分别为 am_cv0703086H、am_cv0703088H、am_cv0703085H，沿用本地旧资料目录的相对链接。核对前杠中央梯形进气口、两侧刹车风道、翼座向后倾斜、黑色翼面、右侧单尾喉与车身下沿。
- [Carsensor 前期 2.0 目录](https://www.carsensor.net/catalog/honda/civic_type_r/F003/M001G001/)核对冠军白、鲜蓝珍珠、超级铂金银。图源为同代 M001 的[前斜视](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F003_M001_1_L.jpg)、[后斜视](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F003_M001_2_L.jpg)和[双层仪表](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F003_M001_5_L.jpg)，本地见[前](photos/front-quarter.jpg)、[后](photos/rear-quarter.jpg)、[仪表](photos/instruments.jpg)。A 款为实车白色七辐五孔。B 白色六辐、C 双五辐、D 石墨十辐供游戏改装选用。

## 四视校准

[The-Blueprints 20017](https://www.the-blueprints.com/vectordrawings/show/20017/honda_civic_type_r_sedan/) 的 [2007 Type R Sedan 公开预览](https://www.the-blueprints.com/modules/vectordrawings/preview-wm/honda_civic_type_r_sedan_2007.jpg)保留为[完整原图](source-20017.jpg)，1280 × 905 px。侧面可见两个把手、B 柱、独立后门缝及后轮前的门槛，俯视两侧门口和车顶相符。正后视均为同张合图的四门高翼版，后期灯芯与两厢版不参与取点。所有外部图片和打包底图的工程只供本地核对，按仓库规则不随游戏分发。

分图 | 原图左上角及宽高，px | 分图原点，px | 标尺
--- | --- | --- | ---
[正面](front.png) | 870, 62 · 370 × 278 | 185, 269 | 裸车宽 306 px / 1770 mm
[侧面](side.png) | 10, 60 · 830 × 280 | 410.5, 270 | 轴距 466 px / 2700 mm
[后面](rear.png) | 870, 480 · 370 × 290 | 185, 268 | 裸车宽 306 px / 1770 mm
[俯视](top.png) | 10, 437 · 830 × 386 | 24 + 782 × 2240 / 4540, 191.5 | 车长 782 px / 4540 mm

四张图仅裁切，未非等比拉伸。正、后视以中线和地面配准，镜外缘相距约 346 px，胎外缘约 303 px，车顶离地约 245–246 px。反向检查中线、车肩和胎底齐平，无明显汇聚。侧视两轴约在 177.5 和 643.5 px，轴距占全长 466 / 782，实车为 2700 / 4540。俯视未标轴心，按前端加 2240 mm 定两轴中点，图示裸车宽约 306 px。图上粗线、阴影和标称尺寸有数毫米至数十毫米的差异，以本田参数为准。

## 造型与复核

Blender 中使用米，沿 −Y 为车头，Z 向上。四张底图打包在正交视图中。按游戏局部坐标 X、Y、Z 记录毫米取点，纵向零点为前后轮心中点，前后轴为 ±1350，轮心横向为 ±752.5 和 ±757.5。前风挡中线由 (Y 907, Z 1330) 上升到 (1326, 370)，后窗从 (1374, −1170) 到 (1065, −1855)。侧窗每侧一整片，保留后门窗的上扬下沿。仅在同一玻璃内平滑法线。

前灯下缘在中外段轻折，外角顺着前翼子板向后扫。尾灯横跨后翼子板与厢盖，灯内圆形反射器按规范并入连续红色灯罩。支座底部埋入厢盖 3 mm，黑色翼面与支座一同拆装。拆除后整块厢盖保留。与[初稿叠图](checks/model-overlay-first.png)对照，[定稿](checks/model-overlay.png)降低了风挡中段并加上侧裙上方的内折。橙色为参考图，蓝色为实际装配轮廓、折边与材质边界。四角投影用简化材质，另用车库实机检查原厂配色。

[装配检查](docs/assembly.mjs)按材质分组核对顶点绕序和坐标。车身 **523 个三角面**，含漆面 223、底板内衬与镜座 82、车顶 14、窗框 36、玻璃 45、前后灯 26、镜壳与镜面 8、支座和翼面 52、其余开口与饰件 37。拆翼后 471 面。车轮另计。15 组车身网格与 Blender 导出的最大坐标差小于 0.001 mm。检查正面及左右 35° 灯罩遮挡、轮组从左满舵到右满舵以及降低 0、20、40 mm 的间隙。

## 复现

在仓库根目录运行。需要本地四张 PNG、Blender 5.2、Node.js、Python 3、NumPy 与 Pillow。导出文件仅含游戏网格、玻璃法线和外轮廓，车头朝 +Z，Y 向上。

```sh
d=reference/blueprints/Honda-Civic-FD2
work=$(mktemp -d)
blender -b --factory-startup --python-exit-code 1 -P "$d/docs/model.py" -- "$work/out"
python3 "$d/docs/checks.py" "$work" draft
cmp "$work/out/fd2-mesh.mjs" src/js/simulation/vehicle-dynamics/fd2-mesh.mjs
node "$d/docs/assembly.mjs" "$work/game"
python3 "$d/docs/checks.py" "$work" game
node tools/car-registration-audit.mjs
node --test --test-name-pattern='FD2|fd2|wrapped front|inset lamp|redrawn panels|redrawn traffic|overhang' tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs
```
