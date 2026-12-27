# Swift 五门车型校准

[打开实车对照](review.html) · [1.5 XS](../Suzuki-Swift-ZC21S/README.md) · [Sport](../Suzuki-Swift-ZC31S/README.md)

前后斜照以轮心位置、轮胎外径和车身可见宽度估计机位。每个角度的新旧模型共用投影、车色和灯光。在「照片叠合」中将滑块放在中间，先对轮拱和风挡，再比较灯角、车肩和保险杠。实车相机参数未知，不能用照片像素推算毫米级误差。模型保留游戏的连续侧窗和单色灯罩。

## 尺寸和线稿

车型 | 长 × 宽 × 高（mm） | 轴距 | 前悬 / 后悬（建模值） | 前 / 后轮距 | 旧 / 新三角面数
--- | --- | --- | --- | --- | ---
[2004 XS](https://www.suzuki.co.jp/suzuki_digital_library/pdf/1_auto/swift/156.pdf) | 3695 × 1690 × 1510 | 2390 | 743 / 562 | 1470 / 1480 | 476 / 1354
[2005 Sport](https://www.suzuki.co.jp/suzuki_digital_library/pdf/1_auto/swiftsports/160.pdf) | 3765 × 1690 × 1510 | 2390 | 780 / 595 | 1460 / 1470 | 516 / 1498

宽度不含外后视镜。前后悬分配只用于建模。XS 借用[同车长的赛事资料第 2 页](https://www.mnasz.hu/uploads/documents/71/h0106_sswiftnetevo1.pdf#page=2)，Sport 按两端包围照片分配多出的 70 mm。轮距均按前后轴分别定位。转向记录中的横摆惯量估值按项目公式随车长和平均轮距重算。

两款车共用 [Archweb 五门线稿](https://www.archweb.com/en/cad-dwg/suzuki-swift/)（[原图](https://www.archweb.com/wp-content/uploads/2023/07/Suzuki-Swift.jpg)）。[标定文件](calibration.json)中的 crop 为原图左上角起算的 x、y、宽、高。四张图等比裁切，Sport 引用 XS 目录的分图。正、后视按不含镜车宽分别标定，侧视以 602.8 px 的轴距标定，俯视以普通版全长标定。侧视推算车长约 3.68 m，线稿与原厂规格有约 2 cm 差距。车长用原厂值。[铃木救援图](https://suzuki.pl/pdf/auto/karty-ratownicze/pozostale/Suzuki-Swift-MZ-EZ-5d_2005-2010.pdf)仅辅助确认五门座舱布局。

[车身脚本](body.py)共用座舱、车顶、轮拱和灯罩轮廓，分别构造两套保险杠、下格栅和排气。Sport 的包围和尾翼以[原厂发布资料](https://www.suzuki.co.jp/release/a/a050907.htm)、[进气口](../Suzuki-Swift-ZC31S/photos/intake-2005.jpg)、[轮圈](../Suzuki-Swift-ZC31S/photos/wheel-2005.jpg)、[排气](../Suzuki-Swift-ZC31S/photos/exhaust-2005.jpg)为准。四视叠图中 Sport 超出普通版线稿的部位应回看实车照。三角面数按原厂装配统计，包含镜壳、灯、尾管和原厂尾翼，轮组另计。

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

默认复用各车 checks/model-previous-front.png 和 model-previous-rear.png。可选第二个目录参数提供旧版装配的 before-city13.json 和 before-zc31s.json。复核后仅同步相应车型的 model-*.png，保留旧版图片以供对照。
