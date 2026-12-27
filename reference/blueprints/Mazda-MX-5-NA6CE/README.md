# Mazda MX-5 NA6CE 1.6 标准版

游戏编号 `na6`。参考 [1989 年 9 月日规基础版](https://gazoo.com/catalog/maker/EUNOS/EUNOS_ROADSTER/198909/3000128/)的尺寸、质量、动力和五速传动。B6-ZE 在 6500 rpm 输出 120 PS，5500 rpm 输出 137.3 N·m，质量 940 kg，终传 4.300。该目录中的手动版列有 LSD。游戏按指定配置使用开放式后差速器，可以单独升级，恢复原厂后仍为开放式。

1989 年日规目录全长 3970 mm。游戏共用车壳长 3955 mm，车宽 1675 mm，开篷风挡顶高 1207 mm，轴距 2265 mm，前后轮距 1405 / 1420 mm。四轮 185/60 R14，5.5J。默认经典红、深色座椅、银色七辐轮圈。

[原图](source-na-1995.gif) · [正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

两车共用 [1995 年 NA 双门开篷图](https://getoutlines.com/blueprints/3201/1995-mazda-mx-5-miata-cabriolet-blueprints)，覆盖车肩、座舱、风挡、轮拱与收灯外形。后轮拱、翼子板、尾灯、牌照槽、后杠和尾管共用同一组坐标。升灯使用 1990 年实车正面和斜前方照片校准。共用资料用相对链接指向 [NA8C 图源、取点和实车核对记录](../Mazda-MX-5-NA8C/README.md)。

[共用风挡 Blender 场景](docs/NA-windscreen.blend) · [早期风挡四视图](checks/model-windscreen.png) · [原厂四视图与蓝图叠合](checks/model-na-drawings.png) · [返回车型索引](../README.md)

## 同机位复核

[同色同机位对照](checks/model-na-shared.png) · [后轮拱修正前后](checks/model-na-shared-corners.png) · [目录全长与共用外壳](../Mazda-MX-5-NA8C/README.md#目录全长与共用外壳)

车壳和碰撞长度都采用 3955 mm。按游戏的质量分布公式复算，[横摆惯量估值](steering.json)为 1068.3 kg·m²。

[修正前后](checks/model-na-same.png) · [同车开合篷](checks/model-na-original.png) · [局部放大](checks/model-na-details.png) · [固定车轮试移车身](checks/model-na-ride.png) · [只按车身取点估计高低](checks/model-na-bodyfit.png) · [装配模型](checks/model-na-model.png) · [标定方法](../Mazda-MX-5-NA8C/README.md#同机位复核)

以 2265 mm 轴距对正轮心，先定车身，再安装风挡和顶篷。开篷风挡外框、合软顶及装 DHT 时的最高点分别为 1207、1227 和 1230 mm。美规画册的红车侧照没有翼子板侧灯。侧视风挡上框的纵向偏差从偏低 27.2 px 减至偏低 4.6 px，未调整相机或悬挂高度。

[前翼子板、翻灯与前杠](checks/model-na-corners-front.png) · [后翼子板、尾灯与后杠](checks/model-na-corners-rear.png) · [车身渲染对照](checks/model-na-shell.png) · [整车及车顶](checks/model-na-assembled.png) · [轮廓取点及统计](../Mazda-MX-5-NA8C/README.md#前后转角复核)

### 前翼子板与翻灯

[NA6 四视叠图](checks/model-na-wing-na6-views.png) · [灯角修正前后与 NB1](checks/model-na-wing-joint.png) · [车库近景](checks/model-na-wing-garage.png) · [升灯实车](checks/model-na-wing-blue.png) · [日规前后斜照](checks/model-na-wing-jdm.png)

[低机位实车叠图](checks/model-na-low-na6-full.png) · [前杠与翻灯](checks/model-na-low-nose.png) · [后轮拱](checks/model-na-low-arch.png) · [当前四视图](checks/model-na-low-na6-views.png) · [翻灯行程](checks/model-na-low-stroke.png)

NA6CE 与 NA8C 共用的三条前肩面从轮拱上方延至前杠斜面，各自按与前杠的交线收口。翻灯盖外侧两端落在内侧肩面上。前轮拱后方保留日规侧灯。后轮拱与灯座的交线由共用后围截面确定。见 [NA8C 的截面、灯位与机位记录](../Mazda-MX-5-NA8C/README.md#低机位的前杠和后轮拱)。

## 1500 面档

[前次原厂配色四视图](checks/model-fine-na6ce-views.png) · [修改前后叠图](checks/model-fine-na6ce-overlay.png) · [四车转光检查](../Mazda-MX-5-NB1/checks/model-fine-orbit.mp4) · [装配分项](../../../tools/na-nb-soft-top.md#车壳和可拆硬顶)

原厂开篷 **1496 面**，其中折叠软顶 30 面。移除顶篷组件后为 1466 面，单独统计主车壳为 752 面。全表按三角形计，轮组和驾驶员另计。

[前翼子板和前杠修正](checks/model-na-front.png) · [原厂车照片对照](checks/model-na-factory.png) · [同机位转光对照](checks/model-na-wing.mp4)

[机盖初稿与修正](../Mazda-MX-5-NB1/checks/model-fine-bonnet.png) · [整车前后对比](../Mazda-MX-5-NB1/checks/model-fine-body.png) · [尾灯转角](../Mazda-MX-5-NB1/checks/model-fine-corners.png) · [后杠与牌照槽](../Mazda-MX-5-NB1/checks/model-fine-rear.png)

[1989 年日规目录第 17 页](https://atelier-nii.com/cars/rs_catalog/jp/1989_09jp_Roadster_brochure.pdf#page=17)（[本地尺寸图](docs/NA6CE-catalog-17.png)）用于核对全长、轴距、收灯车头及后围。尺寸图未标出前、后悬各自的长度。

[1990 年 V Special 实车](https://www.carsensor.net/contents/market/category_1491/_68345.html)的[前斜](photos/front-three-quarter-1990-v-special.jpg)、[升灯](photos/popups-1990-v-special.jpg)、[侧视](photos/side-1990-v-special.jpg)及[后斜](photos/rear-three-quarter-1990-v-special.jpg)用于检查机盖、灯口与翼子板。照片中的棕色内饰和车轮不作为 1989 年标准版依据。[机盖冲压与车尾取点](../Mazda-MX-5-NA8C/README.md#1500-面档)由两款 NA 共用。

## 开篷联合复核

[同代 NA 外观](https://www.carsensor.net/catalog/mazda/roadster/F001/)用于核对胶囊形尾灯。车高按开篷风挡框上沿 1207 mm 登记，对应日规画册标注整车高 1235 mm。模型前后悬取 819 / 871 mm。

旧版合图中，侧视前后轮心横坐标约为 121 / 441 px，正、后视不含镜车宽约为 235 / 235 px。

[前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)
