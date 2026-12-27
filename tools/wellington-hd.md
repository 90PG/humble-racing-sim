# 新西兰站的惠灵顿高清地图

与主站「简陋赛车模拟器」同一引擎的**新西兰站**，已上线 <https://nz-satellite-59uw.zai.site>：
新西兰全国是一个连续漫游世界，Wellington 大区卡内融合惠灵顿高清覆盖层。惠灵顿 City、Porirua、Lower Hutt、Upper Hutt 使用本地细路网、LINZ 1m LiDAR 地形与 **Esri World Imagery 卫星影像**贴地（近景每地形瓦片一张
世界对齐贴片，CBD 0.22 m/px 能看清每辆车、斑马线；远景一张 11.2 km 滑动画布 ≈2.7 m/px），体块建筑
屋顶取真实影像像素对色，城区保留 12 米 LiDAR 网格。全国近景按位置补充 8 米高程。城市测区外优先使用新版有效高程，跨过覆盖边界仍可连续行驶。全国 16 区、干线、基础地形与各区赛道入口随站分发。主界面右上角有姊妹站互跳
（见 [sites.md](./sites.md)）。

> **2026-12-11 单文件形态退役**：最早的载体是 `惠灵顿卫星版.html`（89.9MB 单文件，影像 z19–z14
> 烘焙内嵌，双击离线可玩）。新西兰站上线后其内容被完全包含（同引擎同城数据，影像还升级成在线
> LINZ 正射），单文件与两份烘焙层表（`src/data/wellington-imagery.js` 62MB ·
> `wellington-imagery-web.js` 162MB）移出仓库，需要时从 git 历史取回；
> `tools/import-wellington-imagery.py`（下载 7.9k 瓦片 → 掩膜 → 编码层表）保留作重烘离线版的备用
> 管线，本地瓦片缓存在 `.map-cache/wellington/imagery/`。

## 数据层

| 层 | 精度 | 覆盖 | 来源 | 载体 |
|---|---|---|---|---|
| 路网与建筑 | 道路纵断面按最多 5 米间隔拟合 | Wellington City、Porirua、Lower Hutt、Upper Hutt | OSM 路网，LINZ 1 米 DEM 和 DSM | data/wellington-map.gz |
| 粗 DEM | 30 m | 惠灵顿高清覆盖区 | LINZ LiDAR | data/wellington-terrain.gz |
| 细 DEM | 12 m | Wellington City+Porirua+Hutt 走廊，1,868×2,493 格，0.1 m 量化 | LINZ 1m LiDAR（CC-BY 4.0） | data/wellington-terrain-fine.gz |
| 卫星影像 | 0.22–7.2 m/px | 惠灵顿城区即 LINZ 正射再分发；全国漫游地面同贴（`proj.nz` aeqd 帧） | **运行时浏览器直连 Esri** `server.arcgisonline.com`（负缓存 404 + LRU 256） | 站点零影像字节 |
| 全国路网/建筑/DEM | 普通道路 19 m、干线 29 m；惠灵顿高清覆盖区优先使用上方道路/建筑资料 | 新西兰 16 区 + 干线 + 900m DEM | OSM + Copernicus | `data/nz-*.gz` 基础包 |
| 全国近景高程 | 8 米 | 车周约 3.2 公里 | LINZ LiDAR，等高线补空 | 本地版优先读取 `data/dem8/`，ZCode 根据索引在线获取 |

## 关键实现（src/js/world/063-imagery.js）

- **在线瓦片模式**（`window.WELLINGTON_IMAGERY_LIVE` 注入：zNear/zFar/step/template）：构建只注入
  第三方模板 URL，运行时按需拉瓦片，烘焙/在线共用同一条贴片/远景管线（`IMAGERY_LIVE` 分支）。
- **贴图坐标**：游戏米（EPSG:32660 轴序，pyproj 60N 口径）→ UTM 逆变换（Krüger 级数，对照 pyproj
  校验 <1e-11）→ WebMercator 归一 (wx,wy)。地形瓦片四角各变换一次，顶点 uv 双线性存 (wx,wy)，
  采样窗口用 `texture.offset/repeat` 表达——贴片内容与几何解耦，跨瓦片/换层无缝。
