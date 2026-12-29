# MINI Countryman JCW ALL4 · F60 · 2019

[打开复核页](../mini/review.html#f60jcw) · [修改前后](checks/model-revision.png) · [实车同机位](checks/model-photos.png) · [车漆](checks/model-palette.png) · [选装拉花](checks/model-stripes.png) · [轮毂](checks/model-wheel-catalogue.png) · [Blender 工程](docs/F60.blend)

游戏编号 `f60jcw`。沿用项目的前期五门版，B48 2.0T、231 PS、350 N·m、8 速 Steptronic、ALL4。按三门 Cooper S 同档精度重建车身，保留 Countryman 的高车顶、五门比例、行李架和 JCW 包围。动力、传动和声浪沿用原车记录。[MINI 发布资料](https://www.mini.co.za/en_ZA/home/creative-club/new-mini-john-cooper-works-countryman-arrived.html)和 [BMW 技术资料](https://www.press.bmwgroup.com/south-africa/article/attachment/T0269752EN/382413#page=5)用于区分动力版本和标准装备。

## 车库配置

**游戏初始配色**采用 [JCW 发布图](photos/jcw-front.png)中的 C19 叛逆绿车身和 851 辣椒红车顶、镜壳，原厂短翼随车顶。初始装 18 英寸黑色 529，拉花关闭。选中红色条纹即可还原宣传照的配色。图册列出的标准漆是 B71 月球灰。游戏把不同市场的原厂选择汇总在一起，允许自由搭配。屏幕颜色、饰件深度与条纹宽度是视觉近似，各市场和生产月份的可订组合有差异。

### 车漆和车顶

按 [MINI JCW 图册印刷页 44–45](https://resource.digitaldealer.com.au/pdf/7676127315bbd554a31294867076456.pdf#page=23)的 Countryman 专页取色种、车顶和镜壳组合，参照 [F60 订车单](https://s3.motoringfile.com/wp-content/uploads/2016/12/F60-Countryman-OrderingGuide.pdf#page=7)和 [2019 年款价目表](https://minimedia.iconicweb.com/mediasite/attachments/2019_MINI_Countryman_Retail_Pricing_Guide.pdf#page=1)核对漆号。颜色数值在 [vehicle.json](vehicle.json)，图册本地副本为 [mini-jcw-range.pdf](docs/mini-jcw-range.pdf#page=23)。

漆号 | 英文名称 | 漆号 | 英文名称
---|---|---|---
C19 | Rebel Green | B71 | Moonwalk Grey
B15 | Light White | 851 | Chili Red
C2M | Island Blue | B22 | British Racing Green
C2K | Melting Silver | B58 | Thunder Grey
A94 | Midnight Black | C24 | MINI Yours Lapisluxury Blue

车顶及镜壳可选 Chili Red、Jet Black、Aspen White 或随车身同色。同色选项在改漆、存档和分享后仍会跟随车身。车柱和行李架固定黑色，短翼可拆。车顶的白色与车身的 B15 分开设置。

### 选装拉花

[法国 JCW 手册](https://autocatalogarchive.com/wp-content/uploads/2020/05/Mini-Range-JCW-2018-FR.pdf#page=20)和 [F60 JCW ALL4 饰条零件表](https://www.realoem.com/bmw/enUS/showparts?diagId=51_4515&id=YZ93-USA---F60-Mini-JCW+ALL4)用于确认 Sport Stripes 两个套装。仅收录有该版本依据的成套运动条纹。图中左右件顺序均为左、右。

选装代码 | 颜色 | 机盖贴件号 | 侧条零件号
---|---|---|---
3A7 | 黑色 | 51147438491、51147438492 | 51137451907、51137451908
3A8 | 红色 | 51147438495、51147438496 | 51137450409、51137450410

机盖两侧各一宽一细，细线在内，向风挡外展。按发布图估算宽带约 104 mm、细带约 30 mm。车门下部的细线在宽带上方，两端收在轮拱之前。条纹直接在车身漆面计算，避开格栅、玻璃、车顶、尾门和尾翼。参见[条纹着色器](../../../src/js/presentation/three-renderer/mini-stripes.mjs)。

### 轮毂和轮胎

[南非 JCW 手册第 3 页](https://autocatalogarchive.com/wp-content/uploads/2018/03/Mini-Countryman-JCW-2017-ZA.pdf#page=3)列出前 3 款。[JCW 图册印刷页 46–47](docs/mini-jcw-range.pdf#page=24)提供轮面正视，注明 536 为附件。[MINI 日本原厂附件册](https://www.mini.jp/content/dam/MINI/marketJP/mini_jp/home/accessories/accessories_jp/F60_APR2019_01.pdf.asset.1554354518407.pdf#page=2)用于核对代码、轮宽、直径和胎规，另存[本地副本](docs/mini-f60-accessories-jp.pdf#page=2)。轮面截面见 [wheels.json](wheels.json)。

车库 | 类别 | 款式 | 轮面结构 | 前后同规格
---|---|---|---|---
A | 标配 | 529 JCW Black Thrill Spoke | 黑底车削，五组双辐间各有一根直辐 | 7.5J × 18，225/50 R18
B | 选装 | 529 JCW Thrill Spoke Anthracite | 529 同模，炭灰底色 | 7.5J × 18，225/50 R18
C | 选装 | 523 JCW Course Spoke 2-Tone | 五组 U 形双辐，双色车削面 | 8J × 19，225/45 R19
D | 原厂附件 | 536 JCW Rally Spoke Aspen White | 16 根白色直辐，银色中心盘、红圈 | 8J × 19，225/45 R19
E | 原厂附件 | 536 JCW Rally Spoke Orbit Grey | 同款灰色直辐，银色中心盘、红圈 | 8J × 19，225/45 R19

选轮面时同步对应的原厂轮径和胎规。保留通用改装页的 225/40 R20，原厂目录仅列 18、19 英寸。

## 造型与校核

车长、车宽、车高 4299 × 1822 × 1557 mm，含镜宽 2002 mm，轴距 2670 mm，前后悬 836 / 793 mm，前后轮距均为 1562 mm。游戏坐标以两轴中点的地面投影为原点，Y 向上，车头朝 +Z，轮心 Z = ±1335 mm。Blender 场景使用米。底图均等比缩放，按地面、轮心和车身中线对齐。

视图 | 原点像素 (u, v) | 比例基准 | 图源及使用范围
---|---|---|---
[正视](front.png) | 484，762 | 836 px / 1822 mm | [MINI 西班牙手册](https://autocatalogarchive.com/wp-content/uploads/2017/05/Mini-Countryman-2017-ES.pdf#page=30)印刷页 47，同代五门普通版，取车宽和灯罩
[后视](rear.png) | 489.5，762 | 836 px / 1822 mm | 同页，取尾灯、后窗和尾门
[侧视](side.png) | 1041，754 | 1222 px / 2670 mm | 同页，取两轴、机盖、座舱、轮拱和车尾纵深
[俯视](top.png) | 1059，476.5 | 1980 px / 4299 mm | [BMW 同代五门 PHEV 救援卡](https://nd-mediagallery2-public-production.s3.amazonaws.com/c9ffb73ad95a42b913c440821ed79e48/countryman_f60_phev_en.pdf#page=1)第 1 页，车头向左，取外轮廓，避开混动附件和结构标色

三视尺寸图按 4 倍提取，侧面两轴距离与车长的像素比约 0.620，对应 2670 / 4299。正、后图轮胎底线水平，镜壳及车顶左右对称。俯视按 6 倍提取，核对两侧轮拱与玻璃的对称性。底图和照片源为 [source-mini.pdf](source-mini.pdf)、[source-rescue.pdf](source-rescue.pdf)、[source-jcw.pdf](source-jcw.pdf)。

[前斜视](photos/jcw-front.png)和[后斜视](photos/jcw-rear.png)来自南非 JCW 手册第 1、2 页。按轮心、灯角、车顶等取点估计透视。两机位相对车头方位约 −24.36° / −143.54°，俯仰约 −0.62° / −0.74°，距离约 7.96 / 10.55 m。[相机和裁切参数](../mini/calibration.json)用于同机位构图。照片有转动模糊，仅用于核对 JCW 外观。普通版格栅、雾灯与包围不参与 JCW 开口定位。缺少另一侧同角度的原厂照片，对侧按车身对称及游戏斜视检查。

检索过 [Galaxy Car Showroom 的 2017 F60](https://sketchfab.com/3d-models/2017-mini-countryman-john-cooper-works-2b3e8afed5d64ffea7d91f477636ef30)与 [ZIFIR 的 2021 款](https://zifir3d.com/product/mini-countryman-jcw-2021)。前者注明来自另一款游戏，后者是改款付费模型。本车按外部线稿与实拍重新建模，未使用第三方网格。

### 车身结构

- [车头](checks/model-front-comparison.png)重做机盖两端隆起、包角灯座、红色格栅内边与银色外沿。下方三处开口各有独立凹面，两侧各两道叶片。
- [侧面](checks/model-side-comparison.png)保留连续的车肩和侧窗，用四个门把手、前翼子板饰件、黑色轮眉与侧裙交代五门结构。后侧窗上沿高 1371 mm，后角下收到 Y = 1107、Z = −1669 mm。[近侧玻璃叠图](checks/model-quarter-overlay.png)排除了远侧车窗遮挡。
- [车尾](checks/model-camera-comparison.png)重做后窗收口、竖向尾灯、牌照凹槽、后杠台阶、反光片与扩散器。左右尾管中心 X = ±580、Y = 314 mm，八边形管口外径 114 mm。[尾管修前、修后](checks/model-pipes.png)按原厂后斜照估计伸出量。管口从 Z = −2127 调至 −2074 mm，沿管轴相对下包围中心面外露约 35 mm，距后杠最后缘向内 54 mm。[短翼拆装](checks/model-garage.png)保留完整顶板。
- 车漆、车顶、窗框、镜壳、玻璃、格栅、镀铬件、红色饰件、前后灯和短翼分组导出。只有玻璃使用分窗平滑法线。按游戏规范保留单色灯罩，省略灯芯、门缝、徽标、网纹和车牌文字。

**精细档**按实际可见的 `model.shell` 统计，包含灯组、轮拱内衬、底板、尾翼、排气开孔及管壁，轮组和驾驶员另计。原版装配 750 个三角面。本版 Blender 源有 714 个顶点、935 个编辑面，三角化后 1330 面。排气开孔和管体合计净增 160 面。原厂装配 **1490 面**，拆翼 1454 面。脚本检查闭合、朝向、薄三角面和安装点。装配与导出网格对应顶点最大误差小于 0.001 mm。

[四视叠图](checks/model-overlay.png) · [新旧同机位轮廓](checks/model-silhouette.png) · [灯罩放大](checks/model-lamp-detail.png) · [旋转光源](checks/model-light.png) · [左右斜视](checks/model-views.png) · [81 项截面记录](docs/stations.csv)

测量项目 | 取样数 | 修前最大绝对偏差 mm | 修后最大绝对偏差 mm
---|---:|---:|---:
俯视车漆半宽，前 / 中 / 后 | 10 / 5 / 8 | 181.73 / 13.00 / 123.73 | 6.97 / 8.12 / 8.32
机盖与灯眉高度 | 14 | 208.66 | 11.19
座舱半宽 | 6 | 37.70 | 3.90
尾门与后杠纵深 | 6 | 78.00 | 9.95
前、后灯边界 | 12 / 12 | 85.24 / 101.57 | 10.31 / 8.94
前、后风挡边缘 | 4 / 4 | 83.71 / 128.00 | 8.00 / 2.00

偏差指模型截面相对标定线稿取点的差值，受图线宽度、同代车型差异和估读影响。23 个俯视漆面半宽截面的平均绝对偏差由 46.64 降至 4.15 mm。计入可选胎规，在前轮左右极限间逐档扫过 257 个转角，后轮按直行测量。原高、降低 20 mm、降低 40 mm 时，前 / 后轮最小间隙分别为 44.02 / 49.93、31.89 / 32.56、11.92 / 12.73 mm。

## 复现和验收

底图、实拍、PDF、复核图片与 Blender 工程按仓库规则本地保存。从项目根目录操作。Mac 上优先单独运行以下命令，最后一行是本次独立导出目录。

```sh
/Users/junhao/.codex/blender-racing/export MINI-F60-JCW
```

启动器使用已核准的脚本及底图快照。脚本或底图更新须单独审核，勿改动快照及授权规则。需要运行已复核的工作区脚本时，通过现有后台入口单独导出。Metal 不可用时停止。需要 NumPy、Pillow、支持约束三角化的 Shapely 2.1+ 和 GEOS 3.10+。仅重新提取底图时才用到 [views.py](docs/views.py) 和 PyMuPDF。

```sh
D=reference/blueprints/MINI-F60-JCW
W=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P "$D/docs/model.py" -- "$W/out"
python3 "$D/docs/checks.py" "$W" cuts
python3 "$D/docs/checks.py" "$W" draft
```

[截面和面板](docs/body.py)由 [Blender 导出器](docs/model.py)调用。先核对临时目录的 `draft/four.png`、`draft/angles.png` 及装配开孔，再按需将 `out/F60.blend`、`out/f60-mesh.mjs`、`out/exhaust-cuts.json` 分别同步到本目录的 `docs/`、项目的 `src/js/simulation/vehicle-dynamics/` 及本目录。做前后对照时，在更换网格之前用 `node "$D/docs/assembly.mjs" "$W/before"` 留存原车装配。

以下命令从游戏重新装配。WebGL 复核需要可解析的 Playwright 和本机 Chrome。复核图片生成在 `$W/checks` 与 `$W/layers/f60jcw`，核对后仅同步所需图片。缺少旧装配时跳过前后对照图。

```sh
node "$D/docs/assembly.mjs" "$W/game"
python3 "$D/docs/checks.py" "$W" game
node "$D/docs/compare.mjs" "$W"
node reference/blueprints/mini/checks.mjs "$W/layers" f60jcw
node --test tests/mini-*.test.mjs tests/garage-share.test.mjs tests/vehicle-wheels.test.mjs
```

启动本地预览后，以 `SITE` 指定预览地址运行 `node tests/countryman-web.mjs "$W/garage"`，检查中英文、不同屏宽、原厂配色和轮组、拉花切换、拆翼、存档和实车上路。车库截图仅用于临时检查。
