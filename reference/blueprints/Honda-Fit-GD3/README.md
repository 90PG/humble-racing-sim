# Honda Fit GD3 1.5W（2004 日规 5MT）

车型编号 `fit01`。2004 年 6 月改款 CBA-GD3，五门前驱。L15A 1496 cm³ 自然吸气，5MT，整备质量 1000 kg。最大功率 110 PS / 5800 rpm，最大扭矩 143 N·m / 4800 rpm。

[四代总览](checks/four-generations.png) · [四角模型](checks/model-oblique.png) · [游戏车库](checks/model-garage.png) · [重建前后](checks/model-comparison.png) · [四视叠图](checks/model-orthographic.png) · [Blender 场景](docs/GD3.blend) · [脚本](docs/model.py) · [车型索引](../README.md)

![同机位实车与游戏模型。上排后斜视，下排前斜视](checks/model-reference.png)

## 车身复核

后窗下沿在离地约 1004 mm 处横向展开，两角沿灯罩内缘抬升。尾灯在腰线处转折，上段向外收尖，下段包到翼子板。牌照槽沿车长方向内收 54 mm，尾门下缘与后杠之间另有一道台阶。后杠在离地 488 mm 处最突出，往下收回。这里的高度和深度均为线稿与照片约束下的建模值。

[头灯上沿](checks/model-revision-headlamp.png)沿机盖接缝向后延伸，在翼子板处收尖，灯罩下缘随前杠转折，内角贴近上格栅。机盖从格栅上沿逐渐放缓，后缘与前风挡之间留出雨刷槽。后侧窗与后窗之间的钣金沿灯尖收口，后杠上沿在灯下转向尾门。车侧重取后视镜、门槛和后侧窗收角，前后轮拱顶部分别为 651、625 mm。两侧玻璃各为一整片。灯罩保留单色外轮廓，省略内部分色及灯芯。

按[侧视线稿](checks/overlay-after-side.png)将车顶钣金最高点设为 1475 mm。短天线单独建模，尖端达到模型总高 1525 mm，倾角按照片估算。

[最新侧面修订](checks/model-revision-profile.png) · [后柱与后杠近景](checks/model-revision-quarter.png) · [两代侧视线稿叠图](checks/bonnet-overlay.png)

| 检查角度 | 91d5081 的 498 面与当前版 | 初始 450 面与当前版 |
| --- | --- | --- |
| 正后与前后斜视 | [正后](checks/model-revision-hatch.png) · [整车](checks/model-revision-comparison.png) | [正后](checks/model-hatch.png) · [整车](checks/model-comparison.png) |
| 实车照片叠图 | [整车](checks/model-revision-photos.png) · [尾门](checks/model-revision-tail.png) · [尾灯](checks/model-revision-lens.png) | [整车](checks/model-photos.png) · [尾门](checks/model-tail.png) · [尾灯](checks/model-lens.png) |

