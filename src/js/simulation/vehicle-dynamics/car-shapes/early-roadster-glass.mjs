// Blender registers both frames to one rigid pane and roof header.
import {naWindscreen,nbWindscreen} from '../mx5-windscreens.mjs';

export function earlyRoadsterGlass(nb){
  const source=nb?nbWindscreen:naWindscreen;
  const {xyz}=source;
  const point=i=>xyz.slice(i*3,i*3+3);
  const header=[55,53,51,49,47].map(point);
  return {...source,glassNormals:null,header,foot:point(76),post:point(67)};
}
