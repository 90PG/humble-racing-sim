import {f60Mesh,f60Roofline,f60SideGlass} from '../f60-mesh.mjs';
// MINI Cooper S（R53）和 Countryman JCW ALL4（F60）。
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
    mesh:f60Mesh,roofline:f60Roofline,sideGlass:f60SideGlass,
    roofColor:0x20242a,rimColor:0x25292e,blackMirrors:true,sill:.165,archLiners:true,headIntensity:.52,
    body:[[-2.128,.485,.509],[-1.335,.911,1.084],[1.335,.911,.978],[2.171,.485,.509]],
    cabin:[[1.021,.877,-1.91,.825,.877,1.1],[1.51,.665,-1.56,.33,.645,1.472]],
    windscreen:[1.033,.765,1.125,1.557,.586,.53],
    headCenter:[.676,.795,1.872],rearIndicator:[.714,.88,-2.011]
  }
};
