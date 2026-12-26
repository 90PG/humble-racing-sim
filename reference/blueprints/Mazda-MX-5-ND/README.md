# Mazda MX-5 ND · 八款软顶

主页和车库中，点「马自达 MX-5 ND」可比较八个版本。输入 `ND 软顶 2.0` 只看五个 2.0 软顶版本，输入 `ND3 软顶 2.0` 对比 SP、MSR 和 12R，输入 `ND2 1.5` 直达单车。输入 `ND 日规` 或 `ND 新西兰` 可按市场筛选。原 `nd` 存档沿用 ND3 2.0，现对应日规 Spirit Racing。八车均为右舵、默认开篷、前置后驱、六速手动。

## 可开合的布篷

驾驶时按 **O** 或点 **车顶**。软顶沿用 NC 的开合节奏，关篷 2.8 秒，开篷 2.4 秒。可以单独设置布篷颜色。侧窗随动作升降，前缘越过座椅，后窗整片转动，布面折入防滚架后的浅槽。停放时合并绘制动画末帧，保留折边和后窗。

[三维开合对照](../Mazda-MX-5-ND-RF/checks/model-compare.html) · [2024 软顶 S 整车动画 GLB](docs/MX-5-ND3-S.glb) · [日规软顶四视叠图](../Mazda-MX-5-ND-RF/checks/canvas-overlay.png) · [侧后视开合对照](../Mazda-MX-5-ND-RF/checks/canvas-roof.png) · [独立 RF 车系及动作来源](../Mazda-MX-5-ND-RF/README.md)

风挡上沿高度为 1210 mm，闭篷最高点为 1230 mm。日规 1.5 S 和 MSR 的整车另抬高 5 mm 和 15 mm。两期 Blender 工程都带时间轴动画，30 fps，第 1 帧闭篷，第 73 帧全开，第 88 帧起关篷，第 172 帧闭合。

## 年款和动力

