# Porsche Cayman 2.7 · 987.1

搜索 `987` 或 `卡曼` 可在同一张卡里比较 2007 美规 2.7 五速手动（`cayman98727`）和原有的 [2006 美规 S 3.4 六速手动](../Porsche-Cayman-S-987/README.md)（`cayman987`）。两车的设置、成绩、动力和轮组分开保存。搜索 `987 2.7` 直达本车。

## 规格依据

[保时捷美国 2007 年手册第 46 页](https://www.auto-brochures.com/makes/Porsche/Cayman/Porsche_US%20Cayman_2007.pdf#page=46)的[本地副本](docs/us-2007.pdf#page=46)列出两种车型。本车采用标准版的双门斜背车身、后中置水平对置六缸、后驱和开放式后差速器。

- 2687 cm³，压缩比 11.3，245 SAE hp / 6500 rpm，201 lb·ft / 4600–6000 rpm。与既有美规 S 统一换算后，车库显示 **248 PS、273 N·m**。2866 lb 取 1300 kg，前后静载 47 / 53，手动版最高车速 160 mph 取 257 km/h。
- [G87.01 维修资料第 179 页](https://souzaweb.com/caymanregister/downloads/54580-General_Porsche_Repair_%28P001_-_Book_5-07%29.pdf#page=179)的五挡速比为 3.50、2.12、1.43、1.09、0.84，倒挡 3.44，终传 3.75。游戏原厂模拟破百约 6.11 秒。峰值以外的扭矩曲线、换挡点、悬挂、空气阻力、声浪与屏显颜色为近似值。
- 长宽高 4372 × 1801 × 1305 mm，轴距 2415 mm，前后轮距 1490 / 1534 mm。前轮 205/55 R17、6.5J，后轮 235/50 R17、8J，前后制动盘直径 298 / 299 mm。深色卡钳、双五辐轮面和中央单出口按标准车处理。

## 车身参考

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [返回车型索引](../README.md)

借用同代前期 [Outlines 2008 Cayman S 四视图](https://getoutlines.com/blueprints/9192/2008-porsche-987-cayman-s-coupe-blueprints)的[原图](source-2008.gif)。采用相同的车身外廓、侧风口、玻璃、悬长和灯角。两侧各有一个车门及门把手，门后的开口为进气口。正后视中线和两侧胎底对齐，镜体外缘基本对称，侧视轮心等高，俯视车头向左。只裁切，无镜像、透视修正或非等比缩放。

| 视角 | 裁切左上 px | 分图原点 px | 比例 |
| --- | --- | --- | --- |
| 正 | 0,270 | 130.5,174 | 224 px / 1801 mm |
| 后 | 0,40 | 130,178 | 225 px / 1801 mm |
| 侧 | 260,270 | 286.5,175 | 轮心 135.5 与 437.5，相距 302 px / 2415 mm |
| 俯 | 260,0 | 286.5,128 | 547 px / 4372 mm |

轴距占全长约 55.2%。侧视以两轴中点和地面定位，排除突出车牌和升起的尾翼，前后悬沿用 1014.5 / 942.5 mm。俯视另按[保时捷 987 Cayman / S / R 救援图第 8 页](https://files.porsche.com/f/332100/852debd001/porsche-rescue-data-sheet-ice-models.pdf#page=8)的[原始 PDF](source-rescue.pdf#page=8)复核。取车身端点 63.18 / 531.62 和中线 335.87 PDF 点。按车长等比换算，外侧笔画中心取相邻三列的均值，排除车轮与镜体。

[43 处半宽](docs/sections.csv)用于检查与共用救援图的差异。在 Z = −2000 至 +2000 mm 之间各测点相差不超过 36 mm。两端差异较大，游戏车鼻中央平段在距车头 22 mm 处宽约 109 mm（单侧），后杠距末端 100 mm 处窄约 70 mm（单侧）。整车车长与轮心位置仍按 2007 目录，保留与 S 一致的低模车壳。原图中车牌、尾翼与开口的画法不同，不能将两端截面差值视为 2.7 与 S 的实车尺寸差。

[美规手册第 9 页](https://www.auto-brochures.com/makes/Porsche/Cayman/Porsche_US%20Cayman_2007.pdf#page=9)的[前斜照](photos/front-quarter.png)与[后斜照](photos/rear-quarter.png)核对三处进气、轮面、斜背、灯角和单出排气。依轮心、前后灯和车顶估计拍摄机位、横滚和透视。未拍到的反侧以四视图及游戏斜视检查。检查图使用统一涂装，制动盘和轮色为示意。

## 建模与复核

[建模脚本](docs/model.py)在独立场景载入 [S 的前期 987 工程](../Porsche-Cayman-S-987/docs/987.blend)中的车身，保留尾部下开口，将双出排气口的 16 面换成与两侧保险杠折面贴合的 12 面中央梯形排气口。[2.7 工程](docs/98727.blend)按米保存，按游戏坐标 (X,Z,−Y) 导出为毫米网格。[差异网格](../../../src/js/simulation/vehicle-dynamics/cayman98727-mesh.mjs)共用 S 的外壳、单色灯具和连续玻璃法线。除格栅与金属件两组以外，其余十组车身顶点与 S 逐一相同，车轮、制动器另行装配。

游戏实装 **494 个车身三角面**，含玻璃、灯具、内衬、底板和后视镜。12 组顶点与 Blender 导出的最大差约 0.000119 mm。按项目 Blender 工作区流程生成独立输出，检查后同步。将 [装配脚本](../Toyota-GR86/docs/assembly.mjs) 导出的 `cayman98727` 和 `cayman987` 放在工作目录的 `game/`，独立导出在 `out/cayman98727/`，运行 [检查脚本](docs/checks.py) 复测。脚本接受工作目录和 `draft` 或 `game`。

[同机位对比，左 S 右 2.7](checks/model-comparison.png) · [同机位四视叠图](checks/model-overlay-comparison.png) · [2.7 四视叠图](checks/model-overlay.png) · [灯罩](checks/model-lamps.png) · [左右前后斜视](checks/model-quarters.png) · [转动光源](checks/model-light.png) · [实车对照](checks/model-photos.png) · [左前灯及尾管](checks/model-photo-details.png)
