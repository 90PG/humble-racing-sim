// 2006 Chevrolet Corvette C6 Z06，前后悬约 920 / 855 mm。
import {c6Mesh,c6Trim,c6Roofline,c6SideGlass} from '../c6-mesh.mjs';

export default {
  c6z06:{
    mesh:c6Mesh,trimChart:c6Trim,roofline:c6Roofline,sideGlass:c6SideGlass,
    rimColor:0xd7dadd,sill:.153,frontSill:.144292,archLiners:true,headIntensity:.42,paintRoughness:.56,
    body:[[-2.1975,.805,.945],[-1.3425,.964,.949],[1.3425,.954,.818],[2.2625,.470,.470]],
    cabin:[[.807,.776,-1.918,.478,.572,.969],[1.237,.517,-.790,-.198,.527,1.184]],
    windscreen:[.799,.734,.826,1.237],
    headCenter:[.640,.664,1.824492],frontIndicator:[.884,.519,1.81261],
    rearIndicator:[.661,.792,-2.100585],indicatorSize:[.068,.032]
  },
};
