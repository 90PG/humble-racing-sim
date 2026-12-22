# BMW X7 xDrive30d G07

`x7g07` · 2019 年欧规改款前五门七座 · 5151 × 2000 × 1805 mm · 轴距 3105 mm · 前后悬 874 / 1172 mm

[宝马 2018 年 10 月技术表](docs/spec.pdf#page=5)（[原件](https://newsroom.bmwgroup.com/americas/download/839e8bef-addf-4830-97f6-1f4801bdcc56/20260817105422817-247.pdf)）第 5–6 页列出 DIN 质量 2370 kg、前后轮距 1684 / 1705 mm、离地间隙 221 mm、风阻系数 0.33、迎风面积 3.00 m²、八速齿比和 3.077 主减速比。2993 cm³ B57 柴油直六在 2000–2500 rpm 输出 620 N·m，4000 rpm 达到 195 kW（265 PS）。原厂最高车速 227 km/h。扭矩平台外插值、转速限制、四驱分配、制动盘及悬挂参数为游戏估算。

## 图纸与标定

[Drawing Database](https://drawingdatabase.com/bmw-x7-2019/) · [原始 GIF](source-x7.gif) · [原始网址](https://drawingdatabase.com/wp-content/uploads/2018/12/BMW_X7_2019.gif)

1916 × 2599 px 原图按下表裁切，车头向左，未镜像或拉伸。侧视同侧有两个把手和独立后门，B 柱与实车后斜照对应。前后图共用同组五门尺寸线，接地点齐平，按宽度对齐后镜体和车顶位置接近。侧视轴距与车长比 1117 / 1854 ≈ 0.6025，与标称 3105 / 5151 接近。俯视车身左右对称，前后端未见明显透视汇聚。

视图 | 裁切左上角 px | 分图基准 px | 实装叠图
--- | --- | --- | ---
[正](front.png) | 0, 870 | 中线 424，地面 693，718 px 对应车宽 | [正](checks/overlay-game-front.png)
[后](rear.png) | 937, 870 | 中线 535，地面 693，718 px 对应车宽 | [后](checks/overlay-game-rear.png)
[侧](side.png) | 0, 0 | 轮心横坐标约 347.5、1464.5，地面 690 | [侧](checks/overlay-game-side.png)
[俯](top.png) | 0, 1740 | 中线 y=421，车头 x=37，全长 1854 px，轴中点按前悬加半轴距定位 | [俯](checks/overlay-game-top.png)

## 实车参考

BMW 首发相册，同代改款前五门车。各图动力及选装包未逐台确认，仅用于外形和配色参考。原配四轮 8.5J × 20、275/50 R20。A 款简化发布图的密双辐，B 至 D 为十叶、双五辐和网辐，轮圈升级组合及漆色为游戏近似。仪表参考座舱图的对向数字刻度。

- [cockpit](photos/cockpit.jpg) · [BMW P90326020](https://content.presspage.com/uploads/3243/05197279-495a-4309-8403-91e02b9f5fe7/500_P90326020_highRes_the-first-ever-bmw-x.jpg)
- [wheel](photos/wheel.jpg) · [BMW P90326021](https://content.presspage.com/uploads/3243/08519a02-c8f3-4c11-9895-3b74c8d8fde0/500_P90326021_highRes_the-first-ever-bmw-x.jpg)
- [front-quarter](photos/front-quarter.jpg) · [BMW P90326027](https://content.presspage.com/uploads/3243/75213c0b-9e97-4fe0-bf07-eeda34968b7b/500_P90326027_highRes_the-first-ever-bmw-x.jpg)
- [rear-quarter](photos/rear-quarter.jpg) · [BMW P90326030](https://content.presspage.com/uploads/3243/6a773881-8244-4719-9128-3d1201053f68/500_P90326030_highRes_the-first-ever-bmw-x.jpg)
- [rear](photos/rear.jpg) · [BMW P90326031](https://content.presspage.com/uploads/3243/b9bbd607-bd14-44ab-a505-6cd143a08bd5/500_P90326031_highRes_the-first-ever-bmw-x.jpg)
- [rear-left](photos/rear-left.jpg) · [BMW P90326041](https://content.presspage.com/uploads/3243/15473afe-0256-4dbe-9805-2c003b538205/500_P90326041_highRes_the-first-ever-bmw-x.jpg)

## 建模与装配

[Blender 场景](docs/G07.blend) · [建模脚本](docs/model.py) · [装配提取](docs/assembly.mjs) · [投影检查](docs/checks.py)

沿用项目 Cayman 的网格构造与导出工具，重设 G07 全部站位。车顶向后延伸到尾门，侧窗按规范连成一片，车顶两侧保留银色纵轨，省略尾门饰条。相对[初稿](checks/model-before.png)，收窄车顶、调整后肩转折和尾灯内角，双肾格栅仅保留两块深色轮廓。[实装叠图](checks/model-overlay.png)中橙色为线稿，蓝色为游戏网格。灯角、后杠下缘、镜座和轮眉为折面近似。

按 (X, Z, −Y) 换轴导出毫米坐标和材质索引，玻璃单独保留法线。游戏原厂车身 **500 个三角面**，含行李架、后视镜、底板、内衬和灯组，不计车轮。实装顶点与导出最大差异小于 0.00012 mm。[灯角](checks/model-lamps.png) · [四角投影](checks/model-quarters.png) · [后斜视](checks/model-rear-quarters.png) · [转光检查](checks/model-light.png)

[四张实车照片与游戏模型](checks/model-photo-comparison.png) · [实车轮廓叠图](checks/model-photo-outline.png) · [每隔 30° 环视](checks/model-orbit.png)

[行李架四视图叠图](checks/model-rails.png) · [正视图修改前后](checks/model-front-revision.png)

按图纸分别标定车顶和行李架。原车规格和游戏车顶基准保留 1805 mm，纵轨最高点按侧视图 y≈21 px、正视图 y≈25 px 取离地 1860 mm。两根银色纵轨各用 8 个三角面，与车顶共边。纵向从两轴中点前方 121 mm 延伸到后方 2018 mm，轨顶距中线从 551 mm 收至 524 mm。侧面两端用斜面过渡，横截面用折线近似圆弧。实装检查从上方分别投射五道射线，核对两侧材质、轨高与前后收尾。

为纵轨腾出 16 面，合并前后轮拱的部分折面并简化后轮内衬。四处轮口保留九点边界，前轮内衬保留转向空间。后牌照移到两灯之间，中心离地 1043 mm，合并为一块平面。

按[正视底图](checks/overlay-game-front.png)重新收窄上车身，见[改前与改后对比](checks/model-front-revision.png)。前段纵轨外侧的车顶折点半宽为 586 mm，风挡下角由 (827, 1168) 改为 (795, 1232) mm。前杠中部下沿由 390 mm 降至 315 mm，外侧接近 291 mm，底板在杠后收起。镜壳前盖改用三角面，腾出的 4 面用于两侧进气口的转角。

青线表示含轮胎的游戏模型外轮廓。按轮心、灯端和玻璃角点估算四张实车照片的机位与焦距。后视镜、车顶行李架和保险杠下沿仍有偏差。另将早期 550 面版本和含行李架的 500 面版本单独正交投影，俯仰角取 −5°、8°、25°，方位角每隔 5° 取样，共 216 组。按每像素 4 mm 统计两版剪影的差异面积占并集的比例，平均 2.44%，最大 3.92%。这一项只衡量改模前后的变化。

在项目根目录用已核准的启动器运行 `/Users/junhao/.codex/blender-racing/export BMW-X7-G07`，最后一行是独立输出路径。启动器使用已核准快照。修改过脚本的版本按项目 AGENTS.md 走工作区脚本审核流程，确认导出数据后再同步网格和场景。以下命令使用临时目录保存工作区版本导出及检查结果。

```sh
d=reference/blueprints/BMW-X7-G07
work=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$d/docs/model.py" -- "$work/out"
python3 "$d/docs/checks.py" "$work" draft
# 核对后将导出的 x7g07-mesh.mjs 同步到 src/js/simulation/vehicle-dynamics 再执行下两行。
node "$d/docs/assembly.mjs" "$work/game"
python3 "$d/docs/checks.py" "$work" game
```

## 侧面折线与反光

[前翼子板与尾灯，上旧下新](checks/model-wing-revision.png) · [整车侧面，上旧下新](checks/model-side-flow.png) · [四个方向打光](checks/model-light.png)

前轴处腰线离地约 902 mm，向后延伸到后轴处约 974 mm。前灯尖下方、车门上方、后肩和 D 柱分别按共面边界取点。尾灯侧面与后向灯面沿包角相交。灯罩和车漆保留硬边，只有同一块玻璃使用连续法线。实装测试从两侧分别投射射线，检查同一板面内的法线和面间高差。

对比图使用相同的相机和灯光，红色灯罩按各面朝向打光。复查其他版本时，可在同步新网格前用 `node "$d/docs/assembly.mjs" "$work/beforeSideGame"` 保存旧版实装数据，再按上文命令生成新版对比图。

## 侧面与尾灯复核

[正侧实装，上旧下新](checks/model-profile-revision.png) · [后肩](checks/model-shoulder-revision.png) · [车头](checks/model-nose-revision.png) · [排气口](checks/model-exhaust-revision.png) · [灯罩](checks/model-lenses-revision.png)。局部对比均为左旧右新，叠图蓝线表示游戏轮廓，橙线表示原稿。

- 后轮拱最高点与侧窗后方之间为两块共边平板，向尾灯收进约 5.8°。在两侧的 1045、1095、1125 mm 高度分别取六处射线，检查同一平板上的法线。后轴上方侧窗下沿由约 1210 mm 抬至 1266 mm，接近侧视分图 y=236 的玻璃边界。后风挡下角半宽调整至 744 mm，窗边折点半宽 607 mm，保留车顶短唇。
- 侧视图 x=95、160、210、310、410、470 处，机盖高度依次约 1076、1129、1159、1192、1220、1237 mm。重定机盖前缘、前风挡根部和进气口，双肾格栅折面随鼻尖转折。
- 后杠最大突出量由离地 1000 mm 移至 620 mm，排气口随下沿收回。左右排气口外框离地 417–527 mm，原版为 482–598 mm。侧面中心附近可见开口约在分图 x=1820–1860，向上后掠。简化隐藏的轮拱内衬与底板，保留九点外轮眉。
- [尾灯三视图](checks/model-tail-three-views.png)按后、侧、俯排列，俯视局部旋转 90°。参考正后与后斜实车照区分横向镀铬条和灯罩，保留灯罩上沿台阶、内侧尖端和外侧包角。俯视 x≈1710、y≈107 对应灯罩前端约 2225 mm 纵距、875 mm 半宽。侧视车尾最末端窄条对应横向饰条，未并入红色灯面。下表为两侧游戏射线检查的近似边界，横向为距中线距离，纵向为距两轴中点距离。

离地高度 mm | 横向 mm | 纵向 mm
--- | --- | ---
1075 | 380–870 | 2330–2615
1110 | 330–880 | 2240–2630
1140 | 286–884 | 2231–2641
1190 | 578–860 | 2270–2590
1210 | 605–840 | 2325–2590

**侧视后缘复核。** [BMW 原厂尺寸图第 12 页](docs/spec.pdf#page=12)中，按嵌入原图左上角为原点，前后轴中心横坐标约为 310、1227 px，地面纵坐标约为 1320.4 px。以轴距 3105 mm 换算，离地 1140、1190 mm 对应第 984、969 行。排除突出的镀铬条后，灯罩后缘横坐标约为 1550.6、1536.1 px，距两轴中点约 2648、2599 mm。测试采用这两个图纸读数，保留 ±15 mm 检查范围。上表记录实装射线结果。

旧基准 2658、2567 mm 对应 `f65c5e1` 之前的网格。该提交调整了同一款改款前 G07 的尾灯折面，实装后缘分别前移 17 mm、后移 23 mm。

## 双肾格栅与灯罩复核

[修改前四视图](checks/model-before-lamp-revision.png) · [修改后四视图](checks/model-overlay.png) · [原灯罩](checks/model-lamps-before.png) · [现灯罩](checks/model-lamps.png) · [原四角投影](checks/model-quarters-before.png) · [现四角投影](checks/model-quarters.png)

双肾格栅去掉独立亮边和竖条，每半边保留两块相连的深色折面。按线稿外壳取点，白、红灯面各自连续，不画灯芯和穿过尾灯的镀铬饰条。下列坐标取自分图，正后视均量画面右半侧。

- 前灯靠格栅的内边由约 470 mm 移到 424 mm。正视内侧 x≈576、y≈347–379，下沿在 x≈643 附近下探到 y≈386。侧面灯尖从原来的 x≈170 延长至 x≈238，向前轮拱后掠。
- 尾灯原下缘离地 990 mm，抬至约 1054 mm。后视内尖角约 (632, 279)，沿上边到 (726, 279) 再抬到 (757, 255)，外肩上缘约 (834, 256)。侧面最前端约 (1708, 282)。同步修改后杠折线、后窗下沿和灯肩共边。
- 用实装网格在前灯 867、910、950、987 mm 和尾灯 1075、1110、1140、1190、1210 mm 高度分别从两端和两侧投射检测射线，核对灯罩截面的内外边界。转向灯和前灯光源跟随新灯面。

## 后风挡复核

[正后与后斜对比，左旧右新](checks/model-rear-window-comparison.png) · [原后视叠图](checks/overlay-before-window-rear.png) · [现后视叠图](checks/overlay-game-rear.png) · [原侧视](checks/overlay-before-window-side.png) · [现侧视](checks/overlay-game-side.png) · [原俯视](checks/overlay-before-window-top.png) · [现俯视](checks/overlay-game-top.png)

按后视分图的玻璃外边界取点，保留整片玻璃，省略黑色丝印内圈和雨刷。原上角半宽 720 mm、下角 751 mm，窗框近乎竖直。改后上角约 (344, 86) 和 (726, 86) px，半宽 532 mm，向下经过半宽 617 mm 的折点，底角约 (270, 226) 和 (800, 226) px，半宽 737 mm。原来车顶末端直接接玻璃，现分出一体短唇。侧视中线沿车身方向，玻璃上沿约 x=1720，短唇末端 x=1750，折合约 84 mm。玻璃下沿中央离地 1292 mm，比灯组修订版高 12 mm。

后风挡修订时保留了当时的侧窗和灯组，后续侧面修订见上文。后风挡在离地 1320、1600、1680 mm 三个截面检查左右半宽，并检查中线倾角和车顶伸出量。

## 游戏核对

车库原厂显示 2370 kg、265 PS @ 4000 rpm、620 N·m。游戏柏油路 0–100 km/h 估算 7.92 秒，原厂技术表第 6 页为 7.0 秒。保留原厂峰值和齿比，起步、换挡和轮胎沿用游戏物理。已在 1440 × 900、844 × 390、667 × 375 下检查四驱 SUV 筛选、X7 30d G07 搜索和车库预览。自动检查包含前后灯 0° / 35° 遮挡、车窗共边、车流玻璃法线和改装隔离。
