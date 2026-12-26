# Alexander Dennis Enviro200 11.5 m 柴油两轴公交

游戏编号 `bus`。采用 2016 年起的 MMC 车身外形，以 2026 年 11 月英国柴油版规格为尺寸依据，按新西兰城市线路布置左侧前、中两道乘客门。新西兰两轴车队的历史、英国样车和 Waiheke 电动版之间的区别见[车型选择与实车出处](../../nz-commercial/README.md#公交车)。

[游戏四视取点对照](checks/model-comparison.png) · [五地游戏涂装](checks/model-liveries.png) · [Blender 场景](docs/Enviro200.blend) · [建模脚本](docs/model.py)

## 外部线稿

[The-Blueprints 26736 图源](https://www.the-blueprints.com/vectordrawings/show/26736/alexander_dennis_enviro200_bus/)提供 [2016 年两轴柴油版公开带水印预览](https://www.the-blueprints.com/modules/vectordrawings/preview/26736-mid.jpg)。原始矢量图属收费资料，本目录只引用来源和稀疏取点。核对时预览为 550 × 418 px，SHA-256 为 `26caf4ba8c561fa67b2efd3d0f606cf7383b481617aabe91478a9727812badc1`。

图上标注 **8900 × 2470 × 2860 mm**。图示轴距约 141 px，全长约 326 px，两者比值约 0.433，与厂商短版 3900 / 8900 ≈ 0.438 相差约 1%。正、后视不含镜宽约 91 px，俯视约 90 px，按图宽缩放的高度约 2730 mm。游戏采用原厂高度 2860 mm。四个视角仅用于同代两端、风挡、窗带和顶盖收角。未取得 11.5 m 新西兰双门版的原样四视图。侧视原图左侧只有前门，另一侧较窄的中部开口不作为乘客门依据。

| 视角 | 预览取点，原点在左上，单位 px | 装配复核 |
| --- | --- | --- |
| 正 | 中线 x=457.5，接地 y=136.5，灯组约 (421,108) | [正视](checks/model-front.png) |
| 侧 | 上排左侧，车头向左，轮心 x=140、281，接地 y=136.5 | [左侧](checks/model-side.png) |
| 后 | 中线 x=455，接地 y=269，尾灯约 (416,236) | [后视](checks/model-rear.png) |
| 俯 | 下排，车头向左，中线 y=334，两轴与左侧视图对齐 | [俯视](checks/model-top.png) |

对照图每米 135 px，青圈按上述基准换算，橙线为游戏轴心。侧、俯视的纵向控制点以各自最近的轴为基准，轴间增加 2600 mm。正后视按宽度对齐中心，保留原预览的高度差。侧面窗格重新分段，左侧前门距车头 370 至 1690 mm，中门 6020 至 7360 mm。图示门数、短版窗柱、后窗高度和后部检修盖都未作为长版精确标定。

## 尺寸与装配

[原厂规格书](docs/Enviro200-11.5m-spec.pdf)来自 [Alexander Dennis](https://www.alexander-dennis.com/site-content/uploads/2026/10/Alexander-Dennis-Enviro200-2026-11.pdf)。第 2 页长 11500、宽 2470、高 2860、轴距 6500、前悬 2500 mm。按标称总长推得后悬 2500 mm，比表内四舍五入的 2600 mm 少 100 mm。轮距 2090 / 1800 mm 为估计。第 3 页的 8.9、10.8 m 座位图仅核对右舵及前门方向。实车参考包括[厂家示范车](photos/enviro200-diesel-front.webp)与[新西兰 Waiheke 电动版](photos/enviro200ev-waiheke.jpg)。

独立场景以米为单位，车头朝 −Y，Z 轴向上。四组线框显示稀疏轮廓控制点，圆柱定位车轮。使用 Blender 5.3 运行下列命令，确认场景后追加 `-- --export` 导出游戏网格。共 708 个三角面，含两组选择性显示的车队图案，车轮另计。游戏按[涂装表](../../nz-commercial/巴士运营方涂装.md)给前围、窗下沿、车身及裙板着色。

```sh
blender --background --factory-startup --python-exit-code 1 --python reference/blueprints/Alexander-Dennis-Enviro200-11.5m/docs/model.py
```

[返回车型索引](../README.md)

## 动力与质量

Enviro200 采用规格表中的 4.5 L 四缸 210 PS 选项，空车质量按表列范围上端 8400 kg，四挡 DIWA 速比和扭矩采样点为游戏近似。未有出处的质心、制动、悬架及中间扭矩点均为仿真标定。

[新西兰实车照片与配置说明](../../nz-commercial/README.md#公交车)
