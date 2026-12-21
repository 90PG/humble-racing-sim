// 2004 年 7 月日规 Crown Majesta C-type。取点见 reference/blueprints/Toyota-Crown-Majesta-S180。
import {uzs186Mesh,uzs186Roofline,uzs186SideGlass} from '../uzs186-mesh.mjs';

export default {
  majesta04:{
    mesh:uzs186Mesh,roofline:uzs186Roofline,sideGlass:uzs186SideGlass,
    rimColor:0xcdd2d6,sill:.165,archLiners:true,paintRoughness:.39,headIntensity:.52,
    body:[[-2.65,.373,.578],[-1.655,.8975,.932165],[1.655,.8975,.789835],[2.3,.265,.475]],
    cabin:[[.932508,.81407,-1.825,.924,.834688,1.023225],[1.412507,.600938,-.612,-.065,.610339,1.419811]],
    windscreen:[1.012,.732,1.045,1.465,.624433,.305],
    headCenter:[.59,.68,2.04374],rearIndicator:[.702,.80,-2.411955]
  }
};
