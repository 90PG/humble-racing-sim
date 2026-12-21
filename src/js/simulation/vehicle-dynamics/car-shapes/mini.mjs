// MINI Cooper S（R53）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。

export default {
  r53:{
    rimColor:0xc9cbd0,roofColor:0xf2ede3,sill:.184,frontSill:.174,sideTaper:.09,
    archLiners:true,archMargin:.021,archTrim:.035,paintRoughness:.46,headIntensity:.56,
    body:[[-1.7795,.648,.965],[-1.634,.844,.965,.102,.223],
      [-1.298,.844,.96,.1,.218],[.748,.844,.941,.091,.199],
      [1.36,.844,.873,.06,.131],[1.634,.844,.81,.031,.068],[1.8755,.713,.704]],
    rearProfile:{curve:[.318,.077],corner:.128,followShoulder:true,shoulderZ:-1.488,
      rows:[[.965,.173],[.842,.026],[.742,.016],[.59,.0008],[.536,0],[.184,.019]]},
    noseProfile:{
      z:1.8755,bend:.676,curve:[.431,.106],corner:.207,
      outline:[[.514,.619,.662],[.544,.568,.714],[.605,.537,.744],
        [.676,.55,.731],[.716,.594,.691],[.727,.628,.656]],
      rows:[[.704,.194],[.478,.052]],
      bumper:[[.288,0],[.599,.091],[.732,.157],[.834,.254]],inset:.017
    },
    screenPlan:[.18,.155,.101,.084],rearGlassHalfWidth:.615,
    cabin:[[.941,.716,-1.488,.748,.72,.965],[1.428,.532,-1.213,.357,.539,1.379]],
    roofline:[[.748,.941],[.357,1.366],[.177,1.409],[-.212,1.428],
      [-1.038,1.42],[-1.213,1.379],[-1.488,.965]],
    glassRoof:[0,5],roofRoll:[1.33,.55],
    sideGlass:[[.748,.941],[.357,1.366],[-1.213,1.379],[-1.488,.965]]
  },
  f60jcw:{
    // F60 Countryman JCW. Upright greenhouse, short overhangs and broad wheel arches follow the 2019 body dimensions.
    roofColor:0x20242a,rimColor:0x25292e,sill:.204,sideTaper:0,roundedArches:true,headIntensity:.52,
    body:[[-2.1495,.43,.525],[-1.62,.891,.965],[-1.335,.911,.932],[1.335,.911,.875],[1.72,.904,.843],[2.1495,.55,.578]],
    cabin:[[.943,.851,-1.62,1.012,.82,.965],[1.557,.638,-.91,-.105,.632,1.548]],
    windscreen:[1.012,.675,1.30,1.557],
    roofline:[[1.012,.943],[1.125,1.025],[.48,1.451],[.34,1.535],[.18,1.557],[-.89,1.548],[-1.34,1.507],[-1.55,1.455],[-1.62,.965]],
    glassRoof:[0,7],
    sideGlass:[[.888,.981],[.76,1.112],[.36,1.399],[.17,1.469],[-.79,1.469],[-1.15,1.414],[-1.39,1.292],[-1.43,1.197],[-1.34,1.064]]
  },
  r1:motorcycleShape('r1'),
  cf450sr:motorcycleShape('cf450sr'),
  zx820rr:motorcycleShape('zx820rr'),
  mt03:motorcycleShape('mt03'),
  mtb:mtbShape(),
};
