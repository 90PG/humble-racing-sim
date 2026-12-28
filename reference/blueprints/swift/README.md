# Swift 五门车型校准

[打开实车对照](review.html) · [1.5 XS](../Suzuki-Swift-ZC21S/README.md) · [Sport](../Suzuki-Swift-ZC31S/README.md)

前后斜照以轮心位置、轮胎外径和车身可见宽度估计机位。每个角度的新旧模型共用投影、车色和灯光。在「照片叠合」中将滑块放在中间，先对轮拱和风挡，再比较灯角、车肩和保险杠。实车相机参数未知，不能用照片像素推算毫米级误差。模型保留游戏的连续侧窗和单色灯罩。车身逐面着色，只有玻璃内部使用平滑法线。高位制动灯位于尾门上部、后窗上沿中央，Sport 尾翼下方留空。两车的灯位由后斜照估算。

[XS 同向实车与模型](../Suzuki-Swift-ZC21S/checks/model-photo.png) · [Sport 同向实车与模型](../Suzuki-Swift-ZC31S/checks/model-photo.png)

## 尺寸和线稿

车型 | 长 × 宽 × 高（mm） | 轴距 | 前悬 / 后悬（建模值） | 前 / 后轮距 | 整车重做前 / 本轮修前 / 当前三角面数
--- | --- | --- | --- | --- | ---
[2004 XS](https://www.suzuki.co.jp/suzuki_digital_library/pdf/1_auto/swift/156.pdf) | 3695 × 1690 × 1510 | 2390 | 743 / 562 | 1470 / 1480 | 476 / 1318 / 1274
[2005 Sport](https://www.suzuki.co.jp/suzuki_digital_library/pdf/1_auto/swiftsports/160.pdf) | 3765 × 1690 × 1510 | 2390 | 780 / 595 | 1460 / 1470 | 516 / 1442 / 1398

宽度不含外后视镜。前后悬分配只用于建模。XS 借用[同车长的赛事资料第 2 页](https://www.mnasz.hu/uploads/documents/71/h0106_sswiftnetevo1.pdf#page=2)，Sport 按两端包围照片分配多出的 70 mm。轮距均按前后轴分别定位。转向记录中的横摆惯量估值按项目公式随车长和平均轮距重算。

两款车共用 [Archweb 五门线稿](https://www.archweb.com/en/cad-dwg/suzuki-swift/)（[原图](https://www.archweb.com/wp-content/uploads/2023/07/Suzuki-Swift.jpg)）。[标定文件](calibration.json)中的 crop 为原图左上角起算的 x、y、宽、高。四张图等比裁切，Sport 引用 XS 目录的分图。正、后视按不含镜车宽分别标定，侧视以 602.8 px 的轴距标定，俯视以普通版全长标定。侧视推算车长约 3.68 m，线稿与原厂规格有约 2 cm 差距。车长用原厂值。[铃木救援图](https://suzuki.pl/pdf/auto/karty-ratownicze/pozostale/Suzuki-Swift-MZ-EZ-5d_2005-2010.pdf)仅辅助确认五门座舱布局。

[车身脚本](body.py)共用座舱、车顶、轮拱和灯罩轮廓，分别构造两套保险杠、下格栅和排气。Sport 的包围和尾翼以[原厂发布资料](https://www.suzuki.co.jp/release/a/a050907.htm)、[进气口](../Suzuki-Swift-ZC31S/photos/intake-2005.jpg)、[轮圈](../Suzuki-Swift-ZC31S/photos/wheel-2005.jpg)、[排气](../Suzuki-Swift-ZC31S/photos/exhaust-2005.jpg)为准。四视叠图中 Sport 超出普通版线稿的部位应回看实车照。三角面数按原厂装配统计，包含镜壳、灯、尾管和原厂尾翼，轮组另计。

## 后窗、尾门与灯罩

[XS 侧影](../Suzuki-Swift-ZC21S/checks/model-profile.png) · [Sport 侧影](../Suzuki-Swift-ZC31S/checks/model-profile.png) · [XS 尾灯](../Suzuki-Swift-ZC21S/checks/model-taillight.png) · [Sport 尾灯](../Suzuki-Swift-ZC31S/checks/model-taillight.png)

在「车尾叠合」中切换修前与修后。第一幅用同代五门实车透视，第二幅用共用侧视线稿正投影。滑块控制模型透明度。线稿上的门缝、灯内分色和侧窗分隔不进入游戏。两块后侧窗各保持一整片玻璃。两侧 A 柱为黑色，后柱外板和接向后窗的窄面分别共面。

### 线稿读数

坐标从分图左上角起算，距离为从前后轴中点向车尾量出的毫米数。侧视以 x = 507 为零，每 602.8 px 对应 2390 mm。俯视以 x = 515 为零，每 931 px 对应 3695 mm。取玻璃外沿，排除尾门缝、内侧黑边和可拆尾翼。

部位 | 原图测点（px） | 线稿（mm） | 两款模型（mm）
--- | --- | ---: | ---:
后窗上沿，正中 | 俯视 (860.5, 265) | 1371 | 1351
后窗上沿，左右各 400 mm | 俯视 (846, 165 / 366) | 1314 | 1320
后窗下沿，正中 | 俯视 (915.5, 265) | 1590 | 1581
后窗下沿，左右各 400 mm | 俯视 (905, 165 / 366) | 1548 | 1564
离地 1025 mm 处的尾门 | 侧视 (912, 143) | 1606 | 1605

俯视和侧视的后窗上端读数相差约 10 mm，下沿受画线粗细及玻璃包角影响。沿用装配测试原有的玻璃 25 mm、尾门 30 mm 取点容差，不作生产尺寸推断。两侧转角用镜像位置复核，遮挡处结合后斜照和另一侧可见面。后窗上沿中央较上版向后 41 mm，下沿中央向前约 51 mm、抬高 9 mm，外侧两角再抬高 10 mm。玻璃下缘到灯眉留出漆面。尾门从窗底向后折，下段趋直，灯下外板连到后杠。后杠最远点在离地 554 mm 处，XS 距轴距中点 1757 mm，Sport 为 1790 mm。

### 同机位复核

- 普通版借用 [PlanetCarsZ 的 2005 五门 VVT 侧照](https://www.planetcarsz.com/carros/2005-suzuki-swift-vvt)，文件为 [side-vvt-2005.jpg](../Suzuki-Swift-ZC21S/photos/side-vvt-2005.jpg)。车轮和包围以日规 XS 为准。按原图从上至下 y = 220、250、270、290、295 px，在漆面与玻璃相接处读到 x 约为 860、881、894、907、911，模型为 860、880、895、910、913。亮边及雨刷会影响取点。
- Sport 借用 Goo-net 的 [2006 五门白车侧照](https://www.goo-net-exchange.com/usedcars/SUZUKI/SWIFT/700040388830240529002/)和[同年黄车后斜照](https://www.goo-net-exchange.com/usedcars/SUZUKI/SWIFT/700090030430250508001/)。见 [side-sport-2006.jpg](../Suzuki-Swift-ZC31S/photos/side-sport-2006.jpg) 和 [rear-side-sport-2006.jpg](../Suzuki-Swift-ZC31S/photos/rear-side-sport-2006.jpg)。照片中可见独立后门和后门把手。黑色背景与后窗接近，侧照按白色后柱边线估读，在 y = 148、165、184 px 处 x 约为 531、544、558，模型约为 534、547、563。用黄车照交叉检查翼下空间和后窗转角。
- 尾灯按 2004 XS 和 2005 Sport 各自的 450 × 225 px 后斜照取点。每侧用 17 个点描出近侧灯罩与车漆交界。内侧向下放宽，上沿绕向翼子板，侧面灯眉下沿近水平，经过一段斜边折向灯脚，灯底和后杠共边。每盏由 19 减到 14 个三角面，构成 5 个平面，保留一片连续红色。用同机位可见红色区域与手描区域计算交并比，约为 [XS 81% → 87%](../Suzuki-Swift-ZC21S/checks/model-tail-outline.png) 和 [Sport 81% → 87%](../Suzuki-Swift-ZC31S/checks/model-tail-outline.png)。青线只用于标示轮廓。两款均无同年款、同机位的反侧实车特写，另一侧通过对称网格和左右 35° 后斜视图检查。
- 两车各减 44 个三角面，主要精简轮拱内衬、尾灯和尾门分面。高位制动灯仍在后窗上沿正中，Sport 拆翼后为 1354 面。车顶后端接触点取自后柱顶角，半宽 547 mm、高 1422 mm，距轴距中点 1193 mm。

### 轮距与物理核对

原车资料已把 XS 后轮距从 1460 校正为 1480 mm、Sport 从 1450 校正为 1470 mm。独立台架仅还原旧轮距与平均轮距，两车各 9 个读数均精确复现旧基线。恢复现用轮距，XS 侧倾梯度从 3.032 变为 2.996 °/g，Sport 从 3.035 变为 2.993 °/g。制动距离差小于 0.5 mm，侧向峰值差小于 0.001 g。按当前轮距比较，本轮车尾修整前后读数逐项相等。仅同步两车的对应基线，未调整悬挂、动力或验证容差。

## 本地影像和复核

- 铃木数字档案的 [XS](https://www.suzuki.co.jp/suzuki_digital_library/images/1_auto/swift/img_1-156.jpg) 和 [Sport](https://www.suzuki.co.jp/suzuki_digital_library/images/1_auto/swiftsports/img_1-160.jpg) 存为各车 photos/launch-年份.jpg。前斜照取左侧 555 × 359 px。
- Goo-net 的 [XS](https://catalogphoto.goo-net.com/carphoto/10552013_200411bk.jpg) 和 [Sport](https://catalogphoto.goo-net.com/carphoto/10552013_200509bk.jpg) 存为 photos/rear-年份.jpg。后斜照使用完整 450 × 225 px。
- 照片、线稿、Blender 文件和检查图按项目约定留在本地。对照页直接读取相邻车型目录，游戏只读取导出的网格和车辆数据。

在项目根目录执行。优先遵循 AGENTS.md 中的已核准启动器流程。需要运行工作区脚本时经审批使用以下命令，指定独立输出目录。Metal 不可用时停止。

```sh
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P reference/blueprints/swift/model.py -- /private/tmp/swift-export
```

核对两套输出后，分别将 .blend 放入对应车型 docs，将 zc21s-mesh.mjs、zc31s-mesh.mjs 放入 src/js/simulation/vehicle-dynamics。安装了 Chrome 且 Node 能解析 Playwright 时，可从游戏原厂装配生成检查图。外部安装的 Playwright 可通过 NODE_PATH 指向其 node_modules。

```sh
node reference/blueprints/swift/checks.mjs /private/tmp/swift-checks
```

整车对比和照片叠合沿用 `checks/model-previous-front.png`、`model-previous-rear.png`（476 / 516 面）。第二个目录参数可提供当时的 `before-city13.json` 和 `before-zc31s.json`。

车尾对比单独读取 `model-profile-before.png` 和 `model-tail-before.png`（1318 / 1442 面）。从本轮修前网格生成的 `model-profile-current.png` 和 `model-tail-current.png` 已分别留作这两个修前文件。重新检查时保留修前文件，核对输出后再同步新生成的 `model-*.png`。照片裁切、角度和尾灯取点见 [calibration.json](calibration.json)。
