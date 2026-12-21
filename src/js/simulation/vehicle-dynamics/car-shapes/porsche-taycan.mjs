// Porsche Taycan。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {taycanMesh} from '../taycan-mesh.mjs';

export default {
  taycan:{
    mesh:taycanMesh,roofColor:0x3d4f5e,paintRoughness:.38,
    rimColor:0x7c8891,sill:.20,sideTaper:0,archLiners:true,bumperInset:.19,
    // 按 Turbo S 四视图描出前后收分、轮拱峰值和侧围肩线，车端与门板使用独立折面。
    body:[[-2.500,.755,.72],[-2.170,.86,.84],[-1.450,.983,.90],[-.300,.983,.92],
      [1.450,.983,.95],[1.950,.90,.85],[2.463,.73,.51]],
    cabin:[[.823,.757,-1.89,.85,.697,.864],[1.366,.608,-.68,.23,.560,1.378]],
    roofline:[[.85,.842],[.11,1.366],[-.79,1.378],[-1.89,.83]],
    // 每侧是一整片无分隔线玻璃，沿 A 柱、车顶、C 柱和门腰线取点。
    sideGlass:[[.68,.93],[.45,1.09],[.11,1.31],[-.79,1.32],[-1.20,1.14],[-1.60,.91]],
    glassRoof:[0,2],headCenter:[.68,.69,2.31],rearIndicator:[.72,.72,-2.34]
  },
  // 2022 美规 Bronco Raptor 四门硬顶。取点见 reference/blueprints/Ford-Bronco-Raptor。
  // 后杠到备胎外缘另计 255.4 mm，轮眉外宽不含后视镜。车壳装配时抬升 75 mm。
};
