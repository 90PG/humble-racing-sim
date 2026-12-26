# Porsche Taycan Y1A

车型编号 `taycan` · 长 × 宽 × 高 4963×1966×1378 mm · 轴距 2900 mm

2019 Turbo S 车身参考。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 数据范围

几何按 Y1A Turbo S，整备质量和动力沿用游戏标定。

## 图源

- [source-porsche-taycan-turbo-s-2019.gif](source-porsche-taycan-turbo-s-2019.gif) · [来源](https://drawingdatabase.com/wp-content/uploads/2026/08/taycan.gif)

[车型资料](https://www.auto-data.net/en/porsche-taycan-y1a-turbo-s-93.4-kwh-761hp-37546) · [返回索引](../README.md)

## 尺寸与轮组依据

[Porsche Taycan Y1A](https://www.auto-data.net/en/porsche-taycan-y1a-turbo-s-93.4-kwh-761hp-37546)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1690 / 1655 | 265/35 R21 · 305/30 R21 | 9.5J / 11.5J

## 实车造型核对

以改款前四门 Turbo S 为准，正投影定位用线稿，实车照片用于判断曲面转折、遮挡和相邻部件的连接。

- [保时捷 2019 年外形说明](https://newsroom.porsche.com/en/products/taycan/exterior-design-18551.html)和 [Driven 前斜视实拍](https://images.squarespace-cdn.com/content/v1/612f4f7e00611a662fb50b92/1712225736456-MYTJGF7H650F26NHSV4Z/PCGB20_0516.jpg)显示机盖中间低于前翼子板，头灯内角向中间收尖，外下缘直连导风口。
- [PistonHeads 后斜视实拍](https://images.pistonheads.com/nimg/47232/blobid8.jpg)与 [2020 Turbo S 实车近照](https://www.autocollectionofmurfreesboro.com/imagetag/17764/3/l/Used-2020-Porsche-Taycan-TURBO-S-PREMIUM-PKG-BURMESTER-HIGH-END-SOUND-W210K-MSRP%21%21-1722906996.jpg)可见后风挡四周的车身留边、内收的 C 柱、外扩的后肩，以及灯带在后翼子板上的尖端。后窗与车顶、尾厢盖分开取点，灯带两端随车肩转向。

## 模型取点与适用范围

车身采用 2019 Turbo S 四视图定位，纵向原点设在前后轴中点，车头为正 Z。按 2900 mm 轴距等比标定侧视图，前后轮心位于 Z = +1450 / -1450 mm。按 1966 mm 不含后视镜车宽标定正、后视和俯视图，车宽最大截面半宽 983 mm。侧视长度 4963 mm，前后端分别为 Z = +2463 / -2500 mm，静态车高 1378 mm。

车肩按前后轮拱外缘及俯视图收分取点。侧窗和车顶沿侧视图取前、后风挡接点、车顶最高区和后窗下沿，左右侧各保留一整片连续玻璃。前围保留低鼻、外扬灯角和下唇折面，后围保留贯穿灯带所在的上部平面及后杠下折面。车身保留平面折面。两侧车门下部从前轮后方向后轮拱逐渐抬升并收窄，凹面与外折边共用车漆，靠折面受光形成亮线。

前后风挡和两侧玻璃各有一排中间控制点。每片玻璃独立拟合二次曲面，Blender 和游戏共用按顶点导出的玻璃法线。装车射线测试测得侧窗相对采样弦线向外弓起约 5–9 mm，前后风挡向上弓起约 13–15 mm。弧度按低模反光效果选择，未用实车曲率测量值。

线稿只用于车身几何定位，轮胎与悬架仍按车型规格和游戏轮组设置单独标定。

[四视叠图](checks/model-overlay.png)中蓝色为车身，青色为玻璃，橙色和红色标出前后灯。原线稿各视图的比例略有差异，侧视按轴距标定，其他视图按车宽标定。灯角、保险杠和镜座为低模概括。

[叠图脚本](docs/checks.py)读取游戏网格，使用 NumPy 和 Pillow 在原图坐标系投影。侧视按两轴中心距 528 px 标定，正、后、俯视按 362、360、350 px 车宽标定。脚本报告可见轮廓对应顶点的外接框四边与线稿读数之差，单位为原图像素。外接框接近不代表曲线完全重合。侧视图标注的车长与轴距比例不一致，按轴距标定后车鼻比图上前端多约 9 px。保留车型总长和轴距。轮拱也为车高降低 40 mm 时的满舵轮胎留有余量。

## 重建与校验

在仓库根目录运行以下命令。脚本从本目录读取四张线稿，在 Blender 中以米建模，导出游戏网格时将顶点坐标转为毫米。车顶侧边和侧窗的二维轮廓沿用游戏配置的米制单位，由同一组顶点生成。车顶中线最高点为 1378 mm，侧边最高点为 1341 mm。

```sh
docs=reference/blueprints/Porsche-Taycan-Y1A/docs
blender -b --factory-startup --python-exit-code 1 -P "$docs/model.py" -- "$docs"
cp "$docs/taycan-mesh.mjs" src/js/simulation/vehicle-dynamics/
python3 "$docs/checks.py"
node --test tests/taycan-mesh.test.mjs tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs
```

[Blender 场景](docs/Taycan.blend)和[导出脚本](docs/model.py)生成 [538 个三角面](docs/mesh-stats.json)。[游戏网格](docs/taycan-mesh.mjs)包含完整轮拱内衬、底板、座舱、灯组和后视镜。导出时检查封闭边、退化面和相交面，允许镜座嵌入车肩和窗框。装车测试覆盖原厂及降低车高后的轮胎间隙、改装尾翼支脚和侧窗覆盖范围。
