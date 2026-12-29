import {gc8wrxShape} from '../gc8wrx-mesh.mjs';
import {gc8stiShape} from '../gc8sti-mesh.mjs';
import {gc8rShape} from '../gc8r-mesh.mjs';

function impreza(shape,rimColor){
  return {...shape,rimColor,sill:.168,frontSill:.176,archLiners:true};
}

export default {
  gc8wrx:impreza(gc8wrxShape,0xc3c8cd),
  gc8sti:impreza(gc8stiShape,0xcda954),
  gc8r:impreza(gc8rShape,0xcda954)
};
