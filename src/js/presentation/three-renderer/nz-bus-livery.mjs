import {regionDistance} from '../../world/streaming/region-distance.mjs';

// Based on fleet photographs, see reference/nz-commercial/liveries.
// Slots are separate Blender panels. The same palette colours the stock
// player mesh and its instanced traffic batches, including remote poses.
const scheme=(id,body,nose=body,roof=body,skirt=body,mark=null)=>
  Object.freeze({id,body,nose,roof,skirt,mark});

const fleets={
  auckland:scheme('at-metro',0xc6cdd1,0x192a47,0x192a47),
  wellington:scheme('metlink',0xb9ce36,0xffcc16,0xb9ce36,0x10334c),
  canterbury:scheme('metro',0x00b7bf),
  waikato:scheme('busit',0xb7c2c7,0x1466ae,0x1466ae,0x1466ae,'busit'),
  otago:scheme('orbus',0xf1f2ef,0xf1f2ef,0xf1f2ef,0xf1f2ef,'orbus')
};
const regional=scheme('regional',0xe6e9e7,0x32645c,0x32645c);
const link=scheme('innerlink',0x449c46);

// Scheduled vehicles keep their operator across map boundaries and tile
// reloads. Unscheduled buses use the nationwide, projected region outlines.
export function nzBusLiveryAt(x,z,regions=[],line){
  if(typeof line==='string'){
    if(line.startsWith('Metlink '))return fleets.wellington;
    if(line==='AT Metro 造访线')return link;
    if(line.startsWith('AT Metro '))return fleets.auckland;
  }
  if(!Number.isFinite(x)||!Number.isFinite(z))return regional;
  for(const {id,bounds,outline} of regions){
    if(!Object.hasOwn(fleets,id)||!bounds||!outline)continue;
    if(x>=bounds[0]&&x<=bounds[2]&&z>=bounds[1]&&z<=bounds[3]&&
      regionDistance(outline,x,z)===0)return fleets[id];
  }
  return regional;
}
