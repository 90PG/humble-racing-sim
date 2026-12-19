# Cessna 172S Skyhawk · NZPP

Kāpiti 西停机坪的固定起落架四座机，采用北美 172S 传统仪表版 POH Revision 4 外形，带轮罩和翼尖灯。未指定出厂年份与注册号。涂装为游戏配色。

## 尺寸与线稿

[Textron Skyhawk 产品卡](https://cessna.txtav.com/-/media/cessna/files/product-cards/piston/skyhawk_product_card.pdf#page=2) 给出机长 8.28 m、翼展 11.00 m、机高 2.72 m。取 [172S POH 图 1-1](https://storage.googleapis.com/bravosite-assets/POH/Cessna-172S-POH-Steam.pdf#page=10) 第 1-2、1-3 页的 65 in 前后轮轴距（1.651 m）、11 ft 4 in 平尾展长（3.4544 m）、76 in 最大桨径。手册所列 11.25 in 净空和图示停放姿态有差异，详见下文。

[第 1 页原图](source-poh-010.png) · [第 2 页原图](source-poh-011.png) · [正视](front.png) · [侧视](side.png) · [俯视](top.png) · [交互叠图与模型后视](checks/model-views.html)

两页按长边 1760 px 渲染，裁切正视 (114,1020,864,300)、侧视 (160,280,880,320)、俯视 (110,280,820,680)，俯视顺时针转 90°。仅作开发参考。侧视按标注机长 753 px 等比缩放，以主轮中心 x≈292、地面 y≈275 对齐。正视按翼展 753 px，以中线 x≈415 和地面 y≈256 对齐。俯视按翼展 752 px，以机头 x≈51、中线 y≈410 对齐。叠图用蓝色表示白漆，拖动滑块可核对外轮廓。

扫描图的侧视标高 220 px 按机长换算仅 2.42 m，故保留手册标注高度，不拉伸底图。按俯视收短平尾弦长，按正侧视降低高翼与座舱顶部。主轮横距按维修手册取 2.5527 m。轮罩、翼型、窗框、天线及尾锥截面均为简化估算。缺独立正后方外部线稿，后视仅作模型检查，未通过汽车规范的完整四视图验收。

## 生成与检查

从仓库根目录运行 `blender -b -t 2 --python-exit-code 1 -P reference/blueprints/Cessna-172S/model.py`。脚本在空 Blender 场景按截面建模，保存 [172S.blend](172S.blend)，导出 [三角网格](../../../src/data/nz-172.js)。Blender (X,Y,Z) → 游戏 (X,Z,−Y)，Y=0 为地面。游戏网格合计 1592 个三角面，含机身和附件 992 面、舵面和襟翼 198 面、桨毂整流罩与桨叶 150 面、轮胎轮毂与轮罩 252 面。全机使用独立面法线。

[停机坪及飞行模式共用渲染器](../../../src/js/presentation/three-renderer/322-cessna.js) 的主轮接地点 (±1.27635,0,−0.35)，鼻轮 (0,0,1.301)，单位米。物理触点水平位置已同步，悬架自由长度含静载压缩量。执行 `node --test tests/nzpp.test.mjs tests/flight-bench.test.mjs` 核对接地、折面、桨轴、旋向、舵面和飞行基准。

## 轮廓与旋向复核

[放大对照与旋向慢放](checks/model-views.html) · [上一版投影](checks/model-before.png) · [修订版投影](checks/model-after.png) · [游戏停机坪截图](checks/model-nzpp.png)

侧视图以主轮为基准。尾锥在图上横坐标 482、642、690、747 px 的下缘分别为 226、221、219、206 px。俯视图中平尾前缘从根部约 482 px 到翼尖 509 px，升降舵铰链位于 532 px，内侧留出方向舵切口。方向舵、升降舵、副翼、襟翼和鼻轮可独立运动。正视图和俯视图上，机体左翼为红色航行灯，右翼绿色。左翼前缘安装双灯，空速管位于左翼下方。外形位置参照手册第 7 节。

[Lycoming 360 操作手册](https://www.lycoming.com/sites/default/files/attachments/O-HO-IO-HIO-AIO%2520%2526%2520TIO-360%2520Oper%2520Manual%252060297-12.pdf#page=11) 说明从发动机后方看曲轴顺时针。172S 的 IO-360-L2A 直接驱动两叶定距桨。正对机头观察为逆时针。+Z 为机头，+Y 为上，桨盘顶端的桨叶向 −X 运动。桨叶扭转角和转速过渡为美术近似，高转速下以半透明扫掠圆盘减少倒转错觉。

## 交叉校准记录

| 项目 | 游戏采用值 | 依据 |
| --- | --- | --- |
| 机长、含灯翼展、最大高度 | 8.28 × 11.00 × 2.72 m | Textron 产品卡及 POH 标注。维修手册列翼展 36 ft，含翼尖灯按 POH 的 36 ft 1 in |
| 前后轴距、主轮横距 | 1.651、2.5527 m | POH 65 in 和 [维修手册第 6 章](https://mxdocs.thrustinstitute.com/wp-content/uploads/2025/06/Cessna-172-Manual-Combined-compressed.pdf#page=853) 8 ft 4.5 in，已同步物理触点 |
| 平尾展长 | 3.4544 m | 两份手册均为 11 ft 4 in。[维修手册俯视图](https://mxdocs.thrustinstitute.com/wp-content/uploads/2025/06/Cessna-172-Manual-Combined-compressed.pdf#page=856) 与 POH 属于同源线稿 |
| 两叶定距桨 | McCauley 1A170E/JHA7660，直径 1.9304 m | [桨厂应用指南 172S 行](https://mccauley.txtav.com/-/media/mccauley/files/mag.pdf#page=461) 允许 75–76 in，取新桨尺寸。[JHA 零件表](https://mccauley.txtav.com/-/media/mccauley/files/mag.pdf#page=570) 给出椭圆桨尖、3.438 in 桨毂厚和 3.5 in 隔套长 |
| 零空速全油门稳态 | 2350 rpm | 取桨厂 2300–2400 rpm 区间中值。音效与动画共用转速，飞行中向 2700 rpm 的过渡为近似 |
| 升降舵、副翼 | 上 28° 下 23°、上 20° 下 15° | [英国 CAA 型号合格证数据表 172S 第 21 项](https://www.caa.co.uk/Documents/Download/3934/ca692457-336e-4190-840e-cd26cf498935/3660)，按满舵给定，辅助飞行时跟随实际指令 |
| 方向舵、右升降舵配平片 | 绕斜铰轴左右各 17°44′、配平片上 22° 下 19° | 同一数据表。配平片随升降舵运动，独立行程供模型测试，游戏没有单独的手动配平输入 |
| 襟翼、鼻轮 | C 键 0°、10°、20°、30°，低速鼻轮最大左右各约 10° | POH 第 7 节。没有模拟左右差动刹车转向 |

### 净空和投影

侧视桨毂尖端约 (51,148)，桨轴中心约 (79.5,151.6)，上下桨尖约 (90,66)、(69,236)。桨盘倾角取线稿投影约 7.04°，没有独立安装角测量，不用作推力方向。按图 1-1 注 3，水平地面、基准姿态下的桨轴高度为 0.28575 + 0.9652 × cos(倾角) ≈ 1.24367 m，轴心 Z 为 1.98665 m。360 个相位的桨尖最低点为 0.28575 m。静载、坡面与俯仰姿态变化会改变实际场景净空。

上一版依照侧视图量得约 0.399 m，比标注值多约 113 mm。交互页完整侧视图按地面对齐，机头局部图将修订版向上平移 10.3 px 对齐桨轴。正视同样提供两套基准。原图均未变形。俯视按翼展对齐时，机尾最末端仍有差异。

### 实机与零件结构

- [N793SP 右侧照片，DYLspotter](https://commons.wikimedia.org/wiki/File:2001_N793SP_Cessna_172S_Skyhawk_Side_Profile_at_Doylestown_Airport,_Pennsylvania.jpg) 用来核对高翼、支柱、舱窗和机头相对位置。照片中的飞机无轮罩，游戏沿用手册带轮罩版。
- BrokenSphere 拍摄的 N5204A [垂尾近照](https://commons.wikimedia.org/wiki/File:Cessna_172S_Skyhawk_SP_N5204A_tail_1.JPG) 与 [平尾后视近照](https://commons.wikimedia.org/wiki/File:Cessna_172S_Skyhawk_SP_N5204A_tail_2.JPG)，对照 [升降舵分解图](https://mxdocs.thrustinstitute.com/wp-content/uploads/2025/06/Cessna-172-Manual-Combined-compressed.pdf#page=149) 和 POH 第 7 节。模型增加方向舵顶部折角、底部固定调整片、升降舵外端前伸配重及右侧配平片切口。尾灯随方向舵运动，红色信标固定于垂尾。
- [桨毂分解图](https://mxdocs.thrustinstitute.com/wp-content/uploads/2025/06/Cessna-172-Manual-Combined-compressed.pdf#page=43) 用于复核零件顺序。桨叶弦长和扭转分布、整流罩截面、配重和配平片的局部尺寸仍为估算。照片有透视，未用作量尺。仅供游戏外形参考。
