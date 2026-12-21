// Audi A3 Sportback 拉力版。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。

export default {
  a3rally:{
    rimColor:0xe1e2de,
    sill:.243,sideTaper:0,archLiners:true,
    body:[[-2.120,.84,.91],[-1.79,.985,.97],[1.79,.985,.88],[2.223,.825,.765]],
    cabin:[[.924,.754,-1.87,1.02,.784,.929],[1.426,.631,-1.36,.279,.671,1.426]],
    roofline:[[1.02,.89],[.22,1.426],[-1.30,1.426],[-1.89,.922]],
    glassRoof:[0,2],
    wing:[-1.80,1.477,.59]
  },
  // E60 LCI, E46 facelift, E82 and E87 LCI. The coupés have a lower,
  // inset greenhouse. The short hatch keeps its roof over the rear axle.
  // 2009 BMW 5 Series Sedan p. 28，按 535d 的轴距和车高校准侧视图。
  // https://www.auto-brochures.com/makes/BMW/5%20Series/BMW_US%205Series_2009.pdf#page=28
  // deck.glassEdge 为后窗下沿从中心到 C 柱的 [x, y, z]，与行李厢盖共边。
};
