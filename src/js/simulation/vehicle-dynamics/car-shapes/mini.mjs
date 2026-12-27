import {f60Mesh,f60Roofline,f60SideGlass} from '../f60-mesh.mjs';
import r53 from '../r53-mesh.mjs';
import r56 from '../r56-mesh.mjs';
import f56 from '../f56-mesh.mjs';

// 三门 Cooper S 的顶板、镜壳和短翼同色。黑色窗柱与可改色车顶分离。
const cooper=(shape,roofColor,rimColor,headIntensity)=>({
  ...shape,roofColor,rimColor,headIntensity,roofMirrors:true,roofWing:true,
  blackPillars:true,archLiners:true,paintRoughness:.4
});

export default {
  r53:cooper(r53,0xf2ede3,0xc9cbd0,.56),
  r56:cooper(r56,0x191c20,0xc2c6c8,.62),
  f56:cooper(f56,0x171a1d,0xb6babf,.71),
  f60jcw:{
    mesh:f60Mesh,roofline:f60Roofline,sideGlass:f60SideGlass,
    roofColor:0x20242a,rimColor:0x25292e,blackMirrors:true,sill:.165,archLiners:true,headIntensity:.52,
    body:[[-2.128,.485,.509],[-1.335,.911,1.084],[1.335,.911,.978],[2.171,.485,.509]],
    cabin:[[1.021,.877,-1.91,.825,.877,1.1],[1.51,.665,-1.56,.33,.645,1.472]],
    windscreen:[1.033,.765,1.125,1.557,.586,.53],
    headCenter:[.676,.795,1.872],rearIndicator:[.714,.88,-2.011]
  }
};
