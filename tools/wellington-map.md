# 惠灵顿全市地图

地图默认取 [OSM 四个直辖市政区（TA）边界关系](https://www.openstreetmap.org/relation/4266321)（Wellington City 4266321 · Porirua City 4266370 · Lower Hutt City 4266371 · Upper Hutt City 4266375）的并集，从 [Geofabrik 新西兰全国 OSM 提取包](https://download.geofabrik.de/australia-oceania/new-zealand)导入机动车道路和建筑轮廓。先按 bbox `174.55,-41.47,175.32,-40.95` 用 osmium 裁出区域小包（Upper Hutt 的北界沿 Tararua 山脊伸到 175.31E，bbox 东界必须盖过它），再跑导入。源包和高程瓦片保存在被 Git 忽略的 `.map-cache/wellington/`。

与北京/东京的数据来源差异、备选口径与编码压缩分析见 [city-map-data.md](./city-map-data.md)。

游戏以米为单位加载路网（原点为 Civic Square，导入器以 EPSG:32660 计算相对坐标，全国覆盖层用 UTM 60S 还原），车辆附近的道路、建筑和地形按块加载。大地图低倍显示行政边界和主要道路，高倍显示街道与匝道。驾驶界面的区名横幅用 4 个市的多边形判断（OSM 没有惠灵顿郊区 admin_level=10 边界，郊区参照点在 061 的 WELLINGTON_DISTRICTS 锚点表里）。惠灵顿没有环路体系，北京 `--ring-roads-only` 对应物不存在，环路护栏逻辑在 rings:null 下自动退化。

## 地形、道路与桥梁

[瓦片选择](wellington_lidar.py) 按范围与 LINZ 图幅的交集下载数据，覆盖 Upper Hutt 的 BP33 图幅。地面使用 1 米 DEM，优先取较新的市级数据，缺口用 2013–2014 年区域数据补足。地形渲染用 30 米网格和市区 12 米细网格。两层高程都以 NZVD2016 为基准，按 0.1 米量化。

在[新西兰全国版](nz-map.md)中，矩形城区网格会延伸到实际市政区外。区界外有较新的全国高程时，在 160 米范围内逐渐过渡，避免旧区域填充值盖住新建道路。Transmission Gully 的原生 1 米道路剖面、图幅年代及修复前后坡度见[道路抽查](nz-map-roadmap.md#道路抽查)。

[道路纵断面](wellington_road_profiles.py) 在 OSM 原始节点间按最多 5 米的间隔单独采样。地面道路取裸地 DEM，桥梁取地表 DSM。缺少桥面回波的部分和隧道在相连的已知高程间推算。拟合会约束坡度、抑制孤立尖峰并保留共用节点的高度。跨线桥净空需扣除游戏里的 1.3 米桥板厚度，按下方道路的 `maxheight` 预留净空，未标注时采用 4.5 米的假设。游戏按 `roadElevation=datum` 读取完工面高程。新西兰版直接使用这个高程，沿道路和路口的最终边线细分地形，在路肩外侧保留约 5 毫米防闪余量。同层路肩顺接地面，桥面和隧道按各自的净空约束处理。

[路口处理](../src/js/world/road-network/061-city.js) 保留 OSM 共用导航节点。三条同层道路在端点相接、方向和车道数匹配、宽度和夹角合理时，两条单行分支分别占用主路的一部分宽度。双向主路多出的一条中央车道在接合处留出相应宽度。过渡止于下一实际路口。并行分流中的私家车道端点跟随所接车道。两端都分岔时限制到各自半段。模型和车轮共用同一横断面。卫星图用于核对平面位置、分隔带和道路走向。宽度和车道数缺失时采用道路类型默认值。导航尚未导入 OSM 转向限制。

地标、街区店铺和校园楼群的登记、定位与验收见[惠灵顿自定义建筑制作与验收规范](wellington-buildings.md)。

普通住宅优先使用[离线测绘轮廓](./nz-map-builder.md)。旧包和测区外按原有轮廓与用途选择房型，基础建筑的 height/levels 标签仍有效。无标签时只有 CBD（x∈[-900,1300], z∈[-1400,800]，与 061 dense 同口径）维持 4 层默认，其余地区按占地与类型收敛——农舍/棚屋/谷仓 1 层（3.1 m）、中型 2 层、大跨度 3 层。统一的 12 m 默认曾把乡村谷仓全部渲染成站在牧场里的 12 米塔楼（Makara 村 33/33 座 h=12）。

### 道路房的地图范围

本页的四城高清覆盖只是惠灵顿大区的一部分。道路房还覆盖 Kāpiti Coast 和 Wairarapa 等使用全国路网的区域。城市导航、可见道路网格与[区域 NPC 交通图](./build-wellington-traffic.mjs)分别构建。NPC 行程需要核对有向道路、桥层和连续禁转，不能从画面上两条线相交就判定能转弯。换图后重新生成[途经区域分片](./build-wellington-trips.mjs)，用[手册中的全区、边界和交接样本](../reference/惠灵顿大区联机与NPC实施手册.md#trip-results)复测。

## 重新生成

在项目根目录运行。已下载源包和瓦片时，可跳过相关下载。

```sh
mkdir -p .map-cache/wellington/dem
curl -fL https://download.geofabrik.de/australia-oceania/new-zealand-latest.osm.pbf -o .map-cache/wellington/new-zealand-latest.osm.pbf
osmium extract --bbox 174.55,-41.47,175.32,-40.95 --output .map-cache/wellington/wellington.osm.pbf --output-format pbf --overwrite .map-cache/wellington/new-zealand-latest.osm.pbf

python3 -m venv .map-cache/venv
.map-cache/venv/bin/python -m pip install osmium pyproj 'shapely>=2' rasterio numpy scipy
.map-cache/venv/bin/python tools/import-wellington-terrain.py
.map-cache/venv/bin/python tools/import-wellington-terrain-fine.py
.map-cache/venv/bin/python tools/import-wellington.py .map-cache/wellington/wellington.osm.pbf
.map-cache/venv/bin/python tools/import-wellington.py .map-cache/wellington/wellington.osm.pbf --districts-only
npm run build
node harness/wellington-seams.js
```

地形脚本先下载并缓存地面瓦片。道路导入器按需下载桥面 DSM，发现缺失地面样本就中止导入。道路导入的 `--cache` 指向包含 `dem/` 和 `dsm/` 的目录，地形导入的 `--cache` 指向 `dem/` 本身。构建和实际驾驶见[启动说明](../README.md)。

## 数据许可

地图数据 © OpenStreetMap contributors，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。署名和来源见 [OpenStreetMap 版权说明](https://www.openstreetmap.org/copyright)。

[LINZ Wellington LiDAR](https://www.linz.govt.nz/data/linz-data/linz-data-service) 1m DEM 和 DSM（Wellington City、Hutt City、Upper Hutt City 2025，Porirua 2023，区域 DEM 2013–2014），© Toitū Te Whenua Land Information New Zealand，按 [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。
