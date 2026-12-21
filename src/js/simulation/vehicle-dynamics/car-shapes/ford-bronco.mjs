// Ford Bronco Raptor。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {broncoMesh} from '../bronco-mesh.mjs';

export default {
  broncoraptor:{
    mesh:broncoMesh,rimColor:0x9a9b95,roofColor:0x2d3136,blackMirrors:true,
    sill:.36,frontSill:.469,spareDepth:.2554,spareY:1.047,archLiners:true,
    body:[[-2.304,.74,.737],[-1.47955,1.08839,1.141],[0,.881,1.191],
      [1.47955,1.08839,1.075],[2.292,.56,1.103]],
    cabin:[[1.255,.8,-2.14,.88,.7872,1.335],[1.901,.624,-1.95,.34,.624,1.901]],
    windscreen:[1.31,.645,.933,1.901],
    roofline:[[.88,1.255],[.451,1.821],[.37,1.867],[-1.95,1.867],[-2.055,1.821],
      [-2.14,1.335],[-1.03,1.335],[-.943,1.300575]],
    sideGlass:[[.698,1.283],[.393,1.714],[-1.905,1.735],[-1.96,1.385],[-1.023,1.377],[-.923,1.323]],
    // 圆灯内侧横条及中央高位制动灯会偏移整组包围盒，光源和转向灯取主灯中心。
    headCenter:[.686,1.028,2.18363],rearIndicator:[.742,1.14,-2.18262]
  },
};
