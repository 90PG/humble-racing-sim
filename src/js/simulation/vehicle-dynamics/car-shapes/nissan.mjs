// Nissan Pulsar GTI-R、Skyline GT-R 与 GT-R。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。

import {gtirMesh,gtirRoofline,gtirSideGlass} from '../gtir-mesh.mjs';

import {r32Shape} from '../r32-mesh.mjs';
import {r33Shape} from '../r33-mesh.mjs';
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
  r34:{...r34Shape,rimColor:0x8a8d94,roofMatchesPaint:true,paintRoughness:.44,headIntensity:.55},
  r35:{...r35Shape,rimColor:0x92979f,roofMatchesPaint:true,paintRoughness:.48,headIntensity:.62},
  // BCNR33 retains its original save key.
  sport95:{...r33Shape,rimColor:0xa7aab0,roofMatchesPaint:true,paintRoughness:.44,headIntensity:.54},
};
