// Mazda RX-8 SE3P。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {rx8Mesh,rx8Roofline,rx8SideGlass} from '../rx8-mesh.mjs';

export default {
  rx8:{
    mesh:rx8Mesh,roofline:rx8Roofline,sideGlass:rx8SideGlass,
    rimColor:0xc6c9cf,sill:.150,archLiners:true,headIntensity:.42,
    body:[[-2.255,.326,.644],[-1.35,.885,.853],[1.35,.885,.842],[2.18,.410,.547]],
    cabin:[[.867,.787,-1.650,.731,.761,.969],[1.340,.588,-.490,-.195,.574,1.309]],
    windscreen:[.868,.692,1.005,1.340],
    headCenter:[.651,.653,1.915472],frontIndicator:[.755,.678,1.796521],
    rearIndicator:[.751,.821,-2.013143],indicatorSize:[.082,.037]
  },
};
