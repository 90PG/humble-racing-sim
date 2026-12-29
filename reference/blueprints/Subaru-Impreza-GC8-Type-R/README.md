# Subaru Impreza WRX Type R STi Version VI · GC8G2FD

`gc8r` 是 1999 年 9 月日规窄体双门 Type R，车库搜索 `GC8 Type R` 可直接选车。默认深蓝云母、金色五辐、雾灯盖、高翼和左侧单出。四门版本见[标准 STi](../Subaru-Impreza-GC8-STI/README.md)和[普通 WRX](../Subaru-Impreza-GC8-WRX/README.md)。

[离线旋转对照](../Subaru-Impreza-GC8-STI/checks/model-inspect.html) · [三款同机位对照](../Subaru-Impreza-GC8-STI/checks/model-family.png) · [实装四斜视](checks/model-views.png) · [GLB 与标定前后](checks/model-reference.png) · [实车对照](checks/model-photo.png) · [三维来源和许可](../Subaru-Impreza-GC8-STI/refs-3d/README.md)

## 车型与图源

[斯巴鲁目录](https://ucar.subaru.jp/php/catalog/grade.php?cat_id=4501167)列出 4350 × 1690 × 1405 mm、轴距 2520 mm、前后轮距 1470 / 1460 mm、1260 kg。EJ207、280 PS、353 N·m、密齿比 5MT、205/50 R16 和 16 × 7JJ。DCCD 用前 35%、后 65% 的固定基础分配模拟。

- [日规第 31 页尺寸图](source-199909.jpg)取标有 Type R 的一组四视图。侧图前后轴间 191 px，俯图车长 328 px，正后视车宽 130 / 131 px。每侧只有一扇长门。另取[双门 CAD 侧图](docs/side-cad.jpg)确认 C 柱、后侧窗和高翼。
- [原厂目录](https://jdm-catalogues.com/catalogues/subaru/impreza/gc/subaru_impreza_gc_sti_vi/)第 28 页[前斜照](photos/type-r-front.jpg)取自[完整跨页](docs/sti15.webp)。[后斜照](photos/type-r-rear.jpg)取自 [Motor Magazine](https://web.motormagazine.co.jp/_ct/17275004)，核对蓝色双门的门把手、后侧窗、高翼和尾灯包角。补看 [Lorbek Type R Version 6](https://www.lorbek.com.au/recent-sales/details/326812-1024177/1999-subaru-impreza-gc8-prestige-cars)的[后翼及后围](photos/lorbek-rear.jpg)，未移用贴花或改装排气。

[正](front.png) · [后](rear.png) · [侧](side.png) · [俯](top.png) · [原厂规格表第 30–31 页](docs/gc8.pdf) · [裁切、标定和截面数据](../Subaru-Impreza-GC8-STI/docs/GC8.md)

## 造型与验收

精细档，原厂实装 **1486 个三角面**。已按车轮中心等比标定 [Mona x Supercars 的双门 GLB](refs-3d/source-type-r-457f01e7e8d14b088e3f092c1be9e75c.glb)。车身按原厂尺寸重新布面，单侧一个把手，独立侧窗、顶棚后段、后风挡与后柱。侧窗收口 Z 为 −1142 mm，后窗中央上缘为 −1009 mm。保留窄体轮眉、立体机盖进风口、STi 前唇和镂空高翼。尾管外径 93 mm，内腔深 106 mm。

前斜方位 32.77°、俯仰 −1.08°，右后斜 −142.74°、俯仰 −0.62°。按前后轮心、车顶、车牌、灯角和尾翼边缘估算。后窗下角被翼座遮挡的部分按俯图及 GLB 的玻璃边界复核。

[正后叠图](checks/model-ends.png) · [侧俯叠图](checks/model-profiles.png) · [灯角与翼座](checks/model-corners.png) · [转光](checks/model-lighting.png) · [两侧窗线](checks/model-side.png) · [实车叠图](checks/model-alignment.png) · [修前修后](checks/model-revision.png) · [标定前后叠图](checks/model-registration.png) · [前后收分](checks/model-widths.png)

原始场景和检查图仅存本地。用[本车脚本](docs/model.py)在独立目录生成 [Blender 场景](docs/gc8r.blend)，确认原始投影后再同步[游戏网格](../../../src/js/simulation/vehicle-dynamics/gc8r-mesh.mjs)，运行[实装复核](docs/checks.mjs)。[共用流程](../Subaru-Impreza-GC8-STI/docs/GC8.md#复现)记录导出方式、材质面数和测量口径。

[车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json) · [转向](steering.json) · [轮拱和实装轮圈](checks/model-wheels.png)
