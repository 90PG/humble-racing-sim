// Mitsubishi Lancer Evolution III, V, VI。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {evo3Mesh,evo3Roofline,evo3SideGlass} from '../evo3-mesh.mjs';
import {evo5Shape} from '../evo5-mesh.mjs';
import {evo6Shape} from '../evo6-mesh.mjs';

export default {
  evo3:{
    mesh:evo3Mesh,roofline:evo3Roofline,sideGlass:evo3SideGlass,
    rimColor:0xc3c1b7,sill:.18,archLiners:true,headIntensity:.5,
    body:[[-2.21,.43,.61],[-1.255,.85,.89271],[1.465,.85,.77847],[2.1,.313,.527]],
    cabin:[[.91232,.764928,-1.43,.81,.790016,.97504],[1.356966,.586253,-.546,-.125,.592489,1.365391]],
    windscreen:[.947,.707,1.038,1.42],
    headCenter:[.592,.662,1.87768],rearIndicator:[.719,.78,-2.02344]
  },
  evo5:{...evo5Shape,rimColor:0xa7aab0,roofMatchesPaint:true,paintRoughness:.44,headIntensity:.5},
  evo6:{...evo6Shape,rimColor:0xc5c6ca,roofMatchesPaint:true,paintRoughness:.44,headIntensity:.5},
};
