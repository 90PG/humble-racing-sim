# Mazda MX-5 NA8C 1.8 Spec V

游戏编号 `na8`，沿用旧存档键。以 [1993 年 9 月日规 V Special 五速手动版](https://gazoo.com/catalog/maker/EUNOS/EUNOS_ROADSTER/198909/3000135/)为原型。游戏按 Spec V 显示，默认赛车绿、棕色座椅和后桥 LSD。加速 / 收油锁止比例 21% / 10% 为仿真标定，预紧为零。另一款为 [NA6CE 1.6 标准版](../Mazda-MX-5-NA6CE/)。

| 项目 | NA6CE | NA8C |
| --- | --- | --- |
| 日规目录全长（mm） | 3970 | 3955 |
| 游戏车长 × 车宽 × 风挡顶高（mm） | 3955 × 1675 × 1207 | 3955 × 1675 × 1207 |
| 模型前 / 后悬（mm） | 819 / 871 | 819 / 871 |
| 轴距与前 / 后轮距（mm） | 2265，1405 / 1420 | 2265，1405 / 1420 |
| 轮胎与轮辋 | 185/60 R14，5.5J | 185/60 R14，6J |
| 发动机和质量 | B6-ZE，120 PS，940 kg | BP-ZE，130 PS，990 kg |
| 终传与游戏默认后桥 | 4.300，开放式 | 4.100，LSD |

## 目录全长与共用外壳

[马自达 MX-5 30 周年资料第 46 页](https://www.automobiles-japonaises.com/Mazda/MX-5/References/2019_Mazda_MX-5_30th_PressKit.pdf#page=46)列出的两个全长相差 15 mm。[1989 年 NA6CE](docs/NA6CE-catalog-17.png)和[1993 年 NA8C](docs/NA8C-catalog-14.png)的日规尺寸图都标注了轴距，未分别标注前后悬。现有资料无法把这 15 mm 定位在后杠或后翼子板上。

[日规后杠 NAY1-50-220A](https://store.shopping.yahoo.co.jp/maruhamotors-store/maz09042183.html)列出两款车的适用车架号。[左后翼子板 NAY1-71-400B](https://www.nengun.com/oem/mazda/nay1-71-400b)的适用记录也跨两款车型，覆盖部分年份。共用维修件支持共用外形，不能据此断定所有年款的内部结构完全相同。游戏按共用四视图和[马自达技报的初代数据](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/en/pdf/innovation/monozukuri/technology/tech-review/2015/2015_no018.pdf#page=4)，统一用 3955 mm 作为车壳和碰撞长度。

[同色同机位对照](checks/model-na-shared.png) · [后轮拱修正前后](checks/model-na-shared-corners.png)

两车用同一套前后围、车侧和灯位数据。[车壳测试](../../../tests/na-body.test.mjs)逐件比对顶点及其世界变换。隐藏车轮和内饰后，蓝车前斜 19.23° 和后斜 35° 两个机位下的车壳轮廓逐像素重合。与实车的偏差另见[低机位测量](#低机位的前杠和后轮拱)。

## 同机位复核

[修正前后](checks/model-na-same.png) · [四视图与蓝图](checks/model-na-drawings.png) · [NA8 日规目录](checks/model-na-catalog.png) · [同车开合篷](checks/model-na-original.png) · [局部放大](checks/model-na-details.png) · [装配模型](checks/model-na-model.png) · [固定车轮试移车身](checks/model-na-ride.png) · [只按车身取点估计高低](checks/model-na-bodyfit.png) · [偏差增大的视角](checks/model-na-exceptions.png) · [21 个机位及内嵌原图](docs/NA-cameras.blend) · [收篷与装顶演示](checks/model-na-motion.mp4)

[1989 年 NA6 日规目录第 17 页](https://atelier-nii.com/cars/rs_catalog/jp/1989_09jp_Roadster_brochure.pdf#page=17)和[1993 年 NA8 日规目录第 14 页](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=14)都标注全高 1235 mm。按轮心距 234、171 px 对应相同的 2265 mm 轴距，侧视画线的风挡顶高分别约为 1190 和 1205 mm，1995 年线稿约 1150 mm。日规图的 1 px 相当于约 10 或 13 mm。前后视按不含镜的车宽、俯视按各自的车长另行定标，均维持原图宽高比。

实车沿用原 14 个机位，补充 7 个日规 NA8 视角。先以同侧轮圈椭圆、轴距和轮距拟合透视，必要时用远侧车轮、牌照水平位置或前后端辅助。前后模型共用相机、转向和裁框。正前和正后照缺少同侧前后轮，只看形状。按车身、风挡、顶篷的顺序检查，车高没有参与相机拟合。敞篷风挡外框、合软顶、DHT 的模型最高点分别为 **1207、1227、1230 mm**。

| 检查项 | 样本 | 修正前平均偏差（px） | 修正后平均偏差（px） |
| --- | ---: | ---: | ---: |
| 车身标记点 | 61 | 12.46 | 7.57 |
| 开篷风挡最高点 | 10 | 14.27 | 4.94 |
| 软顶或硬顶最高点 | 9 | 5.94 | 5.07 |

上表的修正前取最初未校准的整车，按各底图原始像素计算。车身取门把手、侧灯、前后反光片和尾管口的三维包围盒中心投影到手工标记的距离，排除车牌和重复的开合篷点。最高点取纵向绝对偏差。照片分辨率和机位不同，均值仅用于同组修前修后比较。回归测试中的目录截面容差约 1.6 px，实车上沿按图像分辨率、装订缝及车身共同偏差取 4 至 12 px。

- [1990 年美规红车侧视](https://atelier-nii.com/cars/rs_catalog/us/1990us_Miata_brochure.pdf#page=2)的风挡顶框从偏低 27.2 px 减至偏低 4.6 px。[第 9 页的两种车顶](https://atelier-nii.com/cars/rs_catalog/us/1990us_Miata_brochure.pdf#page=9)中，DHT 仍偏高 9.9 px，软顶偏高 5.8 px。
- [1990 年 V Special 开合篷前后照](https://web.motormagazine.co.jp/_ct/17135208)用轮圈中心配准，同车合篷升高约 6.8 和 8.7 px，模型对应 4.9 和 9.4 px。开篷时车身标记与风挡一起偏低。试将簧上部分上移 30 mm，固定相机和轮心，风挡偏差从 8.7、9.3 px 变为反向 1.4、0.6 px。其它照片不支持统一抬高。载荷、悬挂、车胎和拍摄误差均可能影响结果，试算不改行驶参数。
- 1993 年日规目录的 [Type II 前斜](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=5)、[后斜](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=10)和[红车 DHT 后斜](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=4)用来交叉检查，最高点分别偏高约 1.7、2.1、0.5 px。[多车合影](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=13)中绿色开篷车误差减小，银车增至约 11 px。

### 车身和顶篷是否一起偏移

[车身取点对照](checks/model-na-bodyfit.png)固定车轮和相机，按各标记到相机的距离，分别求出使投影纵坐标与实车重合所需的车身竖向位移，取中位数。取点不含车牌、风挡和顶篷。以下只用修正后的模型。19 张可测照片的上沿平均绝对偏差从标准状态的 5.00 px 降到逐图试移后的 2.58 px，后者只表示对车高的敏感程度。

| 实车 | 标记数 | 车身估计位移（mm） | 上沿原偏差（px） | 试移后（px） |
| --- | ---: | ---: | ---: | ---: |
| NA6 V Special 前斜开篷 | 4 | +27.5 | 低 8.7 | 高 0.6 |
| NA6 V Special 后斜开篷 | 5 | +22.9 | 低 9.3 | 低 1.7 |
| NA6 红色 DHT 正侧 | 3 | −27.5 | 高 9.9 | 低 0.2 |
| NA8 银色开篷后斜 | 4 | −4.3 | 高 11.0 | 高 9.3 |

同一辆 V Special 的两组照片支持相近的上移量。银车逐个去掉一个标记时，剩下三个点给出的位移在 −7.5 至 −1.1 mm 之间，即使按这个范围下移，风挡仍偏高约 8 至 11 px。只看风挡把整车降低 30 mm 会拉大其它部位的偏差。位移受相机和标记误差影响，不能解释为实车弹簧下沉量。

### 前后转角复核

下表记录上一次前后转角修正。四张实车照片取五处局部。以完成风挡和车篷校准的上一版为起点，固定轮圈、透视、相机横滚、转向、裁切及当时的车身高度。第三、四处取自 1993 年日规目录第 10 页的同一辆 Type II。高度补偿只用于重现原来的叠图，游戏沿用标准悬挂。

[前翼子板、翻灯与前杠](checks/model-na-corners-front.png) · [后翼子板、尾灯与后杠](checks/model-na-corners-rear.png) · [车身渲染对照](checks/model-na-shell.png) · [整车及车顶](checks/model-na-assembled.png)

| 车型与部位 | 车身补偿（mm） | 外缘点数 | 调整前（px） | 调整后（px） |
| --- | ---: | ---: | ---: | ---: |
| NA6CE 翻灯与前杠 | 0 | 31 | 7.00 | 3.46 |
| NA8C 后翼子板与尾灯 | −4.34 | 33 | 17.13 | 6.13 |
| NA8C 行李厢盖与后杠 | −8.45 | 27 | 10.66 | 3.58 |
| NA8C 前翼子板 | −8.45 | 17 | 8.45 | 5.41 |
| NA6CE 尾灯与下沿 | +22.94 | 29 | 6.97 | 4.60 |
| 全部 | — | 137 | 10.34 | 4.61 |

在原图上手工标出车身边缘，计算每个点到装配后车身前段或后段投影外缘的最近距离。同一个接点只计一次，表中为按点平均的原图像素距离，不含轮胎、灯具和进气口。各组取点参与了校准。银车左侧灯角和行李厢盖仍略靠外，最大偏差约 14 px。另在这几张照片的另一端和红色 DHT 前后角取 94 点，均值从约 11.2 降至 7.3 px。

前舱按俯视图两侧轮廓的均值校正转角。两块翻灯盖沿实际盖板平面保留 5 mm 暗缝，收灯后四角与开口接合。后围把行李厢盖中央平面延伸至灯座上方，外侧向翼子板下倾，三条肩面在轮拱后端与车尾共用截面。后杠两端向上收，保留右侧单出排气的凹槽。软顶后缘两处随车身上移 1.5 和 2.5 mm，DHT 和前挡保持原位。

## 1500 面档

[前次原厂配色四视图](checks/model-fine-na8c-views.png) · [修改前后叠图](checks/model-fine-na8c-overlay.png) · [四车转光检查](../Mazda-MX-5-NB1/checks/model-fine-orbit.mp4) · [装配分项](../../../tools/na-nb-soft-top.md#车壳和可拆硬顶)

原厂开篷 **1496 面**，其中折叠软顶 30 面。移除顶篷组件后为 1466 面，单独统计主车壳为 752 面。全表按三角形计，轮组和驾驶员另计。

[前翼子板和前杠修正](checks/model-na-front.png) · [原厂车照片对照](checks/model-na-factory.png) · [同机位转光对照](checks/model-na-wing.mp4)

[机盖初稿与修正](../Mazda-MX-5-NB1/checks/model-fine-bonnet.png) · [整车前后对比](../Mazda-MX-5-NB1/checks/model-fine-body.png) · [尾灯转角](../Mazda-MX-5-NB1/checks/model-fine-corners.png) · [后杠与牌照槽](../Mazda-MX-5-NB1/checks/model-fine-rear.png)

[1993 年日规目录第 14 页](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=14)（[本地尺寸图](docs/NA8C-catalog-14.png)）用于核对车宽、轴距和后围相对位置。对照[马自达机盖生产记录](https://www.mazda.co.jp/owner_support/classicmazda/story/2/2/)的[漆面反光](photos/bonnet-na-mazda.jpg)和[冲压件](photos/bonnet-press-na-mazda.jpg)，机盖中央保留宽浅的椭圆压型。轴间中点向前 670 mm 处起，在 1359 mm 处收平。前轴处中心比横向 220 mm 处高 5.5 mm，两侧横坡为 1∶24。这些是参照照片和游戏光照确定的建模值。

[1993 年 NA8C V Special Type II](https://www.jdmbuysell.com/ad/garage-r-1993-mazda-roadster-309536/)的[前](photos/front-1993-v-special-ii.jpg)、[侧](photos/side-1993-v-special-ii.jpg)、[后](photos/rear-1993-v-special-ii.jpg)视角用于核对翻灯盖、示宽灯和灯座曲线。该车的前唇、轮圈和排气均不作原厂造型依据。用 [Motor Magazine 的 NA6 V Special](https://web.motormagazine.co.jp/_ct/17135208) 核对[门把手、镜座](photos/front-left-na6-v-special.jpg)与[后翼子板](photos/rear-right-na6-v-special.jpg)的衔接。两代照片与游戏机位对照见[正面和前斜](../Mazda-MX-5-NB1/checks/model-fine-photo-front.png)、[侧面](../Mazda-MX-5-NB1/checks/model-fine-photo-side.png)、[背面和后斜](../Mazda-MX-5-NB1/checks/model-fine-photo-back.png)。

[后围与车门配件场景](docs/NA8C-body.blend)由[共用脚本](docs/roadster.py)和[折面求交工具](docs/roadster_panels.py)生成。牌照槽上缘约 386 mm 宽，牌照中心高 635 mm，槽底比旁边的灯座内收约 51 mm。灯座和后杠各自沿俯视轮廓绕回同一侧板。

## 图源与标定

[1995 年同代双门开篷图](https://getoutlines.com/blueprints/3201/1995-mazda-mx-5-miata-cabriolet-blueprints) · [原图](source-na-1995.gif) · [正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

原图 843 × 441 px。分图沿用已有裁切，侧视和俯视车头均向左。每侧一个独立门洞和一只门把手。侧视前轮中心约 x=121，后轮约 x=442，地面 y=172，轴距约 321 px。图上轴距 / 车长约 0.577，NA8C 目录为 0.573。正、后视以约 236 px 的车壳宽度定标，分别对齐中线 x=131、139 和地面 y=169、183。两图风挡高度约为 164、166 px，保留线稿误差。俯视以约 556 px 对应 3955 mm，纵向基准取前后悬推算的轴间中点。两款均以风挡外框为开篷高度基准，目录整车高为 1235 mm。

## 车尾和排气

[旧版后杠和轮拱对照](../Mazda-MX-5-NB1/checks/model-tail.png) · [排气口近照](../Mazda-MX-5-NB1/checks/model-exhaust.png) · [篷脚接缝](../Mazda-MX-5-NB1/checks/model-sill.png) · [分项计数和图源](../../../tools/na-nb-soft-top.md#车尾与排气)

NA6CE、NA8C 共用右侧单出尾管。按[后视图](rear.png)估计外径 64 mm，中心在车身中线右侧 505 mm、离地 267 mm。厢盖后缘沿三条肩面转过灯角，每条分五段接到侧板。后杠下端在尾管上方留弧形开口。管口内缩 3 mm，金属件共 44 个三角面。

[旧版尾角对照](../Mazda-MX-5-NB1/checks/model-corners.png) · [收篷对照](../Mazda-MX-5-NB1/checks/model-fold.png) · [各顶篷状态的实装面数](../../../tools/na-nb-soft-top.md#车壳和可拆硬顶)

## 闭篷玻璃

[NA8C 玻璃校准场景](docs/NA8C-glazing.blend)含软顶与硬顶各自的侧视、后视参考相机。

[后窗正视](../Mazda-MX-5-NB1/checks/model-glazing-rear.png) · [两代车顶](../Mazda-MX-5-NB1/checks/model-glazing.png) · [实车和线稿叠图](../Mazda-MX-5-NB1/checks/model-glazing-traces.png) · [开合动画](../Mazda-MX-5-NB1/checks/model-glazing-motion.mp4) · [测量方法与图源](../../../tools/na-nb-soft-top.md#闭篷玻璃)

NA6 和 NA8 的软顶用拉链式透明软窗。按[原厂目录同页侧照](https://atelier-nii.com/cars/rs_catalog/us/1990us_Miata_brochure.pdf#page=9)核对门窗上沿和硬顶后柱，换顶时门玻璃保持原位。浅棕色软顶参考 [V Special Type II](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=10)。可在车库独立改成黑色。共用硬顶默认随当前车漆变化。

## 风挡与固定三角窗

[早期风挡四视图](checks/model-windscreen.png) · [原厂四视图与蓝图叠合](checks/model-na-drawings.png) · [风挡 Blender 场景](docs/NA-windscreen.blend) · [两代风挡建模脚本](docs/windscreens.py)

以侧视轮心中点 x=281.5、地面 y=172 定位。前风挡上框最高处距地约 163 px，折合 1150 mm。正、后视分别约为 1164 和 1178 mm，三个投影因原图线宽和视图差异不能精确重合。结合两份日规目录、同车开合篷照和实车侧照，NA6CE、NA8C 的开篷外框共取 1207 mm。俯视轴间中点为 (284.35, 133)，车身中线上玻璃前后边界约在 x=193 和 x=267。玻璃下沿比顶沿更向前弯。A 柱有独立后缘，柱后保留固定三角窗和通向车门的细框。

模型用车漆和深色内衬封闭窗框截面，只有玻璃使用连续法线。车门内沿经过中间截面，座舱一直敞开至仪表台。机盖和前翼子板在前轴截面共用离地 804 mm 的接点。仪表台内衬沿玻璃底缘抬高 4 mm，遮住原先穿过玻璃的漆边。

在项目根目录运行 `python3 tools/blender-bg.py -t 2 --python-exit-code 1 -P reference/blueprints/Mazda-MX-5-NA8C/docs/windscreens.py`。脚本使用本地 NA8C 和 NB1 的四视图分别保存场景，检查窗框闭合、法线和相交情况后生成 `src/js/simulation/vehicle-dynamics/mx5-windscreens.mjs`。两代的主玻璃和顶框在 Blender 里共用局部坐标，NB 的安装点比 NA 高 33 mm、靠后 42 mm。游戏装配时[读取导出网格](../../../src/js/simulation/vehicle-dynamics/car-shapes/early-roadster-glass.mjs)，保留各代的前围和三角窗。A 柱下角的封边沿前围先转折，避开内侧回边。运行 `node --test tests/na-body.test.mjs` 可复核两代轮廓、接缝和窗框自相交。

## 升灯造型

图纸是收灯状态。升灯后圆灯中心距、黑色灯座和盖板外伸量由以下照片估算，照片只用于比例和遮挡检查。

- [1990 年原车正面](photos/raised-front-1990.jpg)（[Car and Driver](https://www.caranddriver.com/news/a60872816/1990-mazda-miata-bring-a-trailer-auction/)）与[原厂修复车前视](photos/raised-front-factory-restoration.jpg)（[Road & Track](https://www.roadandtrack.com/reviews/a64451037/mazda-miata-na-classic-factory-restored-drive/)）。第一张按 540 px 宽预览，两灯中心距约 213 px，车宽约 338 px。结合[蓝车低角度升灯照](photos/raised-blue-user.png)，模型取中心距 984 mm，约为车宽的 59%，圆灯直径 168 mm，中心离地 733 mm。这里量的是模型灯面，实车照片中的灯比轮拱靠近镜头。
- [开灯斜前方](photos/raised-three-quarter-1990.jpg)（[Cars & Bids](https://carsandbids.com/auctions/3y01AVdM/1990-mazda-mx-5-miata)）与[低角度侧前方](photos/raised-low-1990.jpg)（[Classic.com](https://www.classic.com/veh/1990-mazda-mx-5-miata-5-speed-jm1na3516l0143884-WjZw7NW/)）。盖板前沿从内向外降约 21 mm，略伸出黑色灯架。灯座侧板直接连到机盖。前杠示宽灯为横向折边平板，按保险杠各个车身折面裁分，每个面保持独立法线，贴合并固定在车身上。夜间照明中心仍取圆灯。
- [同代收灯斜前方](photos/front-three-quarter.jpg)（原项目资料，原始网址待核）与[车尾](photos/rear-three-quarter.jpg)（[Carsensor](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F001_M005_2_L.jpg)）用于检查进气口、舱盖和尾灯。

## 翻灯控制与动画

[翻灯五个行程位置](checks/model-na-low-stroke.png) · [前次动画预览](checks/model-popups.mp4)。两车都以盖板后铰线（离地约 728.3 mm，轴间中点前 1430 mm）为轴。盖板、黑色灯壳和圆灯同步旋转约 46.5°，收起时盖板贴合机盖。示宽灯和固定灯槽不随灯架运动。全行程 0.46 秒，最后 20% 行程渐亮近光，反向运动时先灭灯。

白天收起，黄昏自动升起，清晨自动收回。驾驶时按 `L` 或点工具栏「翻灯」切换，再按或到下一个晨昏转换时恢复自动。选车图固定升灯。回放记录灯架行程，路上车流独立按日照控制。

## 模型与复核

[旧版侧面对照](../Mazda-MX-5-NB1/checks/model-flanks.png) · [转动光源与视角](../Mazda-MX-5-NB1/checks/model-flanks.mp4) · [四视图叠合](../Mazda-MX-5-NB1/checks/model-flanks-views.png)

### 低机位的前杠和后轮拱

[翻灯下方的前杠](checks/model-na-low-nose.png) · [后轮拱与车肩](checks/model-na-low-arch.png) · [近侧灯角](checks/model-na-low-nose-near.png) · [NA6CE 整车叠图](checks/model-na-low-na6-full.png) · [NA8C 整车叠图](checks/model-na-low-na8-full.png)

[NA6CE 四视叠图](checks/model-na-low-na6-views.png) · [NA8C 四视叠图](checks/model-na-low-na8-views.png) · [正视、后视及斜向 35°](checks/model-na-low-angles.png) · [转光比较](checks/model-na-low-lights.png) · [日规 V Special 前后斜照](checks/model-na-low-jdm.png)

[蓝色升灯实车](photos/raised-blue-user.png)的年款和市场未核实。以 `2d0779b` 为修改前版本，两车都沿用照片的同一组相机参数、裁框和前轮转角，车身没有额外升降。沿照片的水平扫描线取车漆外沿，排除轮胎、反光片和灯罩。前部每隔 10 px 取第 530 至 660 行及 680 至 820 行，避开前杠接缝。后部取第 460 至 690 行。表中偏差是 1920 × 1080 原图里水平方向的绝对距离，取点和相机都有估计误差。

| 部位 | 取点数 | 修改前平均（px） | 修改后平均（px） | 修改后最大（px） |
| --- | ---: | ---: | ---: | ---: |
| NA6CE、NA8C 远侧前翼子板与前杠 | 29 | 28.42 | 3.98 | 14.06 |
| NA6CE 后翼子板 | 24 | 13.19 | 5.50 | 14.34 |
| NA8C 后翼子板 | 24 | 11.48 | 5.50 | 14.34 |
| NA6CE 后轮拱开口 | 12 | 5.06 | 4.01 | 6.52 |
| NA8C 后轮拱开口 | 12 | 4.55 | 4.01 | 6.52 |

后轮拱开口单独量，沿第 570、580、590、615、635、650 行分别取轮口前后缘与车漆的交点。两车的拱顶投影都在第 563 行。开口后缘在灯座下沿的高度折回后杠，与内衬共用边界。

远侧圆灯外框中心从约 (375, 511) 移到 (393, 503)。灯盖、灯桶、圆灯和固定灯槽随之调整，示宽灯保留原来的单色大面。前杠折线下方逐层向车底收进。后翼子板上部在轮拱后方向厢盖收窄，最宽处降到灯座下沿附近。两款 NA 的轮口与后杠共用同一套折面。

偏差最大的位置在远侧翻灯外下方的翼子板（第 530 行）和后轮拱上方的肩线（第 460 行）。两处车漆外沿仍比照片靠外。俯视按共用线稿复核，另保留原有五处斜照检查，避免只适合蓝车机位。轮距、轮径、悬挂高度、风挡和车顶均沿用原设定。

### 前翼子板与原厂前杠

[前次 NA6 四视叠图](checks/model-na-wing-na6-views.png) · [NA8 四视叠图](checks/model-na-wing-na8-views.png) · [车库缩略图](checks/model-na-wing-portraits.png) · [车库近景](checks/model-na-wing-garage.png) · [正对与斜向 35°](checks/model-na-wing-angles.png) · [左右后斜](checks/model-na-wing-rear.png)

[整车修正前后](checks/model-na-wing-front.png) · [灯角与 NB1 同机位](checks/model-na-wing-joint.png) · [翻灯外缘反向检查](checks/model-na-wing-hinge.png) · [三种光向](checks/model-na-wing-lights.png) · [车侧投影](checks/model-na-wing-side.png) · [示宽灯外沿](checks/model-na-wing-lamp.png)

NA6CE 与 NA8C 共用前舱。车门横向饰线中心离地约 470 mm，轮拱顶边以轮心为中点。前轴和轮拱前段的横截面距轴间中点 1132.5 和 1248 mm，翼子板上沿半宽约 710 和 642 mm。前段截面直接落在轮口上。三条肩面从这里向前延伸，各自与前杠斜面相交。翻灯盖外沿与内侧肩面共面，后铰线高度保持不变。门前缘的分面线在侧灯后方接回腰线。镜座四条边向同一点收拢，在门板内截断，镜壳与镜座共用车漆。

[用户提供的升灯照](photos/raised-blue-user.png)为 1920 × 1080，具体年款和市场未核实。[前次全车同机位叠图](checks/model-na-wing-blue.png)以轮圈、轮心、轮胎接地位置和车身两端估计透视，风挡只作高度约束。修前修后均用前斜 19.23°、俯角 1.83°、横滚 1.61°、距离 11.53 m 的相机，光轴过轴间中点上方 600 mm。近侧示宽灯投影由约 221 × 38 px 变为 203 × 44 px。近侧前杠反光片中心向轮拱偏约 14 px，风挡上沿偏高。照片未见翼子板侧灯。

[日规 V Special 前后斜照与实装对照](checks/model-na-wing-jdm.png)沿用上文的两台相机和车身高度补偿。前斜照的反光片中心约在第 395 列，模型约在第 394 列。保留日规侧灯和原厂悬挂。车漆、镜座和灯罩各折面独立着色，示宽灯为单色。前舱脚本在三角化前检查各平板，各顶点到所在平面的距离须小于 0.003 mm。

用马自达[初代 Roadster 展示车](https://www2.mazda.com/en/100th/cars/detail_013_eunosrs.html)、[1989 年修复车 NA6-008](https://www.mazda.co.jp/owner_support/classicmazda/na/restore/record/8/)和[1992 年 V Special 修复车 NA6-001](https://www.mazda.co.jp/owner_support/classicmazda/na/restore/record/1/)核对翼子板反光与前杠下沿。比对图按轮心、侧灯和车门估计机位。侧视小图底部的回钩容易被误读成横贯整车的前唇。原厂照片上，进气口的下边缘只在开口内侧转折，外侧从示宽灯下方向车底逐渐收进。按正视与斜前方照片，模型下沿从中央离地 210 mm 向两侧升至约 240 mm，在轮拱前脚回到 226 mm。进气口从各片前杠上裁开，内壁接到轴间中点前 1650 mm 的格栅。以上截面为游戏建模值。

[旧版车头与升灯对照](checks/model-front-repair.png) · [旧版保险杠对照](checks/model-bumpers.png)。依据上方两张 1990 年原车升灯斜照，前杠横折线在示宽灯下方接向轮拱。按侧视线稿与实车估算离地约 467 mm，向外保持等高。翻灯外角由机盖、翼子板和前杠三个平面相交确定。示宽灯采用 280 × 64 mm 的扁长轮廓，中心高 544 mm，在相邻平板的折线上切分，向前偏移 2 mm。收灯时保留盖板边界。后杠保留车漆折面，取消横贯中部和外角的黑色饰条。

轴间中点前 1500 mm 处，前杠半宽从离地 450 mm 时的约 785 mm 收至离地 230 mm 时的约 659 mm。后杠下角相对灯座下方侧板内收 46 mm。前后轮拱顶部用直边折线围合，原厂静止时胎顶至轮拱间隙取 58 mm，轮胎在最低悬挂和完整转向行程内须留出间隙。`tests/na-body.test.mjs` 检查车肩各条折线的走向、进气口两侧逐段内收、前后俯视轮廓、顶篷和灯位。

[车头 Blender 场景](docs/NA.blend)和[建模脚本](docs/model.py)包含前翼、机盖、升灯、示宽灯和下包围。项目根目录执行 `python3 tools/blender-bg.py --factory-startup --python-exit-code 1 --python reference/blueprints/Mazda-MX-5-NA8C/docs/model.py` 可重新生成车头场景和 `na-nose.mjs`。两代的后围及门把手、后视镜和 NB 前舱从 `roadster.py` 导出到 `early-roadster-mesh.mjs`，命令见[复现说明](../../../tools/na-nb-soft-top.md#验证)。后围接缝、厢盖横坡、后杠截面由 `roadster.py` 从同一组平面求交并导出为 `naRearFit`，`car-shapes/mx5.mjs` 的 `naBody` 为两款车提供相同的截面和灯位，侧板与轮眉由 `roadster-flanks.mjs` 生成，敞篷车装配在 `car-object.mjs` 与 `car-shells.mjs` 完成。前舱从风挡脚到灯角的截面、肩面分点和前杠纵剖面均由车头脚本导出，车身装配直接读取同一组数据。

[早期风挡四视图](checks/model-windscreen.png) · [两代风挡修改前后](checks/model-comparison.png) · [返回车型索引](../README.md)

## 开篷联合复核

[同代 NA 外观](https://www.carsensor.net/catalog/mazda/roadster/F001/)用于核对胶囊形尾灯。车高按开篷风挡框上沿 1207 mm 登记，对应日规画册标注整车高 1235 mm。模型前后悬取 819 / 871 mm。

旧版合图中，侧视前后轮心横坐标约为 121 / 441 px，正、后视不含镜车宽约为 235 / 235 px。

[前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)
