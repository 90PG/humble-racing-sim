# Mazda MX-5 NB1 RS

车型编号 `nb1` · 长 × 宽 × 高 3960×1680×1240 mm · 轴距 2270 mm

1998 年日规 RS。NB1 和 NB2 共用 1999 年开篷线稿。图中前杠属于前期，后期进气口和雾灯窝按实车区分。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 1500 面档

[原厂配色四视图](checks/model-fine-nb1-views.png) · [修改前后叠图](checks/model-fine-nb1-overlay.png) · [四车转光检查](checks/model-fine-orbit.mp4) · [装配分项](../../../tools/na-nb-soft-top.md#车壳和可拆硬顶)

原厂开篷 **1490 面**，其中折叠软顶 30 面。移除顶篷组件后为 1460 面，单独统计主车壳为 810 面。全表按三角形计，轮组和驾驶员另计。

[机盖初稿与修正](checks/model-fine-bonnet.png) · [整车前后对比](checks/model-fine-body.png) · [尾灯转角](checks/model-fine-corners.png) · [后杠与牌照槽](checks/model-fine-rear.png)

[1998 年日规目录第 18 页](https://atelier-nii.com/cars/rs_catalog/jp/1998jp_Roadster_brochure.pdf#page=18)（[本地尺寸图](docs/NB1-catalog-18.png)）用于核对车身尺寸及前后围。对照 [JAF Mate 的前期 RS](https://jafmate.jp/car/oldcardrive_20230528_2.html) 的[正面](photos/front-rs-jaf.jpg)、[前斜](photos/front-three-quarter-rs-jaf.jpg)、[侧面](photos/side-rs-jaf.jpg)、[后斜](photos/rear-three-quarter-rs-jaf.jpg)和[背面](photos/rear-rs-jaf.jpg)，另核对[轮眉](photos/front-arch-rs-jaf.jpg)和[牌照槽外角](photos/plate-edge-rs-jaf.jpg)。[Motor Magazine](https://web.motormagazine.co.jp/_ct/17135791) 的[前斜](photos/front-left-nb1-rs.jpg)、[后斜](photos/rear-right-nb1-rs.jpg)用来检查腰线与灯座。[前后期对照](https://www.n-style.cc/cars/roadster-nb-guide.html)的[前脸](photos/front-1998-special-package.webp)和[车尾](photos/rear-1998-special-package.webp)为 1998 年 Special Package，仅比对同代外形。

[照片对照 · 前](checks/model-fine-photo-front.png) · [侧](checks/model-fine-photo-side.png) · [后](checks/model-fine-photo-back.png) · [NB 后期](../Mazda-MX-5-NB2/checks/model-fine-photo-late.png) · [前脸修前修后](checks/model-fine-nose.png) · [门肩修前修后](checks/model-fine-sides.png)

[NB 场景](docs/NB1-body.blend)含两套互斥的前杠，单独查看时隐藏 `nb1Apron` 或 `nb2Apron`。两者沿 504 mm 高的横折线接到[共用前舱](docs/nb_front.py)。前期保留灯下窄折面和弧形下唇。后围由[两代共用生成器](../Mazda-MX-5-NA8C/docs/roadster.py)生成。牌照槽上缘约 558 mm 宽，底角收窄，牌照中心高 663 mm，槽底比外侧灯座内收约 71 mm。改装尾翼座按新厢盖落点取 861 mm。

## 车肩与轮拱

[旧版侧面对照](checks/model-flanks.png) · [转动光源与视角](checks/model-flanks.mp4) · [游戏网格叠合四视图](checks/model-flanks-views.png)

按[后斜照](photos/rear-three-quarter.jpg)核对车肩从后轮上方向尾灯转折的位置。后轮上方的三条折面延续到灯座，门板下部沿门槛向内收。轮眉顶边以轮心为中点，翼子板的折线在顶边上单独取交点。轮眉内缘与轮舱内衬共边。

## 车尾和排气

[旧版后杠和轮拱对照](checks/model-tail.png) · [排气口近照](checks/model-exhaust.png) · [篷脚接缝](checks/model-sill.png) · [分项计数和图源](../../../tools/na-nb-soft-top.md#车尾与排气)

NB1、NB2 共用右侧单出尾管。按[后视图](rear.png)估计外径 80 mm，中心在车身中线右侧 512 mm、离地 257 mm。对齐[侧视图](side.png)后，管口比后杠最后端靠前约 112 mm。厢盖后缘沿三条肩面转过灯角，每条分五段接到侧板。后杠下端在尾管上方留弧形开口。管口内缩 3 mm，金属件共 44 个三角面。

[旧版尾角对照](checks/model-corners.png) · [收篷对照](checks/model-fold.png) · [各顶篷状态的实装面数](../../../tools/na-nb-soft-top.md#车壳和可拆硬顶)

## 闭篷玻璃

[NB1 玻璃校准场景](docs/NB1-glazing.blend)含软顶与硬顶各自的侧视、后视参考相机。

[后窗正视](checks/model-glazing-rear.png) · [两代车顶](checks/model-glazing.png) · [实车和线稿叠图](checks/model-glazing-traces.png) · [开合动画](checks/model-glazing-motion.mp4) · [测量方法与图源](../../../tools/na-nb-soft-top.md#闭篷玻璃)

NB1 和 NB2 软顶采用[日规目录中的加热后窗](https://atelier-nii.com/cars/rs_catalog/jp/1998jp_Roadster_brochure.pdf#page=10)。下缘两侧上扬，玻璃和加热线随篷架一起放平。换上与 NA 共用的可拆硬顶后，门玻璃保持原位，后窗向两侧包至后柱。硬顶默认随当前车漆变化，车库可单独改色。

## 风挡与固定三角窗

[风挡四视图](checks/model-windscreen.png) · [整车侧视叠图](checks/model-overlay.png) · [NB 风挡场景](docs/NB-windscreen.blend) · [建模脚本与生成方法](../Mazda-MX-5-NA8C/README.md#风挡与固定三角窗)

1998 和 2002 年 RS 共用同一套风挡和固定三角窗。主玻璃及顶框与 NA 通用，前围和 A 柱脚保留 NB 的轮廓。侧视按 366 px 对应 2270 mm 轴距，轴间中点 x=321，地面 y=213。正、后视车宽均取 271 px 对应 1680 mm，风挡外框最高处离地 1240 mm。俯视按 638 px 对应 3960 mm 车长，车头 x=15，距轴间中点 1935 mm，车身中线 y=161。中线上玻璃下沿和上沿分别约在 x=231、318，向外约 500 mm 处约为 x=248、324。窗框后缘和玻璃上沿分开取点。两车前杠、灯口和轮组差异仍按各自年款保留。

## 灯位与开篷叠图

[同代 NB 外观](https://www.carsensor.net/catalog/mazda/roadster/F002/)用于确认前灯平下沿、圆外角和胶囊形尾灯。前后期共用机盖、翼子板、灯座和灯罩边界，前杠、进气口、雾灯窝和轮面各按对应年款核对。[1999 年开篷图](https://getoutlines.com/blueprints/3206/1999-mazda-mx-5-cabriolet-blueprints)用于[1998 年 RS（GF-NB8C）](https://www.carsensor.net/catalog/mazda/roadster/F002/M001G008/)。[前灯](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F002_M001_1_L.jpg)沿翼子板向后包，中央进气口上沿较平、下沿中间下探。[后斜照](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F002_M001_2_L.jpg)用于定位后轮上方的肩线。前后悬 800 / 890 mm。

叠图采用四孔轮毂的 NB 开篷线稿。橙色前杠属于前期车，后期前杠按实车照取形。俯视图用于定位前翼子板、机盖中央隆起和车门收腰。机盖中部的浅压型从前轴后 400 mm 延伸至前轴前 253 mm。前轴处中心比横向 220 mm 处高 5.5 mm，横坡取 1∶23，前缘以两段短折线收平。高度和折点为模型估计值。门肩每侧内收 24 mm。

NB 前灯靠车标一端沿小灯内缘收口，灯底约离地 550 mm。向车标方向多绕一圈、延伸到灯下约 527 mm 高度的线是前杠接缝，两线间保留车漆。前灯在离地 610 mm 处从正面量取，单侧距中线约 410 至 750 mm。侧视范围按同一高度核对，尾灯取 710 mm。前后期逐点比对前后灯罩，并检查灯内角和下沿的车漆。

旧版合图中，侧视前后轮心横坐标约为 473.5 / 840 px，正、后视不含镜车宽约为 271 / 271 px。

[NB 前灯与车身线放大对照](checks/mx5-nb-headlights.png) · [NB 开篷线稿与模型叠图](checks/mx5-nb-orthographic.png) · [前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)

## 图源

- [source-nb-1999.gif](source-nb-1999.gif) · 1000 × 539 px · [出处](https://getoutlines.com/blueprints/3206/1999-mazda-mx-5-cabriolet-blueprints) · 正视 · 侧视 · 后视 · 俯视

[返回车型索引](../README.md)

## 相关资料

- [实车照片](photos/)（13 份）
- [模型与验收对照](checks/)

- [前灯](photos/front-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F002_M001_1_L.jpg)）
- [后斜照](photos/rear-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F002_M001_2_L.jpg)）

## 尺寸与轮组依据

[Mazda MX-5 NB8C RS 1998 6MT](https://www.carsensor.net/catalog/mazda/roadster/F002/M001G008/)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1420 / 1440 | 195/50 R15 · 195/50 R15 | 6J / 6J
