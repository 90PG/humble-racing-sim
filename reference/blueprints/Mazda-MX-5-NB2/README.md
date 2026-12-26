# Mazda MX-5 NB2 RS

车型编号 `nb8` · 长 × 宽 × 高 3960×1680×1240 mm · 轴距 2270 mm

2002 年日规 RS。NB1 和 NB2 共用 1999 年开篷线稿。图中前杠属于前期，后期进气口和雾灯窝按实车区分。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## 1500 面档

[原厂配色四视图](checks/model-fine-nb2-views.png) · [修改前后叠图](checks/model-fine-nb2-overlay.png) · [四车转光检查](../Mazda-MX-5-NB1/checks/model-fine-orbit.mp4) · [装配分项](../../../tools/na-nb-soft-top.md#车壳和可拆硬顶)

原厂开篷 **1498 面**，其中折叠软顶 30 面。移除顶篷组件后为 1468 面，单独统计主车壳为 810 面。全表按三角形计，轮组和驾驶员另计。

[机盖初稿与修正](../Mazda-MX-5-NB1/checks/model-fine-bonnet.png) · [整车前后对比](../Mazda-MX-5-NB1/checks/model-fine-body.png) · [尾灯转角](../Mazda-MX-5-NB1/checks/model-fine-corners.png) · [后杠与牌照槽](../Mazda-MX-5-NB1/checks/model-fine-rear.png)

[2002 年日规目录第 18 页](https://atelier-nii.com/cars/rs_catalog/jp/2002jp_Roadster_brochure.pdf#page=18)（[本地尺寸图](docs/NB2-catalog-18.png)）用于核对轮廓和悬长。[第 14 页](https://atelier-nii.com/cars/rs_catalog/jp/2002jp_Roadster_brochure.pdf#page=14)的 [RS 与 RS-II](docs/NB2-catalog-14.png) 用于确认后期前杠与尾灯。按[后期 SP](https://www.n-style.cc/cars/roadster-nb-guide.html) 的[前斜](photos/front-2000-sp.webp)和[后斜](photos/rear-2000-sp.webp)估计机位，核对[合篷实车与游戏模型](checks/model-fine-photo-late.png)。SP 仅用于比对包围和车身，车轮按 2002 年 RS 保留。

[共用前舱脚本](../Mazda-MX-5-NB1/docs/nb_front.py)按后期照片单独生成 `nb2Apron`，中央格栅向内延伸，两侧各切出一只盲孔式雾灯窝。叠图沿用前期底图，保留前杠差异。机盖压型、牌照凹槽与后围取点见 [NB1](../Mazda-MX-5-NB1/README.md#1500-面档)。

## 风挡与固定三角窗

[共用风挡四视图](../Mazda-MX-5-NB1/checks/model-windscreen.png) · [本车四视叠图](checks/model-fine-nb2-overlay.png) · [NB 风挡场景](../Mazda-MX-5-NB1/docs/NB-windscreen.blend) · [建模脚本与生成方法](../Mazda-MX-5-NA8C/README.md#风挡与固定三角窗)

1998 和 2002 年 RS 使用相同的开篷风挡及两侧固定三角窗。侧视按 366 px 对应 2270 mm 轴距，轴间中点 x=321，地面 y=213。正、后视车宽均取 271 px 对应 1680 mm，风挡外框最高处离地 1240 mm。俯视按 638 px 对应 3960 mm 车长，车头 x=15，距轴间中点 1935 mm，车身中线 y=161。中线上玻璃下沿和上沿分别约在 x=231、318，向外约 500 mm 处约为 x=248、324。窗框后缘和玻璃上沿分开取点。两车前杠、灯口和轮组差异仍按各自年款保留。

## 灯位与开篷叠图

[2002 年 RS（GH-NB8C）](https://www.carsensor.net/catalog/mazda/roadster/F002/M003G008/)沿用[1999 年 NB 开篷图](https://getoutlines.com/blueprints/3206/1999-mazda-mx-5-cabriolet-blueprints)。按[后期车头](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F002_M003_1_L.jpg)调整前唇，中央进气口加高、下缘收窄，两侧各留一个低位雾灯窝。按[开篷后视](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F002_M003_2_L.jpg)核对尾灯转角。机盖、翼子板与前后灯罩用[前期共用取点](../Mazda-MX-5-NB1/README.md#灯位与开篷叠图)。前后悬 800 / 890 mm。

旧版合图中，侧视前后轮心横坐标约为 473.5 / 840 px，正、后视不含镜车宽约为 271 / 271 px。

[NB 前灯与车身线放大对照](../Mazda-MX-5-NB1/checks/mx5-nb-headlights.png) · [NB 开篷线稿与模型叠图](../Mazda-MX-5-NB1/checks/mx5-nb-orthographic.png) · [前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)

## 图源

- [source-nb-1999.gif](source-nb-1999.gif) · 1000 × 539 px · [出处](https://getoutlines.com/blueprints/3206/1999-mazda-mx-5-cabriolet-blueprints) · 正视 · 侧视 · 后视 · 俯视

[返回车型索引](../README.md)

## 相关资料

- [实车照片](photos/)（4 份）
- [模型与验收对照](checks/)

- [后期车头](photos/front-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F002_M003_1_L.jpg)）
- [开篷后视](photos/rear-three-quarter.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F002_M003_2_L.jpg)）

## 尺寸与轮组依据

[Mazda MX-5 NB8C RS 2002 6MT](https://www.carsensor.net/catalog/mazda/roadster/F002/M003G008/)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1420 / 1440 | 205/45 R16 · 205/45 R16 | 6.5J / 6.5J
