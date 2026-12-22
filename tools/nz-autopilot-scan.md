# 新西兰自动驾驶脱线复查

## 复现与修复

在 `7ec8690` 上，惠灵顿固定种子的 12 分钟漫游测试记录到 6 次偏航复位。最早的异常发生在 Aotea Quay 附近。旧测试按水平距离选择最近的中心线，车身高度在约半秒内从 1.2 米升到 8.3 米，随后发生侧翻。改用游戏的 `preparePlayerMotion`、`stepFleet` 和 `finishPlayerMotion` 后，同一条 8.65 公里路线通过。这个对照说明旧测试会制造假台阶，不能把原来的记录都算成游戏中的道路缺陷。

导航另有两处可独立复现的问题。车辆离当前路线窗口超过 40 米时，全线搜索曾每五点取一点并忽略高度，可能把桥下车辆定位到桥面。现在逐点检查可能落在搜索半径内的候选，沿用局部跟踪的高度和朝向判断。更换路线时也会清除旧路线的偏航计时、复位次数和里程参考，避免刚换路线就触发恢复。

## 全国抽测

- 对 16 个区域包逐区建图，筛选水平间距不超过 6 米且高差至少 4 米的桥隧与地面道路样点对。将真实样点放入合成路线的两个远端索引，分别从上下两层测试重新定位。4214 对、8428 次定位全部通过。区域重叠处可重复计数，Tasman 和 Nelson 没有符合筛选条件的样点对。
- 在 16 个大区各自默认起点，使用固定种子、默认 C6 Z06 和玩家车辆物理，每区模拟 3 分钟。严格检查倒车脱困、卡住、复位、跳段、长时间驶出路面和偏航恢复。临时偏离车道中心与触发偏航恢复分别统计。
- 测试未加入其他车流，未遍历全部路线、车型、天气和在线换图组合。强制脱线单独运行，预期触发一次恢复。

各区行驶里程合计 70.31 公里，未触发上述恢复事件。表中横向偏差是驾驶控制器相对于导航参考线的逐帧最大绝对值，包括起步、掉头和路口转弯。

|大区|分层样点对|实际行驶公里|最大横向偏差（米）|
|---|---:|---:|---:|
|northland|187|3.32|6.00|
|auckland|1688|4.70|2.56|
|waikato|509|4.12|2.56|
|bay-of-plenty|88|3.83|5.41|
|gisborne|19|4.89|1.70|
|hawkes-bay|6|4.48|2.60|
|taranaki|6|4.28|2.59|
|manawatu|76|4.57|3.20|
|wellington|1290|4.02|3.70|
|tasman|0|4.54|1.82|
|nelson|0|5.33|2.91|
|marlborough|137|3.65|3.39|
|west-coast|64|4.60|3.38|
|canterbury|96|4.32|3.54|
|otago|36|4.61|2.39|
|southland|12|5.05|4.41|

## 复跑

在项目根目录运行，使用本机的全国地图包。默认惠灵顿长测保留原来的地图输入以复现相同路线。`--region` 使用大区默认起点、900 米高程和对应地图包，惠灵顿另加载城市叠加路网。

```sh
node --test tests/nav-search.test.mjs tests/nz-pilot.test.mjs
node harness/roam-soak.js --minutes 12 --strict --quiet
node harness/roam-soak.js --minutes 3 --force-offroute --strict --quiet
node --max-old-space-size=5700 harness/wellington-seams.js --scan-nz /tmp/nz-roads.json --nav-layers --strict
for region in $(node -p "require('./tools/nz-regions.json').prefectures.map(r=>r.id).join(' ')"); do
  node harness/roam-soak.js --region "$region" --minutes 3 --strict --quiet --json "/tmp/drive-$region.json" || break
done
```
