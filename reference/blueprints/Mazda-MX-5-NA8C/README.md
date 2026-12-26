# Mazda MX-5 NA8C 1.8 Spec V

游戏编号 `na8`，沿用旧存档键。以 [1993 年 9 月日规 V Special 五速手动版](https://gazoo.com/catalog/maker/EUNOS/EUNOS_ROADSTER/198909/3000135/)为原型。游戏按 Spec V 显示，默认赛车绿、棕色座椅和后桥 LSD。加速 / 收油锁止比例 21% / 10% 为仿真标定，预紧为零。另一款为 [NA6CE 1.6 标准版](../Mazda-MX-5-NA6CE/)。

| 项目 | NA6CE | NA8C |
| --- | --- | --- |
| 开篷长 × 宽 × 风挡顶高（mm） | 3970 × 1675 × 1160 | 3955 × 1675 × 1160 |
| 前 / 后悬（mm） | 819 / 886 | 819 / 871 |
| 轴距与前 / 后轮距（mm） | 2265，1405 / 1420 | 2265，1405 / 1420 |
| 轮胎与轮辋 | 185/60 R14，5.5J | 185/60 R14，6J |
| 发动机和质量 | B6-ZE，120 PS，940 kg | BP-ZE，130 PS，990 kg |
| 终传与游戏默认后桥 | 4.300，开放式 | 4.100，LSD |

## 1500 面档

[原厂配色四视图](checks/model-fine-na8c-views.png) · [修改前后叠图](checks/model-fine-na8c-overlay.png) · [四车转光检查](../Mazda-MX-5-NB1/checks/model-fine-orbit.mp4) · [装配分项](../../../tools/na-nb-soft-top.md#车壳和可拆硬顶)

原厂开篷 **1498 面**，其中折叠软顶 30 面。移除顶篷组件后为 1468 面，单独统计主车壳为 752 面。全表按三角形计，轮组和驾驶员另计。

[前翼子板和前杠修正](checks/model-na-front.png) · [原厂车照片对照](checks/model-na-factory.png) · [同机位转光对照](checks/model-na-wing.mp4)

[机盖初稿与修正](../Mazda-MX-5-NB1/checks/model-fine-bonnet.png) · [整车前后对比](../Mazda-MX-5-NB1/checks/model-fine-body.png) · [尾灯转角](../Mazda-MX-5-NB1/checks/model-fine-corners.png) · [后杠与牌照槽](../Mazda-MX-5-NB1/checks/model-fine-rear.png)

[1993 年日规目录第 14 页](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=14)（[本地尺寸图](docs/NA8C-catalog-14.png)）用于核对车宽、轴距和后围相对位置。对照[马自达机盖生产记录](https://www.mazda.co.jp/owner_support/classicmazda/story/2/2/)的[漆面反光](photos/bonnet-na-mazda.jpg)和[冲压件](photos/bonnet-press-na-mazda.jpg)，机盖中央保留宽浅的椭圆压型。轴间中点向前 670 mm 处起，在 1359 mm 处收平。前轴处中心比横向 220 mm 处高 5.5 mm，两侧横坡为 1∶24。这些是参照照片和游戏光照确定的建模值。

[1993 年 NA8C V Special Type II](https://www.jdmbuysell.com/ad/garage-r-1993-mazda-roadster-309536/)的[前](photos/front-1993-v-special-ii.jpg)、[侧](photos/side-1993-v-special-ii.jpg)、[后](photos/rear-1993-v-special-ii.jpg)视角用于核对翻灯盖、示宽灯和灯座曲线。该车的前唇、轮圈和排气均不作原厂造型依据。用 [Motor Magazine 的 NA6 V Special](https://web.motormagazine.co.jp/_ct/17135208) 核对[门把手、镜座](photos/front-left-na6-v-special.jpg)与[后翼子板](photos/rear-right-na6-v-special.jpg)的衔接。两代照片与游戏机位对照见[正面和前斜](../Mazda-MX-5-NB1/checks/model-fine-photo-front.png)、[侧面](../Mazda-MX-5-NB1/checks/model-fine-photo-side.png)、[背面和后斜](../Mazda-MX-5-NB1/checks/model-fine-photo-back.png)。

[后围与车门配件场景](docs/NA8C-body.blend)由[共用脚本](docs/roadster.py)和[折面求交工具](docs/roadster_panels.py)生成。牌照槽上缘约 386 mm 宽，牌照中心高 619 mm，槽底比旁边的灯座内收约 51 mm。灯座和后杠各自沿俯视轮廓绕回同一侧板。

## 图源与标定

[1995 年同代双门开篷图](https://getoutlines.com/blueprints/3201/1995-mazda-mx-5-miata-cabriolet-blueprints) · [原图](source-na-1995.gif) · [正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

原图 843 × 441 px。分图沿用已有裁切，侧视和俯视车头均向左。每侧一个独立门洞和一只门把手。侧视前轮中心约 x=121，后轮约 x=442，地面 y=172，轴距约 321 px。图上轴距 / 车长约 0.577，NA8C 目录为 0.573。正、后视以约 236 px 的车壳宽度定标，分别对齐中线 x=131、139 和地面 y=169、183。两图风挡高度约为 164、166 px，保留线稿误差。俯视以约 556 px 对应 3955 mm，纵向基准取前后悬推算的轴间中点。两款均以风挡外框为开篷高度基准，目录整车高为 1235 mm。NA6CE 的 15 mm 长度差暂计入后悬。

## 车尾和排气

[旧版后杠和轮拱对照](../Mazda-MX-5-NB1/checks/model-tail.png) · [排气口近照](../Mazda-MX-5-NB1/checks/model-exhaust.png) · [篷脚接缝](../Mazda-MX-5-NB1/checks/model-sill.png) · [分项计数和图源](../../../tools/na-nb-soft-top.md#车尾与排气)

NA6CE、NA8C 共用右侧单出尾管。按[后视图](rear.png)估计外径 64 mm，中心在车身中线右侧 505 mm、离地 259 mm。厢盖后缘沿三条肩面转过灯角，每条分五段接到侧板。后杠下端在尾管上方留弧形开口。管口内缩 3 mm，金属件共 44 个三角面。

[旧版尾角对照](../Mazda-MX-5-NB1/checks/model-corners.png) · [收篷对照](../Mazda-MX-5-NB1/checks/model-fold.png) · [各顶篷状态的实装面数](../../../tools/na-nb-soft-top.md#车壳和可拆硬顶)

## 闭篷玻璃

[NA8C 玻璃校准场景](docs/NA8C-glazing.blend)含软顶与硬顶各自的侧视、后视参考相机。

[后窗正视](../Mazda-MX-5-NB1/checks/model-glazing-rear.png) · [两代车顶](../Mazda-MX-5-NB1/checks/model-glazing.png) · [实车和线稿叠图](../Mazda-MX-5-NB1/checks/model-glazing-traces.png) · [开合动画](../Mazda-MX-5-NB1/checks/model-glazing-motion.mp4) · [测量方法与图源](../../../tools/na-nb-soft-top.md#闭篷玻璃)

NA6 和 NA8 的软顶用拉链式透明软窗。按[原厂目录同页侧照](https://atelier-nii.com/cars/rs_catalog/us/1990us_Miata_brochure.pdf#page=9)核对门窗上沿和硬顶后柱，换顶时门玻璃保持原位。浅棕色软顶参考 [V Special Type II](https://atelier-nii.com/cars/rs_catalog/jp/1993_08jp_Roadster_brochure.pdf#page=10)。可在车库独立改成黑色。共用硬顶默认随当前车漆变化。

## 风挡与固定三角窗

[风挡四视图](checks/model-windscreen.png) · [整车侧视叠图](checks/model-overlay.png) · [风挡 Blender 场景](docs/NA-windscreen.blend) · [两代风挡建模脚本](docs/windscreens.py)

以侧视轮心中点 x=281.5、地面 y=172 定位。前风挡上框最高处距地约 163 px，折合 1150 mm。正、后视分别约为 1164 和 1178 mm，三个投影因原图线宽和视图差异不能精确重合。NA6CE、NA8C 的开篷外框共取 1160 mm。俯视轴间中点为 (284.35, 133)，车身中线上玻璃前后边界约在 x=193 和 x=267。玻璃下沿比顶沿更向前弯。A 柱有独立后缘，柱后保留固定三角窗和通向车门的细框。

模型用车漆和深色内衬封闭窗框截面，只有玻璃使用连续法线。车门内沿经过中间截面，座舱一直敞开至仪表台。机盖和前翼子板在前轴截面共用离地 790 mm 的接点。仪表台内衬沿玻璃底缘抬高 4 mm，遮住原先穿过玻璃的漆边。

在项目根目录运行 `python3 tools/blender-bg.py -t 2 --python-exit-code 1 -P reference/blueprints/Mazda-MX-5-NA8C/docs/windscreens.py`。脚本使用本地 NA8C 和 NB1 的四视图分别保存场景，检查窗框闭合、法线和相交情况后生成 `src/js/simulation/vehicle-dynamics/mx5-windscreens.mjs`。游戏装配时，[共用风挡](../../../src/js/simulation/vehicle-dynamics/car-shapes/early-roadster-glass.mjs)对齐两套底图，统一主玻璃和顶框的局部坐标，同时保留各代的前围和三角窗。A 柱下角的封边沿前围先转折，避开内侧回边。运行 `node --test tests/na-body.test.mjs` 可复核两代轮廓、接缝和窗框自相交。

## 升灯造型

图纸是收灯状态。升灯后圆灯中心距、黑色灯座和盖板外伸量由以下照片估算，照片只用于比例和遮挡检查。

- [1990 年原车正面](photos/raised-front-1990.jpg)（[Car and Driver](https://www.caranddriver.com/news/a60872816/1990-mazda-miata-bring-a-trailer-auction/)）与[原厂修复车前视](photos/raised-front-factory-restoration.jpg)（[Road & Track](https://www.roadandtrack.com/reviews/a64451037/mazda-miata-na-classic-factory-restored-drive/)）。第一张按 540 px 宽预览，两灯中心距约 213 px，车宽约 338 px。模型取中心距 1044 mm，约为车宽的 62%，圆灯直径 176 mm，中心离地 744 mm。
- [开灯斜前方](photos/raised-three-quarter-1990.jpg)（[Cars & Bids](https://carsandbids.com/auctions/3y01AVdM/1990-mazda-mx-5-miata)）与[低角度侧前方](photos/raised-low-1990.jpg)（[Classic.com](https://www.classic.com/veh/1990-mazda-mx-5-miata-5-speed-jm1na3516l0143884-WjZw7NW/)）。盖板前沿从内向外降 21 mm，略伸出黑色灯架。灯座侧板直接连到机盖。前杠示宽灯为横向折边平板，按保险杠各个车身折面裁分，每个面保持独立法线，贴合并固定在车身上。夜间照明中心仍取圆灯。
- [同代收灯斜前方](photos/front-three-quarter.jpg)（原项目资料，原始网址待核）与[车尾](photos/rear-three-quarter.jpg)（[Carsensor](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F001_M005_2_L.jpg)）用于检查进气口、舱盖和尾灯。

## 翻灯控制与动画

[游戏网格动画预览](checks/model-popups.mp4)。两车都以机盖后铰线（离地 710 mm，轴间中点前 1450 mm）为轴。盖板、黑色灯壳和圆灯同步旋转约 48.1°，收起时盖板贴合机盖。示宽灯和固定灯槽不随灯架运动。全行程 0.46 秒，最后 20% 行程渐亮近光，反向运动时先灭灯。

白天收起，黄昏自动升起，清晨自动收回。驾驶时按 `L` 或点工具栏「翻灯」切换，再按或到下一个晨昏转换时恢复自动。选车图固定升灯。回放记录灯架行程，路上车流独立按日照控制。

## 模型与复核

[旧版侧面对照](../Mazda-MX-5-NB1/checks/model-flanks.png) · [转动光源与视角](../Mazda-MX-5-NB1/checks/model-flanks.mp4) · [四视图叠合](../Mazda-MX-5-NB1/checks/model-flanks-views.png)

### 前翼子板与原厂前杠

NA6CE 与 NA8C 共用前舱。车门横向饰线中心离地约 456 mm，轮拱顶边以轮心为中点。前轴、轮拱前段和翻灯旁的截面距轴间中点分别为 1132.5、1303、1525 mm。翼子板上沿半宽依次约 729、728、702 mm，肩面上下缘高差分别为 104、105、87 mm。三条肩面随车头一起收窄，最外侧的折线沿侧视坡度接到灯角。

用马自达[初代 Roadster 展示车](https://www2.mazda.com/en/100th/cars/detail_013_eunosrs.html)、[1989 年修复车 NA6-008](https://www.mazda.co.jp/owner_support/classicmazda/na/restore/record/8/)和[1992 年 V Special 修复车 NA6-001](https://www.mazda.co.jp/owner_support/classicmazda/na/restore/record/1/)核对翼子板反光与前杠下沿。比对图按轮心、侧灯和车门估计机位。侧视小图底部的回钩容易被误读成横贯整车的前唇。原厂照片上，进气口的下边缘只在开口内侧转折，外侧从示宽灯下方向车底逐渐收进。按正视与斜前方照片，模型下沿取两侧离地 220 mm、中央 200 mm。进气口从各片前杠上裁开，内壁接到轴间中点前 1650 mm 的格栅。以上截面为游戏建模值。

[旧版车头与升灯对照](checks/model-front-repair.png) · [旧版保险杠对照](checks/model-bumpers.png)。依据上方两张 1990 年原车升灯斜照，前杠横折线在示宽灯下方接向轮拱。按侧视线稿取离地约 453 mm，向外保持等高。翻灯外角由机盖、翼子板和前杠三个平面相交确定。示宽灯采用 305 × 58 mm 的扁长轮廓，中心高 535 mm，在相邻平板的折线上切分，向前偏移 2 mm。收灯时保留盖板边界。后杠保留车漆折面，取消横贯中部和外角的黑色饰条。

后轮拱后脚内收约 47 mm，后围中央与外角分别接回线稿。轮拱包络间隙取 70 mm，轮胎在最低悬挂和完整转向行程内须留出间隙。`tests/na-body.test.mjs` 检查车肩各条折线的走向、进气口两侧逐段内收、前后俯视轮廓、顶篷和灯位。

[车头 Blender 场景](docs/NA.blend)和[建模脚本](docs/model.py)包含前翼、机盖、升灯、示宽灯和下包围。项目根目录执行 `python3 tools/blender-bg.py --factory-startup --python-exit-code 1 --python reference/blueprints/Mazda-MX-5-NA8C/docs/model.py` 可重新生成车头场景和 `na-nose.mjs`。两代的后围及门把手、后视镜和 NB 前舱从 `roadster.py` 导出到 `early-roadster-mesh.mjs`，命令见[复现说明](../../../tools/na-nb-soft-top.md#验证)。侧后方截面由 `car-shapes/mx5.mjs` 中的 `naRoadster` 定义，侧板与轮眉由 `roadster-flanks.mjs` 生成，敞篷车装配在 `car-object.mjs` 与 `car-shells.mjs` 完成。前舱从风挡脚到灯角的截面、肩面分点和前杠纵剖面均由车头脚本导出，车身装配直接读取同一组数据。

[风挡四视图](checks/model-windscreen.png) · [两代风挡修改前后](checks/model-comparison.png) · [返回车型索引](../README.md)

## 开篷联合复核

[同代 NA 外观](https://www.carsensor.net/catalog/mazda/roadster/F001/)用于核对胶囊形尾灯。车高按开篷风挡框上沿 1160 mm 登记，目录整车高约 1240 mm。前后悬按 819 / 871 mm 记录。

旧版合图中，侧视前后轮心横坐标约为 121 / 441 px，正、后视不含镜车宽约为 235 / 235 px。

[前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)
