# Nissan Pulsar GTI-R · RNN14 · 日规 RA 5MT

游戏编号 `gtir`。原型为 1991 年日本市场的第四代 Pulsar 三门掀背，搭载 SR20DET 和 ATTESA 四驱系统。[车型索引](../README.md) · [重建后的 Blender 场景](docs/RNN14.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/gtir-mesh.mjs)

![同机位前后斜视，上排为原通用车壳，下排为重建后的 RNN14](checks/model-before-after.png)

## 尺寸依据

以下尺寸均为毫米。以[日产 Heritage 第 420 号量产车](https://www2.nissan.co.jp/HERITAGE/DETAIL/420.html)和[1991 年 10 月日规 GTI-R 目录](https://www.goo-net.com/catalog/NISSAN/PULSAR/1502612/)相互核对。车高从 1385 修正为 1400，后轮距从 1430 修正为 1415。保留[早期款](https://www.carsensor.net/catalog/nissan/pulsar/F001/M001G013/)的 1220 kg 及原有动力、悬架和传动标定。

| 项目 | 重建采用值 | 定位方法 |
| --- | --- | --- |
| 车长 × 车宽 × 车高 | 3975 × 1690 × 1400 | 车宽取轮拱上方最宽的漆面，车高从地面量到车顶。含镜总宽 1852 为图上估计 |
| 轴距、前悬、后悬 | 2430、815、730 | 轴间中点为原点，前后轴 Z 为 ±1215，前后杠极点 Z 为 +2030 和 −1945 |
| 前后轮距 | 1440 / 1415 | 前轮心 X 为 ±720，后轮心 X 为 ±707.5 |
| 原厂轮胎及轮圈 | 195/55 R14，14 × 6 英寸 | 标称外径 570.1，轮辋宽 152.4。原厂 A 款采用四孔宽五辐和辐面凹槽 |

[FIA A-5427 认证表](https://historicdb.fia.com/sites/default/files/car_attachment/1731513601/homologation_form_number_5427_group_a.pdf#page=2)第 2 页第 209 项记录了两端悬长，与第 202、206 项的总长和轴距相符。该表的宽度为 1695，[Sunny GTI-R 手册](https://autocatalogarchive.com/wp-content/uploads/2017/07/Nissan-Sunny-GTi-R-1991-INT.pdf#page=12)侧俯尺寸图标宽 1670。日规车壳取日产量产车的 1690。两份资料只用于核对相应部位。[日规首发手册英译](https://www.nengun.com/oem/nissan/pulsar-gtir-rnn14/pulsar-gti-r-august-1990-brochure)补充了轮圈宽度和外观装备。

## 线稿与取点

主图为 [The Blueprints 第 3930 号 Sunny GTI-R](https://www.the-blueprints.com/vectordrawings/show/3930/nissan_sunny_gti-r/)。保留[完整带水印原图](source-3930.jpg)。侧视和俯视车头朝左。每侧只有一扇侧门，车门后是固定侧窗，尾门计入三门。以原图左上角为起点裁切，下表的定位像素为分图内坐标。

| 视图 | 原图裁切范围 | 对齐依据 |
| --- | --- | --- |
| [侧视](side.png) | (90,60)–(820,430) | 轮心横坐标约 168 和 586，轴距 418 px。轴间中点在 x=377，地面 y=272 |
| [俯视](top.png) | (85,460)–(865,900) | 车长 684 px，车头 x=32，中线 y=170。按悬长把轴间中点放在 x=381.31 |
| [正视待核](auxiliary/front.png) | (865,55)–(1275,385) | 车身约 313 px 宽，中线 x=194，地面 y=277 |
| [后视待核](auxiliary/rear.png) | (865,470)–(1275,900) | 车身约 284 px 宽，中线 x=189，地面 y=278 |

正后两张图各按车宽等比缩放，从地面到车顶均约 239 px，折算车高分别约 1290 和 1420。镜壳及车顶外轮廓也无法对齐，故将两图归入辅助资料。保留[等比叠图](checks/model-end-overlay.png)说明差异，不以它们标定截面、灯角或轮距，也未拉伸图纸。灯角由侧俯图和实车斜照交叉定位，仍属近似值。

第二套线稿见 [1991 年 Sunny GTI-R 手册](docs/sunny-gtir-1991.pdf)的 PDF 第 12 页和[原比例裁图](docs/sunny-p12.png)。该页上下文含比赛用车，取三门车共有的车顶、风挡、轴距、机盖隆起和导风口。保留俯视车头朝右的原方向，匹配时把模型转向。侧视、俯视仅整体旋转约 0.65° 和 0.56° 以补偿扫描倾斜。[第二套线稿叠图](checks/model-sunny-p12.png)

第三套来自 [Nissan Nederland 1991 年 4 月技术册](https://www.autoweek.nl/autobrochures/download/4448/)，见[本地扫描件](docs/sunny-nl-1991-04.pdf)。[第 1 页封面](docs/sunny-nl-p1.png)为三门 Sunny GTI-R 的透视线稿。按两个轮心、灯角和翼端拟合约 43.2° 方位角和 1.0° 仰角，[新旧叠图](checks/model-sunny-nl.png)可见中网分隔、保险杠两侧开口和后侧窗收角的变化。第 2 页暂定规格列出车高 1395、前轮距 1435，均比日规小 5。该图的欧洲牌照、轮面和左舵配置仅作版本辨识。

### 实车对照

| 资料 | 核对内容 |
| --- | --- |
| [日产 1990 年量产车前斜照](photos/nissan-1990-front.jpg) · [原始照片](https://www2.nissan.co.jp/HERITAGE/COMMON/IMAGES/CAR/2400/420.jpg) | 原厂五辐轮圈、灯罩与翼子板包角、机盖造型、黑色饰条和镜壳 |
| [FIA 档案](docs/fia-A5427.pdf)第 1 页 [A、B 两幅斜照](photos/fia-5427-ab.png) | 三门外形、短后悬、后窗、尾灯和原装顶翼。照片无后视镜 |
| 白色 E-RNN14 [车头近照](photos/rnn14-front.jpg)和[车尾近照](photos/rnn14-rear.jpg) | 确认四孔机盖进气、中央三排开口、前杠侧孔转折、尾门牌照座和翼端支撑。忽略后装轮圈及挡泥板 |

白车照片由 Tokumeigakarinoaoshima 拍摄并按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 授权。原页为 [Wikimedia Commons 前斜照](https://commons.wikimedia.org/wiki/File:Nissan_PULSAR_GTI-R_(E-RNN14)_front.jpg)和[后斜照](https://commons.wikimedia.org/wiki/File:Nissan_PULSAR_GTI-R_(E-RNN14)_rear.jpg)。基于前斜照的[局部叠图](checks/model-intake.png)经裁切、减淡和轮廓叠加，沿用相同许可。

## 造型与装配验收

[Blender 脚本](docs/model.py)单独构建车壳，按毫米取点后换算成米。Blender 中车头朝 −Y，Z 向上，导入游戏后车头朝 +Z，Y 向上。[旧场景](docs/RNN14-reference.blend)只含参考笼，留作历史记录。新场景内嵌四张图纸，游戏用 [Nissan 车型配置](../../../src/js/simulation/vehicle-dynamics/car-shapes/nissan.mjs)读取专用网格。

- 旧版 476 面。新版实装 **500 个车身三角面**，含车身漆面 214、底部与轮拱等黑色部件 96、车顶 14、窗框 36、玻璃 38、尾翼 20、镜壳和镜面 18、灯罩 20、格栅 30、饰条与把手 10、车牌 4。车轮另计。
- 机盖隆起、翼子板、保险杠、灯罩和轮拱采用共边折面。中央四孔、两侧导风口和下格栅用贴合基面的深色面表现。尾翼可独立拆装。每侧玻璃连续，按项目风格省略 B 柱、门缝和灯内分色。仅玻璃使用按窗片独立拟合的平滑法线。
- [实际装配检查](docs/assembly.mjs)逐组核对顶点顺序，最大坐标差小于 0.001 mm。该数值反映导出精度。按俯视线稿检查 23 个纵向截面，车壳半宽最大差约 14 mm，其中 Z=500 的门板被镜壳挡住，按前后相邻边缘插值。灯罩每端另取三档高度，正面和侧面分别测两侧的可见区域。
- 以轮心、地面、车顶和灯角估计相机，单张照片共用一个透视投影。日产前斜照的方位角和仰角约 40.6° / 4.9°，FIA 后斜照约 −141.4° / 2.2°，白车近照约 23.8° / 7.8°。机位、悬架静态姿态和照片裁切均有不确定性。白车后斜照为广角，仅用于局部判断。

| 实装检查 | 对照图 |
| --- | --- |
| 正投影 | [正面](checks/model-front.png) · [侧面](checks/model-side.png) · [后面](checks/model-rear.png) · [车顶](checks/model-top.png) |
| 光照和接缝 | [四角](checks/model-quarters.png) · [固定机位转动主灯](checks/model-light.png) |
| 原图等比校核 | [主图侧俯](checks/model-plan-overlay.png) · [Sunny 手册](checks/model-sunny-p12.png) · [实车前后斜照](checks/model-photos.png) |
| 左橙为原车壳，右蓝为重建版 | [侧俯轮廓](checks/model-compare-plan.png) · [实车前后斜照](checks/model-compare-photos.png) · [机盖和前杠](checks/model-intake.png) · [正后视疑点](checks/model-compare-ends.png) |

### 从项目根目录复核

本次重建使用 Blender 5.2.0 LTS。工作区脚本通过项目后台入口运行，场景和网格先写到独立目录。最后一行的[投影脚本](docs/checks.mjs)使用本地可解析的 Playwright 和 Chromium，可用环境变量 `CHROMIUM` 指定浏览器。需要新旧对照时，给投影脚本追加旧模型的装配输出目录。本次对照使用提交 `d437771` 的原车壳和同一份装配脚本，顶点与修改前从工作区提取的网格一致。

```sh
car=reference/blueprints/Nissan-Pulsar-GTI-R
out=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$car/docs/model.py" -- "$out"
cmp "$out/gtir-mesh.mjs" src/js/simulation/vehicle-dynamics/gtir-mesh.mjs
node "$car/docs/assembly.mjs" "$out/game"
node --test tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs
node "$car/docs/checks.mjs" "$out"
```

原图、手册、照片、Blender 场景和验收图按项目规则留在本地，不随游戏发布。
