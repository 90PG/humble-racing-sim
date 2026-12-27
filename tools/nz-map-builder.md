# NZ Map Builder · 新西兰游戏地图生成器

生成游戏使用的 `maps/` 数据和可分发的全国地图 ZIP。街道设施与铁路来自全国 OSM，路宽、标线、住宅、绿化和步道按测区增量生成。程序使用几何运算、图像处理和统计拟合，不需要模型、密钥或识别服务。覆盖情况和计划见[路线图](nz-map-roadmap.md)。

## 按坐标更新局部地形

在项目根目录运行下面的命令即可单独处理一个问题点。示例坐标是 Mangarere Road 弯心。首次启用新版加载器时先构建网页，之后可以直接同步区块。

```sh
node tools/nz-fine-terrain.mjs --around -39.849238 175.812339
npm run build
.map-cache/nz-survey-build/bin/python tools/nz_map.py inspect --around -39.849238 175.812339
.map-cache/nz-survey-build/bin/python tools/nz_map.py terrain --around -39.849238 175.812339 --publish .zcode-site/stage-wellington
```

- 默认只取该点所在的 512 米区块。加 `--radius 300` 可以覆盖跨界路段。每块另带 32 米边缘数据，用于衔接相邻块和原有地形。
- 生成器按现有 LINZ 索引读取原生 1 米 DEM，使用项目的投影和本地缓存，按 0.1 米量化。缺测区域回退到原有地形。加 `--offline --check` 可以从缓存核对区块和发布版本。
- `maps/nz-fine-4598-3745.gz` 是上述弯道所在区块，格式为 NZF1。普通网页构建和地图 ZIP 会自动收录已安装的区块。`--publish` 仅写入选定文件和网页里的版本清单，重新载入游戏即可使用。整套路网和其他地形块不需要重新生成。
- 用 `inspect --around 纬度 经度` 查询实际安装的区块。`fineTerrain` 包括文件名、校验值和最近栅格点的裸地高度。
- 1 米表示输入栅格间隔。沟谷里有路时，地面和路面可能相差十几米。游戏按道路里程寻找陡降、陡升两侧的支撑点，约束未实测路段的纵坡，保留路口、桥隧和实测控制点。路面高程属于估算值。修改道路拓扑仍需更新路网数据。

## 选择操作

**更新全国地图并构建本地站**　从游戏源码根目录运行 `tools/nz-build-all.sh --strict`。需要 Node.js 22.13 以上、项目的 npm 依赖和 Python 3.11。脚本会准备测绘环境。日常更新会重新核对已安装和缓存的测区。需要扩展测绘时使用 `tools/nz-build-all.sh --strict --expand 8`，无需手动挑路段。

**只更新地图**　使用 `.map-cache/nz-survey-build/bin/python tools/nz_map.py update --strict`。Mac 工具菜单 15 在选定的项目根目录执行 `update`，使用默认选项。严格验收和额外扩展需要使用命令行。直接运行生成器或使用菜单后，用 `npm run build` 更新本地网页。

| 全国更新选项 | 作用 |
| --- | --- |
| `update` | 核对 Geofabrik 全国源和 LINZ 目录，按同一快照生成路网、海岸线、地址、SH 编号、设施及轨道。检查全国道路地形，增量处理已安装和缓存中的精测图块，抽查各区主路和桥面 |
| `update --expand 8` | 在上述范围外再选最多 8 个尚未处理的图块。按影像区域轮选，每轮从已精测较少的区域开始，区内优先主干道、桥面和高分辨率影像 |
| `update --offline --strict` | 使用本地 PBF、目录、地形及测绘缓存复核。缺少必要输入会报错。严格模式在主路疑点复查超限、同节点高差超限或有漏检时停止。桥面坡度单独列出供复核 |
| `terrain` | 更新道路高程、实测剖面、主路疑点和全国桥面复查报告。菜单 13 对应此操作 |
| `build --spot-check` | 按当前 OSM 选取每个大区首府附近主路及有条件的桥面。相同图块合并。菜单 14 对应此操作 |
| `build --installed maps` | 用现有安装包的图块清单重新测量，可用于迁移测绘数据库 |

全国更新首次运行需要下载数 GiB 的高程和航拍资料，并在 `.map-cache/nz-base/` 暂存区包。联网时指定 `--source` 可固定本地 OSM 快照。`--region` 强制重建所选大区，若全国源或导入算法发生变化，会一起更新其他区以保持一致。

1.5 起，航拍精测默认一次只处理一个 480 × 720 米核心图块。先复用已校验的原图和裁片，所需新栅格放在当前图块的临时目录。一个图块可能跨越多幅航拍、裸地高程和地表高程。派生成果写入 SQLite 并回读校验，提交后随即清理临时目录，再处理下一块。遇到读写异常会回滚当前块并清理临时目录，已成功的图块可在下次复用。原有缓存、手动提供的文件、地图包和归档保留。

