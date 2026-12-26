# Toyota Chaser Tourer V JZX100

车型编号 `tour01` · 长 × 宽 × 高 4715×1755×1400 mm · 轴距 2730 mm

1996 年同代车身图。模型为 1998 年改款，前杠及尾翼按改款实车。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 1998 年改款车身复核

[实车和游戏模型](checks/model-pair.png) · [修前、修后及正面](checks/model-frame.png) · [车头放大](checks/model-zoom.png) · [四视叠图](checks/model-overlay.png) · [游戏装配四角度](checks/model-views.png)

[日规 Tourer V 5MT](https://www.carsensor.net/catalog/toyota/chaser/F003/M003G002/) 使用原存档键 `tour01`。车身按约 800 面预算重建。沿用 DB8 的折面构造和闭合检查，以 X100 的截面、灯罩和车窗重新取点。前后悬为 816 / 1169 mm。

### 机位与取点

- [1998 年款前斜照片](photos/front-three-quarter.jpg) 为 640 × 480。以近侧轮面中心、接地点、前杠和车顶估算透视。相机从车头朝侧面约 45.3°，俯角约 3.6°，滚转约 0.72°，距车身中心附近的参考点 (0, 0.7, −0.175) 约 8.8 m。焦距折算约 1263 px，参考点投影 (352, 231)。修前修后使用相同机位、原厂车漆和光照。
- 照片上前后轮面中心估读 (256, 316) 和 (552, 286)，按轮面外侧估计投影 (257, 315) 和 (552, 285)。这是拟合基准。格栅、前灯和尾厢另行目视核对。尾翼和后杠轮廓在此视角仍相差约十余像素。没有同款正后及后斜实拍，尾灯包角和低翼支座依据同代线稿及前斜照可见部分估算。
- 同代侧图按前后轮心 917 / 3405 px 对齐轴距。正、后图按车身全宽约 1602 / 1594 px 定标，俯图按长约 4241 px 和前悬定位。线稿侧图按轴距等比缩放后，车顶比标称车高低约 60 mm。模型保留 1400 mm 车高，未对照片或底图做局部拉伸。
- 正面以整片灯罩边界取点。灯座在 620 mm 高处的折点半宽为 290、620、751 mm，距轴中点向前 2116、2042、1963 mm。前杠最凸行高 479 mm，转角半宽 288、616、747 mm，对应前向距离 2171、2097、2018 mm。机盖、前杠和灯罩分别收边。每侧前灯为整片白色，尾灯为整片红色，灯面共享周围钣金的边。下方两侧用深色开口概括雾灯座。
- 风挡中线下沿向前 1041 mm，边缘向前 862 mm。侧窗下沿从前部 923 mm 抬升至后部 966 mm，最高点 1350 mm。侧窗连续，省去 B 柱、门线、把手和防擦条。轮拱顶高 680 mm，轮拱内衬按满舵及降低 40 mm 复核。后翼子板在后轴后方 240 mm 处转向尾灯。改装尾翼安装基准随新厢盖降到 915 mm。

### 装配和验证

[Blender 建模脚本](model.py) · [独立工程](docs/JZX100.blend) · [截面取点，单位 mm](docs/JZX100-meta.json) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/jzx100-mesh.mjs)

原厂车身 **800 个三角面**，轮组另计。车漆 353，底板、内衬及镜座 126，车顶和窗框 78，玻璃 59，后视镜壳和镜面 26，前灯 30，尾灯 36，格栅和牌照 48，原厂尾翼 44。拆翼后为 756 面。

Blender 检查闭合、面朝向、非平面多边形、退化面和相交。游戏装配检查整车尺寸、灯面与漆面的共边、正对和斜向可见性、连续侧窗、轮胎间隙和可拆尾翼。历史对照保留[早期 478 面](checks/model-478.png)和[返修前 499 面](checks/model-499.png)。

## 图源

- [source-chaser-1996.gif](source-chaser-1996.gif) · 7000 × 3680 px · [出处](https://drawingdatabase.com/toyota-chaser-1996/) · 正视 · 侧视 · 后视 · 俯视

[返回车型索引](../README.md)

## 相关资料

- [实车照片](photos/)（1 份）
- [模型与验收对照](checks/)

- [改款实车](photos/front-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/TO/S102/TO_S102_F003_M003_1_L.jpg)）

## 尺寸与轮组依据

[Toyota Chaser Tourer V JZX100 1998 5MT](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CHASER/199808/1001331/) [轮胎](https://www.goo-net-exchange.com/catalog/TOYOTA__CHASER/1001331/)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1485 / 1490 | 205/55 R16 · 225/50 R16 | 6.5J / 7.5J
