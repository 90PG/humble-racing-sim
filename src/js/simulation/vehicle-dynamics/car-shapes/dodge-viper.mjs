import {viperMesh,viperRoofline,viperSideGlass} from '../viper-mesh.mjs';

export default {
  vipervx:{
    mesh:viperMesh,roofline:viperRoofline,sideGlass:viperSideGlass,
    rimColor:0xd4d7dc,sill:.141,archLiners:true,headIntensity:.42,paintRoughness:.49,
    body:[[-2.298,.813,.956],[-1.255,.9705,.914],[1.255,.958,.811],[2.165,.717,.424]],
    cabin:[[.828,.746,-1.937,.446,.452,.924],[1.246,.562,-1.01,-.145,.55,1.206]],
    windscreen:[.746,.715,.828,1.246],
    headCenter:[.744,.61,1.785456],frontIndicator:[.830,.613,1.734714],
    rearIndicator:[.770,.726,-2.008382],indicatorSize:[.067,.033]
  },
};
