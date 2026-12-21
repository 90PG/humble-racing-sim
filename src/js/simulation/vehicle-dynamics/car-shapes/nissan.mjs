// Nissan Pulsar GTI-R 与 Skyline GT-R R33（sport95）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。

export default {
  gtir:{
    // N14 three-door body, 3975 mm overall and 2430 mm axle spacing.
    rimColor:0xbfc3c6,sill:.175,frontSill:.16,sideTaper:.018,archLiners:true,
    headCenter:[.60,.55,1.985],rearIndicator:[.704,.736,-1.856],
    body:[[-1.945,.76,.922],[-1.605,.845,.943],[1.615,.845,.802],[2.03,.732,.735]],
    noseEdge:[[0,2.03],[.37,2.03],[.736,1.995],[.835,1.91]],
    rearProfile:{corner:.196,curve:[.48,.027],
      rows:[[.922,.063],[.61,.048],[.55,0],[.29,.012],[.175,.062]]},
    cabin:[[.832,.755,-1.87,.764,.75,.92],[1.364,.62,-1.43,.043,.65,1.37]],
    roofline:[[.764,.83],[.043,1.364],[-.68,1.385],[-1.43,1.37],[-1.87,.92]],
    glassRoof:[0,3],
    sideGlass:[[.634,.879],[.029,1.32],[-1.316,1.322],[-1.577,.984],[-1.54,.96]],
    // Fixed GTI-R high wing. Both supports sit on the tailgate within its width.
    spoiler:{z:-1.598,y:1.396,base:1.396,span:.698,rise:.082,chord:.18,sweep:.028,thickness:.018}
  },
  // 1997 年 8 月日规前期型。四视图、灯座与尾翼取点见 reference/blueprints/Honda-Civic-EK9。
  sport95:{
    rimColor:0xa7aab0,sideTaper:.054,sill:.252,frontSill:.146,rockerHeight:.148,archLiners:true,archMargin:.022,
    body:[[-2.366,.733,1.021],[-1.775,.89,1.033,.124,.268],[.746,.89,.938,.113,.203],
      [1.312,.89,.888,.077,.16],[1.819,.89,.804,.045,.087],[2.309,.784,.668]],
    rearProfile:{corner:.234,followShoulder:true,
      rows:[[1.021,.128],[.927,.096],[.765,.079],[.707,.072],[.65,0],[.499,.005],[.322,.091]]},
    noseSlope:[.168,.089],valanceInset:.034,noseEdge:[[0,2.309],[.399,2.309],[.693,2.257],[.865,2.013]],
    cabin:[[.938,.761,-1.775,.746,.766,1.033],[1.36,.554,-.897,.184,.572,1.303]],
    roofline:[[.746,.938],[.245,1.267],[.127,1.325],[-.124,1.357],[-.384,1.36],
      [-.69,1.346],[-.902,1.309],[-1.775,1.033]],
    glassRoof:[0,6],roofBevel:[.057,.031],glassBow:[.193,.073],
    sideGlass:[[.641,.958],[.204,1.223],[.047,1.272],[-.163,1.284],[-.41,1.28],
      [-.614,1.246],[-.863,1.151],[-1.079,1.041],[-1.093,1.024],[-1.024,1.016]],
    spoiler:{z:-2.104,y:1.168,base:1.006,span:.777,rise:.004,chord:.114,sweep:.357,thickness:.018}
  },
  // W211 E55 AMG  https://getoutlines.com/blueprints/3404/2003-mercedes-benz-e-class-w211-e-55-amg-sedan-blueprints
};
