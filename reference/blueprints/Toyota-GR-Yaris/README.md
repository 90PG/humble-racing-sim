# Toyota GR Yaris GXPA16 · 2020 欧规 Circuit Pack

`gryaris` 为前期三门掀背，G16E-GTS、6MT、GR-FOUR。游戏装配车身 **528 个三角面**，含车窗、灯罩、镜壳、底板、轮拱内衬、尾翼和外饰。车轮另计。

[同机位重建对照](checks/model-comparison.png) · [四视叠图](checks/model-overlay.png) · [左右前后斜视](checks/model-quarters.png) · [转动光源](checks/model-light.png) · [返回索引](../README.md)

## 尺寸与版本

[欧规车型数据](https://www.auto-data.net/en/toyota-yaris-xp210-gr-1.6-261hp-gr-four-38960)与[项目车辆规范](../../车辆设计规范.md)规定了下列尺寸。沿用 Circuit Pack 的黑色车顶、黑色外后视镜、锻造 BBS 双五辐轮面和红色卡钳。

长 × 宽 × 高（mm） | 轴距（mm） | 前 / 后轮距（mm） | 前 / 后轮胎 | 前 / 后轮辋
--- | --- | --- | --- | ---
3995 × 1805 × 1455 | 2560 | 1536 / 1572 | 225/40 R18 · 225/40 R18 | 8J / 8J

[丰田首发资料](https://global.toyota/en/newsroom/toyota/30976389.html)的日规 RZ 车高 1460 mm、轴距 2558 mm，与图纸标注一致。[英国首发资料](https://media.toyota.co.uk/the-new-toyota-gr-yaris-forged-in-the-heat-of-world-rally-competition/)所列轮距为 1530 / 1560 mm。按上表放置车轮，前后轴心分别位于 Z = +1280 / −1280 mm，轮心横向偏距为 768 / 786 mm。[日规 2026 年规格表](docs/GR-Yaris-spec.pdf#page=1)第 1 页仅用于辨别后期版本，[丰田原件](https://toyota.jp/pages/contents/gryaris/001_p_002/pdf/gryaris_spec_202603.pdf)中的改款前后围不用于本车。

## 四视图与标定

[The-Blueprints 19360](https://www.the-blueprints.com/vectordrawings/show/19360/toyota_gr_yaris/) 标题年份为 2019。[完整预览](source-the-blueprints-19360-preview.jpg)为 550 × 389 像素，保留水印。采用前期三门 GR Yaris 的车身轮廓。侧视每侧仅一扇长门、一个门把手，后侧窗下没有独立后门开口。俯视的低车顶、后翼子板和短尾翼与侧视相符。正、后视通过同一张原图和下列实车照核对灯形、黑色尾门饰板及前后杠。

裁切框用原图左上角坐标，右、下端点不包含在内。标定坐标以各分图左上角为原点。各方向只作等比缩放，均未镜像。侧、俯视车头朝左。

分图 | 裁切框（px） | 定位与比例
--- | --- | ---
[正视](front.png) | 370, 25, 550, 167 | 中线 x = 83.4，地面 y = 117.5，车宽 128 px 对应 1805 mm
[侧视](side.png) | 32, 25, 352, 167 | 前、后轮心 x = 71.2 / 261.2，地面 y = 117.5，轴距 190 px 对应 2560 mm
[后视](rear.png) | 370, 204, 538, 333 | 中线 x = 83.4，地面 y = 117.5，车宽 128 px 对应 1805 mm
[俯视](top.png) | 32, 187, 352, 354 | 中线 y = 83，前后杠 x ≈ 12 / 308，车长 296 px 对应 3995 mm

侧视轴距与车长比约 190 / 296，项目为 2560 / 3995。图上没有标注悬长。根据轮心和两端轮廓分配 1435 mm 的剩余长度，估算前悬 **805 mm**、后悬 **630 mm**。前后杠最远处分别为 Z = +2085 / −1910 mm。俯视从车头向后量 2085 mm 找两轴中点，约为 x = 166.5 px。

正后视的两侧轮胎接地点在同一水平线上。按车宽对齐中线和地面后，左右车身边界约在 x = 19 / 147，镜壳约在 x = 10 / 156。反向比对，车顶、镜壳和轮胎外缘基本重合，未见明显偏航或汇聚。按宽度换算的正后视高度约偏高 45–55 mm，按长度换算的俯视宽度约为 1730–1740 mm。原图每像素约 13–14 mm，线宽和取点会放大误差。以项目实车尺寸约束网格，叠图保留原始偏差。

## 丰田英国实车照片

[白色 Circuit Pack 图集](https://media.toyota.co.uk/images/toyota-gr-yaris-circuit-pack-in-chamonix-white-2020-2023/)用于核对前期三门的外观和轮面。[红车细节图集](https://media.toyota.co.uk/images/toyota-gr-yaris-details-2020-2023/)仅用于确认同代尾灯外沿、C 柱和后轮拱的过渡。照片带透视，尺寸标定使用上面的线稿。

本地文件 | 图集原图链接
--- | ---
[右前](photos/front-right.jpg) | [白车 PR 123](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/11/Toyota-GR-Yaris-PR-123-1-1024x683.jpg)
[左前](photos/front-left.jpg) | [白车 PR 124](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/11/Toyota-GR-Yaris-PR-124-1-1024x683.jpg)
[正前](photos/front.jpg) | [白车 PR 125](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/11/Toyota-GR-Yaris-PR-125-1-1024x683.jpg)
[侧面](photos/side.jpg) | [白车 PR 126](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/11/Toyota-GR-Yaris-PR-126-1-1024x683.jpg)
[左后](photos/rear-left.jpg) | [白车 PR 127](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/11/Toyota-GR-Yaris-PR-127-1-1024x683.jpg)
[正后](photos/rear.jpg) | [白车 PR 128](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/11/Toyota-GR-Yaris-PR-128-1-1024x669.jpg)
[右后](photos/rear-right.jpg) | [白车 PR 155](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/11/Toyota-GR-Yaris-PR-155-1-1024x683.jpg)
[前灯及进气口](photos/headlight.jpg) | [白车 PR 144](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/11/Toyota-GR-Yaris-PR-144-1-683x1024.jpg)
[尾灯](photos/taillight-red.jpg) | [红车 050](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/10/Toyota-GR-Yaris-050-2-1024x683.jpg)
[后轮拱](photos/rear-fender-red.jpg) | [红车 047](https://media.toyota.co.uk/wp-content/uploads/sites/5/2020/10/Toyota-GR-Yaris-047-2-1024x683.jpg)

## 建模与复核

在[独立 Blender 场景](docs/GR-Yaris.blend)中以米建模，内嵌四张正交参考图。先定车顶、玻璃和轮拱，再分别布置保险杠与灯座的转折。前灯每侧一片白色，尾灯每侧一片红色。灯罩边界与钣金共边、共面。后翼子板向外展开，后窗下沿收至尾门，后杠突出量单独定位。保留贴顶短翼、阶梯形中网、两侧进气口和双排气。每侧玻璃连续，省略中柱、门缝、灯芯及细小饰条。

[建模脚本](docs/model.py)将 Blender 的 (X, Y, Z) 转为游戏的 (X, Z, −Y)，按毫米导出顶点表，按材质导出三角形索引。游戏从[网格模块](../../../src/js/simulation/vehicle-dynamics/gryaris-mesh.mjs)展开硬折面，四片玻璃分别沿用 Blender 的平滑法线。[车型配置](../../../src/js/simulation/vehicle-dynamics/body-shapes.mjs)记录尺寸、配色、镜头与灯位。参考图、照片、规格表、场景和验收图仅留在本地。

从仓库根目录用 Blender 5.3.1 复现。先按上表准备四张分图，输出到独立目录核对。导出目录中的 `draft.json` 以毫米记录各组顶点，便于逐面检查。

```sh
car=reference/blueprints/Toyota-GR-Yaris
out=$(mktemp -d)
blender -b --factory-startup --python-exit-code 1 -P "$car/docs/model.py" -- "$out"
cmp "$out/gryaris-mesh.mjs" src/js/simulation/vehicle-dynamics/gryaris-mesh.mjs
```

[正视](checks/model-front.png) · [侧视](checks/model-side.png) · [后视](checks/model-rear.png) · [俯视](checks/model-top.png)

- 从游戏的 `makeCar` 装配原厂车轮和车身，用相同正交机位对比原先 262 面与重建后 528 面的模型。蓝色轮廓、绿色玻璃和红色灯线来自可见网格。车库以 264 × 148 缩略图与 Swift ZC21S、ZC31S、DC5 及 Golf GTI 对看。
- 对比 Blender 与游戏的 12 个材质分组，三角形的顶点顺序一致，坐标转换误差小于 0.001 mm。这一数值只反映导出精度。检查过四个方向的光照、前后斜照、镜座接缝和尾翼下沿。
- [尺寸与灯面测试](../../../tests/vehicle-dimensions.test.mjs)覆盖 23 个纵向截面、风挡与后窗、机盖及门板共面性、两侧灯罩在正对、35° 和 90° 时的遮挡。[车窗测试](../../../tests/vehicle-windows.test.mjs)核对完整侧窗和玻璃反光。
- 最大选装轮胎包络取半径 320.05 mm、宽 225 mm。在原高和降低 20 / 40 mm 三档下，前轮从 −0.57 到 +0.57 rad 加密至 131 个角度，后轮保持直行。最小径向间隙约为前 17.35 mm、后 11.95 mm。
