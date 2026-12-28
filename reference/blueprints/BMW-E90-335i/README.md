# BMW E90 335i M Sport

游戏编号 **e90**。原型为 2007–2008 年欧规前期四门 335i，选装 M Sport 套件和 18 英寸 193M 星形十五辐轮。动力为 N54B30 3.0 L 双涡轮直六、ZF 六速自动变速箱和后轮驱动。长宽高 4520 × 1817 × 1421 mm，轴距 2760 mm，前后轮距 1500 / 1513 mm。

[正视线稿](front.png) · [侧视线稿](side.png) · [后视线稿](rear.png) · [俯视线稿](top.png) · [返回索引](../README.md)

与 [前期 323i M Sport](../BMW-E90-323i/README.md) 共用线稿和 Blender 建模脚本。335i 用 18 英寸 193M 轮圈，左右各一个圆形排气口。323i 用 17 英寸 194M 轮圈，两个圆形排气口并排位于左侧。

## 线稿与版本

- [GetOutlines 6691：2007 E90 四门 3 系四视图](https://getoutlines.com/blueprints/6691/2007-bmw-3-series-e90-sedan-blueprints) · [原图](source-6691.gif)
- [GetOutlines 6727：2007 E90 335i 侧面及 3.0T 机械资料](https://getoutlines.com/blueprints/6727/2007-bmw-3-series-e90-335i-sedan-blueprints) · [原图](source-6727.gif)
- [Auto-Data：E90 335i 306 hp，2007–2008](https://www.auto-data.net/en/bmw-3-series-sedan-e90-335i-306hp-9937) · [BMW Wheel Style 193M](https://bmwoemwheels.com/rim-models/bmw-wheel-style-193/)
- [Carsensor：2008 日规 335i M Sport 实车及图片集](https://www.carsensor.net/usedcar/detail/AU5848612286/index.html)。参考车为日本市场、珍珠白 335i M Sport。用于核实包围、灯角、后杠和左右排气，不作为四视正投影或尺寸来源。

GetOutlines 6691 原图为 2815 × 1530 px，四视分图从原图直接裁切，坐标按左、上、右、下取值，右下边界不含在裁切内。

视图 | 原图裁切框 | 等比标定
--- | --- | ---
正视 | 0, 0, 1042, 765 | 中线 x=423，地面 y=540；1817 mm 车宽对应 618 px
侧视 | 1042, 0, 2815, 765 | 车头向左；两轴中心 x=437、1377，地面 y=535；2760 mm 轴距对应 940 px
后视 | 0, 765, 1042, 1530 | 中线 x=418，地面 y=568；1817 mm 车宽对应 608 px
俯视 | 1042, 765, 2815, 1530 | 车头向左；全长 4520 mm 对应 1519 px。尺寸图标注前悬 755 mm，以此前悬定位纵向轴中点

四视图来自同一张 2007 年四门图纸。侧视图可见同侧两只门把手、B 柱、独立后门和后门缝。标准车图纸用于车顶、前后风挡、轮拱、灯罩外沿和车身截面。图中下进气口与后杠排气布局属于普通版，M Sport 的前后包围、侧裙和左右排气按 2008 年日规实车照补充。

已归档的照片和用途如下。

- [前斜照](photos/front-quarter-2008-jp.jpg) · [原图](https://ccsrpcma.carsensor.net/CSphoto/bkkn/885/794/U00045885794/U00045885794_001L.JPG)。对照机盖、灯外角与前杠转折。
- [车头](photos/front-2008-jp.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/885/794/U00045885794/U00045885794_1_001.jpg)。对照双肾格栅、左右前灯与下进气。
- [侧前照](photos/front-side-2008-jp.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/885/794/U00045885794/U00045885794_2_001.jpg)。对照前角包边和 M Sport 侧裙。
- [后斜照](photos/rear-quarter-2008-jp.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/885/794/U00045885794/U00045885794_4_001.jpg)。对照后窗、厢盖、灯角与后杠衔接。
- [低位后照](photos/rear-low-2008-jp.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/885/794/U00045885794/U00045885794_5_001.jpg)。核对扩散器、牌照区和双边单出排气。
- [扩散器细节](photos/diffuser-2008-jp.jpg) · [原图](https://ccsrpcml.carsensor.net/CSphoto/ml/885/794/U00045885794/U00045885794_6_001.jpg)。补核下护板宽度、出气口数量和位置。

## 尺寸、轮组与取点

轴距和车身长、宽、高采用上述 2007–2008 四门 E90 335i 参数。前后轮距为 1500 / 1513 mm。车壳最大半宽 908.5 mm，不含后视镜；镜壳使模型总宽达到 2013 mm。纵向原点位于两轴中点，车头为局部 +Z，前后轮心为 +1380 / −1380 mm。按 4520 mm 全长、2760 mm 轴距得前悬 755 mm、后悬 1005 mm。

原厂交错轮组为前 8J、225/40 R18，后 8.5J、255/35 R18。17、19 英寸自定义选项及其余原厂轮面沿用车辆已有轮组目录。

灯罩以四视线稿和实车照片的灯壳、车漆边界取点。前灯外角回折到翼子板，后灯从厢盖面延伸到后翼子板，同一侧的着色轮廓保持相连。前包围保留机盖上沿、中央双肾格栅和三段式下部开口。后包围按实车照片增加深色下部饰板与左右排气口。灯、玻璃、侧裙、轮拱内衬、后视镜和底板均单独按低模预算取舍。

[前杠上缘同角度对比](checks/ledge-comparison.png) · 调整前叠图 [正视](checks/ledge-before-front.png) / [侧视](checks/ledge-before-side.png) / [俯视](checks/ledge-before-top.png)

[实车与灯下折面对比](checks/lamp-bevel-comparison.png) · [修前修后局部对照](checks/lamp-bevel-views.png) · [灯下前角俯视叠图](checks/lamp-bevel-top.png)

按[正面](photos/front-2008-jp.jpg)、[侧前](photos/front-side-2008-jp.jpg)和[前斜](photos/front-quarter-2008-jp.jpg)的前期四门 M Sport 实车核对灯角及前杠反光。照片保留透视，模型前后对照使用相同机位、漆色和光照。专用包围的尺寸按照片比例估读，普通版四视图只用于共用轮廓。

俯视叠图核对了前角从车头向雾灯和轮拱方向的外沿走向。灯下前缘从靠近双肾的一端向轮拱上扬，距中线约 403、695、773、865 mm 处依次离地 506、532、541、549 mm。灯罩下沿经过 562、582、606 mm 三个高度，外上角升到 708 mm，向后包到翼子板。灯下折面向外缓升，在灯尾和雾灯座上方接入保险杠侧面。双肾正下方保持竖直，直接过渡到主进气口。以上高度按 M Sport 实车照片比例估读，不是原厂测量值。前悬为 755 mm。

[雾灯至前轮拱同角度对比](checks/fog-comparison.png) · 调整前叠图 [正视](checks/fog-before-front.png) / [侧视](checks/fog-before-side.png) / [俯视](checks/fog-before-top.png)

雾灯座、前杠转角和轮拱前的侧板依次向外转，法线在俯视图中与车头方向的夹角约为 34°、57°、86°。侧进气口沿漆面分成两块，各自贴合对应平面。雾灯按照片估为直径 78 mm，在灯座平面内用正八边形近似。

[前杠同机位对比](checks/bumper-comparison.png) · [改前正视叠图](checks/bumper-before-front.png) · [改后正视叠图](checks/overlay-after-front.png)

从大灯内角向中央下进气口收出浅槽。灯罩内边从距中线 460 mm、离地 711 mm 处斜向 394 mm、562 mm 处，凹槽下端接入半宽约 300 mm 的中央进气口上角。两侧在凹槽外略向前突出。

[双肾格栅下沿对比](checks/kidney-comparison.png) · [修正前正视图](checks/kidney-before-front.png) · [修正后正视图](checks/overlay-after-front.png)

四门正视图中，黑色开口底边在 y≈345 px，外框下沿在 y≈354–355 px。按车宽 1817 mm 对应 618 px 标定，模型将开口和外框最低点分别定在离地 577 和 545 mm。内侧靠近车身中线的转角较短，外侧朝前灯逐段上收。以两块深色平面简化竖栅，保留前期机盖上的两段上饰条。

[后翼子板腰线对比](checks/waist-comparison.png) · [修正前全图](checks/waist-before-side.png) · [修正后全图](checks/overlay-after-side.png)

侧视原图在后轮轴心上方的腰线位于 y=247–248 px，接近尾灯时为 y=246–247 px。按轴距标尺，1 px 约为 2.94 mm。原模型把向内收窄的后翼子板同时向上抬高，从后轴至灯角上升了 108 mm。修正后，将后轴处的腰线点 K、C 柱底部 D 和厢盖外折点 r2 定为一个平面，求它与翼子板侧面及灯座外侧面的交点 R。腰线从 K 到 R 向后延伸 598 mm，离地高度由 844.0 mm 升至 849.8 mm。

按低模规范，每侧保留一片连续玻璃，后端保留霍氏拐角。挡风玻璃和后窗分开建面。硬质钣金、灯罩和窗框使用平面折面，玻璃内部保留轻微弧面法线。

## Blender 建模与游戏网格复核

[可编辑场景，含打包线稿](docs/E90.blend) · [Blender Python 建模与导出脚本](docs/model.py) · [毫米取点记录](docs/e90-mesh.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/e90-mesh.mjs)

Blender 场景以米为单位，地面为 Z=0，车头朝 −Y。含后视镜的车壳包围盒宽 2013 mm、长 4520 mm、高 1252 mm，最低点离地 169 mm，车顶离地 1421 mm。脚本按游戏轴序 (X, Z, −Y) 导出材质分组取点，单位为毫米。游戏模块中的 Y 坐标再减去 15 mm，装配时用现有的 15 mm 偏移恢复原高。

从仓库根目录运行以下命令，在独立目录重建场景并核对游戏网格。脚本在 Blender 中检查硬质面共面性、外壳闭合、面朝向和镜脚接合。遇到面积不大于 0.1 mm² 的三角面时停止导出。

    out=$(mktemp -d)
    blender -b --python-exit-code 1 -P reference/blueprints/BMW-E90-335i/docs/model.py -- "$out"
    cmp "$out/e90-mesh.mjs" src/js/simulation/vehicle-dynamics/e90-mesh.mjs
    cmp "$out/e90-mesh.json" reference/blueprints/BMW-E90-335i/docs/e90-mesh.json

造型修改并验收后，将输出的 `E90.blend` 和 `e90-mesh.json` 放入本车 `docs/`，将 `e90-mesh.mjs` 同步到 `src/js/simulation/vehicle-dynamics/`。按材质、三角面绕序和各顶点逐一比对，本次游戏装配网格与 Blender 导出取点的最大坐标差小于 0.001 mm。

参照日规 335i [后杠特写](../BMW-E90-335i/photos/diffuser-2008-jp.jpg)在中央加六面深色槽面。装配排气开孔和中空尾管后共 780 面。[M Sport 前后期实拍和装车说明](../BMW-E92-335i/docs/E9x.md#m-sport-后杠)

Blender 原始车身共 **694 个三角面**，计入车壳、窗框与玻璃、灯、后视镜、侧裙、轮拱内衬、底板和装饰，车轮与驾驶员另计。

网格部件 | 三角面
--- | ---:
车漆与包围 | 358
侧窗框与柱 | 42
车顶 | 16
四块玻璃 | 38
前灯及红色尾灯 | 36
后视镜壳与镜面 | 12
轮拱内衬、底板、镜座 | 88
格栅、进气口、牌照、扩散器与排气口内部 | 64
双肾外框、雾灯饰面与排气口金属圈 | 40
车轮 | 不计入车身预算
总计 | **694**

橙线为原图，蓝线为游戏网格。各视角的重建前后叠图使用相同机位与标尺。俯视图从前杠到后杠检查每侧 23 个车漆半宽截面，偏差均小于 20 mm。

视图 | 原车身叠图 | 重建后叠图 | 游戏网格正投影
--- | --- | --- | ---
正视 | [之前](checks/overlay-before-front.png) | [之后](checks/overlay-after-front.png) | [模型](checks/model-front.png)
侧视 | [之前](checks/overlay-before-side.png) | [之后](checks/overlay-after-side.png) | [模型](checks/model-side.png)
后视 | [之前](checks/overlay-before-rear.png) | [之后](checks/overlay-after-rear.png) | [模型](checks/model-rear.png)
俯视 | [之前](checks/overlay-before-top.png) | [之后](checks/overlay-after-top.png) | [模型](checks/model-top.png)

## 验收

已运行 Blender 重建、网格尺寸回归、玻璃连续性、灯罩边界和可见性、灯组网格接缝、满舵轮胎间隙、四轮轮组和实机车库预览测试。最大可选轮胎组合下，将车身降低 40 mm 后，前轮从左满舵到右满舵的最小间隙 22.6 mm，后轮最小间隙 19.8 mm。

    node --test tests/vehicle-windows.test.mjs tests/vehicle-dimensions.test.mjs
    node --test tests/wheel-fitment.test.mjs tests/traffic-body.test.mjs

[Playwright 轮组测试](../../../tests/wheels-web.mjs) 覆盖车库改装、存档重载、还原和上路。另在白天和夜间追车视角检查尾灯，确认制动时左右灯面亮度一起提高。

## 装配基准

车顶局部高度 1406 mm，装配时车壳抬升 15 mm。车身纵向范围为 −2385 至 +2135 mm，最大半宽 908.5 mm。[同期日规 335i M-sport](https://www.carsensor.net/catalog/bmw/3_series/F003/M002G031/)标为 4.53 × 1.82 × 1.43 m，与欧规口径不同。

[BMW 3 系四门版手册第 28、30 页](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%203SeriesSedan_2011.pdf#page=28)用于核对 M Sport 套装和 18 英寸 星形十五辐轮组，前 8J 配 225/40 R18，后 8.5J 配 255/35 R18。轮面由五组双辐和组间五根细辐组成。该手册对应改款后车型，仅作轮组参考。原厂前后轮外径为 637.2 / 635.7 mm。改用 225/35 R19 和 255/30 R19 后为 640.1 / 635.6 mm。
