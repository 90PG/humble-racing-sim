# Honda Civic Type R EK9 1997–2000 5MT

`ek9` · 1997 年 8 月日规前期型 E-EK9 · 三门掀背 · B16B、前驱、五速手动 · 冠军白

[实车与重建前后对照](checks/model-comparison.png) · [Blender 工程](docs/EK9.blend) · [建模脚本](docs/model.py) · [实车照片与取点](docs/README.md) · [车型索引](../README.md)

![冠军白 EK9 游戏装配网格](checks/model-oblique.png)

## 日规版本辨识

- **1997 年 8 月前期型 E-EK9**。公路版重 1070 kg。同期还有 1040 kg 的比赛底车（レースベース車），这是按用途划分的配置。[本田主要诸元](https://www.honda.co.jp/factbook/auto/CIVIC/19970822/cv97-013.html)
- **1998 年 9 月后期型**。本田于 9 月 4 日发售小改款，全系调整车头和车尾外观。辨认时可对照前期车的细中网和灯罩轮廓。[本田改款公告](https://global.honda/jp/news/1998/4980903.html)
- **1999 年 12 月 16 日增设 Type R・X**。在后期 Type R 上增加 CD 音响、遥控解锁、车身同色电折叠后视镜、铝面踏板和专色碳纤维纹饰板等。动力仍为 B16B 1595 cc、185 PS、160 N·m，配 5MT。[本田配置公告](https://global.honda/jp/news/1999/4991216a.html) · [GF-EK9 Type R・X 目录](https://gazoo.com/catalog/maker/HONDA/CIVIC/199509/2002613/)

“2000”通常指年份。2000 年的 EK9 属后期，单凭年份不能确定是 Type R・X。

## 游戏版本与建模

车库在 EK9 卡片下列出五个版本，分别保存调校和改装。原有 `ek9` 存档沿用前期公路版。

版本 | 车身 | 全长 | 整备质量 | 原厂轮面
--- | --- | ---: | ---: | ---
`ek9` 1997 前期 | E-EK9 | 4180 mm | 1070 kg | 白色七辐
`ek9race` 1997 比赛底车 | E-EK9 | 4180 mm | 1040 kg | 深色钢圈
`ek9fl` [1998 后期](https://gazoo.com/catalog/maker/HONDA/CIVIC/199509/2001465/) | GF-EK9 | 4185 mm | 1070 kg | 白色七辐
`ek9flrace` [1998 运动赛事底车](https://gazoo.com/catalog/maker/HONDA/CIVIC/199509/2001466/) | GF-EK9 | 4185 mm | 1040 kg | 深色钢圈
`ek9rx` [1999 Type R・X](https://gazoo.com/catalog/maker/HONDA/CIVIC/199509/2002613/) | GF-EK9 | 4185 mm | 1070 kg | 白色七辐

[后期车身](../../../src/js/simulation/vehicle-dynamics/ek9-variants.mjs)复用前期轴距、车顶和玻璃，在装配时调整前灯内角与灯眉、机盖前缘、中网、保险杠侧开口和前唇。加长的 5 mm 分配给前悬，局部尺寸按外观估计。两期尾灯转向区分别用橙色和透明浅色表现，参见[前后期外观对照](https://minkara.carview.co.jp/userid/3144821/blog/44177180/)。比赛底车的钢圈孔型为近似表现。Type R・X 与后期公路版共用车身和动力，未单独建模音响等座舱配置。比赛底车保留 185 PS 和相同齿比，由整备质量差异影响加速与制动。

## 轮毂

- 前后期公路版及 Type R・X 共用 A 款白色七辐。按[本田发布照片](photos/honda-1997-ek9-front.jpg)调整辐根、外肩、白色中心盖和无外框的红色 H。参考[原厂轮实测](https://lightweightwheels.jp/?p=8246)和[原装轮规格](https://jspecauto.com/product/set-of-4-used-15x650-jdm-97-00-honda-civic-ek9-type-r-oem-wheels-in-white-finish-for-sale/)，轮辋 15×6J，五孔节圆直径 114.3 mm。
- 两款比赛底车的 A 款按[本田手册的轮胎与轮辋表](https://www.honda.co.jp/ownersmanual/pdf/auto/civictyper/30S03900_web.pdf#page=167)采用 15×5.5J 钢圈。冲压盘面、16 个通风孔与翻边为外观近似，孔数未经实物确认。
- 各版沿用 195/55 R15 轮胎。B 白色五辐、C 深边八辐、D 弧形十辐为游戏改装选项，沿用五孔节圆。更换轮面不改变轮胎尺寸。

## 前期原厂尺寸与版本

依据[本田 1997 年发布资料](https://global.honda/jp/news/1997/4970822.html)和 [Civic Type R Fact Book 第 13 页](https://www.honda.co.jp/factbook/auto/CIVIC/19970822/cv97-013.html)的 E-EK9 主要诸元。选用整备质量 1070 kg 的版本。[Carsensor 目录](https://www.carsensor.net/catalog/honda/civic_type_r/F001/M001G001/)的车宽取整为 1.70 m，游戏用原厂毫米值。公路版[轮组](wheels-ek9.json)取 6J。

长 × 宽 × 高 | 轴距 | 前 / 后轮距 | 前后轮胎 | 前 / 后悬估值
--- | --- | --- | --- | ---
4180 × 1695 × 1360 mm | 2620 mm | 1480 / 1480 mm | 195/55 R15 84V | 860 / 700 mm

原厂尺寸图保留了[正面](source-008-002.jpg)、[侧面](source-008-003.jpg)和[俯视](source-008-004.jpg)三张原件，分别来自第 13 页的 [008-002](https://www.honda.co.jp/factbook/auto/CIVIC/19970822/image3/008-002.jpg)、[008-003](https://www.honda.co.jp/factbook/auto/CIVIC/19970822/image3/008-003.jpg) 和 [008-004](https://www.honda.co.jp/factbook/auto/CIVIC/19970822/image3/008-004.jpg)。本田侧图前后轮心横坐标约 84.5 / 312.2 px，两端约 9.5 / 373 px。按轴距换算前后悬约 863 / 700 mm，以 4180 mm 闭合到 860 / 700 mm。原厂正面图按车宽换算高度约 1430 mm，俯视按车长换算宽度约 1610 mm，且没有后视图。保留原始比例和尺寸标注以核对版本，标定使用下方完整四视图。另存[旧合图](source-4996.gif)及 [GetOutlines 出处](https://getoutlines.com/blueprints/4996/1997-honda-civic-type-r-hatchback-blueprints)备查。

## 四视标定

取 [The-Blueprints 24942](https://www.the-blueprints.com/vectordrawings/show/24942/honda_civic_type_r_ek9/) 的 [1997–2000 EK9 合图](source-24942.jpg)（[原始链接](https://www.the-blueprints.com/modules/vectordrawings/preview-wm/honda_civic_type_r_ek9.jpg)）。侧图可见每侧一扇长门、一个把手，门缝止于 B 柱，后轮前无独立门口。俯图两侧均为长门和固定后侧窗。正后视与同张图中的三门车顶线、镜位、肩宽相符。前期中网、前唇、灯罩边界、后杠与翼端按[本田前后斜照和尾翼近照](docs/README.md)校正，沿用冠军白车的白色七辐轮面。图源仅供本地建模。

侧视轮心约 268.75 / 720.25 px，轴距与车长之比约 451.5 / 720 = 0.627，原厂为 2620 / 4180 = 0.627。侧视图后轮接地线比前轮高约 4 px，采用两轮接地的中值，车顶比标称高度低约 35 mm。正后视均以原图 x ≈ 1055.6 px 为中线。两图分别等比缩放并水平翻转其一后，车顶离地约 227 px、两镜外缘间约 318 px、两胎外缘间约 276 px。轮胎接地齐平，车顶与前后肩线端点对称，无明显汇聚。灯内分色、图上深色镜壳和 B 柱不作为游戏分件依据。

以下均为左上角起算的像素坐标，裁框右、下不含在内。各视图仅裁切，未旋转、镜像或拉伸。基准点在分图上，正后视为地面中点，侧视为两轴中点正下方，俯视为两轴中点。俯视未标轮心，以前端 35.5 px 加上 2170 × 720 / 4180 px 得到纵向原点。

分图 | 原图裁框 | 分图基准 (u, v) | 等比标尺
--- | --- | --- | ---
[正](front.png) | 873, 78, 1238, 360 | 182.6, 253.5 | 车宽 281 px / 1695 mm
[侧](side.png) | 85, 65, 865, 399 | 409.5, 268 | 轴距 451.5 px / 2620 mm
[后](rear.png) | 873, 488, 1238, 773 | 182.6, 261 | 车宽 281 px / 1695 mm
[俯](top.png) | 85, 444, 865, 820 | 409.28, 186.5 | 车长 720 px / 4180 mm

俯视裸车宽约 282 px，按车长等比折算约 1637 mm，比标称宽度少约 58 mm。两侧轮拱与车门都有这项差异，前后视的独立宽度标注和原厂参数均为 1695 mm。叠图保留这项偏差。纵向位置按车长读取，左右收分按所在截面相对图示裸车宽的比例估读，再以原厂半宽 847.5 mm 定车肩。详见[取点及游戏网格复核](docs/README.md)。

## 游戏装配与复核

浅折面机盖接入灯眉，灯罩与翼子板共边。前杠有独立包角和下唇，牌照位于尾门中段。C 柱直接接入两侧尾翼支座。侧窗每边一整片，只有同一块玻璃内部使用平滑法线。四张叠图采用相同基准和原厂轮组，棕色为原图，蓝色为游戏装配后的轮廓、折边与材质边界。

视角 | 重建前 | 重建后 | 游戏正投影
--- | --- | --- | ---
正 | [叠图](checks/overlay-before-front.png) | [叠图](checks/overlay-after-front.png) | [模型](checks/model-front.png)
侧 | [叠图](checks/overlay-before-side.png) | [叠图](checks/overlay-after-side.png) | [模型](checks/model-side.png)
后 | [叠图](checks/overlay-before-rear.png) | [叠图](checks/overlay-after-rear.png) | [模型](checks/model-rear.png)
俯 | [叠图](checks/overlay-before-top.png) | [叠图](checks/overlay-after-top.png) | [模型](checks/model-top.png)

重建前 522 个三角面，重建后基础网格 **550 个**。其中车壳含尾翼 288，底板、轮拱内衬及镜座 86，车顶 18，窗框 46，玻璃 44，前灯 18，尾灯 12，镜壳 8，镜面 6，进气口与中网 18，后牌照 6。车轮另计。

游戏装配时在上中网和尾门牌照上方各加一枚[红底银色 H 徽标](../../../src/js/simulation/vehicle-dynamics/ek9-badges.mjs)。每枚红底 2 面、银色 H 6 面，保留车壳轮廓和灯具，加上转向灯罩 24 面，前期实装 **590 面**，后期两侧开口另加 4 面，共 **594 面**。徽标独立于车漆、制动灯和 Blender 导出文件。

实测游戏网格的 11 个材质组与 Blender 导出逐组三角形绕序一致，各坐标误差小于 0.001 mm。

## 复现

在仓库根目录用 Blender 5.3.1 运行。工程按米建模，车头朝 −Y，Z 向上。正、右、后、顶正交视图分别显示打包的对应底图。脚本按 (X, Z, −Y) 导出游戏毫米坐标，以地面两轴中点为原点，轴心 Z = ±1310 mm，轮心 X = ±740 mm。

```sh
ek9dir=reference/blueprints/Honda-Civic-EK9
ek9out=$(mktemp -d)
blender -b --factory-startup --python-exit-code 1 -P "$ek9dir/docs/model.py" -- "$ek9out"
cmp "$ek9out/ek9-mesh.json" "$ek9dir/docs/ek9-mesh.json"
cmp "$ek9out/ek9-mesh.mjs" src/js/simulation/vehicle-dynamics/ek9-mesh.mjs
node --test tests/vehicle-windows.test.mjs tests/vehicle-dimensions.test.mjs tests/wheel-fitment.test.mjs tests/traffic-body.test.mjs
```

修改[建模脚本](docs/model.py)后同步更新[工程](docs/EK9.blend)、[三角面](docs/ek9-mesh.json)和[游戏网格](../../../src/js/simulation/vehicle-dynamics/ek9-mesh.mjs)，核对[车身定义](../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs)中的轮廓、前灯和后转向灯位置。
