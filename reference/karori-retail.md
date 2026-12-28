# Karori Road 商场、超市及加油站

[商场和 Mobil](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.284562,174.738045) · [BP](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.285033,174.736417) · [Four Square](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.282365,174.745882)

| 门牌 | 建模范围 |
| --- | --- |
| [147 Four Square](https://www.foursquare.co.nz/lower-north-island/wellington/karori) | 临街店面、四坡顶、绿黄雨篷、果蔬架与人行道 |
| 236 Karori Mall · [New World](https://www.newworld.co.nz/lower-north-island/wellington/karori) 和 [Woolworths](https://www.postoffices.co.nz/town/wellington/woolworths-karori-wellington-qmafqfazzpvkhdaj) | 共用商场轮廓、临街廊檐、东侧停车场与车位 |
| [245 Mobil](https://www.mobil.co.nz/en-nz/find-station/station-locations/karori-wellington-mobilkarori-300400042) | 长条雨棚、便利店、洗车棚、前场车位和人行横道 |
| [276 BP 2go](https://karori.org.nz/directory/bp-2go-karori/) | 双排泵岛、便利店、维修工位与后场车位 |

参考 [LINZ Wellington 2025 航片](https://basemaps.linz.govt.nz/v1/link/wellington-2025-0.075m) BQ31_1000_2028、2029、1930 和 [Wellington City 2025 DEM / DSM](https://registry.opendata.aws/nz-elevation/) BQ31_10000_0203。© Wellington City Council，Aerial Surveys 摄制航片，Toitū Te Whenua LINZ 提供，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。建筑轮廓与高程经过简化。沿街立面、标牌位置、店内分隔和车位数量没有逐一实测。未制作店内或地下场景。

商场及两座加油站以 NZTM 1745480、5428190 为测量原点，Four Square 采用 1746211、5428413。局部横轴沿 Karori Road 向东。雨棚四角换算为全国坐标，在燃油索引中校正后再生成泵岛和碰撞物，避免 Mobil 的两条地图记录重复生成。回归测试见 [nz-karori-retail.test.mjs](../tests/nz-karori-retail.test.mjs)。
