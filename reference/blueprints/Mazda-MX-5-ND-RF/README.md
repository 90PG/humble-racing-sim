# Mazda MX-5 ND RF · 电动硬顶

[打开三维对照](checks/model-compare.html) · [后拱简化前后](checks/rf-buttress.png) · [RF 活动盖板与灯座](checks/rf-deck.png) · [同进度视频](checks/nd-roofs.mp4) · [三组静帧](checks/nd-roofs.png) · [车顶和厢盖修改前后](checks/model-lid.png) · [八款软顶](../Mazda-MX-5-ND/README.md) · [车型索引](../README.md)

在选车页搜索 `ND RF` 或 `电动硬顶`，点 **MX-5 ND RF** 选择年款。RF 默认闭篷，软顶默认开篷。驾驶时按 **O** 或点 **车顶** 完成一次开合，等动作结束再按即可反向。每个版本有自己的车顶状态、配色和调校。RF 的两块活动顶板可以在车库单独改色，恢复「跟随车身」时与车漆同步。后拱始终随车身改色。

离线三维页可在浏览器中直接打开。同屏按开合比例同步，切到单车按游戏速度播放。可暂停、拖进度、旋转、缩放、看线框或显示驾驶员。预览开始时两款车均闭篷，便于比较车顶。视频左侧为 2024 年 1.5 S，右侧为同年的 2.0 RF RS。

### 独立整车模型

[2024 RF RS · GLB](docs/MX-5-ND3-RF-RS.glb) · [2024 软顶 S · GLB](../Mazda-MX-5-ND/docs/MX-5-ND3-S.glb)

两个文件各自包含车辆、原厂式样车轮和一段完整的开合循环，不含驾驶员。尺寸单位为米。两车均从闭篷开始，按游戏时间播放，中间和结尾各停留片刻。RF 全片 28 秒，软顶全片 6.2 秒。两车的玻璃和折叠布面使用形态键，查看器需支持 glTF 2.0 动画。导入 Blender 时，时间轴的结束帧需覆盖完整动作。

## 选型与规格

前后悬为 755 / 850 mm。游戏将硬顶机构增重集中在轴距中点后 0.85 m，弹簧刚度取 24800 N/m，阻尼取 2590 N·s/m。两种篷位共用估算的轴荷、重心和空气阻力。

三期均取日规右舵 2.0 RS 六速手动。车身 3915 × 1735 × 1245 mm，轴距 2310 mm，前后轮距 1495 / 1505 mm，四轮 205/45 R17、7J。软顶的八个原编号保持独立。以下零百为游戏原厂柏油路基线，其他数值取自各年款资料。

| 版本 | 游戏编号 | 车型代号 | PS / rpm | N·m / rpm | kg | 游戏零百（秒） |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| [ND1 · 2016](../Mazda-MX-5-ND1-RF/README.md) | `nd1rf` | NDERC | 158 / 6000 | 200 / 4600 | 1100 | 7.55 |
| [ND2 · 2018](../Mazda-MX-5-ND2-RF/README.md) | `nd2rf` | NDERC | 184 / 7000 | 205 / 4000 | 1100 | 6.74 |
| [ND3 · 2024](../Mazda-MX-5-ND3-RF/README.md) | `nd3rf` | NDERE | 184 / 7000 | 205 / 4000 | 1110 | 6.77 |

