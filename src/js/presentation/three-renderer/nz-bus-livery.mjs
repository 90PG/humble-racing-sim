import {regionDistance} from '../../world/streaming/region-distance.mjs';
import {BUS_LIVERY_SCHEMES} from '../../simulation/vehicle-dynamics/bus-liveries.mjs';

// Based on fleet photographs, see reference/nz-commercial/liveries.
// 配色表已下沉 simulation/vehicle-dynamics/bus-liveries.mjs（车库手选与存档校验共用），
// 本文件只保留"线路名 > 区域外轮廓 > 全国兜底"的自动选装逻辑。
const fleets={
  auckland:BUS_LIVERY_SCHEMES['at-metro'],
  wellington:BUS_LIVERY_SCHEMES['metlink'],
  canterbury:BUS_LIVERY_SCHEMES['metro'],
  waikato:BUS_LIVERY_SCHEMES['busit'],
  otago:BUS_LIVERY_SCHEMES['orbus']
};
const regional=BUS_LIVERY_SCHEMES['regional'];
const link=BUS_LIVERY_SCHEMES['innerlink'];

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
