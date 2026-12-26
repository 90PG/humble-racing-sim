import {vehicles} from './vehicle-records.mjs';
import {framePositions} from './mtb-frame.mjs';

// Mākara 29 uses the Specialized Stumpjumper EVO Comp (S3) as its geometry reference.
// Wheelbase 1216 mm, fork/rear travel 160/150 mm. The 29 × 2.4 tyres, 15 kg
// bike mass and 400 W rider limit are game choices. See reference/makara-peak/bike/README.md.
// https://www.specialized.com/us/en/stumpjumper-evo-comp-sram-gx-eagle-fox-rhythm/p/199749
const bike=vehicles.mtb.bike;
export function mtbShape(){
  return {bike,framePositions,rimColor:bike.rim,cockpit:true,sill:bike.clearance,
    body:[[-.98,.03,.372],[0,.39,1.035],[.98,.03,.372]],
    cabin:[[.72,.14,-.45,.34,.14,.72],[bike.height,.13,-.33,.32,.13,bike.height]],
    roofline:[[.32,bike.height]],windscreen:[bike.height,.14,.29,bike.height]};
}
