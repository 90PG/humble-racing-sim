// Audi SQ7 TDI 4M · reference/blueprints/Audi-SQ7-4M
import {sq7Mesh,sq7Roofline,sq7SideGlass} from '../sq7-mesh.mjs';

export default {
  sq7:{
    mesh:sq7Mesh,roofline:sq7Roofline,sideGlass:sq7SideGlass,
    rimColor:0x65686d,sill:.250,archLiners:true,silverMirrors:true,headIntensity:.44,
    body:[[-2.593,.890,1.110],[-1.498,.984,1.175],[1.498,.984,1.045],[2.476,.868,.937]],
    cabin:[[1.110,.914,-1.840,.928,.795,1.155],[1.741,.653,-1.776,.314,.626,1.600]],
    windscreen:[1.188,.795,1.197,1.741],
    headCenter:[.680,.880,2.299708],frontIndicator:[.760,.862,2.279598],
    rearIndicator:[.730,1.029,-2.435481],indicatorSize:[.092,.038]
  },
};
