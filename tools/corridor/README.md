# 走廊微地形管线（NZ HD 试点）

按「有路才精、按坡度分级」的走廊方案，为全国干线走廊提供 12m LiDAR 微地形。
试点：Remutaka SH2 翻山段（2026-12-12 端到端验证通过）。

本地版 `npm run build` 在 `maps/nz-corr/` 有清单时加载这组 12 米走廊。ZCode 使用全国 8 米高程索引，浏览器按位置读取并缓存。惠灵顿城区的 12 米细网格仍随两版分发。详见[两种构建](../nz-map.md#本地地图和-zcode-部署包)。

## 裁决过的坐标系（重要）

* **全国帧** = 球面 aeqd（R=6378137，中心 [-41.5, 172.8]），x=东，z=-北。
  区域包（nz-*.gz）、dem-900、城市图（=全国帧 − nz.js start）、卫星影像（063 闭式逆算）全部同帧。
  校验锚点：Civic Square → (165280,-21878) ≈ nz.js start (165299,-21880)；northland origin→start 误差 19m。
* 全国干线和分区包共用同一投影。早期干线包直接截断相邻点的小数差值，累计产生公里级偏移。RCPK 现在先量化绝对坐标，再编码差值。重建后用 `node harness/nz-road-coordinates.js` 核对各区和干线的公共道路。
* 全国帧 ↔ NZTM(2193)：`geo.py`（Snyder 方位角形式 aeqd，往返 <40m）。LiDAR 图幅网格公式见
  `fetch-lidar.py` 头注释（数字列距 24km、字母带距 36km、瓦片 4.8×7.2km @1m）。

## 管线

```
1. 坡度清单（零下载）   python3 tools/corridor/slope-report.py
   → tools/nz-slope-report.md + slope-report.json
   口径：2km 窗爬升率 >6% 且串联 ≥2km = T1（12m 走廊）；全国 34 条 / 123km。
   注意：路网 py 全 0（高程运行时采样），必须沿路采样 180m/900m 格；trunk 副本坐标错帧不可用于采样。

2. LiDAR 补下          python3 tools/corridor/build-collections.py        # 一次性：扫桶 → 108 测区清单
                       .map-cache/venv/bin/python tools/corridor/fetch-lidar.py \
                          --e0 <NZTM西> --e1 <NZTM东> --n0 <NZTM南> --n1 <NZTM北> [--regions <大区>]
   → .map-cache/nz-corr/<测区>/*.tiff + tiles-index.json
   来源：公开桶 nz-elevation.s3-ap-southeast-2.amazonaws.com（无需鉴权）。
   图幅网格全国通用（Wellington/Canterbury/Otago/Northland 瓦片实测标定）：瓦片 4.8×7.2km @1m；
   图幅号=东西列（col01 E0=1732000+(num-31)×24000）；字母带距 36km，第二字母向北递减
   （BQ→BP→…→BA→AZ→…→AW，northland 实测）、向南递增（BQ→BR→…→BZ→CA→CB…，
   waimate/cardrona 实测），首字母随进位增减。
   教训：2025 城区航飞只盖建成区（有效 9-31%），山体靠旧期区域测绘（100%）——
   必须下载所有测区副本，烘焙时按格合并（新期优先、旧期补洞）。

3. 烘焙                .map-cache/venv/bin/python tools/corridor/bake-corridor.py \
                          --bbox <全国帧 X0 Z0 X1 Z1>
   → maps/nz-corr/manifest.json + tiles/<key>.gz
   4km 瓦片 335² @12m（跨 4008m，相邻重叠 8m 保边界双线性）；走廊格（距 cls0-2 中心线 ≤150m）
   取 LiDAR（rasterio reproject → PROJ4 aeqd，Resampling.average），其余格回填 180m 区域格上采样值
   ——与引擎 180m 层逐值一致 → 瓦片边缘无缝、gzip 极省（试点 12 瓦片共 1.5MB）。
   纯回填瓦片（走廊格=0）直接跳过——与既有层逐值相同，写了也是死重。
   量化：Int16×10（0.1m），基线取中位数，g=[x0,z0,step,nx,nz,baseline,scale]。

## 全国批量（两机并行）

```
本机:       .map-cache/venv/bin/python tools/corridor/batch.py --shard 0/2
10.0.1.79:  python3 tools/corridor/batch.py --shard 1/2     # repo 副本 + venv(rasterio/pyproj/numpy)
回传合并:   python3 tools/corridor/merge-shards.py          # 分片产物 → maps/nz-corr/，再 node build.js
```
* 走廊是独立任务单元，按走廊分片（batch.py 按窗口面积轮转均分），不切单条走廊的数据。
* 每条走廊独立目录：缓存 .map-cache/nz-corr/<corrId>/（原始 tiff，烘完可删）、
  产物 maps/nz-corr-parts/<corrId>/（manifest+tiles，每条 1-2MB，回传只需这个）。
* 断点续跑：已出 manifest 自动跳过（--force 重跑）；--ids 单条调试；--no-fetch 复用已有缓存；
  测区过滤没盖住时自动全测区重试一次。
* 10.0.1.79 环境清单：repo 副本（tools/corridor/ + maps/nz-*.gz ≈1MB + collections.json）+
  venv `pip install rasterio pyproj numpy`，无需其他依赖。

4. 引擎（已接）
   * src/js/world/064-corridor.js：window.CORRIDOR_PACKS 清单 → 流式 fetch + LRU（48 片 ≈10.7MB）
     + O(1) 采样；N.tick 每 ~1s 预取车周 3×3、一批到齐返回 true。
   * 061-japan.js：N.terrain 在 HD 城市层之后、180m 分区格之前插走廊层（120m 边缘混合回粗格）；
     N.tick 收到「一批到齐」→ N.refresh(x,z,null,true) 强制重建，路面 y 与地形网格按 12m 重采样。
   * build.js：HD_INSERT 追加 064；buildWellingtonHdWeb 拷贝 tiles → data/corr/ 并注入清单
     （无烘焙产物时缺席 = no-op，主站/日本站不受影响）。
```

## 试点阶段的走廊体积估算

* T1 12m 走廊：**gz ≈ 25-50MB**（34 条按窗口 pad 2-4km 估 185-416 片；试点实测片均 131KB，
  轻片≈25KB 纯回填尾段、重片≈190KB 翻山段。早先 0.3MB 口径按"只存走廊条带"推算，
  实际格式整片 4km 存储，以试点实测为准）
* T2 30m 走廊（cls3-4 ±300m + 城区局部街道）：≈ 7MB
* T3 90m 全国垫层（Copernicus）：≈ 12MB
* 玩家行车驻留：LRU 48 瓦片 ≈ 11MB Int16（gz 下载流量 ≈ 5MB），不随全国规模增长
* 对比全国铺 12m 的 2.2GB：**压缩 ~40 倍**

## 试点验证记录（2026-12-12）

* 烘焙质量：山口路面 12m 值与 180m 格差 -57m（路堑细节），走廊外逐值一致（138.6=138.6）；
  山口采样 555m 与 Remutaka summit 真值吻合。
* 浏览器端到端：构建 → 本地静态服务 → 进自由漫游 → nationTeleport(206172,-40353) →
  走廊瓦片自动拉取 + 强制重建 → 车辆 HUD 海拔 332.8m（LiDAR 332.6 + 路带偏移），
  路带贴合 12m 地形，window.__errs 全程为空。
