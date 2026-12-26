# FUSO NZ Shogun 400 FV2440T 6×4 低顶驾驶室

`logtruck`、`stocktruck` 和 `milktruck` 采用 2025 年 12 月新西兰资料所列 FV84HT2FBA 底盘。车长 11320 mm，车宽 2490 mm，前悬 1370 mm，前桥至后双桥中心 6380 mm，最后一桥后悬 2910 mm，双桥间距 1320 mm。三个上装的照片和适用范围见[新西兰实车参考](../../nz-commercial/README.md)。

## 图纸与实车

- [新西兰技术图纸](source-technical.pdf)来自 [FUSO NZ](https://www.fuso.co.nz/sites/default/files/2025-12/FUSO25_Shogun_FV2440T_FV84HT2FBA_6x4_6380mm_Technical%20Drawing_1.0.pdf)。第 1 页为[俯视](top.png)，第 2 页为[侧视](side.png)，第 3 页为车身厂布置侧视。驾驶室上方另有翻转包络。常态轮廓沿图中下方闭合驾驶室取点。
- [新西兰规格书](docs/FV2440T-spec.pdf)来自 [FUSO NZ](https://www.fuso.co.nz/sites/default/files/2025-12/FUSO25_Shogun_FV2440T_FV84HT2FBA_6x4_6380mm_Spec%20Sheet_1.0.pdf)。第 1 页的[同型号前左斜照](photos/FV2440T-NZ-spec-3q.jpg)取自 (290,25,555,215) pt 区域，放大四倍。每侧一扇车门。左侧门下设低位观察窗，另有后侧小窗。侧窗边界、三支雨刷、格栅层次和灯罩包角参考该照片。第 2 页提供底盘尺寸及轮胎规格。
- 厂商未提供正、后视图。前脸横向比例和后壁按照片及侧、俯视轮廓估计。未采用代际未核实的 Super Great 图纸。
- [FP1640G 低顶](https://www.fuso.co.nz/sites/default/files/2025-12/FUSO25_Shogun_FP1640G_FP84HGR2FBA_4x2_3800mm_Technical%20Drawing_1.0.pdf)与 [FV2653J 高顶](https://www.fuso.co.nz/sites/default/files/2025-12/FUSO25_Shogun_FV2653J_FV84VJR9FBB_6x4_Hi%20Top%20Tractor_3910mm_Technical%20Drawing_1.0.pdf)沿用相同驾驶室下部。两份技术图纸第 2 页分别标注进气口高出车顶 205 和 225 mm。两车最高点分别为 3155 和 3605 mm，高顶顶盖轮廓作简化处理。

## 取点与检查

原厂两页按 1∶50 绘制，裁切范围均为 (45,201,790,499) pt，等比渲染至每点 5 像素，每米约 283.46 像素。车头向左，侧视以 (479,1340) 为前杠最前点在地面的投影，前轮心横坐标约 867，俯视以 (264,666) 为前端中点，前轮心横坐标约 652。两图前杠至前轴均为约 388 像素。镜体总宽约 2840 mm。进气口顶部高 3175 mm，车顶板约 2970 mm。

[独立 Blender 场景](docs/FV2440T.blend)包含两个等比例参考面和六组材质。[建模脚本](docs/model.py)以车头为纵向原点，按毫米输入、米建模。用 Blender 5.3.1 在仓库根目录执行以下命令，先检查[驾驶室渲染图](checks/model-cab.png)，确认后再追加 `-- --export` 更新[共享网格](../../../src/js/simulation/vehicle-dynamics/shogun-cab.mjs)。

```sh
blender --background --factory-startup --python reference/blueprints/FUSO-Shogun-FV2440T-6x4/docs/model.py
```

[侧视叠图](checks/model-side.png)与[俯视叠图](checks/model-top.png)从游戏装配后的 `logtruck` 提取距前杠 2132 mm 内的驾驶室网格，共 608 个三角面。侧视保留左侧面，俯视省略低于 1400 mm 的底架附近表面。蓝线为主要网格，橙线为金属件。轮拱为转向留出空间，窗角、镜壳及格栅以平面折线概括。后侧小窗与左侧观察窗使用深色材质。

## 底盘与上装

原厂后悬 2910 mm 从最后一桥量起。游戏以后桥组中心为基准，加上半桥距 660 mm 得到 3570 mm。后桥外宽 2485 mm，轮胎为 275/70R22.5，轮辋为 8.25J。OM470 发动机、12 挡 ShiftPilot 速比和主减速比 4.222 取自本页新西兰规格书。裸底盘整备质量 7720 kg。

三款车共用底盘梁、双后桥挡泥板、后防护、灯组与镜架，上装单独生成。以下装配尺寸与上装后空车质量为游戏估值，单位为毫米和千克。

上装 | 结构 | 整车高 | 空车质量
--- | --- | ---: | ---:
原木车 `logtruck` | 空载车架，底板高 1200、插桩高 2000 | 3200 | 10200
运畜车 `stocktruck` | 固定栏架，底板高 1200、货厢长 8400、高 2700 | 3900 | 11000
奶罐车 `milktruck` | 保温罐长 8250、宽 2320、高 2180，底座高 1400 | 3650（含顶部走道） | 10800

实车上装照片和配置差异见[新西兰商用车参考](../../nz-commercial/README.md#三款刚性货车)。[FV2653J 高顶牵引车](../FUSO-Shogun-FV2653J/README.md)和 [FP1640G 低顶牵引车](../FUSO-Shogun-FP1640G/README.md)分别使用各自的轴距与车架。

## 运畜车装载

[Stats NZ 2024 年 6 月农业生产终值](https://www.stats.govt.nz/information-releases/agricultural-production-statistics-year-to-june-2024-final/)的全国存栏数为羊 23,583,000、奶牛 5,837,000、肉牛 3,679,000、猪 243,600。游戏将奶牛和肉牛合并，按三类存栏头数占比抽取有载车的物种。没有按物种划分的实际运输趟次数据。空车概率 20% 为游戏设定。

每辆车只装一种牲畜。羊和猪使用双层栏架，牛使用单层。车流在首次显示时抽取并保留至行程结束，玩家在车辆模型生成时抽取。动物数量和排列为简化展示，车辆质量和动力仍沿用原标定。栏架和动物分开绘制。