下载量与峰值占用不同。全国高程概览、道路索引、区域暂存包、精测成果、网站和 ZIP 各占独立空间。`plan` 按所选留存方式估算下载量。首次远程窗口读取中断时，生成器用同一版本的文件按需重读。每次最多请求 1 MiB，核对 ETag、文件长度和字节范围。分段传输中断后从已接收的完整数据块末尾续传。无法确认版本或分段重试仍失败时下载整幅并核验 SHA-256，实际流量可能超过估算。强制终止进程或断电可能留下未清理的 `raw-*` 目录。

### 下载超时与按原清单续跑

**看进度时先区分文件和测区。** 日志中的 `183.0 / 200.4 MiB` 只表示当前文件的下载进度。一块测区可能需要多幅原图。看到本块临时栅格清理和路宽、标线统计后，再用 `status` 的 `tiles` 核对已入库总数。需要观察正在运行的批次时，可在项目根目录只读查询成果库。

```sh
sqlite3 -readonly .map-cache/nz-survey/survey.sqlite 'SELECT count(*) FROM tiles;'
```

**更新生成器后，已启动的进程仍执行旧代码。** 从提交 `84c2aa5` 起，GDAL 首次窗口读取超时后会尝试分段续读。日志出现「按字节范围续读」表示已进入该路径。1 MiB 上限只用于这次重试的单个范围请求。进程退出后可以复用已提交的测区，当前块的临时下载可能需要重来。

1. 等当前块写入、校验和清理完成。一般可在原终端按 Ctrl-C，等旧进程退出后再启动新版。同一测绘库一次只运行一个写入任务。
2. **只需补齐数量**时，按还差的块数传入 `--expand`。例如从 61 块扩至 125 块，若已写入 96 块且常规抽查范围不变，可运行 `update --strict --expand 29`。生成器会按当前目录和已完成范围重新选点，所选坐标可能改变。
3. **需要保留原范围**时，保留开工时的图块坐标清单、OSM 快照和 LINZ 目录版本。已有目标范围的测绘包时，用 `build --installed <原范围地图目录> --strict --source <原始PBF路径>` 读取其中的图块坐标。只含上次已完成测区的地图包无法恢复尚未导出的选点。`--source` 只指定 OSM，联网构建仍会检查 LINZ 目录。
4. 导出后对照原清单核对坐标和来源，在项目根目录执行 `update --offline --strict` 和 `verify`。再用 `npm run build` 更新本地站，按需用 `npm run build:zcode` 生成部署包。测绘库的进度可能领先于已构建的站点。

### 如何读报告

在完成 `update` 的项目中，以下命令只读本地资料。查询其他位置时按纬度、经度替换坐标。只有游戏地图 ZIP 的机器缺少开发数据库和来源记录，不能复现全部报告。

```sh
PY=.map-cache/nz-survey-build/bin/python
$PY tools/nz_map.py status
$PY tools/nz_map.py inspect --around -41.001504 174.963414
$PY tools/nz_map.py verify
```

在 `inspect` 结果中看 `terrain` 可核对坐标所在的 8 米格网，即使当地尚未做航拍精测也能查。下面的命令只显示 Transmission Gully 抽查点的高程和来源。

```sh
$PY tools/nz_map.py inspect --around -41.001504 174.963414 | \
  $PY -c 'import json, sys; print(json.dumps(json.load(sys.stdin)["terrain"], ensure_ascii=False, indent=2))'
```

- `heightMetres` 是地面高程。桥面、洞内和经修正的行车面另算。
- `source` 的 `national-lidar` 和 `regional-lidar` 分别表示全国拼接图和区域补测。`sheetCandidates` 列出图幅来源，有本地目录时可查 `intervals` 中的采集区间。
- `contour` 表示等高线补足，`missing` 表示该像素缺测。`terrain` 为 `null` 时检查本地审计报告、高程索引和对应图块。航拍精测用到的影像、DEM 和 DSM 可在结果的 `credits` 和 `sources` 中另查。

`status` 的 `tiles` 是已测核心图块数，`blocks` 是合并后的测绘包数，`widths` 是保留的道路横断面数，`paint` 是标线候选段数。`verify` 逐包对照测绘库，统计还包括路宽、设施和轨道包。要看全路网高程覆盖率或航拍候选范围，应查看下面的独立报告。

