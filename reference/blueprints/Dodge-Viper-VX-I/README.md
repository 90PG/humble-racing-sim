# Dodge Viper (VX I) · GTS Launch Edition

`vipervx` · 2013 美规 · 双门双座硬顶 · 8.4 L 自然吸气 V10 · 六速手动后驱

长机盖压低车头，座舱紧贴后轴。两道亮白条纹从前唇翻上机盖，越过双拱车顶，在上翘的尾缘收束，再从黑色尾灯带下方延伸到后杠。前轮后的侧进气口和后轮前的侧排气，是从侧面辨认这一代 Viper 的两个好线索。

[环视、实车叠图、四视图和转光对照](checks/model-compare.html) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/viper-mesh.mjs) · [Blender 场景](docs/Viper.blend) · [建模脚本](docs/model.py)

![游戏装配的前后斜视、正侧后视](checks/model-overview.png)

## 年款与原厂配置

车库归入 Dodge，搜索 `Viper`、`VX I`、`SRT Viper`、`蝰蛇` 均可找到。2013 年实际以 SRT 品牌发售。[厂方首发新闻稿](https://www.prnewswire.com/news-releases/srt-unveils-new-2013-viper-gts-launch-edition-model-in-monterey-166439916.html)和[配置表第 1、6 页](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2013_SRT_Viper_ViperGTS_FA.pdf#page=6)确认首发版采用 GTS Blue 和两道 Bright White 原厂喷涂条纹，配 Rattler 锻造轮毂。采用 GTS 的中央进气口和两只机盖排风口，未借用 ACR 宽翼和前铲。默认蓝色为屏幕近似值 `#104eb7`。换车漆时保留白色条纹，车顶条纹随顶板隐藏。

[克莱斯勒 2013 原厂规格表](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2013_SRT_Viper_ViperGTS_SP.pdf) · [本地原件](docs/2013_SRT_Viper_ViperGTS_SP.pdf)

| 项目 | 取值 | 依据 |
|---|---|---|
| 长 × 宽 × 高 | 4463 × 1941 × 1246 mm | 第 3 页，宽度不含镜壳 |
| 前悬 / 轴距 / 后悬 | 910 / 2510 / 1043 mm | 第 3 页轴距和总长，两端悬长按侧图分配 |
| 前后轮距 | 1598 / 1550 mm | 第 3 页，未用平均轮距布置车轮 |
| 前后胎规 | 295/30 R18 · 355/30 R19 | 第 4 页，标称直径 634.2 / 695.6 mm |
| 轮辋与制动盘 | 10.5J / 13J，前后均为 355 mm | 第 3、4 页，首发版带 StopTech 双片盘 |
| 质量 / 静态轴荷 | 1556 kg，前 49.6% | 第 3 页 GTS 的 1556.3 kg 取整，未另计套件质量 |
| 发动机 | 640 bhp（477 kW，约 649 PS）@ 6200 rpm，814 N·m @ 5000 rpm，6400 rpm 断油 | 第 1 页 |
| 变速箱 | 2.26 / 1.58 / 1.19 / 1.00 / 0.77 / 0.63，终传 3.55 | 第 2 页，后桥限滑 |

轮面按 [2013 SRT 原厂手册的 Wheels 图版](https://www.auto-brochures.com/makes/srt/SRT_US%20Viper_2013.pdf#page=27)第 1、4、5、8 款建模。A 为首发版 Rattler 抛光五辐，B 和 C 共用 Venom 分叉六辐，B 采用抛光正面和 Hyper Black 凹面，C 为全 Hyper Black。D 为哑黑 Sidewinder II，辐根有长孔，靠外圈才分叉。四款均为六孔，轮唇高度估算为 17 mm。B–D 取自同年车系选项。

改装胎规、声学管长、扭矩曲线中间点、转向、悬挂、重心、限滑强度、极速及空气动力系数均有仿真估值。仪表按[配置表第 3 页](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/specs/2013_SRT_Viper_ViperGTS_FA.pdf#page=3)采用中央 7000 rpm 转速表，车速量程换算为 360 km/h。

## 正投影核查

[The-Blueprints 24529](https://www.the-blueprints.com/vectordrawings/show/24529/dodge_srt_viper_gts_anniversary_edition/) · [原始图纸](source-24529.jpg) · [预览图原址](https://www.the-blueprints.com/modules/vectordrawings/preview/24529-mid.jpg)。图题标 2013 GTS Anniversary Edition，使用同代双门 GTS 的固定顶、前后围、玻璃、灯角和机盖开口。侧视每侧一个门把手、一处门洞，后侧窗下没有第二道门。俯视核对单侧门端和车顶起止位置。图中的黄色和轮辐样式不用于首发版。标注 4462 × 1940 × 1247 mm、轴距 2509 mm，各与原厂相差 1 mm，以原厂为准。

| 视角 | 裁切框（原图像素，右下不含） | 分图基准，单位 px | 初版 / 修后 |
|---|---|---|---|
| [正](front.png) | 374,42,532,146 | 中线 79，地面 100.5，车宽 142 | [初版](checks/overlay-before-front.png) / [修后](checks/overlay-after-front.png) |
| [后](rear.png) | 374,221,532,325 | 中线 79，地面 100.5，车宽 142 | [初版](checks/overlay-before-rear.png) / [修后](checks/overlay-after-rear.png) |
| [侧](side.png) | 12,42,363,146 | 轮心 75.5、260.5，地面 100.5 | [初版](checks/overlay-before-side.png) / [修后](checks/overlay-after-side.png) |
| [俯](top.png) | 12,190,363,351 | 前端 8，长 330，纵中线 y=80.5 | [初版](checks/overlay-before-top.png) / [修后](checks/overlay-after-top.png) |

原图只裁切，侧俯车头向左。侧视轴距与车长之比约 185/330 = 0.561，原厂 2510/4463 = 0.562。俯视按侧图前悬定位，轴间中点 x = 8 + 330 × 2165 / 4463。四张图分别等比缩放，未局部变形。叠图中的蓝线来自装配后的深度测试，含内部分色边界。

正后视都能看到同高接地点，两侧镜壳外缘位于 x=6、151，最宽车身位于 x=8、149，底部轮胎外缘约 x=9、148。按 90.5 px 高、142 px 宽换算约 1237 mm，低于实车约 9 mm。将后视分图水平翻转，仅作复核。在 158 px 宽的原分图中，以蓝通道小于 155 提取轮廓，忽略 x≥153 的尺寸线，比较 y=10 至 100 两侧最外像素。182 个偏差的中位数为 0 px，平均 0.30 px，最大 3 px 在 y=12 的车顶肩部。未发现前后近大远小或整体汇聚。受限于预览分辨率，每像素约 14 mm，灯罩和风挡拐角再由实车照片交叉核查。

**排除的透视疑图**　[Painting Valley](https://paintingvalley.com/dodge-viper-sketch) 的[四视草图](auxiliary/source-sketch.jpg)（[原址](https://paintingvalley.com/sketches/dodge-viper-sketch-37.jpg)）正后车宽同为约 222 px，车高分别约 150 和 140 px。正视前轮、镜壳与后视外轮廓无法同时吻合，保留在 auxiliary，未用于标定、灯角取点或验收。

## 实车与相机

[Autoevolution 图组](https://s1.cdn.autoevolution.com/images/news/gallery/2013-dodge-srt-viper-gts-launch-edition-makes-people-crazy-during-online-auction_1.jpg)中的同一辆美规蓝白首发版。下表编号对应原始 URL 末尾的序号，含左右侧、前后斜视和灯组近照。全车照片逐张核对单门开口、侧排气、双条纹及五辐轮。没有垂直正俯照片，俯视依赖线稿和两侧高位透视。

| 照片 | 用途 |
|---|---|
| 1 [左前](photos/front-left.jpg)、4 [右前](photos/front-right.jpg) | 灯眉尖角、机盖与翼子板的高差、前杠进气道 |
| 2 [左侧](photos/side-left.jpg)、3 [右侧偏后](photos/side-right.jpg) | 轮心、门槛、侧窗尾角、门前开口、侧排气 |
| 5 [正面](photos/front.jpg)、6 [低位车头](photos/front-low.jpg) | 外灯罩、格栅分隔和双条纹，6 仅作细节复核 |
| 10 [左后](photos/rear-left.jpg)、11 [后面](photos/rear.jpg) | 尾灯包角、黑色尾板、后窗下角、扰流唇和后杠 |

[取点及拟合](docs/fit.py)以轮毂外侧中心、镜壳、玻璃和灯罩特征点为约束，按照片宽 1220 px 记录。大写为近侧，小写为对应另一侧。联合最小二乘估算七个透视机位和共享特征点，轮心与车长提供尺度。每张图只使用一个针孔投影。[机位参数](docs/cameras.json)依次为方位、仰角、滚转角、观察距离 mm、基准面像素/米及主参考点横纵坐标。相机不是实测标定，斜视远侧、低矮下唇和轮胎受畸变、悬挂高度及遮挡影响。

以相同机位比较已取样点到最近可见同类边界的距离。下表单位为 1220 px 图宽下的像素，属于拟合残差，不能外推为所有角度的尺寸精度。

| 特征 | 点数 | 初版平均 / 最大 | 修后平均 / 最大 |
|---|---:|---:|---:|
| 前灯 | 20 | 4.4 / 12.2 | 3.1 / 12.0 |
| 尾灯 | 15 | 2.3 / 7.1 | 2.0 / 3.5 |
| 玻璃 | 23 | 3.8 / 12.5 | 3.4 / 11.0 |

## 网格和复核

在独立 Blender 场景中用四个正交图像空物体定位。车身坐标以两轴中点为原点，X 为横向，Y 向上，Z 向前，前后轴 ±1255 mm。共边车壳用 BMesh 闭合，检查法线、相交和退化三角形。仅四块玻璃内部使用连续法线。每盏灯是一片连续单色灯面，灯罩周界与钣金或尾板共边。修后调整前灯共面性、后窗收角、镜座、机盖开口、进气道和扩散器。双白带是车身本身的面，机盖和车顶每条约 240 mm，中间约 100 mm 蓝色间隔，尾部按实车适当加宽。格栅网孔、灯芯、车标、牌照和排气镀铬边作了简化。

实装原厂车身 **500 个三角面**，含车漆 186、黑色内衬及饰面 126、车顶 12、窗框 28、玻璃 44、镜壳 14、镜面 6、格栅中隔 2、车身白带 36、车顶白带 8、风口和排气 16、前灯 10、尾灯 12。车轮和驾驶员不计入。可选尾翼另计。正交环视每 15° 一幅，俯角 4°、24° 各 24 幅，另在前后斜视各切换三次主光。实测车库中英文搜索、原厂装配和手动驾驶。转向、降车身、轮组兼容、灯位、玻璃反光、尾翼支脚及涂装见项目车辆测试。

新车型按项目审批流程运行工作区脚本。以下路径相对仓库根目录。先独立导出核对，再同步 viper-mesh.mjs 至 src/js/simulation/vehicle-dynamics。参考媒体、场景和对照图仅保存在本机，遵守 reference/.gitignore，不随游戏分发。

```sh
V=reference/blueprints/Dodge-Viper-VX-I
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$V/docs/model.py" -- /tmp/viper-export
python3 -B "$V/docs/fit.py"
node "$V/docs/render.mjs" /tmp/viper-current
python3 -B "$V/docs/checks.py" /tmp/viper-first /tmp/viper-current
```

渲染脚本需要 Chrome 和可由 Node 解析的 Playwright，取点和对照脚本需要 NumPy、SciPy、Pillow。初版与修后使用同一份 cameras.json。新一轮修改前先运行一次 render.mjs，将输出存到 /tmp/viper-first，供改后对照。
