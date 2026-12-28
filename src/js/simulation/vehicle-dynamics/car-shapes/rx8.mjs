// 日规 Mazda RX-8 SE3P。前期、Mazdaspeed II、后期和 RS 各用一套 Blender 截面。
import {rx8Mesh,rx8Roofline,rx8SideGlass} from '../rx8-mesh.mjs';
import {rx8msMesh,rx8msRoofline,rx8msSideGlass} from '../rx8ms-mesh.mjs';
import {rx8s08Mesh,rx8s08Roofline,rx8s08SideGlass} from '../rx8s08-mesh.mjs';
import {rx8rsMesh,rx8rsRoofline,rx8rsSideGlass} from '../rx8rs-mesh.mjs';

// On the standard and Type E fascias the optional fog-lamp aperture is blanked off.
// Keep the welded infill, including the crease of the later duct.
function withoutFog({fog,grille,...shell}){
  return {...shell,grille:[...grille,...fog]};
}
const series1={
  mesh:rx8Mesh,roofline:rx8Roofline,sideGlass:rx8SideGlass,
  rimColor:0xc6c9cf,sill:.150,archLiners:true,headIntensity:.42,
  body:[[-2.255,.310,.623],[-1.35,.885,.801],[1.35,.885,.847],[2.18,.321,.518]],
  cabin:[[.862,.773,-1.584,.711,.749,.950],[1.340,.590,-.790,-.434,.577,1.278]],
  windscreen:[.884,.692,.987,1.340],
  headCenter:[.645,.659,1.837897],frontIndicator:[.736,.669,1.767923],
  rearIndicator:[.683,.831,-2.000347],indicatorSize:[.082,.037]
};
const standard={...series1,mesh:withoutFog(rx8Mesh)};
const series2={
  mesh:rx8s08Mesh,roofline:rx8s08Roofline,sideGlass:rx8s08SideGlass,
  rimColor:0xc2c6cb,sill:.125,archLiners:true,headIntensity:.42,
  body:[[-2.280,.354,.648],[-1.35,.885,.801],[1.35,.885,.847],[2.190,.451,.551]],
  cabin:[[.871,.773,-1.584,.711,.749,.982],[1.340,.590,-.790,-.434,.577,1.278]],
  windscreen:[.912,.692,1.006,1.340],
  headCenter:[.644,.672,1.841640],frontIndicator:[.760,.691,1.736770],
  rearIndicator:[.620,.844,-2.099132],indicatorSize:[.079,.039]
};
const standard08={...series2,mesh:withoutFog(rx8s08Mesh)};
const rs={
  ...series2,mesh:rx8rsMesh,roofline:rx8rsRoofline,sideGlass:rx8rsSideGlass,
  headCenter:[.644,.672,1.841669],frontIndicator:[.760,.691,1.736718],
  rimColor:0x686c73
};

export default {
  rx8base:{...standard},
  rx8e:{...standard},
  rx8:{...series1},
  rx8ms:{
    ...series1,mesh:rx8msMesh,roofline:rx8msRoofline,sideGlass:rx8msSideGlass,
    headCenter:[.645,.659,1.837139],frontIndicator:[.736,.669,1.755111],
    rearIndicator:[.683,.831,-2.000272],
    body:[...series1.body.slice(0,3),[2.18,.412,.507]]
  },
  rx8e06:{...standard},
  rx840mt:{...series1,rimColor:0x81868d},
  rx840at:{...series1,rimColor:0x81868d},
  rx8base08:{...standard08},
  rx8e08:{...standard08},
  rx8s08:{...series2},
  rx8rs:{...rs},
  rx8spirit:{...rs,rimColor:0xb28b52},
  rx8spiritat:{...series2,rimColor:0x626871}
};
