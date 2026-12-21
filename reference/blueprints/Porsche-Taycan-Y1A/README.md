# Porsche Taycan Y1A

车型编号 `taycan` · 长 × 宽 × 高 4963×1966×1378 mm · 轴距 2900 mm

2019 Turbo S 车身参考。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 图源

- [source-porsche-taycan-turbo-s-2019.gif](source-porsche-taycan-turbo-s-2019.gif) · [来源](https://drawingdatabase.com/wp-content/uploads/2026/08/taycan.gif)

[车型资料](https://www.auto-data.net/en/porsche-taycan-y1a-turbo-s-93.4-kwh-761hp-37546) · [返回索引](../README.md)

## 尺寸与轮组依据

[Porsche Taycan Y1A](https://www.auto-data.net/en/porsche-taycan-y1a-turbo-s-93.4-kwh-761hp-37546)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1690 / 1655 | 265/35 R21 · 305/30 R21 | 9.5J / 11.5J

## 模型取点与适用范围

车身采用 2019 Turbo S 四视图定位，纵向原点设在前后轴中点，车头为正 Z。按 2900 mm 轴距等比标定侧视图，前后轮心位于 Z = +1450 / -1450 mm。按 1966 mm 不含后视镜车宽标定正、后视和俯视图，车宽最大截面半宽 983 mm。侧视长度 4963 mm，前后端分别为 Z = +2463 / -2500 mm，静态车高 1378 mm。

车肩按前后轮拱外缘及俯视图收分取点。侧窗和车顶沿侧视图取前、后风挡接点、车顶最高区和后窗下沿，左右侧各保留一整片连续玻璃。前围保留低鼻、外扬灯角和下唇折面，后围保留贯穿灯带所在的上部平面及后杠下折面。模型轮廓使用平面折面，车窗玻璃可有轻微弧度。线稿只用于车身几何定位，轮胎与悬架仍按车型规格和游戏轮组设置单独标定。

当前来源为尺寸示意图，缺少手册页码和独立实车照片对照。四视图中车身外轮廓用于比例定位，细部灯角与保险杠折线按 Turbo S 参考图作低模概括。独立 Blender 场景把前后轴心设在 Z = ±1.450 m，车身纵向取点沿线稿布置，并导出游戏使用的分材质三角网格。现网格共 476 个三角面，主体长宽高为 4963×1966×1378 mm，满足约 500 面目标。轮拱使用端点、弧顶和中间控制点，灯角及保险杠折线仍是低模概括。

模型场景和可复现导出脚本位于 [docs/Taycan.blend](docs/Taycan.blend) 与 [docs/model.py](docs/model.py)。游戏网格为 [docs/taycan-mesh.mjs](docs/taycan-mesh.mjs)，分组面数记录在 [docs/mesh-stats.json](docs/mesh-stats.json)。
