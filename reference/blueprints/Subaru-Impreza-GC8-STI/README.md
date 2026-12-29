# Subaru Impreza WRX STi Version VI · GC8G4ED

`gc8sti` 是 1999 年 9 月日规标准四门 STi。车库搜索 `GC8`，在翼豹四门卡中选 WRX STi Version VI。默认羊绒黄、金色五辐、雾灯盖、高翼和左侧单出。另见[双门 Type R](../Subaru-Impreza-GC8-Type-R/README.md)和[普通 WRX](../Subaru-Impreza-GC8-WRX/README.md)。

[离线旋转对照](checks/model-inspect.html) · [三款同机位对照](checks/model-family.png) · [实装四斜视](checks/model-views.png) · [GLB 与标定前后](checks/model-reference.png) · [实车对照](checks/model-photo.png) · [三维来源和许可](refs-3d/README.md)

## 车型与图源

[斯巴鲁目录](https://ucar.subaru.jp/php/catalog/grade.php?cat_id=4501121)列出 4350 × 1690 × 1405 mm、轴距 2520 mm、前后轮距 1470 / 1460 mm、1270 kg。EJ207、280 PS、353 N·m、5MT。日规目录第 30 页标注 205/50 R16、16 × 7JJ。两侧各两个门把手，侧窗按项目风格保持整片。

- [1999–2000 年四门线稿原件](source-1999-de.pdf)第 4 页与普通 WRX 共用。侧图按两轮中心间的 1490 px 标定，俯图按全长 2565 px 标定，正后视宽度读数为 997 / 988 px。前后杠和灯组按后期日规车型另定。
- [日规目录](https://jdm-catalogues.com/catalogues/subaru/impreza/gc/subaru_impreza_gc_sti_vi/)第 22 页[标准 STi 前斜照](photos/sedanfront.jpg)对应本车。[第 23 页白色 Type RA STi 后斜照](photos/type-ra-sti-rear.jpg)用于核对同代四门尾灯、高翼及后杠，排除车顶进风口和小镜壳。[原跨页](docs/sti12.webp)与[机盖及翼面细节](docs/sti10.webp)保留原图。
- 另用 [Just Cars 版本 VI 四门](https://www.justcars.com.au/cars-for-sale/1999-subaru-impreza-n-wrx-sti-version-6-manual-sedan/JACFD5350425)的[后斜照](photos/rear.jpg)、[车选](https://www.kurumaerabi.com/usedcar/detail/20624-494/)的[前斜照](photos/front.jpg)和 [Garage Defend](https://www.garage-defend.com/cars/inventory/european-cars/582-subaru-impreza-wrx-sti-version-vi-for-sale-3607)的[机盖照](photos/bonnet.jpg)复核灯角、进风口和排热孔。照片中的改装件不定标。

[正](front.png) · [后](rear.png) · [侧](side.png) · [俯](top.png) · [原厂规格表第 30–31 页](docs/gc8.pdf) · [裁切、标定和截面数据](docs/GC8.md)

## 造型与验收

精细档，初稿 1126 面，原厂实装 **1494 个三角面**。机盖进气口有内壁与后收的喉口，前保险杠有中央横梁、两侧导风口和带倒角的雾灯盖。灯罩转入翼子板，后杠向两侧收圆。高翼下缘和底座贯通，两侧支架共用厢盖接缝。尾管外径 93 mm，内腔深 106 mm。玻璃以外各板使用硬边法线。

[Type R 参考](refs-3d/source-type-r-457f01e7e8d14b088e3f092c1be9e75c.glb)用于共用的前后包围和高翼。四门窗线与后门把手另用[早期四门实测对照](checks/model-sedan.png)核对。原厂四视图优先约束外廓和轴距。

照片按轮心、车顶、灯角和牌照估算透视。前斜方位 32.26°、俯仰 −1.56°，后斜 142.03°、俯仰 −0.33°。远侧轮胎和镜座受遮挡，按近侧及四视线稿取点。

[正后叠图](checks/model-ends.png) · [侧俯叠图](checks/model-profiles.png) · [灯角与翼座](checks/model-corners.png) · [转光](checks/model-lighting.png) · [两侧窗线](checks/model-side.png) · [实车叠图](checks/model-alignment.png) · [修前修后](checks/model-revision.png) · [标定前后叠图](checks/model-registration.png) · [前后收分](checks/model-widths.png)

原始场景和检查图仅存本地。用[本车脚本](docs/model.py)在独立目录生成 [Blender 场景](docs/gc8sti.blend)，确认原始投影后再同步[游戏网格](../../../src/js/simulation/vehicle-dynamics/gc8sti-mesh.mjs)，运行[实装复核](docs/checks.mjs)。[共用流程](docs/GC8.md#复现)记录导出方式、材质面数和测量口径。

[车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json) · [轮拱和实装轮圈](checks/model-wheels.png)
