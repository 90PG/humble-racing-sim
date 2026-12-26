import {vehicleField} from './vehicle-records.mjs';
// Factory paint catalog for the exact model/year represented by CAR_SPECS.
// `press` marks the principal colour used by launch or current-year catalogue imagery.
// Hex values are display-space approximations, not manufacturer-supplied digital paint values.
export const CAR_PAINTS=vehicleField('paint');

export function applyPaintCatalog(specs){
  for(const [id,spec] of Object.entries(specs)){
    const entry=CAR_PAINTS[id];
    if(!entry)continue;
    const options=entry.options;
    spec.paintOptions=options;
    spec.paintSource=entry.source;
    spec.paintColor=parseInt((options.find(option=>option.press)||options[0]).hex.slice(1),16);
  }
}
