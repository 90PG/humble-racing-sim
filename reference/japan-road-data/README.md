# 日本全国道路修正数据来源与下载方法

记录日期为 2026-12-12。本文供后续按地区获取道路边界、路面高程、桥梁和立交资料时使用。

## 本地资源清单

- `plateau-national-resources.csv` 保存本次全国目录检索得到的 488 个 PLATEAU 数据集、3462 条 HTTP 资源地址，包含多个年度和不同格式。
- `road-lod3-candidates.json` 保存目录提到道路 LOD3 的 37 个市区候选，每个市区选取本次检索到的最新年度。筛选依据为目录描述，需检查实际 GML、LOD 和空间覆盖。
- `local-download-status.json` 记录本轮已完成的市区下载。带 manifest.json 的目录已通过 ZIP 内文件 CRC、长度校验，并记录 SHA-256。其他目录可能有部分文件。
- 当前共有 35 个已完成的城市/区域 manifest，所选成员记录的合计原始字节数为 8,698,382,012 字节。每个区域只抽取所需成员，不代表下载了 35 份完整 PLATEAU 城市 ZIP。
- 完整 API 响应保存在 `.map-cache/japan-road-reference/plateau-national-catalog.json`。
- 本次检索使用 `q=PLATEAU&rows=1000`，接口返回 495 条，488 条为 `plateau-` 开头的地区数据集。这是该检索条件下的快照，未来更新时应重新请求并检查分页。

## PLATEAU 城市、道路和桥梁

全国入口为 <https://www.mlit.go.jp/plateau/open-data/>。

城市目录入口为 <https://front.geospatial.jp/plateau_portal_site/>。

按网格与地物类型下载的官方说明为 <https://www.mlit.go.jp/plateau/learning/tpc02-1/>。

CityGML 配信说明为 <https://docs.plateauview.mlit.go.jp/datasets/citygml/>。

道路 LOD 规范为 <https://www.mlit.go.jp/plateaudocument02/tocD/tocD_02/交通道路モデルの_lod/>。

全国目录接口可使用以下命令。`count` 超过 `rows` 时，通过 `start` 分页获取。

```sh
curl -fL --get 'https://www.geospatial.jp/ckan/api/3/action/package_search' \
  --data-urlencode 'q=PLATEAU' --data 'rows=1000' --data 'start=0' \
  -o plateau-catalog.json
```

单个地区完整资源清单的获取示例如下。

```sh
curl -fL 'https://www.geospatial.jp/ckan/api/3/action/package_show?id=plateau-13111-ota-ku-2025' \
  -o ota-dataset.json
```

在资源 CSV 中按市区、年度查找 CityGML 下载地址。取得压缩包后提取 `udx/tran/` 道路、`udx/brid/` 桥梁，以及 `metadata/`、`codelists/`。道路 LOD3 含标高，实际覆盖可能仅为局部路段。注意源坐标系与垂直基准，应读取每个模型的 `srsName` 和元数据。

节省本地空间时，优先使用官方按网格、地物下载功能。支持 HTTP Range 的 ZIP 地址也可先读取 ZIP 中央目录，再仅下载目标文件的压缩字节。本轮已验证部分 PLATEAU 资源支持该方法，流程需校验响应码 206、解压长度和 CRC。临时批处理脚本保存在 `.map-cache/japan-road-reference/download-national-roads.py`，该脚本会批量下载 37 个候选市区，调用前应按实际需求缩小选择范围。

按道路模型提取路面高程、宽度、边界后，再生成游戏压缩数据。原始 CityGML、建筑、地形和点云的体积不能直接用于预测游戏发布体积。

本轮确认的直接下载地址，可从 CKAN 数据集页面重新核对版本后使用。

