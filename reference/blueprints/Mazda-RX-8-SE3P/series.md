# Mazda RX-8 SE3P · 日规车系

在车库输入 `RX8`，点开 **RX-8 SE3P**。输入 `RX8 2003`、`RX8 后期`、`RX8 40周年`、`RX8 6AT` 等可缩小范围。原存档 `rx8` 仍是速度红的 2003 Type S，新增车辆的改装、外观与成绩分别保存。车流中全系的总权重仍为 1/46，分配比例为游戏设定。

[车身对照](checks/model-series.png) · [2003 Type S 返修记录](README.md) · [后期原厂四视图](../Mazda-RX-8-SE3P-2008-RS/source-mazda-0310.pdf) · [车型基准](../车型基准.md)

## 版本选择

年份按日本市场代表配置的上市年份。末版 SPIRIT R 于 2011 年 11 月上市，车系延续至 2012 年，选车支持两个年份。以下为各时期的代表配置。不同内饰包、仅涂装不同的批次和海外车型未单列。最后一列为游戏中原厂沥青路面 0–100 km/h，单位秒。

| 游戏 ID | 年 | 版本 | 变速箱 | 进气口 | PS / rpm | kg | 轮胎 | 0–100 |
| --- | ---: | --- | --- | ---: | ---: | ---: | --- | ---: |
| [rx8base](../Mazda-RX-8-SE3P-2003-Base/README.md) | 2003 | 标准版 | 5MT | 4 | 210 / 7200 | 1310 | 225/55 R16 | 7.17 |
| [rx8e](../Mazda-RX-8-SE3P-2003-E/README.md) | 2003 | Type E | 4AT | 4 | 210 / 7200 | 1330 | 225/55 R16 | 9.46 |
| [rx8](../Mazda-RX-8-SE3P/README.md) | 2003 | Type S | 6MT | 6 | 250 / 8500 | 1310 | 225/45 R18 | 6.17 |
| [rx8ms](../Mazda-RX-8-SE3P-2004-Mazdaspeed-II/README.md) | 2004 | Mazdaspeed Version II | 6MT | 6 | 250（估） / 8500 | 1340 | 225/45 R18 | 6.28 |
| [rx8e06](../Mazda-RX-8-SE3P-2006-E/README.md) | 2006 | Type E | 6AT | 6 | 215 / 7450 | 1340 | 225/55 R16 | 7.77 |
| [rx840mt](../Mazda-RX-8-SE3P-2007-40th-MT/README.md) | 2007 | 转子 40 周年 | 6MT | 6 | 250 / 8500 | 1310 | 225/45 R18 | 6.16 |
| [rx840at](../Mazda-RX-8-SE3P-2007-40th-AT/README.md) | 2007 | 转子 40 周年 | 6AT | 6 | 215 / 7450 | 1350 | 225/45 R18 | 7.85 |
| [rx8base08](../Mazda-RX-8-SE3P-2008-Base/README.md) | 2008 | 标准版 | 5MT | 6 | 215 / 7450 | 1340 | 225/50 R17 | 7.35 |
| [rx8e08](../Mazda-RX-8-SE3P-2008-E/README.md) | 2008 | Type E | 6AT | 6 | 215 / 7450 | 1360 | 225/50 R17 | 7.89 |
| [rx8s08](../Mazda-RX-8-SE3P-2008-S/README.md) | 2008 | Type S | 6MT | 6 | 235 / 8200 | 1350 | 225/45 R18 | 6.32 |
| [rx8rs](../Mazda-RX-8-SE3P-2008-RS/README.md) | 2008 | Type RS | 6MT | 6 | 235 / 8200 | 1350 | 225/40 R19 | 6.32 |
| [rx8spirit](../Mazda-RX-8-SE3P-2011-Spirit-R-MT/README.md) | 2011 | SPIRIT R | 6MT | 6 | 235 / 8200 | 1350 | 225/40 R19 | 6.32 |
| [rx8spiritat](../Mazda-RX-8-SE3P-2011-Spirit-R-AT/README.md) | 2011 | SPIRIT R | 6AT | 6 | 215 / 7450 | 1370 | 225/45 R18 | 7.97 |

## 发动机和传动

