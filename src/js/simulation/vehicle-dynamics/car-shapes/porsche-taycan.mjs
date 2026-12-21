// Porsche Taycan。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {taycanMesh,taycanRoofline,taycanSideGlass} from '../taycan-mesh.mjs';

export default {
  taycan:{
    mesh:taycanMesh,roofColor:0x3d4f5e,paintRoughness:.38,
    rimColor:0x7c8891,sill:.155,sideTaper:0,archLiners:true,bumperInset:.19,
    // 按 Turbo S 四视图描出前后收分、轮拱峰值和侧围肩线，车端与门板使用独立折面。
    body:[[-2.500,.602,.858],[-2.14,.868,.95],[-1.450,.983,.984],[0,.938,.923],
      [1.450,.979,.892],[2.11,.868,.715],[2.463,.763,.543]],
    cabin:[[.914,.807,-1.87,.837,.626,1.003],[1.341,.625,-1.24,.309,.587,1.23]],
    windscreen:[.942,.807,1.05,1.378,.64,.427],
    roofline:taycanRoofline,sideGlass:taycanSideGlass,
    headCenter:[.737,.69,2.10],rearIndicator:[.76,.84,-2.28]
  },
};
