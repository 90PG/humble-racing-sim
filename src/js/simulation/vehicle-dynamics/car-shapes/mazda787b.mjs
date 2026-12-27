import {mazda787bMesh,mazda787bRoofline,mazda787bSideGlass} from '../mazda787b-mesh.mjs';

// The fixed rear airfoil and its stays are part of the 1991 race body.
export default {
  '787b':{
    mesh:mazda787bMesh,roofline:mazda787bRoofline,sideGlass:mazda787bSideGlass,
    rimColor:0xc79b4a,sill:.055,archLiners:true,roofMatchesPaint:true,
    body:[[-2.49,.997,.88],[-1.82,.992,.735],[-1.331,.992,.804],
          [0,.978,.68],[1.331,.992,.735],[1.81,.986,.493],[2.292,.435,.207]],
    cabin:[[.632,.545,-.090,.743,.544,.716],[1.003,.350,-.078,.443,.354,.987]],
    windscreen:[.561,.545,1.255,1.003],
    headIntensity:.26,headCenter:[.628,.367,1.912],
    frontIndicator:[.881,.292,2.003],rearIndicator:[.391,.470,-1.834],
    indicatorSize:[.068,.055],indicatorColor:0xf49017
  }
};
