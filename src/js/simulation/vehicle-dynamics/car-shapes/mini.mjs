import {f60Mesh,f60Roofline,f60SideGlass} from '../f60-mesh.mjs';
import r53 from '../r53-mesh.mjs';
import r56 from '../r56-mesh.mjs';
import f56 from '../f56-mesh.mjs';
import r56jcw from '../r56jcw-mesh.mjs';
import f56jcw from '../f56jcw-mesh.mjs';

// MINI 的顶板、镜壳和原厂翼同色。黑色窗柱与可改色车顶分离。
const colors={white:0xf8f6ee,black:0x15171b,red:0xd51c2d};
const styles=['bonnet','full'];
const choices=styles.flatMap(style=>Object.keys(colors).map(color=>style+'-'+color));
const cooper=(shape,roofColor,rimColor,headIntensity,hatch)=>({
  racingStripes:{styles,colors,choices,hatch},
  ...shape,roofColor,rimColor,headIntensity,roofMirrors:true,roofWing:true,
  blackPillars:true,archLiners:true,paintRoughness:.4
});

export default {
  r53:cooper(r53,0xf2ede3,0xc9cbd0,.56,.59),
  r56:cooper(r56,0x191c20,0xc2c6c8,.62,.58),
  f56:cooper(f56,0x171a1d,0xb6babf,.71,.581),
  // The 2006 factory kit retained the Cooper S bumpers and spoiler.
  r53jcw:cooper(r53,0x191c20,0xced1d5,.56,.59),
  r56jcw:cooper(r56jcw,0x171a1d,0x414348,.62,.58),
  f56jcw:cooper(f56jcw,0xba1724,0x37393d,.71,.581),
  f60jcw:{
    mesh:f60Mesh,roofline:f60Roofline,sideGlass:f60SideGlass,
    roofColor:0xbc2028,rimColor:0x25292e,roofMirrors:true,roofWing:true,blackPillars:true,
    roofPaints:[
      {hex:'#bc2028',name:{zh:'辣椒红',en:'Chili Red'}},
      {hex:'#181b20',name:{zh:'纯黑',en:'Jet Black'}},
      {hex:'#f2f2ee',name:{zh:'阿斯彭白',en:'Aspen White'}}
    ],
    // S3A7 / S3A8 include both bonnet decals and both lower door bands.
    racingStripes:{styles:['sport'],colors:{black:0x141519,red:0xd3202e},
      codes:{black:'3A7',red:'3A8'},choices:['sport-black','sport-red'],defaultColor:'red'},
    sill:.165,archLiners:true,headIntensity:.52,paintRoughness:.4,
    body:[[-2.128,.376,.550],[-1.878,.798,.689],[-1.335,.911,1.082],[0,.888,1.043],
      [1.335,.911,1.023],[1.931,.798,.897],[2.171,.354,.545]],
    cabin:[[1.020,.788,-1.638,.815,.763,1.091],[1.557,.634,-1.502,.222,.651,1.381]],
    windscreen:[1.032,.733,1.138,1.557,.586,.482],
    headCenter:[.676,.805,1.83743],frontIndicator:[.755,.766,1.796],rearIndicator:[.714,.88,-1.88098]
  }
};
