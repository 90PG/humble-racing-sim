# BMW E46 330Cd M Sport 后期双门

车型编号 `e46330cd` · 长 × 宽 × 高 4488×1757×1369 mm · 轴距 2725 mm

正、侧、后视取自 2004 年款双门手册第 155 页。俯视用 2006 年改款双门线稿。

[正视](front.png) · [侧视](side.png) · [后视](rear.png) · [俯视](top.png)

## M Sport 包围

按 [BMW 双门价目表第 11 页](https://www.treffseiten.de/bmw/info/preise_3er_coupe_04_03.pdf#page=11)的 Sportpaket M II（338）重建。保留后期机盖、上扬灯角与 2004 年欧规柴油六速手动规格。选用[第 7 页](https://www.treffseiten.de/bmw/info/preise_3er_coupe_04_03.pdf#page=7)的无尾翼配置（326），游戏内仍能选装尾翼。轮组采用[第 9 页](https://www.treffseiten.de/bmw/info/preise_3er_coupe_04_03.pdf#page=9)的 17 英寸 68M 双五辐（788），前后胎宽分别为 225 和 245 mm。

[实车、普通版与 M Sport 三列对照](checks/model-msport.png) · [游戏内换装前后](checks/model-comparison.png) · [四视叠图](checks/model-views.png) · [实车、模型、叠图](checks/model-photos.png) · [实车、旧版叠图、新版叠图](checks/model-overlays.png) · [Blender 场景](docs/E46330Cd.blend) · [建模脚本](docs/model.py) · [投影脚本](../BMW-E46-330Ci/docs/checks.py)

游戏装配共 **550 个车身三角面**，含玻璃、镜壳、灯具和轮拱内衬，不含车轮和驾驶员。两车共用双门车顶和侧窗。灯罩在三块相邻平面上与漆面共边，每侧单色。前杠中央进气口上宽下窄，雾灯为独立单色圆面。前唇中段离地 190 mm，外侧下落至 150 mm。外扩侧裙与后下围沿用相同的离地基准。尾厢上折线在 909 mm 高度，选装尾翼支脚基面在 993 mm。

[2004 年 330Ci 前斜照](photos/front-coupe-2004.jpg)来自 [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2004_BMW_330Ci_(E46)_coupe_(22517189363).jpg)，仅核对后期双门共用机盖、上挑灯角和前翼子板。低机位用 [ADAC 330Cd 车型页](https://www.adac.de/rund-ums-fahrzeug/autokatalog/marken-modelle/bmw/3er-reihe/e46-facelift/995371/)的[参考照片](photos/front-330cd-adac.jpg)（[原图](https://assets.adac.de/image/upload/ar_16%3A9%2Cc_fill%2Cf_auto%2Cg_auto%2Cq_auto%3Aeco%2Cw_1044/v1/Autodatenbank/Fahrzeugbilder/im00468-0-bmw-3er-reihe.jpeg)）仅核对共用的机盖与灯罩。该图为普通前杠。该图与 330Ci 宣传车使用相同牌照，不能凭照片确定动力版本。

正、后视中线和地面为 (237,324)、(229,326)，车宽 370、367 px。侧视轮心 x ≈ 192 / 751，地面 y = 339。俯视两杠 x ≈ 2 / 853，中线 y = 190。 侧视按 2725 mm 轴距标定，俯视按 4488 mm 车长和 768 mm 前悬定位。图中侧面只有一扇长门，未移植四门版车顶或后窗。装配网格与 23 处俯视取点的前、中、后段最大半宽差分别为 15.9 / 6.3 / 14.4 mm。

M Sport 对照图从上到下为正面、后面和侧面。使用下方 330Cd 的三张 960 × 640 照片，分别拟合相机后统一裁切，标志点中位投影误差约 10.4、9.5、5.5 px。实拍车轮组、车高及尾翼有改装，造型核对集中在包围，未按照片改动悬挂。

灯角对照图的实拍两行按各自全幅轮心、风挡、双肾和灯角拟合透视，修前修后共用机位，之后统一裁切。偏航与俯仰估值依次为 47.1° / 15.6°、−24.7° / −0.8°，对应点的中位投影误差约 8.5 / 5.3 px（首行等比缩至 1000 px 宽，次行按原图）。照片用于检查转角和遮挡，车长、车宽、轴距仍以手册和参数为准。车库卡片使用正交投影，另在两侧对称机位检查远侧灯面和前杠外沿。

## 远侧灯角（更换包围前）

[实拍、上一版与本版局部对照](checks/model-lamp.png)使用同一张 ADAC 全幅照片拟合的相机，两版模型按相同范围裁切。机盖在灯眉上方增加两道转折。灯罩下沿从距中线 565 mm 处下折，在 612 mm 处到达低点，再顺着外角上收。灯座和前杠上沿沿用相同的俯视斜率，让两者之间的窄面保持平整。

## 双门侧窗

[车库正侧与前后斜视对照](checks/model-window.png) · [两款车与原厂线稿叠图](../BMW-E46-330Ci/checks/e46-window-overlay.png) · [公开模型测量对照](../BMW-E46-330Ci/checks/e46-window-measurements.png)

两车共用一片式侧窗。按原厂侧视图的轮心距标定，保持车顶最高点 1369 mm。窗下沿前端为 899 mm，向后升至 950 mm，再沿 C 柱回折。后视镜底座随窗台下移。尾厢盖在尾翼支脚处保持原安装平面。

[侧窗净高取点与参考网格来源](../BMW-E46-330Ci/README.md#双门侧窗)列出 320Ci 和 330Ci M Sport 两份公开模型的测量结果。

## 机盖横截面

取前轴前方 187.5 mm（Z = 1550 mm）的车身上表面，从车身中线向两侧各量 740 mm。更换包围前后均下降约 85.6 mm，参考网格下降约 87 mm。另在 Z = 1400 和 1700 mm 检查这个落差。机盖折线沿双肾外侧向后展开，翼子板在轮拱上方逐渐降低。M II 前杠在 515 mm 高处最突出。

横截面参考 [Merc_TV 的 BMW 3 Series Cabriolet MK2 (E46/2C) 2004–2006](https://sketchfab.com/3d-models/bmw-3-series-cabriolet-mk2-e462c-2004-2006-a3a297798c784c289b4c4a6b7a32e8e2)（原署名 szymonpasterczyk734，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。测量使用 [litedash 第 26 号议题](https://github.com/IrvingGuerra/litedash/issues/26)中公开的修改版，按 2725 mm 轴距定标。该版改动过车顶、车轮和前杠外饰，只比较机盖和翼子板的相对高度。双门车身尺寸、灯罩及前杠另按手册和实拍取形。游戏及 Blender 场景均未导入第三方网格或贴图。

## 整车联合复核

[改款后双门照片](https://www.carsensor.net/catalog/bmw/3_series_coupe/F002/)用于核对上扬灯角。[330Cd 斜后方](https://www.kleinanzeigen.de/s-anzeige/bmw-e46-330cd/3600184059-216-9038)和[正后方](https://www.kleinanzeigen.de/s-anzeige/bmw-e46-330cd-m57-coupe/3599652847-216-2090)用于核对 M II 包围、后窗和灯座。选装代码 326 对应取消原厂尾翼。

前悬 / 后悬为 768 / 995 mm。该次复核的车身为 550 面，轮组另计。前、中、后三段的最大半宽偏差为 15.9 / 6.3 / 14.4 mm。单侧容差为 20 mm。

[23 个截面与风挡取点](../Honda-Accord-CL7-Euro-R/README.md#联合复核取点) · [俯视对照](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-swift-plan.png) · [三视叠图](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-overlay.png) · [灯组正侧视放大](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-lamps.png) · [车尾局部](../Honda-Accord-CL7-Euro-R/checks/cl7-r53-e46-e82-tail.png) · [三厢车尾俯视对比](../BMW-E46-330Ci/checks/e46-e82-cl7-plan.png)

## 图源

- [source-2004-p155.png](source-2004-p155.png) · 1788 × 1263 px · [出处](https://www.bmwsections.com/docs/d.php?file=2004_manual_3_series_coupe) · 正视 · 侧视 · 后视
- [source-coupe-2006.gif](source-coupe-2006.gif) · 1235 × 657 px · [出处](https://carblueprints.info/eng/prints/bmw/bmw-3-series-coupe-2006) · 俯视

[返回车型索引](../README.md)

## 相关资料

- [330Cd 后斜视，改装件另核](photos/rear-three-quarter-330cd.jpg)（[出处](https://img.kleinanzeigen.de/api/v1/prod-ads/images/53/53ed9176-af87-4231-a6e9-482bbeba04dc?rule=$_59.JPG)）
- [330Cd 侧视，改装件另核](photos/side-330cd.jpg)（[出处](https://img.kleinanzeigen.de/api/v1/prod-ads/images/db/db4dbf3a-592a-4228-b838-74dd778cefd3?rule=$_59.JPG)）
- [330Cd 正视，改装件另核](photos/front-330cd.jpg)（[出处](https://img.kleinanzeigen.de/api/v1/prod-ads/images/f9/f996411f-4ac6-41e1-a152-a231ef4bb523?rule=$_59.JPG)）
- [330Cd 后视，改装件另核](photos/rear-330cd.jpg)（[出处](https://img.kleinanzeigen.de/api/v1/prod-ads/images/f4/f4cb77a3-f8f6-4e85-813e-696d0f46902b?rule=$_59.JPG)）
- [实车照片](photos/)（8 份）
- [旧版多车对照及本次投影](checks/)

- [车头](photos/front-three-quarter-330ci.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S013/BM_S013_F002_M007_1_L.jpg)）
- [车尾](photos/rear-three-quarter-330ci.jpg)（[出处](https://ccsrpcma.carsensor.net/CSphoto/cat/BM/S013/BM_S013_F002_M007_2_L.jpg)）
- 文件名含 330ci 的实拍为改款 330Ci，仅核对后期双门共用轮廓。

## 尺寸与轮组依据

[BMW 330Cd E46 2004 6MT](https://www.auto-data.net/en/bmw-3-series-coupe-e46-facelift-2003-330cd-204hp-10002)

前后轮距（mm） | 轮胎 | 轮辋
--- | --- | ---
1471 / 1483 | 225/45 R17 · 245/40 R17 | 7.5J / 8.5J
