// 《飞驰人生 3》五门 A3 · reference/blueprints/Audi-A3-Sportback-Rally/
import {a3Mesh,a3Roofline,a3SideGlass,a3Trim} from '../a3-rally-mesh.mjs';

export default {
  a3rally:{
    mesh:a3Mesh,trimChart:a3Trim,roofline:a3Roofline,sideGlass:a3SideGlass,
    rimColor:0x252932,roofColor:0xf2f4f7,blackMirrors:true,blackWing:true,
    sill:.158,frontSill:.148,archLiners:true,paintRoughness:.4,
    body:[[-2.120,.524,.568],[-1.753,.985,.776],[1.72,.985,.702],[2.223,.501,.711]],
    cabin:[[.959,.744,-1.772,.912,.624,1.011],[1.426,.547,-1.317,.271,.558,1.336]],
    windscreen:[.976,.744,1.04,1.426],
    headCenter:[.645,.690,1.92998],frontIndicator:[.786,.698,1.78490],
    rearIndicator:[.784,.841,-1.85301],indicatorSize:[.058,.028]
  }
};