- **近景贴片**：`buildTile`（212）城市分支换 `MeshStandardMaterial({map})` 材质；源瓦片解码走 LRU
  （`createImageBitmap`，上限 256 张），没解码到位先画地形底色，`imageryPump()`（挂在
  `updateStreamProps`）每帧补画 2 张。
- **远景底图**：`buildStreamBackdrop`（232）城市分支换成 4096² 滑动画布材质；`refreshCityBackdrop`
  挪窗（460 m 节奏）时自拷贝平移+补底色+按距离排序补画新入窗瓦片；掩膜外画地形底色+噪点——不改任何 shader。
- **屋顶对色**：`buildCityBlocks`（061）逐楼采样影像像素（近景贴片优先、退回远景画布），体块颜色与照片屋顶一致。
- **全国覆盖层**：`CITY_API.wellington.nationOverlay` 声明 nz Wellington 分区、UTM 原点和区域投影；061-japan 将覆盖资料转到全国 AEQD 坐标，按行政边界裁掉重叠道路并焊接边界节点，地形沿覆盖边界混合。后续高清城市沿用相同配置入口。
- **门面**：全部钩子走 `window.IMAGERY`——主站/日本站构建 063 在场但无 `WELLINGTON_IMAGERY_LIVE`
  注入 → `IMAGERY.ok` false → 全部 no-op。

## 道路与地形

[导入说明](./wellington-map.md) 记录 OSM 路网与 LINZ 地形、桥面高程的匹配方式。游戏加载 NZVD2016 绝对高程并按道路横断面生成路面与车轮接触三角形。高清覆盖区外接回全国道路数据，交界处沿道路衔接两套高程。

同层路口根据共享节点、行驶方向、切线和路宽确定连接关系。三至五条道路接入、测绘高程一致时，算法尝试共用一块沥青和弧形路肩。若路面翻转、坡度过大、路缘侵入车道或遇到下一个路口，则保留原道路横断面。上下层道路和隧道单独处理。卫星图用于核对走向，高程来自激光雷达和桥下净空约束。

分流和合流按车道数分配共同横断面。新增出口车道需要足够长的平缓直路，途中接入的短车道随连接点对齐。Hutt Road、Aotea Quay、Mākara Road、Tinakori Road 和 Karori 隧道都列入浏览器试驾回归。路段编号仅作为测试定位依据。

## 本地构建与验证

```sh
npm run build
node build.js --check
node harness/nz-road-coordinates.js
node harness/wellington-seams.js
.map-cache/venv/bin/python tests/nz-survey.py
WEB_SITE=japan node build.js --web .local-japan-web
python3 tests/web-maps.py .local-japan-web .zcode-site/stage-wellington
npm run preview
```

