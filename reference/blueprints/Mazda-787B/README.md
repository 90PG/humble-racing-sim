# Mazda 787B · 1991 勒芒

车库编号 `787b`，中置后驱，五挡手动。搜索 `787B`、`R26B` 或 `四转子`，在[车库 → 配色 → 车漆](http://127.0.0.1:8137/?car=787b&imagery=0&fast=1#/garage?car=787b&edit=787b&section=paint)选择原厂配色。两款共用一套车身和动力数据，均省略字标、赞助商、车号和轮胎文字。

[两套涂装](checks/model-liveries.png) · [四视叠图](checks/model-overlay.png) · [实车同角度对照](checks/model-comparison.png) · [前后斜视与侧排气](checks/model-details.png)

- **橙绿**为默认方案。橙底上铺绿色菱格，白色虚线沿斜边延伸，后舱保留白色菱块和绿色尾尖。
- **白蓝**用双线环绕风挡与侧窗，在发动机盖收尖。深蓝裙边与细条连接轮拱，蓝色主翼配白色端板。

[涂装着色器](../../../src/js/presentation/three-renderer/mazda787b-paint.mjs)在车身局部坐标中计算图案。切换原厂色时沿用车库的车漆存档字段。其他自定义颜色仍可用作纯色车漆。颜色按照片近似，未使用厂方色号。

## 实车数据与模拟值

- [马自达 787B 资料](https://www.mazda.com/ja/experience/mspr/motorsports/lemans/mazda787b/)给出长、宽、高 4782 × 1994 × 1003 mm，轴距 2662 mm，前后轮距 1534 / 1504 mm。质量取 830 kg，车身含固定尾翼。坐标原点位于两轴中点正下方的地面，+X 朝车辆左侧，+Y 向上，+Z 朝前。前后轮心 Z 为 ±1331 mm，车头和尾翼端板分别止于 +2292 和 −2490 mm，前后悬 961 和 1159 mm。
- [马自达 R26B](https://www.mazda.com/en/experience/mspr/motorsports/lemans/r26b/) 为自然吸气四转子，每转子 654 cm³。[马自达技术论文 SAE 920309](https://doi.org/10.4271/920309) 的[功率曲线](https://www.mulsannescorner.com/SAE920309.pdf#page=5)用于标定 515 kW（700 PS）/ 9000 rpm 和 608 N·m / 6500 rpm。中间点取近似值。[本地论文](docs/R26B-SAE920309.pdf)
- R26B 声音为合成音。偏心轴每 90° 一次点火，两个交错的脉冲序列合入同一个右侧出口。游戏使用 10 个转速点、3 个负载档的 [Revforge 采样配置](../../../tools/ek9-sound-lab/profiles/engines-oem/R26B.json)。两个音频通路都需要尾段长度，实装排气管只有一根。
- RAYS 中锁轮圈，前 18 × 12、后 18 × 14.75 英寸。原厂 A 款前轮装银色整流盖，后轮保留金色五辐、深唇与外圈螺栓。B、C、D 是可替换造型。Dunlop 光头胎标记为前 300-640 R18、后 355-710 R18。标记表示胎面宽和外径。含胎侧的装配宽度估为 340 / 410 mm，驱动轮名义滚动半径取 355 mm。
- [日本汽车名人堂资料](https://www.jahfa.jp/wp/wp-content/uploads/2024/01/2023_mazda787B.pdf)与[勒芒参赛车资料](https://24h-en-piste.com/en/AfficherDetails.php?Annee=1991&Numero=55&Type=Course)用于核对碳盘和 Brembo 卡钳。游戏用已有的高温盘材质与独立热衰减参数近似碳碳制动器。前后盘径、厚度、制动力为估值。[转向资料](https://www.evo.co.uk/mazda/206847/mazda-787b-the-anatomy-of-a-rotary-le-mans-icon)确认无助力，转向比、锁角及定位为估值。
- 五挡齿比、终传、起步转速、质量分布、悬挂、差速器、下压力和阻力均为游戏标定值。按[物理台架](../../../verify.js)的原厂配置，0–100 km/h 约 2.73 秒，250 km/h 刹停约 110.8 米。数据见[模拟基线](../../physics-baseline.json)，仅用于版本回归。

## 四视图与取点

四视图从[田宫 24326 号说明书第 10 页](https://cdn.simba-dickie-group.de/downloads/300024326/300024326_Mazda_787B_No.18_91.pdf#page=10)的 1003 × 1636 像素原图等比裁出。[本地原件](source-tamiya-24326.pdf)保留版面。侧视和俯视均车头向左。裁切框按左上与右下顶点记录，右、下边界不计入。原点是裁切后像素坐标。

视图 | 原图裁切框（px） | 原点（px） | 等比基准
--- | --- | --- | ---
[侧视](side.png) | 144,27 至 868,197 | 349.5,166 | 轮心横坐标 152 / 547，395 px 对应 2662 mm
[正视](front.png) | 35,581 至 343,749 | 154.5,163 | 中线与地面，290 px 对应 1994 mm
[后视](rear.png) | 658,581 至 971,751 | 158,164 | 中线与地面，290 px 对应 1994 mm
[俯视](top.png) | 142,244 至 867,560 | 348,158 | 含尾翼全长 704 px 对应 4782 mm

侧视按轴距换算全长约 710 px，前后轮同侧接地，俯视按车长单独等比标定。正后视沿纵轴观察，按左右轮胎外缘、车顶、镜壳与尾翼端板复核中线。说明书有标号引线及局部描边厚度差，轮拱留出悬挂压缩和转向空间。镜座沿前轮冠后移，后轮拱外肩向短尾下收。座舱、翼座、尾灯和开口位置以实车尺寸与交叉投影共同约束。

橙绿图案另查[田宫 24112 号说明书第 10 页](https://cdn.simba-dickie-group.de/downloads/300024112/300024112_Mazda_787B_91_LeMans_Winner.pdf#page=10)。从[本地原件](source-tamiya-24112.pdf)的 999 × 1528 像素原图取 326,0 至 993,722 的[分色参考](docs/diamonds.png)。白蓝车的整流盖与展车裸露的前轮有差别，原厂装配采用比赛线稿的前轮整流盖。图片仅作本地建模对照。

## 实车角度

[对照图](checks/model-comparison.png)按轮心、侧箱、座舱和翼端估算透视。游戏相机看向 (0, 0.49, −0.1) m，再按全车投影包围盒等比调整画幅。实车镜头焦距、拍摄高度和悬挂载荷未标定。

本地资料 | 外部来源 | 比对部位和游戏机位（m）
--- | --- | ---
[橙绿前斜视](photos/front-55.jpg) | [Mazda Stories](https://mazdastories.com/static/a6abc7bf1a9e7e3e86990a80bc5b9d70/b9ec0/2022_MAZDASTORIES_MAZDA-MUSEUM_images15.jpg) | (−5.60, 2.30, 5.50)，灯罩、中央低鼻、风挡和镜座
[橙绿后斜视](photos/rear-55.jpg) | [Automobiles Japonaises](https://automobiles-japonaises.com/Mazda/787B/1991_Mazda_787B_LeMans2023_04.jpg) | (2.50, 1.46, −4.65)，尾翼、支架、尾灯、后轮肩和扩散器
[橙绿展车后部](photos/rear-museum-55.jpg) | [alfaduca](https://cdn-ak.f.st-hatena.com/images/fotolife/a/alfaduca/20170316/20170316155603.jpg) | 辅助核对尾部镂空和支架
[白蓝赛道侧视](photos/track-18.jpg) | [Le Mans History](https://lemans-history.com/imagens/1991/le_mans-1991-06-23-018.jpg) | (−7.80, 1.72, 3.68)，前轮盖、侧排气与侧裙

白蓝方案的尾舱条带还参考了[同一参赛记录](https://lemans-history.com/mostra_eq.php?ano=1991&equipa=++18&equipa_seq=0)中的[比例模型](https://lemans-history.com/imagens/1991/dsc_4905.jpg)，[本地副本](docs/miniature-18.jpg)只用于分色。未获得白蓝车同机位的后斜实车照片。

## 建模与复核

[截面脚本](docs/body.py)定义毫米坐标和材质分组。[Blender 脚本](docs/model.py)将四张底图按上表放入正交视图，在独立场景中生成网格，校验顶点并由 Blender 多边形导出[游戏网格](../../../src/js/simulation/vehicle-dynamics/mazda787b-mesh.mjs)。[本地 Blender 场景](docs/Mazda-787B.blend)内嵌四张图纸和建模用的基础材质。车轮、玻璃、灯光和图案按[游戏装配定义](../../../src/js/simulation/vehicle-dynamics/car-shapes/mazda787b.mjs)复核。

精细档车身 1093 个顶点，1678 个三角面，含固定尾翼，不含车轮。合并共面结构后，比 1500 面参考值多 178 面。保留四枚内凹圆灯与透明罩、镜杆、轮拱内衬、侧管内壁、镂空翼架和双扩散通道，供斜视和低机位观察。游戏与车库共用此网格。

分组 | 三角面
--- | ---:
车身 754、顶板 32、窗框 40 | 826
内衬及结构件 418、进气口 110、侧面格栅 14 | 542
灯罩 12、头灯 32、尾灯 4、转向灯 4 | 52
边框 98、金属 32 | 130
玻璃 72、镜壳 48、镜面 8 | 128

头灯与尾灯从正面和左右 35° 分别测试，灯罩允许光线穿过。开口式右排气的内壁深 87 mm。车身降低 40 mm 后，直行前后轮最小间隙约 10.6 / 10.1 mm，前轮扫过 27 个转向角的最小间隙约 5.5 mm。以两侧低角度主光和左右前后斜视复核翼架、轮拱与车壳折面。

本机新车后台导出按项目 `AGENTS.md` 单独审核，使用 `tools/blender-bg.py`，输出到新的临时目录。核对后再复制所需文件。以下命令从项目根目录执行，最后一条调用本机 Chrome、Playwright 与 esbuild，以游戏材质渲染并检查两种主辅色。

```sh
d=reference/blueprints/Mazda-787B
work=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$d/docs/model.py" -- "$work/export"
cmp "$work/export/mazda787b-mesh.mjs" src/js/simulation/vehicle-dynamics/mazda787b-mesh.mjs
python3 "$d/docs/checks.py" "$work/checks"
```
