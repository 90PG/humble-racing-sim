import {ncWindscreen} from '../nc-mesh.mjs';

// NCEC Japanese side elevations, pp. 6–7. The first break in slope is
// on the upper frame, ahead of the seal. Keep the glass at the exported
// stations. Only the painted frame and the roof landing change height.
export function ncHeader(){
  return [[0,1230,-42],[506,1214,-47],[591.928,1147.611,-90]];
}

const xyz=ncWindscreen.xyz.slice();
// The top of the A-pillar lies on the plane through the two outer
// glass corners and the new header turn, avoiding a triangular glint.
const pillarTop=[582,1153.268,-12];
for(const [x,y,z] of [...ncHeader().slice(0,2),pillarTop]){
  for(const side of x?[1,-1]:[1]){
    const i=xyz.findIndex((v,k)=>k%3===0&&v===side*x&&xyz[k+2]===z);
    if(i<0)throw new Error('Missing NC header station');
    xyz[i+1]=y;
  }
}
export const ncFramedWindscreen={...ncWindscreen,xyz};
