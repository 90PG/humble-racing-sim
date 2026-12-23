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
| R33 | 一至五挡 1415、850、574、452、339 | 14.8、22.0 | 0.313 m | 0.319 m | 0.914 |
| R34 | 二至六挡 962、686、538、419、323 | 14.2、19.8 | 0.314 m | 0.320 m | 0.920 |

设总传动比为挡位齿比乘终传比。由手册转速线斜率换算各挡滚动半径，取中位数。驱动力乘 9.80665 换算为 N，再按下式逐挡计算，取中位数降低读图误差。

`系数 = 峰值驱动力 (N) × 滚动半径 (m) ÷ (峰值扭矩 (N·m) × 总传动比)`

用图示半径反推，两车的传动效率均约 90%。用游戏半径得到上表的 `driveEfficiency`，使模拟轮上驱动力与手册一致。扫描图线宽、刻度和原厂制图假设都会影响结果，无法据此断定两车实测效率相差 0.6 个百分点。未找到同工况下原厂车发动机与轮端配对测功数据。

[NISMO 飞轮目录](https://www.nismo.co.jp/products/web_catalogue/clutch_mission/lightweight_flywheel.html)括号内的原厂惯量指标为 BCNR33 2.904、BNR34 2.615。仅取比值约 0.90 作为两车等效惯量比例的近似约束。结合 [R34 V·spec 路试](https://www.whichcar.com.au/features/gt-r-retrospective-skylines-new-limit-nissan-gt-r)的零百和 400 米成绩，取 R34 发动机侧等效惯量 0.135 kg·m²，R33 为 0.150 kg·m²。两项都是模型拟合值，整套旋转部件的惯量还受曲轴、离合器等影响。R33 标准版没有套用 V·spec 的加速成绩。

## R32 传动标定

1989 年手册第 9 页给出了发动机曲线，未找到该版本的分挡驱动力图。[NISMO](https://www.nismo.co.jp/products/web_catalogue/clutch_mission/lightweight_flywheel.html)将 BNR32 与 BCNR33 列在同一行，原厂飞轮质量均为 9.65 kg，惯量指标均为 2.904。两车的 RB26DETT 和五挡传动比相近，R32 沿用 R33 的发动机侧等效惯量 0.150 kg·m²。单轮惯量保留 1.30 kg·m² 的估值，缺少原配轮胎总成的惯量实测。

保持起步转速、换挡时间、扭矩曲线和车重不变，按[《Car Graphic》长期测试车](https://www.shinodaautomobile.com/Details/49y37bvh6hkm7yqeqpg8e5gvnq)的 0–100 km/h 4.9 秒与 400 米 13.2 秒联合拟合。传动系数取 0.900，两项误差均约 0.01 秒。该系数也接近 R33 手册反推的效率，但无法单凭加速时间分离传动损失与轮胎、起步等因素。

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
| R32 | 4.89 s | 3.26 s | 13.21 s |
| R33 | 5.06 s | 3.39 s | 13.37 s |
| R34 | 4.83 s | 3.31 s | 13.19 s |
| R35 | 3.60 s | 2.29 s | 11.68 s |

[规格测试](../tests/car-catalog.test.mjs)检查各挡传动比、额定扭矩和峰值转速。[动力测试](../tests/skyline-gtr.test.mjs)抽查扭矩采样点及 R33、R34 二三挡轮上驱动力，并对照 [R32](blueprints/Nissan-Skyline-BNR32/README.md) 和 [R34](blueprints/Nissan-Skyline-BNR34/README.md) 的同期路试。R35 另检验三挡轮端功率、静止到 60 mph、四分之一英里用时和冲线速度。[物理基线](physics-baseline.json)另包含各车的制动和转向表现。