全系采用 13B-MSP RENESIS 自然吸气双转子，单转子 654 cm³，总排量 1308 cm³。四进气口和六进气口在进气通路和高转充气能力上有区别。偏心轴每转一圈，两个转子合计做功两次。[马自达转子发动机资料第 6 页](https://rx8-blog-passion.fr/document/Pdf/RX-8/brochure/RE_PK_2007E_0521.pdf#page=6) · [本地资料](docs/renesis-2007.pdf)

- [2003 年上市资料](https://newsroom.mazda.com/ja/publicity/release/2003/200304/0409.html)与[2006 年规格对照](https://newsroom.mazda.com/ja/publicity/release/2006/200608/060822.html)。标准版和初期 Type E 用四进气口，154 kW / 7200 rpm、222 N·m / 5000 rpm。前期 Type S 用六进气口，184 kW / 8500 rpm、216 N·m / 5500 rpm。2006 年自动版换六进气口及 6AT，158 kW / 7450 rpm、216 N·m / 5500 rpm。
- [2004 年 Mazdaspeed Version II](https://newsroom.mazda.com/ja/publicity/release/2004/200408/0820.html)具备专用 PCM、轻量飞轮、运动悬挂及制动改件。[对应车型目录](https://www.goo-net.com/catalog/MAZDA/RX8/10022904/)没有独立峰值，游戏取同期 Type S 的 **250 PS 估值**，以踏板响应、换挡时间、排气和悬挂参数体现差异。套件尺寸按前期车壳与该版照片估绘，保留 4435 mm 的前期车长。
- [2007 年转子 40 周年纪念版](https://newsroom.mazda.com/ja/publicity/release/2007/200708/070808.html)的手动和自动分别继承 Type S 和 Type E 的动力，配同款大理石白、深银色 18 英寸轮、Bilstein 减振器和大径制动器。
- [2008 年改款](https://newsroom.mazda.com/ja/publicity/release/2008/200803/080310.html)与[日本主要规格表](https://newsroom.mazda.com/ja/publicity/release/2008/200803/0310.pdf)。后期 5MT 和 6AT 都采用 215 PS 标定。Type S、Type RS 采用 173 kW / 8200 rpm、216 N·m / 5500 rpm，六挡手动变速箱齿比和终传均改变。5MT 当年 6 月上市。
- [SPIRIT R 发布资料](https://newsroom.mazda.com/ja/publicity/release/2011/201110/111007a.html)。6MT 继承 Type RS，使用铜色 19 英寸锻造轮、运动包围和低翼。6AT 继承 Type E，使用枪灰色 18 英寸轮、运动悬挂和大径制动器。两者均用红色卡钳。依造型规范，省略灯罩内部黑色饰框、徽记和内饰缝线。

| 变速箱 | 前进挡 | 倒挡 | 终传 |
| --- | --- | ---: | ---: |
| 前期 5MT | 3.483 / 2.015 / 1.391 / 1.000 / 0.806 | 3.288 | 4.300 |
| 后期 5MT | 同上 | 3.288 | 4.444 |
| 4AT | 2.785 / 1.545 / 1.000 / 0.694 | 2.272 | 4.300 |
| 6AT | 3.538 / 2.060 / 1.404 / 1.000 / 0.713 / 0.582 | 3.168 | 4.300 |
| 前期 6MT | 3.760 / 2.269 / 1.539 / 1.187 / 1.000 / 0.843 | 3.564 | 4.444 |
| 后期 6MT | 3.815 / 2.260 / 1.536 / 1.177 / 1.000 / 0.787 | 3.603 | 4.777 |

齿比按[首发 5MT](https://www.goo-net.com/catalog/MAZDA/RX8/10003874/)、[4AT](https://www.goo-net.com/catalog/MAZDA/RX8/10003876/)、[6MT](https://www.goo-net.com/catalog/MAZDA/RX8/10003877/)、2006 年表和 2008 年表录入。`reverseRatio` 存放倒挡与终传乘积。沿用游戏的驾驶辅助与换挡操作，AT 采用独立的齿比、起步和换挡标定，未单独模拟液力变矩器。低功率版与高功率版红区分别为 7500、9000 rpm。原厂峰值之间的扭矩、断油、踏板响应、阻尼、风阻和差速器锁止程度为游戏标定。声浪共用 13B-MSP 声库，转速、换挡和合成排气响应随具体车型变化。

## 尺寸、刹车和定位

- 前期车长 4435 mm，前后悬 830 / 905 mm。后期 4470 mm，前后悬 840 / 930 mm。全系车宽 1770 mm、车高 1340 mm、轴距 2700 mm，车头为 +Z，车顶为 +Y。坐标原点在两轴中心的地面投影，前后轮心 Z = ±1350 mm。轮距随轮组变化，16、18 英寸为 1500 / 1505 mm，17 英寸为 1500 / 1500 mm，19 英寸为 1505 / 1510 mm。
- 前后通风盘。16、17 英寸轮用 303 × 24 mm 前盘，18、19 英寸轮用 323 × 24 mm，后盘均为 302 × 18 mm。前后单活塞浮钳和孔径 54 / 42.85 mm 参考[北美手册第 215 页](docs/service-2004.pdf#page=215)、[改款手册第 130 页](../Mazda-RX-8-SE3P-2008-RS/docs/service-2009.pdf#page=130)和[日规零件适配](https://www.rakuten.ne.jp/gold/hakuraishop/tk/p5/dixcel/matsuda/b6705/cars3791d1.html)。对应日本特别版的钳体、摩擦片与制动力为近似。
- 转向与定位使用[2004 北美版维修资料第 175、342 页](https://rx8-blog-passion.fr/document/Pdf/RX-8/Service%20Highlight/Mazda%20RX-8%20Service%20Highlight%202004.pdf#page=175)和[2009 北美版第 108 页](https://foxed.ca/rx7manual/manuals/Mazda%20RX-8%20Service%20Highlight%202009.pdf#page=108)。按满油、空载、对应轮径取值。后期 17 英寸借同代 18 英寸，专用减振器版本借同轮径数据。前整轴内束 11′，后整轴前期 16′、后期 19′，除以 120 得每轮度数。保留两前轮内外最大角，把两者余切均值换回等效单轨转角。车库复位回到这些静态值。各目录的 `steering.json` 保留市场、原值与出处。
- A 为各款标配。B 至 D 是同车系的轮面造型选项，按当前轮组缩放，保留 0、25、26、27 存档索引，不表示当年均可选装。
- [前期 16 寸](../Mazda-RX-8-SE3P-2003-Base/photos/wheel-16.jpg)有窄槽，[前期 18 寸](photos/wheel-18.jpg)有宽平辐及成对小孔。[日规 40 周年](https://garage-r.co.jp/cars/129841)沿用宽五辐。后期 [17 寸](https://www.goo-net-exchange.com/usedcars/MAZDA/RX-8/700020687130250210001/)带侧翼，[18 寸](../Mazda-RX-8-SE3P-2008-S/photos/wheel-18.jpg)和 [19 寸](../Mazda-RX-8-SE3P-2008-RS/photos/wheel-19.jpg)分别按转子形分叉和锻造弧形分叉绘制。

## 车身和图源

使用四套独立 Blender 控制网格。前期标准版与 Type E 的圆雾灯位用黑色封板。Mazdaspeed II 用单独的方形风道、深前唇、侧裙、后下围和 68 面高翼。后期普通版和 RS 共用更新的风挡、后视镜、扫掠式翼子板出风口、前灯、深格栅、单色红尾灯和双出尾管。RS 的前唇和侧裙另作截面，含独立 52 面后翼。SPIRIT R 手动、自动分别使用对应的 RS 和普通车壳。所有版本保留对开后门与短后侧窗的舱体比例。车窗按项目规范一侧一整片，细小门缝、内饰、铭牌和灯芯不单独建面。

- 前期按 [2003 四视图与返修取点](README.md)标定。Mazdaspeed II 的四门舱体、轴位及灯具借前期图，套件参考[马自达官图](https://newsroom.mazda.com/ja/publicity/release/2004/200408/0820.jpg)与 [Active Auto 同型照片](https://activeauto.seesaa.net/article/89920255.html)，排除金色改装轮。前期雾灯和周年款深银色轮另参照[2006 官图](https://newsroom.mazda.com/ja/publicity/release/2006/200608/0822.jpg)及[纪念版官图](https://newsroom.mazda.com/ja/publicity/release/2007/200708/070808.jpg)。
- 后期取[日规规格表第 1 页](https://newsroom.mazda.com/ja/publicity/release/2008/200803/0310.pdf)的四门车图。原页的 CropBox 会裁掉线稿，复原 MediaBox 后以每点 7 px 等比栅格化，先取矩形 (173,425) 至 (645,695) pt，再按[分图脚本](../Mazda-RX-8-SE3P-2008-RS/docs/crop.py)切分。侧、俯视车头朝左，未旋转、镜像或局部拉伸。前杠牌照托不参与车长标定。四门布局核对发布资料、侧图后门缝、后窗及把手。侧面和后斜照共同确认无常规外露后门把手。
- 后期核对 [Type E](https://newsroom.mazda.com/ja/publicity/release/2008/200803/080310b.jpg)、[Type RS](https://newsroom.mazda.com/ja/publicity/release/2008/200803/080310a.jpg)、[SPIRIT R 手动](https://newsroom.mazda.com/ja/publicity/release/2011/201110/111007a.jpg)和 [Car Watch 细部](https://car.watch.impress.co.jp/docs/news/photo/296616.html)。平面图包含不同配置的轮廓线。普通版不取 RS 下唇、车侧下缘外伸和尾翼。
- 同机位按露出的两轮中心、车顶和保险杠估计相机。不对照片单独变形。前期普通车借[日规 Type S 照片](README.md)，后期借 [RS 前斜照](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S010/MA_S010_F001_M004_1_L.jpg)与 [RS 后斜照](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S010/MA_S010_F001_M004_2_L.jpg)。后期前斜、后斜滚转约 −1.8°、−2.8°，Mazdaspeed 约 −0.5°、+0.4°。通用照片只复核共用部位，局部差别见各版本 README。

| 后期视图 | 分图像素基准 | 等比标定 |
| --- | --- | --- |
| 正 | 中线 u = 458.42，地面 v = 660.82 | 790.18 px / 1770 mm |
| 后 | 中线 u = 458.42，地面 v = 646.88 | 795.84 px / 1770 mm |
| 侧 | 轮心 u = 413.35 / 1621.01，地面 v = 632.82 | 1207.66 px / 2700 mm |
| 俯 | 前杠 u = 38.76，中线 v = 435.5，前杠至两轴中点 2190 mm | 1992.24 px / 4470 mm |

### 灯具和附件

后期前灯在离地 612、650、695 mm 的横向范围分别为 450–611、474–793、520–806 mm。全系采用[后期线稿的尾灯外轮廓](checks/model-tail-series2.png)，共用单色红灯面和外侧包角。后期保留独立的后杠反射片。

前期双尾管口径取 [76 mm](https://minkara.carview.co.jp/userid/270702/car/164232/380324/note.aspx)，中心 (±613,348,−2105) mm。后期按[马自达改款资料第 2 页](https://news.mazdausa.com/download/2009-RX-8-Release.pdf#page=2)取 90 mm，中心 (±613,302,−2160) mm。中心坐标依线稿和实车估读，内腔深 102 mm。

前灯下沿与进气口上沿按对应截面连接。尾灯下方和排气口外侧的板面在三角化前约束为共面，后轮拱上方的腰线去除中间分段。后杠外侧从尾灯下沿直接过渡至排气口上方，取消中间一排窄面。

均采用 1500 面档。装配由 [Three.js 提取脚本](docs/assembly.mjs)读取实车对象，按分组、三角形顺序与 Blender 输出逐坐标对比。最大差值约 0.00012 mm，仅反映浮点转换。玻璃在各自窗面内连续着色，其他板件保留硬边。旋转光源角度为 30°、120°、210° 和 300°。[实装测试](../../../tests/vehicle-dimensions.test.mjs)检查正向和斜向 35° 的灯面与遮挡，按可选最大轮胎宽度 235 mm 和该车最大滚动外径的半径做保守包络。前轴全行程取 257 个转向角，后轴直行。最右三列为车身降低对应高度后两轴的最小径向间隙，单位 mm。

| 游戏 ID | 车壳 | 面数 | 单侧舵角 rad | 包络半径 | 原高 前 / 后 | −20 前 / 后 | −40 前 / 后 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [rx8base](../Mazda-RX-8-SE3P-2003-Base/README.md) | SE3P | 1312 | 0.624636 | 331.30 | 30.19 / 43.85 | 27.34 / 37.20 | 23.53 / 17.43 |
| [rx8e](../Mazda-RX-8-SE3P-2003-E/README.md) | SE3P | 1312 | 0.624636 | 331.30 | 30.19 / 43.85 | 27.34 / 37.20 | 23.53 / 17.43 |
| [rx8](../Mazda-RX-8-SE3P/README.md) | SE3P | 1312 | 0.622681 | 334.35 | 26.73 / 39.93 | 23.87 / 31.28 | 17.97 / 11.52 |
| [rx8ms](../Mazda-RX-8-SE3P-2004-Mazdaspeed-II/README.md) | SE3P-MS | 1354 | 0.622681 | 334.35 | 26.73 / 40.09 | 23.87 / 31.28 | 17.97 / 11.52 |
| [rx8e06](../Mazda-RX-8-SE3P-2006-E/README.md) | SE3P | 1312 | 0.624636 | 331.30 | 30.19 / 43.85 | 27.34 / 37.20 | 23.53 / 17.43 |
| [rx840mt](../Mazda-RX-8-SE3P-2007-40th-MT/README.md) | SE3P | 1312 | 0.622681 | 334.35 | 26.73 / 39.93 | 23.87 / 31.28 | 17.97 / 11.52 |
| [rx840at](../Mazda-RX-8-SE3P-2007-40th-AT/README.md) | SE3P | 1312 | 0.622681 | 334.35 | 26.73 / 39.93 | 23.87 / 31.28 | 17.97 / 11.52 |
| [rx8base08](../Mazda-RX-8-SE3P-2008-Base/README.md) | SE3P-S2 | 1230 | 0.624496 | 334.35 | 26.93 / 40.99 | 24.08 / 35.05 | 20.08 / 18.02 |
| [rx8e08](../Mazda-RX-8-SE3P-2008-E/README.md) | SE3P-S2 | 1230 | 0.624496 | 334.35 | 26.93 / 40.99 | 24.08 / 35.05 | 20.08 / 18.02 |
| [rx8s08](../Mazda-RX-8-SE3P-2008-S/README.md) | SE3P-S2 | 1230 | 0.624496 | 334.35 | 26.72 / 40.65 | 23.87 / 34.71 | 19.68 / 16.46 |
| [rx8rs](../Mazda-RX-8-SE3P-2008-RS/README.md) | SE3P-RS | 1300 | 0.624496 | 334.35 | 26.52 / 40.31 | 23.66 / 34.37 | 18.36 / 14.90 |
| [rx8spirit](../Mazda-RX-8-SE3P-2011-Spirit-R-MT/README.md) | SE3P-RS | 1300 | 0.624496 | 334.35 | 26.52 / 40.31 | 23.66 / 34.37 | 18.36 / 14.90 |
| [rx8spiritat](../Mazda-RX-8-SE3P-2011-Spirit-R-AT/README.md) | SE3P-S2 | 1230 | 0.624496 | 334.35 | 26.72 / 40.65 | 23.87 / 34.71 | 19.68 / 16.46 |

本机保留各版本目录中的线稿、照片、维修资料、`.blend` 和检查图，多车共用的文件用相对链接。还原时先放回原图及照片。[车型映射](docs/versions.py)定义四个车壳。下例从项目根目录复核后期 RS，按需将 `body` 改为 `rx8`、`rx8ms` 或 `rx8s08`，`id` 改为使用该车壳的具体版本。旧的批准快照不含这些变更，工作区脚本按项目的 Blender 审核流程执行。

```sh
d=reference/blueprints/Mazda-RX-8-SE3P
work=$(mktemp -d)
body=rx8rs
id=rx8rs
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$d/docs/model.py" -- "$work/out" "$body"
python3 "$d/docs/checks.py" "$work" draft "$body"
cmp "$work/out/$body/$body-mesh.mjs" "src/js/simulation/vehicle-dynamics/$body-mesh.mjs"
node "$d/docs/assembly.mjs" "$work/game" "$id"
python3 "$d/docs/checks.py" "$work" game "$id"
node tools/car-registration-audit.mjs
node --test tests/rx8-versions.test.mjs tests/car-catalog.test.mjs tests/vehicle-windows.test.mjs tests/vehicle-dimensions.test.mjs tests/wheel-fitment.test.mjs tests/traffic-body.test.mjs
```

导出时从 Blender 米制 (X,Y,Z) 转为游戏毫米 (X,Z,−Y)。目录内的 `checks/model-*` 包含四视图及叠图、前后斜视、灯位和光源检查。各版本检查完毕后，运行 `python3 "$d/docs/overview.py"` 重建车系投影对照。驾驶辅助、触屏与键盘操作沿用全车通用逻辑，版本菜单、换轮和尾翼回归见[车辆设计规范](../../车辆设计规范.md)。
