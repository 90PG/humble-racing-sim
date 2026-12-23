// 1993 Toyota Supra RZ JZA80 · reference/blueprints/Toyota-Supra-JZA80/
import {supraMesh,supraRoofline,supraSideGlass} from '../supra-mesh.mjs';

export default {
  gt93:{
    mesh:supraMesh,roofline:supraRoofline,sideGlass:supraSideGlass,
    rimColor:0xadb3b8,sill:.164,frontSill:.180977,archLiners:true,headIntensity:.42,paintRoughness:.43,
    body:[[-2.28,.391529,.699159],[-1.61,.905,.907,.17,.182],[.71,.901,.882],[2.24,.400806,.493677]],
    cabin:[[.8461,.7674,-1.725,.5021,.7367,.9066],[1.275,.492987,-.824022,.017,.569777,1.180307]],
    windscreen:[.894024,.747,.811112,1.275],
    headCenter:[.51,.607,2.017604],frontIndicator:[.645,.57,1.982188],
    rearIndicator:[.573,.794,-2.11193],indicatorSize:[.062,.03]
  },
};
