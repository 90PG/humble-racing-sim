## Blender 后台任务

在这台 Mac 上，优先单独运行 `/Users/junhao/.codex/blender-racing/export Honda-Integra-DC5`，把末尾参数换成车型在 `reference/blueprints` 下的目录名。使用完整绝对路径，不加其他参数。最后一行是本次独立导出目录，核对结果后再将需要的文件同步回项目。

该启动器只运行已核准的本地脚本和底图快照。新车型、脚本变更、底图更新或自定义参数需要单独审核。不要自动修改授权规则或快照。需要运行当前工作区脚本时，按现有审批流程使用 `python3 tools/blender-bg.py …` 代替 `blender -b …`。若 Metal 不可用，不要直接重试 Blender。
