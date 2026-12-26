# MX-5 NC1 / NC2 / NC3 软顶动作计划

## 已接入的第一版

- [x] 默认开篷。按 O 或点 HUD 软顶按钮，开篷约 2.4 秒，闭篷约 2.8 秒。游戏把侧窗操作合并进同一次输入，开篷前先降窗，闭篷后再升窗。动作期间忽略重复输入，完成后提示。换车时让旧车到达目标姿态并取消旧提示。
- [x] 以原有两端造型和三个中间姿态控制 Z 形折叠。前横梁后移，双侧连杆折起，后窗和胶条一起转平，篷布收进防滚架后方。沿用原车壳的收纳台面，保持 smooth yet angular。
- [x] 三款车按 60 Hz 采样开篷过程，检查头盔和防滚架间隙、后窗形状、重复触发和换车。运行 `node --test tests/vehicle-dimensions.test.mjs`。开闭篷共用同一条轨迹。

## 实车依据与待校准项

[马自达 2006 年款发布资料](https://filecache.mediaroom.com/mr5mr_mazdaca/184559/download/MX-5_Limited_NY_release_Eng.pdf#page=5)确认 Z 形折叠和中央锁扣。[2012 年款操作指南](https://www.mazdausa.com/siteassets/pdf/owners-optimized/2012/mx5-miata/2012-mx-5-smart-start-guide.pdf#page=9)说明如何解锁、向后拉动前缘、引导后窗折入和按下锁止。实车需要单独操作侧窗。当前连杆长度、转轴和时长均为游戏估算。

- [ ] 对照 [Mazda USA 手动软顶视频](https://www.youtube.com/watch?v=ETPxciyl4Cc) 和固定侧面、后斜视实拍逐帧记录时间码。核对前缘最高点、后窗落位、篷布折痕和收纳锁止。排除电动硬顶版本。
- [ ] 检查暂停恢复、座舱和追尾视角，评估停车限制与独立侧窗控制。保留已校准的软顶落点、后备箱弧度、后轮拱和尾灯。
- [ ] 补中央锁扣、挡风板动作、布料声和锁止声，再评估驾驶员伸手动作、联机同步和其他代 MX-5。

[软顶模型](../src/js/presentation/three-renderer/nc-soft-top.mjs) · [后舱曲面](../src/js/simulation/vehicle-dynamics/car-shapes/nc-deck.mjs) · [车型配置](../src/js/simulation/vehicle-dynamics/car-shapes/mx5.mjs)