| 文件 | 核对内容 |
| --- | --- |
| `maps/nz-source.json` | OSM 快照时间、SHA-256、导入算法和基础包摘要。全国源变更后先运行 `update`，避免将新设施导入旧路网 |
| `.map-cache/road-dem/road-coverage.json` | 对游戏各区去重道路每 8 米和终点检查实际像素。区包统计含重叠，全国计数按 way 去重。图幅来源是候选采集批次，不能精确到单个像素的飞行日 |
| `.map-cache/road-dem/bridge-grades.json` | 按 OSM way 去重，逐条复建各区包中标记为桥的道路。`steep` 统计高速超过 11% 或其他桥面超过 18% 的路段，`location` 记录最陡一段的两端坐标，顺序为游戏 x、z、高程，单位为米。`jumps` 是同节点高差超过 5 厘米的路段数。`unmatched` 列出未匹配的候选 |
| `.map-cache/road-dem/road-grades.json` | 每条可疑干道取 40 米内最大高差处，按游戏实际加载的地形和相邻大区复建 400 米内的同编号路面。`grade` 为地形坡度，`roadGrade` 为路面坡度，均以小数表示。`jump` 为同节点高差，单位为米。高速超过 11%、其余两级干道超过 18% 或同节点高差超过 5 厘米时列入复核 |
| `.map-cache/road-dem/road-imagery.json` | 每个有地面道路的 480 × 720 米图块取一个实际路面点，优先主要道路。按拍摄区和图幅范围匹配，`latest` 为最新可用影像，`rgb` 为选用影像，`dem` 为裸地高程，`pair` 为同批次地形和地表组合。索引指向 `layers`，缺测用 −1。`terrain` 的 1、2、3 表示全国 LiDAR、等高线、区域补测。代表点覆盖只说明可申请资料。另将所有用等高线的道路采样点与区域高程采集范围和图幅核对，`contourOverlaps` 按批次列出相交点数及道路编号 |
| `.map-cache/road-dem/motorway-report.json` 和 `tunnel-report.json` | 高速公路精测区外的追踪里程、可靠里程、桥面和各洞口的采纳或排除原因 |
| `.map-cache/nz-survey/spot-check.json` | 实际处理的抽查图块、道路编号、桥面标记、分道路宽度断面和白黄线数量、来源与排除统计。`roads[].widthFallback` 记录回退原因，`checks` 记录该道路每种筛选结果的数量。图块的 `stats` 包含同块其他道路 |

**验收时先看缺口。** 在 `road-coverage.json` 中，LiDAR 覆盖率按 `national.lidar / (national.lidar + national.contour + national.missing)` 计算。检查 `national.missing` 和 `gaps`，再看 `road-imagery.json` 的 `stats.reviewSamples`。若后者大于零，按 `contourOverlaps` 列出的图集和道路核对有效像素。严格模式通过后仍需查看这项和抽查结果中的 `current`、`complete` 与 `widthFallback`。主路报告应同时满足 `flagged = 0` 和 `unmatched` 为空。桥面报告应满足 `jumps = 0` 且 `unmatched` 为空。可用 `node harness/wellington-seams.js --bridges --strict` 单独重跑桥面检查。桥面坡度由桥头、净空和已有测量共同约束，`steep` 只提示复核，不能据此直接压平桥面。

全国高程先读取 LINZ 全国 1 米 DEM 的 8 米概览，再按采集时间叠加较新的区域数据。只在有效像素上替换，空洞继续使用已有 LiDAR 或 8 米等高线。近景高速引道与洞口另读原生 1 米窗口。桥面用可见的地表或两侧可靠路面估计，地下路面依赖入口和净空约束。远景低精度地形仍保留。精测时，同年同分辨率的候选按采集结束时间排序，低优先级影像只补足有效像素之外的空缺。全国检查不需要下载所有原始正射影像，`build --all --limit 0` 才会尝试全部影像测区，成本很高。

### 地标与道路表面

灯塔等远离公路的地标使用随游戏分发的局部地形。在源码目录用 `node tools/nz-landmark-dem.mjs` 单独重建。普通更新无需重建这些地标。地标工具的 `--offline --check` 核对缓存和派生文件。运行 `node harness/wellington-seams.js --landmarks` 与 `node harness/wellington-seams.js --castlepoint` 复查地面和停车点。详情见源码中的 `tools/nz-terrain-check.md`。

路面盖图需要区分几何穿透和影像平面偏移。先用相同起点切换 `imagery=1` 与 `imagery=0`，比较流式加载中和加载完成后的画面。安装 Playwright 后可在已构建的项目里用 `python3 tests/nz-housing-web.py --imagery --clearance --areas hutt hill eden chch`，检查已加载的道路、岔口和路肩三角形，以及仍可见的远景地形。记录范围为车周 300 米，地面高出路面 1 毫米以上会报错。另用 `--edges` 检查住宅街道路缘及轮胎接触面，桥下地面与桥面有正常高差。

### 手工校正道路的优先级

手工校正的道路几何优先于通用规则，包括后续新增的测绘、地形、桥隧、坡度、路宽和车道拟合规则。惠灵顿机场停车楼是首个实例。

