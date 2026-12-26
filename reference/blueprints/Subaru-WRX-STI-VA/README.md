# Subaru WRX STI Type S · VA 前期日规

游戏编号 `wrxsti`，保留旧存档键。采用 2014 年 8 月日本首发 CBA-VAB Type S 四门轿车。大尾翼、带进气口的机盖、银色镜壳和锻造双五辐轮圈均按这一版本取形。[同代 WRX](../Subaru-WRX-VA/README.md) 共用基础车身。[双车对照](checks/model-pair.png) · [可编辑场景](docs/VAB.blend) · [资料索引](../README.md)

| 项目 | 游戏标定及依据 |
| --- | --- |
| 尺寸 | 4595 × 1795 × 1475 mm，轴距 2650 mm。车顶 1465 mm，含鲨鱼鳍天线 1475 mm。镜外沿间距按线稿约 2020 mm。 |
| 底盘 | [Type S 规格](https://www.goo-net.com/catalog/SUBARU/WRX_STI/10092475/)给出 1490 kg，前后轮距 1530 / 1540 mm。[轮组](https://cars-japan.net/wheel/n007103850.html)为 18 × 8.5J，245/40 R18。 |
| 动力 | EJ20（EJ207）1994 cm³，92 × 75 mm，压缩比 8.0。308 PS / 6400 rpm，422 N·m / 4400 rpm。 |
| 传动 | [日规 6MT](https://www.carsensor.net/catalog/subaru/wrx/F001/M001G004/)，前进挡 3.636、2.375、1.761、1.346、1.062、0.842，倒挡 3.545，终传 3.900。DCCD 基准分配前 41% 后 59%，前后桥限滑。 |

模拟保留 180 km/h 限速。发动机中间扭矩点、转速上限、增压响应、差速器锁止、弹簧和阻尼、滚动半径及空气阻力均为游戏估算。挡位由现有驾驶逻辑控制。原厂柏油测试 0–100 km/h 为 4.76 s，80–120 km/h 连续加速为 3.20 s。旧模型按 1370 kg 和 2.5T 标定。新版的制动测试随限速从 200 改为 160 km/h 起测，刹停距离和旧结果不能直接对比。

## 图源与取点

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

- [日本原厂手册](https://ucar.subaru.jp/img/catalog/201408_wrx_sti.pdf)的 PDF 第 4 页，印刷页码 32，图注为 STI Type S。[本地手册](docs/201408_wrx_sti.pdf) · [整页](source-201408-p32.png)。整页每点 3 px，分图每点 12 px。正、后、侧裁切框按 PDF 点分别为 (185,574,266,647)、(287,574,358,647)、(375,574,535,647)。车头本来朝左，未镜像。
- [The Blueprints 25360](https://www.the-blueprints.com/vectordrawings/show/25360/subaru_wrx_sti_type_s/) 的 [2014 Type S 原图](source-type-s-25360.jpg)取俯视，裁切框 (17,438,858,829)，保留水印。整车中线 v = 193.5 px，前后杠 u = 29 / 818 px。按 789 px 对应 4595 mm 均匀缩放。轴心中点 u = 419.637 px，由前悬与半轴距定位。
- [日本发布资料](https://www.subaru.co.jp/news/archives/contents/pdf_102443.pdf)第 1 页的[前斜照](photos/launch-front.jpeg)和[后斜照](photos/launch-rear.jpeg)用于确认原厂轮圈、灯罩边缘、进气口和翼座。[本地发布稿](docs/20140825-release.pdf)。
- [原有双视图](https://getoutlines.com/blueprints/28973/2014-subaru-impreza-wrx-sti-tag-blueprints)保留[原图](source-28973.gif)作历史参考。[美规手册](docs/2015-US-WRX-STI-brochure.pdf)末页侧视的轴距占车长约 0.602，日规尺寸为 0.577。俯视来源同页的侧视标注 2623 mm，均不用于轴距、灯位或断面标定。

侧视前后轮心在原页 u = 414.512、495.281 点，保险杠端点约 385.552、525.423 点。按轴距换算约得前悬 950 mm，后悬取车长闭合值 995 mm。正后视分别以车宽标定，中线与接地线相交于分图像素 (558.420,627.804)、(430.188,627.804)，比例 365.362 px/m。侧视原点为 (958.758,627.804)，比例 365.746 px/m。

侧面可见两个门把手、独立后门及 B 柱。正后视由同页车型图注确认，按同一车宽反向核对轮胎接地点、车顶、翼子板和外后视镜。俯视左右肩线和轮拱对称，未见明显汇聚。俯图外轮廓约 312 px，按车长推算应约 308 px，横向取点据钣金宽度复核，排除镜壳。保留等比例原图叠合。前挡开口和上下黑边按俯视图分别取点，按国际版侧视图复核斜度。进气口纵向取自国际版第 27 页侧视图。车身、后翼子板和窗框取点须在俯、侧、正、后视线稿间交叉核对，不以单一视图定轮廓。每侧玻璃按规范合并为一整片，省略 B 柱和门缝。

## VA 俯视修订

- 以 [Type S 25360](top.png) 的前后杠及中线等比标定。原图裁切后机盖后沿约 u = 204，后挡下沿约 u = 744。按 789 px 对应 4595 mm 换算，两轴中点为原点，取 z = 1260、−1885 mm。保留日规车长、轴距和轮距。美规手册四视图有透视和比例偏差，侧视轴距占车长约 60.2%，实车约 57.7%。该页只辨认部件，不用于标定。
- 同代美规 2020 WRX 的 [NHTSA 侧碰前照片，图 A-15](https://lindseyresearch.com/wp-content/uploads/2020/03/NHTSA-2019-0087-0018-M20205502-2020_Subaru_WRX_4Dr_Sedan-SINCAP-Final_Report.pdf#page=44) 和 [柱碰前照片，图 A-15](https://lindseyresearch.com/wp-content/uploads/2020/03/NHTSA-2019-0087-0017-M20205501-2020_Subaru_WRX_4Dr_Sedan-SPNCAP-Final_Report.pdf#page=40) 用于确认进气口前方的凹面、雨刷槽、玻璃和车顶的衔接。两张照片都有透视和测试设备，不能据此量尺寸、复原前期保险杠或推断 STI 翼型。[2014 S4 前斜俯拍](https://www.motortrend.com/news/jdm-subaru-wrx-s4-details-revealed-makes-296-hp) 和 [2017 STI 后斜俯拍](https://www.autoevolution.com/news/2017-subaru-wrx-and-2017-subaru-wrx-sti-priced-in-the-united-states-106597.html) 分别用于看进气口和高翼支座。
- 后挡与车顶交界中点取 z = −1260 mm。镜壳、轮拱及侧窗下沿按折面重排。以上为低模近似值。[8731adf 叠图](checks/overlay-8731adf-top.png) · [当前叠图](checks/overlay-game-top.png)

### 机盖侧影

[修订前](checks/overlay-before-bonnet-side.png) · [修订后](checks/overlay-bonnet-side.png) · [全车叠图](checks/overlay-wing-side.png)。沿用高翼校核所用的[国际版图册](docs/2015-international-WRX-STI.pdf#page=14)第 27 页侧视图。用 PDF 第 14 页的轮心十字和接地线标定，轴距 2650 mm。图上每点约 30.68 mm，两轴中点 u ≈ 995.16，接地线 v ≈ 529.68。

中网上方的机盖前缘从 z ≈ 2143 mm 移到 2224 mm，离地 735 mm。前灯座向两侧后掠，灯光中心同步贴合新灯面。两侧隆起在 z = 1815 mm 处高 914 mm，进气口上唇在 z = 1784 mm 处高 955 mm，后接机盖中线高 990 mm 的末端。前挡、车顶和尾翼坐标保持不变。

尺寸测试取车身各横截面的最高漆面，按侧视图从 z = 2220 至 1270 mm 校核十处高度，容差 10 mm。进气口前方的凹面低于两侧隆起，另用正面射线核对开口。灯眉和机盖折线以直线段近似。

### 前挡开口

[修订前](checks/overlay-before-windshield.png) · [修订后](checks/overlay-game-windshield.png)。放大图只标出游戏装配的材质分界，蓝线为模型，橙色为原图。两款 VA 共用前挡。以两轴中点为原点，沿车身中线由前向后量取四条边。

| 分界 | 俯图 u 约值（px） | 模型 z（mm） |
| --- | --- | --- |
| 机盖与雨刷槽 | 204 | 1260 |
| 雨刷槽与玻璃 | 217 | 1184 |
| 玻璃与上黑边 | 342 | 462 |
| 上黑边与车顶 | 370 | 298 |

雨刷槽中线纵深 76 mm，上黑边沿车长方向投影为 164 mm。玻璃两侧向 A 柱收窄，另在左右各 400 mm 处按原图 u ≈ 222、345 px 检查玻璃下沿和上沿。角部以直线段近似圆角。

## 可拆式尾翼

- [2015 年国际版 WRX STI 图册](https://autocatalogarchive.com/wp-content/uploads/2017/06/Subaru-Impreza-WRXSTi-2015-INT.pdf#page=14)印刷页 27 的[尺寸图](auxiliary/2015-international-dimensions.png)用于高翼侧影，页 4–5 的后斜照用于确认短底座、前伸端板和翼下开口。侧视两轮心 u ≈ 820.5 / 1298.5，地面 v ≈ 362，前后杠约 648 / 1477。按 478 px 对应 2650 mm 校准，推算车长约 4596 mm。此图与上文美规透视图来源不同。[侧影叠图](checks/overlay-wing-side.png) · [俯视叠图](checks/overlay-game-top.png)
- 端板前端取 z = −1812 mm，底边离地 1144 mm，后上角取 z = −2216 mm。按 Type S 俯视图将翼宽估为 1240 mm，翼面中央向后扫，后缘最高处离地约 1386 mm。高翼与低尾唇都是独立封闭网格，随车漆改色。两个底座嵌进厢盖约 7 mm。
- [车库装配图](checks/model-wing-options.png)自上而下为 Type S 高翼、S4 低尾唇、无翼、同色街道低翼和哑光黑 GT 高翼。两车共用封闭的 540 面车身，直接取另一车型的尾翼网格即可互换。装配脚本在输出目录后可选填 `swap`、`none`、`street` 或 `gt`，省略时导出各自原厂状态。

## 建模与验收

Blender 米制正交场景内以两轴中点为原点，车头在游戏中朝 +Z。先布置四视图与车肩、风挡、轮拱、保险杠，随后用灯座折面切出每侧单色灯罩。机盖口、轮拱内衬和底板与车身共边，前后挡及左右侧窗各自使用连续法线。侧窗允许沿车宽方向做连续浅弧面，服从俯视和后视的车身截面，不得为追求平面而压扁。侧窗弧度须同时复核俯视、侧视和后视轮廓。车漆、灯罩与窗框保留平面硬边。四出排气简化为金属色口沿。

前灯沿正视线稿中包住投影器和 LED 的灯罩大外圈取点，内侧灯组线作为组件位置参考。蓝色实车照片用于确认灯罩覆盖内部组件。模型每侧渲染为一块连续纯白灯面，省略灯腔细节。每侧尾灯保持一块连续纯红面。后轮上方的腰线经后翼子板接到尾灯前角，对应侧视图约 (1616,264) px。上下两块钣金各自延伸到灯面，尾灯上沿向内收，下缘在离地约 823 mm 处展开。见[正后方与侧面线稿叠图](checks/waist-overlay.png)。见[灯罩外缘复核](checks/lamp-boundary-review.png)和[左右后斜视](checks/model-rear-quarters.png)。

游戏装配为 600 个车身三角面，8731adf 版为 590 面。统计包括玻璃、翼、后视镜和灯组，排除车轮。本次复核了尾翼侧影、俯视和五种装配。以下为上次四视图验收记录。逐三角面校验导出与装配坐标、绕序，旋转光源查看侧板与杠角。正面和同侧斜向 35° 射线检查前后灯罩。按可选最大胎宽及半径包络，在原高、降低 20 / 40 mm 下扫转向，105 个前轮转角的最小余量约 7.1 mm。

| 视角 | 原模型 | 重建后 | 装配投影 |
| --- | --- | --- | --- |
| 正 | [叠图](checks/overlay-before-front.png) | [叠图](checks/overlay-game-front.png) | [模型](checks/model-front.png) |
| 侧 | [叠图](checks/overlay-before-side.png) | [叠图](checks/overlay-game-side.png) | [模型](checks/model-side.png) |
| 后 | [叠图](checks/overlay-before-rear.png) | [叠图](checks/overlay-game-rear.png) | [模型](checks/model-rear.png) |
| 俯 | [叠图](checks/overlay-before-top.png) | [叠图](checks/overlay-game-top.png) | [模型](checks/model-top.png) |

[实车与模型](checks/model-comparison.png) · [左右后斜](checks/model-rear-quarters.png) · [旋转照明](checks/model-light.png)。橙色为参考原图，蓝色为装配投影。照片有透视，仅用于造型核对。

## 本地重建

从仓库根目录执行。图纸、手册、照片、场景和投影按项目约定留在本地。本次用 Blender 5.2 LTS。只有俯视图时可在下方 Blender 命令的输出目录后追加 `--plan-only`，仅挂载 Type S 俯视底图，导出相同车身。完整四视图流程需要 Blender、Node，以及带 PyMuPDF、Pillow、NumPy、OpenCV 的 Python 环境。[裁图脚本](docs/drawings.py)调用本地两份画册和发布稿。[建模脚本](docs/model.py)同时生成两个场景。[装配脚本](docs/assembly.mjs)使用与尺寸测试相同的游戏生成器。[投影脚本](docs/checks.py)使用 Blender 标定数据。

```sh
va_docs=reference/blueprints/Subaru-WRX-STI-VA/docs
va_work=$(mktemp -d)
python3 "$va_docs/drawings.py"
blender -b --factory-startup --python-exit-code 1 -P "$va_docs/model.py" -- "$va_work/out"
python3 "$va_docs/checks.py" "$va_work" draft
```

检查独立场景与草图后，更新游戏共用网格并复核。旧版叠图只在首次改造前从旧模型导出，用相同标定在 before 模式下生成。

```sh
cp "$va_work/out/va-mesh.mjs" src/js/simulation/vehicle-dynamics/va-mesh.mjs
cp "$va_work/out/VAB.blend" "$va_docs/"
cp "$va_work/out/VAG.blend" reference/blueprints/Subaru-WRX-VA/docs/
node "$va_docs/assembly.mjs" "$va_work/game"
python3 "$va_docs/checks.py" "$va_work" game
python3 "$va_docs/lamp-review.py"
```

## 尾翼互换

两款 VA 共用完整厢盖。Type S 高翼为 60 面，可换装 S4 的 20 面低尾唇。拆下翼面和支座后保留厢盖漆面。
