# Honda Integra Type R DC2 三门轿跑 · 96 spec.R 前期

在车库搜 `DC2 前期`，或打开 DC2 车系卡选择 `96 spec.R`。本车编号为 `dc2r96`，对应 1995 年 10 月的日规 E-DC2。与[同车身后期版](../Honda-Integra-DC2/README.md)及[同年款 DB8](../Honda-Integra-DB8-1995/README.md)分别保存车漆、轮圈、尾翼和调校。

[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=dc2r96&drive=manual&autostart=1&imagery=0) · [四款对照](../Honda-Integra-DB8/checks/model-variants.png) · [四孔与五孔](../Honda-Integra-DB8/checks/model-wheels.png) · [同机位车身](../Honda-Integra-DB8-1995/checks/model-bodies.png) · [前后期轮组与后杠](../Honda-Integra-DC2/checks/model-rear-detail.png) · [Blender 工程](docs/DC2-1995.blend)

![DC2 96 spec.R 车身四角视图](checks/model-views.png)

## 版本与原厂数据

本田于 [1995 年 8 月公布、10 月 16 日发售](https://global.honda/jp/news/1995/4950824.html)日规 Type R。车库的年份按首发日期写作 1995，`96 spec.R` 是前期规格的通称。车重取[首发规格表](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-012.html)中三门轿跑的基础值，未加算 ABS、SRS 和空调。

| 项目 | E-DC2 · 96 spec.R |
| --- | --- |
| 长 × 宽 × 高 | 4380 × 1695 × 1320 mm，宽度不含后视镜 |
| 轴距、前 / 后悬 | 2570 mm，915 / 895 mm |
| 前 / 后轮距 | 1480 / 1470 mm |
| 整备质量、最低离地间隙、最小转弯半径 | 1060 kg，130 mm，5.3 m |
| 发动机 | B18C 自然吸气直列四缸，1797 cm³，缸径 × 行程 81 × 87.2 mm，压缩比 11.1∶1 |
| 峰值输出 | 147 kW（200 PS）/ 8000 rpm，181 N·m / 7500 rpm |
| 传动 | 前驱、螺旋齿限滑差速器、5MT，终传 4.400 |
| 一至五挡、倒挡 | 3.230 / 2.105 / 1.458 / 1.107 / 0.848，倒挡 3.000 |
| 四轮原配 | 195/55 R15，公称外径 595.5 mm，15 × 6J，白色八辐 |
| 螺栓孔距 | 4 × 114.3 mm，原厂偏距 +50 mm |
| 悬架与制动盘 | 前后双叉臂，前通风、后实心，前 262 × 21、后 239 × 9 mm |
| 车漆 | 冠军白 NH0、格拉纳达黑珍珠 NH503P、米兰红 R81，默认冠军白 |

[原厂色号](https://www.integratyper.org/specs/colors.htm)和[本田 Access 目录](https://www.integratyper.org/specs/images/brochures/JDM_DC2_98access_sm.pdf#page=16)用于核对搭配。原配 A 款在这三种车漆下均为白色。手动设定轮圈颜色后保留玩家的选择。

### 轮组与制动

[轮圈规格出处](https://dc2.club16.net/about)与本田[前期资料](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-012.html)和[后期公告](https://global.honda/jp/news/1998/4980129-1.html)交叉核对。两代都用直径 114.3 mm 的螺栓分布圆。本车四孔等分 90°，轮圈外唇较宽。后期为五孔十辐，换装更大的制动盘。 轮心红 H、螺母和暗色孔座均由[轮组装配器](../../../src/js/presentation/three-renderer/car-wheels.mjs)生成。换样式或直径时保留本车的孔数和分布圆。偏距只作资料记录，轮心按前后轮距布置。

[轮组参数](wheels.json)中的 A 为原配，B、C、D 为游戏备选款。[轮圈测试](../../../tests/integra-wheels.test.mjs)检查每款轮圈的螺母数量、螺栓圆直径、孔座同心度和实际可见性。[制动盘资料](brakes.json)逐轴列出尺寸与来源。前盘按四孔车型目录，后盘直径取 239 mm，后盘厚度和卡钳外形为估计。 轮胎滚动半径按游戏负载近似计算。

### 动力与仪表

- [本田发动机曲线](docs/source-008-009.jpg)和[行驶性能图](docs/source-008-010.jpg)来自[首发规格页](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-012.html)。按首发曲线估读 2000、4000、6000 rpm 分别约 146、160、170 N·m。7500 rpm 用原厂 18.5 kgf·m 折算后取整。 8000 rpm 取 175.468 N·m，保证相邻插值段的峰值为 200 PS。按[发动机说明](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-003.html)从 8400 rpm 起标红。怠速 900 rpm、8600 rpm 断油、180 km/h 限速和曲线两端为游戏设定。
- [模拟参数](../../../src/js/simulation/vehicle-dynamics/310-car-specs.mjs)中的轴荷、重心高度、风阻、弹簧及阻尼、限滑锁止量和换挡响应为调校值。原厂状态的[物理基线](../../physics-baseline.json)测得 0–100 km/h 约 6.77 s，80–120 km/h 约 4.41 s，仅用于游戏回归检查。
- [四连表照片](photos/cluster.jpg)取自本田 1995 年 Type R 图片 `am199508_intg23_02004H`。黑底、黄针、暖色刻度，左转速 10000 rpm，右车速 180 km/h。两侧小表显示实时转速和车速，窄屏保留双主表。车漆和轮圈颜色按发布照近似。

## 四视图与取点

[本田 Integra Fact Book 1995.08，Type R 尺寸图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/in95-011.html)按三门与四门分两组。侧视只有一个长门开口和一只把手，每侧把手在 Z = −312 mm。后窗沿长斜面落到短尾门，两盏尾灯内缘更靠近车标。 正后视通过同组图号、灯组和轮廓辨认。保留 JPEG 原件，逐张按原像素转为 PNG，未裁切、镜像或拉伸。多版本共用图由相对链接引用。按当年图纸对齐 15 英寸四孔轮组及无横槽后杠。

图像原点在左上，u 向右，v 向下。侧视和俯视的车头朝左。正、后视独立以不含后视镜的车宽等比定标，按车身中线和两轮接地点定位。左右车肩和镜壳外缘相对中线对称，前后视均为水平投影。侧视按轮心定轴距，俯视按前后杠定总长。

| 底图 | 原始文件 | 像素定位 | 像素 / mm |
| --- | --- | --- | --- |
| [正视](front.png) | [008-001](source-008-001.jpg) · [本田原图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/image3/008-001.jpg) | 中线 151.1，地面 175.3 | 200.4 / 1695 |
| [侧视](side.png) | [008-002](source-008-002.jpg) · [本田原图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/image3/008-002.jpg) | 前 / 后轮心 147.9、456.1，地面 217.9 | 308.2 / 2570 |
| [后视](rear.png) | [008-003](source-008-003.jpg) · [本田原图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/image3/008-003.jpg) | 中线 156.6，地面 182 | 202 / 1695 |
| [俯视](top.png) | [008-004](source-008-004.jpg) · [本田原图](https://www.honda.co.jp/factbook/auto/INTEGRA/19950824/image3/008-004.jpg) | 车头 15，中线 128 | 521 / 4380 |

[正、后视叠图](checks/model-ends.png) · [侧、俯视叠图](checks/model-profiles.png) · [转动光源检查](checks/model-lighting.png) · [前后杠与灯组](checks/model-bumper.png)

游戏坐标用 mm 表示，以两轴之间的地面中点为原点，X 向车左、Y 向上、Z 向车头。前杠 Z = 2200，后杠 Z = −2180。车轮中心 Z = ±1285。车身最大半宽 847.5 mm，含后视镜总宽 1936 mm。底板最低顶点离地 155 mm，与整车最低点分开处理。

| 车漆外缘检查 | 取点位置（mm） | 俯视半宽读数（mm） |
| --- | --- | --- |
| 前杠向后 | 50、100、150、200、250、300、400、500、600、750 | 478、614、698、748、773、790、815、832、849、850 |
| 车身中部 Z | 1000、500、0、−500、−1000 | 848、848、848、848、848 |
| 后杠向前 | 100、180、250、300、400、500、650、800 | 722、773、794、803、817、834、842、850 |

[尺寸测试](../../../tests/vehicle-dimensions.test.mjs)对左右车漆面分别切片，排除镜壳与轮胎，遮挡处沿相邻外缘估读。每像素约 8.4 mm，给图线宽度和折面近似留出 20 mm 容差。最大偏差约 12 mm，在后杠向前 400 mm。在 X = 0 / ±400 mm 采样，前挡下沿、前挡上沿、后窗上沿、后窗下沿的 Z 依次为 920 / 888、170 / 132、−814 / −797、−1784 / −1738 mm。每条边前后各偏移 25 mm 投射检查，确认玻璃与车顶、雨刷槽或厢盖交界。另在 Z = 1032 / 991 mm 处检测雨刷槽和机盖的交界。

### 正、后视返修

[正后视修前修后](checks/model-ends-revision.png) · [侧俯视修前修后](checks/model-profiles-revision.png) · [实装材质修前修后](checks/model-revision.png)

黑线来自本田原图，红线为实装车身与轮组的可见轮廓和材质交界。修前取旧模型快照，修前和修后共用上表的等比机位。两排都保留了原图的标注和车顶高度差。车灯内部图案、雨刷和侧窗中柱没有作为独立零件建模。

[座舱截面测试](../../../tests/integra-projections.test.mjs)在离地约 1000 至 1280 mm 间取 8 个高度，在相应原图像素行读取左右车柱外缘。避开镜壳和尺寸标线，共计 32 个读数。将实装三角形切片的最外点与黑线中心逐点比较，取绝对偏差的平均值。下表按原图地面测量。

| 座舱侧缘 | 平均偏差，修前 → 修后（mm） | 修后平均偏差（原图像素） |
| --- | ---: | ---: |
| 正视 | 50.5 → 4.7 | 0.56 |
| 后视 | 55.4 → 6.3 | 0.75 |
| 合计 | 53.0 → 5.5 | 0.66 |

单点最大偏差约 17.5 mm。两张原图的车柱位置有出入，每像素约 8.4 mm，按线宽和两视图差异给单点留 20 mm 容差。测试另查后视镜高度、灯眉、尾翼中部与两端、后杠中部和两角。

### 车顶外沿与玻璃上沿

[实装车顶修前修后](checks/model-roof-revision.png) · [原图局部叠合](checks/model-roof-trace.png) · [同机位实车斜照](checks/model-roof-photo.png)

上面的整车返修以最初的车身为基准。本节单独比较重做车顶前后的实装快照。两版车高均为 1320 mm。车顶沿前后方向取六个截面，横向从中线到两侧逐段下弯，最后一段折向侧窗。前挡和后窗分别沿玻璃上沿收口。翼板、翼座和车轮的位置保持不变。

| 垂直投影距离 | 原图估读 | 修前 | 修后 |
| --- | ---: | ---: | ---: |
| 最高点至后窗中线上沿 | 约 37 mm | 13 mm | 37 mm |
| 最高点至前挡中线上沿 | 约 61 mm | 16 mm | 61 mm |
| 距中线 420 mm 处的车顶降幅 | 约 19–24 mm | 8 mm | 22 mm |

这些距离描述正投影里可见的车顶和窗框，不能用来推算钢板厚度。按车宽换算，后窗中央两笔相隔约 4.4 个原图像素，前挡约 7.2 个。[实装截面测试](../../../tests/integra-projections.test.mjs)在中线和两侧 170、250、345、420、458 mm 处，分别读取车顶、前挡和后窗的最高点。中线允许 3 mm 偏差，其他位置允许 7 mm，均小于原图一像素。尺寸标线与轮廓相交时参考另一侧和另一张端视图。

**整车叠图仍有高度差。** 在车身中线附近 19 列取外沿中位数，正、后视分别为 v = 12.23、20.04。按标注车宽等比换算，地面至顶点分别约为  1379 / 1359 mm。按地面对齐时，模型车顶分别低 7.01 / 4.65 个原图像素。[局部叠图](checks/model-roof-trace.png)第 1、3 行保留地面基准。第 2、4 行将修前修后的模型整体上移图中标出的像素数，仅用于检查弧度和玻璃上方留白。原图与模型均未拉伸。

[1995 年 8 月日规型录](https://jdm-catalogues.com/catalogues/honda/integra/dc2/honda_integra_type_r_95/)的[第 14 页](docs/source-catalog-1995-p14.webp)也列有三门与四门正视图。原扫描图中两车从地面到顶点分别约 187 和 186 像素，印刷标注却相差 35 mm。车高取各版本规格表。本车采用前期原配轮胎和接地线。

#### 96 spec.R 实车正后方与正前方

[同机位局部](checks/model-roof-direct.png) · [整车叠图](checks/model-head-on.png) · [HMR 车源 2676](https://hm-r.co.jp/shop/integra_type_r/dc2/2676)

这台 1996 年三门车保留原厂 15 英寸轮圈、原厂悬架与高翼。照片为透视参照。按车标、灯角、保险杠、轮胎接地点及可见的翼板和镜壳估算机位，不用车顶或玻璃上沿拟合。照片 EXIF 标出 48 / 50 mm 焦距，结合 [Canon EOS Kiss X10 的 22.3 mm 感光元件宽度](https://global.canon/ja/c-museum/wp-content/uploads/2020/04/dslr883_ja.pdf)估算视场。相机朝向与下表一致，u、v 按 1280 × 853 原片记录。

| 照片 | 偏航 / 俯仰 / 滚转（°） | 距离（m） | 像素 / m | u，v |
| --- | --- | --- | --- | --- |
| [后方 IMG_6183](photos/rear-hmr-96.jpg) | 181.3115 / 1.7076 / −0.0774 | 6.5594 | 427.967 | 656.418，393.684 |
| [前方 IMG_6174](photos/front-hmr-96.jpg) | 0.2282 / 2.0409 / −0.1157 | 6.5783 | 430.788 | 646.142，396.689 |

后照中线附近的车顶外沿、玻璃上沿和尾翼上沿约在 v = 99、104、119。修前模型前两条线在这一机位下合为一条。修后模型三条线约在 v = 110、115、119，露出的漆面约 5 像素，玻璃露出约 4 像素，比照片少约 11 像素。前照可见漆面约 15 像素，模型约 17 像素。车漆高光、窗边胶条和机位估计均会影响读数。[可见性测试](../../../tests/vehicle-dimensions.test.mjs)从两个低机位逐行投射到装好尾翼的车身，检查从车顶到玻璃的可见材质顺序。

## 造型与同机位核对

- 前挡按横截面向两侧收边，底部单独留出雨刷槽。机盖的折线延续至翼子板，同一块面板上的三角面共面。后窗按车身形式分别放样，厢盖在翼座外侧转折。
- 前脸保留日规窄灯、低前唇、上下两道进气口和两侧开口。车头与车尾的红底银 H 分层。灯罩按项目规范采用连续单色面，前期卤素前灯的亮度为游戏表现值。每侧用一片连续玻璃，门数通过侧窗长度、车柱位置和把手数量辨认。
- 后杠为独立牌照凹槽，左右保持车漆面，中间上收露出深色底板，两角向下包覆。槽底比后杠最外点内收 63 mm，牌照内收 56 mm。高翼支座接入厢盖，拆翼后补齐两处开口。改装翼座以 X = ±485 mm、Y = 963 mm、距车尾 264 mm 定位。
- 右侧单出尾管切入后杠下沿，管口中心为 (−395, 275, −2122) mm。十边形外径 92 mm、内径 81 mm，内口再退 3 mm。按照片和图纸估算管径及内收量，金属管壁、暗色内口与开孔随车壳一起导出。

本田 [1995 年图片库](https://global.honda/jp/news/1995/4950824/image_download.html) 的 `am199508_intg18_01001`、`01002` 为三门轿跑前后斜照。EPS 用 Ghostscript `-dEPSCrop -sDEVICE=jpeg -r300` 转存，检查时仅去掉下方图注。

[实车与模型并排](checks/model-photo.png) · [轮廓叠图](checks/model-alignment.png)

按轮心、车顶和灯角估计机位，统一透视与缩放。角度以度为单位，0° 正前、90° 侧面、180° 正后。表内位置对应裁切前的原图，裁切范围见[检查脚本](docs/checks.mjs)。

| 参照 | 偏航 / 俯仰 / 滚转 | 距离（m） | 像素 / m | u，v |
| --- | --- | --- | --- | --- |
| [本田 96 前斜](photos/front-96.jpg) | 42.27 / -.65 / -.481 | 29.611 | 316.13 | 735.51，375.53 |
| [本田 96 后斜](photos/rear-96.jpg) | 141.786 / .016 / .541 | 24.243 | 318.73 | 676.95，390.67 |

## Blender 与实装验收

[本车脚本](docs/model.py)载入四张正交底图，调用 [DC2 / DB8 建模脚本](../integra_dc2.py)生成车身，沿用 [DC5 的尾管及导出工具](../integra_dc5.py)。[按材质展开的三角形](docs/dc2r96-mesh.json)与[游戏网格](../../../src/js/simulation/vehicle-dynamics/dc2r96-mesh.mjs)用同一份顶点数据。检查脚本按材质组逐点核对实装位置，最大偏差小于 0.001 mm。

精细档上限 1500 面。原厂 `model.shell` 共 **1386 个三角面**，拆下原厂翼后 1294 面。轮胎、轮圈、制动件和驾驶员另计。排除把手、车牌、徽标和前格栅贴面后，封闭主体含 1308 面、1962 条边，每边由两个三角面共用。

| 材质组 | 三角面 |
| --- | ---: |
| 车漆（含原厂翼） / 窗框 / 车顶 | 560 / 90 / 120 |
| 玻璃 / 镜面 / 镜壳 | 187 / 16 / 18 |
| 前灯 / 尾灯 | 34 / 40 |
| 内衬与饰板 / 牌照与把手 | 191 / 12 |
| 金属尾管 / 进气口与管腔 | 44 / 50 |
| 红底 / 银色标志 | 4 / 20 |

在项目根目录按 [Blender 后台流程](../../../AGENTS.md)导出到独立目录。受信启动器尚未收录新车型时，工作区脚本经现有审核流程运行。对照图需要能加载 Playwright 的 Node 与 Chrome。

```sh
dir=reference/blueprints/Honda-Integra-DC2-1995
out=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P "$dir/docs/model.py" -- "$out"
node "$dir/docs/checks.mjs" "$out" --raw
cmp "$out/dc2r96-mesh.json" "$dir/docs/dc2r96-mesh.json"
cmp "$out/dc2r96-mesh.mjs" src/js/simulation/vehicle-dynamics/dc2r96-mesh.mjs
node "$dir/docs/checks.mjs" "$out"
```

返修前先用 `node "$dir/docs/checks.mjs" "$prior" --snapshot` 保存实装快照，`prior` 指向独立的备份目录。同步新网格后用 `node "$dir/docs/checks.mjs" "$out" --before "$prior"` 生成同机位对照。如有单独的车顶返修前快照，追加 `--roof-before "$roofPrior"`，两次修改共用同一份快照时可将两个目录都设为 `"$prior"`。

原图、照片、Blender 工程与检查图只用于本地建模，游戏包使用导出的网格与车辆参数。