- 在 `061-wellington.js` 的 `wellingtonAirportRoads` 按 OSM way ID 明确登记需要保护的道路。通用导入修正只接收 `decodeCityMap` 中的 `ordinary`。不要用矩形范围锁住邻近道路或其他楼层。
- 单城和全国地图都从校正后的绝对高程采样。新增通用规则应在 `citySampleSteps` 之前执行，并跳过带 `manualProfile` 的道路。空间索引建立前和生成最终路面前都会恢复校正值。真实连接点共用标高，立体交叉不跨层传播。
- 渲染、行驶与碰撞共用最终样本。禁止在下游单独重新拟合受保护路面的坐标、结构、宽度或车道数。要改变这些值，修改对应场地的手工补丁并同步检查建筑净空。
- 更新路网或更改通用规则后运行 `node --test tests/nz-airport-parking.test.mjs`。如道路拆分或编号变化，按新路网核实并更新登记表和交叉点测试。

### 建筑补丁的室外铺装

**验收目标是路口接得上、场内坡面连续、车轮落地、远近都能看清标线。** 先确定场地类型，再处理高程。下面的数值是惠灵顿当前渲染实现和复查建议，单位为米。

| 场地 | 建模方式 | 参考 |
| --- | --- | --- |
| 地面停车场、展车前场 | 在 [建筑条目](../src/js/world/062-wellington-landmarks.js) 声明 `lot: {name, paint, cars, clear}`，随地形铺设 | Chaffers、Hutt Road、Tile Space |
| 仅供行人的铺装 | 用 `pavement`，保留原有材质与坡面 | Old Bank |
| 地下室、楼板、跨层坡道 | 按各层楼板和坡道单独建模，用 `parkingContact` 提供行车接触面。固定上层铺装可用 `flat` 和专用 `bed`，车辆显式指定 `deckY` | Thorndon、Victoria Street、机场 |

#### 露天车位按航片定位

- 先查卫星图或正射航片。用建筑落地墙角、路缘和出入口校准方向和比例，再把车位中心、分隔线和通道叠回同一视角核对。记录影像来源、可用年份及无法看清的部分。
- 逐排核对起止位置、车位数、斜停角度、单排或背靠背双排。树岛、斜纹禁停区、步行过街、装卸口、坡道口和车道断口必须留空。街景可补充雨棚下和墙边细节。
- 标线和停车坐标共用同一组车位定义。车型、颜色、空位可以随机，车辆中心和车身方向受车位约束。不要按照片里某一刻停了几辆车来决定总车位数。
- 遮挡、影像过旧或分辨率不足时，仅保留能确认的排向和范围。缺少证据的区域留空待核，不按剩余面积等距铺满。地下车库另查平面图或现场照片。

#### 高程与绘制顺序

1. **先画范围。** 在建筑局部坐标中用 `paint(strip)` 的 `strip(left,right,startZ,endZ,color)` 描述连续底面。核对出入口、雨棚、转角、车位和公共道路，保留通道、绿岛和未铺装的空隙。旋转或斜切时共用第七个参数的坐标变换。用 `clear` 清除车位与通道内的自动树木。
2. **保留道路接驳。** 全国地图的 [yardSurface](../src/js/world/road-network/061-japan.js) 采样路面与地形，锁定地面道路及外缘 1 米过渡带。普通场地用 1 米网格，仅在四周都有完整铺装的内部节点平滑短距离突变。边界、道路接驳、分层车库固定楼板不参与平滑。实际坡道需保留纵坡和两端高程。
3. **共用完成面。** 地面铺装的采样基准偏移为 0.012。车位线、箭头和斑马线通过第六个参数相对底面抬高约 0.015，按底面的三角形及对角线裁剪。室外车辆和挡车器用 `mesh.yardGrade(x,z)` 读取同一坡面，车辆同时对齐坡度。室内展车和指定楼层的车单独核对。
4. **分开处理穿透和闪烁。** `lotBeds` 只接收底面。瓦片生成时按三角形实际交叠压低渲染地形，普通场地目标净距至少 0.025，保留原始采样和道路物理高度。底面和标线分别用深度偏移 −1、−2，保持深度测试。不要用整体抬高停车场、修改道路高度或关闭深度测试来遮盖问题。

#### 排查与验收

| 现象 | 优先检查 |
| --- | --- |
| 地面或卫星图成片露出 | 检查底面是否漏画、`lotBeds` 是否注册、坐标旋转及瓦片边界。先排除道路、楼板或另一处铺装重叠 |
| 近看正确，拉远或移动时闪烁 | 检查底面与标线材质分组、深度偏移顺序、重复面。不要再加一层面片 |
| 车辆翘起或陷地 | 对照四个轮位和 `yardGrade`，检查最近道路切换处的台阶、跨层取错高度及车位是否越界。估算轮位偏差超过 5 厘米时复查实车模型 |
| 入口跳车、坡道埋地 | 对照可见路面与实际接触面，检查锁定范围、层高和坡道端点，双向慢速驶过 |

