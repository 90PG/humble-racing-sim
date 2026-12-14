# 东京全市地图

地图默认取 [OSM 東京都行政边界](https://www.openstreetmap.org/relation/1543125)，从 Geofabrik 的[关东 OSM 提取包](https://download.geofabrik.de/asia/japan/kanto/)导入机动车道路和建筑轮廓。当前版本使用 `kanto-latest.osm.pbf`，MD5 为 `1bce9e04a97dcf1340ab11f74af9be5e`。源包和高程瓦片保存在被 Git 忽略的 `.map-cache/`。

范围是東京都本土（23 特別区 + 多摩市町村），伊豆诸岛与小笠原诸岛按本土窗口（经纬 138.90–140.10 / 35.30–36.15）排除。游戏以米为单位加载路网（UTM 54N，原点東京駅），车辆附近的道路、建筑和地形按块加载。大地图低倍显示行政边界和主要道路，高倍显示街道与匝道。驾驶界面的区名根据同一份数据里的 53 个市区町村多边形判断（23 区 + 26 市 + 瑞穂町・日之出町・奥多摩町 + 檜原村）。

与北京的数据来源差异、备选口径与编码压缩分析见 [city-map-data.md](./city-map-data.md)。

全市高程由 [国土地理院「地理院タイル」dem 合成瓦片](https://maps.gsi.go.jp/development/ichiran.html)（5m/10m 数値標高モデル混成，航空激光实测，TPM 標高）重采样到 **60 米**网格（1667×992）：z13 像元 ≈15.5 m 对 60 m 目标格已是 4× 过密；瓦片值带数据源前缀字母（e=航空レーザー 5m 等），海面无瓦片（404）由邻域扩散 + 按 0 m 填洞。实测平均绝对误差 56.8→33.8 m（对比旧 Copernicus GLO-90 180 m 格）：雲取山 1980/2017 m、御岳山 819/929 m、大岳山 1227/1267 m（收格削顶量级）。`--copernicus` 保留 GLO-90 旧路径（90 m 点距，全球一致）。奥多摩山地路面随地形变化，桥隧层高、部分车道数和宽度依据 OSM 标签估算。**桥高按跨度定**（三城统一规则，详见 wellington-map.md）：跨度 <12 m 的桥直接铺装过河，12 m 以上取 min(6.5, span×0.12) 再乘 layer；首都高等 ≥55 m 真高架封顶不变。隧道的下坡从入口向地下延伸，地面街道保持原有地形标高。导航使用共享节点和单行方向（首都高的匝道因此是真实的单向上/下），暂未导入 OSM 转向限制关系。東京タワー、東京スカイツリー、東京駅丸ノ内駅舎、国会議事堂、レインボーブリッジ、浅草寺、明治神宮大鳥居使用单独制作的外观模型，其余建筑使用 OSM 轮廓生成简化方块：有 height/levels 标签按标签；无标签时只有山手线内侧（x∈[-6500,1500], z∈[-7500,7500]，与 061 dense 同口径）维持 4 层默认，其余按占地与类型收敛——下町小屋 1 层（3.1 m）、中型 2 层、大跨度 3 层（三城统一规则）。

## 重新生成

在项目根目录运行。已下载源包和瓦片时，可跳过相关下载。

```sh
mkdir -p .map-cache/dem-gsi
curl -fL https://download.geofabrik.de/asia/japan/kanto/kanto-latest.osm.pbf -o .map-cache/kanto-latest.osm.pbf
curl -fL https://download.geofabrik.de/asia/japan/kanto/kanto-latest.osm.pbf.md5 -o .map-cache/kanto-latest.osm.pbf.md5
cd .map-cache && md5 -q kanto-latest.osm.pbf && cat kanto-latest.osm.pbf.md5 && cd ..

python3 -m venv .map-cache/venv
.map-cache/venv/bin/python -m pip install osmium pyproj shapely rasterio
.map-cache/venv/bin/python tools/import-tokyo.py .map-cache/kanto-latest.osm.pbf
.map-cache/venv/bin/python tools/import-tokyo.py .map-cache/kanto-latest.osm.pbf --districts-only
.map-cache/venv/bin/python tools/import-tokyo-terrain.py .map-cache/dem-gsi   # 地理院 dem z13 瓦片按需自动下载（~390 张，缓存后可重跑）
node build.js
```

`--boundary boundary.geojson` 可指定其他范围（如只做 23 区）；边界文件使用 WGS84 经纬度，支持 Polygon、MultiPolygon 或包含其中之一的 Feature。地形脚本从 `src/data/tokyo.js` 读取 TOKYO_BOUNDS 自动推网格窗口与所需瓦片，两个导入脚本均支持 `--output`。游戏使用浏览器内置的 Gzip 解压，单文件打开后可离线游玩。

## 数据许可

地图数据 © OpenStreetMap contributors，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1.0/) 提供。署名和来源见 [OpenStreetMap 版权说明](https://www.openstreetmap.org/copyright)。

地形：国土地理院「数値標高モデル」（地理院タイル dem 合成瓦片），出典：国土地理院（[利用規約](https://www.gsi.go.jp/HEADER/Copyright.html) 允许加工使用并明示出典；大地图署名区已按城市显示 GSI 出典链接，061-city terrainCredit）。`--copernicus` 旧路径的出典：Produced using Copernicus WorldDEM™-90 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved. [许可及署名](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)。
