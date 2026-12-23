// 987.1 Cayman / Cayman S · reference/blueprints/Porsche-Cayman-S-987
import {cayman987Mesh,cayman987Roofline,cayman987SideGlass} from '../cayman987-mesh.mjs';
import {cayman98727Mesh} from '../cayman98727-mesh.mjs';

function cayman(mesh){
  return {
    mesh,roofline:cayman987Roofline,sideGlass:cayman987SideGlass,
    rimColor:0xc8cace,sill:.150,archLiners:true,headIntensity:.42,
    body:[[-2.150,.437,.620],[-1.2075,.9005,.917],[1.2075,.875,.863],[2.222,.418,.520]],
    cabin:[[.864422,.790,-1.524782,.592,.660377,.902394],[1.305,.577,-.254,.096,.601,1.226]],
    windscreen:[.901,.676,.937,1.305],
    headCenter:[.620,.690,1.763300],frontIndicator:[.710,.679,1.734770],
    rearIndicator:[.767,.740,-1.734984],indicatorSize:[.078,.034]
  };
}

export default {
  cayman98727:cayman(cayman98727Mesh),
  cayman987:cayman(cayman987Mesh),
};