| 区域与年度 | CKAN 数据集 | CityGML ZIP |
| --- | --- | --- |
| 大田区 2025 | `plateau-13111-ota-ku-2025` | <https://assets.cms.plateau.reearth.io/assets/4d/0c7256-c7e6-40b9-ae86-5fd6d2d6bfd9/13111_ota-ku_pref_2025_citygml_1_op.zip> |
| 江东区 2025 | `plateau-13108-koto-ku-2025` | <https://assets.cms.plateau.reearth.io/assets/ae/e2fc78-4e4a-4173-9d64-b0e02a916aee/13108_koto-ku_pref_2025_citygml_1_op.zip> |
| 大阪市 2022 | `plateau-27100-osaka-shi-2022` | <https://assets.cms.plateau.reearth.io/assets/cd/ece22b-6f97-45ee-ab58-51676c60fc2f/27100_osaka-shi_city_2022_citygml_3_op.zip> |

读取单个资源的下载 URL 和格式。完整 ZIP 可能超过 1 GB，单次检查建议使用下载体量较小的 PLATEAU 官方分网格接口或本地 `RemoteZip` 抽取工具，只拿道路和桥梁相关文件。

```sh
curl -fsSL \
  'https://www.geospatial.jp/ckan/api/3/action/package_show?id=plateau-27100-osaka-shi-2022' \
  -o osaka-dataset.json
python3 - <<'PY'
import json

dataset = json.load(open("osaka-dataset.json"))["result"]
for resource in dataset["resources"]:
    print(resource.get("name"), resource.get("format"), resource.get("url"), sep="\t")
PY
```

`plateau-national-resources.csv` 是目录快照，包含 488 个 PLATEAU 数据集和 3462 条资源 URL。`road-lod3-candidates.json` 是按照目录描述筛出的 37 个道路 LOD3 候选，并非已确认的 37 个全覆盖高精度城市。实际应读取对应 GML 元数据，确认目标图幅、LOD、坐标系和垂直基准。

## 全国基础路网 OSM

日本全国及分区域入口为 <https://download.geofabrik.de/asia/japan.html>。

全国 PBF 为 <https://download.geofabrik.de/asia/japan-latest.osm.pbf>，MD5 地址是在文件地址末尾追加 `.md5`。

八个区域的真实路径模板为 `https://download.geofabrik.de/asia/japan/{region}/{region}-latest.osm.pbf`，region 分别为 `hokkaido`、`tohoku`、`kanto`、`chubu`、`kansai`、`chugoku`、`shikoku`、`kyushu`。注意区域目录在 URL 中出现两次。

```sh
region=kansai
mkdir -p .map-cache/japan
curl -fL --retry 3 -C - \
  "https://download.geofabrik.de/asia/japan/${region}/${region}-latest.osm.pbf" \
  -o ".map-cache/japan/${region}-latest.osm.pbf"
curl -fL \
  "https://download.geofabrik.de/asia/japan/${region}/${region}-latest.osm.pbf.md5" \
  -o ".map-cache/japan/${region}-latest.osm.pbf.md5"
actual=$(md5 -q ".map-cache/japan/${region}-latest.osm.pbf")
expected=$(awk '{print $1}' ".map-cache/japan/${region}-latest.osm.pbf.md5")
[ "$actual" = "$expected" ] || { echo "MD5 校验失败"; exit 1; }
echo "MD5 校验通过：$region"
```

本项目八区域原始包已位于 `.map-cache/japan/`。导入工具为 `tools/import-japan.py`，都道府县注册表为 `tools/japan-prefectures.json`。OSM 提供道路拓扑、方向和桥隧标签，实测桥面高度需额外匹配。许可和署名见 <https://www.openstreetmap.org/copyright>。

## 国土地理院道路边缘与高程

下载服务为 <https://service.gsi.go.jp/kiban/>，帮助为 <https://service.gsi.go.jp/kiban/app/help/>。

注册并登录后，在基本项目中选择「道路縁」等数据，按地区下载。在数值标高模型中查看所需区域可用的 1 米、5 米、10 米产品。高精度产品覆盖因地区而异。读取具体下载数据的坐标参考系和高程基准，服务更新后可能与旧数据不同。

全国瓦片规格和覆盖说明为 <https://maps.gsi.go.jp/development/ichiran.html>。

国土地理院航空照片使用全国最新照片（シームレス空中写真），可直接按 XYZ 地址读取单张图像。

```text
https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg
```

