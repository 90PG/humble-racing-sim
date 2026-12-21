// Toyota GR Yaris。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {grYarisMesh,grYarisRoofline,grYarisSideGlass} from '../gryaris-mesh.mjs';

export default {
  gryaris:{
    mesh:grYarisMesh,roofline:grYarisRoofline,sideGlass:grYarisSideGlass,
    rimColor:0x565c64,roofColor:0x242930,blackMirrors:true,sill:.194,archLiners:true,
    headIntensity:.42,paintRoughness:.4,
    body:[[-1.91,.478,.531],[-1.28,.9025,.794],[1.28,.885,.816],[2.085,.55,.631]],
    cabin:[[.949,.815758,-1.092,.895,.75732,1.038],[1.455,.518,-1.092,-.201,.529,1.379]],
    windscreen:[1.021,.725,1.21,1.455],
    headCenter:[.6,.765,1.83285],rearIndicator:[.648,.951,-1.75475]
  },
  // 日规 86 GT Limited 与 GR86 RZ。玻璃和灯座分别按各代四视图标定。
};
