# Honda Integra Type S DC5 日规 5MT · 2004 年 9 月

搜索 `DC5 Type S 5MT` 可直接选择 `dc5s`。搜索 `DC5` 可在同一张车卡切换 [2001 日规前期 Type R](../Honda-Integra-DC5/README.md)、[2001 澳新前期 Type R](../Honda-Integra-DC5-Type-R-AU-NZ/README.md)、[2004 日规后期 Type R](../Honda-Integra-DC5-2004/README.md)、[2001 日规 iS 5MT](../Honda-Integra-DC5-iS/README.md)、本车和 [2005 澳新 Type S 6MT](../Honda-Integra-DC5-Type-S-AU-NZ/README.md)。每辆车独立保存外观、升级和调校。[六款原厂车色与漆号](../Honda-Integra-DC5-Type-S-AU-NZ/README.md#dc5-原厂车色)

![2004 年日规两款 Integra 同机位、同色车漆对照](checks/model-trims.png)

## 对应版本和数据

本田在 [2004 年 9 月改款公告](https://global.honda/jp/news/2004/4040916-integra.html)中将原 iS 更新为 Type S。这台日规 ABA-DC5 是三门四座、带空调、不带天窗的五挡手动车。另售的 5AT 版重 1230 kg，5MT 加天窗后重 1210 kg。车型参数采用日本本田[主要规格表](https://www.honda.co.jp/auto-archive/integra/3door/2006/grade-data/)与 [Type S 装备表](https://www.honda.co.jp/auto-archive/integra/3door/2006/equipment/types-equipmentlist.html)。

[澳洲改款 Type S](https://www.goauto.com.au/used-car-research/honda/integra/mk4-integra-series-ii/2004-10-01/4499.html) 接替当地 Type R，标称 154 kW、194 N·m。[新西兰本地新售 Type S](https://www.trademe.co.nz/c/motors/review/honda-integra-2001-2006-used-car-review) 也是高功率六挡手动版，当地同时有日本进口车。核对 `dc5s` 时只采用日本市场的 5MT 规格，澳新版本和北美 Acura RSX Type-S 分开处理。

| 项目 | ABA-DC5 Type S 5MT |
| --- | --- |
| 长 × 宽 × 高 | 4385 × 1725 × 1395 mm，车宽不含后视镜 |
| 轴距、前 / 后轮距 | 2570 mm，1485 / 1485 mm |
| 整备质量、最低离地间隙、最小转弯半径 | 1200 kg、145 mm、5.7 m |
| 发动机 | 横置 K20A，2.0 L DOHC i-VTEC 自然吸气直四，1998 cm³，86 × 86 mm，压缩比 9.8∶1，普通无铅汽油 |
| 峰值 | 118 kW（160 PS）/ 6500 rpm，191 N·m / 4000 rpm |
| 传动 | 前驱，5MT，终传 4.388。游戏采用开式前差速器 |
| 一至五挡、倒挡 | 3.266 / 1.880 / 1.212 / 0.921 / 0.738，倒挡 3.583 |
| 悬挂、轮胎和轮圈 | 前麦弗逊、后双横臂，215/45 R17 87W，17 × 7JJ 五辐银色铝圈 |

[本田 Type S 手册 30S6M621](https://www.honda.co.jp/ownersmanual/pdf/auto/integratypes/30S6M621_web.pdf?genpo=HondaMotor&model=INTEGRATYPES)的[本地副本](docs/manual-30S6M621.pdf)按印刷页码查阅。第 76–77、106–107 页记录仪表、5MT 换挡和 6800 rpm 行驶红线。停车空踩时的保护转速为 5500 rpm。第 249 页列出标准轮胎、轮圈和座位数。游戏采用自动接合的起步离合器，未单独模拟停车空踩。全油门一挡 6700 rpm 升二挡，同车速接合后为约 3857 rpm。

[本田底盘说明](https://www.honda.co.jp/auto-archive/integra/3door/2006/mechanism/types-performance.html)确认 Type S 专用悬挂、转向调整、16 英寸级前通风盘和低翼。前盘按[适配件](https://item.rakuten.co.jp/yatoh/brembo-rotor-dc5-fr-2/)及 [Brembo 09.9544.10](https://www.bremboparts.com/america/en/view-document/catalogue/disc/09-9544-10)取 300 × 25 mm，后盘按 [DIXCEL 3355060](https://item.rakuten.co.jp/yatoh/dixcel-rotor-dc5-sd-rr-2/) 的[尺寸资料](https://www.all-stars-motorsport.com/en/chassis-brakes/14609-honda-integra-type-r-dc2-dixcel-sd-slotted-rear-brake-discs-sd-3355060-2000000098708.html)取 260 × 9 mm。普通银灰浮动卡钳为外观简化。

### 模拟标定

- 本田日规规格表提供峰值及转速。曲线中段借用同功率、同扭矩且峰值转速相同的[前期 iS 发动机图](https://www.honda.co.jp/factbook/auto/INTEGRA/200107/06.html)，按 [am_it0107055](docs/engine-is-am_it0107055.eps) 估读后对齐峰值。6500 rpm 对应约 173.36 N·m。750 rpm 怠速、4200 rpm 起步、6800 至 7000 rpm 的断油过渡均为游戏取值。
- 重心、载荷分配、阻尼、弹簧、风阻、制动力和响应速度均为游戏估值。前后压缩行程分别取 129 / 137 mm。按项目日规车约定设置 180 km/h 限速。原厂状态在游戏物理基线中 0–100 km/h 约 8.60 秒，未将该成绩用作实车数据。
- 原厂色按发布公告的八色登记。主色为烈焰橙，另有翡翠绿、镁灰、高级珍珠白、鲜蓝珍珠、米兰红、夜鹰黑珍珠和缎面银。显示色、音色、B 至 D 轮圈样式均为游戏近似值。

## 图源和校准

取自本田 [2004 年 9 月 16 日发布图库](https://global.honda/jp/news/2004/4040916-integra/image_download.html?from=newslink_media) 的 Type S 专用四视图。编号前缀 `am_it0409`。保留 EPS，使用 Ghostscript 按 EPS 边界以 432 dpi 生成等比灰度 PNG，未镜像、拉伸或做透视变形。照片以 216 dpi 转为 JPEG，原图编号与配置如下。

| EPS | 分图 | 未缩放像素基准 | px / mm |
| --- | --- | --- | --- |
| [050](source-am_it0409050.eps) | [正面](front.png) | 中线 u = 812，地面 v = 968 | 1189 / 1725 |
| [051](source-am_it0409051.eps) | [侧面](side.png) | 轮心 u = 531、1949.5，地面 v = 1019.5 | 1418.5 / 2570 |
| [052](source-am_it0409052.eps) | [后面](rear.png) | 中线 u = 762.5，地面 v = 947 | 1181 / 1725 |
| [053](source-am_it0409053.eps) | [俯视](top.png) | 车头尾 u = 2.5、2524.5，中线 v = 568.5 | 2522 / 4385 |

轴间中点下方的地面为坐标原点，单位 mm，X 向左、Y 向上、Z 向前。轮心 X = ±742.5，Z = ±1285，标称外径 625.3。侧视图按轴距定标后，两端读数合计比公布车长短约 12 mm。结合俯视图按实车长分配前悬 915、后悬 900，前端 Z = 2200，后端 Z = −2185。车身半宽 862.5，后视镜外端约 984。地面线用于定车高，145 mm 最小离地间隙对应实际底盘最低点，简化车壳的侧裙下沿为 158 mm。

- 车头斜照用 [005 翡翠绿 5MT](photos/jade-front-mt.jpg)。车尾用同年同车身的 [004 缎面银 5AT](photos/silver-rear-at.jpg)，核对尾窗、灯角、低翼、后杠和尾嘴。另参考 [003 银色 5AT](photos/silver-front-at.jpg)和选装车 [001 橙色 5AT 前侧](photos/orange-front-at.jpg)、[002 后侧](photos/orange-rear-at.jpg)。选装车只用来核对色彩及共用部件。
- 轮圈和大径尾嘴分别取自 [027](photos/wheel.jpg)、[028](photos/exhaust.jpg)。[016 手动版驾驶舱](photos/cockpit-mt.jpg)核对主表布局，[023 日间](photos/cluster-at.jpg)和 [024 点灯](photos/cluster-night-at.jpg)为带自动挡挡位标识的特写。游戏显示实时挡位，保留 8000 rpm 和 180 km/h 两只白底主表，零刻度均在正下方。

## 建模与复核

[车身脚本](../integra_dc5.py)保留与后期 Type R 轮廓一致的座舱。车身和灯位基准提高 10 mm，两轴轮距缩窄 5 mm，前后灯罩按本车图纸重新取点。车头和尾门用银色标识，后杠窄饰条深色部分高约 22 mm，右侧保留单出。尾嘴用十边形外套、卷边和凹入 6 mm 的深色内口表示，外径约 90 mm，内口约 60 mm。小尾翼横跨 1240 mm，最高处 1040 mm，后缘最远 Z = −2082。翼底贴合尾门，留 0.45 mm 的装配间隔，拆除后保留完整尾门。局部尺寸来自量图和建模取舍。

[尾门与后窗对照](checks/model-hatch.png)按 052、053 核对中段的平缓轮廓。后窗下沿和尾门后缘在中线两侧各约 210 mm 内横向放平，低翼底座与尾门共用横向分段。

| 装配后的部件 | 三角面 |
| --- | --- |
| 车漆、低翼、车顶 | 415、86、20 |
| 窗框、玻璃、镜片和镜壳 | 60、61、12、14 |
| 头灯、尾灯 | 28、18 |
| 内衬与底板、金属尾嘴 | 158、44 |
| 格栅与排气口、饰件、银色标识 | 40、28、4 |
| 车壳合计，排除四轮 | 988 |

合并共面中线，保留轮拱内衬、底板、翼面和尾管开口。除去格栅等贴片后，主体 838 面、1257 条共边，独立低翼 86 面、129 条共边。每条边两侧各有一个面。装车逐面核对坐标、顶点次序和四个轮心，最大坐标差小于 0.001 mm。俯视 23 个截面的最大半宽差为 15.38 mm，位于 Z = 1600。前后灯各选四个高度从正面与侧面检查，边界偏差在 15 mm 以内。

| 实车对照机位 | 方位 / 俯仰 / 滚转 | 距离 | 投影中心（px） | 比例（px/m） |
| --- | --- | --- | --- | --- |
| 005 前侧 | 46.39° / 7.30° / 1.60° | 12.056 m | 544.07、288.09 | 197.73 |
| 004 后侧 | 123.57° / −0.88° / −0.72° | 10.378 m | 486.95、310.37 | 192.00 |

[四角视图](checks/model-views.png) · [正后视叠图](checks/model-ends.png) · [侧俯视叠图](checks/model-profiles.png) · [实车叠图](checks/model-alignment.png) · [照片与游戏](checks/model-photo.png) · [低翼和尾嘴](checks/model-rear-detail.png) · [旋转光源](checks/model-lighting.png)

### 复现

按[项目后台任务说明](../../../AGENTS.md)审核当前工作区脚本和底图后，在项目根目录导出到独立目录。[建模入口](docs/model.py)读取四张 PNG。装车前用 `--raw` 检查轮廓，确认后再同步生成的[游戏网格](../../../src/js/simulation/vehicle-dynamics/dc5s-mesh.mjs)。装车复核使用 [Playwright 检查脚本](docs/checks.mjs)和 Chrome，需要 Node 能解析 `playwright`。

```sh
out=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --disable-autoexec --python-exit-code 1 -P reference/blueprints/Honda-Integra-DC5-Type-S/docs/model.py -- "$out"
node reference/blueprints/Honda-Integra-DC5-Type-S/docs/checks.mjs "$out" --raw
```

同步后运行 `node reference/blueprints/Honda-Integra-DC5-Type-S/docs/checks.mjs "$out"`。归档保留 [Blender 工程](docs/DC5-Type-S.blend)、[按材质分组的三角面](docs/dc5s-mesh.json)及上方复核图。原厂图纸、照片和手册仅用于本地核对。
