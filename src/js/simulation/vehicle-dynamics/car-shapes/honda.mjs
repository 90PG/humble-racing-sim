// Honda Integra/Civic 系与 A6 CL7 Accord（含 notchbackPlan 共用尾杠规划）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {dc5Mesh,dc5Roofline,dc5SideGlass} from '../dc5-mesh.mjs';
import {eg6Mesh,eg6Roofline,eg6SideGlass} from '../eg6-mesh.mjs';
import {ek9Mesh,ek9Roofline,ek9SideGlass} from '../ek9-mesh.mjs';
import {ep3Shape,ep3flShape} from '../ep3-mesh.mjs';
import {fd2Mesh,fd2Roofline,fd2SideGlass} from '../fd2-mesh.mjs';
import {crvMesh,crvRoofline,crvSideGlass} from '../crv-mesh.mjs';
import {notchbackPlan} from './shared.mjs';

export default {
  dc5:{
    mesh:dc5Mesh,rimColor:0xe8e5d8,sill:.147,archLiners:true,paintRoughness:.48,
    body:[[-2.18,0,.633],[-1.52,.865,.82668],[1.516431,.865,.723441],[2.21,0,.489]],
    cabin:[[.88905,.773316,-1.54,.859,.74875,1.009],[1.39,.567348,-.492,-.159,.57431,1.385]],
    windscreen:[.952,.706,1.158,1.39,.546,.27],
    roofline:dc5Roofline,sideGlass:dc5SideGlass
  },
  // 2012 日规 CR-V 24G 4WD（DBA-RM4 前期，K24A 190 PS 5AT）。四视图与 Blender 取点见 reference/blueprints/Honda-CR-V-RM4。
  crv:{
    mesh:crvMesh,rimColor:0xb8c0c6,sill:.232,frontSill:.286,archLiners:true,paintRoughness:.45,
    body:[[-2.313,.72,.60],[-2.10,.88,1.02],[-1.55,.9103,1.16],[1.55,.90,1.06],[2.05,.86,.98],[2.222,.72,.53]],
    cabin:[[1.12,.85,-2.05,.98,.83,1.12],[1.665,.56,-1.42,.14,.60,1.64]],
    windscreen:[1.221,.668,.966,1.68565],roofline:crvRoofline,sideGlass:crvSideGlass,
    headCenter:[.69,.90,2.02],rearIndicator:[.73,1.36,-2.13]
  },
  // 日规三门 SiR。四视图和取点见 reference/blueprints/Honda-Civic-EG6。
  eg6:{
    mesh:eg6Mesh,rimColor:0xbcbeb8,sill:.194,archLiners:true,paintRoughness:.48,
    body:[[-1.985,.335,.563],[-1.433,.8475,.833485],[1.433,.8475,.704515],[2.085,.407,.507]],
    cabin:[[.81746,.788,-1.655,.812,.758,.93],[1.35,.533,-1.452,.106,.601,1.253]],
    windscreen:[.881,.718,.996,1.35,.512,.182],
    roofline:eg6Roofline,sideGlass:eg6SideGlass
  },
  // R53 Cooper S 三门，按 2467 mm 轴距和 1688 mm 车宽等比描出轮廓。
  // https://carblueprints.info/eng/prints/mini/mini-cooper-s-2003-2
  // https://carblueprints.info/eng/prints/mini/mini-cooper-s-2003a
  ek9:{
    mesh:ek9Mesh,rimColor:0xf1eee3,sill:.158,archLiners:true,paintRoughness:.48,
    body:[[-2.01,0,.588],[-1.5,.8475,.849],[1.48884,.8475,.71151],[2.17,0,.4995]],
    cabin:[[.846656,.78501,-1.48,.778,.78225,.95504],[1.36,.59199,-.861,-.186,.6082,1.355]],
    windscreen:[.894,.711,1.04,1.36,.535,.245],
    roofline:ek9Roofline,sideGlass:ek9SideGlass,
    headCenter:[.56,.591,1.938],rearIndicator:[.706,.772,-1.819]
  },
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
  // 前期日规 Type R。灯座、轮拱和尾翼与车壳共边，见 reference/blueprints/Honda-Integra-DC5。
};