[2016 年 RS 目录](https://gazoo.com/catalog/maker/MAZDA/ROADSTER_RF/201612/10107177/) · [2018 年 RS 目录](https://www.carsensor.net/catalog/mazda/roadster_rf/F001/M003G005/) · [2020 年 RF 规格表](https://www.mazda.co.jp/content/dam/mazda/official/mazda-co-jp/cars/roadsterrf/common/pdf/roadster-rf_specification_202003.pdf) · [2024 年日规规格表](https://www.mazda.co.jp/content/dam/mazda/official/mazda-co-jp/cars/roadster/common/pdf/roadster_specification_202403.pdf)

重量和发动机峰值按年款登记。发动机扭矩曲线的中间点参考同期 2.0 车型，按峰值校正。新增质量按集中在轴距中点后 0.85 m 估算。前后轴荷、重心、阻尼、弹簧和限滑参数为游戏近似值。开篷与闭篷共用一套物理参数。

## 外形与动作

公开的 [MX-5 RF 三维模型](https://sketchfab.com/3d-models/mazda-mx-5-rf-dd61449aba724d93a5b4d6e0eaf2bd06)约有 30 万个三角面。这里沿用项目已有的 ND 车身截面，自建低面数后舱及可活动顶篷，未导入第三方网格。ND1、ND2 共用前期前围，ND3 使用改款前围。尾灯保留独立圆形轮廓与外侧短翼，整块单红色。灯窝、行李厢盖折边和保险杠仍由漆面几何形成。

- [2024 年日规四视图第 12 页](https://www.mazda.co.jp/content/dam/mazda/official/mazda-co-jp/cars/roadster/common/pdf/roadster_specification_202403.pdf#page=12)的上下两组分别是软顶和 RF。按每点 8 像素裁切。以两轴中点、胎底和车宽定标，保留原图比例。风挡上沿以未加离地高度修正的 1210 mm 为基准，车高取合篷后顶弓或顶板的最高点。
- [2017 年马自达技报](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2017/2017_no011.pdf#page=2)图 2、4、7、9 用于确定顶板分件、后拱四连杆、后窗运动及后三角黑饰板。[发布资料](https://newsroom.mazda.com/en/publicity/release/2016/201611/161110a.html)给出 13 秒的开篷时间。游戏两方向都取 13 秒。侧窗先下降约 40 mm，后拱连同高位制动灯抬起，前顶板、中顶板和后窗分层收入座后的深槽。后拱落回车身，侧窗复位。收篷后仍保留溜背两侧的后拱。
- [2019 年英规手册](https://autocatalogarchive.com/wp-content/uploads/2019/04/Mazda-MX-5-2019-UK.pdf#page=10)提供[开篷后斜](photos/open-rear.jpg)、[外形](photos/quarter.jpg)、[开合中间姿态](photos/opening.jpg)和[软顶](photos/fabric.jpg)对照。照片用于核对车顶和后拱的位置，年款装备按对应日规资料取值。
- [软顶操作说明](https://www2.mazda.co.jp/carlife/owner/manual/roadster/nd/erfu/contents/02200100.html)和[车主手册图示](https://www.mazdausa.com/syssiteassets/pdf/features--specs/2017/mx5/2017-mazda-mx-5-miata-owners-manual.pdf#page=93)用于核对收纳方向。游戏沿用 NC 的手动软顶节奏，开篷 2.4 秒，关篷 2.8 秒。前缘翻过座椅，后窗整片旋转，布面折进浅槽。完全收起时按最后一帧合并绘制。
- 顶篷转轴、连杆长度、收纳空间和各段时间依据图纸、照片及车内净空估算。模型简化了电机、锁扣、内部密封件和布面褶皱。侧窗动作合并进开篷流程，玩家无需另行操作。

## 车顶与行李厢盖

闭篷时，前顶板、中顶板和后拱的漆面边缘直接对齐。黑色饰边沿侧窗和后三角窗布置。开篷时两片顶板仍各自运动。

在[三维对照](checks/model-compare.html)中选 **RF → 后盖特写**，拖动进度条即可查看高位制动灯、活动盖板和后拱一起抬升，行李厢盖留在原位。盖板落座后，接缝中段略向车尾弯，两端绕过后拱尖端。行李厢盖保留宽阔的中央平面和两块向尾灯收拢的斜面。

按马自达 2024 年日规尺寸图第 12 页的 RF 俯视图沿车身中线换算，后窗下沿至灯座后沿约 298 mm，灯座后沿至行李厢盖前缝约 44 mm。模型的车身色灯座宽 408 mm、纵深 69 mm，两端收尖，朝后的灯面保留单红色。[修改前后叠图](checks/rf-deck.png)标出了灯座外轮廓和接缝位置。以上尺寸由线稿估算。

前顶板收起时先倾斜通过厢盖前缘，再放平收入盖下的凹槽。活动盖板与行李厢盖共用落座边界，槽的后壁保留在前缘后方。

[后拱主斜面](checks/rf-buttress.png)从车顶延伸到尖端，内侧沿后窗留一道窄折边，外侧折向后三角窗。后拱和活动盖板总成共 118 个三角面，包含高位制动灯。RF 车身共 760 个三角面，车顶总成、玻璃和连杆共 268 面，开篷和闭篷均为 1028 面，不含车轮和驾驶员。

## 对照与工程文件

蓝线为游戏装配投影，橙线为马自达图纸。前后视按车宽、侧视按轴距定标。不同市场的轮辋和车高存在差异，低面数轮拱与灯罩均保留折面。

| 车型 | 四视叠图 | 侧视原尺寸 | 开合对照 | Blender 工程 |
| --- | --- | --- | --- | --- |
| 日规 ND3 RF RS | [四视](checks/model-overlay.png) | [侧视](checks/model-overlay-side.png) | [闭篷与全开](checks/model-roof.png) | [ND1 / ND2](docs/ndrf12.blend) · [ND3](docs/ndrf.blend) |
| 日规 ND3 软顶 S | [四视](checks/canvas-overlay.png) | [侧视](checks/canvas-overlay-side.png) | [闭篷与全开](checks/canvas-roof.png) | [ND1 / ND2](../Mazda-MX-5-ND/docs/nd12.blend) · [ND3](../Mazda-MX-5-ND/docs/nd.blend) |

Blender 源文件保留车壳、座舱、顶篷机构及对齐底图。车轮和驾驶员由游戏装配，可在离线三维页查看。时间轴为每秒 30 帧，软顶第 1 / 73 / 88 / 172 帧对应闭篷、全开、开始关篷、再闭篷。RF 对应第 1 / 391 / 421 / 811 帧。文件末尾保留短暂停顿，便于循环预览。

## 复现

1. 本地资料和 Blender 文件按项目约定保存在工作区。[底图脚本](docs/drawings.py)读取 `docs/jp-2024.pdf` 和 `docs/uk-2019.pdf`，两者与软顶目录共用。工程中的四个底图均已打包。
2. 以仓库为当前目录，先用 `node reference/blueprints/Mazda-MX-5-ND/docs/roof-motion.mjs <输出目录>` 采样软顶游戏动作。按项目的 Blender 后台流程，在同一独立输出目录运行[软顶脚本](../Mazda-MX-5-ND/docs/model.py)和 [RF 脚本](docs/model.py)，分别生成 `nd/` 和 `ndrf/`。仅导出软顶车身时可省略动作采样。
3. 核对尺寸、材质、车身闭合和分件，确认输出后同步网格与工程文件。RF 的[分件及运动导轨](docs/roof.py)同时用于 Blender 和[游戏控制器](../../../src/js/presentation/three-renderer/nd-rf-top.mjs)。[软顶控制器](../../../src/js/presentation/three-renderer/nd-soft-top.mjs)提供布面与连杆姿态。
4. `node reference/blueprints/Mazda-MX-5-ND-RF/docs/checks.mjs <输出目录>/ndrf` 导出装配，再以同一参数运行 `python3 reference/blueprints/Mazda-MX-5-ND-RF/docs/checks.py` 生成四视叠图。按 Blender 后台流程运行 [check_blender.py](docs/check_blender.py)，在 `--` 后传入上级输出目录，核对保存后的顶篷动画。
5. `node reference/blueprints/Mazda-MX-5-ND-RF/docs/build-viewer.mjs` 生成离线预览。`node --test tests/mx5-nd-roofs.test.mjs` 核对灯座、落座边界、车窗、连杆、驾驶员净空、换车和车流，并按每秒 30 帧检查 RF 开合全程中活动件与厢盖、收纳槽、防滚架及各款可选尾翼的干涉。
