// Toyota Land Cruiser Prado（J150）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {pradoMesh,pradoRoofline,pradoSideGlass} from '../prado-mesh.mjs';

export default {
  prado14:{
    mesh:pradoMesh,rimColor:0xb8bdc0,sill:.309,frontSill:.387,archLiners:true,
    body:[[-2.47,.713,.602],[-1.395,.945,.897],[1.395,.945,.87],[2.29,0,1.1]],
    cabin:[[1.167,.846,-1.935,.922,.826,1.29],[1.797,.622,-1.815,-.455,.622,1.796]],
    windscreen:[1.26,.747,1.09,1.85],roofline:pradoRoofline,sideGlass:pradoSideGlass,
    // 转向灯跟随实际灯面，避免包角过长将光源中心拉到车壳里面。
    headCenter:[.663,.964,2.14308],rearIndicator:[.762,1.166,-2.27034]
  },
  // 1995 日规 CE9A GSR。尾翼、镜壳、机盖风口和灯座均由 Blender 导出。
};
