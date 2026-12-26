# Honda Integra iS DC5 日规 5MT · 2001 年 7 月

搜索 `DC5 iS` 选择 `dc5is`。本车按 LA-DC5 三门四座基础版建模，带空调、无天窗、无尾翼。选装 S Package 的五辐铝轮可在车库选原厂 B。改款后的[日规 Type S 5MT](../Honda-Integra-DC5-Type-S/README.md)与它共用 160 PS 发动机和齿比，各自保存轮圈、车色、尾翼和调校。[六款原厂车色与漆号](../Honda-Integra-DC5-Type-S-AU-NZ/README.md#dc5-原厂车色)

![日规 iS 和 Type S 的同机位前后对照](checks/model-facelift.png)

## 车型与依据

[本田上市公告](https://global.honda/jp/news/2001/4010702-integra.html)列出 iS 与 Type R 两个级别。iS 有 5MT 和 5AT，[2003 年小改](https://global.honda/jp/news/2003/4030918-integra.html)仍沿用 iS。[2004 年改款](https://global.honda/jp/news/2004/4040916-integra.html)才更名为 Type S，并换装 17 英寸轮圈、加大制动器和重新调校的悬挂。澳新本地新售的[高功率 Type S](../Honda-Integra-DC5-Type-S-AU-NZ/README.md)为六挡手动。

| 项目 | 前期 iS 5MT |
| --- | --- |
| 长 × 宽 × 高 | 4385 × 1725 × 1400 mm，宽度不含后视镜 |
| 轴距、前 / 后轮距 | 2570 mm、1485 / 1485 mm |
| 质量、最低离地间隙、最小转弯半径 | 1170 kg、150 mm、5.3 m |
| 发动机 | 横置 K20A，直四 DOHC i-VTEC，1998 cm³，86 × 86 mm，压缩比 9.8∶1，普通无铅汽油 |
| 功率与扭矩 | 118 kW（160 PS）/ 6500 rpm，191 N·m / 4000 rpm |
| 前驱、开式差速器 | 一至五挡 3.266、1.880、1.212、0.921、0.738，倒挡 3.583，终传 4.388 |
| 前后轮 | 195/65R15 91H，15×6J，轮胎名义外径 634.5 mm |
| 前 / 后制动盘 | 262 × 21 mm 通风盘 / 260 × 9 mm 实心盘 |

尺寸、重量和传动以本田[主要规格](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/13.html)、[主要装备](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/12.html)和[变速器说明](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/08.html)为准。5AT 基础版为 1200 kg，选装天窗另增 20 kg。轮距取原表的 1485 mm。钢圈宽度参考[轮圈资料](https://cars-japan.net/wheel/n003101438.html)。[轮组记录](wheels.json)中的 C、D 轮面与改装尺寸为游戏选项。[制动记录](brakes.json)附 Brembo、DIXCEL 的盘径和厚度依据，卡钳按单活塞浮动式简化。

扭矩中段参考本田[发动机说明](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/06.html)及[原厂曲线](docs/engine-am_it0107055.eps)。游戏以 750 rpm 怠速、4200 rpm 一挡起步、6700 rpm 升挡、6800 rpm 红区、7000 rpm 断油，按日规设定 180 km/h 限速。前后行程均为 129 mm。滚动半径、弹簧、阻尼、制动力和风阻均为模拟值。[原厂驾驶舱](photos/cockpit-at.jpg)为自动挡，仅用于核对 8000 rpm 和 180 km/h 主表刻度。

## 四视图与车身

[本田媒体资料](https://global.honda/jp/news/2001/4010702-integra/image_download.html)的 iS 专用 EPS 按 432 dpi 导出，不裁边。坐标原点为两轴中点正下方地面，X 向车左、Y 向上、Z 向前。前后轴位于 Z = ±1285 mm，前悬 925 mm，后悬 890 mm。

| 视图 | 图号 | 标定位置与比例 |
| --- | --- | --- |
| [正](front.png) | [078](source-am_it0107078.eps) | 中线 834.75 px，地面 967.5 px，1219 px 对应 1725 mm |
| [俯](top.png) | [079](source-am_it0107079.eps) | 车头 2 px，中线 730.25 px，3195 px 对应 4385 mm |
| [侧](side.png) | [080](source-am_it0107080.eps) | 前后轴 734、2556.5 px，地面 1187 px，1822.5 px 对应 2570 mm |
| [后](rear.png) | [081](source-am_it0107081.eps) | 中线 1030.5 px，地面 1421.5 px，1787 px 对应 1725 mm |

按基础版[前侧照片 008](photos/front.jpg)和[行驶照 019](photos/road.jpg)确定窄槽轮盖、圆角进气口、门槛和前唇。选装版[前侧 009](photos/front-option.jpg)和[后侧 010](photos/rear-option.jpg)用于确认五辐铝轮、尾门和后杠。后杠沿斜面上升至双弧尾灯，尾门中间 420 mm 保持平直。车右侧单出尾嘴外径 74 mm 取自本田[排气说明](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/07.html)，中心距中线 439 mm，高 251 mm。外侧门槛距地 160 mm，底盘最低点按规格表另计。

车壳共 996 个三角面，排除车轮。俯视按宽度 1265.5 px 校核 23 个截面，最大半宽偏差约 14.6 mm。前后灯同时从正投影和侧面检查。实车前后对照方位角分别为 40.57° 和 132.09°，后视照片为选装轮，游戏保留默认钢圈轮盖。装车后逐顶点坐标差小于 0.001 mm。

## 导出与复核

[车型数据](vehicle.json)记录选车分组、中英文名称、动力和原厂车色。轮组及制动器各有独立的[轮组数据](wheels.json)与[制动数据](brakes.json)。

按[项目后台任务说明](../../../AGENTS.md)审核脚本与底图后，在项目根目录导出到独立临时目录。[建模入口](docs/model.py)读取本目录四张 PNG，[检查脚本](docs/checks.mjs)使用 Playwright 和 Chrome。

```sh
out=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P reference/blueprints/Honda-Integra-DC5-iS/docs/model.py -- "$out"
node reference/blueprints/Honda-Integra-DC5-iS/docs/checks.mjs "$out" --raw
```

确认轮廓后同步[游戏网格](../../../src/js/simulation/vehicle-dynamics/dc5is-mesh.mjs)，同一目录再执行 `node reference/blueprints/Honda-Integra-DC5-iS/docs/checks.mjs "$out"`，比较装车后的逐面坐标和轮心。原厂图像、[Blender 工程](docs/DC5-iS.blend)和复核图保留在本地。另见[按材质分组的三角面](docs/dc5is-mesh.json)。

[四角视图](checks/model-views.png) · [前后叠图](checks/model-ends.png) · [侧俯叠图](checks/model-profiles.png) · [实车对照](checks/model-photo.png) · [实车叠图](checks/model-alignment.png) · [旋转光源](checks/model-lighting.png)