```sh
node --test tests/nz-{spotlight,taranaki-wharf,thorndon,airport-parking,road-bed}.test.mjs
```

每次新增或修改场地，记录场地名、入口和高程来源。低机位沿车位排看接地，从两端检查入口，高位看覆盖边界，再从约 200 米外移动镜头检查闪烁。开关卫星图，驶离后返回检查瓦片重载。自动测试中的重复计算只验证地形结果可复现，实际加载仍需进游戏复核。

### 其他操作

| 目的 | 命令 | 读取的资料 |
| --- | --- | --- |
| 只更新全国街道设施 | `./nz-map streets --offline` | 首次或版本变化时读取本地 PBF，命中时只读成果 |
| 按当前算法更新已有测区 | `./nz-map build --existing --offline --limit 0` | 复用未变化的成果，算法或输入变化时读取相应资料 |
| 从成果库重新导出 | `./nz-map pack` | 只读已有成果，不重新测量 |
| 检查输出和成果是否一致 | `./nz-map verify` | 逐包解压对照数据库 |
| 导出完整的全国游戏地图 | `./nz-map release` | 已生成的 16 个大区、干线、地形、地址、城区轮廓、街道设施、铁路和已完成测区 |

首次使用且没有本地资料时，删去 `--offline`。临时下载可加 `--temporary`。菜单 10、11、12 分别对应更新街道设施、离线更新已有测区、导出全国 ZIP。

### 交付游戏包

运行 `release` 前先完成 `build` 和 `verify`。输出为 `.map-cache/nz-releases/nz-map-<版本>.zip`，可用 `--dest` 更换目录。归档的 `maps/` 对应项目的地图目录，`nz-map.json` 记录内容版本、文件长度、逐文件 SHA-256、署名和本批设施源指纹。生成器核对 gzip、写入临时 ZIP、回读校验后才发布。压缩包不含 PBF、SQLite、原始影像、游戏代码或在线卫星图层。地图版本来自文件内容与生成器版本，相同输入重复打包可复现。

新环境在与生成器对应的游戏源码根目录解压，运行 `npm run build`。已有本地地图时保留其他国家的文件，避免把不同测绘库的同名瓦片混用。新西兰站构建会核对全国设施格式和数量，按每个文件的内容更新网页缓存标识。游戏启动和驾驶都不需要开发工具或 PBF。

上述全国 ZIP 供本地版安装。ZCode 的 200 MB 上限只用于站点部署包。在游戏源码目录运行 `npm run build:zcode`，使用同一份已生成的地图，保留路网、基础地形、测绘成果和在线高程索引，按需读取车辆附近的 8 米高程。输出目录为 `.zcode-site/stage-wellington-zcode/`，同级 ZIP 会经过大小和解压检查。

## 在 Mac 上使用

完整解压后保留 `nz-map`、`_internal` 和 `nz-map.command` 的相对位置。Apple Silicon 版自带局部测绘需要的 Python 环境。菜单 13 和 15 还需要游戏源码和 Node.js 依赖，全国基础路网重建需要项目内的 Python 环境，可先用 `tools/nz-build-all.sh --strict` 准备。此本地构建未经 Apple 公证。双击 `nz-map.command` 可打开中文终端菜单。选 7 指定已有项目根目录，其余操作共用该目录的 `.map-cache/nz-survey/` 和 `maps/`。从源码目录打开菜单时默认使用项目根目录。

也可以在终端使用。下面的命令假定当前目录是解压后的工具目录。要直接更新游戏，在游戏项目根目录以生成器的完整路径替换 `./nz-map`，或用 `--cache`、`--output` 分别指定工作目录和地图目录。路径含空格时加双引号。

```sh
./nz-map --version
./nz-map selftest
./nz-map regions
./nz-map status
./nz-map plan --around -41.210789 174.911159
./nz-map build --around -41.210789 174.911159 --temporary
./nz-map build --around -41.210789 174.911159 --offline
./nz-map verify
./nz-map inspect --around -41.210789 174.911159 > queens-grove.json
```

联网执行 `plan`、`build` 和 `streets` 会核对 Geofabrik 当前校验值。已有 `.map-cache/wellington/new-zealand-latest.osm.pbf` 且校验一致时可复用。也可传入 `--source /path/to/new-zealand.osm.pbf`，后续继续使用同一个参数。首次索引约需 1 GiB 磁盘空间，另需 OSM 源包、处理中的影像和导出空间。单次临时下载可使用 `build --temporary`。

`plan` 请求图幅目录和必要的文件头，不下载新栅格。预计新增量只包括栅格，实际流量会随压缩块、相邻图块复用及重试改变。每块的输出会列出下载进度、图幅来源、路宽断面、标线长度、住宅及高度拟合数。按 Ctrl-C 后，已写入 SQLite 的区块可直接打包或在下次运行时复用。失败时返回非零状态，原来成功的区块继续保留。

