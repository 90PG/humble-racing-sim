# GC8 三维参考与标定记录

[标准 STi 四门](../README.md) · [Type R 双门](../../Subaru-Impreza-GC8-Type-R/README.md) · [WRX 四门](../../Subaru-Impreza-GC8-WRX/README.md) · [标定脚本](../../gc8_reference.py) · [截面与验收](../docs/GC8.md)

## 归档与署名

两份文件均已下载、逐字节核对、检查节点并用于标定。署名、来源编号和许可取自各自 GLB 的 `asset.extras`，并与 Sketchfab 发布信息比对。许可均为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。原件各存一份，其他车型在本车 `refs-3d/` 内用相对链接引用。模型、贴图、场景和检查图只保留在本地。

### Subaru Impreza WRX STi Version VI (GC8)

- [Mona x Supercars](https://sketchfab.com/Car2022) · [原发布页](https://sketchfab.com/3d-models/subaru-impreza-wrx-sti-version-vi-gc8-457f01e7e8d14b088e3f092c1be9e75c) · [双门原件](../../Subaru-Impreza-GC8-Type-R/refs-3d/source-type-r-457f01e7e8d14b088e3f092c1be9e75c.glb)
- 下载名 `subaru_impreza_wrx_sti_version_vi_gc8.glb`，36,770,868 字节，92 个节点、90 个网格、137,150 个顶点、155,155 个索引三角形。
- SHA-256 为 `3f86a604365b7457357dd67fa03c96ea1f1ae7120e849b395787b271239024fa`。
- 标题写 Version VI，简介标为 1998 年。网格每侧只有一个长门把手，另有 `Typersticker`，按双门 Type R 参考。用于双门侧窗、门把手、高翼、机盖开口和包围。三车共用的灯角、轮拱和前后收分另与原厂线稿复核。标准四门的后门和侧窗按四门资料确定。
- 测量以 `Body1Mtl` 为主。移除后视镜影响，跳过外扩约 5 mm 的重复层 `Body2Mtl`。比较图省略与厢盖重合的内衬。原文件中的改装轮圈、Kakimoto 排气、Greddy 进气和贴花都不作原厂依据。

### Subaru Impreza WRX 1996

- [Mac CGI](https://sketchfab.com/MACCGI)（发布页现名 MAC ULT ARTS）· [原发布页](https://sketchfab.com/3d-models/subaru-impreza-wrx-1996-0f780b0178e94ab294be62e5bd2fc07e) · [四门原件](../../Subaru-Impreza-GC8-WRX/refs-3d/source-wrx-1996-0f780b0178e94ab294be62e5bd2fc07e.glb)
- 下载名 `subaru_impreza_wrx_1996.glb`，22,601,984 字节，159 个节点、97 个网格、378,299 个顶点、609,373 个索引三角形。
- SHA-256 为 `66d67e68c315d0556bbe369f8fad82d40dea0114b0a8f26686e02a86904b3e0e`。
- 四个车门齐全。左右各有前后拉手和独立后门窗。只核对四门车侧、镜座和把手间距。排除背景平面 `Backround`。前期车的灯具、机盖、下包围和尾翼均不用于后期定型。

另查过 [1999 年 Type RA STi 四门扫描](https://sketchfab.com/3d-models/1999-impreza-wrx-type-ra-sti-4-door-scan-a00a130a85c84a6da25d058265ac58e8)，检索时无公开下载，未标定。22B 的宽体翼子板与窄体 GC8 差异较大，未采用。

## 如何复核

从场景根节点累乘变换，按前灯或前徽标判车头。两车均由四个完整轮胎定位。以前后轴各自两轮的包围盒中心取均值，以后轴中点指向前轴中点。两轴的中点投影到轮胎最低点所在平面为原点。三轴都乘以 2520 mm 除以实测轴距，不另调宽高。下表原点为 glTF 场景单位，其余尺寸为毫米。以下数值用于比对，保留参考车的姿态差异。

| 项目 | Type R | 1996 WRX | 游戏原厂车 |
|---|---|---|---|
| 轮胎材质 | Tire1Mtl | Tire_Tread | 205/50 R16 |
| 原点 | −15.232037, −0.076249, −12.659844 | 0, 0.005680, 0.058335 | 0, 0, 0 |
| 车头单位向量 | −0.008467, 0, −0.999964 | 0, 0, 1 | 0, 0, 1 |
| 每场景单位对应毫米 | 252.571560 | 717.832147 | 1000 |
| 前、后轮距 | 1471.8 / 1471.1 | 1424.6 / 1424.6 | 1470 / 1460 |
| 轮心离地 | 307.5 | 292.5 | 305.7 |
| 宽度，排除后视镜和车轮 | 约 1695 | 约 1660 | 1690 |
| 前悬、后悬，排除尾管 | 857 / 946 | 835 / 871 | 880 / 950 |
| 车顶高度 | 1383 | 1351 | 1405 |
| 轴间中点侧裙最低处 | 157 | 166 | 191 |

Type R 左右前轮中心 Z 分别为 1256.1 和 1263.9，后轮为 −1257.9 和 −1262.1。左右小偏差保留在参考集合里。侧裙高度差约 34 / 25 mm，车顶差约 22 / 54 mm，无法用同一悬挂偏移解释。检查图统一按接地面对齐。游戏车的轮距、轮拱和车高以日规目录为准。

**修改说明**　原件不变。Blender 场景中另取外部曲面，换轴、等比缩放，并用统一材质比较轮廓。可在大纲视图单独显示 `Reference • Type R` 和四门场景内的 `Reference • 1996 WRX`。游戏车由独立的毫米截面手工布面，重建单色灯罩、整片侧窗、分型包围、可拆翼座和中空排气。原车轮组按游戏参数生成。场景中的参考集合和临时比较数据不进入游戏导出。原文件面数含非车身部分，不能与游戏车壳面数直接计算减面率。