高程 TXT 模板为 `https://cyberjapandata.gsi.go.jp/xyz/dem/{z}/{x}/{y}.txt`。PNG 产品模板如下。

```text
https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png
https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/{z}/{x}/{y}.png
https://cyberjapandata.gsi.go.jp/xyz/dem5b_png/{z}/{x}/{y}.png
https://cyberjapandata.gsi.go.jp/xyz/dem5c_png/{z}/{x}/{y}.png
https://cyberjapandata.gsi.go.jp/xyz/dem1a_png/{z}/{x}/{y}.png
```

应按官方说明使用各产品支持的缩放级别和编码。先查看覆盖，再按目标区域请求 XYZ 瓦片。HTTP 404 表示该瓦片无可用资源，需结合覆盖、海陆范围和其他产品判断。DEM 用于地面高程，高架桥面需三维道路或点云补充。

本项目已有 `.map-cache/dem-gsi-nation/`，本次盘点包含 7434 张 TXT 瓦片及 7627 个历史 404 标记，约 3 GB，实际陆地覆盖尚未逐区审计。`tools/japan-terrain-dense.py` 包含按需下载实现。运行该脚本会同时修改地图包，应在准备重建地图时使用。

国土地理院使用条件为 <https://www.gsi.go.jp/LAW/2930-index.html>。

## 地方点云与全国检索

全国开放地理数据检索入口为 <https://www.geospatial.jp/ckan/>。按都道府县、市区町村及「点群」「航空レーザ」「道路台帳」检索。地方点云的覆盖、采集年度、坐标系、分类和许可需要逐项核查。

API 检索模板如下，可将关键词替换为目标县名、点群或道路台账。结果超过单页时使用 `start` 分页。

```sh
curl -fL --get 'https://www.geospatial.jp/ckan/api/3/action/package_search' \
  --data-urlencode 'q=点群' --data 'rows=100' --data 'start=0' \
  -o pointcloud-catalog.json
```

国土地理院点云发布说明为 <https://www.gsi.go.jp/gazochosa/tengun.html>，获取方式和费用以页面最新说明为准。

东京都点云查看器为 <https://3dview.tokyo-digitaltwin.metro.tokyo.lg.jp/>。选择「データを追加 → 点群データ → LP点群ダウンロード」，按区域和图幅下载。

区部点云目录为 <https://www.geospatial.jp/ckan/dataset/tokyopc-23ku-2024>。完整元数据已保存于 `.map-cache/japan-road-reference/tokyopc-23ku-2024.json`。

其点云下载索引矢量瓦片模板为 `https://gic-tokyo.s3.ap-northeast-1.amazonaws.com/2024/dig/Vectortile/23ku/lp/{z}/{x}/{y}.pbf`。解析每个多边形的 `MESH_NO`、`URL` 属性，选择与目标道路相交的图幅，再下载 URL 指向的 ZIP。本次使用 z14 索引已定位截图图幅 `09LD4983`，并下载邻幅 `09LD4993`。

