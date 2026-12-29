# Subaru Impreza WRX · GC8G48D

`gc8wrx` 是 1999 年 9 月日规普通四门 WRX，与[标准 STi](../Subaru-Impreza-GC8-STI/README.md)共用翼豹四门卡。默认北极银、银色六辐、圆雾灯、低翼和左侧双出。[Type R](../Subaru-Impreza-GC8-Type-R/README.md)单列双门卡。

[离线旋转对照](../Subaru-Impreza-GC8-STI/checks/model-inspect.html) · [三款同机位对照](../Subaru-Impreza-GC8-STI/checks/model-family.png) · [实装四斜视](checks/model-views.png) · [GLB 与标定前后](checks/model-reference.png) · [实车对照](checks/model-photo.png) · [三维来源和许可](../Subaru-Impreza-GC8-STI/refs-3d/README.md)

## 车型与图源

[斯巴鲁目录](https://ucar.subaru.jp/php/catalog/grade.php?cat_id=4501137)列出 4350 × 1690 × 1405 mm、轴距 2520 mm、前后轮距 1470 / 1460 mm、1270 kg。日规 EJ207、280 PS、338.3 N·m、5MT。日规目录第 30 页标注 205/50 R16 和 16 × 7JJ。

- [原厂四门手册](source-1999-de.pdf)第 4 页按轴距 1490 px、俯图全长 2565 px 和正后视宽 997 / 988 px 分别标定。只借用普通四门钣金，后期日规涡轮版的机盖和包围按[日规目录](https://jdm-catalogues.com/catalogues/subaru/impreza/gc/subaru_impreza_gc_sti_vi/)第 24 页[黑色 WRX 前斜照](photos/wrx-front.jpg)与[原跨页](docs/sti13.webp)制作。另存 [1996 年四门线稿](source-1996.jpg)，来源为 [FindBlueprints](https://findblueprints.com/catalog/cars/subaru/subaru-impreza-wrx-4-door-sedan-1996)。
- [四门后斜照](photos/wrx-rear.jpg)来自 [OLX 蓝色实车照片](https://ireland.apollo.olxcdn.com/v1/files/l4pxznchaa3s-PL/image%3Bs%3D1813x1360)。具体年款和市场未核实，仅核对低翼及双出口所在一侧。未照搬天窗、轮圈和尾灯分色。[Just Cars 澳洲 1999 WRX](https://www.justcars.com.au/cars-for-sale/1999-subaru-impreza-wrx-gc8-manual-4d-sedan/JACFD5336219)的[后斜](photos/rear-wrx.jpg)为单出，另看[正后](photos/back-wrx.webp)核对翼座及尾灯。与标准 STi 共用的[机盖参考](photos/sti-bonnet.jpg)等链接只用于同代部件。

[正](front.png) · [后](rear.png) · [侧](side.png) · [俯](top.png) · [原厂规格表第 30–31 页](docs/gc8.pdf) · [裁切、标定和截面数据](../Subaru-Impreza-GC8-STI/docs/GC8.md)

## 造型与验收

精细档，初稿 1086 面，原厂实装 **1498 个三角面**。[Mac CGI 的 1996 四门 GLB](refs-3d/source-wrx-1996-0f780b0178e94ab294be62e5bd2fc07e.glb)用于[门窗和把手定位](checks/model-sedan.png)，与后期同代窄体共享的前后杠收分按 Type R 参考和四视图复核。圆雾灯各由 12 点灯罩和深色凹座组成。低翼两脚分别嵌入厢盖，双尾管共用内凹开口。每根管口估计外径 68 mm，内腔深 106 mm，管口中心间距 82 mm。

以轮心、牌照和灯角估算前斜方位 32.48°、俯仰 −1.01°，后斜 145.08°、俯仰 −0.83°。后照为较近的透视机位，仅裁切背景，低翼背面和远侧下沿按四视图估算。

[正后叠图](checks/model-ends.png) · [侧俯叠图](checks/model-profiles.png) · [灯角与翼座](checks/model-corners.png) · [转光](checks/model-lighting.png) · [两侧窗线](checks/model-side.png) · [实车叠图](checks/model-alignment.png) · [修前修后](checks/model-revision.png) · [标定前后叠图](checks/model-registration.png) · [前后收分](checks/model-widths.png)

原始场景和检查图仅存本地。用[本车脚本](docs/model.py)在独立目录生成 [Blender 场景](docs/gc8wrx.blend)，确认原始投影后再同步[游戏网格](../../../src/js/simulation/vehicle-dynamics/gc8wrx-mesh.mjs)，运行[实装复核](docs/checks.mjs)。[共用流程](../Subaru-Impreza-GC8-STI/docs/GC8.md#复现)记录导出方式、材质面数和测量口径。

[车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json) · [轮拱和实装轮圈](checks/model-wheels.png)
