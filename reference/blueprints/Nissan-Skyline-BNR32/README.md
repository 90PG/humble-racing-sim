# Nissan Skyline GT-R BNR32（1989）

游戏编号 `r32`，1989 年首发日规标准版，双门四驱。[CarSensor 市售配置](https://www.carsensor.net/catalog/nissan/skyline_gt-r/F001/M001G001/) · [Goo-net 齿比与发动机参数](https://www.goo-net.com/catalog/NISSAN/SKYLINE/1501472/)。[日产原厂资料](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/skyline_gt-r_1989.html)给出的整备质量为 1430 kg。RB26DETT 直列六缸双涡轮，五速手动，280 PS / 6800 rpm，353 N·m / 4400 rpm。前后均为 225/50 R16、8J 五辐轮圈。

长宽高 4545 × 1755 × 1340 mm，轴距 2615 mm，前后轮距 1480 / 1480 mm。按侧视图估计前后悬为 947.5 / 982.5 mm。

## 1989 年标准版取形

[日产馆藏 210 号车](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/skyline_gt-r_1989.html) · [原厂 2400 × 1800 照片](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/img/modelDetail/210/high.jpg) · [实装同机位对照](checks/model-1989-front.png)

以首发标准版为基准，保留[两道车身色横条和三道水平格栅开口](checks/model-grille.png)、前杠中部完整的车漆面、左右风道横隔、中央牌照和原厂低翼。前牌照简化为 330 × 165 mm 素面，支架斜度由照片估计。前灯外角沿完整灯罩外缘收口，依游戏规范不画琥珀色分区。相同车身的其他 BNR32 资料可辅助核对车顶、车窗开口、腰线和轮拱，包围、灯具、尾翼和轮组按对应年款另核。

原厂照片按两轮心、接地点和整车外沿配准，估计水平角 42.84°、俯角 3.02°、滚转 0.34°，距离约 13.08 m。该机位只用于前斜视复核，车尾以同期目录照片辅助判断。

## 本地建模资料

[CAD素材.com 的 BNR32 四视图](https://cad-freed-rawingsamples.com/skyline/) · [DXF 压缩包](https://cad-freed-rawingsamples.com/wp-content/uploads/2023/03/skyline-dxf.zip) · [正](front.png) · [侧](side.png) · [后](rear.png) · [俯](top.png)

[取图脚本](docs/cad.py)用 ezdxf 和 Pillow 读取本地 auxiliary/skyline-dxf.zip 中的 BNR32-1 至 BNR32-4，依次为正、侧、俯、后。四图各轴等比 0.5 px/mm，原点和比例见[标定坐标](docs/stations.json)。侧视只有一扇长门和一只把手，俯视车头向左。CAD 侧面前后轮心距车头约 949 / 3567 mm，轴距约 2618 mm，和原厂值相差 3 mm。按原厂轴距和 947.5 mm 前悬将轴间中点放在距车头 2255 mm 处，保留原图比例。正后图以车宽 1755 mm 和地面定标，镜体不计入车宽。四视图均为同一套 BNR32 图块，未借用其他代际。

这套线稿没有标明具体年款。线稿的单大尾管和玻璃分隔不用于游戏造型。保留游戏原厂左侧双尾管，按项目规范简化灯罩和车窗。旧 [Outlines 7169](https://getoutlines.com/blueprints/7169/1989-nissan-skyline-gt-r-r32-coupe-blueprints) 的 371 px 侧图只留作历史对照。[Outlines 27498](https://getoutlines.com/blueprints/27498/1989-nissan-skyline-r32-gt-r-tag-blueprints) 虽有 3551 px 宽，缺俯视且轮圈、排气与原厂照片有差异，放在 auxiliary 下，不用于截面定标。参考图和 CAD 包仅供本地检查。

CarSensor 当期车型目录图用于核对外形和仪表布局，照片未单独标明选装件。[前斜](photos/front-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F001_M001_1_L.jpg)） · [后斜](photos/rear-three-quarter.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F001_M001_2_L.jpg)） · [座舱](photos/cockpit.jpg)（[原图](https://ccsrpcma.carsensor.net/CSphoto/cat/NI/S054/NI_S054_F001_M001_3_L.jpg)）。参考媒体仅供本地检查。

## 模型与验收

[Blender 主脚本](docs/model.py) · [BNR32 车壳](docs/bnr32.py) · [独立场景](docs/BNR32.blend) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/r32-mesh.mjs) · [DXF 截面](docs/profile.json)

精细档。Blender 车身 1082 个三角面，计入原厂翼，不含尾管和车轮。车漆 622、轮拱内衬及底板等 134、车顶 36、玻璃 32、窗框 36、灯罩 62、前唇、进气口及牌照区 64、前牌照 2、镜壳及镜面 16、尾翼 78。后杠切孔增加 32 面，管壁、内衬及管腔增加 184 面。原厂实装 1298 面，拆翼后 1220 面。轮组与驾驶员另计。装配顶点最大误差小于 0.001 mm。

侧面按长门下缘、侧裙回折、腰线、后翼子板外扩和轮眉分别放样。侧窗每侧一片，前灯白、四圆尾灯红。前后风挡中心与两侧分开取点。前挡下方留浅槽，后窗收至厢盖。俯视中线前后风挡上下边约为 Z = 214 / 820 和 −979 / −1655 mm，半宽 350 mm 处分别为 193 / 801 和 −949 / −1620 mm。车顶最高点 1340 mm。轮拱顶为降低车身 40 mm 和满舵保留间隙，原厂轮距和轮径不变。

### 风挡与侧窗

[同机位对照，左为修前、右为修后](checks/model-windows-comparison.png)。原先前挡外沿一直延伸到 A 柱脚，窗框有一片三角面朝下。侧玻璃和车顶侧缘各自收窄，窗框在上沿出现斜向折痕。现在前后风挡各自止于 A 柱、C 柱内缘，保留中线弧度。侧窗和窗框沿同一平面从窗台向内倾斜，每升高 100 mm 收进 55 mm。

侧视图在 Z = 110、−70、−680 mm 处的侧窗上缘约为 1216、1253、1260 mm。下缘避开后视镜，从前角的 926 mm 升至后角的 940 mm，给窗台保留车身色边框。[实装测试](../../../tests/vehicle-windows.test.mjs)在离地 1000、1100、1230 mm 处从前后两侧检查玻璃与车柱分界，向内外各探测 12 mm，以避开折线取点误差。另在两侧各取两处比较侧窗和上窗框的面法线。

### 灯罩与减面

[修改前](checks/model-lamps-before.png) · [修改后](checks/model-lamps.png)。按 CAD 的灯罩外缘取点。前灯内角半宽 309 mm，灯眉高 685 mm，外侧半宽 816 mm，包角最靠后处 Z = 1859 mm。线稿约为 1838 mm，尚有约 21 mm 的纵向差异。尾灯各侧圆心半宽 445 / 679 mm、离地 722 mm，半径 77 mm。尾灯面从 Z = −2236 收至 −2170 mm。灯罩沿保险杠折边分面，灯面与车漆共享边界，去掉原先灯下的覆盖面。灯内不加描边或分色，转向闪烁单独控制。

内侧采用矩形封板，底板跨中线连接。门板和侧裙省去同一平面内的中间截面，前唇直接分配材质。

### 后翼子板与后杠

[同机位局部对照，左为修前、右为修后](checks/model-rear-quarter-comparison.png)。原 940 面车身的后轮拱上方出现朝下的三角面，侧视外缘没有反映这处凹折。返修后将折线从门把手后方连续引至尾灯外角。轮眉上方在 740 和 816 mm 处分层，后轮拱后侧切线 Z = −1652.5 mm 之后逐渐收窄，后杠下段再向内收。后轮拱上半圈从 8 段改为 12 段，侧裙在开口前缘逐层收口。两侧共增加 30 个漆面和 14 个内衬三角面。保留硬边，按实装三角面法线检查肩部朝向。车宽由各纵向站点的最外侧漆面计算。

### 1989 年标准版原厂翼

[同机位局部对照](checks/model-wing-comparison.png)左为旧直板翼，右为本次车翼。按俯视和侧视取翼板前后缘，正后视定内撑，端部外形参考日产馆藏前斜照及同期后斜照。翼板在中线处从 Z = −1995 延伸至 −2181 mm，后缘上翘，最高 1086 mm。两端向下收成斜支座，底脚向前伸到 Z = −1798 mm。最外侧半宽约 689 mm，原直板为 754 mm。内撑半宽位置 547 至 580 mm。底脚埋入厢盖的深度和翼板底部折面按遮挡关系估计。

整翼随原厂配件拆装。翼板、翼端和两只支座连续放样，另有两根闭合内撑。[减面前后](checks/model-wing-reduction.png)左侧为 118 面，右侧为 78 面。翼板由七点截面改为五点截面，上翘折线收在翼端，支座底脚保留四角，内撑改为三棱柱。每条边均有反向共边，中央保留通孔。拆翼后厢盖完整。

### 实装复核

[四视叠图](checks/model-overlay.png) · [修前同图](checks/model-overlay-before.png) · [左右斜视](checks/model-quarters.png) · [实车对照](checks/model-photos.png) · [修前同机位](checks/model-photos-before.png) · [灯组](checks/model-lamps.png) · [四向光照](checks/model-light.png)

蓝线为实装，橙线为 CAD。沿 Z 从 −2250 至 2250 mm 每隔 50 mm 测量侧视上缘和左右半宽。91 个截面中，上缘最大绝对误差 17.4 mm，半宽最大绝对误差 16.3 mm。镜体覆盖的 Z = 350、400、450 mm 三处按相邻门板估算半宽 857、856、855 mm。下沿单独测漆面，避开车轮、底盘和排气。下表单位为 mm。

| Z | 1920 | 720 | 83 | −491 | −1830 | −1958 | −2086 | −2149 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| CAD | 167 | 210 | 219 | 224 | 218 | 228 | 274 | 295 |
| 实装 | 166 | 199.9 | 215 | 221.1 | 221.1 | 231.7 | 282.0 | 293 |

[回归测试](../../../tests/vehicle-dimensions.test.mjs)对以上截面采用本车 20 mm 容差，约为车宽的 1.1%，用于限制折面逼近曲线的偏差。它不代表整张线稿逐像素重合。正后图另核尺寸和灯位，前后灯均检查正对及 35° 斜向遮挡。实车照片的水平角估计为 63° / 114°，俯角 4°，距目标约 14 / 13 m，按轮心、车顶及车身端点配准。缺少正俯实拍，车顶俯视以 CAD 为准。

复核时先用 [装配脚本](../Toyota-GR86/docs/assembly.mjs)输出 r32.json，再给[投影检查](docs/checks.py)传入该目录和 r32。更新车壳后需按[排气装配流程](../exhausts.md)重新切孔。

## 市售车加速标定

[《Car Graphic》路试（Shinoda Automobile 转述的长期测试）](https://www.shinodaautomobile.com/Details/49y37bvh6hkm7yqeqpg8e5gvnq)记录的 0–100 km/h 为 4.9 秒，静止起步 400 米为 13.2 秒。R32 与 R34 的数据来自不同场次。标定保留目录中的质量、齿比和发动机峰值，按[日产手册](../../gt-r-powertrains.md)读取扭矩曲线，按 NISMO 原厂飞轮资料取与 R33 相同的发动机侧等效惯量，固定起步与换挡参数，再按两项成绩拟合传动系数。

游戏内用原厂配置、干燥柏油、最佳胎温和驾驶辅助，从静止全油门起步。[物理基线](../../physics-baseline.json)中 0–100 km/h 为 4.90 秒，80–120 km/h 连续加速为 3.29 秒。[直线回归测试](../../../tests/skyline-gtr.test.mjs)中 400 米用时 13.23 秒，按[分挡升挡点](../../gt-r-powertrains.md#各挡升挡点)跑完[四分之一英里](../../gt-r-powertrains.md#实测对照)用时 13.29 秒。

[返回车型索引](../README.md)
