# EK9 B16B 声浪对比台

独立的浏览器试听工具。同一套转速与油门曲线驱动所有声音系统。

## 打开

双击 [start.command](start.command)，或从仓库根目录运行：

```sh
python3 -m http.server 8769 --bind 127.0.0.1
```

访问 http://127.0.0.1:8769/tools/ek9-sound-lab/ ，点击启动音频。

- **自由油门**：拖动油门或按住 W／空格，转速上升，松开回落。
- **固定转速**：独立调节转速与油门，以便同工况盲听。
- **自动拉转**：统一 12 秒循环曲线，可在运行期间切换系统。
- **进排气**：原厂、仅进气改装、仅排气改装、组合改装四个实际生成的配置。

## 模型与采样

B16B 1997 EK9，81 × 77.4 mm、1595 cc、10.8:1，约 900 怠速、6200 VTEC、8700 限转。车型基础值取自赛车项目的 EK9 车辆记录。不同模拟器的燃烧、气门流量和管路能力不同，使用其各自模型中的对应参数。

| 配置 | 进气管长 | 空气箱/进气容积 | 排气支管长 | 排气流量设置 |
|---|---:|---:|---:|---:|
| 原厂近似 | 310 mm | 2.1 L | 330 mm | 原厂 |
| 开放式冷进气 | 430 mm | 1.5 L | 330 mm | 原厂 |
| 运动排气 | 310 mm | 2.1 L | 430 mm | 高流量 |
| 两者组合 | 430 mm | 1.5 L | 430 mm | 高流量 |

尺寸为原项目声学参数与实验假定，未经原厂台架声压标定。各模拟器的排气建模抽象不完全等价，不能据此评价改装件真车的实际响度。原版与 Open 的 B16B MR 是基于其 B18C5 VTEC 示例改写的，保留其独立排气通道结构和脉冲响应处理，真车的最终汇流与消声器拓扑是近似。Revforge 使用其原生 stock/sport 排气和 stock/cone 进气选项，VTEC 为 two-step 通用模型，其切换口径和车型原厂资料可能不同。

外部模拟器使用实际 PCM 输出，转速点 900、1500、2600、4000、5400、6100、6500、7500、8300 RPM，油门点 15%、50%、100%。浏览器用邻近四个录音循环、转速调整与等功率交叉淡入淡出响应实时控制。低于 15% 油门时使用低负载波形并衰减音量。整套系统共用一个增益，以 4000 RPM 原厂满油门为基准并限制峰值，保留系统内部各改装与工况的相对差异。外部模拟器为离线真实模拟、实时混合播放。Engine Lab 通过游戏原有 48 阶谐波波形及播放函数快照（`engine-lab-voice.js`）合成，保留本次测试基准。UI 的 VTEC 标识根据共用输入状态显示，表示预期原厂切换条件。

## 来源和授权

