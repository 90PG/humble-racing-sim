// 日规 S180，取点见 reference/blueprints 下的 Toyota-Crown-Athlete-GRS184 和 Toyota-Crown-Majesta-S180。
import {grs184Mesh,grs184Roofline,grs184SideGlass} from '../grs184-mesh.mjs';
import {uzs186Mesh,uzs186Roofline,uzs186SideGlass} from '../uzs186-mesh.mjs';

export default {
  grs184:{
    mesh:grs184Mesh,roofline:grs184Roofline,sideGlass:grs184SideGlass,
    rimColor:0xc6cbd0,sill:.165,archLiners:true,paintRoughness:.37,headIntensity:.52,
    body:[[-2.615,.369883,.578],[-1.655,.89,.927235],[1.655,.89,.804765],[2.225,.406574,.445]],
    cabin:[[.908,.825097,-1.91,.875,.837249,.99712],[1.39449,.633034,-.52,-.15,.638812,1.423911]],
    windscreen:[.975,.748691,.965,1.470,.664555,.225],
    headCenter:[.59,.65,2.062962],rearIndicator:[.595,.80,-2.516663]
  },
  majesta04:{
    mesh:uzs186Mesh,roofline:uzs186Roofline,sideGlass:uzs186SideGlass,
    rimColor:0xcdd2d6,sill:.165,archLiners:true,paintRoughness:.39,headIntensity:.52,
    body:[[-2.65,.373,.578],[-1.655,.8975,.932165],[1.655,.8975,.789835],[2.3,.265,.475]],
    cabin:[[.932508,.81407,-1.825,.924,.834688,1.023225],[1.412507,.600938,-.612,-.065,.610339,1.419811]],
    windscreen:[1.012,.732,1.045,1.465,.624433,.305],
    headCenter:[.59,.68,2.04374],rearIndicator:[.702,.80,-2.411955]
  }
};
