# Honda Civic Type R (EK9) 实车对照与低模细化

本目录用于核对当前 `ek9` 游戏模型的外形。实车图片取自 Honda 新闻室 1997-08-22 的 EK9 发布资料，车辆为 Championship White 前期型。游戏模型按 `reference/车辆设计规范.md` 的低多边形规则细化。

## 图片来源

- Honda 新闻室：[シビック タイプR 発表資料](https://global.honda/jp/news/1997/4970822.html)
- Honda 新闻室：[画像・動画ダウンロード](https://global.honda/jp/news/1997/4970822/image_download.html)

| 本目录文件 | Honda 原图标题 | 原文件名 |
| --- | --- | --- |
| `honda-1997-ek9-front.jpg` | シビック タイプR (チャンピオンシップホワイト) フロント7:3 | `am199708_cvcr01_01002H.jpg` |
| `honda-1997-ek9-rear.jpg` | シビック タイプR (チャンピオンシップホワイト) リア7:3 | `am199708_cvcr01_01003H.jpg` |
| `honda-1997-ek9-rear-spoiler.jpg` | 大型リアスポイラー | `am199708_cvcr01_04006H.jpg` |
| `honda-1997-ek9-on-track.jpg` | シビックタイプR (チャンピオンシップホワイト) | `am199708_cvcr01_06001H.jpg` |

这些图片版权归 Honda Motor Co., Ltd. 所有，仅作为本仓库的本地外形参考，不应随游戏构建产物或发行包再分发。

## 低模细化结果

当前版本保留原来的低多边形风格，只补大轮廓和近看能辨认的识别点：

- 车鼻：提高前脸上沿，加入 `noseEdge` 折面、圆角大灯、细上格栅、宽下进气口和前唇。
- 侧面：加入整片 `sideGlass` 轮廓、`roundedArches` 和轻微 `sideTaper`，补后视镜、门把手和侧饰条。
- 车尾：补尾灯轮廓、牌照区和 `spoiler` 尾翼。
- 轮组：原厂 A 的轮面改为冠军白车对应的浅白色 `0xf1eee3`。

`ek9` 的外形尺寸、轴距、轮距、动力和质量参数没有改动。尾翼、灯罩和后视镜按规范允许超出主车壳；车身基准仍以 4180 mm × 1695 mm × 1360 mm 为准。

### 规范内的取舍

- 每侧车窗仍是一整片连续玻璃，没有 B 柱、门缝或窗面竖条。
- 每侧前灯是一块白色连续轮廓，每侧尾灯是一块红色连续轮廓；没有灯芯、描边、琥珀分色或独立小灯。
- 省略对缩略图辨识影响不大的徽标、后雨刷、排气、门缝和保险杠小饰件。
- 尾翼支座、玻璃和后窗都沿用现有低模壳体的简化连接方式，没有把车顶换成写实曲面。

## 文件

- `ek9-real-vs-game.jpg`：实车前 3/4、后 3/4 与细化后模型的对照
- `ek9-before-after.jpg`：同一视角、同一车库渲染下的细化前后
- `ek9-before-refinement-vs-real.jpg`：细化前与实车的旧对照
- `honda-1997-*.jpg`：Honda 官方实车图
- `current-game-front.png` / `current-game-rear.png` / `current-game-side.png`：细化后的游戏渲染
- `before-game-front.png` / `before-game-rear.png` / `before-game-side.png`：细化前保留的渲染

## 相关源码

- `src/js/simulation/vehicle-dynamics/body-shapes.mjs`：`ek9` 车身轮廓、侧窗轮廓和尾翼
- `src/js/presentation/three-renderer/300-car-body.js`：`ek9` 前后灯、格栅、前唇、后视镜和门把手
- `src/js/simulation/vehicle-dynamics/310-car-specs.mjs`：EK9 规格
- `reference/车辆设计规范.md`：低多边形造型、单色灯面和整片侧窗的约束
