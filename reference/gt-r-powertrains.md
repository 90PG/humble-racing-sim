# 日规市售 GT-R 动力曲线

[车辆参数](../src/js/simulation/vehicle-dynamics/310-car-specs.mjs)采用发动机全负荷扭矩，转速点之间做线性插值。功率由扭矩和转速计算。车轮实际获得的驱动力还受油门、增压建立、换挡、传动效率和轮胎滑移影响。

## 资料与适用范围

| 游戏车型 | 额定数据 | 曲线来源 |
| --- | --- | --- |
| R32（1989） | [280 PS / 6800 rpm，353 N·m / 4400 rpm](https://www.goo-net.com/catalog/NISSAN/SKYLINE/1501472/) | [1989 年 8 月日产手册](https://jdm-catalogues.com/catalogues/nissan/skyline/r32/nissan_skyline_r32_gtr/)，PDF 第 9 页右下 |
| R33（1995 标准版） | [280 PS / 6800 rpm，367.7 N·m / 4400 rpm](https://www.goo-net.com/catalog/NISSAN/SKYLINE/1501496/) | [1998 年 5 月日产手册](https://jdm-catalogues.com/catalogues/nissan/skyline/r33/nissan_skyline_r33_gtr/)，PDF 第 7 页左侧。用同代 RB26DETT 的曲线近似 1995 款，未找到 1995 年首发版完整曲线 |
| R34（1999 V·spec） | [280 PS / 6800 rpm，392.3 N·m / 4400 rpm](https://www.goo-net.com/catalog/NISSAN/SKYLINE/1501419/) | [1999 年 1 月日产手册](https://jdm-catalogues.com/catalogues/nissan/skyline/r34/nissan_skyline_r34_gtr/)，PDF 第 18 页右上 |
| R35（2007 年 12 月上市） | [480 PS / 6400 rpm，588 N·m / 3200–5200 rpm](https://www.goo-net.com/catalog/NISSAN/GTR/10043801/) | [NISMO 2019 目录第 6 页](https://www.nismo.co.jp/products/catalogue_2019/pdf/8.pdf#page=1)右侧对比图，只读绿色 08MY 純正曲线，排除 S1 和 17MY |

### 读图和换算

- RB26DETT 按图右轴每 400 rpm 读取 1600–7200 rpm 的扭矩，1 kgf·m 按 9.80665 N·m 换算。扫描线宽和双曲线交叉会引入读数误差。峰值采用车型目录，6800 rpm 处按额定功率折算，邻近点做小幅调整以避免线性插值产生更高的功率峰值。
- VR38DETT 图中纵轴没有数值刻度。用绿色虚线距横轴的高度表示相对扭矩，1200–3200 rpm 按 3200 rpm 处的 588 N·m 定标，3200–5200 rpm 保留标称平台。5200–6400 rpm 按两端标称值缩放图中的下降幅度。6400–7000 rpm 参考绿色实线的功率趋势并限制在额定峰值内。未直接套用轮上测功数值。
- 超出图示范围的扭矩、增压响应和换挡时间仍为估值。下文的传动系数和发动机侧等效惯量均为游戏拟合值。

## R33 与 R34 传动标定

[日产 R33 手册](https://jdm-catalogues.com/catalogues/nissan/skyline/r33/nissan_skyline_r33_gtr/)第 7 页和 [R34 手册](https://jdm-catalogues.com/catalogues/nissan/skyline/r34/nissan_skyline_r34_gtr/)第 18 页同时给出了发动机扭矩与分挡驱动力。按「走行性能曲線」左轴读取各挡峰值驱动力，避开坡度阻力线。R33 采用全部五个前进挡。R34 一挡和倒挡的曲线标注与齿比顺序有歧义，只采用二至六挡。R33 按 1995 年标准版的峰值扭矩和传动比计算，同代后期手册仅作近似。

| 车型 | 各挡峰值驱动力，约 kgf | 二、三挡每千转车速，约 km/h | 图示滚动半径 | 游戏滚动半径 | 游戏传动系数 |
| --- | --- | --- | ---: | ---: | ---: |
| R33 | 一至五挡 1415、850、574、452、339 | 14.8、22.0 | 0.313 m | 0.319 m | 0.917 |
| R34 | 二至六挡 962、686、538、419、323 | 14.2、19.8 | 0.314 m | 0.320 m | 0.927 |

设总传动比为挡位齿比乘终传比。由手册转速线斜率换算各挡滚动半径，取中位数。驱动力乘 9.80665 换算为 N，再按下式逐挡计算。

`系数 = 峰值驱动力 (N) × 滚动半径 (m) ÷ (峰值扭矩 (N·m) × 总传动比)`

用图示半径反推，各挡系数的中位数均约 90%。游戏只能给每车一个传动系数，旧的中位数法使 R34 五挡偏低约 11.3 kgf。改用游戏半径，以 0.001 为步长选择使各挡最大绝对力误差最小的 `driveEfficiency`。R33 和 R34 的最大偏差分别约 9.1 和 8.2 kgf。扫描图线宽、刻度和原厂制图假设都会影响结果，游戏系数的差距不能视为两车实测传动效率之差。未找到同工况下原厂车发动机与轮端配对测功数据。

[NISMO 飞轮目录](https://www.nismo.co.jp/products/web_catalogue/clutch_mission/lightweight_flywheel.html)括号内的原厂惯量指标为 BCNR33 2.904、BNR34 2.615。仅取比值约 0.90 作为两车等效惯量比例的近似约束。结合 [R34 V·spec 路试](https://www.whichcar.com.au/features/gt-r-retrospective-skylines-new-limit-nissan-gt-r)的零百和 400 米成绩，取 R34 发动机侧等效惯量 0.135 kg·m²，R33 为 0.150 kg·m²。两项都是模型拟合值，整套旋转部件的惯量还受曲轴、离合器等影响。R33 标准版没有套用 V·spec 的加速成绩。

## R32 传动标定

1989 年手册第 9 页给出了发动机曲线，未找到该版本的分挡驱动力图。[NISMO](https://www.nismo.co.jp/products/web_catalogue/clutch_mission/lightweight_flywheel.html)将 BNR32 与 BCNR33 列在同一行，原厂飞轮质量均为 9.65 kg，惯量指标均为 2.904。两车的 RB26DETT 和五挡传动比相近，R32 沿用 R33 的发动机侧等效惯量 0.150 kg·m²。单轮惯量保留 1.30 kg·m² 的估值，缺少原配轮胎总成的惯量实测。

保持起步转速、换挡时间、扭矩曲线和车重不变，按[《Car Graphic》长期测试车](https://www.shinodaautomobile.com/Details/49y37bvh6hkm7yqeqpg8e5gvnq)的 0–100 km/h 4.9 秒与 400 米 13.2 秒联合拟合。传动系数取 0.900。复测两项误差分别约 0.004 和 0.034 秒。该系数也接近 R33 手册反推的效率，但无法单凭加速时间分离传动损失与轮胎、起步等因素。

## R32、R33 和 R34 中高速与四分之一英里

### 校准依据

三车保留市售扭矩曲线、车重、齿比、换挡时间和转动惯量。将游戏风阻项 `aeroDrag × 1280 × v²` 与 `0.5 × ρ × Cd × A × v²` 对齐，空气密度假定为 1.225 kg/m³。按各车原厂宽高分别标定正视图横纵尺度，分水平条带量取车身、轮胎和后视镜的轮廓宽度，梯形积分估算迎风面积。车窗按实心处理，车底空隙不计。图纸比例及轮廓读数有误差。

| 车型与图纸 | 风阻系数 Cd | 估计迎风面积 | 早期 aeroDrag | 现用 aeroDrag |
| --- | ---: | ---: | ---: | ---: |
| [R32](blueprints/Nissan-Skyline-BNR32/README.md) | 0.40 | 1.93 m² | 0.000320 | 0.000370 |
| [R33](blueprints/Nissan-Skyline-BCNR33/README.md) | 0.35 | 1.98 m² | 0.000310 | 0.000332 |
| [R34 V·spec](blueprints/Nissan-Skyline-BNR34/README.md) | 0.36 | 2.08 m² | 0.000305 | 0.000358 |

Cd 取自 [Club Nissan Skyline 的尾翼位置对照表](https://skylinespain.com/wordpress/aerodinamica-aleron-trasero/)，属于二手资料。R32 尾翼固定，[Skyline GT-R USA](https://www.gtrusablog.com/2018/10/nissan-skyline-gt-r-r32-aerodynamics.html)亦列出 0.40。按正视图逐行量取车宽，含后视镜所在行的水平空隙，三车迎风面积上界估算约 1.99、2.03、2.10 m²。与原轮廓估值相差约 1–3%，仍采用去除空隙的原估值。

### R33、R34 市售尾翼与风阻

**两车均采用 0° 低阻档作为模拟参考，交车档位和各次路试档位尚未核实。** [《Best Car》](https://bestcarweb.jp/usedcar/271937?prd=2)记载 R33 从 0° 到 18° 可调四档，[《Wheels》同期报道](https://www.whichcar.com.au/features/classic-wheels/archive-nissan-r33-skyline-gt-r)转述日产给出的 Cd 为 0.35，与表中最低档相符。[日产 R34 发布资料](https://global.nissannews.com/ja-JP/releases/skyline-gtr-presskit)说明可调翼片每档 10°，共四档，最大 30°。[1999 年市售手册](https://jdm-catalogues.com/catalogues/nissan/skyline/r34/nissan_skyline_r34_gtr/)印刷页 13 标注 0° 为第一档，图中 R34 未装扩散器，纵轴没有数值，无法据此确定 V·spec 的绝对 Cd 或出厂档位。

另按[1998 年 R33 手册](https://jdm-catalogues.com/catalogues/nissan/skyline/r33/nissan_skyline_r33_gtr/) PDF 第 7 页及上述 R34 手册 PDF 第 18 页的「走行性能曲線」交叉检查。取最下方平路阻力线，从 60 到 200 km/h 每隔 20 km/h 估读一次，单位 kgf。以 m/s 为速度单位，拟合 F = a + b v²，保留常数项。将斜率 b 乘 9.80665 后除以 1280，得到与游戏可比较的二次项。

| 车型 | 依次读取的平路阻力（约 kgf） | 折算二次项 |
| --- | --- | ---: |
| R33 | 48.7、58.4、69.9、83.4、102.1、122.4、145.3、172.4 | 0.000336 |
| R34 | 32.9、42.7、55.4、71.9、90.7、111.5、134.6、162.2 | 0.000352 |

与现用值相差均不到 2%。曲线包含随车速变化的轮胎阻力等因素，扫描线宽也会影响结果。R33 图来自同代后期车型，R34 图未单列 V·spec。这些读数只用于核对量级，无法分辨相邻尾翼档位。

下表为游戏风阻敏感性测试。按估算面积 R33 约 1.98325 m²、R34 约 2.07637 m² 换算，代码保留面积计算的中间位数，最终 `aeroDrag` 四舍五入到小数点后六位。只改变风阻，固定下压力、动力曲线和换挡策略，从静止全油门加速，未施加日规限速。实车调整尾翼也会改变下压力。

| 车型 | 尾翼档位 | Cd | aeroDrag | 模拟 100–200 km/h | 模拟 1/4 英里 |
| --- | ---: | ---: | ---: | ---: | ---: |
| R33 | 0° | 0.35 | 0.000332 | 15.04 s | 13.53 s |
| R33 | 6° | 0.36 | 0.000342 | 15.20 s | 13.54 s |
| R33 | 12° | 0.37 | 0.000351 | 15.34 s | 13.54 s |
| R33 | 18° | 0.39 | 0.000370 | 15.66 s | 13.56 s |
| R34 V·spec | 0° | 0.36 | 0.000358 | 15.55 s | 13.24 s |
| R34 V·spec | 10° | 0.37 | 0.000368 | 15.72 s | 13.25 s |
| R34 V·spec | 20° | 0.38 | 0.000378 | 15.90 s | 13.26 s |
| R34 V·spec | 30° | 0.40 | 0.000397 | 16.25 s | 13.27 s |

### 各挡升挡点

按游戏原厂全油门曲线和齿比，在同一轮速比较换挡前后驱动力。令 `r = 下一挡总传动比 / 当前挡总传动比`，升挡后转速为 `n × r`。两挡的传动效率和轮胎半径相同，取首次满足 `T(n) ≤ r × T(n × r)` 的整数转速。到 8000 rpm 仍未相交时在红线升挡。表中数值为按扭矩曲线计算的模拟驾驶员换挡点，7200 rpm 以上的扭矩为外推值，整数精度仅为复现计算。

| 车型 | 1 → 2 | 2 → 3 | 3 → 4 | 4 → 5 | 5 → 6 |
| --- | ---: | ---: | ---: | ---: | ---: |
| R32 | 8000 | 8000 | 7695 | 7751 | — |
| R33 | 8000 | 7820 | 7540 | 7603 | — |
| R34 | 8000 | 7895 | 7691 | 7738 | 7662 |

复测采用同一次全油门加速，30、60、120 和 240 Hz 的 100–200 km/h 结果一致到 0.01 秒。R32、R33、R34 分别为 15.00、15.04、15.55 秒。R34 在约 199.2 km/h 升五挡，计时仍包含换挡中断。以上为游戏在未施加[日规约 180 km/h 限速](https://www.pistonheads.com/features/ph-buying-guides/nissan-skyline-gt-r-r34--ph-used-buying-guide/42101)时的表现。

R33 依照 [MotorTrend 原装 1995 年车的起步操作](https://www.motortrend.com/reviews/nissan-skyline-gt-r)将一挡起步转速设为 6000 rpm，升挡后解除这一转速下限。6000 rpm 为该次试车的操作选择。相同新风阻及传动系数下，按原先的 4400 rpm 起步，模拟零百为 5.05 秒，四分之一英里为 13.41 秒。

### 实测对照

从静止计时，四分之一英里为 402.336 米。另列最后 66 英尺（20.1168 米）的平均速度，避免与冲线瞬时速度混用。旧刊不一定注明是否扣除首英尺和尾速采样窗口，比较时保留其原口径。

| 车型 | 实车四分之一英里 | 模拟四分之一英里 | 模拟末 66 英尺均速 | 模拟冲线瞬时速度 |
| --- | --- | ---: | ---: | ---: |
| R32 | [1990 年测试 13.10 秒](https://www.whichcar.com.au/features/1991-r32-nissan-skyline-gt-r-legend-series)，[1989 年 Motor 记录 13.47 秒](https://www.gtrusablog.com/2017/03/nissan-skyline-gt-r-0-60-mph-and-14.html) | 13.28 秒 | 104.14 mph | 168.85 km/h |
| R33 | [MotorTrend 原装 1995 款 13.58 秒，101.92 mph](https://www.motortrend.com/reviews/nissan-skyline-gt-r) | 13.53 秒 | 104.08 mph | 167.81 km/h |
| R34 V·spec | [英国 Autocar 转录 13.2 秒，111 mph](https://autotrimdb.com/nissan/gt-r/r34/)，[Road & Track 转录 13.7 秒](https://www.geocities.ws/nissanskyline_uk/r34randt.HTM) | 13.24 秒 | 103.96 mph | 168.58 km/h |

- R32 保留日规 1430 kg。[澳洲路试](https://www.whichcar.com.au/features/gt-r-retrospective-blood-sports-nissan-gt-r)的 100–160 km/h 约 8.4 秒，但文中车重为 1530 kg。没有按该车的成绩下调日规版功率。
- R33 的末段均速仍比 MotorTrend 所报尾速高 2.16 mph。原文未明确是否为 V·spec，也未列测试载荷。只将该车作为同年原装车参照，排除同篇改装 R34。另作载荷敏感性检查，模拟增加 75 kg 后为 13.75 秒、102.92 mph，未把此假设写入车重。
- R34 的日规 [Car Graphic 400 米](https://www.whichcar.com.au/features/gt-r-retrospective-skylines-new-limit-nissan-gt-r)和英规四分之一英里分开比较。[Road & Track 分段转录](https://www.geocities.ws/l_sp3c/lol/skylinespecs.html)给出 60–100 mph 约 7.8 秒，模拟为 7.45 秒。该车只行驶了 350 英里。两份四分之一英里记录的尾速相差约 7.5 mph，不能由单次尾速确定日规版实际输出。

三车均缺少同配置、同条件的完整公制中间分段。下表为游戏回归值，80–120 和 100–160 km/h 均从同一次静止全油门加速中截取。作为另一项核对，用同一份报道的四分之一英里时间减去 0–60 mph 时间，比较达到 60 mph 后到冲线的时间。它随起步成绩和剩余距离变化。

| 车型 | 80–120 km/h | 100–160 km/h | 60 mph 至终点（模拟） | 60 mph 至终点（路试推算） |
| --- | ---: | ---: | ---: | ---: |
| R32 | 3.29 s | 6.68 s | 8.64 s | Motor 13.47 − 5.05 ≈ 8.42 s |
| R33 | 3.39 s | 6.86 s | 8.61 s | MotorTrend 13.58 − 5.12 ≈ 8.46 s |
| R34 | 3.32 s | 7.04 s | 8.69 s | Autocar 13.2 − 4.6 ≈ 8.6 s |

## R35 传动标定

- [日产首发日规量产车](https://www2.nissan.co.jp/HERITAGE/DETAIL/418.html)额定 480 PS。[COBB 日规原车测功记录](https://www.2009gtr.com/2008/02/cobb-tunings-r35-gt-r-on-dyno.html)采用 Mustang 四驱台架，因四挡受限速影响，用三挡测得峰值 419 hp。统一单位后取 `419 × 745.7 ÷ (480 × 735.5) ≈ 0.885`。不同于分挡驱动力图，这是轮上峰值与额定功率之比，受海拔、轮胎、测功负载和个体功率差异影响，不能单独确定机械效率。测试只校验模型在 6400 rpm 的稳态轮端功率。
- [Edmunds 同期量产车称重](https://www.edmunds.com/nissan/gt-r/2009/long-term-road-test/)给出前后单轮含胎 63 和 67 lb，借用同尺寸美规车的数据。[同期原厂轮圈资料](https://minkara.carview.co.jp/userid/16146/blog/10710387/)给出 11.6 和 12.2 kg。取前后平均，轮圈和轮胎质量约 11.9 和 17.6 kg。按 20 英寸轮圈与原配胎外径估算两者回转半径为 0.22 和 0.315 m，单轮惯量约为 `11.9 × 0.22² + 17.6 × 0.315² ≈ 2.3 kg·m²`。替换包含传动系的通用单轮估值后，单独计算发动机侧惯量随挡位的变化。
- [首发日规 480 PS 版公布的 0–100 km/h 为 3.6 秒](https://www.webcg.net/articles/amp/9531)。[Edmunds 试驾的日规私人量产车](https://www.germancarforum.com/threads/edmunds-inside-line-full-test-2009-nissan-gt-r.21179/)在 4500 rpm 弹射起步。游戏按该转速起步，以干地零百拟合发动机侧等效惯量为 0.25 kg·m²。该值涵盖随发动机转速变化的部件，缺少整套旋转件的惯量实测。保留原厂扭矩曲线、齿比、车重及前述传动系数和单轮惯量。

### R35 分段与计时口径

[Edmunds 日规车路试对照](https://www.autospies.com/news/index.aspx?submissionid=29527)在抓地力偏低的机场跑道上完成。静止到 60 mph（96.56 km/h）用时 3.6 秒，扣除首英尺为 3.3 秒。四分之一英里按相同的首英尺扣除口径比较，冲线速度取瞬时值。

| 工况 | 静止至 60 mph | 静止至 402.336 m | 扣首英尺至 402.336 m | 达到 60 mph 后至终点 | 冲线速度 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 日规车路试 | 3.60 s | 未单列 | 11.60 s | 约 8.30 s | 120.90 mph |
| 游戏标准干地 | 3.42 s | 11.73 s | 11.42 s | 8.31 s | 121.12 mph |
| 游戏降低抓地力的对照测试 | 3.63 s | 11.91 s | 11.60 s | 8.28 s | 120.83 mph |

路试后段用时由 11.6 − 3.3 得到，两项相减抵消首英尺的计时差。标准干地比路试提前约 0.18 秒冲线，差距主要出现在达到 60 mph 之前。对照测试把轮胎抓地力降至标准干地的 85%，仅用于检验路面影响。这个比例是模拟假设，未实测跑道摩擦系数，游戏默认抓地力不变。

标准干地连续全油门时，80–120 km/h 用时 2.29 秒，100–160 km/h 用时 4.46 秒。未找到相同年款日规车同口径的独立分段实测，以上为模拟结果。游戏保留原有极速设定。[MOTOR 仙台试车](https://www.carsales.com.au/editorial/details/nissan-gt-r-5556/)在 180 km/h 触发限速，其 400 米成绩未用于拟合。

## 复测

原厂配置，干燥柏油，最佳胎温，开启 ABS、TC 和 ESC，静止全油门起步。400 米按实际位置跨线时刻插值。80–120 km/h 为同一次连续加速的区间用时。

| 车型 | 0–100 km/h | 80–120 km/h | 400 米 |
| --- | ---: | ---: | ---: |
| R32 | 4.90 s | 3.29 s | 13.23 s |
| R33 | 5.18 s | 3.39 s | 13.48 s |
| R34 | 4.81 s | 3.32 s | 13.19 s |
| R35 | 3.60 s | 2.29 s | 11.68 s |

[规格测试](../tests/car-catalog.test.mjs)检查各挡传动比、额定扭矩和峰值转速。[动力测试](../tests/skyline-gtr.test.mjs)抽查扭矩采样点及 R33、R34 分挡轮上驱动力，并对照 [R32](blueprints/Nissan-Skyline-BNR32/README.md) 和 [R34](blueprints/Nissan-Skyline-BNR34/README.md) 的同期路试。R35 另检验三挡轮端功率、静止到 60 mph、四分之一英里用时和冲线速度。[物理基线](physics-baseline.json)另包含各车的制动和转向表现。
