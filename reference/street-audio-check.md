# 新增 11 款车的声源核查

本轮对照公开实录和游戏烘焙的发动机干声。没有加入第三方音频，也没有根据未核实的样本修改调音。

| 游戏车型 | 怠速 / 中负荷 / 高负荷低频主峰（Hz） | 录音及结论 |
|---|---|---|
| 混动小车 | 53 / 54 / 90 | [2015 年同代车内加速](https://freesound.org/people/buddhafish/sounds/327721/) 18.4 秒。三等分主峰中位数 51 → 78 → 53 Hz。中段处于游戏两加速采样点之间。纯电时游戏不播放发动机干声。 |
| 混动掀背车 | 53 / 55 / 92 | [2006 年湿路录音](https://freesound.org/people/bmacphail/sounds/795866/) 属上一代，未采用。 |
| 都市小车 | 53 / 64 / 107 | [汽油启动](https://freesound.org/people/Calcuttan/sounds/187590/) 为其他车型，[另一条启动录音](https://freesound.org/people/Calcuttan/sounds/187593/) 未核实代际，不能校准。 |
| 家用 SUV | 52 / 63 / 210 | 检索到的插混版倒车提示音与目标汽油动力不符。 |
| 家用轿车 | 52 / 64 / 107 | [熄火片段](https://freesound.org/people/henrique85n/sounds/160443/) 前段约 54 Hz，比游戏怠速高 2 Hz。另一个[发动机片段](https://freesound.org/people/Pogotron/sounds/61073/) 前段 36 Hz。缺年份、转速与麦克风位置，不能用来确定怠速偏差。 |
| 涡轮运动轿车 | 39 / 104 / 173 | 未找到能确认同代 2.5T 直六的原厂录音。 |
| V8 轿车 | 48 / 124 / 207 | 未找到可核实的 5.4L 机械增压版样本。 |
| 双涡轮跑车 | 40 / 102 / 170 | [测功机拉转](https://freesound.org/people/editboy23/sounds/496171/) 低频主峰中位数 173.0 Hz，代际、改装和转速未知，不能判断原厂双涡轮音色。 |
| 四驱运动轿跑 | 43 / 120 / 200 | [车内打滑](https://freesound.org/people/martian/sounds/194701/) 缺发动机与代际信息，预览未成功解码。 |
| 双排皮卡 | 50 / 44 / 73 | [行驶](https://freesound.org/people/blaukreuz/sounds/520248/) 和 [拉转](https://freesound.org/people/Alex_hears_things/sounds/379914/) 预览未成功解码，发动机待确认。 |
| 高顶厢车 | 50 / 43 / 72 | [1990 年滑门声](https://freesound.org/people/YleArkisto/sounds/332853/) 不包含目标发动机工况。 |

## 测量口径

游戏取 src/audio/bake-engine-lab.js 的 bakeEngineLab() 输出。三列依次取怠速零负荷、红线 30% 转速及 40% 负荷、红线 50% 转速及全负荷。计算每阶正余弦系数平方和，频率为阶数乘以转速除以 120。选取 35 至 300 Hz 内能量最大的谱线。主峰可能在不同谐波之间跳转。

公开试听片段解码为单声道 8 kHz，0.5 秒 Hann 窗，步长 0.25 秒，取相同频段内逐窗主峰的中位数。混动小车加速中段 300 至 1200 Hz 相对低频能量约 −21.1 dB，游戏两加速点为 −31 和 −26 dB。家用轿车熄火片段前段约 −6.6 dB，游戏怠速干声 −30 dB。实录包含路噪、附件及麦克风响应，游戏干声不含后混音效果。缺同步转速、踏板和录音增益，不能据此计算绝对响度、判断音色还原度或直接补偿均衡器。