临海隧道另一张截图位于 35.593332°N、139.796780°E。该点落在大田区道路网格 `53393613` 的一个 LOD1 道路面内。这份网格的道路 GML 只有 LOD1，本地大田区 CityGML 包未找到 `udx/tun/` 隧道模型。此前两幅点云的最近边界距此约 525 米。按同一官方索引定位后，已单独取得 [09LD5901 点云](https://gic-tokyo.s3.ap-northeast-1.amazonaws.com/2024/dig/lp/09LD5901.zip)，并通过 ZIP 校验。截图点周围水平半径 2 米内有 635 个回波，高程第 10 和第 90 百分位各为 −6.11 米和 5.83 米。多层回波需按连续表面区分后才能用作路面标高。随后按各条东侧引道的中心线，每隔 20 米从半径约 1 米的邻域提取低层连续路面，作为游戏内引道纵坡控制点。东侧洞门约 −6.1 米，主线洞外 40 米处约 −4.5 米。洞内和西侧引道仍采用估算。两端洞门位置另与国土地理院 seamlessphoto 航拍核对。

点云许可文件为 <https://gic-tokyo.s3.ap-northeast-1.amazonaws.com/2023/dig/doc/license.pdf>，本地副本位于 `.map-cache/japan-road-reference/tokyo-pointcloud-license.pdf`。

区部完整 PDF 索引本次下载返回 HTTP 500，已通过矢量索引定位。其他都道府县需要读取各自数据集的实际 URL，东京都路径仅适用于对应数据。

已核验过的东京区部点云图幅 ZIP 直链如下。选择图幅时先查询矢量索引中的 `MESH_NO` 和 `URL`，只取覆盖目标路段的图幅。

```sh
mkdir -p .map-cache/japan-road-reference/tokyo-pointcloud
for mesh in 09LD4983 09LD4993 09LD5901; do
  curl -fL --retry 3 \
    "https://gic-tokyo.s3.ap-northeast-1.amazonaws.com/2024/dig/lp/${mesh}.zip" \
    -o ".map-cache/japan-road-reference/tokyo-pointcloud/${mesh}.zip"
done
```

## 本次空间占用与后续获取范围

前一轮大田区临时下载约 680 MB，包含整区 CityGML 和点云材料。当前筛选到的大田区 CityGML 道路、桥梁和配套文件是 199,219,971 字节，来源是同一 PLATEAU ZIP 内的所需成员抽取，大小口径不同。大阪市同样筛选抽取后的本地道路、桥梁和元数据为 312,320,003 字节；其官方 CityGML ZIP 描述约 1.4 GB。完整压缩包还包括建筑、地形、灾害风险和纹理数据。

用户要求先记录全国资源获取方法后，已停止全国批量下载。已完成的全国市区道路、桥梁及配套元数据保留于 `.map-cache/japan-road-reference/national-road-models/`。准确完成范围及字节数见 `local-download-status.json`，中断时存在的其他目录需视为未完成。

本地原始资料空间与 200 MB 游戏发布预算应分别测量。全国实测三维道路覆盖及最终压缩体积仍需要区域试验验证。

## 本地处理环境与重建命令

GIS 脚本使用项目虚拟环境运行。

```sh
python3 -m venv .map-cache/venv
.map-cache/venv/bin/pip install osmium pyproj shapely numpy rasterio requests remotezip
```

准备单一区域 PBF 后，重建东京或大阪游戏道路包和地形。

```sh
.map-cache/venv/bin/python tools/import-japan.py \
  .map-cache/japan/kanto-latest.osm.pbf --pref tokyo
.map-cache/venv/bin/python tools/japan-terrain.py --pref tokyo

.map-cache/venv/bin/python tools/import-japan.py \
  .map-cache/japan/kansai-latest.osm.pbf --pref osaka
.map-cache/venv/bin/python tools/japan-terrain.py --pref osaka
```

可复用的路网交叉初筛和当前两地估算修正表生成命令。

```sh
.map-cache/venv/bin/python tools/audit-japan-roads.py
.map-cache/venv/bin/python tools/prepare-japan-crossings.py
```

初筛不是错误列表，东京 1373 和大阪 1306 是交叉候选统计，不能直接解读为错误数。修正表根据 OSM bridge/layer 标签与游戏路网生成估算值，应继续用道路 LOD3、点云或现场影像核查。下载记录保留来源 URL、图幅/年度、CRC 或 SHA-256；数据的使用与署名遵循各提供方当前许可。

## 东京与大阪道路整体验收范围

本轮目标是把东京和大阪两份本地道路地图作为整体修正并验收，不把逐处挑错的工作交给用户。修复过程中由自动扫描生成候选、应用修复、复扫并在本地试玩复核。截图位置用于回归复现，不能代替对两地路网的扫描。

### 数据依据与可信度

- OSM 区域 PBF 用于道路连接、方向、道路类别、车道数及 `bridge`、`tunnel`、`layer` 标签。标签只表示结构关系，不能作为实测桥面标高或隧道净空。
- PLATEAU 道路和桥梁 GML 用于核对路面范围、道路宽度、结构几何及可用 LOD。每个覆盖区需要先核对 GML 的空间范围、LOD、坐标参考系和垂直基准。
- 可用的地方点云用于核对路面/桥面高程和洞口剖面。GSI DEM 用来校核地面，GSI 航空照片用来核对匝道平面走向。航空照片不能证明垂直净空。
- 报告应逐项标记实测、模型来源和估算，不得把道路层级推算值写成现场测量结果。未有高程证据的位置继续标注为待核实，不用任意单点补丁掩盖来源差异。

### 自动修复与复扫

1. 对东京和大阪分别读取本地完整道路包、全国干线包、区域 OSM PBF、可用 PLATEAU 资料和点云清单，生成跨层交叉、相同高程重叠、连接断口、分流/合流及隧道入口候选报告。
2. 对桥梁交叉按整段道路采样，而非只检查交叉中心。核对上层路面、板厚、下层路面及平滑连接段，复扫整条连接段是否在坡度回接时重新穿入下层道路。
3. 对分流和合流按 OSM 共享节点、单行方向、父路宽度/车道数与分支宽度/车道数识别。由车道截面自动分配分支中心位置，逐渐接回原始中心线。应用同高、道路数目和车道宽度守卫条件，避免把普通路口或错层交叉当作车道分叉。
4. 复核同高交叉处铺装面是否重复重叠、护栏是否穿过行车面、道路边缘和匝道是否有断缝。路面修正需与车辆碰撞、桥墩避让及护栏开口使用同一道路几何。
5. 对隧道及洞口检查道路纵断面、衬砌/顶板、碰撞边界和第三人称摄像机路径。摄像机应沿桥板和隧道三角面约束，不得穿过结构，也不能因约束失效而卡在车内。
6. 生成东京和大阪各自的审计报告，列出候选总数、自动修复数、依据、坐标、复扫结果和未能自动确认的原因。完成后再打开自动生成的回归坐标，检查截图和短距离驾驶表现。

摄像机约束由共用几何解算负责，不使用东京、大阪或某个经纬度的机位偏移。第三人称后视和环视，以及车内/引擎盖机位，都会检查候选机位到车身锚点之间的路径。解算器对已登记的桥板、隧道衬砌三角面和赛道门框做扫掠检测。隧道洞口没有封闭端面时，先按当前道路局部断面限制机位，再检查衬砌几何。

### 交付验收标准

- 两地完整地图范围都完成候选扫描，报告不只列出截图附近的节点。
- 已修复的跨层路段从一端过渡到另一端保持道路层级，不出现桥板/路面相交，碰撞和摄像机避让按整段通过自动回归。
- 已修复的同高分流/合流按车道宽度连续接续，行驶区域无重叠障碍物，护栏终止在安全位置，路面接缝没有可见断裂。
- 未完成测量核验的净空和纵坡在报告中明确列作估算或待核实，不宣称两地所有设施均已测绘验收。
- 重新构建日本站并检查发布地图体积仍满足 200 MB 预算。开发用 OSM、CityGML、DEM 和点云留在本地缓存，不因为修复把整区模型或全国原始数据塞进发布包。
- 回归检查由开发侧完成并附报告和试玩链接，不要求用户逐个地点截图确认。

本轮具体执行状态以代码、复扫日志和最终报告为准。源代码变更在完成自动扫描与本地试玩之前不标为已验收。

### 当前验证进度

- 单行分流的试验用现有游戏道路包和邻近干线执行。按共享节点、行驶方向、路宽和车道数筛选，再沿两条或三条分支每 4 米检查横向间距，直到接回原始中心线。在离线试验中，大阪有 110 处分流、东京有 194 处分流满足该规则。
- 离线结果衡量分支中心线之间的距离与路宽之差。护栏、路肩、车辆碰撞和摄像机仍需在运行中的地图里检查。大阪复测页面停在地图加载，截图点尚未通过试玩验收。
- 大阪中之岛入口属于合流，仍需验证沿主线接入的整段铺装和护栏。东京江东区桥下和临海隧道列为摄像机与隧道碰撞的回归点。
- 摄像机几何回归脚本 harness/camera-clearance.js 覆盖相距较远的两个位置、顶板、侧墙、无遮挡机位和两个朝向的隧道断面。该回归证明同一算法不依赖坐标，完整街区试玩仍须恢复后完成。
