# 东京全市地图指南

东京已并入日本全国连续地图。按 [README 的本地日本站说明](./README.md#在东京复查一处道路) 启动，在东京出发。以下保留早期单城模型的制作记录，当前数据管线见[日本全国地图](./tools/japan-map.md)。

## 路网与地形

- **数据管线**见 [tools/tokyo-map.md](./tools/tokyo-map.md)（下载、MD5、再生成命令、许可）。导入脚本是 `tools/import-tokyo.py`（UTM 54N，原点東京駅）与 `tools/import-tokyo-terrain.py`（Copernicus GLO-90，180 m 网格）。
- **驾驶重点**：首都高湾岸线与彩虹大桥是 OSM 里的真实高架，匝道单向上/下；山手线内侧路网按 9 m 细样点建块（061-city 的 `dense` 窗口），外围 19 m；西部奥多摩山地沿用 DEM 高程，峠路有真实纵坡。
- **大地图**按 `Tab`：低倍显示都界与主干道，高倍显示街道；点道路传送（需 `cityInside` 在界内），点地标导航。导航走 061 `cityNavPath`（A*，共享节点 + 单行方向），高架不吸车（高度差打分）。

## 地标外观件

七个手工模型声明在 [062-tokyo-landmarks.js](./src/js/062-tokyo-landmarks.js) 的 `TOKYO_LANDMARKS`（锚点 x/z 为投影米坐标，`driveX/driveZ` 是导航落点，`rx/rz` 抑制该处 OSM 通用方块）：東京タワー（333 m，国际橙与白交替涂装）、東京スカイツリー（634 m，三脚收圆）、東京駅丸ノ内駅舎（赤煉瓦双穹顶）、国会議事堂（中央塔 65.6 m）、レインボーブリッジ（白主塔 + 主缆吊索；桥面本身是 OSM 湾岸线高架，外观件只做塔缆）、浅草寺（雷門 + 本堂 + 五重塔）、明治神宮大鳥居（日本最大木造鸟居）。

建模做法与北京 062 一致：纯参数化几何 + `mergeGeo` 合并，材质共享。塔类用 `tokyoLattice`（逐级收分塔柱 + 层间交叉斜撑）， Rainbow 桥在模型内部按桥轴角 `rotateY` 摆放。

## 修改与验收

```sh
WEB_SITE=japan node build.js --web .local-japan-web
node verify.js
```

`verify.js` 的「城市地图导航」用合成路网走真实 navSetPOI→cityNavPath 链路（平交跨路、单行禁入、高度感知最近样点）；「城市地图真实数据」解包 src/data/tokyo.js 抽检量级、字段口径、共享节点焊点、53 区划与地形覆盖。浏览器内从東京駅发车，重点检查：丸之内站舍周边细节街区、首都高匝道上下、彩虹大桥（湾岸线高架过桥）、浅草寺与晴空塔地标、奥多摩山地纵坡，以及大地图点导航后的 reroute。
