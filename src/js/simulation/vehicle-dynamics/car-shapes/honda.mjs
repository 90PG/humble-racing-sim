// Honda Integra/Civic 系与 A6 CL7 Accord（含 notchbackPlan 共用尾杠规划）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {dc2r96Shape} from '../dc2r96-mesh.mjs';
import {dc2Shape} from '../dc2-mesh.mjs';
import {db8r96Shape} from '../db8r96-mesh.mjs';
import {db8Shape} from '../db8-mesh.mjs';
import {dc5Shape} from '../dc5-mesh.mjs';
import {dc5raunzShape} from '../dc5raunz-mesh.mjs';
import {dc5flShape} from '../dc5fl-mesh.mjs';
import {dc5isShape} from '../dc5is-mesh.mjs';
import {dc5sShape} from '../dc5s-mesh.mjs';
import {dc5saunzShape} from '../dc5saunz-mesh.mjs';
import {ef8Shape} from '../ef8-mesh.mjs';
import {ef9Shape} from '../ef9-mesh.mjs';
import {eg6Mesh,eg6Roofline,eg6SideGlass} from '../eg6-mesh.mjs';
import {civicEk9Shape} from '../ek9-variants.mjs';
import {ep3Shape,ep3flShape} from '../ep3-mesh.mjs';
import {fd2Mesh,fd2Roofline,fd2SideGlass} from '../fd2-mesh.mjs';
import {fl5Mesh,fl5Roofline,fl5SideGlass} from '../fl5-mesh.mjs';
import {crvMesh,crvRoofline,crvSideGlass} from '../crv-mesh.mjs';
import {notchbackPlan} from './shared.mjs';

// 1995 年 Honda Fact Book 008-001 至 008-008。98 改为放电式前灯，保留单色灯罩。
const integraB18=(shape,rimColor,early=false)=>({
  ...shape,rimColor,sill:early?.155:.165,headIntensity:early?.43:.85,
  archLiners:true,roofMatchesPaint:true,paintRoughness:.48
});

const integraDC5=(shape,rimColor,sill)=>({...shape,rimColor,sill,archLiners:true,roofMatchesPaint:true,paintRoughness:.48});

