# Nissan Pulsar GTI-R RNN14 日规 RA 5MT

游戏编号 `gtir`，第四代 Pulsar（N14）三门掀背，1991 年日规 RA 5MT，SR20DET 和 ATTESA 全时四驱。模型按车身原厂宽体版本处理，未混入拉力赛车包围。

[车型资料](https://www.carsensor.net/catalog/nissan/pulsar/) · [日产 Heritage Collection](https://www.nissan-global.com/EN/HERITAGE_COLLECTION/pulsargti-r.html) · [车型索引](../README.md)

## 尺寸与轮组依据

长 × 宽 × 高为 **3975 × 1690 × 1385 mm**，轴距 **2430 mm**，前后轮距 **1440 / 1430 mm**，原厂轮胎 **195/55 R14**，轮辋 **6J**。游戏原点位于两轴中点地面投影，车头为局部 +Z，前后轴心为 Z = ±1215 mm，轮心 X = ±720 / ±715 mm。

尺寸取 CarSensor 日规 RA 5MT 目录和线稿标注。日产 Heritage Collection 的 1992 年 RNN14 拉力车页面用于确认车身家族和 SR20DET、ATTESA、2430 mm 轴距。拉力车页面的 1695 mm 宽、1400 mm 高和赛车轮组不用于量产车外形标定。

## 四视图归档

完整原图为 [source-3930.jpg](source-3930.jpg)，来自 [The-Blueprints Nissan Sunny GTI-R 1989–1991](https://www.the-blueprints.com/vectordrawings/show/3930/nissan_sunny_gti-r/)。该图是四视正投影组图，网站注明正后视存在轻微透视问题。侧视和俯视用于车长、轴距、车顶、玻璃、轮拱和悬长，正后视只用于宽度、灯罩及尾翼轮廓复核。图纸带水印，仅作本地建模参考。

| 视图 | 本地文件 | 裁切范围（原图像素） | 用途 |
| --- | --- | --- | --- |
| 侧视 | [side.png](side.png) | (90,60)–(820,430) | 轴距、三门门口、车顶和后翼 |
| 正视 | [front.png](front.png) | (865,55)–(1275,385) | 机盖进气口、四灯、前杠和宽体 |
| 俯视 | [top.png](top.png) | (85,460)–(865,900) | 前后轮拱、玻璃边缘、镜壳和翼面 |
| 后视 | [rear.png](rear.png) | (865,470)–(1275,900) | 尾灯、尾门凹面、后杠和尾翼 |

图纸中的车头朝左。建模取点以车身中线、两轴中点和接地线为基准。车门数量按侧视和俯视逐图核对为三门，未使用四门 N14 或 Sunny GTI-R Group N 的比赛图替代车身图。

## 建模与验收

[独立 Blender 场景脚本](docs/model.py)会把四张正投影分图放入米制场景，并生成车身主截面检查笼。实际游戏网格由共享掀背车生成器装配，单位、轮心、轮拱和车窗参数登记在 `src/js/simulation/vehicle-dynamics/body-shapes.mjs`。车身使用平面折面，前风挡、侧窗和后窗各是一整片玻璃，灯罩每侧一块连续单色面。机盖保留中央顶置进气口和两侧风口，后部保留原厂高翼和两侧支座。

模型目标约 500 个车身三角面，不计车轮和驾驶员。低模细节省略灯芯、门缝内衬和小饰条，保留影响四视轮廓的灯角、镜壳、轮拱、玻璃边界、机盖进气口、尾门凹面和尾翼。

现有网格在游戏装配中复核以下尺寸和部位。正、侧、后、俯投影应与对应分图等比对齐，后斜视检查尾翼支座是否贴合尾门，移动光源检查车身大面没有用平滑法线掩盖折边。

```sh
car=reference/blueprints/Nissan-Pulsar-GTI-R
blender -b --factory-startup --python-exit-code 1 -P "$car/docs/model.py"
node "$car/docs/assembly.mjs" "$(mktemp -d)/game"
node --test tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs
```

参考图、照片和 Blender 场景只留在本地建模目录，不随游戏分发。
