# 改装分享格式 v1

在主菜单的车库打开任意车型的改装页，选择「分享 / 导入」。二维码图片和 JSON 携带相同的数据，均可离线接收。二维码内是 JSON 文本，接收时选择保存下来的原图。图片最大 10 MiB，JSON 最大 32 KiB。接收方先核对车型、差异和跳过的字段，再应用。撤销按钮仅在本次应用结果仍显示时可用。

下面的最小方案只修改 E90 的冷胎压与车漆。

```json
{
  "format": "feichi.garage",
  "version": 1,
  "revision": 0,
  "car": "e90",
  "setup": { "psi": 27.5 },
  "paint": { "paint": "#3266bb" }
}
```

## 兼容规则

- 车型使用车库 ID。旧 ID 通过 CAR_RENAME 映射。拒绝未知车型、未知主版本和其他文件格式。禁止按当前选车猜测目标。
- 新增可选字段只增加 revision，旧版读取器忽略不认识的字段并提示。缺失的字段保留接收车的设置。完整导出需显式携带原厂值，颜色和独立部件用 null 清除覆盖。
- v1 的字段名、单位、档位含义和枚举 ID 固定。若本地存档改名或单位变化，调整 garage-share.mjs 的双向映射，保留 v1 样例回归测试。若协议语义必须改变，增加主版本并保留旧读取器，不要复用旧字段表达新含义。
- setup 使用 SETUP_FIELDS 合法域。psi 为冷胎压，ride 为毫米，toeF/R 和 camF/R 为相对原厂的角度，wF/R 为相对轮组的 10 mm 步数，rimF/R 为英寸（0 表示默认）。wheels 由前后基准胎规用 ` | ` 连接。rimStyle 和 tire 用稳定字符串，轮组目录下标、轮径步数、配方下标均不传输。
- upgrades 使用 p、w、b、l、s 表达动力、减重、刹车、差速器及悬挂档位。paint 按部位传 #rrggbb，appearance 包含可用的驾驶员、尾翼、硬顶、拉花、涂装设置，parts 是车型独立的零件槽位。
- R53、R56、F56 的 Cooper S 与 JCW 从 revision 1 起支持 `appearance.racingStripe`。值为 `none` 时关闭，`bonnet-white` 等代表机盖条纹，`full-red` 等代表贯穿条纹。颜色限 `white`、`black`、`red`。不带此字段的旧配置保留原车条纹。其他车辆的 `appearance.stripes` 仍为布尔开关。
- F60 Countryman JCW 从 revision 2 起支持 `appearance.racingStripe` 的 `none`、`sport-black`（3A7）和 `sport-red`（3A8）。机盖和车侧成套切换。`paint.roof` 还可传 `body` 让车顶、镜壳和原厂翼跟随车身改色，传 `null` 恢复辣椒红。轮毂用 `factory` 至 `factoryE`，对应两款 529、523 和两款 536。
- 参数超出当前合法域、零件停用或车型不支持时保留对应本地值并提示。刹车与轮组等组合无法安全适配时拒绝整次应用。不同版本的动力学和车辆数据仍可能影响驾驶表现。

## 验证

运行 `node --test tests/garage-share.test.mjs`，再对已构建的网页运行 `python3 tests/garage-share.py http://127.0.0.1:8137/`。
