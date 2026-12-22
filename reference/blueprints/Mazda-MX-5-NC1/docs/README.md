# NCEC 软顶 RS 建模与复核

[NC1](../README.md) · [NC2](../../Mazda-MX-5-NC2/README.md) · [NC3](../../Mazda-MX-5-NC3/README.md) · [同机位绕车](../checks/model-compare.html) · [车流对照](../checks/model-traffic.png)

## 取点

[drawings.py](drawings.py) 按 PDF 页面坐标裁出原厂线稿，横纵均按 8 倍栅格化。[calibration.py](calibration.py) 记录分图的像素读数。各视图独立等比缩放，保持原始朝向，不做透视校正。即使图纸宽度和轴距不能同时吻合，也不单独拉伸某一轴。

- 游戏局部坐标以两轴中点下方地面为原点，车左为正 X，向上为正 Y，向前为正 Z。前后轴在 Z = ±1165 mm，前轮中心 X = ±745 mm，后轮中心 X = ±747.5 mm。205/45 R17 名义半径 308.15 mm。
- 后悬 885 mm 取同车身的瑞士型式资料 [1MA689](https://typenscheine.ch/en/Info/1MA689-MAZDAMX-51_8) 和 [1MA807](https://www.dauto.ch/en/typenscheine/1ma807-mazda-mx-5-fl-ii)，用侧图核对。按日规车长扣除轴距和后悬得到前悬。前后视各按 1720 mm 车宽对齐地平线。俯视基准是两杠最远点及车身中线，按前后悬回推轴心。
- 俯视图车头朝左。画面上边对应车右，下边对应车左。按纵向位置与漆面、灯罩三角形求交，排除镜壳和车轮。两侧分别取图纸外轮廓墨线的中心，避开镜体和尺寸界线。各车的 `sections.csv` 中保留原图列号和两侧原始半宽，差值为模型减线稿。
- 正后视逐图检查轮胎接地线、左右对称和有无汇聚。反向比较时避开单侧天线。不同图纸的折镜、挡风框简化和顶布状态分开记录。开篷车以风挡最高处为高度基准。只有风挡玻璃内部共享平滑法线。导出玻璃顶点时保留 Blender 按面角加权的法线，沿三角形边的法线夹角小于 0.26 弧度。
- 前灯在离地 600、640、675、700 mm 取点，尾灯在 655、720、760 mm 取点。以灯罩和漆面相接的外沿定形，正后视定横向，侧视定纵向，俯视核对包角。同一块灯罩与相邻钣金使用同一条转折边。两侧分别从 0°、15°、35°、50°、65°、80°、90° 检查遮挡。
- [NC1](../checks/model-windscreen.png)、[NC2](../../Mazda-MX-5-NC2/checks/model-windscreen.png)、[NC3](../../Mazda-MX-5-NC3/checks/model-windscreen.png) 的风挡以侧视最前缘为准，俯视时分清雨刷、进风槽与玻璃下沿。各车在离地 1000 mm 处的侧图读数依次为 Z = 382、395、396 mm。共用玻璃取约 395 mm，与 NC1 的偏差约 13 mm。玻璃共有 11 个顶点，9 个三角面，最大相邻法线夹角约 11.9°。A 柱、窗框和三角窗仍然独立分面。
- [机盖局部对照](../checks/model-bonnet.png)用车流实装的正面和前斜两组机位。中央微隆、左右长斜面和两盏前灯之间的前缘共四个平面。左右斜面从风挡下缘连续接到灯眉，折边由相邻平面相交得到。两份俯视线稿在 Z = 1297 mm 处的隆起半宽约 138 和 143 mm，模型取 140 mm。前轴上方的中央高度约 847 mm，比 X = ±315 mm 处高 22.1 mm。NC2 侧视图在前轴上方的外轮廓约为 843 mm。前轮拱上缘用一个斜面一直延伸至 A 柱底部。每侧的门肩和门板保留独立法线。
- [alignment.py](alignment.py) 分开统计机盖和相邻前翼子板上表面的三角面与朝向。选取重心 Z > 600 mm 且单位法线向上分量 > 0.93 的车漆三角形，夹角小于 0.0001 弧度的法线按同一朝向计。局部修正前，NC1 为 25 个三角面、16 个朝向，NC2 和 NC3 各为 27 个三角面、18 个朝向。修正后三款各为 17 个三角面、4 个朝向。NC2 原先灯眉后方两块漆面间的夹角约为 16.8°。重排顶点后，原来从灯内角斜切至轮眉的折线已去除。
- [后翼子板局部对照](../../Mazda-MX-5-NC2/checks/model-rear-quarter.png)以 NC2 侧视为例。灯下接缝与后轮眉约在原图 (1377, 293) 相交，按轴距换算为 Z ≈ −1417 mm、离地约 604 mm。模型将交点定在 Z = −1420 mm、高 594 mm，接向尾灯外侧下方的转角。上方五边形的三个三角面共面，下面两段后杠各用一个平面，接缝和下缘保留独立折边。三款车左右两侧都按同样的方法检查，主光分别放在 132°、0°、252°。车身尺寸测试沿各块钣金采样法线，检查面内一致及面间折角。
- 照片用 [cameras.py](cameras.py) 记录原图上的轮心、轮胎上下沿、风挡端点、后视镜及灯角，按可靠程度加权拟合透视相机。保留[拟合参数](cameras.json)，不局部扭曲。表中角度为相对车头的偏航、俯仰和画面旋转，`d` 为至高 0.62 m 目标点的距离，`s` 为该平面上每米像素数。实车照片只校核形态和遮挡。不同市场的车牌、天线、饰件、座椅颜色及方向盘位置不作为日规几何依据。

## 重建与验收

独立的 [Blender 入口](model.py) 调用[车身与座舱截面](nc_shell.py)，用米创建车身、座舱、后视镜和风挡四个对象。底图打包在场景内，切换到各轴正交视图查看。NC2、NC3 的 `top-open-nc1` 默认为隐藏，只复核开篷部分。封闭车壳和镜壳在三角化后检查接边、反面、面积与自交。斜视及转光检查分别见各车 `checks/`。

先按仓库的 Blender 后台任务说明核对授权及底图。使用本工作区的脚本和底图时，经现有入口在独立目录运行。以下命令从项目根目录执行，需 Blender、Python 的 PyMuPDF、NumPy、Pillow、SciPy 以及 Node 的 esbuild、Playwright 和本机 Chrome。已归档的分图和相机参数可直接使用。

```sh
D=reference/blueprints/Mazda-MX-5-NC1/docs
OUT=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --disable-autoexec -t 2 --python-exit-code 1 -P "$D/model.py" -- "$OUT/export"
python3 "$D/alignment.py" "$OUT/export" "$OUT/shape"
python3 "$D/export.py" "$OUT/export"
```

每款车另有一份文件（如 `NC2-glass.json`）保存玻璃法线，与三角面文件放在同一临时目录。先看 `shape/NC*/model-overlay.png`，再核对三份 `.blend` 和生成的 `nc-mesh.mjs`。通过后分别同步到各车 `docs/` 和 `src/js/simulation/vehicle-dynamics/`。下列复核读取已装配的游戏车身，核对材质分组并逐顶点比较顺序、坐标和风挡法线，然后装回轮组。原车的前后对照需保留修前源码，通过 `node "$D/render.mjs" "$OUT/old" 修前项目路径` 另行渲染。尾灯和轮眉的局部对照使用调整分面前的版本，运行 `node "$D/render.mjs" "$OUT/quarter-before" 修正前项目路径 --quarter` 保留相同机位的放大图。机盖改动前以相同方式运行 `node "$D/render.mjs" "$OUT/bonnet-before" 修正前项目路径 --bonnet`。没有旧源码时会保留既有对照图。

```sh
node "$D/assembly.mjs" "$OUT/export" "$OUT/actual"
python3 "$D/alignment.py" "$OUT/actual" "$OUT/proof"
node "$D/render.mjs" "$OUT/game" --orbit
python3 "$D/proof.py" "$OUT"
node --test tests/na-body.test.mjs tests/vehicle-dimensions.test.mjs tests/vehicle-windows.test.mjs tests/car-catalog.test.mjs
```

[proof.py](proof.py) 更新本车目录的检查图、截面记录以及绕车页使用的 WebP。相同机位的修前修后图统一车漆、光源和裁切，绕车页统一焦距和视高。车身面数包括镜壳、灯罩、玻璃、座舱、底部与内衬，隐藏驾驶员，另计车轮。图纸、实车照片、场景和验收图仅用于本地参考，不打入游戏。

车流检查用实际的 `trafficMeshes` 装配，保留右舵驾驶员。近景前风挡和两侧固定三角窗共用一个双面材质，按顶点分别保留 0.53 和 0.27 的不透明度，头盔面罩与后视镜保持不透明。每款独立测试正前、前斜、近侧、后斜和正后五个方向，单车均为 7 次绘制，不计地面阴影、场景和远景简模。