export default {
  dc2r96:integraB18(dc2r96Shape,0xf1eee3,true),
  dc2:integraB18(dc2Shape,0xf1eee3),
  db8r96:integraB18(db8r96Shape,0xc2c6cc,true),
  db8:integraB18(db8Shape,0x76787c),
  // 前期澳新 R 与日规 R 共用钣金和高翼，澳新 R 配卤素灯和深银五辐轮圈。
  dc5:integraDC5(dc5Shape,0xf1eee3,.148),
  dc5raunz:{...integraDC5(dc5raunzShape,0x989da5,.163),headIntensity:.43},
  dc5fl:integraDC5(dc5flShape,0xf1eee3,.148),
  dc5is:integraDC5(dc5isShape,0xc8cdd1,.160),
  dc5s:integraDC5(dc5sShape,0xc2c7cc,.158),
  dc5saunz:integraDC5(dc5saunzShape,0xc2c7cc,.158),
  // 2012 日规 CR-V 24G 4WD（DBA-RM4 前期，K24A 190 PS 5AT）。四视图与 Blender 取点见 reference/blueprints/Honda-CR-V-RM4。
  crv:{
    mesh:crvMesh,rimColor:0xdddcd8,sill:.232,frontSill:.267,archLiners:true,paintRoughness:.45,headIntensity:.28,
    body:[[-2.313,.664,.597],[-2.16785,.8299,.7984],[-1.8709,.83095,1.05165],[-1.28,.91,1.098],
      [.12,.91,1.022],[1.24,.91,.9503],[1.72625,.873,.744],[2.04755,.66,.8203],[2.222,.30,.56]],
    cabin:[[1.1,.855,-2.216,1.04,.82695,1.09055],[1.645,.638,-1.752,.15,.58535,1.59105]],
    windscreen:[1.157,.741,1.146,1.685],roofline:crvRoofline,sideGlass:crvSideGlass,
    headCenter:[.68,.91,1.901521],rearIndicator:[.701,1.116,-2.16532]
  },
  ef8:ef8Shape,
  ef9:ef9Shape,
  // 日规三门 SiR。四视图和取点见 reference/blueprints/Honda-Civic-EG6。
  eg6:{
    mesh:eg6Mesh,rimColor:0xbcbeb8,sill:.194,archLiners:true,paintRoughness:.48,
    body:[[-1.985,.335,.563],[-1.433,.8475,.833485],[1.433,.8475,.704515],[2.085,.407,.507]],
    cabin:[[.81746,.788,-1.655,.812,.758,.93],[1.35,.533,-1.452,.106,.601,1.253]],
    windscreen:[.881,.718,.996,1.35,.512,.182],
    roofline:eg6Roofline,sideGlass:eg6SideGlass
  },
  ek9:civicEk9Shape(false,false),
  ek9race:civicEk9Shape(false,true),
  ek9fl:civicEk9Shape(true,false),
  ek9flrace:civicEk9Shape(true,true),
  ek9rx:civicEk9Shape(true,false),
  ep3:ep3Shape,
  ep3fl:ep3flShape,
  // 2007 日规四门 Type R。四视图与 Blender 取点见 reference/blueprints/Honda-Civic-FD2。
  fd2:{
    mesh:fd2Mesh,roofline:fd2Roofline,sideGlass:fd2SideGlass,
    rimColor:0xf1eee3,sill:.16,archLiners:true,paintRoughness:.48,headIntensity:.51,
    body:[[-2.3,.461,.586],[-1.35,.885,.937],[1.568,.885,.76192],[2.24,.256,.425]],
    cabin:[[.88568,.811306,-1.66,1.08,.824129,1.03364],[1.381016,.611606,-.575,-.079,.61727,1.400747]],
    windscreen:[.907,.704,1.33,1.43,.635,.37],
    headCenter:[.59,.61,2.00025],rearIndicator:[.724,.786,-2.09032]
  },
  // 2022 日规五门 Type R。两侧轮拱外扩，黑色原厂翼与两支座整体拆装。
  fl5:{
    mesh:fl5Mesh,roofline:fl5Roofline,sideGlass:fl5SideGlass,
    blackWing:true,blackMirrors:true,rimColor:0x262b32,archLiners:true,sill:.125,frontSill:.178,
    paintRoughness:.46,headIntensity:.45,
    body:[[-2.2875,0,.574],[-1.3675,.945,.889615],[1.3675,.945,.840385],[2.3075,0,.497]],
    cabin:[[.90534,.787424,-1.66,.87,.69671,.95088],[1.405,.544,-.68,-.09,.542,1.382]],
    windscreen:[.933,.738,1.19,1.405,.65,.37],
    headCenter:[.6,.655,2.07394],rearIndicator:[.721,.855,-2.07032]
  },
  // 1999 日规 AP1，开篷四视图 https://www.the-blueprints.com/blueprints/cars/honda/395/view/honda_s2000/
  cl7:{
    rimColor:0xb5b8ba,sill:.162,frontSill:.197,sideTaper:.071,archLiners:true,archMargin:.024,paintRoughness:.518,
    headIntensity:.56,
    body:[[-2.377,.517,1.064],[-1.806,.847,1.073,.049,.149],
      [-1.455,.88,1.05865,.04428,.13465],[.953,.88,.968,.043,.131],
      [1.45533,.876,.919,.04473,.136],[1.727,.862,.87,.039,.13],[2.293,.64,.719]],
    rearProfile:{recess:.032,
      plan:notchbackPlan([[.306,0],[.517,.032],[.692,.132],[.795,.349]],[.269,.544,.721,.471,2.09]),
      deck:{glassEdge:[[0,1.102,-1.876],[.359,1.097,-1.831],[.617,1.101,-1.715]]},
      rows:[[1.064,.059],[.924,.085],[.742,.06],[.685,0],[.342,.009],[.311,.002],[.213,.063]]},
    // 本田改款发布图 17、22、29、31。灯罩内角在中网饰板外侧，沿灯底向后掠。
    noseProfile:{
      z:2.293,bend:.68,curve:[.22,.191],corner:.541,
      outline:[[.376,.59,.71,.421],[.68,.631,.73],[.761,.65,.741],[.802,.669,.739,.797]],
      rows:[[.719,.119],[.524,.026]],
      bumper:[[.235,0],[.558,.109],[.72,.209],[.821,.416]],inset:.029
    },
    screenPlan:[.139,.067,.069],
    cabin:[[.968,.737,-1.806,.953,.704,1.073],[1.45,.559,-1.137,.242,.571,1.369]],
    roofline:[[.953,.968],[.242,1.362],[-.046,1.43],[-.423,1.45],
      [-.809,1.432],[-1.137,1.375],[-1.715,1.101],[-1.806,1.073]],
    roofBevel:[.054,.022],glassRoof:[0],
    sideGlass:[[.798,.995],[.281,1.276],[.075,1.345],[-.215,1.377],
      [-.527,1.378],[-.821,1.357],[-1.043,1.303],[-1.332,1.125],[-1.305,1.06]]
  },
};
