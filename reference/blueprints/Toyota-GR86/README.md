# Toyota GR86 RZ · 2021 年 10 月 · 3BA-ZN8

游戏编号 `gr86`，日本市场首发 RZ，双门四座、前置后驱、6MT。车库可搜索 `GR86`、`ZN8` 或 `FA24`。车身从 122 个三角面重建为 **658 个三角面**，含底板、内衬、车窗、后视镜、灯组、一体式鸭尾和外饰。车轮另计。

左右尾管各有十边形金属管身，外径 108 mm，口沿向内收至 94 mm，深色管口内退 4 mm。后杠开孔与管身根部共边。

[重建前后](checks/model-comparison.png) · [两代同机位对照](checks/model-generations.png) · [门板、后轮拱与尾灯](checks/model-shoulders.png) · [车头车尾实车同透视](checks/photo-perspective-comparison.png) · [四视叠图](checks/model-overlay.png) · [Blender 场景](docs/ZN8.blend) · [车型索引](../README.md)

## 日本版取值

[丰田日本 RZ 6MT 目录](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-GR86/202110/10140593/)、[2021 年 10 月发布资料](https://global.toyota/jp/newsroom/toyota/36247773.html)和[Goo-net 同款规格](https://www.goo-net.com/catalog/TOYOTA/GR86/10140593/)用于核实 FA24、质量、尺寸、轮距、后桥 LSD、齿比和 NORMAL 模式的 BOXER 仪表。[日本后期规格表](docs/GR86-spec.pdf#page=1)（[原件](https://toyota.jp/pages/contents/gr86/001_p_001/pdf/gr86_spec_202608.pdf)）仅交叉核对车高和 RZ 轮组。首发车的质量、峰值和配置均按 2021 年款。

长 × 宽 × 高（mm） | 轴距（mm） | 前 / 后悬估值（mm） | 前 / 后轮距（mm） | 前后原厂轮组
--- | --- | --- | --- | ---
4265 × 1775 × 1310 | 2575 | 865 / 825 | 1520 / 1550 | 215/40 R18，7.5J

- 以两轴中点的地面投影为原点，车头朝 +Z，+Y 向上。前后轮心 Z = ±1287.5 mm，X 分别为 ±760 和 ±775 mm，前后杠 Z = +2152.5 和 −2112.5 mm。轮胎几何半径 314.6 mm。车顶板最高 1280 mm，含鲨鱼鳍天线 1310 mm。
- FA24 水平对置四缸 2387 cm³，1270 kg，173 kW（235 PS）/ 7000 rpm，250 N·m / 3700 rpm。[游戏原厂基线](../../physics-baseline.json)记录 0–100 km/h 为 6.29 s，80–120 km/h 连续加速为 4.11 s。
- [原厂轮面](../../../src/js/simulation/vehicle-dynamics/rim-styles.mjs) A 为深色十辐，另有 B 开槽双五辐、C 细双十辐和 D 弯七辐。B 至 D 为游戏选款。四款均为五孔。

## 线稿取点

四张分图取自 [The-Blueprints 23272 · Toyota GR 86 RZ](https://www.the-blueprints.com/vectordrawings/show/23272/toyota_gr_86_rz/) 的[完整预览](source-the-blueprints-23272.jpg)（[原始 JPEG](https://www.the-blueprints.com/modules/vectordrawings/preview/23272-mid.jpg)，550 × 389 px）。每侧一个门把手、一条长车门后缝，B 柱后为固定角窗。正后俯三图由同页 RZ 图注、车顶和玻璃开口与日规照片交叉核实。保留原图文字与水印。

裁切框从整图左上角量起，右、下端不含在内。定位点以分图左上角为原点。车头朝左，原像素裁切，各图单独等比缩放，无镜像或拉伸。

分图 | 裁切框（px） | 中线、轮心与地面（px） | px/m
--- | --- | --- | ---
[正视](front.png) | 367,26,541,160 | 中线 u = 86.6，地面 v = 116.5，车宽约 131 | 73.803
[侧视](side.png) | 26,26,371,160 | 前后轮心 u = 79.7 / 269.7，中点 174.7，地面 v = 116.5 | 73.786
[后视](rear.png) | 367,204,541,338 | 中线 u = 85.5，地面 v = 117.5，车宽约 131 | 73.803
[俯视](top.png) | 26,185,371,356 | 中线 v = 85.2，前后杠 u ≈ 15.7 / 331.5，轴心中点 u = 175.08 | 74.045

- 侧视轴距与车长之比约 190 / 315.8 = 0.6016，目录为 2575 / 4265 = 0.6038。按图上悬长比例分配 1690 mm，取整至 5 mm。玻璃中线的前风挡下沿、上沿和后窗上沿、下沿依次取 Z = +970、+170、−921、−1640 mm。
- 正后视分别依 1775 mm 车宽标定，反向观察对齐中线和地面。正、后视天线顶 v ≈ 19 / 20，顶板 v ≈ 22 / 23，左右镜端距中线约 73–74 px，轮胎外缘约 64 px。外轮廓和接地线相差约 1 px，未见明显汇聚。含镜宽约 2002 mm 为图上估值。
- 俯视按 315.8 px 对应 4265 mm，从车头向后量 865 + 1287.5 mm 确定两轴中点。轮拱处车宽约 131 px，镜体最宽约 149 px。每像素约 13.5 mm，轮拱和灯角参照侧后图与实拍辨认。23 个纵向截面中，前、中、后段左右最大半宽偏差约为 14.6、10.5、14.6 mm。测量排除轮胎和后视镜。

## 实车与细节

日本丰田发布图中以红车核对十辐轮面、镜壳和侧导风口，白车核对中网、灯罩和鸭尾。英国丰田 [2022 年 GR86 外观](https://media.toyota.co.uk/images/gr86-exterior-static-2022-current/)与[细节图集](https://media.toyota.co.uk/images/gr86-details-2022-current/)用于补充侧后角和灯组特写。英牌比例、车名标识及当地配置不用于日规参数。

版本与照片 | 原始文件
--- | ---
日规 [前斜](photos/rz-front-quarter.jpg) | [丰田日本 003](https://global.toyota/pages/news/images/2021/10/28/0900/003.jpg)
日规 [正前](photos/rz-front.jpg) | [丰田日本 004](https://global.toyota/pages/news/images/2021/10/28/0900/004.jpg)
日规 [正后](photos/rz-rear.jpg) | [丰田日本 005](https://global.toyota/pages/news/images/2021/10/28/0900/005.jpg)
英规 [正前](photos/uk-front.jpg) | [丰田英国 GR86_01.11.22_leebrimble_133](https://media.toyota.co.uk/wp-content/uploads/sites/5/2022/11/GR86_01.11.22_leebrimble_133-1024x683.jpg)
英规 [正侧](photos/uk-side.jpg) | [丰田英国 GR86_01.11.22_leebrimble_158](https://media.toyota.co.uk/wp-content/uploads/sites/5/2022/11/GR86_01.11.22_leebrimble_158-1024x643.jpg)
英规 [正后](photos/uk-rear.jpg) | [丰田英国 GR86_01.11.22_leebrimble_160](https://media.toyota.co.uk/wp-content/uploads/sites/5/2022/11/GR86_01.11.22_leebrimble_160-1024x694.jpg)
英规 [后斜](photos/uk-rear-quarter.jpg) | [丰田英国 GR86_01.11.22_leebrimble_165](https://media.toyota.co.uk/wp-content/uploads/sites/5/2022/11/GR86_01.11.22_leebrimble_165-1024x683.jpg)
英规 [前斜](photos/uk-front-quarter.jpg) | [丰田英国 lead-3](https://media.toyota.co.uk/wp-content/uploads/sites/5/2022/11/lead-3-1024x683.jpg)
英规 [前灯](photos/uk-headlight.jpg) | [丰田英国 GR86_01.11.22_leebrimble_137](https://media.toyota.co.uk/wp-content/uploads/sites/5/2022/11/GR86_01.11.22_leebrimble_137-1024x683.jpg)
英规 [尾灯](photos/uk-taillight.jpg) | [丰田英国 GR86_01.11.22_leebrimble_166](https://media.toyota.co.uk/wp-content/uploads/sites/5/2022/11/GR86_01.11.22_leebrimble_166-1024x734.jpg)
英规 [前轮及导风口](photos/uk-wheel-vent.jpg) | [丰田英国 GR86_01.11.22_leebrimble_149](https://media.toyota.co.uk/wp-content/uploads/sites/5/2022/11/GR86_01.11.22_leebrimble_149-1024x683.jpg)

## 建模与验收

车头分出低位梯形中网和两侧导风口，前轮后方保留高出风口，镜壳用黑色。车门折线在 Z = −828 mm 处降至 593 mm 后结束。后轮拱独立外扩，在后轴上方约 841 mm 处最宽，向车尾逐渐收窄。尾灯包角前端高 877 mm，Z ≈ −1656 mm。后窗接短厢盖，原厂一体式鸭尾随车身保留。车库可装同色街道低翼或哑光黑 GT 高翼，拆除后恢复原厂厢盖。侧窗按规范合为整片，省略门缝、徽标和灯内纹理。

[前后斜视叠图](checks/photo-perspective-overlay.png)用日规前斜和英规后斜照片。独立估计各自的针孔相机参数和滚转角，两轮心复投影偏差为 1.1–1.6 个原图像素。灯角不参与相机拟合。实拍和模型使用相同的裁切，照片保持原始纵横比。局部另见[灯罩与线稿](checks/model-lamps.png)，尾灯侧向包角按低面数折线概括。

[建模脚本](docs/model.py)在独立米制 Blender 场景中装入四张正交线稿。两代共用建模方法，各自标定轮心、玻璃、灯座与钣金。门板折线、轮拱外沿与灯座分别取点，灯罩与相邻漆面共用边界。四块玻璃各自拟合法线，其余三角面保持平面着色。导出时将 Blender 坐标 (X, Y, Z) 换为游戏 (X, Z, −Y)，[网格模块](../../../src/js/simulation/vehicle-dynamics/gr86-mesh.mjs)保存毫米顶点、分组索引和玻璃法线。装配脚本逐顶点核对游戏 `makeCar` 的 12 个材质分组，顺序一致，坐标差小于 0.001 mm。此数值仅代表导出精度。

投影 | 游戏装配 | 线稿叠图 | 旧版叠图
--- | --- | --- | ---
正视 | [装配正视](checks/model-front.png) | [叠图](checks/overlay-game-front.png) | [旧版](checks/overlay-before-front.png)
侧视 | [装配侧视](checks/model-side.png) | [叠图](checks/overlay-game-side.png) | [旧版](checks/overlay-before-side.png)
后视 | [装配后视](checks/model-rear.png) | [叠图](checks/overlay-game-rear.png) | [旧版](checks/overlay-before-rear.png)
俯视 | [装配俯视](checks/model-top.png) | [叠图](checks/overlay-game-top.png) | [旧版](checks/overlay-before-top.png)

叠图以橙色标出外部线稿，蓝色为游戏网格的可见边。另见[四角投影](checks/model-quarters.png)、[左右后斜视](checks/model-rear-quarters.png)与[旋转光源](checks/model-light.png)。[车身测试](../../../tests/vehicle-dimensions.test.mjs)分别测量两侧门板折线、轮拱隆起、灯前收窄和尾灯包角，同时检查灯座贴合、0° / 35° / 90° 遮挡、轮拱接缝与车流玻璃。[车窗测试](../../../tests/vehicle-windows.test.mjs)检查各片反光连续性。

两代均用 6MT，六个前进挡为 3.626、2.188、1.541、1.213、1.000、0.767，倒挡 3.437，终传 4.100，分别保存改装。[动力参数](../../../src/js/simulation/vehicle-dynamics/310-car-specs.mjs)按[项目日规规则](../../车辆设计规范.md)模拟 180 km/h 限速，制动基线从 160 km/h 起测。非额定扭矩采样、悬挂、配重、差速器锁止、空气阻力和声浪均含游戏估值。加速时间取自仿真。

在浏览器中对照 DC5、Supra 和 R33 的 264 × 148 选车卡，核对峰值、个性仪表、18 英寸 A 换到 19 英寸 B、刷新存档、另一代轮组独立、还原、上路加速和转向。按[候选轮组](../../../src/js/simulation/vehicle-dynamics/wheel-fitment.mjs)取最大宽 225 mm、最大半径 320.05 mm 的包络，前轮在 ±0.56 rad 之间等距取 257 个转向角，后轮直行。

降低量 | 前轮最小径向间隙 | 后轮最小径向间隙
--- | --- | ---
0 mm | 31.99 mm | 44.74 mm
20 mm | 25.79 mm | 35.07 mm
40 mm | 14.67 mm | 24.05 mm

## 本地复现

从仓库根目录运行，使用 Blender 5.3.1、Node 及装有 Pillow、NumPy、OpenCV 的 Python。线稿、照片、手册、场景与检查图按项目约定只保留在本机。新环境先把两份 README 中的外部线稿原件按给定文件名放进对应目录，用 [crop.py](docs/crop.py) 按上表生成分图。脚本仅裁切并转为 RGB。

```sh
d=reference/blueprints/Toyota-GR86/docs
work=$(mktemp -d)
python3 "$d/crop.py"
for id in gt86 gr86
do
  blender -b --factory-startup --python-exit-code 1 -P "$d/model.py" -- "$work/out" "$id"
  python3 "$d/checks.py" "$work" draft "$id"
  cmp "$work/out/$id/$id-mesh.mjs" "src/js/simulation/vehicle-dynamics/$id-mesh.mjs"
  node "$d/assembly.mjs" "$work/game" "$id"
  python3 "$d/checks.py" "$work" game "$id"
done
python3 "$d/checks.py" "$work" compare gr86
python3 "$d/checks.py" "$work" photos gt86
python3 "$d/checks.py" "$work" photos gr86
```

[装配脚本](docs/assembly.mjs)读取游戏车身与原厂车轮。[投影脚本](docs/checks.py)以独立场景的标定核对装配投影。两代场景在 `$work/out/gt86/ZN6.blend` 和 `$work/out/gr86/ZN8.blend`。确认造型后，网格模块放入 `src/js/simulation/vehicle-dynamics/`，场景归入各自的 `docs/`。旧版叠图在重建前提取。若需再生成，将旧版源码的 GR86 装配输出到 `$work/before/gr86.json`，在 compare 前执行 `python3 "$d/checks.py" "$work" before gr86`。

初代六角度修前修后图还需修前的 500 面装配文件。将其放在 `$work/before/gt86.json` 后运行 `photos gt86`，脚本会用相同机位生成 `photo-adjustment.png`。没有旧装配文件时仍可生成当前模型与实拍的对照。
