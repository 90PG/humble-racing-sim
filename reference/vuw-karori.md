# VUW Karori 旧校区

[驾车到 Donald Street](http://127.0.0.1:8137/?stage=nz-wellington&drive=manual&autostart=1&at=-41.2855555,174.7428025) · [模型](../src/js/world/062-wellington-landmarks.js) · [测试](../tests/nz-vuw.test.mjs)

按 [Wellington City Council 的许可记录，第 150 页](https://wellington.govt.nz/-/media/your-council/about-the-council/information-requests/2023/irc-4172-publicly-notified-resource-consents.pdf#page=150) 和 2025 年 10 月 24 日的[航片图幅 BQ31_1000_2029](https://nz-imagery.s3-ap-southeast-2.amazonaws.com/wellington/wellington_2025_0.075m/rgb/2193/BQ31_1000_2029.json)确定留存范围。保留西侧空地。院落和建筑随惠灵顿校园组加载，无新增地图标记。

采用 [LINZ 公开地形数据](https://registry.opendata.aws/nz-elevation/) Wellington City 2025 的 1 米 DEM 和 DSM，图幅 BQ31_10000_0203。航片与测高数据来自 Wellington City Council，经 Toitū Te Whenua LINZ 提供，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。局部原点为 NZTM 1745890、5428060，高程基准 177 米。沿 Donald Street 向南为局部 +Z，朝街道为 +X。

| 留存建筑 | 局部测点 X、Z（米） | 屋面绝对高程约值（米） |
| --- | --- | --- |
| Allen Ward VC Hall 礼堂 / 临街舞台塔 | 26, 4 / 39, 4 | 184.9 / 186.1 |
| Tennant Block 单坡屋顶两端 | 8, −31 / 20, −31 | 181.2 / 182.3 |
| Oldershaw 八角楼屋脊中心 | −28, −48 | 180.9 |

参考 [Architectural Centre 的建筑说明](https://architecture.org.nz/centre-advocacy/karori-teachers-college/ktc-description-of-the-buildings/)制作混凝土框架与内凹窗带。立面配色、门窗分格、台阶、树木和车位根据航片与建筑特征简化。未建室内。

## Donald Street 北侧和西侧坡地

由 `KARORI_DONALD` 替换 28 条原始建筑记录，沿用上述坐标轴和高程数据，补充航片 BQ31_1000_2030。学校、游泳馆、坡下住宅和西侧街区各用独立标高。保留学校内院、两组住宅间的停车通道和旧校区西侧空地。

- [Karori Normal School](https://www.educationcounts.govt.nz/find-school/school/profile?school=2874) 的两层教学楼参考 [Prolam 的立面实拍](https://www.prolamnz.com/inspiration/case-studies/karori-normal-school)，处理深色竖板、窄窗、木框和竖排校名。其余教学楼按航片拆分，门窗和连廊做了简化。
- [Karori Pool](https://karori.org.nz/directory/karori-swimming-pool/) 的单坡屋面由西向东从约 175 米升至 179 米，入口参考[商会照片](https://karori.org.nz/wp-content/uploads/Karori-Swimming-Pool-entrance.jpg)。楼梯和栏杆适配游戏地面。
- 西侧住宅及附属长屋、Donald Street 对街住宅按航片轮廓、屋顶分区和测高近似还原。立面、植被和细部为简化表达，未制作室内。照片仅作参考。