## 范围与批次

```sh
./nz-map build --around -41.298619 174.784293 --radius 550 --limit 4
./nz-map build --around -36.882192 174.753035 --temporary
./nz-map build --around -43.528509 172.6599 --temporary
./nz-map build --bounds 1759840 5435520 1760320 5436240
./nz-map plan --region wellington --limit 3
./nz-map build --region wellington --limit 8 --cache-mib 2048
./nz-map plan --all --limit 1
```

- `--around` 输入 WGS84 纬度、经度，半径单位为米，默认只选一个 480 × 720 米 NZTM2000 图块。`--bounds` 按 NZTM2000 西、南、东、北输入米制坐标。`--region` 接受 `regions` 列出的大区代号。`--all` 选择全国版游戏所含的两岛和周边岛屿。
- 只扫描有道路或邻近道路的块。默认一次最多尝试 8 个新块，可重复命令继续。已完成块不占额度。`--limit 0` 表示不限，整国运行成本很高，建议先小批估算。失败可用相同命令重试，`--strict` 在首个错误退出并打印调用栈。
- 联网默认检查 OSM 和 LINZ 目录变化。`--refresh` 强制重新评估各图块选源和缺测记录。算法、附近路网与轮廓、图幅校验值相同则复用结果。已缓存的旧结果不会因单次网络错误被清空。
- `--offline` 只用本地索引、目录与输入。若成果已生成，原图可以全部缺席。新算法或新范围需要相应原始资料。

## 缓存与打包

```sh
./nz-map status
./nz-map prune --cache-mib 1024
./nz-map prune --cache-mib 1024 --apply
./nz-map prune --cache-mib 0 --osm
./nz-map pack --output maps
./nz-map verify --output maps
```

| 文件或选项 | 行为 |
| --- | --- |
| `ways.sqlite` | OSM 线、建筑与用地空间索引，删除原始 PBF 后可复用 |
| `survey.sqlite` | 每块的派生结果、来源与可信度。换机或分发开发资料时保留此库，用 `pack` 可重新导出 |
| `rasters.sqlite`、`windows/`、`nz-imagery/`、`nz-elevation/` | 原图及裁片登记、目录、校验值。相邻道路和住宅共享，裁片可复用较大的已校验窗口 |
| `--cache-mib N` | `update`、`build`、`plan` 默认 0，逐块清理本次新增栅格。正数允许跨块共享，按最近使用顺序回收全部受管栅格，可能淘汰旧缓存。单块处理中可能暂时超过设定值 |
| `--temporary` | `build` 和 `streets` 退出时也移除本批新下载的 OSM 原包。配合正的 `--cache-mib` 可以在本批临时目录内共享新栅格，保留原缓存、索引和处理结果 |
| `--originals` | 优先使用整幅 GeoTIFF。通常优先读取 COG 对应范围，无法锁定版本时下载完整图幅并验证 SHA-256 |
| `prune` | 默认预览清理至 4096 MiB。加 `--apply` 才清理。加 `--osm` 可包含已建索引且由生成器下载的 OSM 原包。外部资料、被替换的文件、索引和游戏包不参与淘汰 |
| `status` | 字节数分列原始栅格、外部文件、索引、目录、未完成下载与剩余空间。住宅统计以测绘候选为分母 |

默认直接向项目的 `maps/` 导出 `nz-streets.gz`、`nz-survey-*.gz`、`nz-width-*.gz` 和 `nz-rail.gz`。路宽索引提前加载，住宅和标线按位置加载，轨道拓扑与街道设施各读一次。未精测的区域使用基础道路和建筑。游戏卫星底图使用独立的在线影像服务，可用网址参数 `imagery=0` 关闭。

## 全国交通规则

从 1.4 版起， `nz-streets.gz` 保留方向车道规则 `traffic`（`NZTR1`），另有独立的路牌记录 `signs`。更换 OSM 快照时运行 `update --strict`，同步更新道路、设施和轨道。只有重建同一快照的设施包时才单独运行 `./nz-map streets --offline`。此操作不读取航拍和 LiDAR。若只安装游戏，解压匹配的地图 ZIP 即可。

