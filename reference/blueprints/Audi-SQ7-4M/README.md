# Audi SQ7 TDI 4M · 2017

游戏编号 `sq7`，德国市场改款前五门七座 SUV。资料只供本地建模。车库默认石榴红，颜色、轮面和七座参数分别选取，未复刻某辆展车的全部选装件。

## 图纸与取点

[奥迪德国 2017 Q7 / SQ7 目录](https://autocatalogarchive.com/wp-content/uploads/2017/06/Audi-Q7-2017-GER.pdf)的[本地完整手册](docs/Audi-Q7-2017-GER.pdf)第 77 页（PDF 第 39 张右页）见[整页原图](source-77.png)。以每 PDF 点 5 像素输出右下 SQ7 TDI 7-Sitzer，未镜像或非等比缩放。侧视两只门把手、独立后门缝、B 柱与俯视两侧门位对应。四图同一组，正后车轮接地齐平，镜体跨度约 402 像素，前后中线和车顶、两侧外轮廓相符，无明显透视汇聚。

| 分图 | 分图内像素基准 | 等比尺 |
|---|---|---|
| [正](front.png) | 中线 228，地面 341 | 车宽 356 px / 1968 mm |
| [后](rear.png) | 中线 226，地面 328 | 车宽 356 px / 1968 mm |
| [侧](side.png) | 前后轴 200、742，地面 341 | 542 px / 2996 mm |
| [俯](top.png) | 车头 26，中线 210，轴距中点按前悬加半轴距定位 | 915 px / 5069 mm |

侧视图轴距占总长约 59.5%，标注值 59.1%，按标注保留前后悬 978 / 1095 mm。车宽不含镜 1968 mm，含镜 2212 mm，高 1741 mm，前后轮距均为 1679 mm。

用手册第 26–29 页[黑车前斜照](photos/front-quarter-black.jpg)、[红车后斜照](photos/rear-quarter-red.jpg)核对六角中网、前后灯转角、尾门玻璃、短顶翼和后杠下沿。两车同代同车身，颜色和轮圈不同，照片不用于测量。第 62–65、76 页提供颜色和轮面参考。原厂 A 取五组 V 辐形状，B–D 为简化选款，未绑定特定轮径。

## 参数与近似

手册第 74–75 页给出 3956 cm³ V8 柴油、双涡轮和电动压气机，900 N·m / 1000–3250 rpm，320 kW / 3750–5000 rpm。游戏采用分段线性扭矩，平台首个峰值为 435 PS / 3750 rpm。EU 七座质量 2405 kg 按脚注 3 扣除 75 kg 驾驶员后为 2330 kg。原厂限速 250 km/h，原厂 0–100 km/h 为 4.9 秒。

同代七座[奥迪澳洲技术表第 1 页](https://www.australiancar.reviews/_pdfs/Audi_SQ7_4M_TechnicalData_201612.pdf)补充缸径、行程、压缩比、八挡 tiptronic 齿比、2.848 主减速比与 9J×20、285/45 R20 基准轮组。21 和 22 英寸胎规见德国手册第 75 页。滚动半径、制动盘、重心、悬挂、差速器、增压响应和合成声浪为游戏近似。电动压气机效果并入低转输出。

## 建模与复核

[独立 Blender 场景](docs/4M.blend)以米为单位，内嵌四张正交底图。[建模脚本](docs/model.py)以毫米取点，导出时将 Blender 的 X、Z、−Y 对应到游戏的 X、Y、Z。轮拱内壁封闭，机盖增加中段折线，尾门收进后杠，灯面与周围车漆共用两段平面，玻璃逐片计算法线。车侧玻璃依规范省略中柱。车顶纵轨和灯内细节省略。

游戏装配共 **550 个车身三角面**，含镜、灯和一体式顶翼，不计车轮。逐组回读顶点相对导出误差小于 0.001 mm。[四视叠图](checks/model-overlay.png)中橙色为目录，蓝色为装配边线。[灯角](checks/model-lamps.png) · [前后斜视](checks/model-quarters.png) · [左右后斜视](checks/model-rear-quarters.png) · [转动光源](checks/model-light.png)。检查图使用蓝色便于辨认折面。

### 灯角和中网复核

按第 77 页七座版线稿，沿灯罩与漆面交界取点。前灯内角向中网上沿收窄，尾灯内角靠近尾门中心。侧视中前灯上角向后伸，尾灯上角向前伸。以下取点用侧视图左上角为原点，横坐标沿车头到车尾递增。

| 灯罩外端 | 线稿上角和下角 u（px，近似） | 装配上角和下角 u（px） |
|---|---|---|
| 前灯 | 127 / 106 | 127 / 108 |
| 尾灯 | 856 / 873 | 857 / 874 |

两块折面在灯罩内部共边，灯边与漆面共面。同步调整前后杠转角、光源与转向灯位置。六边形中网只留窄边和深色开口，去掉五道横条。[原灯角](checks/model-lamps-before.png)与[修正后灯角](checks/model-lamps.png)使用同一机位，新图只突出灯罩轮廓，排除金属饰边。[原车身](checks/model-quarters-before.png)与[修正后车身](checks/model-quarters.png)均取自游戏装配。

### 侧面板与后轮拱复核

[后轮拱局部，左旧右新](checks/model-quarter-revision.png) · [整车侧面，上旧下新](checks/model-side-revision.png)。两次游戏装配均沿用同一机位与光照。参照第 28–29 页后斜照及第 77 页侧视图，让窗下腰线与门槛分别延伸至两侧轮拱。车门和后轮拱上方的侧板共面，距中线 960 mm，轮眉最宽处距中线 984 mm。前后轮眉单独外扩，轮拱内壁改用矩形内侧封板。尾灯尖角与轮拱之间增加独立折边，后杠的上下折面沿水平方向相接。排气口贴合下杠。灯罩和光源坐标保持不变。

车身由 510 面调整为 550 面。用双侧射线检查门板、后轮拱上方和尾灯下三段转角。对比图可在 game 检查命令末尾附加上次装配的 sq7.json 路径重建。

在本目录运行以下命令。先看草模叠图，确认后将生成的 sq7-mesh.mjs 同步至 src/js/simulation/vehicle-dynamics，再检查游戏装配。

```sh
blender -b --factory-startup -P docs/model.py -- /tmp/sqwork/out
python3 docs/checks.py /tmp/sqwork draft
node docs/assembly.mjs /tmp/sqwork/game
python3 docs/checks.py /tmp/sqwork game
```
