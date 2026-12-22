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

[Blender 工程](docs/987.blend)按米对齐图纸。[脚本](docs/model.py)沿用 SE3P 的建网和验证方法，重新取点绘制前后翼子板、低车鼻、后移的车顶、两侧窗及斜背，灯罩与车漆共边。Blender 坐标转换为游戏的 (X,Z,−Y)，[导出文件](../../../src/js/simulation/vehicle-dynamics/cayman987-mesh.mjs)保留毫米坐标与各组顶点顺序，仅玻璃使用连续法线。游戏装配车身共 534 个三角面，包含后视镜、灯具、内衬和底板，不含车轮。12 组坐标与导出值最大差约 0.000113 mm。

[四视叠图](checks/model-overlay.png)中蓝色为游戏装配、橙色为线稿。另见[灯罩](checks/model-lamps.png)、[四角视图](checks/model-quarters.png)、[左右后斜](checks/model-rear-quarters.png)和[旋光检查](checks/model-light.png)。检查图用黄色便于辨别折面，车库默认银色。轮拱为转向和降低车高预留余量。原厂车库实测 299 PS / 6250 rpm，340 N·m，上路前后轮半径分别为 322.6 和 334.6 mm。

### 尾灯与车肩复核

[三视局部叠图](checks/model-tail-overlay.png)由上到下为后、侧、俯视，左旧右新。以图纸灯罩外沿为准，后视左灯横坐标约 27–72 px，下缘约 92 px。侧视靠近轮拱的下角约 (496,89)，旧模型投到 (523,88)，修改后约 (498,89)。该点在俯视图约 (498,231)，距车身中线 824 mm，距两轴中点向后 1694 mm。上外角约在侧视 (484,78)。后视灯眉弧顶、俯视包角仍以直线近似。

[同机位前后对比](checks/model-tail-comparison.png)采用游戏装配，左旧右新。灯罩用内外两个平面转向翼子板，下缘统一为 686 mm，两面直接延续至后杠折线。灯眉和轮拱共用外角，取消原先夹在灯眉与车肩间的窄面，车身由 550 面减少到 534 面。后转向灯锚点随灯面移动，街道翼及 GT 翼的支脚向前移 80 mm，避开倾斜灯座。复查脚本在 game 后另传旧版装配 JSON 路径即可重做对比图。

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
