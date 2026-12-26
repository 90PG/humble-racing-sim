# MX-5 ND 尾灯与后杠

[同步旋转修改前后的 ND3 2.0 SP](../checks/model-compare.html#tail) · [灰车修前修后](../checks/model-tail-comparison.png) · [实车近照与游戏装配](../checks/model-tail-detail.png) · [同机位实拍叠图](../checks/model-tail-trace.png)

## 轮廓怎么读

- [正后与正侧线稿](../checks/model-tail-drawing.png)中，橙色为原图，蓝色为可见灯罩，绿色为灯窝边缘。上排为本次修改前，下排为当前装配。右下角伸向后杠的曲线属于灯窝。侧面能看到灯罩的窄边和向前包住翼子板的尖端。
- 实拍叠图中的青线沿着灯罩和车漆共用的边。绿线从厢盖外端绕过圆灯下方，再收回灯翼。黄线上方一条是厢盖的折边，下方一条是后杠最向外凸起的棱。三组线都从装配三角形的实际边投影，只用于核对。
- [原厂照片与两版网格](../checks/model-tail-photos.png)分别比较后视、近侧视。[四个角度](../checks/model-tail-angles.png)展示车身如何逐渐遮住圆灯底端。[七个实车机位](../checks/model-rear-photos.png)用于复核两侧翼子板、厢盖和后杠的整体关系。

## 取点与复核

[建模脚本](model.py)用毫米表示车身坐标，X 从中线向两侧量，Y 为高度，Z 以两轴中点为原点、向车头为正。以下为 2.0 SP 基准车身的造型取点，均为线稿和实拍估计值。

| 部位 | 模型中的取点 | 核对方法 |
| --- | --- | --- |
| 圆灯 | 圆心 (±430, 716, −1852)，半径 75。灯面向外转 11°、仰起 6° | 在灯面局部坐标中量半径。外侧的弦与灯翼相接。每侧只有一种红色材质 |
| 灯翼 | 外尖 (±682, 705, −1622)，沿两块平面向车头延伸 | 对比两视图同一高度的灯角、最宽点和下沿 |
| 厢盖 | 中线处折边高 759，Z 约 −1922。到圆灯内侧高 753 | 比较折边上下两块漆面的法线，沿两灯间的折边确认车漆连续 |
| 灯窝 | 底边高 634，外端在灯翼下方收回。贴灯的一圈面和后杠上方的宽面分开 | 逐角度检查圆灯下沿的露出量。比较灯窝下方的面法线，排查向下放射的三角折痕 |
| 后杠 | 中央最高棱高 636，Z 为 −2005。圆灯下方的棱高约 613 | 从中线向两侧取纵截面，最高棱连续下降并转入侧围 |

正交图使用整车原有的轮心、接地线、车宽和轴距标定，局部仅等比放大。实拍采用估计的透视相机。近照以圆灯中心、上下缘、翼尖和厢盖高度为定位参照。各条轮廓共用相机和尺度。拍摄距离、镜头畸变和线稿笔宽都会影响叠合，照片不能给出毫米级的实车尺寸。

运行 [rear.py](rear.py) 时，第一个参数为工作目录，内含 `game/` 的游戏装配和 `out/nd/views.json`，可另传前版装配目录。以 [compare.py](compare.py) 更新对照页时默认保留重建前以及本次灯窝修改前的快照。传入额外两个文件可分别更新这两份快照，第二份取 ND3 的 `nd320.json`。测试见 [vehicle-dimensions.test.mjs](../../../../tests/vehicle-dimensions.test.mjs)。

## 照片出处

[马自达 2016 英规 MX-5 画册](https://autocatalogarchive.com/wp-content/uploads/2017/04/Mazda-MX-5-2016-UK.pdf#page=5)印刷页 8–9 的软顶车提供了[后视](../photos/rear/nd1-uk-rear.jpg)和[右侧视角](../photos/rear/nd1-uk-side.jpg)。原图归原权利人所有，用于车型核对。

下表链接指向本地参考图和 Wikimedia Commons 原始文件页。图中使用的实拍局部经裁切、缩放，近照另有叠加网格轮廓的版本。CC BY-SA 4.0 照片的这些改编同样采用 CC BY-SA 4.0。照片不进入游戏网格或材质。

| 本地参考 | 摄影者与原始文件 | 授权 |
| --- | --- | --- |
| [ND3 左灯近照](../photos/rear/nd3-lens.jpg) | [Tokumeigakarinoaoshima](https://commons.wikimedia.org/wiki/File:The_rear_light_of_Mazda_ROADSTER_S_Leather_Package_V_Selection_%285BA-ND5RE%29.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [ND1 正后](../photos/rear/nd1-straight.jpg) | [Tokumeigakarinoaoshima](https://commons.wikimedia.org/wiki/File:The_rearview_of_Mazda_ROADSTER_S_Spacial_Package_%28DBA-ND5RC%29_with_manual_transmission.JPG) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [ND1 右后](../photos/rear/nd1-red-right.jpg) | [TTTNIS](https://commons.wikimedia.org/wiki/File:Mazda_Roadster_ND_rear.jpg) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [ND1 左后](../photos/rear/nd1-red-left.jpg) | [MercurySable99](https://commons.wikimedia.org/wiki/File:2016_Mazda_MX-5_Miata_Grand_Touring%2C_rear_left%2C_06-13-2026.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [ND1 右后低机位](../photos/rear/nd1-low-right.jpg) | [Kickaffe (Mario von Berg)](https://commons.wikimedia.org/wiki/File:2015_Mazda_MX-5_ND_2.0_SKYACTIV-G_160_i-ELOOP_Heckansicht_Rubinrot-Metallic.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [ND1 右侧斜后](../photos/rear/nd1-oblique-side.jpg) | [Kickaffe (Mario von Berg)](https://commons.wikimedia.org/wiki/File:2015_Mazda_MX-5_ND_2.0_SKYACTIV-G_160_i-ELOOP_Rubinrot-Metallic_Seitenansicht.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [ND1 后上方](../photos/rear/nd1-high.jpg) | [Tokumeigakarinoaoshima](https://commons.wikimedia.org/wiki/File:The_rearview_of_Mazda_ROADSTER_S_Spacial_Package_%28DBA-ND5RC%29_with_automatic_transmission.JPG) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [ND3 白车左后](../photos/rear/nd3-white-left.jpg) | [Tokumeigakarinoaoshima](https://commons.wikimedia.org/wiki/File:The_rearview_of_Mazda_ROADSTER_S_Leather_Package_V_Selection_%285BA-ND5RE%29.jpg) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [ND1 白车灯组细节](../photos/rear/nd1-lens.jpg) | [Kickaffe (Mario von Berg)](https://commons.wikimedia.org/wiki/File:2015_Mazda_MX-5_ND_2.0_SKYACTIV-G_160_i-ELOOP_Arachnewei%C3%9F-Metallic_Heckansicht_Detail.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [ND1 全侧面](../photos/rear/nd1-wide-side.jpg) | [Tokumeigakarinoaoshima](https://commons.wikimedia.org/wiki/File:The_leftside_of_Mazda_ROADSTER_S_Spacial_Package_%28ND%29_with_automatic_transmission.JPG) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
