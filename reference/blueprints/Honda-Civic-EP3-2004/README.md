# 本田思域 Type R EP3 · 2004 日规后期

游戏编号 `ep3fl`。英国生产、日本销售的三门掀背标准版，右舵，前驱 6MT。与 [2001 年款](../Honda-Civic-EP3-2001/README.md)共用车系卡、白色七辐轮面造型和原厂动力参数，调校、外观、圈速按编号保存。后期依据[本田改款说明](https://global.honda/jp/news/2004/4040122-civic.html)调整前杠转角、中央开口、两侧独立风口、格栅深度与投射灯罩。按项目的单色灯面规则，前灯省略灯芯。每侧组合尾灯只保留一整块红色外轮廓，省略灯芯、描边和分色。日规标准版为冠军白，银色限 C 套装。

## 规格和取舍

- [本田规格表](https://www.honda.co.jp/auto-archive/civic/type-r/2005/grade-data/)、[日规配置与车色](https://www.carsensor.net/catalog/honda/civic_type_r/F002/M002G001/)。长宽高 4135 × 1695 × 1430 mm，轴距 2570 mm，前后轮距均为 1470 mm。采用不带空调的 1190 kg 版本。
- [普利司通适配表](https://tire.bridgestone.co.jp/search/car/3/440/5518/19137/21838/)给出四轮 205/45 R17 84W、7.0JJ。胎外径 616.3 mm，轮心横坐标 ±735 mm，纵坐标 ±1285 mm。
- K20A 1998 cm³，215 PS / 8000 rpm，202 N·m / 7000 rpm。齿比 3.266、2.130、1.517、1.212、0.972、0.780，倒挡 3.583，终传 4.764。扭矩曲线中间点、转速限制、制动、重心、悬架、限滑和阻力均为游戏标定。[物理台架](../../physics-baseline.json)原厂 0–100 km/h 6.84 s，80–120 km/h 4.22 s。

## 外部图源

[2002–03 Civic Si Service Manual，第 2-14 页（PDF 第 26 页）](https://www.integra-type-r.com/documentations/atelier/manuel/Honda%20Civic%20EP3%20%2802-03%29%20Service%20Manual.pdf#page=26)提供[完整原页](source-civic-si-2-14.png)及[正](front.png)、[侧](side.png)、[后](rear.png)、[俯](top.png)四视图。分图顺时针旋转 90°，没有拉伸或透视校正。手册四图同页，俯视及侧视仅一条侧门后缘，侧视每侧一只把手、固定后侧窗，前后视车宽、轮心和镜位成对对齐。四图均为同代三门 Si，原图标注车长 4210 mm，含不同包围与天窗，仅用于车舱、轮心及外轮廓参考。

在原图像素下，侧视前后轮心约 x=285、1107，地面 y=516，按 822 px / 2570 mm 标定。正、后视中线 x≈352、354，地面 y≈516，车宽约 548 px。俯视按原车长 1314 px / 4210 mm 标定，横向中线 y≈320。扫描和各视图绘图比例有少量差异。以日规规格为准，前后悬按侧视及实车估计分为 825 / 740 mm，不照搬 Si 的车头和尾门附件。

[Car Sensor F002](https://www.carsensor.net/catalog/honda/civic_type_r/F002/) 对应 M002 影像包括[前斜](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F002_M002_1_L.jpg)、[后斜](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F002_M002_2_L.jpg)和[座舱](https://ccsrpcma.carsensor.net/CSphoto/cat/HO/S053/HO_S053_F002_M002_3_L.jpg)。本地归档在 [photos](photos/)。灯组、保险杠、三门车窗、镜座、侧裙、尾翼和双出排气按实车近似取点。省略天线与细小字标，侧窗按项目规则用连续玻璃。

## 导出与复核

[Blender 建模脚本](docs/model.py)在独立场景中放置底图，按[共用截面](docs/stations.json)和年款灯座放样。以两轴中点地面为原点，坐标依次为左、上、前，单位 mm。工作区入口按项目审核流程执行，一次导出两个版本到独立目录。核对 [.blend](docs/EP3-2004.blend) 和材质流后同步到 [ep3-mesh.mjs](../../../src/js/simulation/vehicle-dynamics/ep3-mesh.mjs)。

实装车壳 **788 个三角面**，含车漆、顶板、窗框、玻璃、底板及内衬、格栅、牌照、红色徽标、前后灯、金属饰件、镜壳、镜面与可拆翼。实装顶点与导出位置最大误差小于 0.001 mm。车身与车窗测试覆盖轮心及轮胎接地、转向扫掠、降低 0/20/40 mm、对称灯位、正对和 35° 视线、边界闭合和车流玻璃。

- [四视叠图](checks/model-orthographic.png)中蓝色为实装模型，灰色为三门 Si 底图。查看[前](checks/model-front.png)、[侧](checks/model-side.png)、[后](checks/model-rear.png)、[俯](checks/model-top.png)。
- [照片与实装对照](checks/model-reference.png)按轮心、徽标与镜体估计偏航和俯仰，前斜 35.2° / 0.88°，后斜 141° / −1°。左右图使用同一构图比例。另见[四个斜视角](checks/model-oblique.png)和[移动光源](checks/model-light.png)。
- 底图、照片、Blender 工程和检查图片按仓库约定仅留本地，不随游戏打包。
