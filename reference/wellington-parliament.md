# 惠灵顿国会周边外观复核

![蜂巢大厦东南、西南、西北及俯视，上诉法院西北和国家图书馆东南](wellington-parliament.png)

上图使用项目 Three.js 模型单独渲染，未画相邻建筑、地面和道路。两条北侧连廊接国会大厦，图书馆东侧连廊接档案馆。

## 蜂巢大厦

- [惠灵顿市议会建筑报告，第 6–7 页](https://www.wellingtoncityheritage.org.nz/~/media/heritage/buildings/pdf-reports/036-bowen-street-the-beehive---parliament-buildings-1970-public-report-2015.ashx#page=7)记载矩形基座、30 道结构肋、双层连廊和西侧加层。模型按含旗杆 72 米处理，分层高度按照片比例估算。
- [东面航拍](https://www.dpmc.govt.nz/sites/default/files/styles/scale_width_full_column/public/2017-06/policy-community.jpg?itok=t8RUmL-h)与[西南高位照片](https://upload.wikimedia.org/wikipedia/commons/6/6b/Beehive%2C_Wellington_-_view_from_above.jpg)可见五层退台窗带、上部内收玻璃层、铜屋面和西侧平台。[西北方向历史航拍](https://www3.parliament.nz/media/1737/buildings-site-31-aug-1992.jpg?anchor=center&height=518&mode=crop&rnd=133113453730000000&width=920)可见与国会相连的部分。未细化西北入口和 Bowen 街旧门。
- [Esri 正射影像](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/328257/516680)用于核对塔身偏心、屋顶六组遮阳片和平台范围。细肋间距及天窗数量按画面近似。

## Aitken 街

- 上诉法院北面依据街景，西面依据[正门全景](https://upload.wikimedia.org/wikipedia/commons/a/ae/Court_of_Appeal_Wellington_New_Zealand_2015.JPG)。东、南侧未找到足够清晰的现状立面照片，仅保留简化墙体和楼层带。
- 国家图书馆东面依据[新西兰建筑师协会的 Te Puna 连廊照片](https://www.nzia.co.nz/media/x25p2m3s/uz82zijqufi5w91_te_puna_simon_devitt_01.jpg)，北面仅能从上面的历史航拍辨认上部轮廓。北侧底层、东侧连廊以外区域尚未逐窗核实。

## Aitken Street 周边建筑

![上诉法院与图书馆周围的四组楼体，未绘制道路和地形](wellington-aitken.png)

- [上诉法院周边航拍](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/328255/516683)可见东侧空地和南侧窄通道。[Kate Sheppard 公寓](https://www.katesheppardapartments.co.nz/the-building)设有屋顶花园，西南角是[Backbencher 酒馆](https://wellingtoncityheritage.org.nz/~/media/heritage/buildings/pdf-reports/216-molesworth-street-cnr-kate-sheppard-place-wellington-hotel---the-backbencher-1912-public-report-2015.ashx)。东侧[司法中心](https://www.whakatau.govt.nz/contact-us)的塔楼、低翼和中庭按[屋顶范围](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/328255/516684)分开建模，窗带色彩参考 Aitken Street 街景。
- 图书馆北侧隔着 Guthrie Street，西侧是[100 Molesworth Street](https://www.studiopacific.co.nz/projects/2013/100-molesworth-street/)，东侧是[St Paul’s Square](https://hawkins.co.nz/projects/st-pauls-square-redevelopment/)。街区模型保留前者的入口广场和后者的北侧裙楼。
- 以上为外景模型。窗扇数量、背街立面、设备和露台细节按照片和地图尺寸近似，未取得各层施工图。四组楼体替换原有 13 个通用建筑块，不增加导航点。

## 司法中心与 St Paul’s Square 多角度复核

![上排为司法中心西北、东南街景视角和屋顶，下排为 St Paul’s Square 西北、东南及入口](wellington-justice-st-pauls.png)

- [Thermosash 的 Vogel House 项目相册](https://www.thermosash.co.nz/project-gallery/office/vogel-house/)中，01 可见塔楼深色转角与白色横带，02、03 可见 Thistle Inn 旁的内凹窗和转角玻璃，04 为中庭采光顶，05、06 为浅色外框和窗下板。东侧裙楼覆盖原地图中心为 (259, −1042) 的楼块，东南角避开独立的 Thistle Inn。
- [45 Pipitea Street 入口实拍](https://imagenesyogonet.b-cdn.net/data/imagenes/2025/09/29/80075/1759151726-department-internal-affairs-new-zealand.jpg)可核对塔楼成对窗、跨层窗格、中央深色玻璃、退台、圆柱、雨棚和门牌。按 LINZ 地形，北侧入口约比南侧高 3 米。南、侧立面未取得同等清晰的实拍，窗格按楼层和轮廓近似。
- 六视图采用项目的 Three.js 模型和简化地平面。上方街区图用于检查楼间距，两者均未加载完整游戏道路场景。

## Mulgrave Street 两处转角

![Te Rua 西北、东南与屋顶，Thistle Inn 街角、后侧与入口](wellington-archive-inn.png)

- [Te Rua 新馆](https://www.dexus.com/what-we-do/developments/portfolio/te-rua-archives-new-zealand.html)位于 2–12 Aitken Street。[入口实拍](https://www.architecturalrecord.com/ext/resources/Issues/2025/10-October/Te-Rua-Archives-01.webp?t=1760060100)用于核对折线下沿、退入的玻璃大厅和柱列，[屋顶航拍](https://www.rooflogic.co.nz/wp-content/uploads/DJI_0777-scaled.jpg)用于核对上层窗带、屋面设备和西侧连廊。金属板色差和板缝由几何近似，未逐孔还原。
- [Thistle Inn 建筑遗产报告](https://wellingtoncityheritage.org.nz/~/media/heritage/buildings/pdf-reports/222-mulgrave-street-cnr-sydney-street-east-thistle-inn-public-report-2022.ashx)及[街角照片](https://hnzptlistonlineproduction.azurewebsites.net/list/image/1439a_lg.jpg)用于核对斜角门、两侧窗列、木挂板及屋顶。[内院照片](https://nzvenues.co.nz/img/thumb/venue/704/pdpm5KZTC10rWJ0FXOwrNX1Ytbd424B7Ce4VHJLM.jpeg?m=1693910863)可见透光顶棚，背街墙面和附房尺寸按航拍简化。
- 两处替换既有建筑块。合并预览仅显示街区模型，未加载道路地形。

![图书馆连廊、档案馆、司法中心和酒馆的相对位置](wellington-mulgrave.png)
