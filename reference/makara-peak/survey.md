# Mākara 四条线路的地形复核

这四条线关闭了程序生成的跳台、石块、碎石和树根。保留真实轨迹的纵坡，按点云和地形调整路面起伏与弯道横断面。目前没有一处跳台能同时核实位置、起跳坡和落地坡。没有标注为已测跳台的设施。新建、改线、林下缺测和定位误差都会影响匹配。

## 骑行画面

只查看下列可读取片段中的抽帧，时间为视频播放时间。视频用来区分路面类型和估计弯墙强弱，没有把播放时间按匀速换算为里程。不能按画面量出墙高。上限为游戏估计的外缘额外抬高量，实际内外缘高差还包括横坡。

| 路线及视频 | 检查区间 | 画面依据与处理 | 上限 |
|---|---|---|---|
| [Peak Flow 重修后](https://www.youtube.com/watch?v=GbO2gQZyevo&t=12s) | 12–74 秒 | 开阔的碎石切坡和起伏，约 35–38 秒出现明显倾斜弯道。保留宽路面。旧点云仅辅助侧坡。 | 30 cm |
| [SWIGG](https://www.youtube.com/watch?v=LLagovmjHac&t=10s) | 10–59 秒 | 约 25、40 秒有圆滑坡顶，42、50 秒附近可见左右弯，保留起伏和外侧土墙。 | 32 cm |
| [North Face](https://www.youtube.com/watch?v=IwuGBtehpoQ&t=13s) | 13–68 秒 | 约 27、31 秒可见相反方向的土弯，56、63 秒附近有林下弯和靠岩壁的弯道。 | 26 cm |
| [Gnarleys](https://www.youtube.com/watch?v=CzqKe0uzgy4&t=14s) | 14–46 秒 | 初段上坡、约 30 秒的标志和窄脊土路。[公园开放公告](https://makarapeak.bike/news-blog/2026/12/17/and-another-new-track-opens-at-mkara-peak)晚于测绘，不根据旧山坡推断新建跳台，保留小幅自然侧倾。 | 4.5 cm |

## Peak Flow 补充复核

[2026 年 11 月骑行视频](https://youtu.be/110fEacDGuA)全长 5 分 17 秒，首次复核覆盖开头 57 秒。0–10 秒可见山顶平台和入口。约 32–37 秒可见切坡上的起伏，38–40 秒是外侧较高的右弯，44–51 秒有连续圆顶起伏。前车在坡顶附近短暂被遮挡，无法据此判定双轮离地。弯向和前后坡度与现有中心线约 231 米的右弯相符，但缺少 GPS 和第二个独立定位点。按骑手反馈，Peak Flow 无跳台。全线保留原有纵坡，视频中出现的坡顶不额外叠加波浪坡。结合后续播放截图与时间轴预览，按弯序估算弯墙位置，无同步 GPS。

估算弯墙仅在实际弯向一致的范围内补高，单侧目标最高 34 厘米。

## 数据与复现

原始 LAZ 由 OpenTopography 分发。Wellington City Council、Greater Wellington、Toitū Te Whenua LINZ 等数据提供方与测绘单位见各数据集署名，按 CC BY 4.0 使用。下列编号对应本地缓存文件名，原文件不随游戏分发。

- [Wellington City 2019–2020](https://doi.org/10.5069/G9K935QX) 使用 [NZ19_Wellington](https://opentopography.s3.sdsc.edu/pc-bulk/NZ19_Wellington/CL2_BQ31_2019_1000_1925.laz) 的 CL2_BQ31_2019_1000_ 前缀，编号 1925、2025、2125、2126、2226。这里 2025 是图幅编号。
- [Wellington 2013–2014](https://doi.org/10.5069/G9CV4FPT) 使用 [Wellington_2013](https://opentopography.s3.sdsc.edu/pc-bulk/Wellington_2013/ot_CL1_WLG_2013_1km_041011.laz) 的 ot_CL1_WLG_2013_1km_ 前缀，编号 041011、042010、042011、043011。
- [2025 年高程格网](https://data.linz.govt.nz/layer/123727-wellington-city-lidar-1m-dem-2025/)用 BQ31 0203、0303 的 1 米 DEM。没有取得该期原始点云。

将 LAZ 按编号保存至 .map-cache/real，例如 1925.laz。DEM 放在[主导入目录](README.md)。准备 Python 的 laspy[lazrs]、numpy、pyproj、rasterio 和 scipy。在项目根目录运行 `python3 tools/makara/survey.py`，再运行 `npm run build`。基础路网重新采样后要重新执行这个步骤。

脚本只采纳分类为地面（2）的回波。在各站点 1.8 米半径内，用不少于六个点拟合局部平面，两侧都要有地面点。剔除残差大、病态或与 DEM 横坡差超过 0.22 的拟合。通过筛选的横坡站点分别为 SWIGG 380/710、North Face 613/1094、Peak Flow 364/1062、Gnarleys 292/350。其余站点用 DEM。SWIGG 和 North Face 仅在点云与 DEM 高程也吻合时恢复局部纵向起伏，最大修正 13 厘米，接点和端点保持不变。

生成文件 makara-survey.mjs 的 mm 字段依次记录横坡（千分比）、左右肩相对中心的平均高差（毫米）和中心高程修正（毫米）。这些单位是存储精度。位置、连续曲率、横坡和路肩高差共同决定游戏横断面，渲染和轮胎接触使用同一网格。
