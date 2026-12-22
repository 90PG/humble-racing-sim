# Porsche Cayman S · 987.1

游戏编号 `cayman987`，2006 年美规双门硬顶，3.4 L 水平对置六缸，中置后驱，六速手动。车库归入街车。搜索 987、Cayman S 或卡曼。

## 原型与测量

[保时捷北美首发手册](https://autocatalogarchive.com/wp-content/uploads/2019/10/Porsche-Cayman-2005-USA.pdf#page=43)的[本地副本](docs/brochure.pdf)印刷页 84–85 列出尺寸、质量、底盘和动力。长宽高 4372 × 1801 × 1305 mm，轴距 2415 mm，前后轮距 1486 / 1528 mm，2954 lb 取 1340 kg，前后静载 45 / 55。前 8J × 18、235/40 R18，后 9J × 18、265/40 R18，制动盘 318 / 299 mm。3387 cc，295 SAE hp 约合 299 PS，峰值在 6250 rpm，4400–6000 rpm 扭矩 340 N·m，手动版极速 171 mph。六挡和倒挡速比取手册，终传取 [G87.21](https://souzaweb.com/caymanregister/downloads/54580-General_Porsche_Repair_%28Book_5-07%29.pdf#page=180) 的 3.875。[Excellence](https://www.excellence-mag.com/resources/specs/216) 给出最高转速 7300 rpm。峰值以外的曲线、悬挂、风阻、转向、声浪、车漆屏显值及改装件按游戏估算。仪表按手册 PDF 第 33 页驾驶舱简化为公制三圆表。

[Outlines 2008 Cayman S](https://getoutlines.com/blueprints/9192/2008-porsche-987-cayman-s-coupe-blueprints) 的[原图](source-2008.gif)与 2006 同为前期双门掀背跑车。借用车身外廓、玻璃、灯位及悬长。侧面仅一侧门把手和一个门开口，后方为进气口。俯视每侧一扇长门，前后视与同图的车顶、舱盖和镜体对应。四幅均等比裁切，无镜像或拉伸。

| 分图 | 原图裁切左上 px | 分图原点 px | 比例基准 |
| --- | --- | --- | --- |
| [正](front.png) | 0,270 | 130.5,174 | 不含镜宽 224 px |
| [后](rear.png) | 0,40 | 130,178 | 不含镜宽 225 px |
| [侧](side.png) | 260,270 | 286.5,175 | 轮心横坐标 135.5 和 437.5 |
| [俯](top.png) | 260,0 | 286.5,128 | 车长 547 px |

侧、俯视车头向左。侧视轴距占全长 302/547，目录值 2415/4372，均约 55.2%。侧视前后悬估算 1042.5 / 914.5 mm，俯视以此定位轴心。正后视沿中线对齐，两侧胎底基本齐平，车顶到地面约 164 px，镜宽约 245 px，无明显偏航或汇聚。线宽约 1–2 px，按目录尺寸保留轮距及轮胎。手册 PDF 第 9 页的[前斜照](photos/front-quarter.jpg)和[后斜照](photos/rear-quarter.jpg)用作前杠三开口、翼子板隆起、侧风口、后窗至尾盖、包角尾灯与中央双出排气的复核。活动扰流板按收起状态并入尾盖，简化灯芯、侧风口叶片和轮辐，侧窗整片。

## 装配与复查

[Blender 工程](docs/987.blend)按米对齐图纸。[脚本](docs/model.py)沿用 SE3P 的建网和验证方法，重新取点绘制前后翼子板、低车鼻、后移的车顶、两侧窗及斜背，灯罩与车漆共边。Blender 坐标转换为游戏的 (X,Z,−Y)，[导出文件](../../../src/js/simulation/vehicle-dynamics/cayman987-mesh.mjs)保留毫米坐标与各组顶点顺序，仅玻璃使用连续法线。游戏装配车身共 536 个三角面，包含后视镜、灯具、内衬和底板，不含车轮。12 组坐标与导出值最大差约 0.000104 mm。

[四视叠图](checks/model-overlay.png)中蓝色为游戏装配、橙色为线稿。另见[灯罩](checks/model-lamps.png)、[四角视图](checks/model-quarters.png)、[左右后斜](checks/model-rear-quarters.png)和[旋光检查](checks/model-light.png)。检查图用黄色便于辨别折面，车库默认银色。轮拱为转向和降低车高预留余量。原厂车库实测 299 PS / 6250 rpm，340 N·m，上路前后轮半径分别为 322.6 和 334.6 mm。

### 弧形玻璃

[同光照反射对比](checks/model-glass.png)左旧右新，依次为前挡、侧窗和后窗。图中使用导出的玻璃法线和模拟条形灯。前后挡各增加三个内部顶点，两侧窗各增加一个。窗框、车柱、车顶及玻璃外沿保持原位。玻璃从 28 面增至 44 面，底板减少 6 面。

弧度为造型估算。以轴距中点为原点，车头方向为正，单位为毫米。沿车长取前挡 290 至 800、后窗 −1300 至 −790 两段，在横向距中线 0、150、300、400 处检查，中点比端点连线高约 11–16。侧窗在纵向 −650、−480、−200、0 处取高度 920 至 1120 的截线，中点向外凸约 7–8。

### 尾灯与车肩复核

[三视局部叠图](checks/model-tail-overlay.png)由上到下为后、侧、俯视，左旧右新。以图纸灯罩外沿为准，后视左灯横坐标约 27–72 px，下缘约 92 px。侧视靠近轮拱的下角约 (496,89)，旧模型投到 (523,88)，修改后约 (498,89)。该点在俯视图约 (498,231)，距车身中线 824 mm，距两轴中点向后 1694 mm。上外角约在侧视 (484,78)。后视灯眉弧顶、俯视包角仍以直线近似。

[同机位前后对比](checks/model-tail-comparison.png)采用游戏装配，左旧右新。灯罩用内外两个平面转向翼子板，下缘统一为 686 mm，两面直接延续至后杠折线。灯眉和轮拱共用外角，取消原先夹在灯眉与车肩间的窄面，车身由 550 面减少到 534 面。后转向灯锚点随灯面移动，街道翼及 GT 翼的支脚向前移 80 mm，避开倾斜灯座。复查脚本在 game 后另传旧版装配 JSON 路径即可重做对比图。

### 前灯与前翼子板复核

[灯罩三视叠图](checks/model-head-overlay.png)和[翼子板折线叠图](checks/model-fender-overlay.png)按正、侧、俯视排列，橙色为原图，蓝色为游戏装配，左旧右新。[左右斜视对比](checks/model-head-comparison.png)使用相同机位和光照。

- 正视右半幅灯罩约在 u=188–226、v=74–100 px，模型约为 188–226、74–100 px。取外沿，省略灯内分色。每侧为单一平面，十个轮廓点，八个共面三角形。
- 侧视前缘约 u=48 px，旧版投到 u=23，现为 u=48。灯罩最前点从轴心中点前 2107 mm 收到约 1910 mm。后缘约 u=87，与隆起的前翼子板连在一起。前轮上方车肩高约 863 mm，轮心及轮拱内衬不变。
- 俯视以车长标定，靠近图下侧的一盏灯约在 u=48–87、v=187–224 px。灯罩外缘同时作为轮拱上方漆面的端点。机盖、灯眉及保险杠的转折分别取点。灯沿、翼子板和轮拱圆角仍以直边近似。

[前灯下缘放大对比](checks/model-lower-lip.png)从左至右为实车、修改前、修改后。原下缘在距中线 535–638 mm 处等高。现将最低点移到距中线 568 mm、高 596 mm 处，向外经过 (658,605)、(729,642) mm 逐渐抬升。最低点在正、侧、俯视图分别约为 (201,100)、(49,100)、(49,199) px。保险杠上沿仍水平延伸至外角。灯罩和车身面数不变。

### 实车对照与机盖边线

[同机位比较](checks/model-bonnet-photo.png)从左至右是[原厂高位前斜照](photos/front-high-quarter.jpg)、去掉机盖描线前的 550 面模型和去掉描线后的 536 面模型。取自[美规手册](docs/brochure.pdf) PDF 第 18 页，第 7 页的[机盖近照](photos/bonnet-detail.jpg)用于辨认机盖缝与灯罩内缘之间的漆面。以轮心、风挡角、后视镜和前杠估算照片透视，旧、新装配使用同一镜头，不用照片反推尺寸。

俯视机盖前角从约 (35,170) 过渡到 (46,176)，经 (129,195) 到达前挡下角 (193,213)。灯罩内角与机盖边线分开，翼子板在前轴上方隆起。机盖边缘只通过漆面折角表现，取消深色描线后减少 14 个三角面。机盖前角和灯罩仍是直边近似。[正面和前斜视侧光对比](checks/model-bonnet-compare.png)左旧右新。距轴距中点向前 1260 mm 处，机盖中央高约 819 mm，两侧折线高约 791 mm，向外再升到约 855 mm 的翼子板顶部。这个高差按实车照片估算。机盖左右两侧各自共面，灯罩与前挡保持原位。[新版局部](checks/model-bonnet-current.png)和[左实车、右新版对照](checks/model-fender-photo.png)可查看灯后到前挡下角的过渡。将轮心上方汇聚的斜边改为沿车长延伸的三个平面，灯下漆面与灯罩共面。本次保留这三个平面。给下方 game 命令追加修改前的装配 JSON 路径和 `--front` 可重做三视叠图及实车对比。

在项目根目录运行，原图、照片、工程及检查图片按仓库约定留在本地。

```sh
d=reference/blueprints/Porsche-Cayman-S-987
work=$(mktemp -d)
blender -b --factory-startup --python-exit-code 1 -P "$d/docs/model.py" -- "$work/out"
python3 "$d/docs/checks.py" "$work" draft
cmp "$work/out/cayman987/cayman987-mesh.mjs" src/js/simulation/vehicle-dynamics/cayman987-mesh.mjs
node reference/blueprints/Toyota-GR86/docs/assembly.mjs "$work/game" cayman987
python3 "$d/docs/checks.py" "$work" game
```
