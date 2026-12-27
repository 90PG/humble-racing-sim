// Toyota 86 / GR86。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {gt86Mesh,gt86Roofline,gt86SideGlass} from '../gt86-mesh.mjs';
import {gr86Mesh,gr86Roofline,gr86SideGlass} from '../gr86-mesh.mjs';

export default {
  gt86:{
    mesh:gt86Mesh,roofline:gt86Roofline,sideGlass:gt86SideGlass,
    rimColor:0xc6c8c9,sill:.157,archLiners:true,headIntensity:.42,
    body:[[-2.11,.390,.584],[-1.285,.8875,.835985],[1.285,.8875,.782015],[2.13,.305,.535]],
    cabin:[[.793669,.842315,-1.475,.756,.751206,.968],[1.300,.570236,-.515,-.185,.576071,1.287]],
    windscreen:[.872,.732,.879,1.300],
    // 前期型的转向灯在前杠上，紧挨圆雾灯上沿。
    headCenter:[.667,.633,1.793447],frontIndicator:[.743,.405,1.858672],
    rearIndicator:[.538,.818,-1.937754],indicatorSize:[.09,.034]
  },
  // SE3P 四门车身，见 reference/blueprints/Mazda-RX-8-SE3P/docs/model.py。
  gr86:{
    mesh:gr86Mesh,roofline:gr86Roofline,sideGlass:gr86SideGlass,
    rimColor:0x454b52,blackMirrors:true,sill:.153,archLiners:true,headIntensity:.42,
    body:[[-2.1125,.368,.623],[-1.2875,.8875,.84135],[1.2875,.8875,.74865],[2.1525,.43,.529]],
    // 车顶 1280 mm，含鲨鱼鳍 1310 mm。接触点取顶板。
    cabin:[[.808953,.833394,-1.415,.677,.749476,.970],[1.280,.581171,-.504,-.188,.581804,1.275]],
    windscreen:[.865,.731,.970,1.310],
    headCenter:[.631,.659,1.84861],rearIndicator:[.685,.825,-1.806296]
  },
  // 独立的 NHP10、NHW20、ZVW30 车壳和灯位。见 reference/blueprints/Toyota-Prius-NHW20/docs/model.py。
};
