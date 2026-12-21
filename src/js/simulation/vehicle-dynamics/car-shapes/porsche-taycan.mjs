// Porsche Taycan。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {taycanMesh,taycanRoofline,taycanSideGlass} from '../taycan-mesh.mjs';

export default {
  taycan:{
    mesh:taycanMesh,roofColor:0x3d4f5e,paintRoughness:.38,
    rimColor:0x7c8891,sill:.155,sideTaper:0,archLiners:true,bumperInset:.19,
    // 按 Turbo S 四视图描出前后收分、轮拱峰值和侧围肩线，车端与门板使用独立折面。
    body:[[-2.500,.579,.856],[-2.14,.901,.94],[-1.450,.983,.984],[0,.929,.908],
      [1.450,.975,.875],[2.11,.877,.768],[2.463,.693,.587]],
    cabin:[[.907,.793,-1.87,.88,.620,.987],[1.351,.610,-1.26,.235,.575,1.232]],
    windscreen:[.94,.793,1.17,1.378,.591,.345],
    roofline:taycanRoofline,sideGlass:taycanSideGlass,
    headCenter:[.71,.72,2.17],rearIndicator:[.72,.85,-2.35]
  },
};
