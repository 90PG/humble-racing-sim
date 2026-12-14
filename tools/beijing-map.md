# 北京全市地图

地图默认取 [OSM 北京市行政边界](https://www.openstreetmap.org/relation/912940)，从 Geofabrik 的 [北京全市 OSM 提取包](https://download.geofabrik.de/asia/china/beijing/)导入机动车道路和建筑轮廓。当前版本使用 `beijing-261208.osm.pbf`，MD5 为 `e1e16795ef3cab5e54f104d14b7ced4e`。全市源包和高程瓦片保存在被 Git 忽略的 `.map-cache/`。

与东京/惠灵顿的数据来源差异、备选口径与编码压缩分析见 [city-map-data.md](./city-map-data.md)。

游戏以米为单位加载路网，车辆附近的道路、建筑和地形按块加载。大地图低倍显示行政边界和主要道路，高倍显示街道与匝道。小地图跟随车辆，可用滚轮和加减按钮缩放。驾驶界面的区名根据同一份数据里的 16 个行政区多边形判断。二环至六环的主线护栏按 OSM 环路关系生成，在同层出入口留出通行空间。

全市高程由 [Copernicus DEM GLO-30](https://spacedata.copernicus.eu/)（30 m 点距，AWS 公开桶 `copernicus-dem-30m` 免注册直读，对象键名前缀 `Copernicus_DSM_COG_10_`）重采样到 **90 米**网格（2122×2122，窗口与旧 180 m 格一致）——90 m 是体量/收益平衡点：60 m 格的地形载荷会把网页版地形包顶到 ~16 MB。实测平均绝对误差 46.8→34.5 m（对比旧 GLO-90 180 m 格）：东灵山 2266/2303 m、大海坨 2179/2241 m、百花山 2008/2049 m（收格削顶量级），全局最高点正确落在东灵山。山地路面随地形变化，桥隧层高、部分车道数和宽度依据 OSM 标签估算。**桥高按跨度定**（三城统一规则，详见 wellington-map.md）：跨度 <12 m 的桥直接铺装过河，12 m 以上取 min(6.5, span×0.12) 再乘 layer——北京护城河/通惠河的短桥不再被飞成 6.5 m 高架，立交区 ≥55 m 真匝道桥封顶不变。隧道的下坡从入口向地下延伸，地面街道保持原有地形标高。导航使用共享节点和单行方向，暂未导入 OSM 转向限制关系。

四环内的天安门、国家大剧院、祈年殿、中国尊和央视总部使用单独制作的外部模型。其余建筑使用 OSM 轮廓生成简化方块：有 height/levels 标签按标签；无标签时只有密集城区（x∈[-12100,7900], z∈[-9500,9500]，与 061 dense 同口径）维持 4 层默认，其余按占地与类型收敛——平房/院落 1 层（3.1 m）、中型 2 层、大跨度 3 层（三城统一规则）。量级和外形参考 [天安门等北京地标](https://www.visitbeijing.com.cn/article/4JWBOmIkFJ1) · [国家大剧院](https://zjw.beijing.gov.cn/bjjs/kjcxytg/jzyxjsyysfgc/ysgs/743807752/index.shtml) · [祈年殿](https://gygl.beijing.gov.cn/whgy/whgy_wsgc/201912/t20191206_885633.html) · [中国尊](https://www.kpf.com/project/citic-tower-china-zun) · [央视总部](https://www.oma.com/projects/cctv-headquarters)。

## 全市道路高程

全市道路标高由 [beijing_road_profiles.py](./beijing_road_profiles.py) 在导入期统一推算，数据里直接存米制标高（`roadElevation: "datum"`），构建路面时不再叠加地形。规则按层建立纵断面：桥高沿用按跨度定的统一规则（<12 m 直接铺装，≥12 m 取 min(6.5, span×0.12) 乘 layer），立交交叉处约束 ≥6 米净空（路面到路面，含游戏桥板）；同层并线按铺装重叠宽度提前在主线上预留接坡段；坡度主线 6.6%、匝道 8.3%、其他道路 10%，地形更陡时跟随地形（主线不超过 14%）；求出的解沿路网做竖向松弛，交叉与并线控制点转成连续坡度包络，避免个别立交把相邻路段拉成陡坎。OSM 分段节点全部保留，线性插值误差超过 8 厘米才插入加密点。

按游戏路面采样，二至六环 2,061 条主线线段中局部坡度超过 15% 的条数由 743 降到 0，环路最大坡度由 35.9% 降到 14.0%（出现在山地跟随地形路段）。11,931 处层间交叉里 580 处（4.9%）净空低于目标：这些立交的源数据几何自相矛盾，按保留可行坡度处理并在导入日志计数；工程纵断面或实测点到位后可在同一流程里替换这些控制点。[市交通委的桥梁检测清单](https://jtw.beijing.gov.cn/xxgk/ztbxx/202501/P020250122452474621252.pdf#page=174)可核对桥长、桥宽和结构型式。

国贸桥不再有逐线段特殊逻辑，作为这套规则的回归样本保留在 verify.js（并线区铺装高差 ≤0.15 米、东三环跨线桥净空 ≥5.75 米）。统一规则下东三环北侧两幅主线峰值坡度 35.9%→6.6%，四条层间匝道 33.7%→8.2%；并入口（x=5284、z=241 一带）已在 Chrome 实机双向验证。

## 重新生成

在项目根目录运行。已下载源包和瓦片时，可跳过相关下载。

```sh
mkdir -p .map-cache/dem30
curl -fL https://download.geofabrik.de/asia/china/beijing-261208.osm.pbf -o .map-cache/beijing-261208.osm.pbf

for lat in 39 40 41; do
  for lon in 115 116 117; do
    tile="Copernicus_DSM_COG_10_N${lat}_00_E${lon}_00_DEM"   # GLO-30 键名前缀是 DSM_COG_10
    curl -fL "https://copernicus-dem-30m.s3.amazonaws.com/${tile}/${tile}.tif" -o ".map-cache/dem30/${tile}.tif"
  done
done

python3 -m venv .map-cache/venv
.map-cache/venv/bin/python -m pip install osmium pyproj shapely rasterio numpy scipy
.map-cache/venv/bin/python tools/import-beijing.py .map-cache/beijing-261208.osm.pbf
.map-cache/venv/bin/python tools/import-beijing.py .map-cache/beijing-261208.osm.pbf --districts-only
.map-cache/venv/bin/python tools/import-beijing.py .map-cache/beijing-261208.osm.pbf --ring-roads-only
.map-cache/venv/bin/python tools/import-beijing-terrain.py .map-cache/dem30
node build.js
```

`--fourth-ring` 可恢复四环边界，`--boundary boundary.geojson` 可指定其他范围。边界文件使用 WGS84 经纬度，支持 Polygon、MultiPolygon 或包含其中之一的 Feature。两个导入脚本均支持 `--output`。游戏使用浏览器内置的 Gzip 解压，单文件打开后可离线游玩。

## 数据许可

地图数据 © OpenStreetMap contributors，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。署名和来源见 [OpenStreetMap 版权说明](https://www.openstreetmap.org/copyright)。

Terrain: Copernicus DEM GLO-30，© European Union / ESA / Copernicus programme。Produced using Copernicus WorldDEM™ © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH provided under COPERNICUS by the European Union and ESA. All rights reserved. 依法或受托负责 Copernicus 项目的组织对 Copernicus WorldDEM™ 的使用不承担责任。[许可及署名](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)；大地图署名区按城市显示（061-city terrainCredit）