[本地 Hutt Road](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.262632,174.786638) 会加载指定位置附近的路网和在线影像。`npm run build` 使用当前工作目录和本机完整地图。`npm run build:zcode` 默认读取 Git HEAD，单独生成 `.zcode-site/stage-wellington-zcode/` 和同名 ZIP。在线高程、断网回退及测试见[新西兰地图](./nz-map.md#本地地图和-zcode-部署包)，发布流程见[站点说明](./sites.md)。

**道路房与画面**　部署版另有[同源中继和行程分片](./sites.md#nz-road-runtime)。地图细节按本机镜头加载，房主还要为所有玩家附近的车辆准备物理道路和碰撞数据。镜头转开、影像下载失败或离开四城高清范围都不能单独作为删除行程的依据。参见[常驻版接管规则](../reference/惠灵顿大区联机与NPC实施手册.md#resident-results)和[按需版实测](../reference/惠灵顿大区联机与NPC实施手册.md#trip-results)。

新西兰站注入 `window.WELLINGTON_HD`。020-default-stages.js 先过滤静态赛段，再由
061-japan.js 按全国索引和已安装分区包登记入口。主菜单「新西兰全国」的 16 张区域卡用于选择
同一张全国地图里的出发位置。全国地图中的 7 条真实赛道可导航，驶入主环即可进入比赛，
暂停或完赛可回到全国地图。

## 影像源备选（重烘/换源）

`tools/import-wellington-imagery.py` 的 `BUCKET` 换成 LINZ Basemaps
（`https://basemaps.linz.govt.nz/v1/tiles/aerial/WebMercatorQuad/{z}/{x}/{y}.webp?api=<KEY>`，免费注册
key），原生 7.5–10 cm 影像可烘 z20——编码器已按 WebP 兼容（fmt=1），换源只影响下载环节。
掩膜预览：`.map-cache/wellington/imagery/mask-overview.png`；细 DEM 重生成：
`.map-cache/venv/bin/python tools/import-wellington-terrain-fine.py`（复用主站已下载的 LiDAR 瓦片）。

## 自定义建筑

新增或复核建筑见[惠灵顿自定义建筑制作与验收规范](wellington-buildings.md)。运行 `node harness/wellington-buildings.mjs --list` 可查当前登记名称、坐标和替换中心。下节保留早期版本的变更记录。

## 手作地标与 SH 路牌（2026-12-13）

- **惠灵顿手作地标 8→21**（062-wellington-landmarks.js）：新增旧政府大楼、圣保罗主教座堂、旧圣保罗教堂、
  国家战争纪念馆钟塔、Basin Reserve 板球场、Embassy 剧院、圣詹姆斯剧场、总督府、Hunter 大楼、
  惠灵顿机场航站楼、Pātaka（Porirua）、Petone 移民博物馆、惠灵顿缆车顶站。坐标/尺寸/朝向取自
  OSM 轮廓实测（tools/find-nz-landmarks.py：way 轮廓最小外接矩形 → 双帧坐标，yaw=−长轴方位角）；
  自动建筑按条目 rx/rz 就近避让（buildCityBlocks 现有口径）。
- **全国世界地标（062-nz-landmarks.js）**：`NZ_EXTRA_LANDMARKS` 17 条（天空塔、海港大桥、奥克兰战争
  纪念博物馆、基督城/纸板大教堂、但尼丁火车站等 + 公路巨型地标物 L&P 瓶/Ohakune 胡萝卜/
  Ōtorohanga 几维鸟/Te Puke 猕猴桃/Kaikoura 龙虾/Rakaia 三文鱼/Turangi 鳟鱼/Tirau 羊狗楼/Tui 瓶/
  雷因加角灯塔），nation 帧坐标同上工具实测；commit 时追加进 `N.api.landmarks` → 自动进大地图/导航。
  包 POI 同名（Eden Park/Larnach Castle/Dunedin 站）由 `NZ_MODEL_BUILDERS` 名字分派替代通用盒塔，
  commit 去重防双份网格。`NATIONS.nz.landmarkModel` 走 `nzLandmarkModel` 分派，日本世界不受影响。
- **State Highway 路牌（065-nz-highway.js）**：窗口每次 commit 按弧长每 2.2km 在行进方向左侧路肩
  立一面 NZ 国道牌（白盾黑字 Canvas 纹理按号缓存，212-stream-tile 瓦片构建时按 bbox 过滤建
  杆+牌 InstancedMesh）。**坑**：包 label 只存 name——北岸高速等城市干线 name 不含 SH 号，ref 在
  OSM 是独立标签；`tools/gen-nz-sh-refs.py` 扫 PBF 产出 `src/data/nz-sh-refs.js`（way id→SH 号，
  19,347 way/81 路线，76KB）运行时兜底。**坑 2**：InstancedMesh 几何在原点，three r180 视锥剔除按
  原点包围球会把整批牌剔没——杆/牌都要 `frustumCulled=false`。
- **NZ 路侧家具（同模块）**：SH 干线每 2.6km 一面限速牌（城区 50/乡野 100 按瓦片建筑密度）；
  rank≤1 急弯（40m 转向 ≥18°）外侧黄底黑箭头线形诱导标 + 波形护拦（7 桩 29m 杆）；乡野瓦片
  （建筑 <12 栋）rank≥3 道路两侧农庄栅栏（风化木/熏黑木桩+横杆）与单侧电力杆+跨线。家具合并成
  单位柱/单位盒两枚 InstancedMesh（逐实例 setColorAt 调色）。
- **NZ 住宅双色（061-city buildCityBlocks）**：`track.nation==='nz'` 时屋顶单出一片薄板 slab
  （影像取样压暗往钢灰收；无影像走 NZ 波纹钢调色板），墙走 weatherboard 米白/灰调色板——
  墙顶双色是新西兰住宅的识别色；北京/日本城市路径不变。
- **几何生命周期坑**：牌面几何必须 `asset()` 共享（每瓦片新建的几何会被瓦片清理干掉，整批不渲染）；
  平面 PlaneGeometry 在该管线里同样不渲染——牌面用薄盒（自带厚度/背面）。
- **杆件压路三连修（2026-12-13 巡检）**：①杆件 yaw 约定 90° 偏——盒长轴沿 (dx,dz) 必须
  `yaw=atan2(-dz,dx)`（`nzBarYaw`），实测 `atan2(dx,dz)` 把栅栏横杆/护栏 29m 横杆/电力跨线/横担
  全部转成横躺路面；②家具弃置层 `onRoadSurface`：牌/桩/杆/护栏落点进任何路面（含 .6m 余量）就弃——
  小路肩点被相交/并行宽路吞进（Buckle/Cable St 干线路中央实测 d=0.2m）；③护栏弃直线弦改沿样点
  弧线 4.2m 一桩（弦端在弯道上斜插进邻路，Paterson/Dufferin 实测）；④乡野门控改 3×3 邻域建筑
  总数 <30 且栅栏只上 rank 3-5（纪念公园瓦片 <12 栋被当牧场、公园步道 rank 8 长满栅栏）。
  渲染实例审计：修前 1607 实例 12 压路 → 修后 0 压路。
- **影像补画泵两修**：①900-boot 帧循环无条件 pump（原来挂在 updateProps 里，暂停态整体停摆，
  贴片全停空白底色——Willis St 实测 280 任务积压）；②063 积压 >60 时吞吐 2→8/帧；③负缓存只收
  404/403，429 限流/5xx 改 15s 退避重试（原口径任何非 200 一票拉黑，连续传送触发限流后整片城区
  永久空白）。
- **NZ 跳过土地利用 face 层（061-japan buildSkin）**：包装里的 OSM landuse 面（商业 #a8a49a/
  住宅/林地…单色 draped 面）叠在全量卫星影像上是大片假色平板（Te Aro 商业面实测整坡米色）。
  NZ 跳过 `k==='face'`，水面/铁路面保留；日本世界不受影响。
- [奥克兰海港大桥](http://127.0.0.1:8137/?stage=nz-auckland&drive=manual&fps=0&fast=1&autostart=1&at=-36.830090,174.745852) 的钢桁架随路网窗口重建。中央四车道在两侧桁架之间，外侧各有两车道。水中六个桥墩的位置取自 OSM 的 LINZ 海图记录。杆件断面和梁下结构为近似模型。桥模只读取已拟合的道路高程。

## 与主站的关系

- 引擎共享：卫星版勾出的引擎改动（212/232/061 钩子、细 DEM 分支、boot/bigmap 两处
  `window.WELLINGTON_HD` 分支）主站构建同样带上，但主站无 `WELLINGTON_IMAGERY_LIVE` 注入 →
  `window.IMAGERY` no-op。
- 主站数据（北京/日本 47 県）不在新西兰站里；北京注册在 `061-beijing.js`（本站 HD_EXCLUDE 剔除）。惠灵顿高清层保留在全国分区同一 track 中。
- 菜单里「北京全市」在本站因 `CITY_API.beijing` 缺席自动隐藏（stageAvailable 门控）。

## 许可

- 影像 © Esri, Maxar, Earthstar Geographics and the GIS User Community；Wellington 城区源影像为 LINZ
  正射影像（CC-BY 4.0）再分发（在线瓦片按 Esri 服务条款消费，UI 挂 Esri/Maxar 署名链接）。
- 地形与桥面采用 LINZ Wellington LiDAR 1m DEM 和 DSM（Wellington City、Hutt City、Upper Hutt City 2025，Porirua 2023，2013–2014 区域 DEM 补缺），© Toitū Te Whenua Land Information New Zealand，CC-BY 4.0。
- 路网/建筑：© OpenStreetMap contributors，ODbL 1.0。
