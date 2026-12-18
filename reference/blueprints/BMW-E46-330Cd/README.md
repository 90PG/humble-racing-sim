# BMW E46 330Cd 后期双门

车型编号 `e46330cd` · 长 × 宽 × 高 4488×1757×1369 mm · 轴距 2725 mm

正、侧、后视取自 2004 年款双门手册第 155 页。俯视用 2006 年改款双门线稿。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 图源

- [source-2004-p155.png](source-2004-p155.png) · 1788 × 1263 px · [出处](https://www.bmwsections.com/docs/d.php?file=2004_manual_3_series_coupe) · 正视 · 侧视 · 后视
- [source-coupe-2006.gif](source-coupe-2006.gif) · 1235 × 657 px · [出处](https://carblueprints.info/eng/prints/bmw/bmw-3-series-coupe-2006) · 俯视

[返回车型索引](../README.md)

## 相关资料

- [330Cd 后斜视，改装件另核](photos/rear-three-quarter-330cd.jpg)（[出处](https://img.kleinanzeigen.de/api/v1/prod-ads/images/53/53ed9176-af87-4231-a6e9-482bbeba04dc?rule=$_59.JPG)）
- [330Cd 侧视，改装件另核](photos/side-330cd.jpg)（[出处](https://img.kleinanzeigen.de/api/v1/prod-ads/images/db/db4dbf3a-592a-4228-b838-74dd778cefd3?rule=$_59.JPG)）
- [330Cd 正视，改装件另核](photos/front-330cd.jpg)（[出处](https://img.kleinanzeigen.de/api/v1/prod-ads/images/f9/f996411f-4ac6-41e1-a152-a231ef4bb523?rule=$_59.JPG)）
- [330Cd 后视，改装件另核](photos/rear-330cd.jpg)（[出处](https://img.kleinanzeigen.de/api/v1/prod-ads/images/f4/f4cb77a3-f8f6-4e85-813e-696d0f46902b?rule=$_59.JPG)）
- [实车照片](photos/)（6 份）
- [模型与验收对照](checks/)（8 份）

- [车头](photos/front-three-quarter-330ci.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S013/BM_S013_F002_M007_1_L.jpg)）
- [车尾](photos/rear-three-quarter-330ci.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S013/BM_S013_F002_M007_2_L.jpg)）
- 文件名含 330ci 的实拍为改款 330Ci，仅核对后期双门共用轮廓。

## 尺寸与轮组依据

[BMW 330Cd E46 2004 6MT](https://www.auto-data.net/en/bmw-3-series-coupe-e46-facelift-2003-330cd-204hp-10002)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1471 / 1483 | 225/45 R17 · 225/45 R17 | 8J / 8J

## 车头校准

[四视叠图和车头对比](checks/model-nose-overlay.png)中橙色为修前，蓝色为修后。底排为同机位的车身网格，左为修前，右为修后。线稿中的窗柱、灯芯及轮组不属于本次车身投影。

侧视轮心横坐标约 192、751 px，地面约 339 px。正、后视中线约 238、229 px，车宽约 371 px。俯视借用 2006 年款双门图，车长约 854 px。侧视按轴距 2725 mm 等比缩放，正后视按车宽 1757 mm 对齐地面和中线，俯视按全长 4488 mm 和前悬 768 mm 定位前轴。

后期灯底内段平直，外段向翼子板上扬。双肾上宽下窄，中间进气口下收，两侧保留独立雾灯窝。前杠参考 330Cd 正面实拍，套件开口与手册示意图有差异。在 Blender 中用 Python 调整灯罩和灯座共边、双肾及前杠开口，按游戏坐标将截面同步到 `e46Coupe` 和 `buildCarDetails`。车窗保持整片，前灯为白色单块，尾灯为红色单块。
## 轮眉与面数

[轮眉同机位对照](checks/model-arch.png)左为车头校准稿，右为轻量化后的装配网格。下两行依次为前、后轮口。黑色部分为内衬，图中不含车轮。

在 Blender 中沿轮口顶部两点向上取 26 mm 宽的折面，前轮口相对上缘外伸 6 mm，后轮口外伸 13 mm。这些数值按实车照片和车宽估算。每个轮口用两个三角面覆盖顶部，另两个接回原有斜边。顶点与内衬共用，拱脚位置不变。将截面参数同步至 `archCrown`，用装配网格核对四视图和轮胎扫掠。

车头校准前 532 面，车头校准后 544 面。简化后牌照凹槽、后杠饰条、镜壳、车顶和侧窗折点，合并灯眉和进气口的冗余分段后为 482 面。四个轮眉增加 16 面，最终为 **498 个三角面**，含内衬、底板、玻璃、灯具及后视镜，不含车轮和驾驶员。

[三款宝马的前轮眉布线](checks/model-arch-comparison.png)以绿色标出单侧轮眉。G80 M3 用 8 面，F96 X6 M 用 12 面，E46 用 4 面。对比采用游戏装配网格，前期与后期 E46 共用轮眉。

## 实车透视与机盖转角复核

按用户提供的前斜、后斜及侧面照片匹配轮心、灯角和后窗定位，调整机盖浅隆起、平缓车顶、后窗拐角、尾灯台阶和后杠下沿。整片侧窗与单色灯罩保持不变。双肾边框、格栅条、门缝、防擦条与牌照采用局部坐标材质着色，避免增加小件面数。照片匹配为手工选点近似，不能作为原厂尺寸测量。

机盖外缘的长斜边改成分段转角，新点保持原机盖平面，灯罩上沿与相邻包边共边。保险杠单独调整俯视收角。最终装配车身为 **500 个三角面**，仍保留四处浅轮眉与轮拱内衬。

[机盖转角修前修后](checks/model-corner-comparison.jpg)上排为转角修改前，下排为修改后，采用相同相机与光照。

验收使用隔离后的 E46 提交内容。513 项单元测试、构建及产物校验通过。完整物理校验有 13 项既有失败，改动前代码复跑的失败项与数值逐条相同，未更新物理基线。
