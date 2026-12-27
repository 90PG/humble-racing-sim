# 惠灵顿麦当劳门店建模记录

## 实景参考

| 门店 | 实拍及位置 | 取舍 |
| --- | --- | --- |
| Bunny Street | [9 Bunny St 门面照片](https://www.tripadvisor.com/Restaurant_Review-g255115-d8852602-Reviews-McDonald_s_Bunny_Street-Wellington_Greater_Wellington_North_Island.html) | 在原有 Bunny Street Corner 朝向车站的一面增加玻璃入口和红底金拱门，校正上部楼层高度。 |
| Lambton Quay | [276 Lambton Quay](https://www.oneroof.co.nz/property/wellington/wellington-central/276-lambton-quay/smGDL) · [相邻店铺视角](https://www.mapquest.com/nz/wellington/lululemon-432387085) | Hallenstein House 的方窗、连续雨棚、上层餐厅和临街入口。 |
| Manners Street | [附近写字楼街拍](https://tommys.co.nz/listing/level-4-76-manners-street-te-aro/) · [路口照片](https://www.agre.co.nz/office-for-lease/level-4-76-86-manners-street-te-aro-ag20872) | 64 号的低层斜边街角，临 Victoria Street 增加侧招牌。照片来源页的 76 号是邻楼。 |
| Basin Reserve | [Adelaide Road 沿街照](https://wellington.bayleys.co.nz/listings/commercial/wellington/wellington/28-adelaide-road-mt-cook-3258804) · [街区俯视](https://www.bayleys.co.nz/listings/commercial/wellington/wellington/22-26-adelaide-road-mount-cook-3259751) | 东侧面向 Adelaide Road，两排斜车位间留出环行通道。 |
| Newtown | [Riddiford Street 车道门架](https://localista.co.nz/listing/mcdonalds-newtown?place=newtown%2C+nz) · [Gordon Place 老照片](https://www.qv.co.nz/property-search/property-details/1023266/) | 采用较新的灰墙、红黑限高架及航片中的浅色屋面。 |
| Johnsonville | [Mobil 联营站照片](https://www.mapquest.com/nz/wellington/mobil-432317329) · [街区航拍](https://www.colliers.co.nz/en-nz/properties/blue-chip-investment/nzl-7-johnsonville-road-johnsonville-wellington/nzl67038462) | 沿 Moorefield Road 斜切，共用加油站前场。仅画能辨认的车道，未向共用场地添加停车位。 |
| Taranaki Street | [15–17 Taranaki Street](https://restaurantguru.com/McDonalds-Taranaki-Street-Wellington) | 沿用 BP Connect – Wakefield 的临街入口，按单行车道调整店后与公寓之间的通道。 |

## 尺度与范围

以 OpenStreetMap 门店点及建筑轮廓定位，再对照 Esri World Imagery 第 19 级航片。下表采用游戏惠灵顿坐标，朝向以角度计。航片检查窗口以门店点为中心，120 米见方。屋顶相对高度来自 Wellington City Council / LINZ Wellington City 2025 DSM（1 米，CC BY 4.0）与邻近街面之差，按米取整。高度不计独立招牌和屋面机房。

| 门店 | 航片中心 X / Z | 旋转角 | DSM 图幅 BQ31_10000 | 主体屋顶约高 |
| --- | --- | --- | --- | --- |
| Bunny Street | 267 / -722 | -35.6 | 0204 | 57 米 |
| Lambton Quay | -88 / -265 | 0 | 0204 | 30 米 |
| Manners Street | -14 / 465 | -22.5 | 0304 | 9 米 |
| Basin Reserve | 302 / 1684 | -11.9 | 0304 | 5 米 |
| Newtown | 382 / 3107 | 14.4 | 0304 | 4 米 |
| Johnsonville | 2402 / -7237 | -9.6 | 0105 | 6–7 米 |

车辆按固定车位随机选型。航片受遮挡的区域按可见端点和车距估算。门窗细分、背立面、屋面设备和招牌样式做了简化。模型表现外观和场地，不模拟点餐流程。


## BP Wakefield 店后车道

[OpenStreetMap 单向车道 666794017](https://www.openstreetmap.org/way/666794017)（© OpenStreetMap contributors，ODbL）有 22 个节点，起点位于 BP 场内靠 Cable Street 的一侧。车辆绕过店北端，沿公寓与店铺之间的通道向南，再沿红楼切角转回 Wakefield Street 侧的场内道路。起终点都在前场内。局部坐标以游戏中的 (364, 496) 为原点，朝向 −21°。

对照用户提供的 2024 年 10 月 Wakefield Street 街景及 Cable Street 侧街景、Esri World Imagery 航片和 LINZ BQ31_10000_0304 高程。公寓临车道一侧按斜边收进，红楼两层共用出口切角。点餐机、付款窗和取餐窗的位置按行车方向估计。黄色边线和箭头用于游戏引导。

`tests/nz-mcdonalds.test.mjs` 沿曲线采样 401 个车身姿态，检查 4.8 × 2 米车身与三栋楼的三角面是否相交，并在车道内抽查左右轮迹的铺装连续性。