- Engine Lab：本项目声学求解器和周期波播放器。
- [Engine Simulator](https://github.com/ange-yaghi/engine-sim) by Ange Yaghi (AngeTheGreat)，MIT。使用 [engine-sim-unity-audio](https://github.com/Vangardo/engine-sim-unity-audio) 的开源 headless 捕获工具（内含固定的原 Engine Simulator 核心，提交 85f7c3b959a908ed5232ede4f1a4ac7eafe6b630），在本机做 C++ 构建兼容及固定增益处理。
- [Open Engine Simulator](https://github.com/carlesonielfa/open-engine-sim)，v0.2.2 / 1e226ee7bfbeb1d5012c7696aee82a57355df281，MIT。使用同一捕获流程适配其音频队列与编译器接口。
- [Revforge](https://github.com/Wasabules/revforge)，a463a7ac01339c89c8a11cf0db107f93d85b4eca，MIT。通过 C 接口直接输入转速、油门和负载。
- [Crankwave](https://github.com/SvetlozarValchev/crankwave)，4c925284341ad0ab42d382b673609d2e3ec01c6c，MIT。使用其 C API，B16B 配置来自其既有的 clean-room B18C5 VTEC 模型。该项目原生精度政策支持 Linux x86-64 或 WebAssembly，Mac arm64 的直接原生渲染不受支持。

相关 MIT 授权原文见 `licenses/`。原始声学脉冲响应来自 MIT Engine Simulator 源码，Crankwave 使用校验匹配的原始脉冲响应数据。

## 文件

- `index.html`、`app.js`、`style.css`：独立交互台及混音。
- `profiles/`：各后端可读的 B16B 参数文件。
- `generate-lab.cjs`：调用项目现有声学烘焙器，只生成 EK9。
- `generate-banks.py`、`revforge-render.cpp`、`crankwave-bank.py`、`crankwave-render.cpp`：原生模拟器捕获、音频循环处理。
- `generated/`：已生成的试听声源与工况索引，直接运行页面不需要编译第三方库。

原版与 Open 捕获器移植及固定增益调整记录在 `native/` 下的补丁中。外部模拟器的本地源码和编译缓存位于 `/tmp/ek9-audio-lab`，生成脚本使用该独立目录；目前未将全部外部构建依赖 vendoring 到游戏项目。音频输出是各后端真实计算的测试结果。

## 多车型统一声源选型

车型选择器保留当前后端；当该后端暂无模型时，显示具体状态并停止旧车声源。覆盖表与试听评分分别记录。评分保存在浏览器本地，按候选后端统计覆盖、平均分、最低分和已评分车型数。

代表车来自本游戏已有车辆数据：

| 车型 | 评价架构 |
|---|---|
| Civic Type R EK9 | 高转自然吸气直四、VTEC、进排气改装 |
| GR Yaris | 增压直三 |
| WRX STI | 增压水平对置四缸 |
| BMW 330Ci | 自然吸气直六 |
| Corvette C6 Z06 | 十字曲轴 V8 |
| Ferrari 458 | 平面曲轴 V8 |
| Viper GTS | 大排量 V10 |
| RX-8 | 双转子 |
| Hilux SR5 | 高压共轨涡轮柴油直四 |
| Honda Monkey 125 | 四冲程单缸 |
| CFMoto 450SR | 270° 曲轴并列双缸 |

EK9 保持 4 种硬件配置；其他车先比较原厂配置，使用 6 个从各发动机怠速到约 95.5% 限转的独立转速点和 3 个负载点，统一控制策略、音频采样与播放。所有内燃机的现有 Lab 版本直接用原项目的车型参数生成。Revforge 的 11 款都有实际生成数据，车型映射保存在 `profiles/fleet/*.rev.json`。增压测试根据车辆的增压响应范围驱动归一化增压输入。其通用曲轴、歧管、进排气和车身声学配置尚需车型级校准。CFMoto 的 270° 不等间隔点火在当前 Revforge JSON 接口中尚无独立参数，试听采用通用并列双缸近似。RX-8 则采用 Revforge 原生转子模型。

Engine Simulator 与 Open Engine Simulator 的 WRX、BMW、Corvette 和 Ferrari 来自上游对应活塞布局预设，按现有车规调整尺寸和转速；EJ207 的原始分支近似未模拟完整的涡轮增压系统。Crankwave 的测试覆盖采用其已有 BMW M52、Subaru EJ25、muscle V8 结构模型，映射为 M54、EJ207、LS7 尺寸。其他结构标明未建模；原版/Open/Crankwave 的现有核心没有原生转子声学执行路径，原版和 Open 未提供柴油压燃专用声学模型。Crankwave 具备实验柴油路径，Hilux 仍需适配配置和捕获接口。

如果选统一技术路线，以架构支持与最低车型表现为主要考虑，再依据实际听感和参数可调整性比较。覆盖标记只表示真实试听样本已生成，不代表与真车音色已一致。

`generate-fleet.cjs`、`fleet-banks.py`、`fleet-crankwave.py` 分别负责车型参数和基线、Revforge/Engine Simulator/Open 台架音频以及 Crankwave 台架音频。所有结果位于 `generated/fleet/`，网页直接读取。

### 本轮试听数据覆盖

- Engine Lab：11/11，有现有简化旋转/柴油声源。
- Revforge：11/11；现有 JSON/通用模型的点火间隔与具体管件仍需标定。
- Engine Simulator：5/11。
- Open Engine Simulator：9/11。
- Crankwave：4/11。

新增 378 个实际模拟的转速/负载循环音频，全部完成非静音、有限值、峰值、实际捕获转速检查。浏览器已验证保持 Revforge 后端连续切换 11 款车型、遇到无转子模型的后端正确停止声音、评分持久化。各系统已生成的车型集合不同，公平比较时须注意采用相同车型集合的评分。

## Revforge 实时五路混音

五个独立推子（0–200%）对应进气脉冲、进气气流噪声、排气燃烧脉冲、排气气流噪声和机械/机体噪声。每路支持独听；A 恢复原始比例，B 使用自定义比例。“进排气流 25%”只调整两路气流。切换车辆及 EK9 进排气配置时保留调节比例，旧版总进气/排气比例自动应用到对应两条声轨。

固定车后 5 m 监听点的原生分轨保留进气吸气脉冲、进气管道声学响应及机械增压器的进气音色；进气气流轨包含随机进气湍流、化油器嘶声以及由噪声源生成的涡轮哨声和泄压声。排气燃烧脉冲使用原生集气、点火、涡轮和排气管路的标称传播延迟，保留管路声学响应及爆燃声。排气气流轨包含湍流、气流相位抖动、无固定节奏的低频隆隆声和尾管气流嘶声。分轨共享原始空间传播、增益和限幅，网页采用同步循环声道和独立增益。

`native/revforge-mixed-stems.patch`、`revforge-stem-render.cpp`、`generate-revforge-stems.py` 是离线采样适配代码。288 个工况全部通过验证，五路叠加与原版 PCM 最大幅值误差小于 0.000074（满刻度归一值）。新版数据通过 `mix5` 和 `stems5` 提供，保留旧页面使用的旧版数据。

“接近 Open ES”使用 `fit-revforge-open.py` 对两套系统共有的五款原厂车、99 个相同转速和负载工况拟合一组统一参数。固定排气燃烧脉冲 100%，其余声轨在 0–200% 内优化，对归一化三分之一倍频程频谱的加权均方根误差由 11.63 dB 降到 10.61 dB；拟合参数为进气脉冲 200%、进气气流 200%、排气燃烧脉冲 100%、排气气流 5%、机械 24%。C6 Z06、E46 及 EK9 排气改装的频谱误差略有增加。该预设用于试听对比，频谱相近程度不能完全代表实际听感，也没有改变两套系统不同的燃烧及管路模型。逐车型和改装配置的误差见 `generated/revforge-open-fit.json`。

“柔和声浪”预设将进排气气流设置为 5%、机械设置为 0%、两路脉冲保持 100%，并在排气燃烧脉冲轨加入 550 Hz 的高频搁架滤波（-12 dB）。滤波可单独实时调至 -24 至 0 dB。A 模式恢复平直频响及原有声轨比例，B 模式恢复用户设置。“接近 Open ES”预设仍使用原有五轨拟合参数和平直频响。

## 330Ci 原厂双三缸排气实验

选择 BMW 330Ci + Revforge 时，排气结构对比区可切换旧版单管及原厂双三缸拓扑。新版使用 `profiles/fleet/e46330ci-dual.rev.json` 的 `routing: grouped_inline`。按气缸编号将 1–3 与 4–6 分到两个独立集气器，沿原生 Revforge 独立卷积排气管路传播。M54 的点火顺序 1–5–3–6–2–4 对应两组交替点火，每组间隔 240° 曲轴角；车尾两个出口并排位于同侧。歧管长度、催化器及消声器声学阻抗仍使用 Revforge 原厂管路近似，独立管路延伸到出口，公共尾消内部的真实耦合未测量。

原厂资料包括 [BMW E46 330Ci 维修手册的两组催化器](https://workshop-manuals.com/bmw/3_series_e46/330ci_m54_conver/2_repair_instructions/11__engine_%28m54%29/62__exhaust_manifold/1_ra__removing_and_installing_both_exhaust_manifolds_with_catalytic_converters_%28m52tu_/page_719/)、[BMW 发动机技术培训资料](https://bmwtechinfo.bmwgroup.com/tech_training_manual/ST501%20Engine%20Technology.pdf#page=41) 和 [330Ci 中后段排气零件图](https://bmwfans.info/parts-catalog/E46-Coupe/Europe/330Ci-M54/L-N/jun2002/browse/exhaust_system/center_and_rear_muffler)。

使用 `native/revforge-mixed-stems.patch` 构建 Revforge，编译现有 `revforge-render.cpp` 为 `/tmp/ek9-audio-lab/rev-group-render`、`revforge-stem-render.cpp` 为 `/tmp/ek9-audio-lab/rev-mix-render`，然后运行 `python3 tools/ek9-sound-lab/generate-330ci-dual.py`。新旧配置采用相同录音增益，18 个旧版工况均通过与原始渲染逐样本相等检查；18 个新版工况五轨叠加误差小于 0.000074（满刻度归一值）。对比开关仅影响 330Ci 的 Revforge 后端，混音设置、转速和油门连续保留。

## 三车型 Engine Simulator 参数映射实验

BMW 330Ci、Corvette C6 Z06、Ferrari 458 的 Revforge 后端可切换旧版、ES 参数版及参数 + 参考响应。330Ci 还保留双三缸试验版。新版本均为同一 C++ Revforge 燃烧及声源模拟，五路实时混音共用设置。

- 330Ci：点火 1–5–3–6–2–4，保留原厂气缸 1–3 / 4–6 分组；20 英寸主歧管、9 mm 升程、210°/210° @ 0.050 英寸、排气/进气中心角 105°/110°。ES 文件使用奇偶分组和 0.5/1 相对权重；本试验保留真实原厂分组，并应用对应比例。ES 50 L 与 2 英寸集气管计算出的 24.67 m 是两个分支相同的有效延迟，非原厂实际长度；Revforge 原生管路版保留约 3.73 m 的普通轿跑车管路近似。
- C6 Z06：点火 1–8–7–2–6–5–4–3，奇偶缸组；29 英寸基础主歧管加各缸原配置额外长度，主排气管路 100/172 英寸，13.9954 mm 升程，排气/进气持续角 235°/234° @ 0.050 英寸、中心角 116°/116°。分路相对权重按 ES 长度平方反比近似。
- 458：点火 1–5–3–7–4–8–2–6，1–4 / 5–8 分组；29 英寸主歧管加各缸额外长度，双路均 100 英寸，13.9954 mm 升程，230°/230° @ 0.050 英寸、中心角 116°/116°，原配置气缸及分路相对声学权重。

持续角换算到 Revforge 的 1 mm 参考升程，原生气门压力表使用平均持续角，声音采用独立进排气开闭时间。原生管路版本采用独立卷积并按参考长度缩放原生管段，保留 Revforge 自身压力释放、气缸燃烧模型和空气传播。参考响应版本使用 Open ES 预设的静态声学脉冲响应（`smooth/smooth_39.wav` 或 `new/mild_exhaust_reverb.wav`）替代原生管路的卷积响应，48 kHz 重采样后保留最前 4096 帧，包含原 IR 超过 99.9% 的能量。根据双路长度差计算相对传播延迟。所有实际排气脉冲仍由 Revforge 生成，响应库不包含本次车辆的模拟输出。响应库来自本地 Open ES 工作区，其 MIT 许可证见 `native/reference-ir-LICENSE.txt`。这些配置是针对当前 ES 实验模型的映射，并非实车测量值。

新银行每版 18 工况、共 108 工况，五轨叠加最大误差 <0.000072。各版本用独立固定录音增益匹配该车型基准工况 RMS（受峰值余量限制）。按三车型、54 工况拟合的统一参考响应混音为进气脉冲 148%、进气气流 17%、排气脉冲 100%、排气气流 8%、机械 1%。相对 Open ES 归一化加权三分之一倍频程频谱误差如下：

| 车型 | 旧版原始 | ES 参数版原始 | 参考响应版原始 | 参考响应版优化混音 |
| --- | ---: | ---: | ---: | ---: |
| 330Ci（旧版取双三缸） | 10.09 | 10.57 | 13.95 | 8.87 |
| C6 Z06 | 10.77 | 12.47 | 11.90 | 8.52 |
| 458 | 12.52 | 12.49 | 14.80 | 7.85 |

实验的频谱相似度提高，但没有证明实车音色完全一致。构建步骤：向原生工作树应用 `native/revforge-mixed-stems.patch`，先运行 `prepare-reference-ir.py` 生成工作树中的声学响应系数，再完整重编 Revforge（本实验的内部声音配置 ABI 为 4），以该库编译 `revforge-render.cpp` 为 `/tmp/ek9-audio-lab/rev-reference-render`，及 `revforge-stem-render.cpp` 为 `/tmp/ek9-audio-lab/rev-reference-mix-render`。最后运行 `generate-revforge-reference.py` 与 `fit-revforge-open.py --reference`。

## Open Engine Simulator 九车型覆盖

新增 `generate-open-extra.py` 和 `profiles/fleet/*.open.mr`，在原有 5 款车型基础上添加 4 款汽油活塞发动机，每款原厂声学配置含 6 转速 × 3 负载的 Open ES 实际计算循环音频，共 72 个新工况。共用测试台原有转速/油门、插值、主音量和统一后端选择。

| 车型 | 建模结构 |
| --- | --- |
| GR Yaris | G16E-GTS，87.5 × 89.7 mm、1618 cc（Toyota 技术资料尺寸）；1–2–3，240° 等间隔点火。固定排气流阻及管路近似涡轮路径，当前核心没有动态增压、涡轮转速或泄压声模型。游戏车型目录仍沿用原约 1600 cc 数据。 |
| Viper GTS | 8.4 L、90° V10、5 个共用曲柄销；点火 1–10–9–4–3–6–5–8–7–2，54°/90° 交替间隔，奇偶缸双排气。 |
| Monkey 125 | JC92，50 × 62.6 mm，四冲程单缸，720° 周期。 |
| CFMoto 450SR | 72 × 55.2 mm 并列双缸，270° 曲轴，270°/450° 点火间隔。 |

气门流量曲线、凸轮参数、惯量及管件尺寸是车型级声学估计，尚无实车压力/传递函数测量；原始 Engine Simulator 的车型覆盖仍是 5/11。来源：[Toyota G16E-GTS 技术资料](https://global.toyota/pages/global_toyota/mobility/technology/toyota-technical-review/TTR_Vol66_E.pdf#page=114)、[Toyota 维修资料点火顺序](https://jdmfsm.info/Auto/Japan/Toyota/Yaris/XP210%20Yaris%20%282020-%29/2020-2021%20Yaris%20and%20Hybrid%20KSP211%20MXPA10%20MXPA11%20MXPH10%20GXPA16%20Service%20Manual%20Europe%20%28N00360%29/N00360/manual/ncf/contents/NM100000001S89M.html)、[Viper 维修资料](https://workshop-manuals.com/dodge/viper_srt-10/v10-8.4l/powertrain_management/tune-up_and_engine_performance_checks/firing_order/component_information/specifications/electrical_specifications/)、[V10 不等间隔排气论文](https://www.bksv.com/media/doc/bn1828.pdf#page=2)、[CFMoto 450SR 官方发动机规格](https://www.cfmoto.com.au/model/450sr-abs)。

复现：对本地 Open ES 源码应用 `native/open-v10-safety.patch`（移除未使用且仅 8 元素的气门升程静态数组，避免十缸越界），完整构建 core；对现有 Open 离线捕获器依次应用 `native/open-capture.patch` 与 `native/open-extra-capture.patch`（独立捕获增益和按模块生成临时入口，以便并行渲染），编译到 `/tmp/ek9-audio-lab/native-open/renderer`。运行 `python3 tools/ek9-sound-lab/generate-open-extra.py`；先用低增益试采样检查原始 PCM，正式捕获统一每车固定增益，避免削波后再归一化。所有新工况均为 48 kHz 单声道，实际转速与目标吻合。

## Ferrari 458 排气旁通阀对比

458 的 Revforge 新增“原厂旁通阀”版本，保留之前的 ES 参数、参考响应和旧版模型作为对照。原厂工作方式见 [Ferrari 458 原厂产品资料](https://asset.moto.it/pricelist/auto/a4b74a3ff227460874ffe8fd45c4acb0/catalogo_458_italia.pdf#page=30)：轻负荷排气经两个消声器后从中间出口排出，重加速时 ECU 开启旁通阀、从两侧外部出口直通。当前精确 ECU 阀门标定未取得，测试的阈值为可复现的近似逻辑：3500 RPM 以上且油门 ≥65%，或 2200 RPM 以上且油门 ≥85% 开启；油门 ≤45%、低于 1900 RPM，或低于 3000 RPM 且油门 <75% 关闭。启闭带迟滞和约 110/240 ms 的开闭平滑时间常数。界面显示开度，另有常开和常闭用于同工况对照。

旁通捕获使用原来的 458 ES 参数版与参考响应，在同一次原生 Revforge 模拟中将排气燃烧脉冲、带湍流的气流脉冲分别送入一个含催化器及短直管的开放声学模型。中央消声出口与两个外侧直通出口分别经过空间传播，保留同步的原有进气、机械轨。七路 PCM 含两组排气分轨，浏览器对两个排气出口路径进行平滑切换，原五路增益照常控制。开放管件尺寸和开闭相对增益是声学近似；校准只在整个 458 数据库应用一个固定旁通支路增益（约 0.0788），在既有优化混音下高负荷保留更强的脉冲声并保持浮点输出余量。7450 RPM 全油门的既有混音下，开阀与关阀的 RMS 差约 +7.3 dB。18 个工况使用相同采样、相位和循环裁切，七轨重构的最大误差 <0.000072，旧版原六路原始捕获样本保持一致。

构建 `native/revforge-mixed-stems.patch` 与 `prepare-reference-ir.py` 所需原生工作树后，使用 `-DREVFORGE_VALVED_CAPTURE` 将 `revforge-stem-render.cpp` 编译为 `/tmp/ek9-audio-lab/rev-valved-render`，运行 `generate-458-valved.py`。音频文件及控制参数位于 `generated/fleet/f458italia/revforge/valved`，原参考版音频文件保留。

## 真车录音参考

330Ci、458 Italia、C6 Z06 和 EK9 的车型面板增加“真车录音参考”，链接到原始公开录音/视频。链接打开时暂停台架音频，便于听感比较。注明发布者声明的原厂排气、改装情况或未注明情况。录制距离、场景、摄像机处理和真实负载并不统一，因此仅用于定性试听；如要做可靠的音色测量，需要取得相同监听位置、明确原厂配置及转速负载的录音。公开参考视频通过原平台观看，未复制到项目音频库。

## 330Ci / 458 独立声学优化试验

车型声学模型面板提供 A（上一轮统一混音）与 B（本车型独立优化）。两者使用相同实时油门和转速。五路混音及所选声学版本按车型保存，后续车型可继续沿用同一 Revforge 后端和独立参数。

- 330Ci B 将原先参考模型的两组排气增益 1:0.5 改为等权重 1:1，重新生成全部 18 个工况。保留 1–3、4–6 缸分组及原有点火顺序。
- 458 B 保留同步中央消声/旁通直通排气及自动开闭控制。独立混音参考原 ES 响应的频谱，应用于两条路径，保留开阀声浪的输出变化。
- 每车的优化参数保存在各自 `generated/fleet/<id>/revforge/tuned/bank.json` 的 `tuning` 字段，BMW 原生配置另存于 `profiles/fleet/e46330ci-tuned.rev.json`。使用 `python3 tools/ek9-sound-lab/generate-vehicle-tuning.py` 重新生成。

本轮公开实车录音未能取得可分析的音频，因此以 Open ES 同工况频谱作为临时目标。330Ci 上一轮共用混音的归一化加权频谱误差为 8.87 dB，B 为 8.03 dB；458 的参考响应模型从 7.85 dB 降至 7.75 dB，此指标没有包含打开的排气旁通，不能视为实车声浪拟合结果。

## 统一 Revforge 全车库声源

现在的试听台只提供 Revforge。132 款内燃车型通过 `generated/engine-catalog.json` 的车型关联，引用 99 套发动机版本。相同版本合用同一套实际 PCM，例如 M54B30 四车、M54B25 四车、B16B 五车、1GD-FTV 三车；同一原型 OM470 的四种卡车上装也共用声源。不同发动机标定或硬件版本保留独立配置；同系列由 family 字段关联。每个车型保留自己的排气与进气数据、独立五路混音设置。

生成流程（需先按上述步骤准备 Revforge 本地可执行程序）：

```
node tools/ek9-sound-lab/generate-engine-catalog.cjs
python3 tools/ek9-sound-lab/generate-engine-banks.py
python3 tools/ek9-sound-lab/pack-game-revforge.py
node build.js --offline
```

生成器读取当前游戏车型记录，检查所有内燃车均已分配发动机。原生发动机版本文件位于 `profiles/engines/`；声源网格和初始混音位于 `generated/engines/`。已有优化过的原生 Revforge 网格复用原文件，其他发动机生成六转速点 × 三负荷点同步分轨。游戏构建内嵌经对数压扩的紧凑 PCM（24 kHz），实时按实际机械转速与负载混合，采用同一套音频数据供车库与行驶播放。458 Italia 的两个排气路径单独保留。整车独立参数仍可在既有车型数据中管理，EV 与自行车沿用对应声效。

这是一版全车库可试听的结构近似配置。未逐车对照真实录音；未经核实的气门与管路参数沿用通用声学估计，不等间隔点火的摩托车、双级增压等特殊机构还需专门校准。原始五轨保留以供后续实车测量和进排气配置迭代。

## 99 套发动机结构优化

上一轮共享声源读取 `generated/engines-oem/<engine>/bank.json`，此前结构版本保留在 `generated/engines-structure/<engine>/bank.json`。当前试听台默认使用下文的精细物理校准版。每款车仍引用发动机版本，所有 132 款内燃车型均可使用新版。参数及资料标注位于 `profiles/engines-oem/` 与 `generated/structure-catalog.json`。资料标注明确区分发动机家族点火规律、已发表气门规格、本项目已有高凸轮参数和估算的原厂气门/声学等效长度。99 套发动机均具备资料条目，47 套首选原厂直接资料、32 套原厂手册镜像、3 套原厂认证表、9 套相关发动机版本资料、8 套专业厂商或技术资料。覆盖率不等于已测量的管径或凸轮曲线。这一轮并非实车录音拟合。

- 原生声源可读取任意四冲程气缸点火顺序及 720° 内的实际点火角（包括单缸、奇数缸、不等间隔双缸）。各缸独立的头段延时与单/双组等效排气管路参与原生声学响应，进气长度影响吸气压力共振。4-2-1 与共用下游等复杂多级合流为等效路径；未具备实际管径、容积、催化器和消声器测绘的车型仍为工程估算。
- 动态气门使用原生 CamProfile 和进气相位控制。VTEC 等有高低凸轮记录的车型在切换转速附近增加采样点，原有高低凸轮事件分别传入。双独立可变正时的完整排气相位、Valvetronic 数值升程曲线和具体直喷/共轨控制图还需要进一步扩展及数据。
- 535d M57D30TU2-TOP 使用两只原生涡轮轴，以高低压级串联压力比乘积和高转速高压级旁通近似实现两级声学状态。两只轴的轴速、压力和流量由 Revforge 的涡轮模型积分；实车尺寸、压气机特性图、完整中间级热力及排气背压耦合未取得，不能把模拟轴速或增压曲线视为实测值。测试台显示最近录制工况的模拟阶段及两轴转速，非运行时实车 ECU 状态。源资料 BMW 2007 技术资料及 M57TU2 维修资料见结构清单。
- 并联双涡轮（N54、S58、RB26、VR38 等）、顺序双涡轮（2JZ 等）、可变几何单涡轮及机械增压按各自分类。SQ7 电动辅助压缩机尚未建模。RX-8 保留原生转子气口声源，并加入进气共振长度变化。
- Ferrari Italia 与 Speciale 保留双路径阀门控制；EK9 进排气改装使用同一新版原厂声源和固定录制增益。

重建基于已经应用 `native/revforge-mixed-stems.patch` 的 Revforge 源码，并依序应用 `native/revforge-structure.patch`、`native/revforge-oem.patch` 和 `native/revforge-detail.patch`（ABI 7）。构建本地静态库后：

```sh
clang++ -std=c++20 -O3 -I /tmp/ek9-audio-lab/revforge-stem-src/core/include \
  tools/ek9-sound-lab/revforge-structure-render.cpp \
  /tmp/ek9-audio-lab/revforge-reference-build/librevforge.a \
  -o /tmp/ek9-audio-lab/rev-detail-render
node tools/ek9-sound-lab/generate-structure-profiles.cjs
node tools/ek9-sound-lab/generate-detail-profiles.cjs
python3 tools/ek9-sound-lab/generate-structure-banks.py
python3 tools/ek9-sound-lab/pack-game-revforge.py
node build.js --offline
```

游戏数据由新版原生分轨压缩成同一 24 kHz PCM 网格，仍由游戏根据真实转速及负载实时插值播放；并不在游戏线程运行完整涡轮热力求解器。原生构建、试听台全量覆盖、PCM 完整性、结构 A/B 及游戏音频探针均已检查。


### 原厂资料校准

`engine-oem-research.cjs` 按发动机版本记录资料 URL、适用范围、凸轮/进气/排气/增压结构、已发表数据及配置变更。生成后的结构清单包含逐项修改前后值。FIA 认证尺寸可能适用于特定市场或参赛车型；型号不完全相符的资料仅作为结构参考。

- M54 B30/B25 进气有效长度差 20 mm；S54、S85 增加独立进排气相位范围。相位随负载和转速的控制曲线仍是近似。
- N54 两只小涡轮、原厂最大表压 0.8 bar；M57TU2 TOP 两级增压限值为 2.95 bar 绝压，小、大涡轮物理转速上限分别 205000、150000 RPM。实际运转速度取决于模拟工况。
- 12R 的等长 4-1 歧管及进排气开角调整按照 Mazda 技术报告方向校准；精确直径与开角增量未公布。新增独立排气有效内径入口，应用于 DC2 认证数据及 ND 系列方向性调整。
- 双涡流涡轮的独立两涡流道已在资料中标注；目前共用单涡轮声学模型。后续需要独立流道、真车排气管段和消声器容积、凸轮升程曲线、压气机/涡轮特性图以及 Valvetronic 等控制图。


### 精细物理校准（当前默认）

新版使用 `generated/engines-detail/<engine>/bank.json`。A/B 的 A 读取上一轮的 `generated/engines-oem/<engine>/bank.json`，B 读取本轮。参数生成器 `generate-detail-profiles.cjs` 读取上一轮原厂档案及各车型的原有几何数据，输出 `profiles/engines-detail/` 和 `generated/detail-catalog.json`。本轮集中引用 36 个资料链接，其中 29 个为此前清单没有的链接，覆盖 37 套发动机版本；其余继续使用前一轮的车型适用资料与结构约束。

- 7 个排气管段和估计的消声器容积进入 Revforge 原生传递矩阵。进气歧管直径、有效长度、节气门有效面积和稳压腔容积进入共振计算。绝大多数绝对管段长度和容积来自已有声学几何及工程估算。原厂公开管径用于对应车型，同时保留管壁厚度假设。
- 98 套活塞发动机的进排气分别使用低/高凸轮峰值升程、气门直径、每缸气门数及 1 mm 时长重建升程和通过面积。EP3 N-5646 与 CE9A N-5469 采用认证表的逐角度实测凸轮轴采样点、最大气门升程及间隙，用估计的常量摇臂比换算为气门曲线。其余曲线为受公开规格约束的重建曲线，不是测量获得的完整轨迹。
- RENESIS 使用 Mazda 2003 6 进气口高功率型的原厂气口时间和面积，3500/5500/6500/7500 RPM 对应 SSV、VFAD、APV、VDI 变更区间；气口流量和开闭过渡为声学近似。
- 35 套涡轮发动机提供转速/负荷工况轴速及增压数据；SR20DET TB2804、IS20 和 IS38 的可核实轮径参与压气机和转动惯量模型。未获得可确认适用于原厂匹配件的完整效率/流量图，其他尺寸由原生模型计算，目标增压随已有全负荷扭矩曲线和增压区间估计。双涡流道保持两路压力滤波后共用涡轮，不能等同于完整三维流体模拟。
- M57TU2 TOP 与 OM651 两级模型每毫秒交换级间进气压力、温度、质量流量和涡轮出口背压；旁通及热力参数为工程近似，535d 使用公布的两轴物理转速限值。
- 全部车型继续共享同发动机版本的声源。台架可展开详细参数、源资料和升程曲线，并对比 A/B；游戏保留实时转速/负荷插值。新旧声源各自保留完整银行文件。

本轮检查了 99 个新旧银行、132 款内燃车映射、1896 个有效 PCM 工况及 654 个涡轮工况数据，游戏离线构建和 162 项架构检查通过。

### BMW E9x 直六和 V8

[BMW E9x](../../reference/blueprints/BMW-E92-335i/docs/E9x.md) 的 13 款新增车型引入 3 套独立声源，合计 63 组录制工况。当前全车库有 103 套发动机、146 款内燃车映射和 2007 组工况，游戏与车库共用 24 kHz 版本。

- 325i 和 330i 使用 [N53B30U0](profiles/engines-detail/N53B30U0.json) 和 [N53B30O0](profiles/engines-detail/N53B30O0.json)。325i 的进气道固定，使用 6 个转速点。330i 有两只 DISA 阀，增加 4200 和 5500 rpm 两个点，形成 8 个转速点。根据 [BMW N53 培训资料](https://www.docdroid.net/file/download/rbCcAi4/n53-aftersales-training-product-information-pdf.pdf#page=34)和 [Bimmerprofs 的加速观察](https://bimmerprofs.com/disa/)，离线生成时将 3900、5200 rpm 作为估算分界，按低、中、高转分别取约 426、370、303 mm 的等效进气长度。游戏在相邻采样行之间混合，不模拟真实阀门的负荷条件和回差。
- 三款 M3 使用 [S65B40](profiles/engines-detail/S65B40.json)，按十字曲轴 V8 的 1–5–4–8–7–2–6–3 顺序设置两列气缸的点火间隔。每侧为四合一，7 个转速点覆盖到功率峰值 8300 rpm。管径、共振腔容积和消声器响应为估算。参考 [BMW M3 培训资料](https://billswebspace.com/E92M3AftersalesTraining.pdf#page=48)。
- 335i 与 E90 335i 共用 N54B30 声源，335d 与 E60 535d 共用 M57D30TU2-TOP 双级增压柴油声源。

## 尚缺资料与后续校准清单

本章节对应当前 v4 精细物理校准版（99 套发动机、132 款内燃车型），作为下一轮校准的工作清单。逐台发动机的已知资料、适用车型、公布规格、使用中的等效尺寸及工程推算分别记录在 [detail-catalog.json](generated/detail-catalog.json) 的 `evidence.detailedCalibration` 中。当前 36 个重点资料链接中有 29 个是上一轮清单未收录的资料。

| 优先级 | 缺失项目 | 已有基础及下一步 |
|---|---|---|
| P0 | 原厂进排气各段实测尺寸与连接拓扑 | 已实现分段声学管路，仍需测量气门至歧管的各支管内径、长度、壁厚、二次合流长度、集气容积、节气门及空气箱尺寸。获得有比例的原厂图纸、零件剖面或实物测量后再替换工程尺寸。|
| P0 | 催化器、消声器、谐振器与颗粒捕集器内部结构 | 需要催化器位置、载体长度及孔密度、消声器腔室净容积、穿孔管面积、声学损耗、DPF/GPF 阻力和冷热工况。当前使用等效腔室和阻力模型。|
| P0 | 真实气门升程曲线 | 98 套活塞发动机中仅 EP3（N-5646）和 CE9A（N-5469）有逐角度认证凸轮采样点，并需通过摇臂比和气门间隙换算。其余 96 套仍需原厂进/排气凸轮轮廓、低/高凸轮升程与曲轴角、摇臂传动比、测量间隙及检查升程。多数当前曲线由最大升程和 1 mm 时长重建。|
| P0 | 原厂压气机及涡轮完整特性图 | 35 套涡轮发动机中，SR20DET、EA888-GTI、EA888-R 有可核对的压气机叶轮直径，另有 M57TU2 TOP 双轴物理转速限值。所有 35 套仍待核实对应原厂零件号的修正流量－压比－转速－等熵效率图、涡轮流量图、轴惯量及实际增压控制图。|
| P1 | ECU 可变控制图 | 需按转速、负荷及温度获取 VVT/VANOS 相位、Valvetronic 连续升程、VTEC/VarioCam 切换与迟滞、电子废气旁通、VGT 导向叶片、排气阀门的控制图。当前依据公布范围和工况插值重建。|
| P1 | 多级进排气和涡轮瞬态 | 需进一步建立独立 4-2-1 二级合流、双涡流的热力耦合、535d/OM651 两级之间的真实热交换与旁通流量、SQ7 电动压缩机、节气门快速开闭及泄压瞬态。当前双涡流有分组声学响应，双级增压有级间压力、温度、质量流量和背压交换。|
| P1 | 机械增压工作特性 | 需要 R53 W11 与 E55 M113K 原厂增压器转子尺寸、皮带轮传动比、内部容积比、旁通规律和转速效率曲线。|
| P1 | 真实声学标定 | 需要原厂或有明确改装清单的冷/热车录音。优先统一怠速、固定转速及负荷、全油门拉转、收油、车内/车外及不同距离的录制条件，并记录发动机型号、市场版本、转速和声压基准。当前声音为原生物理模型生成，未对全部车型逐台进行可复现的录音拟合。|
| P2 | 改装件尺寸与车型差异 | 收集原厂/运动歧管、空气箱、滤芯、节气门、催化器、尾段及阀门的真实几何和阻力。发动机版本继续共享点火、气门及增压数据，车型独立保存歧管、排气、隔音和车内外传递响应；目前独立改装银行以 EK9 为主要验证样本。|

### 已确认数据与缺口的范围

- **管径**：B16B、B18C-R96/R98、K20A-DC5R/DC5-base、4G63T-Evo3 六套有可引用的公布或认证管径。认证版本与量产版本的适用性及管壁厚度仍须核对。其他 93 套目前没有可直接采用的同版本管径数据，全部 99 套仍需完整管段尺寸和容积。
- **凸轮**：EP3、CE9A 有原厂认证采样点，其他活塞发动机需要实际升程轨迹。13B-MSP 是转子发动机，已引用原厂高功率型六气口时间、面积和 S-DAIS 分阶段开关资料，后续需精确的气口面积随转角曲线、气口阀过渡及流量系数。
- **增压**：SR20DET 的 TB2804 有原厂认证几何；IS20/IS38 的部分轮径来自专业技术或零件资料。M57TU2 TOP、N54、S58、FA20DIT 有明确压力规格作为约束。仍未确认可直接投入模型的完整原厂特性图，其余轮径、效率、惯量、压力及调节规律仍有工程估算成分。
- **资料适用性**：相关家族或其他市场车型资料只用作参考，需补齐原厂发动机完整型号、生产年月、零件号、认证编号与测量条件。改装版本尤其需要确认硬件和软件标定；其余 62 套发动机延续上一轮公开结构资料和项目声学估算，仍需针对具体版本补齐数值。
- **实时性**：台架和游戏实时按转速、负荷插值播放预渲染 PCM；尚无逐采样运行完整流体、热力、气门和涡轮求解器的游戏端实现。涡轮数值为最近模拟工况点，不能作为实车 ECU 遥测数据。

### MINI Cooper S F56 的 B48 声浪

游戏里的 F56 对应 2014 年欧规三门 Cooper S，192 PS、六速手动、原厂排气。试听台的 A 版保留原有 OEM 模型，B 版与游戏共用 `B48-CooperS` 的校准结果。F60 JCW 仍用独立声源。

- [2014 款 Cooper S 手动挡](https://www.youtube.com/watch?v=dFrtH5-IwHE&t=10s) 的 10.5–14、15.3–16.4、62.4–63.8 秒用于比较中低转加速，31–39 秒用于估计松油后的回落速度和怠速音色。
- [2015 款 Cooper S 原厂排气](https://www.youtube.com/watch?v=Xb55r_SMSNc&t=48s) 的 8–10 秒和 48–53 秒用于比较高负荷谐波。

直四每转点火两次，点火频率为转速除以 30。按录音中连续变化的点火频率估算转速，比较同一时间窗内各谐波相对点火频率的幅度。录音缺少同步转速、负荷和声压基准，麦克风位置也不同。表中数值是平滑后的调音目标，高转末段包含外推。游戏只使用 Revforge 合成的声音，未打包实车录音。

`cooper_s.py` 在离线渲染时调整五路分轨，保留 220–250 Hz 附近的排气共振和收油时的音色变化。每个负荷档位从 800 到 6500 转取 12 点，共 36 组。所有循环都截取完整的 720° 周期，对齐点火相位。打包时保留原始长度，试听台和游戏按 `phaseAligned` 同时启动各循环，再按转速和负荷做双线性插值。其余声源继续使用等功率混合。车库的回落速率限制只影响试听，比赛中仍由动力系统驱动转速。

可用 `node --test tests/f56-sound.test.mjs` 检查游戏声源的周期、相位、谐波和混合权重。连续拉转的复查方法为先怠速 1 秒，再用 8 秒从 800 转匀速升至 6500 转，期间保持全油门。按连续、互不重叠的 100 毫秒窗口计算 4500–5750 转的输出电平，比较最大与最小 RMS 的分贝差。本次 Chrome 离线渲染中，校准前约为 17.1 dB，校准后约为 0.7 dB。

### Skyline GT-R R33 的 RB26DETT 声浪

R33（`sport95`）的原排气模型叠加了前段 210 mm 和尾段 130 mm 的长度差。全油门 5600 转时，两组三缸各自产生的 140 Hz 比直六整体的 280 Hz 强约 8.2 dB。精细版保留 3.98 m 的平均路径、分段共振、增压和原声库增益，将两路等效长度差调整为 R32 和 R34 使用的 45 mm。两路分别为 3.9575 m 和 4.0025 m。这些是声学估值，未取得原厂实测管长。

同一工况下，Chrome 离线输出的 280 Hz 比 140 Hz 强约 4.6 dB。`referenceTrim` 固定试听时的增益，生成器仍限制峰值。原有 OEM 声库和另外两代 GT-R 均保持原样。运行 `node --test tests/rb26-sound.test.mjs` 可核验三代的 4100 和 5600 转全油门声源。

### 校准完成条件

优先对 330Ci、458、535d、EK9、EP3、Evo III、GTI-R 以及 RX-8 建立可复现基准。每一项原厂数据应记录来源链接、页码或零件号、适用发动机版本、原始单位、换算假设与修改前后值。更新后重新渲染对应发动机的完整网格、核验点火周期及分轨能量、比较同一转速/负荷下的频谱与实际录音，并保存 A/B 声源。能确认适用性的原厂数据才标记为已验证；对于查不到的精确尺寸和控制图，继续记录估算依据和不确定性。

### 版本控制与生成资产

Git 提交包含游戏的紧凑声源包、当前 B 版与上一版 A 的同步五轨/阀门银行、目前试听台仍使用的 Revforge 参考车型银行、生成参数和原生补丁。早期不同模拟器的实验采样和更早的缓存银行作为本地生成数据保留，重新检出当前版本即可使用 A/B 对比和游戏声音；历史缓存可按对应生成脚本重新建立。
