# Toyota Crown Athlete G Package · GRS184

游戏编号 `grs184`，2005 年 10 月日本市场 DBA-GRS184 四门三厢，后驱六挡自动。

[丰田目录](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-CROWN/200510/10030046/)给出 4840 × 1780 × 1470 mm、轴距 2850 mm、前后轮距 1525 mm、1640 kg，2GR-FSE 3456 cc V6，315 PS / 6400 rpm，377 N·m / 4800 rpm。终传 3.769，倒挡 3.224。[同底盘 2007 Premium Edition](https://gazoo.com/catalog/maker/TOYOTA/CROWN/200312/10039902/) 用于参照 225/45 R18 胎规。[日规画册](https://www.japanclassic.ru/en/booklets/315-toyota-crown-2005-athlete-grs180-grs184.html) 同时收录 GRS180 和 GRS184。前进挡齿比、轮辋和刹车、声浪、悬挂、极速、仪表及峰值之间的扭矩曲线为游戏近似。

## 四视图

[Outlines 2005 Athlete](https://getoutlines.com/blueprints/3560/2005-toyota-crown-athlete-sedan-blueprints) 的[本地原图](source-athlete-2005.gif)未标明具体套件。四图等比裁切，未镜像。侧面同侧有两只门把手，B 柱、后门及后三角窗清晰。正后视以车身中线及轮胎接地线为准，镜壳位置略有出入。侧视与俯视均车头朝左。

| 分图 | 裁切左上角 px | 轴距中点地面投影 px | 比例基准 |
| --- | --- | --- | --- |
| [正](front.png) | 544,220 | 121,170 | 车宽 196 px |
| [后](rear.png) | 544,30 | 120,171 | 车宽 194 px |
| [侧](side.png) | 0,224 | 250.5,166 | 轮心 98 和 403 px |
| [俯](top.png) | 0,0 | 252.6,113 | 车长 519 px |

前、后悬估算为 800 和 1190 mm。按侧视图重定前后风挡、车顶折面、腰线、轮拱与车门下饰条。按正后视重定灯组外沿和开口，按俯视收放前后杠及行李厢角。原图分辨率有限，灯内细节、轮辐和尾翼截面简化。车身 549 个三角面，装配顶点与导出值最大误差小于 0.001 mm。

下保险杠参考 [2006 年 GRS184](https://carfromjapan.com/cheap-used-toyota-crown-2006-for-sale-5fca794b10adcfa6de70b8f2) 的[正面照片](photos/front-grs184-2006.jpg)和 [2008 年 GRS184](https://www.justauto.com.au/new-and-used-cars-for-sale/2008-toyota-crown-grs184-athlete-automatic-sedan/JAFD5213052) 的[正面照片](photos/front-grs184-2008.jpg)。中央进气口下缘略窄，短侧风口和浅色雾灯间保留车漆，未采用第二张照片的加装前唇。侧门下折面随车身漆色。

[后杠和尾灯近景](checks/model-rear.png) 对照 [2006 年 GRS184](https://carsforsale.com.au/cars/details/2006-toyota-crown-athlete-grs184-6cyl-35l-rwd-6sp-automatic-4d-sedan/oEqG1AQSE-S1Sc7levVRIw) 的[后视](photos/rear-grs184-2006.jpg)与[后斜视](photos/rear-quarter-grs184-2006.jpg)，另以 [2007 年 GRS184](https://carsforsale.com.au/for-sale/toyota/crown-athlete/2007/vic/melbourne/ydOdGYvBBTQ8GwEavyFAYw) 的[后视](photos/rear-grs184-2007.jpg)复核。两车轮圈及离地高度可能有改动，仅参考灯罩和后杠的相对比例。尾灯上缘放平、内端切角，按游戏规范整片红色。后杠下沿降低，双排气凹口外移至距中线约 640 mm，用黑色面简化。

叠图蓝色为游戏装配轮廓，橙色为原图。正视原图车高约 153 px，按 196 px 车宽换算约 1390 mm，低于目录值和侧视图。保留目录高度 1470 mm、轮距 1525 mm，未拉伸正后图。侧窗按游戏规范为整片玻璃，省略 B 柱。灯罩内外边用装配射线抽查，前灯横向取 550 和 760 mm，尾灯取 480、700 和 790 mm。

[尾灯侧面](checks/model-tail-side.png) · [侧视叠图](checks/model-tail-profile.png) · [修改前后](checks/model-tail-change.png)。以侧视图轴心中点 u=250.5、地面 v=166、轴距 305 px 定位。灯罩下前角约 (490,94)，上拐点约 (511,68)。参考 Carsales 的 [Athlete GRS184](https://www.carsales.com.au/cars/toyota/crown/athlete-badge/grs184-series/) [黑车](photos/side-black-grs184.jpg) 和 [GRS184](https://www.carsales.com.au/cars/toyota/crown/grs184-series/over-2000cc-engine-size/) [白车](photos/side-white-grs184.jpg) 确认下角向轮拱延伸、上段收陡。照片仅校核侧面走势，不据此定尺寸。

[车窗斜光检查](checks/model-glass.png) 使用游戏装配后的逐顶点法线。保持窗框边界不变，前后风挡和两侧窗向外起拱，侧窗拟合法线时补采窗底直边。游戏装配射线实测前挡中央 630 mm 纵向跨度中点高出弦线约 27 mm，后挡约 36 mm。侧窗在 1030 至 1260 mm 高度间的中点外凸约 7 至 11 mm。这些是低模造型估值。

[Blender 工程](docs/GRS184.blend) · [装配四视叠图](checks/model-overlay.png) · [四角预览](checks/model-quarters.png) · [整车十视角](checks/model-around.png) · [灯组](checks/model-lamps.png) · [转光检查](checks/model-light.png)

在项目根目录运行以下命令。图纸和 Blender 工程按仓库约定留在本地。

```sh
scripts=reference/blueprints/Toyota-Crown-Majesta-S180/docs
work=$(mktemp -d)
blender -b --python-exit-code 1 -P "$scripts/model.py" -- "$work/out" --athlete
python3 "$scripts/checks.py" "$work" draft --athlete
cp "$work/out/grs184-mesh.mjs" src/js/simulation/vehicle-dynamics/
node "$scripts/assembly.mjs" "$work/game" --athlete
python3 "$scripts/checks.py" "$work" game --athlete
```
