// Toyota Crown Majesta S180。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。

export default {
  majesta04:{
    rimColor:0xbfc3c4,sill:.17,frontSill:.18,sideTaper:.058,archLiners:true,archMargin:.024,
    body:[[-2.475,.62,.694],[-2.12,.868,.965],[-1.72,.8975,1.01],[-1.425,.8975,.985],
      [.98,.8975,.938],[1.425,.8975,.884],[1.91,.887,.842],[2.475,.65,.716]],
    rearProfile:{corner:.31,followShoulder:true,
      rows:[[1.01,.088],[.884,.088],[.76,.06],[.625,0],[.34,.018],[.25,.105],[.17,.105]]},
    noseSlope:[.205,.13],valanceInset:.045,
    noseEdge:[[0,2.475],[.37,2.475],[.63,2.448],[.79,2.31],[.855,2.10]],
    cabin:[[.938,.789,-1.72,.98,.763,1.01],[1.465,.558,-1.13,.125,.552,1.415]],
    roofline:[[.98,.938],[.53,1.19],[.20,1.412],[-.15,1.452],[-.52,1.465],[-.91,1.44],[-1.13,1.415],[-1.72,1.01]],
    glassRoof:[0,6],roofBevel:[.054,.028],glassBow:[.16,.084],
    sideGlass:[[.839,1.015],[.51,1.178],[.18,1.379],[-.14,1.417],[-.53,1.431],[-.91,1.406],[-1.095,1.377],[-1.257,1.278],[-1.361,1.14],[-1.33,1.056]]
  },
  // 2008 Corolla Ascent ZRE152R，前期三厢。侧视按轴距 2600，正、后视按车宽 1760 mm。
  // https://www.the-blueprints.com/blueprints/cars/toyota/23309/view/toyota_corolla_sedan_2007/
  // https://www.carsales.com.au/research/toyota/corolla/2008/ascent/3e282d7d-dfd2-4eb8-9759-0c26d2d5b086/
};
