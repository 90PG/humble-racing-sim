import {vehicleField} from './vehicle-records.mjs';
// Dimensions in mm. The longitudinal origin in the simulator is midway between axles.
// The rear track of a dual assembly is measured at the centre of each pair.
// underrun: section height, depth and ground clearance of the rear guard.
// See reference/blueprints/车型基准.md for source links, model notes and tyre data.
export const commercialDimensions=vehicleField('dimensions');

export function commercialSpec(id){
  const d=commercialDimensions[id];
  if(d.front+d.base+d.rear!==d.length)throw Error('Overhangs do not match '+id);
  const axleTracks=d.tracks.map(mm=>mm/1000);
  return {dimensions:d,bodyLength:d.length/1000,wheelbase:d.base/1000,axleTracks,
    tw:(axleTracks[0]+axleTracks[1])/2,dualRear:d.dual};
}
