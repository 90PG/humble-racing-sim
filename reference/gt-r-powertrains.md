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
- 图示转速以外的曲线、增压响应、传动效率、惯量和换挡设置仍为仿真估值。R33 与 R32 共用五速齿比和终传比，沿用相同的发动机惯量和效率估值，轮端惯量按 17 英寸轮组估算。R33 的加速结果仅代表游戏中的标准版。

## 复测

原厂配置，干燥柏油，最佳胎温，开启 ABS、TC 和 ESC，静止全油门起步。400 米按实际位置跨线时刻插值。80–120 km/h 为同一次连续加速的区间用时。

| 车型 | 0–100 km/h | 80–120 km/h | 400 米 |
| --- | ---: | ---: | ---: |
| R32 | 4.94 s | 3.28 s | 13.24 s |
| R33 | 5.18 s | 3.46 s | 13.47 s |
| R34 | 4.86 s | 3.31 s | 13.19 s |
| R35 | 3.63 s | 2.34 s | 11.79 s |

[规格测试](../tests/car-catalog.test.mjs)检查各挡传动比、额定扭矩和峰值转速。[动力测试](../tests/skyline-gtr.test.mjs)抽查扭矩采样点，并对照 [R32](blueprints/Nissan-Skyline-BNR32/README.md) 和 [R34](blueprints/Nissan-Skyline-BNR34/README.md) 的同期路试。[物理基线](physics-baseline.json)另包含各车的制动和转向表现。
