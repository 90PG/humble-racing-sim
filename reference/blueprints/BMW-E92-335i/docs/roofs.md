# BMW 车身和车顶复核

[离线三维对照](../checks/model-inspect.html) · [开合视频](../checks/model-bmw-roofs.mp4) · [侧面与俯视线稿](../checks/model-side-plan.png) · [E92 厢盖](../checks/model-boot-photo.png) · [中网与包围](../checks/model-nose-photo.png) · [头灯正面投影](../checks/model-lamp-trace-front.png)

E93 后挡玻璃的黑边参照 [BMW 2009 敞篷图册第 4 页](../../BMW-E93-335i/source-3SeriesConvertible_2009.pdf#page=4)。黑边与透明区共用边界，随第三段硬顶收纳。

游戏默认开篷。按 O 或屏幕车顶键开合。行程按游戏节奏压缩，保持原车物理参数。Blender 导出车身与可分离盖板，Three.js 在玩家首次操作时创建活动机构。以 0.5% 步长采样下表，统计可见车身三角面，轮组与驾驶员另计。

| 版本 | 开篷 | 合篷 | 运动峰值 | 可拆硬顶 |
|---|---:|---:|---:|---:|
| e93325i | 1340 | 1704 | 2242 | — |
| e93330i | 1344 | 1708 | 2246 | — |
| e93335i | 1332 | 1696 | 2234 | — |
| e93m3 | 1428 | 1792 | 2330 | — |
| e46330cicab | 612 | 874 | 1222 | 898 |
| e46m3cab | 1210 | 1472 | 1820 | 1496 |

## 动作依据

[E93 照片与游戏画面](../checks/model-e93-roof-photo.png)参照 [BMW 培训手册](https://www.tophydraulics.com/photos/e93hardtop.pdf#page=13)及[本地第 13–14、20–23 页](../../BMW-E93-335i/docs/E93-Top.pdf#page=13)。侧窗先降，中片上抬，后窗夹入前片和中片之间。后模块带着内尾灯和牌照反开，三片一起入舱。单程 5.8 秒，普通版和 M3 合篷高度分别为 1384、1392 mm。侧面分缝按 [2011 年图册第 32 页](https://www.auto-brochures.com/makes/BMW/3%20Series/BMW_US%203SeriesConvertible_v1_2011.pdf#page=32)校准。

[E46 照片与游戏画面](../checks/model-e46-roof-photo.png)参照 [BMW 培训手册](https://www.mri-auto-diagnostics.com/wp-content/uploads/2020/11/E46-Convertible-Top.pdf#page=23)及[本地第 23–25、33–34 页](../../BMW-E46-330Ci-Cabriolet/docs/E46-Convertible-Top.pdf#page=23)。前弓抬升，张紧弓和刚性后窗让出收纳盖位置，四段支架带动篷布折入座后，后备箱保持关闭。单程 4.9 秒。DHT 为车库装拆的独立硬顶，具有四个锁点、侧饰条与较宽的后窗。装上后停用软篷开关。

照片为近似机位。连杆长度、篷布折线及缓动按照片与可用空间估算。侧视按轴距、俯视按全长、正后按车宽标定。E92 后窗下缘在轴距中点后 1921 mm，中央卷边在后方 2321 mm。E90、E92 M3 保留独立尾唇。三款 M3 共用前期 E92 335i 的前灯轮廓。灯罩按项目规范保留单色。

运行 `node reference/blueprints/BMW-E92-335i/docs/review/build.mjs` 可重新生成本地对照页。旧版几何只在对照页读取。投影方法和其余图纸见 [E9x 资料](E9x.md)。

## 新增实拍与零件资料

### E93 三片式折叠硬顶

| 实车照片 | 参考部位 | 来源页面 |
|---|---|---|
| [705 × 384](../../BMW-E93-335i/photos/E93-335i-rear-separation.jpg) | 三片开始分离，后窗与盖板的高度 | [caradisiac.com](https://www.caradisiac.com/bmw-335i-2006-2013-surpuissance-et-elegance-des-10-000-eur-201563.htm) |
| [1600 × 1200](../../BMW-E93-335i/photos/E93-335i-LCI-forward-lift.jpg) | 后期 335i 中片抬起，窗框与前座的位置 | [bmwblog.com](https://www.bmwblog.com/2012/05/30/bmwblog-test-drive-2012-bmw-335i-convertible/) |
| [824 × 457](../../BMW-E93-335i/photos/E93-335i-M-Sport-roof-links.jpg) | 335i M Sport 叠顶连杆特写 | [carmagazine.co.uk](https://www.carmagazine.co.uk/car-reviews/long-term-tests/bmw/bmw-335i-m-sport-convertible-long-term-test-review/) |
| [800 × 600](../../BMW-E93-335i/photos/E93-335i-side-rear-glass.jpg) | 正侧看后窗向前折入 | [mminvestmentcars.com](https://www.mminvestmentcars.com/vehicle-details/2008-bmw-3-series-335i-e93-convertible-hard-top----premium---sport-packages---twin-turbo---thousands-in-mods-convertible-bc04059a9b064a39b0d5a8afb6ff3a3c) |
| [800 × 600](../../BMW-E93-335i/photos/E93-335i-side-stack.jpg) | 三片叠起后的支撑点与厚度 | [justcars.com.au](https://www.justcars.com.au/cars-for-sale/2007-bmw-335i-e93/JCFD4027745) |
| [980 × 613](../../BMW-E93-335i/photos/E93-335i-lid-opening.jpg) | 尾厢盖反开，外侧尾灯留在车身 | [autoweek.com](https://www.autoweek.com/news/a2050806/2008-bmw-335i-convertible-topless-two-timer/) |
| [900 × 600](../../BMW-E93-335i/photos/E93-335i-rear-stack.jpg) | 从后方观察顶片、后窗和左右顶杆 | [carsales.com.au](https://www.carsales.com.au/cars/details/2008-bmw-3-series-335i-e93-auto-my08/SSE-AD-17733359/) |
| [1600 × 1200](../../BMW-E93-335i/photos/E93-335i-LCI-retracted.jpg) | 后期 335i 折顶入舱，尾厢盖的反开角度 | [bmwblog.com](https://www.bmwblog.com/2012/05/30/bmwblog-test-drive-2012-bmw-335i-convertible/) |
| [1600 × 1200](../../BMW-E93-335i/photos/E93-335i-LCI-side-gate.jpg) | 后期 335i 舱盖回落前的空间 | [bmwblog.com](https://www.bmwblog.com/2012/05/30/bmwblog-test-drive-2012-bmw-335i-convertible/) |

### E46 软篷与收纳盖

| 实车照片 | 参考部位 | 来源页面 |
|---|---|---|
| [640 × 480](../../BMW-E46-330Ci-Cabriolet/photos/E46-330Ci-M-Sport-erect-bows.jpg) | 330Ci M Sport 前弓上翻与布料折线 | [goo-net-exchange.com](https://www.goo-net-exchange.com/usedcars/BMW/3_SERIES/700051108430240402001/) |
| [1438 × 811](../../BMW-E46-330Ci-Cabriolet/photos/E46-side-tension-bow.jpg) | 侧面看后窗竖起、张紧弓避让 | [cabriocare.nl](https://www.cabriocare.nl/cabriodak-modules-zelfmontage/cabriokap-module-bmw-3-serie-e46/61/655) |
| [800 × 480](../../BMW-E46-330Ci-Cabriolet/photos/E46-cover-hinge.jpg) | 开盖时的固定后备箱和活动收纳盖 | [aeroformthailand.com](https://aeroformthailand.com/th/products/smarttop-comfort-roof-controller-for-bmw-e46-convertible) |
| [960 × 621](../../BMW-E46-330Ci-Cabriolet/photos/E46-330Ci-off-car-folding-frame.png) | 拆下的 325Ci / 330Ci 顶架，两侧铰链与布褶 | [ebay.com](https://www.ebay.com/itm/226970026602) |
| [640 × 480](../../BMW-E46-330Ci-Cabriolet/photos/E46-330Ci-M-Sport-hem.jpg) | 330Ci M Sport 的软篷下缘和后窗包边 | [goo-net.com](https://www.goo-net.com/usedcar/spread/goo/13/700051108430240402001.html) |
| [900 × 506](../../BMW-E46-330Ci-Cabriolet/photos/E46-330Ci-quarter-window.jpg) | 330Ci 后侧窗与布篷弧线 | [mecum.com](https://www.mecum.com/lots/150155/) |
| [2500 × 1667](../../BMW-E46-330Ci-Cabriolet/photos/E46-330Ci-rear-window.webp) | 330Ci 后窗、密封边和肩部形状 | [coolclassicclub.com](https://coolclassicclub.com/collectibles/bmw-e46-330-ci-cabriolet-2003-imola-red-indivdual) |

### E46 M3 软篷

| 实车照片 | 参考部位 | 来源页面 |
|---|---|---|
| [2048 × 1365](../../BMW-E46-M3-Cabriolet/photos/E46-M3-soft-top-side.jpg) | 侧窗后沿、顶弧及后窗斜率 | [pistonheads.com](https://www.pistonheads.com/buy/auction/19034164) |
| [2048 × 1536](../../BMW-E46-M3-Cabriolet/photos/E46-M3-open-deck.jpg) | 开篷俯视，座后深色软垫与车身同色外沿 | [justcars.com.au](https://www.justcars.com.au/cars-for-sale/2003-bmw-m3-e46-6-sp-manual-2d-convertible/JACFD5344931) |
| [2000 × 1333](../../BMW-E46-M3-Cabriolet/photos/E46-M3-closed-rear.jpg) | 合篷的后斜视角和后窗下缘 | [collectingcars.com](https://collectingcars.com/for-sale/2004-bmw-e46-m3-convertible-6) |
| [1263 × 842](../../BMW-E46-M3-Cabriolet/photos/E46-M3-closed-low.jpg) | 低机位的软篷侧面与后窗转折 | [collectingcars.com](https://collectingcars.com/for-sale/2003-bmw-e46-m3-convertible-15-bin) |

### E46 M3 可拆硬顶

| 实车照片 | 参考部位 | 来源页面 |
|---|---|---|
| [800 × 600](../../BMW-E46-M3-Cabriolet/photos/E46-M3-DHT-rail.jpg) | 硬顶肩部和金属饰条特写 | [autobahnparts.com](https://www.autobahnparts.com/carinfo/2001-bmw-m3-ex21199-2) |
| [2000 × 1333](../../BMW-E46-M3-Cabriolet/photos/E46-M3-DHT-profile.jpg) | 侧后方看 C 柱与后窗长度 | [collectingcars.com](https://collectingcars.com/for-sale/2003-bmw-e46-m3-convertible-12) |
| [800 × 450](../../BMW-E46-M3-Cabriolet/photos/E46-M3-DHT-rear.jpg) | 后窗宽度和硬顶落脚位置 | [sv.classix.se](https://sv.classix.se/bilar-till-salu/268-bmw-m3-e46-cabriolet-44-000) |
| [2000 × 1333](../../BMW-E46-M3-Cabriolet/photos/E46-M3-DHT-header.jpg) | 前窗框上沿与侧窗轮廓 | [collectingcars.com](https://collectingcars.com/for-sale/2003-bmw-e46-m3-convertible-12) |

### E92 后备箱盖

| 实车照片 | 参考部位 | 来源页面 |
|---|---|---|
| [1280 × 825](../photos/E92-335i-2007-direct-rear.jpg) | 正后方的牌照凹槽、盖板和内灯 | [carbids.com.au](https://carbids.com.au/c/allbids-car-auctions/medium-family-cars/5-2007-bmw-335i-e92-2d-coupe-space-grey-metallic-twin-turbo-30-1605960) |
| [933 × 700](../photos/E92-335i-M-Pack-deck-return.jpg) | M 套件，厢盖卷边与外侧灯角 | [olx.ro](https://www.olx.ro/d/oferta/dezmembrez-bmw-335i-e92-m-pack-recaro-piele-incalzit-volan-m-padele-IDi8dGv.html) |
| [1023 × 768](../photos/E92-335i-dark-direct-rear.jpg) | 深色实车的下沿缝与后杠台阶 | [sauto.cz](https://www.sauto.cz/osobni/detail/bmw/rada-3/208337093) |
| [960 × 720](../photos/E92-335i-deck-aperture.jpg) | 外灯拆除时的内灯轮廓，附加尾唇不作原厂参考 | [kleinanzeigen.de](https://www.kleinanzeigen.de/s-anzeige/bmw-e92-335i-heckklappe-mit-lippe/3088663434-223-1095) |

### E92、E93 前灯与双肾格栅

| 实车照片 | 参考部位 | 来源页面 |
|---|---|---|
| [1280 × 825](../photos/E92-335i-M-Sport-kidney.jpg) | 前期 335i M Sport 机盖、灯罩内角和格栅 | [carbids.com.au](https://www.carbids.com.au/c/allbids-car-auctions/classic-unique-sports/6-2009-bmw-335i-m-sport-e92-my09-2d-coupe-black-sapphire-metallic-twin-turbo-30-1558572) |
| [1024 × 768](../photos/E92-335i-LCI-headlamp.jpg) | 后期 335i 灯罩下方的车漆与清洗盖 | [midatlanticmotorwerkes.com](https://www.midatlanticmotorwerkes.com/inventory/detail/2011-bmw-335i-coupe-rwd-wbakg7c58be262632) |
| [1600 × 1066](../photos/E92-E93-LCI-loose-headlamp.jpg) | 后期原厂拆件外沿，只核对轮廓 | [ebay.com](https://www.ebay.com/itm/126738982558) |
| [2561 × 2000](../photos/E92-325i-LCI-M-Sport-grille.jpg) | 后期 325i M Sport 双肾外框及灯眉 | [jetone.co.uk](https://www.jetone.co.uk/bmw-e92-325i-lci-m-sport) |
| [900 × 600](../photos/E92-335i-M-Sport-front-high.jpg) | 335i M Sport 高机位下的前脸 | [carsales.com.au](https://www.carsales.com.au/cars/details/2010-bmw-3-series-335i-m-sport-e92-auto-my10-5/SSE-AD-19998939/) |
| [1696 × 1280](../photos/E92-335i-LCI-M-Sport-front.jpg) | 白色 335i M Sport 的内灯角和下包围 | [floridafinecars.com](https://www.floridafinecars.com/carsforsale/2012-bmw-3-series-west-palm-fl-stock%3D89127) |
| [992 × 744](../photos/E92-335is-M-Sport-kidney.jpg) | 335is 仅比对格栅与机盖，忽略专属下包围 | [midatlanticmotorwerkes.com](https://www.midatlanticmotorwerkes.com/inventory/detail/2012-bmw-335is-coupe-m-sport-dct-17000-miles-wbakg1c51ce839984) |

### E93 前部

| 实车照片 | 参考部位 | 来源页面 |
|---|---|---|
| [1000 × 750](../../BMW-E93-335i/photos/E93-335i-LCI-M-Sport-front.jpg) | 后期 335i M Sport 正前方的格栅、前灯及雾灯口 | [beyondcars.jp](https://beyondcars.jp/products/bmw-335i-e93-lci-bcj87-f) |