正后对照左旧右新，斜视对照上旧下新，叠图左橙右蓝。另见[转动主灯](checks/model-light.png)、[环绕 36 视角](checks/model-orbit.png)和[四代取点与验收](docs/README.md#同机位验收)。

## 尺寸与版本

| 长 × 宽 × 高 | 轴距 | 前 / 后轮距 | 前后轮胎 | 车身三角面 |
| --- | --- | --- | --- | ---: |
| 3845 × 1675 × 1525 mm | 2450 mm | 1440 / 1430 mm | 185/55 R15 | 500 |

[本田 2004 年发布资料](https://global.honda/jp/news/2004/4040610-fit.html)列出 1.5W FF 的五速手动版。[当年目录](https://www.carsensor.net/catalog/honda/fit/F001/M006G005/)用于确认 5MT、基础车重与车型代码。前后悬约 715 / 680 mm。

默认采用 1.5W 与 1.5S 共用的 15 × 6JJ 选装轮组和后轮盘刹，轮心横向为 ±720 / ±715 mm。参见本田[装备表注 10、11](https://www.honda.co.jp/auto-archive/fit/2005/equipment/)和[规格表尖括号内的尺寸](https://www.honda.co.jp/auto-archive/fit/2005/grade-data/)。车库选「原厂 B · 1.5W」和 14 英寸即可查看发布照中的银色五辐及 175/65 R14 轮胎。[两种轮面](docs/README.md#原厂轮组) · [14 英寸与发布照对比](checks/model-reference-14.png)

## 四视图与改款细节

- 本田[发布图册](https://global.honda/jp/news/2004/4040610-fit/image_download.html)的第 61–63 项分别为[正视](front.png)、[侧视](side.png)、[俯视](top.png)。原件为 `source-am-fi0406061.eps` 至 `source-am-fi0406063.eps`。以 480 dpi 按 EPS 边界转图，左上角为像素原点，依次取框 (0,0,1215,878)、(0,137,2263,1085)、(0,0,2182,1082)。轮距 1455 / 1445 和车长 3845 对应普通包围。
- [后视](rear.png)借用同代五门 [GD 四视图](source-fit-gd-four-view.gif)，只取尾门、灯位和车身宽度。2002 年 EPS 及尺寸图保留作改款前对照。校准参数见 [stations.py](docs/stations.py)。
- [1.5W 前斜照](photos/front-1.5w-2004.jpg)、[1.5A 后斜照](photos/rear-1.5a-2004.jpg)与 [1.3A 灯罩近照](photos/tail-1.3a-2004.jpg)对应本田图册第 26、21、48 项。[改款发布资料](https://global.honda/jp/news/2004/4040610-fit.html)将 1.5A 与 1.5W 列入同一组普通包围，尾门扰流板在 1.5A 为选装、在 1.5W 为标配。后斜照用来核对灯组、尾门和后杠，顶翼以 1.5W 前斜照可见的翼端与俯视轮廓为准。
- 前后斜照用近侧两轮心、四轮接地处、车顶和牌照估计各自的机位，车尾放大图直接裁自同一投影。尾灯特写另按后窗下沿、牌照槽和腰线估计机位，保留原图比例。叠图中的蓝线表示材质边界和外轮廓，车漆内部的台阶要结合[明暗变化](checks/model-light.png)和[游戏网格射线检查](../../../tests/fit-mesh.test.mjs)判断。

## 四代取点

[四视图取点记录](docs/测量取点.md)

## 验收与复现

四车共用 [model.py](docs/model.py)，各自的 `docs/stations.py` 保存取点。下列命令使用项目的 Blender 后台入口，将工作区脚本的输出放进独立目录。投影脚本需能解析 Playwright，可通过 `CHROMIUM` 指定浏览器可执行文件。

```sh
fit=reference/blueprints/Honda-Fit-GD3
o=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$fit/docs/model.py" -- "$o"
cmp "$o/fit-mesh.mjs" src/js/simulation/vehicle-dynamics/fit-mesh.mjs
node "$fit/docs/assembly.mjs" "$o/game"
node "$fit/docs/checks.mjs" "$o"
node --test tests/fit-mesh.test.mjs tests/fit-wheels.test.mjs tests/vehicle-windows.test.mjs tests/vehicle-dimensions.test.mjs tests/wheel-fitment.test.mjs tests/traffic-body.test.mjs tests/car-catalog.test.mjs
```

四代总图和初始版对照使用 `e3486a7`，与改动前游戏文件和核准快照的输出一致。要复现这组对照，可在上面的命令之后运行以下步骤。Node 在独立进程中替换飞度网格的导入路径，其他代码和原厂轮组保持一致。

```sh
git show e3486a7:src/js/simulation/vehicle-dynamics/fit-mesh.mjs > "$o/old.mjs"
cat > "$o/use-old.mjs" <<'JS'
import {registerHooks} from 'node:module';
registerHooks({resolve(spec,ctx,next){
  if(spec.endsWith('/fit-mesh.mjs'))return {url:new URL('old.mjs',import.meta.url).href,shortCircuit:true};
  return next(spec,ctx);
}});
JS
node --import "$o/use-old.mjs" "$fit/docs/assembly.mjs" "$o/old"
node "$fit/docs/checks.mjs" "$o" "$o/old"
```

将上面命令的 `e3486a7` 换成 `91d5081`，在独立目录复现本轮对照，比较图按 `model-revision-*.png` 命名。

四份场景内嵌各自线稿，导出目录下的 `车型代码/checks/` 保存验收图。核对后再同步回各车型目录。
