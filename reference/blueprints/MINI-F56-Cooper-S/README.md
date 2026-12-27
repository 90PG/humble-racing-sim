# MINI Cooper S F56 · 2014

`f56` · 欧规 B48 2.0 涡轮增压 · 三门掀背 · 前驱 6MT

[交互叠图](../mini/review.html#f56) · [Blender 源文件](docs/F56.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/f56-mesh.mjs) · [车型参数](vehicle.json) · [轮组](wheels.json) · [制动](brakes.json)

长 × 宽 × 高 3850 × 1727 × 1414 mm，轴距 2495 mm，前 / 后悬 757 / 598 mm，前 / 后轮距 1485 / 1485 mm。车宽不含外后视镜。两轴原配 195/55 R16、6.5J。

按标准档建模，本次预算 500–800 三角面。Blender 基础车身 638 面，装入双尾管、管腔、开孔及原厂短翼后为 **798 面**，拆翼 786 面。轮组与驾驶员另计。漆面 278、金属 92、格栅及暗部 102 面。其余分组与三代共用的[计数和验收方法](../mini/README.md#面数与装配)一致。

## 复核记录

[第一次反馈原图](checks/model-first-review.png) · [同机位返修前后](checks/model-comparison.png) · [四视图](checks/model-overlay.png) · [机盖近看](checks/model-bonnet.png) · [前后及两侧斜视](checks/model-views.png) · [实车同机位](checks/model-photos.png) · [三代并排](checks/model-generations.png)

保留较长的前悬、连成一体的大格栅、下方独立进气口与大尺寸竖尾灯。机盖中央进气口比前两代窄。Z = 1397 / 1460 mm 处，两侧灯肩比机盖内侧分别高 49.1 / 51.9 mm。格栅跨过机盖和保险杠的转折，镀铬边按对应坡度分面。后杠在尾管两侧向上收。

[换用 Cooper S 侧图的返修对照](checks/model-cooper-s.png)保留同样的轮心和地面标定。照片采用早期 F56 灯具，未混入后期米字尾灯。

[截面记录](docs/stations.csv)中前 / 中 / 后三段的单侧最大半宽误差为 16.3 / 8.9 / 15.5 mm。按两端保险杠和轴心定位 23 个截面，左右均检查。半宽容差 20 mm。风挡四道边缘按前下、前上、后上、后下排列，数值分别为中线与两侧 400 mm 处的 Z 坐标。实装为 968 / 909、473 / 393、−1374 / −1319、−1636 / −1612 mm。边缘容差 25 mm。

灯罩取外沿。前灯取离地 665、730、839 mm，尾灯取 670、795、878 mm。端视图线宽约一到两个像素，侧图与实车共同限制包角。正对、斜向 35° 和侧视的遮挡检查使用游戏实装网格。前后斜照估计机位依次为偏航 −20.7°、俯角 4.9°、距离 10.74 m，以及偏航 +149.5°、俯角 6.6°、距离 9.11 m。照片与游戏模型的轮圈、色卡、附件可能不同。车身下降 0 / 20 / 40 mm 时，转向扫掠的最小间隙分别为 32.6 / 29.1 / 9.1 mm。

## 四视图与图纸限制

[正视](front.png) · [Cooper S 侧视](side.png) · [后视](rear.png) · [BMW 俯视](top.png) · [BMW 侧视](docs/side-bmw.png)

- [Outlines 三门 Cooper S](https://getoutlines.com/vector-drawings/31864/2013-2024-mini-cooper-s-drawings) · [公开预览](https://getoutlines.com/vectors/car/mini/preview/Mini-Cooper-S-3-door-F56-2013.png) · [保存原图](source-f56-2013.png)。侧图一扇长门，后侧窗下方没有独立门把手。按左、上、宽、高裁出正视 (301, 88, 135, 101)、后视 (301, 229, 135, 102)、侧视 (26, 83, 251, 106)。正、后视原点 (67.5, 97)、(67, 98)，车宽 116 px。侧视原点 (132, 102)，轴距约 161 px。用来辨认 S 版机盖、格栅、灯具、前后包围和尾翼。预览分辨率有限，端部比例与厂图有差别。
- [预览附带的俯视](auxiliary/top-outlines.png)裁自 (26, 210, 251, 135)。车长与车宽约 239 / 116，按车长等比换算后车宽偏大约 8%。此图待核，只保留出处，未用于倒推截面或验收。
- [BMW F56 三门资料，第 1 页](https://www.oeamtc.at/aux/technik/rettungskarte/Mini_Mini_F56_2014.pdf#page=1) · [完整 PDF](source-bmw-f56.pdf)。长边渲染到 3800 px 后，俯视裁切 (360, 370, 2270, 1180)，侧视 (360, 1495, 2270, 995)。一侧一扇长门，按同代三门车核对车顶、玻璃、轮拱、车肩和灯座。救援标记只遮盖部分图线。
- BMW 图中普通版车长为 3821 mm，俯视按 2147 px 等比标定，原点 (1181, 586.5)，侧视按轴距 1399 px 标定，原点 (1181.5, 961)。S 版车长 3850 mm。整图统一对准两轴中点，两端截面各从相应保险杠最外点向内量，前后悬差约 8 / 21 mm。中部按轴心取点。Z = +500 mm 及距后杠 650 mm 处避开后视镜与天线，用相邻轮廓估计半宽 844、851 mm。两种侧视图均未拉伸。
- [BMW 2014 年 1 月前斜照](https://content.presspage.com/uploads/3240/a0fd03d2-f00f-4835-b398-2f49bd528843/800_P90142690_highRes_mini-cooper-s-01-201.jpg)及[后斜照](https://content.presspage.com/uploads/3240/2a431bb9-b591-4482-95b4-995835f5e506/800_P90142681_highRes_mini-cooper-s-01-201.jpg)用于核对 S 版包围、尾灯和排气口。[前部照片](photos/front.jpg) · [后部照片](photos/rear.jpg)。照片为环境图，按同一比例放大并裁切车身范围。

## 动力与轮组

[BMW 技术资料，PDF 第 25 页、印刷页 36](https://newsroom.bmwgroup.com/emea/download/1d9622ff-5a3c-4e59-ac42-26505ae262a6/20260903111426913-390.pdf#page=25) · [本地手册](docs/mini-2014.pdf)。尺寸按 Cooper S 数值。141 kW / 4700–6000 rpm（192 PS），280 Nm / 1250–4750 rpm，DIN 质量 1160 kg。6MT 齿比为 3.923、2.136、1.393、1.088、0.892、0.756，主减速比 3.588。倒挡按 3.538 × 3.588 录入。实装模拟 0–100 km/h 约 7.02 s。

[Brembo F56 Cooper S 目录](https://www.bremboparts.com/europe/en/catalogue/mini-mini-f56-cooper-s/000100573-1)核对前 294 × 22 mm 通风盘和后 259 × 10 mm 实心盘。五孔轮面，原厂 A 用六辐近似。中置双出中心高 248 mm。

## 模拟说明

两轴滚动半径取 0.3036 m。额定点以外的扭矩曲线、换挡时机、风阻、质心、悬挂阻尼、转向助力、制动钳包络、仪表、声浪与色卡为游戏近似。轮面、加大制动和轮胎替换组合仅供模拟使用。实车规格与游戏计时分开记录。

[三代取点与复现步骤](../mini/README.md) · [车型基准](../车型基准.md) · [返回索引](../README.md)
