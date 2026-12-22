// Nissan Pulsar GTI-R、Skyline GT-R 与 GT-R。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。

import {gtirMesh,gtirRoofline,gtirSideGlass} from '../gtir-mesh.mjs';

import {r32Shape} from '../r32-mesh.mjs';
import {r34Shape} from '../r34-mesh.mjs';
import {r35Shape} from '../r35-mesh.mjs';

export default {
  // RNN14 三门，前后悬 815 / 730 mm。取点见 reference/blueprints/Nissan-Pulsar-GTI-R。
  gtir:{
    mesh:gtirMesh,roofline:gtirRoofline,sideGlass:gtirSideGlass,
    rimColor:0xbfc3c6,sill:.191,archLiners:true,paintRoughness:.46,headIntensity:.54,
    body:[[-1.945,.245,.511],[-1.365,.845,.829188],[1.365,.845,.741828],[2.03,.382,.495]],
    cabin:[[.844232,.764,-1.694,.774,.764,.923208],[1.324662,.544835,-1.396,.149,.566702,1.328164]],
    windscreen:[.893,.677,.975,1.4,.503,.23],
    headCenter:[.555,.636,1.914165],frontIndicator:[.68,.635,1.855095],rearIndicator:[.69,.788,-1.826557]
  },
  r32:{...r32Shape,rimColor:0x74777c,paintRoughness:.44,headIntensity:.44},
  r34:{...r34Shape,rimColor:0x8a8d94,paintRoughness:.39,headIntensity:.55},
  r35:{...r35Shape,rimColor:0x92979f,paintRoughness:.37,headIntensity:.62},
  // BCNR33 retains its original save key.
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
};
