// 路面参数：峰值附着系数（mu）、滚阻减速度（rollDrag，m/s²）、胎侧偏曲线尺度（slide）、
// 滑动/峰值摩擦比（slideGrip：完全抱死或大侧偏角滑移时保留的附着比例）和轮胎载荷敏感性（loadSens）。
// slide 同时决定侧偏曲线与纵向滑移率曲线的峰值位置：峰值侧偏角 ≈ atan(1.66·slide)，峰值滑移率 ≈ 0.83·slide+0.03。
// 轮胎载荷偏离静态值越多单位附着越低（二次损失 loadSens·Δ²，柏油胎明显、松散路面弱），所以横向载荷再分配会损失总抓地，
// 侧倾刚度分配（rollF）也因此能够调校前后平衡。brake 仅供自动驾驶规划制动距离使用，车辆物理中的制动力完全由轮胎滑移率决定。
const SURFACE_DEFAULTS={
  circuit:{mu:1.42,rollDrag:.18,brake:1.00,slide:.085,slideGrip:.80,loadSens:.07,label:'场地柏油'}, // 热熔光头胎峰值纵滑附着 ~1.4，峰值侧偏角 ~8°
  tarmac: {mu:1.25,rollDrag:.22,brake:1.00,slide:.13, slideGrip:.80,loadSens:.10,label:'柏油'},      // 高性能公路胎 ~1.2，峰值侧偏角 ~12°
  wet:    {mu: .88,rollDrag:.28,brake:.82, slide:.16, slideGrip:.70,loadSens:.10,label:'湿柏油'},    // 湿滑 ~0.9（aquaplaning 前），抱死后损失更大
  gravel: {mu: .86,rollDrag:.34,brake:.78, slide:.27, slideGrip:.88,loadSens:.04,label:'碎石'},      // 松散砾石（拉力胎嵌石推进 ~0.85-0.9），大侧偏滑移 ~24°
  snow:   {mu: .52,rollDrag:.55,brake:.62, slide:.32, slideGrip:.86,loadSens:.04,label:'积雪'},      // 压实雪/钉胎 ~0.5
  mud:    {mu: .50,rollDrag:.70,brake:.64, slide:.34, slideGrip:.86,loadSens:.04,label:'泥泞'},
  ice:    {mu: .30,rollDrag:.15,brake:.42, slide:.38, slideGrip:.82,loadSens:.06,label:'薄冰'},      // 冰面 0.25-0.35（钉胎上限）
  grass:  {mu: .50,rollDrag: .80,brake:.68,slide:.30, slideGrip:.86,loadSens:.04,label:'草地'}       // 草皮牵引弱、滚阻大（实测软草 Crr≈0.08 → 0.8 m/s²）
};

export { SURFACE_DEFAULTS };
