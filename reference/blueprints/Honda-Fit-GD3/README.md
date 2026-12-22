# Honda Fit GD3 1.5W（2004 日规 5MT）

车型编号 `fit01`。2004 年 6 月改款 CBA-GD3，五门前驱。L15A 1496 cm³ 自然吸气，5MT，整备质量 1000 kg。最大功率 110 PS / 5800 rpm，最大扭矩 143 N·m / 4800 rpm。

[四代总览](checks/four-generations.png) · [四角模型](checks/model-oblique.png) · [前灯调整对比](checks/model-headlights.png) · [重建前后](checks/model-comparison.png) · [四视叠图](checks/model-orthographic.png) · [Blender 场景](docs/GD3.blend) · [脚本](docs/model.py) · [车型索引](../README.md)

![GD3 重建](checks/model-oblique.png)

## 尺寸与版本

| 长 × 宽 × 高 | 轴距 | 前 / 后轮距 | 前后轮胎 | 车身三角面 |
| --- | --- | --- | --- | ---: |
| 3845 × 1675 × 1525 mm | 2450 mm | 1455 / 1445 mm | 175/65 R14 | 450 |

[本田 2004 年发布资料](https://global.honda/jp/news/2004/4040610-fit.html)列出 1.5W FF 的五速手动版。[当年目录](https://www.carsensor.net/catalog/honda/fit/F001/M006G005/)用于确认 5MT、车重与车型代码。[本田同代 1.5W 手动规格](https://www.honda.co.jp/auto-archive/fit/2007/grade-data/index.html)用于核对轮胎、轮距及传动比。前后悬约 715 / 680 mm，前后轮心横向为 ±727.5 / ±722.5 mm。

## 四视图与改款细节

- 本田[发布图册](https://global.honda/jp/news/2004/4040610-fit/image_download.html)的第 61–63 项分别为[正视](front.png)、[侧视](side.png)、[俯视](top.png)。原件为 `source-am-fi0406061.eps` 至 `source-am-fi0406063.eps`。以 480 dpi 按 EPS 边界转图，左上角为像素原点，依次取框 (0,0,1215,878)、(0,137,2263,1085)、(0,0,2182,1082)。轮距 1455 / 1445 和车长 3845 对应普通包围。
- [后视](rear.png)借用同代五门 [GD 四视图](source-fit-gd-four-view.gif)，只取尾门、灯位和车身宽度。2002 年 EPS 及尺寸图保留作改款前对照。校准参数见 [stations.py](docs/stations.py)。
- [1.5W 前斜照](photos/front-1.5w-2004.jpg)核对上格栅、前灯和五辐轮面。[1.5A 后斜照](photos/rear-1.5a-2004.jpg)与 [1.3A 灯罩近照](photos/tail-1.3a-2004.jpg)核对同年普通版后杠、尾灯包角和尾门开口。对应本田图册第 26、21、48 项。大灯下沿按正视图降到约 587 mm，向翼子板一侧上收。短机盖在灯肩处横向转折，灯下沿前杠保留一道折线。

## 验收与复现

四车共用 [model.py](docs/model.py)，各自的 `docs/stations.py` 保存取点。下列命令使用项目的 Blender 后台入口，将工作区脚本的输出放进独立目录。投影脚本需能解析 Playwright，可通过 `CHROMIUM` 指定浏览器可执行文件。

```sh
fit=reference/blueprints/Honda-Fit-GD3
o=$(mktemp -d)
python3 tools/blender-bg.py --factory-startup --python-exit-code 1 -P "$fit/docs/model.py" -- "$o"
cmp "$o/fit-mesh.mjs" src/js/simulation/vehicle-dynamics/fit-mesh.mjs
node "$fit/docs/assembly.mjs" "$o/game"
node "$fit/docs/checks.mjs" "$o"
node --test tests/fit-mesh.test.mjs tests/vehicle-windows.test.mjs tests/vehicle-dimensions.test.mjs tests/wheel-fitment.test.mjs tests/traffic-body.test.mjs tests/car-catalog.test.mjs
```

本轮对照的旧网格来自 `e3486a7`，与改动前游戏文件和核准快照的输出一致。要复现左右对照，可在上面的命令之后运行以下步骤。Node 在独立进程中替换飞度网格的导入路径，其他代码和原厂轮组保持一致。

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

四份场景内嵌各自线稿，导出目录下的 `车型代码/checks/` 保存验收图。核对后再同步回各车型目录。
