// The glazing is interchangeable. Register the two tracings on the same
// header, then use their midpoint for the pane and its surrounding seam.
// The cowl, quarter lights and lower A-pillar feet stay on their own cars.
import {naWindscreen,nbWindscreen} from '../mx5-windscreens.mjs';

const common=new Set([...naWindscreen.glass,47,48,49,50,51,52,53,54,55]);
const offset=[0,80,-42];
const shared=naWindscreen.xyz.map((v,i)=>(v+nbWindscreen.xyz[i]-offset[i%3])/2);
export function earlyRoadsterGlass(nb){
  const source=nb?nbWindscreen:naWindscreen;
  const xyz=source.xyz.map((v,i)=>common.has(Math.floor(i/3))?shared[i]+(nb?offset[i%3]:0):v);
  const point=i=>xyz.slice(i*3,i*3+3);
  const header=[55,53,51,49,47].map(point);
  const [x,,z]=header.at(-1);
  return {...source,xyz,glassNormals:null,header,foot:point(76),post:point(67),
    top:[header[0][1]/1000,x/1000,z/1000]};
}
