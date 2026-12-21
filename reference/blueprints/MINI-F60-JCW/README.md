# MINI Countryman JCW ALL4 · F60 · 2019

游戏编号 `f60jcw`。沿用项目的前期 231 PS、八速自动、四驱五门版，以右舵实车核对外观。长宽高 4299 × 1822 × 1557 mm，轴距 2670 mm，前后悬 836 / 793 mm。前后轮中心在 Z = ±1335 mm，车头朝 +Z，地面 Y = 0。保留原有轮组和动力标定。

## 参考图与范围

- [MINI 西班牙手册](https://autocatalogarchive.com/wp-content/uploads/2017/05/Mini-Countryman-2017-ES.pdf#page=30) 存作 source-mini.pdf。第 47 页的普通版五门 F60 提供三视尺寸图。侧面有两个门把手、独立后门和 B 柱。按 4 倍渲染，轴心间约 1222 px，车长约 1972 px，比例 0.620，与 2670/4299 相符。正后图按不含镜宽 836 px 标定，中线分别在 484、489 px，地面在 762 px。轮胎底线水平，左右镜壳和车顶外缘对称，前后视可对齐。普通版格栅、雾灯和后包围不用于 JCW。
- [BMW 救援卡](https://nd-mediagallery2-public-production.s3.amazonaws.com/c9ffb73ad95a42b913c440821ed79e48/countryman_f60_phev_en.pdf#page=1) 存作 source-rescue.pdf。第一页借用同代五门 PHEV 俯视，侧图可核对前后门开口。车头向左，6 倍等比裁切，车长约 1980 px，中线 Y = 477 px，以前悬加半轴距定位 X = 1059 px。两侧轮拱及玻璃大体对称，结构标色挡住的细节和混动附件不取点。
- [MINI JCW 南非手册](https://autocatalogarchive.com/wp-content/uploads/2018/03/Mini-Countryman-JCW-2017-ZA.pdf) 存作 source-jcw.pdf。第 1、2 页的前后斜照核对三段下进气口、尾灯、短顶翼和左右排气，第 5 页核对动力版本。另对照用户提供的三张黑色 JCW 实拍，修正灯眉外端、格栅下缘与行李架支脚。透视照片仅核对造型，不据此量尺寸。保留单色灯罩与简化格栅，省略标识、网纹及车牌。

## 复现

本地参考媒体和 Blender 场景按仓库规则忽略。从项目根目录运行，需 Blender、PyMuPDF、NumPy、Pillow 及 Node。

```sh
D=reference/blueprints/MINI-F60-JCW/docs
W=$(mktemp -d)
python3 "$D/views.py"
blender -b --factory-startup --python-exit-code 1 -P "$D/model.py" -- "$W/out"
python3 "$D/checks.py" "$W" draft
cp "$W/out/F60.blend" "$D/"
cp "$W/out/f60-mesh.mjs" src/js/simulation/vehicle-dynamics/
node "$D/assembly.mjs" "$W/game"
python3 "$D/checks.py" "$W" game
```

游戏装配车身 550 个三角面，含玻璃、黑色窗框、轮拱内衬、底板、后视镜和行李架。四个支点接触顶板。网格与导出顶点偏差小于 0.001 mm。原高及降低 20、40 mm，前轮 27 档转角最小间隙 5.15 mm，后轮 17.16 mm。

[四视叠图](checks/model-overlay.png) · [灯罩放大](checks/model-lamps.png) · [前后斜视](checks/model-quarters.png) · [转动光源](checks/model-light.png)

[后侧窗修前、修后对比](checks/model-quarter-window.png) 使用浅色玻璃便于观察。按实拍和侧视图，在后门上沿 1428 mm 处开始收低，后三角窗上沿按侧视图第 127 像素行保持在 1371 mm。D 柱前缘从图中 (1737,127) 斜至 (1805,247)，窗底后角距轴距中点向后 1669 mm。侧窗保持连续，横截面向外弯曲，平滑法线止于窗框。复现对比图时，在替换网格前用 assembly.mjs 将旧版装配导出并另存为工作目录下的 prev.json。
