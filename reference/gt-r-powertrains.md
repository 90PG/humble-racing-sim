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
- 超出图示范围的扭矩、增压响应和换挡时间仍为估值。R32 和 R35 保留原有传动标定。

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

## 复测

原厂配置，干燥柏油，最佳胎温，开启 ABS、TC 和 ESC，静止全油门起步。400 米按实际位置跨线时刻插值。80–120 km/h 为同一次连续加速的区间用时。

| 车型 | 0–100 km/h | 80–120 km/h | 400 米 |
| --- | ---: | ---: | ---: |
| R32 | 4.94 s | 3.28 s | 13.24 s |
| R33 | 5.06 s | 3.39 s | 13.37 s |
| R34 | 4.83 s | 3.31 s | 13.19 s |
| R35 | 3.63 s | 2.34 s | 11.79 s |

[规格测试](../tests/car-catalog.test.mjs)检查各挡传动比、额定扭矩和峰值转速。[动力测试](../tests/skyline-gtr.test.mjs)抽查扭矩采样点及 R33、R34 二三挡轮上驱动力，并对照 [R32](blueprints/Nissan-Skyline-BNR32/README.md) 和 [R34](blueprints/Nissan-Skyline-BNR34/README.md) 的同期路试。[物理基线](physics-baseline.json)另包含各车的制动和转向表现。