[ND1、ND2、ND3](https://mx5-performanceclub.com/en/knowledge/gen-nd-2015-today/) 是同代车的分期俗称，市场上市时间有所不同。表中年份为选用的手册年款。最后一列为游戏原厂设置、柏油路、静止至 100 km/h 的模拟值，单位秒。

| 版本 | 游戏编号 | 年款及资料 | PS / rpm | N·m / rpm | kg | 后桥 | 模拟破百 |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: |
| [ND1 1.5 S](../Mazda-MX-5-ND1-1.5/README.md) | `nd115` | [2015 日规](https://www.mobi-navi.com/pdf/201505_mazda_roadster.pdf#page=1) | 131 / 7000 | 150 / 4800 | 990 | 开放式 | 8.49 |
| [ND1 2.0 Limited](../Mazda-MX-5-ND1-2.0/README.md) | `nd120` | [2016 新西兰](https://www.blackwellsmazda.co.nz/i/MX_5_RF/Mazda_MX_5_RF_Brochure_2016.pdf#page=14) | 160 / 6000 | 200 / 4600 | 1033 | LSD | 7.10 |
| [ND2 1.5 S](../Mazda-MX-5-ND2-1.5/README.md) | `nd215` | [2019 日规](https://www.mazda.co.jp/content/dam/mazda/official/mazda-co-jp/cars/roadster/common/pdf/roadster_specification_201909.pdf#page=1) | 132 / 7000 | 152 / 4500 | 990 | 开放式 | 8.45 |
| [ND2 2.0 Limited](../Mazda-MX-5-ND2-2.0/README.md) | `nd220` | [2021 新西兰](https://www.blackwellsmazda.co.nz/i/MX_5_RF/Blackwells_Mazda_MX_5_Brochure_0121.pdf#page=10) | 184 / 7000 | 205 / 4000 | 1058 | LSD | 6.51 |
| [ND3 1.5 S](../Mazda-MX-5-ND3-1.5/README.md) | `nd315` | [2024 日规](https://www.mazda.co.jp/content/dam/mazda/official/mazda-co-jp/cars/roadster/common/pdf/roadster_specification_202403.pdf#page=2) | 136 / 7000 | 152 / 4500 | 1010 | 开放式 | 8.48 |
| [ND3 2.0 SP](../Mazda-MX-5-ND3-2.0/README.md) | `nd320` | [2026 新西兰](https://www.mazda.co.nz/beyond-the-drive/news/mazda-mx-5-range-updates-announced) | 184 / 7000 | 205 / 4000 | 1064 | 非对称 LSD | 6.52 |
| [ND3 2.0 Spirit Racing](./README.md) | `nd` | [2025 日规](https://www.mazda.co.jp/content/dam/mazda/official/mazda-co-jp/cars/mazda-spirit-racing-roadster/common/pdf/mazda-spirit-racing-roadster_specification_202510.pdf#page=2) | 184 / 7000 | 205 / 4000 | 1070 | 非对称 LSD | 6.54 |
| [ND3 2.0 Spirit Racing 12R](../Mazda-MX-5-ND3-12R/README.md) | `nd12r` | [2025 日规](https://www.mazda.co.jp/content/dam/mazda/official/mazda-co-jp/cars/mazda-spirit-racing-roadster/common/pdf/mazda-spirit-racing-roadster_specification_202510.pdf#page=2) | 200 / 7200 | 215 / 4700 | 1050 | 非对称 LSD | 6.34 |

按相同分期、车身、变速箱和排量优先采用日规，日规缺少对应软顶时选新西兰资料。马自达在[日本的发布说明](https://newsroom.mazda.com/ja/publicity/release/2025/202510/251004a.html)中确认，2025 年公布的 Spirit Racing 是第四代首款日规软顶 2.0。因此三期 1.5 和 ND3 2.0 MSR 选日规，普通 ND3 2.0 选新西兰 SP，ND1、ND2 的 2.0 选新西兰 Roadster Limited。表中质量直接采用对应车型栏的车両重量或 kerb weight，各市场统计口径和装备存在差异。

- [ND1 1.5 S](docs/jp-2015.pdf#page=1) 取自2015 年 5 月上市资料第 1 页及[日规 S 目录](https://toyota.jp/ucar/catalog/brand-MAZDA/car-ROADSTER/201505/10097414/)。基础版不配限滑差速器。
- [ND1 2.0 Limited](docs/nz-2016.pdf#page=14) 取自2016 年 12 月手册第 11、14 页。只取 Roadster Limited 一栏的 2.0 六速手动车，额定 118 kW。整备质量包含油液。
- [ND2 1.5 S](docs/jp-2019.pdf#page=1) 取自2019 年 9 月手册第 1、4、6 页。按 S 六速手动栏读取车重、普通后桥和车轮，保留 97 kW 的日规标称值。
- [ND2 2.0 Limited](docs/nz-2021.pdf#page=10) 取自2021 年 1 月手册第 7、9–12 页。只取前一列的软顶 Roadster Limited，额定 135 kW，六速手动，原厂后桥带限滑。
- [ND3 1.5 S](docs/jp-2024.pdf#page=2) 取自2024 年 3 月手册第 2、4、6 页。日规 S 六速手动额定 100 kW（136 PS），基础版后桥开放。
- [ND3 2.0 SP](docs/nz-2026.pdf#page=4) 依据第 3–6 页 Roadster SP 栏。黑色金属八辐、普通避震及普通制动，不使用 Takami 的 BBS、Bilstein 和 Brembo。游戏默认锌绿金属，表速量程 240 km/h、最高车速 219 km/h 为估算。
- [ND3 2.0 Spirit Racing](docs/jp-2025-msr.pdf#page=2) 取自2025 年 10 月技术资料第 2、5、6 页。按普通 MAZDA SPIRIT RACING ROADSTER 栏读取，12R 的 200 PS 和 1050 kg 不适用于本车。

日规 S 的六速手动版用 1496 cm³ 发动机，采用开放式后桥和黑色 16 英寸轮。2015 年版另参见[上市公告](https://newsroom.mazda.com/ja/publicity/release/2015/201505/150520a.html)和[发动机技术报告](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2015/2015_no021.pdf#page=2)的[本地副本](docs/jp-2015-tech.pdf#page=2)。ND1 2.0 的功率按 118 kW 折算约 160 PS。ND2 2.0 为 135 kW，约 184 PS。日规 Spirit Racing 的标称排量为 1997 cm³，采用非对称 LSD、黑色六辐 RAYS 轮与红卡钳，见[日规目录第 25 页](https://www.mazda.co.jp/content/dam/mazda/official/mazda-co-jp/cars/mazda-spirit-racing-roadster/common/pdf/mazda-spirit-racing-roadster_catalog.pdf#page=25)和[第 9 页的限速说明](docs/jp-2025-cat.pdf#page=9)。菜单里的 MSR 指普通版，12R 单列。两车共用 ND3 软顶基础网格。

## 右侧双出尾管

八款软顶和三款 RF 共用右侧并排双圆口。参照[软顶后视图](rear.png)、[RF 后视图](../Mazda-MX-5-ND-RF/rear.png)和[实车正后照片](photos/rear/nd1-straight.jpg)，模型取外径 66 mm、中心距 80 mm、管心高 220 mm（车壳局部坐标）。尺寸为线稿估值。普通后杠和两种运动后裙分别在下沿做拱形让位，连接同一对十边形金属管及深色管腔。换裙保留尾管位置。[目录第 71–72 页](docs/jp-2025-cat.pdf#page=71)的单出钛合金运动排气为另购件。MSR 和 12R 可在「车库 → 外观 → 排气尾管」切换双出或[钛合金大单出](checks/nd12r-single.png)。单出按照片估算外径约 102 mm，位置比双出低 15 mm，向后多伸出 48 mm。更换时同步替换管座、外壁与内腔，保留后裙选择。两款车分别保存设置，车流保持双出。仅改变外观。打开[整车对照](../Mazda-MX-5-ND-RF/checks/model-compare.html)选择「尾管特写」查看。

## Spirit Racing 分件

[空力件修改前后同机位对比](checks/nd3-lip-comparison.png)。从上至下依次为前唇、侧裙、后下裙与尾唇。参照[第 6 页](docs/jp-2025-cat.pdf#page=6)和[第 12 页](docs/jp-2025-cat.pdf#page=12)保留尾唇的低中央段与两侧高段。底座沿后盖原有顶点折转。按[第 60 页](docs/jp-2025-cat.pdf#page=60)处理前唇中心收口、侧裙末端和后轮后的薄下沿。比例取自照片，离地间隙按[规格表四面图](docs/jp-2025-msr.pdf#page=8)核对，145 mm 为整车标注值。原厂未逐项标注套件截面尺寸。

[SP、MSR、12R 同色前后对比](checks/nd3-spirit-racing.png)

[原厂目录第 24 页](docs/jp-2025-cat.pdf#page=24)展示两版共用的双层下裙和行李厢尾唇。[第 28 页](docs/jp-2025-cat.pdf#page=28)和[第 45 页](docs/jp-2025-cat.pdf#page=45)分别展示半桶椅和全桶椅。[第 60 页](docs/jp-2025-cat.pdf#page=60)展示 12R 的引擎盖、尾盖、车门、前唇及外后视镜贴花。后下裙颜色在目录第 60 页与第 58 页的标注有出入，游戏采用[规格表第 7 页](docs/jp-2025-msr.pdf#page=7)的 RS 灰。轮廓按照片和基础车壳估算。选装四点式安全带和运动排气未列入出厂装配。

车库的「外观」支持四款 ND3 软顶逐件更换前唇、侧裙、后下裙、尾唇和座椅。12R 的「配色」可以关闭整套拉花。跨车型混装是游戏选项。原厂目录第 54、58 页将这些套件列为专车专用。

[装配定义](../../../src/js/simulation/vehicle-dynamics/nd-parts.mjs)按原始车壳的轮廓顶点切换底板，裙边与原车共享连接边。重新导出基础模型时要核对安装点索引。尾唇使用现有尾翼槽，拆掉后保留完整尾盖。[运行时换件](../../../src/js/presentation/three-renderer/nd-equipment.mjs)保留车流用的原厂几何。可用 `node reference/blueprints/Mazda-MX-5-ND-RF/docs/build-viewer.mjs` 更新开合对照页。

六挡速比依次为 5.087、2.991、2.035、1.594、1.286、1.000，倒挡 4.696，终传 2.866。参考[日规仪表实拍](photos/jp-2015-cluster.jpg)和[原图](https://asset.watch.impress.co.jp/img/car/docs/693/796/22.jpg)，全尺寸仪表采用中置转速表，双针从下方起转。日规按 200 km/h 表速建模，出厂限速均为 180 km/h。新西兰版表速估为 240 km/h，最高车速分别估为 214 和 219 km/h。日规 1.5 红区为 7500 rpm，2.0 按[发动机升级说明](https://newsroom.mazda.com/ja/publicity/release/2018/201806/180607a.html)取前期 6800 rpm、后期 7500 rpm。非额定点的扭矩、断油过渡、悬挂、阻力和限滑系数为游戏估算。

## 日规 1.5 全负荷曲线

[村上 Motors 的 Dynapack 对照](https://ameblo.jp/murakami-motors/entry-12787655753.html)标注为 ND5RC 65 万号段。按[马自达车架号表](https://www.faq.mazda.com/faq/show/7148?site_domain=default)属于 ND2 后期。只取[右图下方的红色功率线](https://stat.ameba.jp/user_images/20230204/16/murakami-motors/75/63/j/o0640048015238693138.jpg)。原帖称相对原厂提升约 12 PS，与图中两线峰值差相符。原帖未列明具体配置，不能视为 2019 S 本车的台架记录。

- 在 2500–7000 rpm 每隔 250 rpm 估读轮毂功率，原始读数放在 `310-car-specs.mjs` 的 `roadster15Curve`。图像分辨率及拍摄角度限制了精度，小幅起伏可能来自读图误差。
- 由 PS × 735.49875 × 30 / (π × rpm) 得到等效扭矩。4500 rpm 及以下按 90.8 PS 对应曲轴 152 N·m 统一缩放。其上将缩放系数线性过渡到 7000 rpm 的额定 PS / 111.9。该换算是形状拟合，不能用于反推实际传动损失。
- ND2 与 ND3 各取 132 和 136 PS。ND3 采用[日规高标号汽油标定](https://newsroom.mazda.com/ja/publicity/release/2023/202310/231005a.html)，尚无独立 ND5RE 原厂图可核对，中间点借用 ND2 形状。图外的怠速、2000 和 7500 rpm 节点保留原估值。[藤壶 ND5RE 页面](https://www.fujitsubo.co.jp/products/detail/3089)注明实测数据来自 ND5RC，因此未用作 ND3 依据。

## 2.0 软顶全负荷曲线

新西兰 [2021 Roadster Limited](docs/nz-2021.pdf#page=10)、[2026 Roadster SP](docs/nz-2026.pdf#page=5) 和日规 [2025 MSR 标准版](docs/jp-2025-msr.pdf#page=2) 的额定值同为 4000 rpm 时 205 N·m，7000 rpm 时 135 kW（约 184 PS）。未找到这三款原厂软顶分别在当地测得的完整马力机图。采用[马自达技报 2018 第 35 号第 79 页图 2](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/en/pdf/innovation/monozukuri/technology/tech-review/2018/2018_no014.pdf#page=2)的 New 发动机扭矩线作为共同参考，附[论文副本](docs/jp-2018-tech-20.pdf#page=2)。这是 135 kW 版 SKYACTIV-G 2.0 的发动机开发数据。文中提及日规 RF，曲线未区分不同市场与车身。车重、传动和底盘仍按各自软顶配置。

- 在论文第 2 页，按 PDF 左上角为原点，横轴 x 从 68.28 到 237.84 pt 对应 0–8000 rpm，纵轴 y 从 694.26 到 581.34 pt 对应 100–250 N·m。取红色扭矩线两侧轮廓的中点，以 250 rpm 间距采样，端点参考线帽中心。4000 和 7000 rpm 以额定值为准。节点为读图近似，未使用轮上功率反推传动损失。
- ND2 和 ND3 SP 在 7100 和 7200 rpm 继续按图取样，7200 rpm 约 132 kW。图外沿用原有估值。美规 [Grassroots Motorsports 整车测功](https://grassrootsmotorsports.com/news/grm-first-mazda-miata-nd2-dyno/)仅作旁证。
- [日规 MSR 目录第 10 页](docs/jp-2025-cat.pdf#page=10)说明转速限制前维持强劲输出，未公布具体数值。标准版 7000–7500 rpm 用恒功率扭矩曲线在 7000 rpm 的切线估算，功率随转速略降。没有采用 12R 的凸轮、输出或测功结果，也未调整换挡或起步参数。

## 日规 12R

[2026 年马自达技报第 98 页图 3](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2026/giho_all2026.pdf#page=107)给出 12R 全负荷曲线。按红色扭矩线读数取整，按原厂表 1 固定 4700 rpm 的 215 N·m 和 7200 rpm 的 147 kW。保留 3500 rpm 附近的扭矩低谷。7200 rpm 以上及怠速为模拟延伸。[藤壶对照测试](https://www.fujitsubo.co.jp/products/detail/3123)原厂端峰值为 135.4 kW / 7190 rpm、200.9 N·m / 4890 rpm，测量口径不同，仅核对峰值区域。未按零百调整动力。

[原厂目录第 41–43 页](docs/jp-2025-cat.pdf#page=41)和[技报摘页](docs/jp-2026-tech-12r.pdf#page=7)说明铝合金塔顶拉杆、整车落地状态下的 1G 紧固及高精度四轮定位。两款均配专用 Bilstein 避震、Brembo、非对称 LSD 和 KPC。按[原厂车况规范](../../车辆设计规范.md#原厂车况与装配误差)，所有软顶 ND（含普通 MSR 和 12R）都采用设计定位，默认关闭衬套预扭和定位装配误差。12R 的精调工艺仅在[专项试验](../Mazda-MX-5-ND/README.md#悬挂装配)中模拟。减重 20 kg 计入刚体质量，单质量飞轮与节气门的综合响应按加油 18、收油 35 s⁻¹ 估算，未模拟独立飞轮惯量。

### 悬挂装配

以下为显式启用装配误差时的对照试验。原厂驾驶和性能基线均不加载这些样本。

[马自达技报第 42 期，第 103–105 页](https://www.mazda.com/content/dam/mazda/corporate/mazda-com/ja/pdf/innovation/monozukuri/technology/tech-review/2026/2026_no_018.pdf#page=3)说明普通生产已有总成级 1G 紧固。12R 在整车试走后，按落地静载状态松开并重新紧固悬挂臂，再以 1 角分（约 0.0167°）为单位调整定位。

- **衬套预扭**。图 7 的固定车身前悬试验中，约 3° 预扭对应约 100 N 的轮荷差。按此斜率将中性角偏差换算为逐轮预载，后轴沿用前轴估值。悬挂接近完全伸展时在最后 5 mm 内消退。原轮端刚度已含衬套贡献，保持不变。
- **定位**。前束残差叠加到各轮朝向。外倾及前轮主销后倾随转向产生的附加外倾，以估算的 0.10 比例折算成等效侧偏，进入原有摩擦圆。12R 按最接近的整角分修正各项误差，保留余量。
- **假设**。现有资料不足以区分各年款的量产装配误差分布。[模型](../../../src/js/simulation/vehicle-dynamics/suspension-assembly.mjs)使用固定样本，前轮预扭 ±0.30°，后轮反向并按轮距折算，12R 复紧后预扭取零。样本中的定位偏差也为估计，便于复现，不代表量产公差。

用同一辆 1050 kg 虚拟 12R 在平地对照，单独复紧后静态前轮左右载荷差从 20 N 降至零，两轴总载荷各自不变。复紧后再精调定位，从 40 km/h 开始，以左右对称输入滑行转向 1 秒，横摆角速度绝对值之差约从 0.00065°/s 降到 0.00004°/s。以上仅为该样本的仿真结果。复核命令为 `node --test tests/suspension-assembly.test.mjs`。

## ND2 与 ND3 软顶动态

按[马自达改款说明](https://newsroom.mazda.com/ja/publicity/release/2023/202310/231005a.html)，两种排量的 ND3 手动挡都改善了油门响应和转向手感。游戏用一阶响应近似，加油、收油、转向的响应速率从 11、24、24 提高至 15、30、29 s⁻¹。保留最大轮角和两台 2.0 的全负荷曲线。日规 1.5 S 均为开放式后桥，ND2 和 ND3 原厂不装后防倾杆，见 [2019](docs/jp-2019.pdf#page=4) 和 [2024](docs/jp-2024.pdf#page=4) 装备表。

[KPC 在 2021 年末发布](https://newsroom.mazda.com/ja/publicity/release/2021/202112/211216a.pdf#page=2)。这里两台 ND2 选的是更早的配置，四台 ND3 配备 KPC。游戏根据后轮线速度差和横摆方向轻刹内后轮，上限 65 N，按制动力和轮距估算后悬抗抬升的侧倾力矩。未模拟悬挂连杆的完整运动轨迹。MSR 另有减速侧锁止较强的非对称 LSD。

[日规目录第 19–20 页](docs/jp-2025-cat.pdf#page=19)列出标准版 MSR 的专用弹簧、Bilstein 避震和 Brembo 制动。下表是游戏标定值，厂方未在目录中给出弹簧、阻尼曲线或热衰减实测值。

| 原厂配置 | 等效轮端刚度 N/m | 基准阻尼 N·s/m | 制动衰减起点 °C |
|---|---:|---:|---:|
| ND2 / ND3 1.5 S | 21400 | 2210 | 450 |
| ND2 2.0 Limited / ND3 2.0 SP | 22500 | 2320 | 450 |
| ND3 2.0 MSR / 12R | 29500 | 3150 | 535 |

MSR 压缩与回弹阻尼分别取基准的 0.88 和 1.12 倍。避震器运动速度超过 0.10 m/s 后，阻尼力继续增加，斜率降至原来的 48%，兼顾车身支撑和过坎。换绞牙后使用套件曲线。可用 `node --test tests/mx5-nd-dynamics.test.mjs` 复核。

## 车身与底图

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png) · [返回车型索引](../README.md)

长宽 3915 × 1735 mm，轴距 2310 mm，前后轮距 1495 / 1505 mm。后视镜另计，总宽取 1918 mm。侧视轮心相距 623 px，按标注的 2310 / 3915 比例对应车长约 1056 px。前悬取 755 mm，后悬 850 mm，车身从 Z = −2005 至 +1910 mm。

| 排量 | 高 mm | 四轮胎规 | 轮辋 | 前后制动盘 mm |
| --- | ---: | --- | --- | --- |
| 1.5 S | 1235 | 195/50 R16 | 6.5J | 258 / 255 |
| 2.0 Limited / SP | 1230 | 205/45 R17 | 7J | 280 / 280 |
| 2.0 Spirit Racing / 12R | 1245 | 205/45 R17 | 7J | 280 / 280 |

前、侧、后视取自[2015 年软顶三视图](https://drawingdatabase.com/mazda-mx-5-2015/)的[原图](source-nd-2015.gif)，与 [2016 英规手册第 18 页](https://autocatalogarchive.com/wp-content/uploads/2017/04/Mazda-MX-5-2016-UK.pdf#page=18)交叉核对。俯视取自[Mazda 救援图第 1 页](https://media-assets.mazda.eu/raw/upload/mazdaat/globalassets/mmd-local-pages/rettungskarten/mx-5/mazda-mx-5_nd.pdf#page=1)的[原始文件](source-mazda-rescue-2015.pdf)。共用软顶双门外廓、灯罩外缘、玻璃与轮拱位置，按各期实车区分前围。

原图按像素裁切，保持长宽比和方向。表中原点为正后视中线落地点、侧视两轴中点落地点或俯视两轴中点。PDF 坐标为从左上角量取的点。

| 视角 | 裁切左上 | 分图宽 × 高 px | 分图原点 px | 统一比例 |
| --- | --- | --- | --- | --- |
| 正 | 235,115 | 579 × 382 | 291.5,364 | 车身 468 px / 1735 mm |
| 后 | 2160,108 | 580 × 387 | 287.5,371 | 车身 468 px / 1735 mm |
| 侧 | 918,90 | 1132 × 408 | 560.5,389 | 轮心 249、872，相距 623 px / 2310 mm |
| 俯 | 72,167 至 524,391 | 1808 × 896 | 881.135,449.096 | 车长 1719.236 px / 3915 mm |

正后视分别以不含镜宽度和胎底对齐。两侧轮胎接地点齐平，镜体及两侧车肩近似对称，灯心与牌照细线只用来定位。侧视轮心等高，每侧一个长车门和一个把手，后方为敞篷机构。线稿风挡最高点换算约 1210–1216 mm，车高取手册的闭篷数据。俯视源为 2015 年 10 月的软顶救援卡，按每点 4 px 裁出整车。车头向左，端点横坐标 42.376 和 1761.612 px，侧视前悬用于定位前轴。左右外缘对称，车内救援色块、座位、开篷机构和镜座不用于量取车身宽度。

## 重建与核对

下列车身和灯窝的对照页保留提交 `e3fa2a2` 时的八车模型。含顶篷和新风挡的装配见上方三维开合对照。

[打开离线三维对照页](checks/model-compare.html)，可在两侧分别选择重建前的模型、灯窝修改前的 ND3 或八款现版车。两侧镜头、车漆和光照同步，支持放大、隐藏车轮和显示线框。拖动旋转，滚轮缩放，双击恢复当前机位。

下列两张对比图中，左为旧版，右为该次提交的游戏装配。[同机位前后对比](checks/model-comparison.png) · [新旧四视叠图](checks/model-overlay-comparison.png) · [现版四视叠图](checks/model-overlay.png) · [灯角放大](checks/model-lamps.png) · [四角](checks/model-quarters.png) · [转动光源](checks/model-light.png)

- [39 个车身截面](docs/sections.csv)从前杠量到后杠，不含镜壳和车轮。[测量脚本](docs/sections.py)在 PDF 上沿矢量描线中心取两侧半宽，镜座遮挡的一小段用两端连线估计。模型则用车漆和灯罩三角形与同一截面的交线量取。旧版平均绝对差 72.37 mm，新版 3.53 mm。新版最大差 9.45 mm，在前方 Z = +700 mm。靠近两端时，纵向位置微小变化会明显影响读数。这些差值只反映与该图的吻合程度。
- 机盖中央压低，轮眉外肩沿车门延续至后轮。前杠、灯座和机盖分别向内收。[前杠对比](checks/model-facelift.png)中左为 ND2，右为 ND3。后者缩小原日行灯窝，在格栅一侧加入雷达盖。低模省略牌照文字、天线、排气小件与改款灯内分色。
- [尾灯局部三维对照](checks/model-compare.html#tail)左为灯窝修改前，右为当前 ND3 2.0 SP。[灰车实拍叠图](checks/model-tail-trace.png)用青色标灯罩，绿色标灯窝，黄色标厢盖折边和后杠棱线。厢盖在两灯间向外折，后杠沿另一条更低的棱线转入两侧。灯窝下沿独立收回，下面保留连续的宽漆面。
- [正后与正侧线稿](checks/model-tail-drawing.png)按整车比例检查灯罩。每侧用单色红面，圆灯在自身倾斜的平面内按半径 75 mm 取点，灯翼从外侧弦向前包住翼子板。详见[实拍、取点与来源](docs/rear.md)。
- 风挡中心上下缘的 Z 约为 −80 / +493 mm，横向约 400 mm 处为 −100 / +446 mm，外角收至 −127 / +276 mm。玻璃采用连续法线。框、后视镜、桶椅和双防滚架分别建面。驾驶员位于负 X。车壳以 Limited 的 1230 mm 为基准。装配时 S 上移 5 mm，Spirit Racing 上移 15 mm，灯具锚点同步移动，轮心和轮胎由各自规格确定。
- 原厂及改装轮组检查左右满舵和车身降低 0、20、40 mm 的轮拱、内衬与底板间隙。两侧用射线核对正面、侧面、多角度灯罩投影、转向灯与头灯锚点，并检查尾翼支座。灯角、开口、轮心与风挡均从游戏装配复核。

## 实车参考

[六个机位实拍与装配对照](checks/model-all-photos.png)按 ND1、ND2、ND3 的前后斜照排列，分别对照 `nd115`、`nd220` 和 `nd`。每一组左为实车、右为游戏车，以轮心、风挡、镜壳、灯角和车身外沿估计视角、俯仰、横滚与透视。仅统一缩放。每款目录另存该版本与同一期照片的对照。未配对的反侧角度由左右斜视和图纸复查。检查用深红或白色涂装，车轮颜色与玻璃反光为示意。英规照片和线稿仅作同车身外形对照，性能和轮组取自上表资料。

1. ND1 [前斜照](photos/nd1-front.jpg) · [后斜照](photos/nd1-rear.jpg)。[Carsensor 2015 日规软顶前视](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F004_M001_1_L.jpg)与[后视](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F004_M001_2_L.jpg)用于开篷姿态、风挡、灯角与前后杠。轮面与动力按各自市场登记。
2. ND2 [前斜照](photos/nd2-front.jpg) · [后斜照](photos/nd2-rear.jpg)。[2019 英规手册](https://autocatalogarchive.com/wp-content/uploads/2019/04/Mazda-MX-5-2019-UK.pdf#page=38)第 38、39 页的软顶选装车用于前后杠、翼子板和侧影。附加下裙、尾翼及选装轮面不计入原厂轮廓。另见第 11 页的[前灯](photos/nd2-head.jpg)和[尾灯](photos/nd2-tail.jpg)。
3. ND3 [前斜照](photos/nd3-front.jpg) · [后斜照](photos/nd3-rear.jpg)。[2024 英规手册](https://media-assets.mazda.eu/raw/upload/mazdauk/globalassets/uk/pdfs/fy159/p2/4.09.24/mx-5/mx-5-price-and-spec-sept-2024.pdf#page=21)第 21 页的白色开篷选装车用于核对改款格栅、灯角及后保险杠。附加下裙、尾翼和轮面不用于确定原厂尺寸。第 5 页核对[防滚架](photos/nd3-hoops.jpg)。[日规合篷前斜照](photos/nd3-front-closed.jpg)只用于前脸，见 [Carsensor](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F004_M009_1_L.jpg)。 另用[右后方](photos/rear-three-quarter.jpg)检查尾灯外尖，[照片出处](https://ccsrpcma.carsensor.net/CSphoto/cat/MA/S017/MA_S017_F004_M011_2_L.jpg)。[SP 同机位局部](checks/model-photo-details.png)

## 导出

[建模脚本](docs/model.py)在独立的 [ND1 / ND2](docs/nd12.blend) 和 [ND3](docs/nd.blend) 场景中按米对齐底图。导出为游戏坐标 (X,Z,−Y)，[索引网格](../../../src/js/simulation/vehicle-dynamics/nd-mesh.mjs)按毫米记录。对照页按装配网格统计车身三角面，包含内衬、底板、座椅、风挡、镜壳、镜面与防滚架，不含驾驶员、车轮。提交 `e3fa2a2` 时的车身为 704 个三角面。加入收纳槽并简化行李厢盖后，车身为 716 面，装配顶篷后开篷 906 面、闭篷 920 面。厢盖中间为一块平面，两侧各沿一道纵向折边收向尾灯。见[软顶与 RF 同机位对照](../Mazda-MX-5-ND-RF/checks/model-lid.png)。

先用[软顶动作采样脚本](docs/roof-motion.mjs)将游戏机构写入输出目录的 `nd-cloth.json`。工作区建模按项目 Blender 审批流程执行，[形态键导入脚本](docs/cloth_animation.py)读取该文件。先检查独立输出下的 `nd/`，再同步工程与网格。仅复核固定车身时，用[装配脚本](../Toyota-GR86/docs/assembly.mjs) 向同一工作目录的 `game/` 导出八款车，运行 [检查脚本](docs/checks.py) 复测。脚本接受工作目录和 `draft` 或 `game`，工作目录下的 `out/nd/` 存放 Blender 导出。可另传改动前保存的旧版装配 JSON 来更新新旧对比。检查脚本依赖 NumPy、Pillow 和 PyMuPDF。[对照页打包脚本](docs/compare.py)从同一工作目录读取装配数据，默认保留旧车身快照。

## 开篷联合复核

这组开篷对照中，软顶车身 716 面，固定密封边 2 面，收纳后保留 188 面，合篷增加 14 面侧窗。开篷和闭篷分别为 906 和 920 面。新旧叠图裁切不同，另裁侧视图的轮心横坐标为 249 / 872 px。

旧版合图中，侧视前后轮心横坐标约为 1166.5 / 1789.5 px，正、后视不含镜车宽约为 468 / 468 px。

[前灯与前杠同色对比](../Honda-S2000-AP1/checks/s2000-mx5-lamps.png) · [后轮至尾灯改前改后](../Honda-S2000-AP1/checks/s2000-mx5-tail.png) · [线稿叠图](../Honda-S2000-AP1/checks/s2000-mx5-overlay.png)