| 数据 | 使用方式 | 边界 |
| --- | --- | --- |
| 方向限速和通行权限 | `limits` 每行记录道路 ID、正向和反向上限。米制按 km/h，mph 向下取整转换，`oneway=-1` 跟随底图翻转 | −1 禁行，0 缺测。分时限速取能解析的最低值。普通道路缺测按道路等级取 15、30 或 50 km/h，缺少证据时不绘制数字牌 |
| 车道 | `lanes` 每行为道路 ID、行驶方向和从驾驶员左侧起的各车道许可位。方向 `1` 顺导入道路，`-1` 逆导入道路。左转、直行、右转分别为 `1`、`2`、`4`，允许多个动作时相加。`0` 表示普通车禁用 | 解析 `turn:lanes`、公交专用和车辆权限及分方向标记。普通双向道路缺少方向车道数时每向分配总数的一半并向下取整，单车道双向路保留共用车道。时段限制仍有缺测 |
| 停车和让行 | `stops` 以道路 ID、坐标、方向、停车标记保存。停车至少一秒再让行 | 无方向的端点按驶入方向，路段内缺方向可双向生效。按来车关联计数，同一节点可有多个关联 |
| 转向 | `turns` 用道路对和中间节点位置定位，`chains` 保存途经道路序列。支持禁止和仅允许转向，跳过豁免普通汽车的关系 | 只应用能关联到当前路网的规则。临时封路、逐车道箭头、实时信号配时没有完整覆盖 |

运行 `./nz-map status` 可查 `streets.laneDirections`，构建站点时会与车道表长度核对。每条记录是一个方向，双向道路可有两条。以 Lambton Quay 的连续路段为例，`[362515215,1,0,7]` 的左侧是公交专用车道，普通车走右边。下一段 `[641538345,1,1,2,0]` 允许普通车使用左转道和直行道，最右侧为公交专用。

