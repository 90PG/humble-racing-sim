# 简陋赛车模拟器

## 新西兰全国卫星版

默认构建使用当前工作区的源码。需要 Node.js 22.13 或更新版和 `maps/` 下的新西兰地图包。地图包不随 Git 分发，生成流程见[全国地图](tools/nz-map.md)。

```sh
npm ci
npm run preview
```

`npm run preview` 会先构建，再监听源码变更；重建完成后刷新浏览器即可看到更新。默认端口为 8137，其他站点的端口见[站点说明](tools/sites.md)。

打开[全国地图](http://127.0.0.1:8137/)，也可直接试驾 [Hutt Road 分合流](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.262632,174.786638) 或 [Upper Hutt 的 SH2 山路](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.107950,175.211113)。`at` 按纬度、经度指定区域内的起点，会吸附到附近的道路。影像需要联网，`imagery=0` 可单独检查几何。

在新西兰地图的惠灵顿大区搜索 `NZPP` 或 `赛斯纳`，也可[从 Kāpiti Coast Airport 西停机坪出发](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-40.9014322,174.9852425&light=day&weather=dry)。车辆面向停放的 Cessna 172。在该停机位附近按 J 切换到这架飞机，C 切换襟翼，再按 J 回到汽车。[查看桨叶旋向与机身叠图](reference/blueprints/Cessna-172S/checks/model-views.html)。机场按本地 OpenStreetMap 数据和 [NZPP 地面活动图](https://www.aip.net.nz/assets/AIP/Aerodrome-Charts/Paraparaumu-NZPP/NZPP_53.1.pdf) 简化，标线和高度仅供游戏。模型采用 [Skyhawk 外形尺寸](https://cessna.txtav.com/en/piston/cessna-skyhawk)。[机模代码](src/js/presentation/three-renderer/322-cessna.js) 中的 `nzCessna172(add,prop)` 可分别输出机身与螺旋桨，局部 +Z 朝机头，Y=0 为轮胎接地面。运行 `node --test tests/nzpp.test.mjs` 检查尺寸与地面接触。

可直接试驾 [Johnsonville Road 下穿](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.227349,174.807841)、[Karori 低净空隧道](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.287542,174.756223) 和 [Helston 环岛](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.220665,174.807793)。[道路生成与数据范围](tools/nz-map.md#道路生成)说明了洞口、建筑避让、环岛、河道和乡道测宽的处理方式。

**200 MB 上限只适用于 ZCode 部署包。** 两种版本都从本机已生成的 `maps/` 读取地图。

| 用途 | 命令 | 输出 |
| --- | --- | --- |
| 本地试驾 | `npm run build` | `.zcode-site/stage-wellington/`，优先使用随包的高程、走廊和精测成果 |
| ZCode 打包 | `npm run build:zcode` | `.zcode-site/stage-wellington-zcode/` 及同名 ZIP。浏览器按位置下载近景高程并缓存，站点包含全国路网和基础地形 |

用 `node build.js --check` 验证本地预览。ZCode 默认使用已提交的 HEAD。用 `npm run build:zcode -- --ref origin/main` 可指定本地已有的 Git 版本。运行 `PORT=8148 .zcode-site/stage-wellington-zcode/start.sh` 可[在本机预览部署包](http://127.0.0.1:8148/)。详见[构建与测试](tools/nz-map.md#本地地图和-zcode-部署包)和[体积与断网实测](tools/nz-map-roadmap.md#15-本地版与-zcode-实测)。

### 惠灵顿山地车路网

[山地车开发进度与后续计划](reference/makara-peak/bike/README.md#开发进度与后续计划) · [公园路面与测绘精度](reference/makara-peak/README.md#路面横断面)

山地车可选 **Polygon Siskiu T7（M，27.5 英寸软尾）** 和 **Polygon Xtrada 7（M，29 英寸硬尾）**。详见[厂家数据和游戏设定](reference/makara-peak/bike/README.md)。

在新西兰地图选择惠灵顿的 **Mākara Peak 山地车公园**。汽车从 South Karori Road 入口出发，在车库选择“自行车 → 软尾山地车”则从 Koru 出发。也可在暂停地图搜索 `Makara` 或“马卡拉”，点击“骑软尾出发”。线路名、吊桥和山顶可单独搜索和传送。

开放世界共 669 段，约 370.74 公里，含共用道和道路接驳。以下入口可直接骑行。

从 Skyline 北端经 Erlestoke Crescent、Middleton Road 和 Ara Tawa 可进入北部路网。经 Takapu Road 接 Belmont，再沿 Lower Hutt 的街道和共用道前往 Wainuiomata。

[Rangituhi · Spicer Link](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.14186132,174.82726659) · [Rangituhi · Te Ara Utiwai - Section 1](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.13646759,174.82774309) · [Rangituhi · Chimney Sweep](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.14328216,174.81937088)

[Belmont · 4 Degrees](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.17527675,174.89067207) · [Belmont · Bull Run](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.17759906,174.90104100) · [Belmont · Weta](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.17698415,174.89541738) · [Belmont · Kilmister Track](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.17446149,174.90967352)

[Wainuiomata · Jungle Gym](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.24957501,174.92633955) · [Wainuiomata · Freewheel](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.23396403,174.92940228) · [Wainuiomata · Bee Line](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.24326941,174.92325005) · [Wainuiomata · Labyrinth](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.24291381,174.92342968)

[Karori Park · K Hole](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.27963216,174.72466731) · [Karori Park · Wahine Track](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.28144287,174.71928759) · [Kilmister Block · Chartwell Drive](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.26152052,174.75858561) · [Kilmister Block · Silversky](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.25573804,174.75746992) · [Mount Kaukau · North Ridge](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.23511741,174.78905890)

[Hawkins Hill · Car Parts](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.31146894,174.74454717) · [Hawkins Hill · Track 16](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.31143556,174.74605046) · [Te Kopahou · Tip Track](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.33177202,174.75705199) · [Te Kopahou · Red Rocks](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.33057807,174.73083784) · [Red Rocks · Ōwhiro Bay](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.34779159,174.74915050)

[Mount Victoria · Super D](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.29749825,174.79286020) · [Mount Victoria · Te Tuarā o Matairangi](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.29803679,174.79322352) · [Miramar · Jail Brake](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.29892032,174.82449538) · [Miramar · Con Air](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.29754910,174.82633013) · [Miramar · Pump Track](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.29888019,174.82393606)

**Skyline Walkway** 从 Mākara 北侧 T4 经 Mākara Saddle 和 Mount Kaukau 抵达 Churton Park，途中可转入 Old Coach Road。搜索 `Skyline` 或 `天际线` 选择入口。游戏主线约 19.31 公里，另有 Johnsonville、Ōhāriu Valley 和 Trig Lookout 分支。

[从 Mākara Saddle 出发](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.2821839,174.7176786) · [Mount Kaukau](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.234634,174.7804363) · [Old Coach Road](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.2199399,174.7947176) · [Churton Park](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.202237,174.7988179)

搜索 `Wrights Hill`、`Zealandia` 或 `Polhill` 可从新区出发。沿 Salvation → Wrights Hill Road → Parade Ground → Sanctuary Fenceline → Highbury Fling 可从西向东穿越。虚线为推断接入段。

[Salvation](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.297865,174.7249714) · [Zealandia Fenceline](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.2961472,174.7407648) · [Polhill Transient](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.2937859,174.7612583)

[从 Koru 骑行](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.2975075,174.72184981) · [Peak Flow 下坡](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.28868186,174.70720691) · [Wild at Heart 吊桥](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.29253475,174.70774295)

**规划骑行**　骑山地车到线路附近（25 米内），暂停后在大地图搜索或点击目标线路，选“规划骑行”。从 Koru 搜索 Peak Flow 可自动组合上山、下坡与返程。橙色表示爬升段，青色表示下降或平路。小地图提示剩余距离、下一段名称和前方障碍。点“取消导航”可清除路线。

[SWIGG](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.29574741,174.71736603) · [North Face](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.28837594,174.70727209) · [Peak Flow 发卡弯前](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.29258032,174.71122768) · [Gnarleys](http://127.0.0.1:8137/?stage=nz-wellington&car=mtb&drive=manual&autostart=1&at=-41.28372241,174.71491871) · [点云与视频复核说明](reference/makara-peak/survey.md)

W 踩踏，松开滑行。A / D 转向，S 刹车，空格跳起，Q / E 左右移重，C 切换车把视角，R 在附近线路复位。手动骑行时由玩家控制转向和移重。

[线路清单和建模说明](reference/makara-peak/README.md)记录测绘来源、暂拟段、[车辆几何和动力参数](reference/makara-peak/bike/README.md)。

### 实况时段与天气

以下是单机设置。进入[惠灵顿多人道路房](#wellington-road-room)后，以房主选择的时段、天气和车流为准。

在「设置 → 驾驶环境」里，可以分别把「时段」和「天气」设为「实况」。[试驾惠灵顿实况](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&light=live&weather=live)。时段按车辆所在位置、设备时钟和地图当地时区计算日出日落、太阳和月亮的方位与月相。天体计算可离线运行，日出日落按无遮挡的地平线估算，山脊和建筑可能挡住日月。

天气取自 [Open-Meteo](https://open-meteo.com/)，使用游戏内坐标。附近数据每 10 分钟刷新，离采样点超过约 3 公里时重新取样。短时断网会沿用 15 公里内最近获取的有效数据，最多保留 20 分钟，之后平滑切回赛段模拟。面板显示数据来源，风、雾、云量、降水和路面状况逐步变化。没有地理坐标的虚构赛段采用惠灵顿天空和赛段模拟天气。

### 车辆与轮组

主页「车辆」和「车库」共用筛选条件。可用中英文名称、原型品牌和代号搜索，例如 `宝马 335i`、`Civic`、`EK9`。快捷分类包括公路性能、轻量运动、拉力越野、日常家用、商用、混动与纯电。展开「筛选」可组合品牌、车身、驱动、动力类型、气缸数、马力、车重和性能改装。选项旁的数字表示保持其余条件时能找到的车辆数。

马力、车重、推重比和柏油路 0–100 km/h 加速按当前配置排序。性能改装按动力、轻量化、制动、差速器和悬挂的升级档位判断。筛选不会更换出战车。返回车库列表时会按改装后的数据重新匹配，刷新页面后恢复默认顺序和全部车型。

**选版本**　同代的不同排量、年份和改款可从同一张车型卡打开。对比年份、市场、变速箱、马力、扭矩和重量，点整行选车，点右侧「自定义」单独改装。键盘用 ↑ ↓ 选版本、← → 切换选用和改装、Enter 确认、Esc 退出。筛选器按具体版本计数，仅剩一个版本时可直接选车。原有存档和成绩仍然分开保存。

搜索 `E9x` 可以比较 [BMW 3 系四种车身的 15 个版本](reference/blueprints/BMW-E92-335i/docs/E9x.md)。E90 三厢可选 323i、335i 和 M3。E91 旅行、E92 双门、E93 敞篷各有前期 325i、后期 330i 和前期 335i。E92 另有 335d 和 M3。E93 另有 M3，四个版本均为开篷状态。搜索 `S65` 可直接比较三款 M3，搜 `E9x 330i LCI` 可看三款改款车。

`E46` 有 11 台车。M3 双门有独立入口，敞篷卡可选 330Ci M Sport 和 M3。其余四张卡均可选择前后期。双门为 330Ci 和 330Cd M Sport，三厢和旅行版为 325i 和 330i M Sport，Compact 为五速 325ti 和六速 325ti M Sport。四代飞度各有一张卡，458 Italia 与 458 Speciale 也各自保留入口。

搜索 `MX5` 可找到四代二十一款敞篷车。NA 可选 1.6 标准版和 1.8 Spec V。NB1 / NB2 和 NC1 / NC2 / NC3 各按代际合在一张卡内。搜索 `NCEC` 可以比较 [NC1（2005）、NC2（2009）和 NC3（2014）](reference/blueprints/Mazda-MX-5-NC1/checks/model-compare.html)。原 `nc` 存档继续对应 NC3。四代 MX-5 和 S2000 均为右舵。

[ND 软顶](reference/blueprints/Mazda-MX-5-ND/README.md)和 [ND RF 电动硬顶](reference/blueprints/Mazda-MX-5-ND-RF/README.md)各有一张选车卡。输入 `ND 软顶` 可比较八款，`ND RF` 可看三期日规 2.0 RS，`ND3 2.0` 可比较 SP、MSR、MSR 12R 和 RF RS。原 `nd` 存档仍对应日规 ND3 2.0 Spirit Racing。软顶优先采用日规，缺少对应排量时采用新西兰规格。

驾驶时按 **O** 或点 **车顶** 开合。ND 软顶默认开篷，开篷 2.4 秒、关篷 2.8 秒。RF 默认闭篷，开关各 13 秒，打开后保留两侧后拱。[开合动画与线框对照](reference/blueprints/Mazda-MX-5-ND-RF/checks/model-compare.html) · [ND 车身重建前后对照](reference/blueprints/Mazda-MX-5-ND/checks/model-compare.html)

[本田 S2000 AP1](reference/blueprints/Honda-S2000-AP1/README.md) 默认开篷。驾驶时按 **O** 或点 **车顶** 开合电动软顶，单程约 6 秒。车库的 **自定义 → 外观 → 车顶类型** 可换装 **可拆硬顶 DHT**。装上硬顶后隐藏开合按钮，切回软顶即可恢复。

NA 两款翻灯白天默认收起，天暗后自动升起并点亮，天亮后收回。驾驶时按 **L** 或点工具栏「翻灯」手动切换，手机横屏先展开菜单。再按一次或等到下一次晨昏转换即恢复自动。升降约 0.46 秒，中途可反向。选车卡固定展示升灯外观。

搜索 `福克斯RS` 或 `Focus RS` 可选[福特福克斯 RS Mk3](reference/blueprints/Ford-Focus-RS-Mk3/README.md)。2016 年欧规五门版，2.3 EcoBoost、350 PS、四驱六速手动。手动驾驶时按 **K** 或点击工具栏「漂移」切换原厂漂移模式。[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=focusrs&drive=manual&autostart=1&imagery=0)。

搜索 `EF8` 或 `EF9` 可选 1989 年日规 [CR-X SiR](reference/blueprints/Honda-CR-X-EF8/README.md) 和 [Civic SiR](reference/blueprints/Honda-Civic-EF9/README.md)。两车均为 B16A、160 PS、前驱五挡手动。EF8 采用 2300 mm 轴距和双层后窗，EF9 采用 2500 mm 轴距和三门掀背车身。

搜索 `EP3` 可在同一张本田思域 Type R 车系卡里选择[2001 前期](reference/blueprints/Honda-Civic-EP3-2001/README.md)和[2004 后期](reference/blueprints/Honda-Civic-EP3-2004/README.md)。两款均为日规三门版，K20A、215 PS、前驱六速手动，分别保存调校和圈速。后期采用分体下进气口，两期均保留单色灯罩轮廓。

搜索 `B18C` 可找到日规 Integra Type R 三门 DC2 和四门 DB8。每张卡片都能切换前后期，独立保存漆色、轮圈、尾翼和调校。四款均为 200 PS、前驱限滑、5MT。同年款 DB8 比 DC2 长 145 mm，轴距多 50 mm，重 40 kg。[四款整车对照](reference/blueprints/Honda-Integra-DB8/checks/model-variants.png) · [轮毂近照](reference/blueprints/Honda-Integra-DB8/checks/model-wheels.png)

- **96 spec.R 前期**（1995 年首发）采用 15 × 6J 八辐四孔轮圈、195/55 R15 轮胎和 4.400 终传。搜 `4stud` 可选 [DC2 1060 kg](reference/blueprints/Honda-Integra-DC2-1995/README.md) 或 [DB8 1100 kg](reference/blueprints/Honda-Integra-DB8-1995/README.md)。
- **98 spec.R 后期**采用 16 × 7J 十辐五孔轮圈、215/45 R16 轮胎和 4.785 终传，前后制动盘加大，后杠牌照槽向两侧延伸。搜 `5stud` 可选 [DC2 1100 kg](reference/blueprints/Honda-Integra-DC2/README.md) 或 [DB8 1140 kg](reference/blueprints/Honda-Integra-DB8/README.md)。

搜索 `DC5` 可在同一卡片切换六款 Integra，车漆、轮圈、尾翼和调校分别保存。搜 `DC5 Type R 2001` 可比较日规和澳新前期 R，搜 `DC5 澳新` 可比较当地前期 R 和后期 S，搜 `DC5 Type S` 可比较日规 5MT 和澳新 6MT。澳洲和新西兰本地新售车合并显示，日规进口车按日本原版选择。[六款原厂车色与漆号](reference/blueprints/Honda-Integra-DC5-Type-S-AU-NZ/README.md#dc5-原厂车色)

- 两款日规 Type R 6MT 均为 220 PS。[2001 年前期 LA-DC5](reference/blueprints/Honda-Integra-DC5/README.md) 重 1180 kg，双弧灯沿、金属色仪表。[2004 年后期 ABA-DC5](reference/blueprints/Honda-Integra-DC5-2004/README.md) 重 1190 kg，平直灯沿、白底仪表。[整车对照](reference/blueprints/Honda-Integra-DC5-2004/checks/model-generations.png) · [后杠对照](reference/blueprints/Honda-Integra-DC5-2004/checks/model-rear-detail.png) · [本地试驾前期](http://127.0.0.1:8137/?stage=nz-wellington&car=dc5&drive=manual&autostart=1&imagery=0) · [本地试驾后期](http://127.0.0.1:8137/?stage=nz-wellington&car=dc5fl&drive=manual&autostart=1&imagery=0)。
- [2001 年澳新前期 Type R 6MT](reference/blueprints/Honda-Integra-DC5-Type-R-AU-NZ/README.md) 使用 K20A2，147 kW（200 PS）、192 N·m、1190 kg。密齿六挡和前桥 LSD 与日规 R 相同，配 16 英寸五辐轮圈、普通前卡钳和 260 km/h 仪表。搜 `DC5 Type R 澳新` 可选中。[两款前期 R 对照](reference/blueprints/Honda-Integra-DC5-Type-R-AU-NZ/checks/model-markets.png) · [本地试驾澳新 R](http://127.0.0.1:8137/?stage=nz-wellington&car=dc5raunz&drive=manual&autostart=1&imagery=0)。
- [2001 年日规 iS 5MT](reference/blueprints/Honda-Integra-DC5-iS/README.md) 是日规 Type S 的前身，160 PS、1170 kg，15 英寸轮盖、原厂无尾翼。搜 `DC5 iS` 可直接选中。[改款前后对照](reference/blueprints/Honda-Integra-DC5-iS/checks/model-facelift.png) · [本地试驾 iS](http://127.0.0.1:8137/?stage=nz-wellington&car=dc5is&drive=manual&autostart=1&imagery=0)。
- [2004 年日规 Type S 5MT](reference/blueprints/Honda-Integra-DC5-Type-S/README.md) 为 ABA-DC5，160 PS、1200 kg，低尾翼、银色五辐轮圈和 8000 转白底仪表。搜 `DC5 Type S 5MT` 可直接选中。[Type R 与 Type S 对照](reference/blueprints/Honda-Integra-DC5-Type-S/checks/model-trims.png) · [本地试驾日规版](http://127.0.0.1:8137/?stage=nz-wellington&car=dc5s&drive=manual&autostart=1&imagery=0)。
- [2005 年澳新 Type S 6MT](reference/blueprints/Honda-Integra-DC5-Type-S-AU-NZ/README.md) 采用 K20Z1，154 kW、194 N·m、1230 kg，带玻璃天窗、低尾翼和 260 km/h 白底仪表。搜 `DC5 Type S 澳新` 或 `K20Z1` 可直接选中。[两款 Type S 对照](reference/blueprints/Honda-Integra-DC5-Type-S-AU-NZ/checks/model-markets.png) · [本地试驾澳新版](http://127.0.0.1:8137/?stage=nz-wellington&car=dc5saunz&drive=manual&autostart=1&imagery=0)。

搜索 `FD2` 或 `FD2R` 可选[本田思域 Type R 四门版](reference/blueprints/Honda-Civic-FD2/README.md)。2007 年日规，K20A、225 PS、前驱六挡手动。车库「外观」支持拆除原厂翼、换街道翼或 GT 翼。[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=fd2&drive=manual&autostart=1&imagery=0)。

搜索 `FL5` 或 `K20C` 可选[本田思域 Type R 五门版](reference/blueprints/Honda-Civic-FL5/README.md)。2022 年日规，前驱六挡手动，330 PS、420 N·m。默认冠军白，可拆原厂高翼。在「仪表盘」选择「个性」可用 +R 式横向转速条。[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=fl5&drive=manual&autostart=1&imagery=0)。

搜索 `GRS184` 或 `184皇冠` 可选[丰田 Crown Athlete G Package](reference/blueprints/Toyota-Crown-Athlete-GRS184/README.md)。2005 年日规，3.5 L V6、315 PS、后驱六挡自动。[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=grs184&drive=manual&autostart=1&imagery=0)。

搜索 `Majesta 186`、`UZS186` 或 `皇冠` 可选[丰田 Crown Majesta C-type](reference/blueprints/Toyota-Crown-Majesta-S180/README.md)。2004 年日规，4.3 L V8、280 PS、后驱六挡自动。[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=majesta04&drive=manual&autostart=1&imagery=0)。

搜索 `X7 30d`、`G07` 或 `B57` 可选[宝马 X7 xDrive30d](reference/blueprints/BMW-X7-G07/README.md)。2019 年欧规七座，3.0 L 直六柴油、八速自动、四驱。[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=x7g07)

搜索 `SQ7` 可选[奥迪 SQ7 TDI 4M](reference/blueprints/Audi-SQ7-4M/README.md)。2017 年德规七座，4.0 L V8 柴油、435 PS、900 N·m，quattro 四驱配八挡 tiptronic。[本地试驾](http://127.0.0.1:8137/?stage=nz-wellington&car=sq7&drive=manual&autostart=1&imagery=0)。

搜索 `987` 或 `卡曼` 可选美规 [Cayman 2.7](reference/blueprints/Porsche-Cayman-987/README.md)（2007，248 PS，5MT）和 [Cayman S 3.4](reference/blueprints/Porsche-Cayman-S-987/README.md)（2006，299 PS，6MT）。两车均为中置后驱水平对置六缸。[试驾 2.7](http://127.0.0.1:8137/?stage=nz-wellington&car=cayman98727&drive=manual&autostart=1&imagery=0) · [试驾 S](http://127.0.0.1:8137/?stage=nz-wellington&car=cayman987&drive=manual&autostart=1&imagery=0)

在车库搜索 `RX8`、`SE3P` 或 `13B-MSP`，或[直接打开 RX-8 的 13 个版本](http://127.0.0.1:8137/?stage=nz-wellington&car=rx8&lang=zh&fast=1#/garage?stage=nz-wellington&car=rx8&list=1&view=make&q=RX8&versions=rx8base)。可按年份、变速箱或版本名筛选，详见[日规车系参数与外形对照](reference/blueprints/Mazda-RX-8-SE3P/series.md)。原有 `rx8` 保留为 [2003 Type S 6MT](http://127.0.0.1:8137/?stage=nz-wellington&car=rx8&drive=manual&autostart=1&imagery=0)，可直接试驾 [2008 Type RS](http://127.0.0.1:8137/?stage=nz-wellington&car=rx8rs&drive=manual&autostart=1&imagery=0) 和 [SPIRIT R 6AT](http://127.0.0.1:8137/?stage=nz-wellington&car=rx8spiritat&drive=auto&autostart=1&imagery=0)。

搜索 `787B`、`R26B` 或 `四转子` 可选[马自达 787B](reference/blueprints/Mazda-787B/README.md)。在[车库涂装页](http://127.0.0.1:8137/?car=787b&imagery=0&fast=1#/garage?car=787b&edit=787b&section=paint)可切换默认的橙绿菱格和白蓝条带，两款都省略车号与赞助商文字。[两款涂装预览](reference/blueprints/Mazda-787B/checks/model-liveries.png)

搜索 `GT86 2012` 或 `ZN6` 可选[日规 86 GT Limited](reference/blueprints/Toyota-GT86/README.md)，搜索 `GR86` 或 `ZN8` 可选[日规 GR86 RZ](reference/blueprints/Toyota-GR86/README.md)。两代均为六速手动后驱，轮组、车漆和改装分别保存。

在「车库 · 自定义」选择车型，点击轮组旁的「尾翼 ↓」跳到「外观」。用左右箭头或菜单切换款式，点「拆除」卸下外置翼，回转箭头恢复原厂。驾驶中也可以在车库的「外观」页操作。GT Limited 可拆原厂翼，GR86 RZ 的一体式鸭尾保留。两车都能选车身同色低翼或哑光黑 GT 高翼。尾翼只改变外观，按车型独立保存。

搜索 `普锐斯` 或 `Prius` 可在二代 NHW20（1.5 升）和三代 ZVW30（1.8 升）之间选车。搜索 `Aqua`、`Prius c` 或 `NHP10` 可找到初代 Aqua。三款车能独立改装，已有的普锐斯存档继续对应三代，Aqua 沿用原存档。

搜索 `GT-R` 可选日产四代日规市售车。[R32](reference/blueprints/Nissan-Skyline-BNR32/) 与 [R33](reference/blueprints/Nissan-Skyline-BCNR33/) 配五速手动，[R34 V·spec](reference/blueprints/Nissan-Skyline-BNR34/) 配六速手动，三款均为 RB26DETT。[2008 年 R35](reference/blueprints/Nissan-GT-R-R35/) 配 VR38DETT、六速双离合及前后不同宽度的 20 英寸轮胎。每代独立保存改装。

搜索 `Swift` 可对比四款日规五门前驱车。ZC21S 1.5 XS 配四速自动，Swift Sport ZC31S 配五速手动。[ZC32S 1.6 自然吸气](http://127.0.0.1:8137/?stage=nz-wellington&car=zc32s&drive=manual&autostart=1) 和 [ZC33S 1.4 涡轮增压](http://127.0.0.1:8137/?stage=nz-wellington&car=zc33s&drive=manual&autostart=1) 均配六速手动，可直接搜索车架代号或「速翼特」。

搜索 `RAV4 GX` 可找到 2016 年新西兰版 2.5 升四驱六速自动车型。搜索 `E55 AMG` 可找到 2005 年 W211 右舵四门版，原厂峰值功率为 350 kW（476 PS），对应 6100 rpm。

新增原型时，在[车型分类目录](src/js/presentation/hud/car-catalog.mjs)的 `CAR_CATALOG` 登记用途、品牌、车身和动力类型，按需在中英文目录补充别名。运行 `node --test tests/car-catalog.test.mjs` 核对覆盖和筛选规则。启动本地站后，在装有 Playwright 和 Chrome 的环境中运行 `node tests/car-filters-web.mjs` 可验证搜索、改装、选车和实驶，`SITE` 和 `CHROME` 分别指定站点地址和浏览器路径。

[车辆设计规范](reference/车辆设计规范.md)说明建模分档、车窗画法、装配和改装限制。[车型基准表](reference/blueprints/车型基准.md)列出各版本的尺寸、资料和前后轮组。进入「车库 · 自定义」可调整轮毂直径、前后胎规、轮辋宽度、轮面和颜色。各车型保留自己的原厂选项，改装轮面限于[7 个真实品牌的 18 款登记型号](reference/车辆设计规范.md#轮面选款)。点车轮可放大，左右箭头可切换款式。BMW E90 335i M-sport 的原厂 A 采用 18 英寸星形十五辐。轮组按车型保存，改装不影响道路上的同款 NPC。

<a id="wellington-road-room"></a>

### 惠灵顿多人道路房

在[新西兰站](https://nz-satellite-59uw.zai.site)选「多人在线」，创建惠灵顿大区道路房，把房间码或邀请链接发给朋友。最多 4 人，可中途加入。房主设置集合点、时段、天气和车流。大家可以分开驾驶，再在同一路口会合。

- **车流与画面**　惠灵顿按当地日期、时刻和道路重建行程。8,192 个模拟身份包括停放和等待发车的车辆。单机实况由本机查询。联机时房主计算所有玩家附近的车流、排队与碰撞，每人只绘制自己能看到的车辆。单机实况车流带入道路房时使用自动档位。
- **房主接任**　主动退出立即交接，意外断线默认保座 15 秒。超时后由最早加入且已加载好的在线玩家接任，剩一人也能继续。一名候补在内存中暂存交接状态。最后一个席位释放后清除本局事件，空房停算。
- **版本区别**　[新西兰站发布记录](tools/sites.md#nz-road-runtime)最近核对的 BUILD 为 `388c6d7`，受阻满 10 秒尝试绕行。开发版已改为 5 秒，并增加双向道路借道和单车道会车退让。部署状态以站点记录为准。

开发接手先看 [NPC 交通开发进度](reference/NPC交通开发进度.md)，再按[实施手册](reference/惠灵顿大区联机与NPC实施手册.md#melling)复现 Melling Link 客机附近缺车。设计依据见[混合驾驶计划](reference/部署版多人联机与NPC混合驾驶计划.md#on-demand)。新西兰全国同房、默认新西兰的主站、本地地图和车型包仍在[扩展计划](reference/主站与本地扩展包计划.md)中。

### 漫游交通

[试驾惠灵顿车流](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.286,174.776)。单机全国漫游的「交通流量」默认自动，出发频率随时段、降雨和周边道路密度变化。可用网址参数 `traffic=live`、`auto`、`off`、`light`、`normal`、`busy` 复测。封闭赛道和联机比赛沿用独立对手设置。

单机「实况」读取 [NZTA 的历史年平均日交通量和当前道路事件](src/js/infrastructure/live-environment.mjs)，用于估算路段繁忙程度、延误和封路。画面里的车辆与行程由游戏生成，不能据此推断现实中某辆车的位置或当前道路的准确车数。

玩家导航按预计用时选路，允许逆向使用单行道，车流越繁忙越倾向避开迎面车队。道路 NPC 按信号灯、车道方向和路口优先权行驶。玩家的漫游自动驾驶按竞速方式选线。畅通直路全油门冲刺，遇到慢车提前寻找超车空间。弯前按抓地力和制动距离减速，利用可用路宽调整走线，尽量让车身留在路面内。自动驾驶根据轮胎温度、胎压、磨耗、路面湿滑、积雪、横风和刹车热衰减调整入弯和制动时机。手动驾驶的 ESC 和 TC 档位独立保存，切换自动驾驶时使用统一的稳定与牵引控制，切回手动后仍按原档位介入。

**开发版的 NPC 绕行**　玩家停在路上时，符合条件的小车受阻满 5 秒开始找空位，未找到时每 0.5 秒重试。它们会检查同向邻道，在允许的双向路段也会检查对向来车和并回空间。环内车仍有优先权，红灯、封路和公交停站继续生效。单车道两车相互堵住且均静止至少 60 秒时，符合条件的一方可尝试安全倒车让行。

约 10% 的合资格 NPC 按驾驶员身份获得固定的超速倾向，畅通直路的目标最高为限速的 110%。弯道、天气和前车仍会限制速度。公交、拖挂和有车型限速的车辆不参与。详见[驾驶行为与定向回归](reference/惠灵顿大区联机与NPC实施手册.md#traffic-driving)。

导航栏显示剩余里程、预计用时和按设备本地时间计算的到达时刻。起步时按沿途限速、道路等级、转弯和可用路况估算。行驶后结合已走里程、全程和最近一段的实际用时调整。跨区换图或绕行时保留本次驾驶记录，取消导航或更换目的地后重新估算。

手动驾驶汽车时，短按方向键可微调，持续按住会按前轮抓地情况控制转角。松键或松开摇杆后，前轮随车速和当前转角逐步回正。主动反打会立即响应。入弯过快仍会推头，此时应减小转角、降低车速。

每款汽车的转向和定位数据保存在本车目录的 `steering*.json`。手动驾驶时，前轮接地力、机械及气动拖距、车速、转向助力和阻尼共同决定回正速度。原厂数据、同平台参考和估值的区分见[汽车转向标定说明](reference/car-steering.md)。

在车库选择「摩托车」可骑铃木 SV650 ABS、GSX-R750、V-Strom 650XT、雅马哈 MT-03 ABS、本田 Monkey 125、CBR250RR MC22、雅马哈 YZF-R1、春风 450SR 和张雪 820RR。入弯前先减速，按 A / ← 左转，D / → 右转，或向弯内推左摇杆。点按微调，按住持续压弯，松开回正。低速直接转向，提速后骑手自动反打入弯。Q / E 或右摇杆只用于移重，普通转弯无需操作。开启「骑手辅助」可限制倾角并自动移重。停车后长按刹车可倒推。显示质量包括 75 kg 骑手。九款摩托车和敞篷的 S2000、MX-5 NA6、NA8、NB、NC、ND 均可在车库自定义里显示或隐藏驾驶员，分别设置头盔和赛车服颜色。选择按车型保存，隐藏驾驶员不改变物理。

手动骑摩托时，**S / ↓ / LT** 按前后轮载荷联动制动，**空格 / 手柄 A / 触屏后刹** 单独渐进施加后刹。两者同时按下时，后轮取较大的制动请求。启用 ABS 后，后刹会给过弯和发动机制动预留抓地力。关闭 ABS 仍可能抱死。左摇杆在中央附近便于微调，右摇杆左右挂身、上推伏低、下拉坐起。身体移重需要时间，影响前后轮载荷、倾角和风阻，第一视角跟随骑手移动。支持双马达的手柄用低频提示前叉受力，高频提示后轮侧滑。

弯中轻刹可以保持压弯，前轮制动力较大时车身会趋向直立，路线可能向弯外扩张。保持转向并松刹，车身会逐渐恢复倾角。即使关闭「骑手辅助」，虚拟骑手仍负责基本平衡和反打。模型按前胎尺寸和倾角估算接地点偏移，用前轮实际纵向制动力驱动转向轴，并计算前轮转动产生的陀螺反作用。九款车分别设置前倾角和拖曳距，按原配轮胎、轮圈及刹车盘估算转动惯量。详见[摩托车转向标定与资料来源](reference/blueprints/摩托车转向标定.md)。

在「商用」里搜索「半挂」可驾驶 FUSO Shogun 530 侧帘半挂和 400 集装箱半挂，倒车时留意车头与挂车的折角。

NPC 从车库的已登记原型中抽取，与玩家共用车身和车轮。新增车辆时应同步更新 `CAR_ORDER`、`CAR_PROTO`、`CAR_SPECS`、`CAR_SHAPES` 和 `trafficValues`。车价只影响出现概率。单机全图独立行程的目标数量在关闭、稀疏、正常、繁忙时分别为 0、1024、4096、8192，受路网规模限制。单机附近最多 64 辆按详细车道轨迹行驶，手机模式最多 32 辆。[碰撞候选](src/js/application/player-motion.js)按附近车辆筛选，转动镜头不会让背后的车失去碰撞。

本地构建后，可用 Playwright 运行 `SITE=http://127.0.0.1:8137 node tests/nz-highways-web.mjs` 复测 SH1、SH2 路段。脚本在关闭车流的环境下检查实际到达、越界、碰撞、侧滑、离地和复位。可指定路段名，例如 `napier transmission`，用 `FLEET=mt03,monkey125,mc22` 选车，用 `MODES=dry,wet,rain,snow` 选择干地、湿地、旧胎途中遇雨或积雪，用 `LEVELS=0,1,2,3` 对比手动辅助档位。

附近 NPC 靠左行驶，按地图中的车道、限速、转向限制、信号灯和停让标志行驶，限速缺失时按道路等级估算。各车还受游戏车型速度上限约束（原木车 89、奶罐车 85、运畜车、厢式货车和房车 90、中巴 80、农场拖拉机 25 km/h）。[车型基准表](reference/blueprints/车型基准.md)列出底盘、尺寸、配胎和资料来源。车流根据路线和时段分配车型，原木车与运畜车走乡村，厢式货车集中在城市干道，奶罐车在清晨乡村班次出没，房车偏爱旅游公路，拖拉机只从乡村支路出发。巴士按[游戏模拟班表](src/js/world/road-network/traffic-schedule.mjs) 在两端站点间定时发班（高峰约 10 分钟、平峰 20 分钟、晚间 30 分钟），沿走向约每 480 m 设站。班距参考当地线路，游戏没有接入运营商逐班到站数据。远处行程只做简化推进。安装新版游戏时需同步更新 `maps/nz-streets.gz`，可只运行 `streets --offline`。使用 `node --test tests/nz-pilot.test.mjs tests/nz-passing.test.mjs tests/nz-traffic.test.mjs tests/nz-streets.test.mjs tests/vehicle-windows.test.mjs` 检查驾驶与车型。启动本地站后，安装了 Playwright 和 Chrome 的机器可运行 `python3 tests/nz-traffic-web.py --drive --seconds 300` 检查九个地点、车流开关和移动端布局。

实机测试使用 [驾驶基准脚本](tests/nz-drive-bench.mjs)。在临时目录安装 Playwright 和完整版 Chromium，脚本单独运行并只监听本机。下面的命令从项目根目录运行，每组行驶 60 秒，输出帧时间、车辆数量、碰撞、地图加载耗时、渲染调用和截图。设置 `IMAGERY=1` 会访问游戏使用的卫星图服务，省略它可在离线条件下复测。基准脚本默认固定画质。添加 `ADAPTIVE=1` 可以测试游戏默认的自动画质，连续出现慢帧时会先降低 3D 渲染分辨率，HUD 和车流数量不受影响。远景卫星图使用循环纹理，连续行驶中只更新变化的图幅，每帧最多上传一块 256 × 256 的远景贴图。可用 `PROFILE=1` 记录耗时超过 3 毫秒的 WebGL 调用。

```sh
mkdir -p .map-cache/bench
cp tests/nz-drive-bench.mjs .map-cache/bench/
npm install --prefix .map-cache/bench playwright@1.58.2
.map-cache/bench/node_modules/.bin/playwright install chromium --no-shell
DPR=2 IMAGERY=1 node .map-cache/bench/nz-drive-bench.mjs .zcode-site/stage-wellington .map-cache/frames 60 wellington:busy:day auckland:busy:night christchurch:busy:day
```

实时模式的 `cars` 是附近车辆平均数，`visible` 和 `dt` 分别给出同屏车数和帧时间（毫秒）的中位数、P95、P99 和最大值。`reverseStarts` 统计倒车次数，`reverse` 统计倒车帧数。加上 `RECORD_IMAGERY=1` 可记录本次行驶请求的卫星图。在测试机设置 `IMAGERY=1 REPLAY_IMAGERY=记录目录` 可重放这些图块，未命中时仍会请求影像服务。`imageryMisses` 统计未命中次数，`failed` 统计请求失败数，`images` 统计成功加载的图片数。测试机无法访问回环地址时，`LOCAL_FILES=1` 让 Playwright 直接提供本地站的文件。缓存回放不测量公网延迟。

加速回放使用固定的 30 Hz 模拟步长，检查整条路线是否到达、发生碰撞或位置跳变。`passes` 统计发起的超车动作，`completedPasses` 仅计入动作结束时整车已经超过原前车的次数。下面的 660 是每条路线允许的模拟秒数，输出不包含帧率。实机帧率须用上面的实时模式测量。

```sh
REPLAY=1 node .map-cache/bench/nz-drive-bench.mjs .zcode-site/stage-wellington .map-cache/replay 660 wellington:busy auckland:busy hutt:busy highway:busy makara:busy christchurch:busy
```

### 生成新西兰游戏地图

**2026-12-15 验收**　[全国地图生成器](tools/nz-map-roadmap.md) 已检查 16 个大区约 108,127 公里的可驾驶道路。按 8 米间距和道路终点取样，93.92% 的点使用 LiDAR，6.08% 由等高线补足，缺失 0 个。371 条疑似陡坡干道在游戏中复建后均通过检查。航拍测宽与标线按图块分批扩展，已打包数量和测绘进度见[验收记录](tools/nz-map-roadmap.md)。

在项目根目录运行以下命令联网查新。需要 Node.js 依赖和 Python 3.11，脚本会准备测绘环境。生成器核对 Geofabrik 路网与 LINZ 目录，同步路灯、信号灯、过街点和路牌，复核全国道路高程与既有测区，抽查各区主路和桥面，最后构建本地站。

```sh
tools/nz-build-all.sh --strict
```

要继续测量新路段，在命令末尾加 `--expand 8`，每次最多新增 8 个符合条件的图块。生成器只从航拍中提取最上层可见路面的宽度和标线，遮挡或证据不足时保留原值。可试驾 [Transmission Gully 双向道路](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.001504,174.963414) 和 [Tauranga 的 Takitimu Drive 桥面](http://127.0.0.1:8137/?stage=nz-bay-of-plenty&drive=manual&autostart=1&at=-37.675214,176.166763)。

在已完成全国更新的工作区，可离线查看测绘进度、查询指定坐标的高程来源并校验派生包。需要分发时再运行 `$PY tools/nz_map.py release` 导出地图 ZIP。

```sh
PY=.map-cache/nz-survey-build/bin/python
$PY tools/nz_map.py status
$PY tools/nz_map.py inspect --around -41.001504 174.963414
$PY tools/nz_map.py verify
```

[NZ Map Builder 使用说明](tools/nz-map-builder.md)包含独立 Mac 工具、按坐标测量、缓存清理、分区续建和地图包校验。它从 OSM、LINZ 航拍与 LiDAR 离线提取道路和建筑信息，游戏只需要生成的地图包。准备好本地包后可试驾 [Lower Hutt](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.210789,174.911159)、[Wellington 山坡](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.298619,174.784293)、[Auckland 郊区](http://127.0.0.1:8137/?stage=nz-auckland&drive=manual&autostart=1&at=-36.882192,174.753035) 和 [Christchurch](http://127.0.0.1:8137/?stage=nz-canterbury&drive=manual&autostart=1&at=-43.528509,172.6599)。

### 新西兰沿路高程与远景

全国卫星版按车辆位置获取 [Toitū Te Whenua LINZ](https://www.linz.govt.nz/data/linz-data-service) 的 NZ DEM 1m 八米概览，缺测像素用 NZ Contour DEM 8m 补充。原始高程依据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可重投影、插值并量化。各等级公路和支路共用索引，首次读取后缓存在浏览器。网络不可用时保留本地测绘和区域底图。远景根据周边建筑、道路密度、地形遮挡与画质调整，雨雾仍限制能见度。

全国和单区基础路网重建时，生成器沿隧道两端的道路自动测量引道，从 LINZ 1 米数据生成 2.5 米地表网格。洞内坡度根据两端外推标高估算。可复测 [Homer 西口](http://127.0.0.1:8137/?stage=nz-southland&drive=manual&autostart=1&at=-44.763317,167.973160) 与 [Mount Cook Road](http://127.0.0.1:8137/?stage=nz-canterbury&drive=manual&autostart=1&at=-43.970033,170.130112)。[Huka 停车场](http://127.0.0.1:8137/?stage=nz-waikato&drive=manual&autostart=1&at=-38.650322,176.087898) 的手绘车道、景观与路侧规则单独保存在游戏源码中，详见[地图生成说明](tools/nz-map.md)。

在完成全国更新且保留生成缓存的工作区运行以下检查。索引审计检查图块是否存在，像素审计读取每个采样点的实际来源。坡度检查再按游戏使用的路面复核疑点。详见[报告字段和复查方法](tools/nz-map-builder.md#如何读报告)。

```sh
node tools/nz-dem-index.mjs --audit
node tools/nz-dem-audit.mjs --offline
node harness/wellington-seams.js --grades --strict
node tools/nz-tunnel-survey.mjs --offline --check
node harness/wellington-seams.js --homer
node harness/wellington-seams.js --huka
node harness/wellington-seams.js --national
```

路网来源变化时重新执行全国更新。只更新现有路网的高程时运行 `$PY tools/nz_map.py terrain --strict`，再执行 `npm run build`。单独预缓存使用 NZTM2000 东坐标、北坐标和半径，单位为米。以下命令将两处样本放入不随 Git 分发的 `maps/nz-dem8/` 并生成预览。

```sh
node tools/nz-dem-bake.mjs 1202176,5031037,5300 1369790,5127451,4500
npm run build
```

## 在不同网站使用同一份地图

桌面版进入游戏前会先显示「加载本地地形包」。选择本机的地图文件夹或 ZIP，再点「使用本地包继续」。如果没有地形包，直接继续即可。勾选「以后直接进入游戏」能跳过提示。手机和直接开赛链接默认跳过，主菜单仍可选包。链接加 `?localPack=1` 也能在首次加载地图前选包。指定 `?localPack=0` 时本次不恢复上次的选择。

- 新西兰全国 8 米地形可直接选 `maps/nz-dem8` 或构建产物的 `data/dem8`。选整个 `data` 目录还可复用同版本的路网、道路测量、地形与导航文件。主站和日本站也可选择各自的 `data`。
- ZIP 支持单卷、未加密的 ZIP32（存储或 Deflate，小于 4 GiB）。普通 ZCode 部署 ZIP 通常只带地图文件，缺少完整的 8 米地形。多站合包建议直接选文件夹。
- 各网站和浏览器分别授权。支持保存文件句柄的浏览器可在权限有效时自动连接，其他浏览器刷新后需重新选择。文件始终在设备上，读到时按本站清单逐个校验，缺失或版本不同的文件使用原有缓存或网络。游戏程序、实时影像、1 米近景和交通数据仍可能联网。
- 选包后可点「清理重复缓存」再确认。只删除当前站点里已与本地包逐字节比对一致的地图和 8 米地形。断开本地包不会删除磁盘文件。新西兰「预载地形」里原来的「清理缓存」仍清空本站的整个地图数据库，使用时请注意区别。
- 本机通过 `localhost`、`127.0.0.1` 或 `[::1]` 访问默认预览端口 8137–8140 时，直接开赛或跳过选包也不会把预览站提供的地图文件再写入浏览器。局域网和公网站仍可缓存缺少的文件。

把已有的多个网站构建整理为一个全新的目录，可在仓库根目录运行下面的命令。把末尾路径换成已生成的站点目录，每个目录需有 `data/local-map-index.gz`。工具只用本机文件，优先复用 `maps/`，在 APFS 上优先克隆，其他文件系统可能需要完整副本。可通过 `node tools/nz-dem-bake.mjs --all --offline` 离线验证已有地形并更新索引。道路审计另需覆盖率数据，使用 `--coverage` 检查。

```sh
python3 tools/local-map-folder.py maps/本地地形包 .zcode-site/stage-wellington
```

## 菜单开发

新增菜单或设置项时，先查[菜单控件规范](reference/菜单控件规范.md)。用浏览器打开[交互样例](reference/菜单控件样例.html)，可以对照纸色和深色两种主题。所有站点由[同一个页面模板](src/page.html)构建，与样例共用[菜单样式](src/ui/menu.css)。

## 全程使用手柄

打开游戏页面后，按一下手柄按键唤醒设备。以下以 Xbox 标准布局为例。PlayStation 和 Switch 按屏幕提示操作，Switch 使用 A 确认、B 返回。

| 场景 | 默认操作 |
| --- | --- |
| 主页 | LB / RB 切换地区、车库和出发页。View 打开设置、语言、可用课程和收藏。Menu 用已选车辆出发 |
| 菜单 | 左杆或十字键移动，A 确认，B 返回。左右调整滑块和下拉选项。复杂面板可用 LT / RT 逐项移动 |
| 车辆 | 右杆旋转预览，按右杆回正。RT 试听，按左杆收藏。X 看参数，Y 改装。在车辆卡片上长按 Y 打开轮盘。目录中 LT / RT 翻页 |
| 文本输入 | 聚焦搜索框、昵称或房间号后按 A 打开屏幕键盘。X 退格、Menu 完成、B 放弃。字符集包括英文字母、数字和常用标点 |
| 驾驶 | 左杆转向，RT 油门，LT 制动或倒车，A 手刹，B 切镜头，LB 后视，按左杆鸣笛。右杆环视或控制骑手重心。单机手动换挡时 X 降挡、Y 升挡 |
| 快捷操作 | 点按 RB 打开完整菜单，长按 RB 用摇杆选择常用动作，回中后松开可取消。十字键左调牵引力控制、右切小地图、长按下复位 |
| 暂停与地图 | Menu 暂停，十字键上直达地图。View 在地图和菜单间切换。左杆平移、右杆微调、扳机缩放，A 选点、X 导航、Y 回到车辆。暂停菜单内 X 搜索，按住 A 重开或退出 |
| 新西兰拍照 | View 打开，LB / RB 换镜头，双杆构图，按住左杆移动对焦点，扳机升降，十字键调参，X 网格、Y 隐藏界面、A 保存、B 退出 |
| 飞行 | 通过快捷菜单切换。左杆俯仰和滚转，右杆横向控制方向舵，RT / LT 增减油门，B 调襟翼 |
| 回放与结算 | 回放中 A 播放或暂停、左右跳转、LB / RB 调速、Y 从头播放、B 退出。完赛后可重试，单机 X 下一场，B 回主页 |

在「操作与按键」用 LB / RB 切换分页。上下选择一行，左右调整数值。识别为通用手柄时，可在设置页按 View 轮换示意图，实际按键分配保持不变。

- 「按键映射」可分别选择汽车、摩托车和飞机。金色描边标记当前绑定，橙色填充显示实时输入。按 A 开始监听，松开手柄后再输入。轻按返回键可绑定它，长按返回键取消。X 清除当前项，长按 Y 恢复当前载具的默认键位和通用手柄参数。
- 「输入测试」显示摇杆原始坐标和扳机行程。短按返回键可以测试它，长按返回键退出。

切换菜单与驾驶、设备重新连接时，先让摇杆和扳机回中。单人驾驶中断连会暂停。

本地预览运行时，可用 `python3 tests/controller-journey.py` 验证纯手柄流程，用 `python3 tests/home-menu-gamepad.py` 验证多种手柄提示和触屏布局。两项测试都使用 Python Playwright 和本机 Chrome。

## 在东京复查一处道路

使用 Node.js 22.13 或更新版。已有本地日本地图包时，在项目根目录运行以下命令。地图包位于 `maps/`，不随 Git 分发。数据来源与生成流程见[日本地图说明](tools/japan-map.md)。

```sh
npm ci
WEB_SITE=japan node build.js --web .local-japan-web
python3 -m http.server 8791 --bind 127.0.0.1 --directory .local-japan-web
```

打开[本地东京地图](http://127.0.0.1:8791/?stage=japan-tokyo&imagery=0) 并开始漫游。`imagery=0` 可避免在线影像影响道路观察，去掉该参数即可使用默认影像设置。

1. 点击左上角「坐标传送」，或按 `Esc`、`Tab` 打开暂停地图。单机暂停模拟，联机由房主控制全场暂停，客机打开地图时比赛继续。
2. 输入纬度和经度，如 `35.687485, 139.769492`，或输入当前世界的 `X 205184 Z 88047`。可直接粘贴包含海拔的自由漫游坐标。
3. 按回车查看目标，再选择「传送」或「导航」。这个例子中，平面位置离上层首都高速更近。加入海拔写成 `X 205184 Z 88047 Y 4.7`，可落到下层江户通。海拔用来选择道路，落点会吸附到附近的可行驶样点。

## 源码分工

[方向盘接入调研与后续计划](reference/方向盘接入.md) 包含 G29、T300 和国产直驱的实测步骤、[独立检测页](tools/wheel-probe.html)及力反馈方案。当前处于实机验证前的调研阶段。

| 目录 | 负责的工作 |
| --- | --- |
| [application](src/js/application) | [GameContext](src/js/application/runtime.mjs) 组装服务，[比赛控制器](src/js/application/race/controller.mjs) 协调发车、暂停和结算，[帧循环](src/js/application/frame.mjs) 调度驾驶、回放和渲染 |
| [simulation](src/js/simulation) | 车队物理、轮胎、碰撞、AI、计时与回放采样。模拟模块只依赖本层，通过传入的环境查询道路和地形 |
| [world](src/js/world) | 赛道、地形、路网、导航、地图分块与场景构建。[桥面与引道](src/js/world/road-network/bridge-profiles.mjs) 在创建路面和轮胎查询所用样点前统一高度 |
| [presentation](src/js/presentation) | Three.js 渲染、相机、音频、HUD、回放播放。暂停地图的模板和样式在 [src/ui](src/ui) |
| [infrastructure](src/js/infrastructure) | 联机协议、存储、地图解压与 Worker 池。房间中继程序在 [server](server) |
| [tests](tests) 和 [harness](harness) | 模块测试、依赖检查、浏览器实驶、联机、地形和地图数据校验 |

[比赛规则](src/js/simulation/race-rules/session.mjs) 负责过门、分段、圈速和完赛期限。[旧脚本入口](src/js/application/race/480-race.js) 给控制器提供赛道、车队、联机、成绩和界面接口。玩家和对手共用驾驶算法，[玩家控制适配](src/js/application/driver/player-planner.mjs) 在调用时读取当前车辆与输入。模拟模块不持有整个 GameContext。

[设置模块](src/js/application/settings.mjs) 处理旧存档迁移、范围检查和网址参数。课程临时使用原厂车，保存设置时保留玩家的选车和改装。[成绩存储](src/js/infrastructure/storage/personal-bests.mjs) 沿用原有键名，按赛道、种子、车型和改装分组。圈速写入失败时保留旧成绩，分段或轨迹写入失败时不再使用上一圈的数据。

车辆在主线程按 1/240 秒固定步长推进，AI 车辆能力标定优先在 Worker 中预计算。禁用 Worker 或 Worker 失败时，程序用独立的模拟实例分批计算，每批约 8 毫秒再交还主线程。比赛回放按 20 Hz 记录最多 30 分钟的车辆姿态，播放时不推进物理。

[构建脚本](build.js) 通过 [esbuild](tools/bundle-runtime.js) 打包模块和 Worker。部分脚本按 `BLOCKS` 的顺序共享作用域。修改源码后执行 `npm run build` 更新新西兰站，`node build.js --check` 只校验页面和数据包。通用浏览器测试用的离线页面单独生成在 `.map-cache/browser-smoke.html`。

## 验证

```sh
npm run build
node build.js --check
python3 tests/pack-coordinates.py
node harness/nz-road-coordinates.js
node harness/wellington-seams.js
node harness/wellington-seams.js --national
node harness/camera-clearance.js
.map-cache/venv/bin/python tests/nz-road-widths.py
.map-cache/venv/bin/python tests/nz-survey.py
npm test
npm run test:race
npm run test:net -- --reconnect --port 18300 --quiet
```

浏览器测试需要本机安装 Chrome，并在 Python 环境中安装 Playwright 和 Pillow。网页测试需要两国的本地数据，使用上面生成的日本站和下面生成的惠灵顿高清站。测试脚本会自动启动临时 HTTP 服务。

```sh
node build.js --offline
python3 tests/browser-smoke.py
python3 tests/browser-smoke.py --only garage
python3 tests/browser-smoke.py --only ghost
python3 tests/browser-smoke.py --only race --fallback --device desktop
python3 tests/web-maps.py .local-japan-web .zcode-site/stage-wellington
python3 tests/web-maps.py .local-japan-web .zcode-site/stage-wellington --all-tunnels
```

[东京桥梁排查记录](tools/japan-map.md#东京新常盤橋的排查记录) 包含原始 OSM 地物、地形来源、筛查阈值和实驶范围。地图测试会打印道路编号和坐标，便于在地图包更新后复查。
