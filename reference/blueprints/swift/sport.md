# 两代 Swift Sport 六速手动版

[2011 ZC32S](../Suzuki-Swift-ZC32S/README.md) · [2017 ZC33S](../Suzuki-Swift-ZC33S/README.md) · [同机位实装对比](../Suzuki-Swift-ZC32S/checks/model-generations.png)

两个车身分别使用本代铃木手册的正、侧、后、俯四张尺寸图。[截面表](sport_sections.py)以毫米记录正半侧，横向为 X，高度为 Y，车头为 +Z，纵向零点在两轴中间。[车身脚本](sport.py)按轴距、前悬和宽度生成轮拱、包围、座舱和尾门。两车共用 [Swift 基础几何函数](body.py)，各自只有一套网格。

## 日规首发车漆

[ZC32S 六色实装](../Suzuki-Swift-ZC32S/checks/model-paint.png) · [ZC33S 六色实装](../Suzuki-Swift-ZC33S/checks/model-paint.png)

两代均保留首发六种单色，默认冠军黄 4 号。用 Poppler 的 `pdftoppm -scale-to` 按下列长边像素数渲染宣传册，以整页左上角为原点，在每个矩形内分通道取 RGB 中位数。色值用于游戏显示，受印刷和拍摄光线影响。

- [ZC32S 新西兰手册第 10 页](../Suzuki-Swift-ZC32S/docs/swift-sport-nz-2014.pdf#page=10)长边 2120 px。按黄、红、蓝、黑、银、白顺序，从 (130, 1781) 起每隔 190 px 取 158 × 79 px 的引擎盖色块。
- [ZC33S 日规手册第 15 页](../Suzuki-Swift-ZC33S/source-suzuki-sport-jp-2021.pdf#page=15)长边 2480 px。跳过双色车顶，按黄、红、蓝和白、黑、银两排，从 (1379, 609) 起每列间隔 300 px、每排间隔 294 px，取 60 × 17 px 的引擎盖区域。

同名黄、黑、银取两册样本的通道均值，半值向上取整。红、蓝、白各用本代色样。下表按游戏选色顺序记录。

| 车型 | 冠军黄 4 号 | 超黑珍珠 | 红 | 蓝 | 白 | 尊贵银 |
| --- | --- | --- | --- | --- | --- | --- |
| ZC32S 取样 | #ead05a | #353133 | #b52329 | #045aa1 | #e0e3ea | #aaa8a9 |
| ZC33S 取样 | #f1df36 | #3d4346 | #de484f | #0476ba | #ecf0ef | #b0b3b7 |
| 两代共用 | #eed848 | #393a3d | — | — | — | #adaeb0 |

## 标定与误差

每车 `docs/calibration.json` 记录原图、页码和相机。PDF 页以左上为原点，`box` 为左、上、右、下的 PDF 点数。按每点 12 像素直接输出彩色分图。`origin` 是分图坐标，正后视取车身中线与地面交点，侧视取轴距中点下方地面，俯视取轴距中点和纵向中线。`px / mm` 是该图的统一缩尺。俯视无独立轮心标注时，按侧视前悬将车头对齐，轮胎、天线和外后视镜不计入钣金宽度。

[实装几何测试](../../../tests/vehicle-dimensions.test.mjs)从车头向后取 50、100、150、200、250、300、400、500、600、750 mm，从轴距中点取 +1000、+500、0、−500、−1000 mm，从车尾向前取 100、180、250、300、400、500、650、800 mm。各截面分别求模型两侧最外漆面，与线稿左右外沿读数的均值比较。沿用全车系的 20 mm 半宽容差，保留版本和线宽造成的差异。

车型 | 车头最大误差 | 车侧最大误差 | 车尾最大误差 | 全部截面平均绝对误差
--- | ---: | ---: | ---: | ---:
ZC32S | 15.9 mm | 7.8 mm | 18.3 mm | 7.9 mm
ZC33S | 14.4 mm | 11.5 mm | 14.0 mm | 6.6 mm

风挡用纵向 Z 定位。下表每项给出中线 / 左右各 400 mm 处的参考位置，单位 mm。雨刷槽与前风挡交界取线束中部，后窗上缘被原厂翼遮挡时用侧视和后窗两角估计。拆翼后在参考位置前后各偏 25 mm，射线须分别命中玻璃与相邻车身。

车型 | 前风挡下沿 | 前风挡上沿 | 后窗上沿 | 后窗下沿
--- | --- | --- | --- | ---
ZC32S | 1180 / 1115 | 520 / 455 | −1380 / −1335 | −1630 / −1580
ZC33S | 1225 / 1165 | 540 / 470 | −1345 / −1290 | −1655 / −1600

先以正后视和侧视确定灯罩的最大宽度及扫掠范围，俯视逐段复核灯角。前灯在 655、710、765、815 mm 高度、尾灯在 788、831、885、935、980 mm 高度固定回归截面。两侧均从正向和侧向检查轮廓内外的交点，另查斜向遮挡、主灯与方向灯锚点。原厂翼连同支座整体拆下，翼下后窗、车顶和第三制动灯保留。

照片以轮心、轮胎上下缘、车顶、灯角和后视镜拟合相机。方位角由正车头向 +X 计，俯仰向上为正，滚转绕相机本地 Z 轴。`distance` 与 `span` 用米，`dx`、`dy` 用原图像素。照片只检查透视下的造型，不从斜照推断毫米级精度。

## 轮组和动力

[SSR 铃木匹配表第 2 页](https://www.rd-tanabe.com/ssr/wp/wp-content/uploads/2025/04/2024_SUZUKI-MATCHING_HP.pdf#page=2)与两代规格表共同确定 195/45 R17、6.5J 轮组。轮胎直径按 17 × 25.4 + 2 × 195 × 0.45 得 607.3 mm，传动有效滚动半径取 0.296 m。前后轮距各自定位。侧倾刚度分配、重心高度、气动、弹簧阻尼、换挡点和 180 km/h 可选限速均为游戏标定。默认关闭限速，改装和外观按车辆 ID 存档。HKS 资料的整轴前束以毫米标注，只在估算栏用名义胎径近似换算单轮角度，未写入原厂束角。

两车的档位齿比依次为 3.615、2.047、1.518、1.156、0.918、0.794，终传 3.944，倒档按 3.481 乘终传。功率峰值采用车库的连续扭矩曲线计算。声浪使用[资料表](../../../tools/ek9-sound-lab/engine-oem-research.cjs)和独立 Revforge 采样库，每款六个转速、三档负荷。[声音测试](../../../tests/swift-sport-sound.test.mjs)检查车型映射、点火间隔及各段解码。

## 独立建模与复核

遵循仓库的 Blender 后台流程。工作区脚本须经现有审批，以下命令在项目根目录执行，输出到新的独立目录。Metal 不可用时停止。Chrome 与 Playwright 用于离线复核，外部安装可指定 `NODE_PATH`。

```sh
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P reference/blueprints/swift/sport_model.py -- /private/tmp/swift-sport-cad
node reference/blueprints/swift/sport_checks.mjs /private/tmp/swift-sport-review --cad /private/tmp/swift-sport-cad
```

[Blender 脚本](sport_model.py)先在独立场景载入本代四视图，再构造截面，检查结构件的闭合边、面朝向、相交和主尺寸，沿灯面求出照明锚点。确认投影后，在新目录导出。

```sh
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P reference/blueprints/swift/sport_model.py -- /private/tmp/swift-sport-export --export
```

核对导出结果后，将两份 `.blend` 分放各车 `docs/`，两份 `*-mesh.mjs` 放入 `src/js/simulation/vehicle-dynamics/`。[复核脚本](sport_checks.mjs)默认读取游戏原厂装配，轮组和制动件由游戏生成。使用同一组正交标定重新叠图，改变主光方向检查折面，前后并排对比照片。

```sh
node reference/blueprints/swift/sport_checks.mjs /private/tmp/swift-sport-stock
node tools/car-registration-audit.mjs
node --test tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs tests/wheel-fitment.test.mjs tests/traffic-body.test.mjs tests/car-catalog.test.mjs tests/swift-sport-sound.test.mjs
```

按车架代号把 `model-*.png` 归入各车的 `checks/`。两代共用的对比图和 SSR 手册在 ZC32S 中保留一份，ZC33S 使用相对链接。底图、照片、手册、Blender 场景与检查图仅在本地留存。