在游戏「设置 → 交通流量」可选实况、自动、关、稀疏、正常或繁忙。单机「实况」读取 NZTA 历史年平均日交通量与当前道路事件，不能当作逐车观测。道路通行规则仍来自本地设施包。关闭车流后路灯和信号灯仍然保留。单机附近 NPC 使用本地车道几何、路面接地和信号相位，暂停冻结，切图或传送后重新选路。新西兰站当前构建把 `wellington-traffic.gz` 编译为行程分片，惠灵顿单机实况在本机按时刻查询，道路房由房主接管全员附近的车。仅常驻模式在运行时由服务端读取交通图。构建时需保证交通图与道路包的方向、标识和桥层一致，具体交接见[联机与 NPC 实施手册](../reference/惠灵顿大区联机与NPC实施手册.md#on-demand)。NPC 从车库中选择有原型和对应车身的车型，沿计划方向选择可用车道，并线前先让行。玩家的自动驾驶独立判断安全超车空间。

## 路灯和信号灯

设施包 `NZST1` 由全国源提取，独立记录 OSM 的 SHA-256 与提取程序指纹，成果保存在 `survey.sqlite` 的 `streets` 表。修改设施规则无需重新处理 LINZ 栅格。若旧索引缺少新规则所需的原始节点，首次升级需要读取匹配的 PBF。源文件缺失或不一致时会报错，保留已有输出。更新整份 OSM 请用同一来源重建基础路网和设施，避免 way 编号失配。

- 路灯来自 `highway=street_lamp` 或 `man_made=street_lamp`。每行保存节点编号、游戏 x/z 坐标和有效灯高。高度 0 表示缺测，使用模型默认高度。游戏按 160 米瓦片确定唯一归属，同坐标只放一盏，并避让路面、洞口、水体与地标。没有标注的山路不会按建筑密度补灯。空白区表示缺乏证据。
- 机动车信号节点和受控过街节点分别匹配 `highway=traffic_signals`、`crossing=traffic_signals`。一个节点可有两种用途，保留原始类型和 `traffic_signals:direction`。只沿共享该节点的同层车行道建立来车方向，结合单行限制。找不到可靠关联的点保留在包内供统计，不在邻近道路布灯。
- 停车、让行和数字限速牌来自明确的 OSM 节点。沿道路设置的标志需要可判别的来车方向，独立限速牌需要位置和方位角。水面、建筑、行车面和高差会限制最终摆放。道路限速本身不用于推算实体路牌位置。
- `signals` 行依次包含编号、x、z、用途位、类型、方向、来车道路列表、控制组编号及相位数。用途位 1、2、4 分别表示机动车信号、信号过街、明确没有过街标线。每条来车道路保存 way 编号、以游戏 +Z 为零的航向角度和相位。机动车灯位于行车方向左侧，行人灯面向过街方向。最终模型受净空检查限制，渲染数量与节点数不必相等。
- 同一控制组按道路方向交替放行，设黄灯、全红、行人时段及独立匝道节拍。灯杆横向位置、控制组与时序均为模拟值。漫游时钟随暂停冻结。NPC 根据同向灯头停车和起步。玩家导航和自动驾驶可以忽略灯色、限速与通行方向，仍按道路几何和实际车流避碰。没有导入真实配时表、转向箭头或感应控制。
- `status` 的 `streets` 给出全国节点和关联数量，未生成时为 `null`。每个游戏包只需一份全国设施。兼容读取的旧城区标签不叠加到全国灯位上。
- `inspect --around -41.286 174.776` 也可检查精测范围外的街道设施。输出的 `streets` 只包含坐标所在核心图块，`surveyed=false` 表示这里尚无住宅与路面精测成果。
- 在运行过 `terrain` 的工程目录执行 `inspect --around -41.001504 174.963414` 可复查 Transmission Gully。输出的 `terrain` 包含该坐标的 8 米地形格网、裸地高程、实际来源类型及图幅的候选采集区间。等高线补足的点不会标注 LiDAR 年代。未生成覆盖记录时该字段为空。桥面、洞内及经平滑的行车面高程需另查道路剖面。

## 结果含义

在 EPSG:2193 下统一取样，核心块外最多读取 56 米的上下文。OSM 道路和建筑共用一套坐标变换。建筑以原始轮廓为准，合并重复的 OSM way 和 relation，以最小旋转矩形中心确定唯一归属块。OSM 的有效用途、楼层、材料、高度、屋顶形状和方向优先。学校、商业、工业、多层高楼及手工地标使用原有模型。

- 对没有明确标宽的可见道路，每隔 4 米检查横断面。允许最高层桥面和分隔高速，剔除上层道路、隧道、交叉口、树冠、边沟与横坡异常处。地面比较 DEM 和 DSM，桥面检查 DSM 的连续性。路宽最多接受 17 米。白黄线只从每像素不超过 12.5 厘米的影像提取，同一片区优先选取两年内能辨线的精细航拍。整条候选线段都要通过遮挡检查，并只投到同一 OSM 道路的实际路面。没有足够证据时保留原路宽与默认样式。
- 同一航测批次、同一像格的 DEM 与 DSM 配对。房屋的 `ground` 为地面绝对高程，`eave` 与 `ridge` 均相对该地面，屋顶净升高为两值之差。绝对屋面拟合过滤树冠、阴影与高度突变。复杂屋顶保留低置信高度范围估计。缺测使用标记或固定种子的房型。游戏地形与测绘基准相差较大时使用当地游戏地形接地。
- 正面优先依据 OSM 私家车道，其次考虑正射影像支持的连续车道和可到达的同层道路。阻挡、坡差和人行道会限制门、车库、低篱、围栏与台阶。无法确定可通行朝向时可以不设门。最终轮廓确实压路时跳过并记录，不移动房屋。
- 联排住宅保留共墙节点。在坡地，`site` 按轮廓顶点依次记录 DEM 相对地面基准的高度，供地基过渡和下层开窗判断。DEM 缺失时回退到游戏地形。相邻瓦片按同一轮廓插值，步道及道路边缘限制整地幅度。
- `other` 为邻楼和用途保护记录。住宅周围 12 米内的普通邻楼可以附带原始外轮廓，供基础包里同位置的建筑收紧矩形边界。仅有参考记录不会新增楼体。商业和工业用途仍保留，实测住宅在重叠测区只生成一次。相邻住宅共用出入口时按通道长度和稳定的建筑编号决定铺装归属。门廊、屋檐和庭院附属物会按可用空间缩减或省略。
- `inspect` 输出原始标签、图幅链接与校验值、每栋的 `evidence`。每项含来源及 0–100 分启发式可信度，分数未经实地概率校准。`lidar-fit` 是屋面拟合，`lidar-range` 是低可信高度范围，`accessible-road` 是道路推断，`nz-default` 为补全，`unresolved` 为无结论。窗格、挂板、雨棚和门廊等立面元素多依赖通用样式。游戏包省略审计明细以减小体积。

## 来源与开发

地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 使用，源包由 [Geofabrik](https://download.geofabrik.de/australia-oceania/new-zealand.html) 提供。正射影像与高程来自 [Toitū Te Whenua LINZ 开放资料](https://www.linz.govt.nz/products-services/data/types-linz-data/aerial-imagery)及各地区提供者，仅处理 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 图集。图幅已裁切、重投影并提取几何与色彩特征。分发时保留每包的 `credits`、原始提供者与许可说明。公共街道照片仅用于选取通用样式，程序不会下载或复制街景。参考 [Auckland Renall Street](https://en.wikipedia.org/wiki/File:NZ_AK_Renall_Street_(2).jpg) 和 [Arapuni 住宅](https://en.wikipedia.org/wiki/State_housing_in_New_Zealand#1930s_and_1940s_state_house_design)。道路样式参考 [NZTA 有标线与无标线路段示例](https://www.nzta.govt.nz/driving-skills/learn-to-drive/roadcode/general-road-code/about-driving/key-driving-skills/keeping-left)。

源码版在项目根目录使用 Python 3.11 创建虚拟环境。执行 `python3.11 -m venv .map-cache/nz-survey-build` 和 `.map-cache/nz-survey-build/bin/python -m pip install -r tools/nz-map-requirements.txt`，以 `.map-cache/nz-survey-build/bin/python tools/nz_map.py` 代替上述 `./nz-map`。macOS 运行 `tools/package-nz-map.sh` 可重建独立工具，输出在 `.map-cache/nz-map-dist/`。
