# Mercedes-Benz Sprinter W906 313 CDI 长轴高顶房车

游戏编号 `campervan`。以澳洲 2015 年款 NCV3 MY14 313 CDI 长轴高顶为基准。按[澳规参数](https://www.carsales.com.au/research/mercedes-benz/sprinter/2015/313cdi/b75887c9-259a-4f95-aeb9-3fde6a8f719b/)取长、宽、高 6961 × 1993 × 2815 mm，轴距 4325 mm，前后轮距 1710 / 1716 mm，轮胎 235/65 R16，轮辋 6.5J。

## 原厂四视图

[Mercedes-Benz 改装厂资料库](https://www.mbvans.com/en/upfitter/tech-info/drawings/2d) → Sprinter 2016 Cargo Van → MY16 MB Sprinter Cargo/Crew 2500 170 HR + Partition。[打开原厂四视图 HVA 9061000179](https://www.mbvans.com/content/dam/mb-vans/us/upfitter/drawings/2d/2500-cargo-van-crew-van-170wb-high-roof-partition.pdf#page=1)（第 1 页，图签日期 2015-04-23，车型 906.635–13）。右下角版权栏禁止复制和转交图纸，故仅引用原厂链接。图纸 SHA-256 为 `3d26f10895dd640a8c7042547c40475286a0a70d09aa70d792b0dfc2fcb4f75a`。

两款车都采用改款后 W906 长轴、标准后悬、高顶车体。原图 IR6 明载轴距 4325 mm、后悬 1615 mm。澳规总长减去这两项得前悬 1021 mm，与图上 40.2 英寸相合。图中总长约 274.1 英寸，与澳规总长相差约 1 mm。车型选择排除了 170ext 加长后悬、SHR 超高顶及双后轮。

下表采用 PDF 左上角为原点的页面坐标，单位为 pt，页面宽 842、高 595。视框列依次为左、上、右、下。四幅均沿用原图朝向，侧视和俯视车头向左。

| 视图 | 视框 | 定位与用途 |
| --- | --- | --- |
| 正视 | 674, 81, 816, 251 | 中线 x = 737.96，脚线 y ≈ 209.24。车身宽度标线 x = 688.64 至 787.28，镜体外缘 677.84 至 798.08。查风挡收分、短机盖、前灯和格栅。 |
| 侧视 | 87, 64, 503, 239 | 两轮中心 x = 161.12 和 375.20，首尾尺寸线 x = 110.60 和 455.12。按轴距等比校准，1 pt ≈ 20.20 mm。查 A 柱、顶弧折线、轮拱及悬长。 |
| 后视 | 674, 323, 804, 488 | 中线 x = 737.96，轮距标线 x = 695.48 和 780.44。查肩线、分体后门、门铰链及尾灯。 |
| 俯视 | 54, 314, 478, 470 | 与侧视两轴纵向对齐，横向中线 y ≈ 395.96。图中切开车顶显示座舱和货厢，限用车身外围、前围收角、两轴和门洞。顶窗与车顶筋条须另据改装车资料估计。 |

侧视轮心间距与总长之比 214.08 / 344.52 ≈ 0.6214，实车为 4325 / 6961 ≈ 0.6213。正后视车身和轮胎中线相符。原厂标示尺寸公差最高 ±3%。美规 2500 为左舵、右侧单滑门，轮胎 LT245/75 R16，空车高度 G 为 107.5 英寸，约 2730 mm。图中的载荷基线、镜体、轮距和外宽与澳规有差异，避免用美规图直接替代澳规尺寸。车顶通风口占用 85 mm 是模型分配。

## 实车和改装照片

[W906 改款后驾驶室](photos/sprinter-w906-lwb-front.jpg)用于核对灯角、三条格栅和机盖。[新西兰 Mighty Deuce 侧门](photos/nz-deuce-conversion-side.jpg)与[后舱](photos/nz-deuce-conversion-rear.jpg)用于租赁改装布局。后两张是较新一代 W907，只借用左侧滑门、生活舱窗位和双开后门的布置。[照片原始链接与版本说明](../../nz-commercial/README.md#房车)。

## 模型核对

[完整 Blender 车身](docs/W906.blend) · [建模与导出脚本](docs/model.py) · [游戏中的车身网格](../../../src/js/simulation/vehicle-dynamics/w906-mesh.mjs) · [原厂取点与游戏网格对照](checks/w906-comparison.png)

[游戏正视](checks/model-front.png) · [游戏侧视](checks/model-side.png) · [游戏后视](checks/model-rear.png) · [游戏俯视](checks/model-top.png)

车身共 607 个三角面，分为车漆 130、车顶 80、饰件 250、玻璃 22、前灯 16、尾灯 8、金属件 101。轮胎与轮辋继续使用游戏的原厂轮组。车头朝 Blender −Y，Z 轴向上，场景原点位于轴距中点的地面投影。导出时将米转为毫米，换轴为游戏的 X、Z、−Y。游戏直接使用七组面片，无额外车壳覆盖。外观测试逐顶点检查装配后的材质组，并从两侧检查滑门手柄和前灯位置。

[取点与投影脚本](docs/check.py)调用[游戏装配脚本](docs/geometry.mjs)读取 `makeCar('campervan',true)` 的原厂轮组和车身，将朝向相机的三角面按深度遮挡绘制到四个视角。四视图等比采用 200 px/m，青色空心圆为 HVA 9061000179 第 1 页手工读取的稀疏控制点，橙线为澳规轴心。控制点逐项保存在 `points` 中，单位为 PDF 点。原厂图纸未嵌入检查图或 Blender 文件。

- 侧、俯视以 x = 110.60 pt 为前杠，按 4325 / (375.20 − 161.12) mm/pt 定标，俯视中线为 y = 395.96 pt。正后视按 x = 737.96 pt 对中，沿用相同比例。正后视和俯视的对称取点沿中线镜像。
- 图签的 H 为货台高度，G 为空载车高。正、侧视图上的车顶至接地线约 (209.24 − 84.9) × 20.20 = 2512 mm，与图签 G 的 107.5 英寸约差 218 mm，图中未说明差值的原因。游戏车顶按 G 取 2730 mm。因此车身核对以上方车顶板为准，正侧视的 y = 84.9 pt、后视的 y = 327.5 pt 映射到 2730 mm，轮胎接地线单独按澳规胎径与游戏地面确定。
- 原厂轮拱外沿在侧视前轴约 y = 171.8 pt，折算距车顶约 1756 mm。模型轮拱开口最高处距车顶 1892 mm，差约 136 mm，其中包含实车外沿到开口的距离。前灯、窗肩、车顶折角及车门轮廓亦为低多边形近似。生活舱双窗、通风口和左侧滑门布置为新西兰租赁房车改装估计，不能从美规图的货厢读出。

从仓库根目录执行以下命令可重建和复核。第一步使用 Blender 5.3 生成场景，检查后在命令末尾加 `-- --export` 同步游戏网格。第二步需要 Node.js、Python、Pillow 和 NumPy。

```sh
blender --background --factory-startup --python-exit-code 1 --python reference/blueprints/Mercedes-Benz-Sprinter-W906/docs/model.py
python3 reference/blueprints/Mercedes-Benz-Sprinter-W906/docs/check.py
node --test tests/nz-commercial-passengers.test.mjs tests/vehicle-dimensions.test.mjs
```

[返回车型索引](../README.md)

## 动力与质量

Sprinter 原厂 2.143 L OM651 规格为 95 kW / 305 N·m，使用 7 挡自动变速箱。游戏房车空车质量 3050 kg 包括改装设备估计。

[新西兰实车照片与配置说明](../../nz-commercial/README.md#房车)
