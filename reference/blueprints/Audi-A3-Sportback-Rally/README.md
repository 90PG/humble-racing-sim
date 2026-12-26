# 《飞驰人生 3》20 号 · Audi A3 Sportback 拉力车

游戏编号 `a3rally`，2024 款五门两厢。用[奥迪改款 Sportback 尺寸图](docs/a3-pa-2024/source-a3-pa-sportback.pdf)定车窗和车顶，用用户提供的两组展车与车模照片和[一汽奥迪影片资料](https://www.audi.cn/zh/audi_brand/news_experience/news20260218.html)核对赛车套件。未找到电影赛车专用的公开正投影或套件尺寸图，展车与影片用车的高度、轮胎和附件可能有差异。

[实拍与游戏模型对照，17 组机位](checks/compare.html) · [侧窗与车顶轮廓叠图](checks/model-cabin.html) · [侧面实拍叠合](checks/compare.html#9754/overlay) · [后轮宽体局部](checks/model-rear-flare.png) · [前后斜视对照图](checks/model-comparison.png) · [原厂四视图与参考照片](compare.html)

## Blender 重建结果

[Blender 工程](docs/A3-Rally.blend) · [建模脚本](docs/model.py) · [游戏网格](../../../src/js/simulation/vehicle-dynamics/a3-rally-mesh.mjs) · [车身参数](../../../src/js/simulation/vehicle-dynamics/car-shapes/audi-a3.mjs) · [装配复核](docs/assembly.mjs) · [侧视投影计算](docs/profile-check.py)

- **上半车身**　以 2024 年 3 月五门 A3 Sportback 量产图校正前挡、车顶拱线、侧窗下沿、后侧窗收角与尾门斜率。后侧窗末端相对上版前移 141 mm。在俯视图上另校正前后挡下沿和侧窗上缘的横向收窄，后挡下角离中线约 624 mm。每侧玻璃保持一整片，按游戏规范省略 B 柱和窗面分隔线。
- **赛车套件**　沿用量产车轴距，宽体、轮距、车长和胎规按实拍与游戏装配估算。车壳 4343 × 1970 mm，前后悬 905 / 802 mm。门板平直段半宽 895 mm。后门从灰色斜带后沿开始外扩，风口前方的下折线半宽 975 mm，轮拱和侧裙外沿半宽 985 mm。顶板高 1426 mm，进气口顶部高 1436 mm，双层尾翼顶高 1482 mm，宽 1668 mm，后伸出保险杠 76 mm。以上是模型尺寸，宽体、翼座、端板和导风口依实拍估算。
- **面数与涂装**　这次重建获准超过当时的 500 面预算。车身从上版的 638 个三角面调整到 640 个，内含 64 面可拆尾翼、玻璃、后视镜、灯组和饰面。保留白底、跨门红灰斜带、黑色星形、机盖与尾门图形、车顶红色边带。前后车标、车号、文字和细纹全部省略，中网和风口使用深色块。涂装色块和留白合用一张 512 × 400 的透明色板贴图，与四张底图一并打包进工程。游戏网格内存放压缩的色板数据，换漆时露出下方车身颜色。
- **轮组**　车轮不计入车身面数。Blender 用简化轮组定位，游戏使用可替换的深色多辐轮组。默认 [205/65 R15 碎石胎](checks/match/side.png)，另对照了[可选 17 英寸轮组](checks/match/road-rims.png)。动力和悬挂设定保持不变。[游戏道路试跑](checks/match/running.png) · [换漆检查](checks/match/repaint.png)

### 与原厂图对照

轮廓 | 上版最大差值（mm） | 本次最大差值（mm）
--- | ---: | ---:
侧窗外沿 | 144.1 | 6.6
前挡 | 31.7 | 4.9
车顶 | 18.3 | 6.0
后挡 | 40.4 | 6.2
机盖 | 60.3 | 15.1

[侧视叠图及实拍对照](checks/model-fit.png)按轴距标定，比较两版游戏装配网格与量产图的侧投影。侧窗外沿取双向最近距离的最大值，后视镜遮住的窗沿用直线补齐。上方各段比较相同纵向坐标处的最大绝对高度差，前挡包含遮阳带，车顶风斗和赛车尾翼单独检查。数字只表示量产图与模型的投影差异，无法推断电影车的实测公差。

[侧](checks/model-side.png) · [俯](checks/model-top.png) · [前](checks/model-front.png) · [后](checks/model-rear.png)四图中蓝线为游戏装配网格的正投影，橙线取自量产原图。实拍对照按轮心、车顶和车灯角点估算相机位置与透视，保留原图方向和长宽比。没有赛车正俯视图。原型、上版和本次的前后斜视对照使用相同机位。

[Blender 前斜](checks/blender.png) · [正侧](checks/blender-side.png) · [后斜](checks/blender-rear.png)均来自重新打开的工程。按项目 Blender 审核流程将脚本生成结果写入独立目录，核对后再同步。可在项目根目录运行以下命令检查游戏装配后的三角面、材质及坐标并刷新侧视叠图数据。投影脚本使用 PyMuPDF、NumPy 和 SciPy，需要本地原厂 PDF。

```sh
node reference/blueprints/Audi-A3-Sportback-Rally/docs/assembly.mjs /tmp/a3-game.json
python3 reference/blueprints/Audi-A3-Sportback-Rally/docs/profile-check.py /tmp/a3-game.json
```

## 实车造型依据

部位 | 对照原图 | 建议
--- | --- | ---
乘员舱 | [原厂侧视](docs/a3-pa-2024/side.png) · [展车右侧](photos/exhibit-20-right.jpg) · [赛道后斜](photos/audi-20-rear-action.jpg) | 侧面能看到前后门把手、B 柱、后门缝和后三角窗。原模型车顶在前后折点之间完全水平，重建时补上风挡上缘过渡和向后下落的弧线。
前脸 | [近正面](photos/exhibit-20-front.jpg) · [前斜](photos/exhibit-20-front-quarter.jpg) · [前轮拱](photos/exhibit-20-front-arch.jpg) | 格栅占据前脸中部，灯外端向下折。左右灯罩各用一整块纯白色，保留下沿折角，去掉灯芯和黑色描边。先保留两侧深进气口的红色内壁和低前唇，中网采用纯色。
宽体 | [右侧](photos/exhibit-20-right.jpg) · [后轮拱](photos/exhibit-20-rear-arch.jpg) | 前轮后有竖直开口，侧裙向外伸。后轮拱的前端沿贴花后缘斜向延伸，黑色风口内陷。保留门板内收，把最大宽度留在轮拱附近。
车顶与机盖 | [一汽奥迪高位前斜](photos/audi-20-front-high.jpg) · [车模前斜](docs/xcartoys/front-quarter.webp) | 机盖有两对黑色开口，车顶前部有独立黑色进气口。白色顶面两侧带红块，顶部宽度和开口位置可对照车模。
车尾 | [近后视](photos/exhibit-20-rear.jpg) · [翼座侧面](photos/exhibit-20-rear-arch.jpg) · [车模后斜](docs/xcartoys/rear-quarter.webp) | 上下翼面之间留空，上翼两端向下包，侧面有三角形翼座。再做细尾灯、中置单出排气和扩散器竖鳍。
涂装与内饰 | [后侧窗](photos/exhibit-20-window.jpg) · [车模右侧](docs/xcartoys/right.webp) · [车模透视示意](docs/xcartoys/cutaway.webp) | 黑色多辐轮、后窗橙色 20、前门号码板和跨门的红黑斜带最醒目。透明车顶仅为车模展示效果，防滚架优先核对实拍。

## 量产图与标定

[奥迪原厂 PDF](https://media.audi.com/is/content/audi/global/assets/dimensions/a3/A3%20PA%20Sportback.pdf) · [本地原件，第 1 页](docs/a3-pa-2024/source-a3-pa-sportback.pdf) · [正视](docs/a3-pa-2024/front.png) · [侧视](docs/a3-pa-2024/side.png) · [后视](docs/a3-pa-2024/rear.png) · [俯视](docs/a3-pa-2024/top.png)

同页四图，侧视与俯视均车头向左，照片保留拍摄方向。原厂 PDF 仅显示车身图层 `A3 NF vorne`，隐藏 `Format` 和 `Arrows and text`，每 PDF 点渲染 8 像素，未镜像、拉伸或描线。下表坐标自左上向右、向下。裁框为 PDF 点，取点为分图像素。

视图 | 裁框 (左, 上, 右, 下) | 对齐参考
--- | --- | ---
侧视 | 60, 317, 555, 491 | 前后轮心约 (879, 1027)、(3151, 1027)，接地线 y≈1310。用 2272 px 对齐 2635 mm。
正视 | 45, 117, 285, 291 | 中线 x≈960，车身外缘约 184–1736，轮底 y≈1318。
后视 | 317, 117, 557, 291 | 中线 x≈966，车身外缘约 190–1741，轮底 y≈1318。
俯视 | 60, 505, 555, 745 | 中线 y≈964，车身纵向外缘 x≈91–3861。与侧视按车长交叉核对。

量产车长宽高 4352 × 1816 × 1441 mm，轴距 2635 mm，前后悬 906 / 811 mm，前后轮距 1554 / 1525 mm。1984 mm 为含镜宽。侧图轮心间距与轮廓长之比约 0.603，标称值约 0.605。正后图去镜宽约 1552 / 1551 px，含镜宽均约 1718 px。图线与尺寸有小幅出入，各视图独立等比标定，避免强行逐像素重合。

[车身参数](../../../src/js/simulation/vehicle-dynamics/car-shapes/audi-a3.mjs)现已改为 Blender 网格。资料页红线保留重建前的四点 `roofline` 快照，按游戏轴距 2636 mm 对齐两轮心，地面为零，不含悬挂姿态与尾翼。后续改模后仍保留这条原线作比较。

游戏轴距 2636 mm，前后轮距 1740 / 1740 mm，原配轮辋 7J。以游戏宽度 1970 mm 与量产车宽度 1816 mm 计算，每侧外扩约 77 mm。

## 图源

- [IMG_9754 至 IMG_9771](checks/compare.html#sources) 共 18 张用户提供的截图。用 [9754](photos/user-9754.png) 定侧向姿态，[9770](photos/user-9770.png) 与 [9768](photos/user-9768.png) 复核前后斜视，[9769](photos/user-9769.png) 和 [9771](photos/user-9771.png) 则显示后轮拱与前灯特写。照片和线稿只供本地建模参考，不随游戏分发。
- [百老汇电影中心预告片](https://www.cinema.com.hk/hk/movie/706)的 [39.11 秒林道画面](photos/trailer-39-11.jpg)可比对完整车头，27.45 秒雨中画面和 52.06、57.55 秒受损车辆只核对未变化的结构。另有[拍摄制作记录](https://www.itheat.com/view/58955.html)的[前脸](photos/set-20-front-detail.png)和[后翼](photos/set-20-rear-quarter.png)。
- [一汽奥迪，2026-02-18](https://www.audi.cn/zh/audi_brand/news_experience/news20260218.html)的第 2、3 张图为赛道参考。
- [汽车之家，广州车展 20 号展车](https://club.m.autohome.com.cn/bbs/thread/60fb0150e758f51c/116850778-1.html)共 7 张，原帖顺序为前斜、右侧、近正面、侧窗、后轮拱、前轮拱、近后视。
- [拓意 X-Pegasus3 商品图](https://hobbygate.ru/shop/2635/desc/gotovaja-model-audi-a3-rally-car-from-bolt-life-3)保留 4 张带品牌标识的 1∶64 展示图，另见[车模细节介绍](https://mikeshouts.com/xcartoys-pegasus-3-audi-a3-rally-car-1-64/amp/)。
- [赛车从零件到整车的制作记录](https://www.bilibili.com/video/BV1YHcKzxE46/)可补查装配过程。
- 旧版资料为 [2013 款 8V 图源](https://getoutlines.com/blueprints/22632/2013-audi-a3-sportback-tag-blueprints) · [原图](source-22632.gif) · [正](front.png) · [侧](side.png) · [后](rear.png) · [俯](top.png) · [旧款规格](https://www.auto-data.net/en/audi-a3-sportback-8v-1.4-tfsi-122hp-s-tronic-18275)。保留在原路径供历史对照，新建模优先使用上方原厂图。
- [其他拉力车外观调研](../../rally-research/README.md) · [返回索引](../README.md)
