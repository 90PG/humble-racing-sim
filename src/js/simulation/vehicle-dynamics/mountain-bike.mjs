import {vehicles} from './vehicle-records.mjs';
export function mtbShape(id){
  const {bike,wheels:{rollingRadiusM:r}}=vehicles[id];
  const half=bike.length/2;
  return {bike,rimColor:bike.rim,cockpit:true,sill:bike.clearance,
    body:[[-half,.03,r],[0,bike.width/2,bike.barY],[half,.03,r]],
    cabin:[[.72,.14,-.45,.34,.14,.72],[bike.height,.13,-.33,.32,.13,bike.height]],
    roofline:[[.32,bike.height]],windscreen:[bike.height,.14,.29,bike.height]};
}
