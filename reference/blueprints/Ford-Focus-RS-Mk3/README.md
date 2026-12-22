# 福特福克斯 RS Mk3

游戏编号 `focusrs`。2016 年欧规第三代五门掀背，2.3 EcoBoost 直列四缸涡轮增压，MMT6 六速手动，四轮驱动。默认氮光蓝，另有 Stealth Grey、Magnetic、Shadow Black 和 Frozen White。

[装配视图](checks/model-views.png) · [四视叠图](checks/model-overlay.png) · [Blender 场景](docs/FocusRS.blend) · [建模脚本](docs/model.py) · [返回索引](../README.md)

## 规格和仿真

[福特欧洲 2016 年 1 月技术资料](https://www.fordpresse.be/content/old/2016_pdf_2016-01-25_focus_rs_overview_fr.pdf#page=7)第 6–10 页列出车色、尺寸、制动、轮组、发动机和传动参数。[本地副本](docs/ford-tech.pdf)

- 长宽高为 4390 × 1823 × 1472 mm，含镜宽 2010 mm。轴距 2647 mm，前后轮距 1564 / 1539 mm。整备质量按 1599 kg 扣除 75 kg 驾驶员，计 1524 kg。
- 前后均为 8J × 19，235/35 R19。前制动盘 350 mm，后盘 302 mm。原厂 A 参考标配二十辐铸造轮，B 参考黑色十辐锻造轮，C、D 为游戏选项。
- 持续扭矩 440 N·m，平台为 2000–4500 rpm，6000 rpm 达 350 PS。游戏没有单独模拟短时 470 N·m 超增压。1–4 挡主减速比 4.063，5–6 挡及倒挡为 2.955。
- 普通模式以 48% 的前轴初始分配、中央耦合和后桥限滑近似四驱表现。底盘、风阻、换挡时间及滚动半径为模拟值。原厂柏油路测试 0–100 km/h 为 4.76 秒，连续全油门 80–120 km/h 为 3.14 秒。

## 原厂漂移模式

手动驾驶时按 **K** 或点击驾驶工具栏里的「漂移」切换。入弯后加油让车尾向外滑，反打并适当收油可以回正。切回普通模式时恢复玩家原有的 ESC 和 TC 设置。ABS 沿用玩家设置。

参考[福特车主手册的驾驶模式说明](https://www.fordservicecontent.com/Ford_Content/Catalog/owner_information/2016_Focus_RS_ST.pdf#page=174)和[福特欧洲四驱技术说明](https://www.fordpresse.be/content/old/2016_pdf_2016-01-25_focus_rs_overview_fr.pdf#page=2)，游戏在前进给油时向后轴分配最高 70% 的驱动扭矩，并给弯外后轮更多扭矩。后轴侧滑角增大后逐步减小偏置。ESC 延后介入，TC 停止削扭，保留低速单轮制动。扭矩分配曲线和介入阈值为游戏标定。

## 线稿与实车

正、侧、后采用 [Outlines 1126 改款五门版](https://getoutlines.com/vector-drawings/1126/2014-ford-focus-drawings)的[公开预览](source-facelift.png)，俯视采用 [Outlines 72 同代前期五门版](https://getoutlines.com/vector-drawings/72/2010-2013-ford-focus-drawings)的[公开预览](source-early.png)。两个版本的侧面均有前后门把手、B 柱和独立后门开口。正后轮胎接地线水平，镜壳和车顶关于中线近似对称。侧图量得轴距与车长之比约 135/217，和 RS 的 2647/4390 有差异。低分辨率图仅约束车舱、车门、车肩与轮拱的大致位置。俯视仅参考共用车顶、风挡与侧面收分。

原图均为 448 × 448 px。裁切框为左、上、宽、高，保留原像素，未镜像。侧视与俯视车头向左。

视图 | 裁切框 | 分图标定
--- | --- | ---
[正视](front.png) | 310,94,113,106 | 中线 56，地面 90.5，裸车宽约 91 px
[侧视](side.png) | 30,94,246,106 | 轮心横坐标约 60、195，地面 90.5，轴中点 127.5
[后视](rear.png) | 310,235,113,106 | 中线 56，地面 90.5，裸车宽约 91 px
[俯视](top.png) | 30,228,246,120 | 中线 60.5，普通版全长按 217 px 对应 4358 mm 估算，轴中点约 125

[英国 RS 手册](https://blog.le-parnass.com/catalogue_pdf/ford_focus_RS201512_e.pdf)的 [PDF](docs/ford-uk.pdf) 第 1 页[前斜照](photos/front-quarter.jpg)、第 8 页[三个角度](photos/rs-views.jpg)和第 10 页[后斜照](photos/rear-quarter.jpg)用于核对 RS 专有的大开口、两侧风道、上挑灯角、后窗上沿、架空尾翼、扩散器和双出排气。手册配图有选装轮圈。照片不作正投影。按轮心和车身边界估算前后悬为 940 / 803 mm。叠图蓝线为游戏装配，橙色为普通版参考，包围、灯组和顶翼存在版本差异。侧窗按项目约定合并为一整片。

## 复核

从项目根目录按 AGENTS.md 的审批流程使用 `python3 tools/blender-bg.py`，参数为 `--factory-startup --python-exit-code 1 -P reference/blueprints/Ford-Focus-RS-Mk3/docs/model.py -- <独立输出目录>`。场景带四张等比底图。核对 Blender 的尺寸、平面、法线、闭合与交叉检查后，将导出的 `focusrs-mesh.mjs` 放入 `src/js/simulation/vehicle-dynamics/`。

装配实测车身 500 个三角面，含玻璃、灯、底板、内衬、后视镜及尾翼，不含车轮。模型顶点与装配最大差值小于 0.001 mm。重新生成对照图时，另选一个空目录保存游戏网格，避免文件名大小写冲突。

```sh
out=$(mktemp -d)
node reference/blueprints/Toyota-Prius-NHW20/docs/assembly.mjs "$out" focusrs
python3 reference/blueprints/Ford-Focus-RS-Mk3/docs/check.py "$out/focusrs.json"
```
