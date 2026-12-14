import {createSimulation, SURFACE_DEFAULTS} from '../index.mjs';

// A worker needs one tuned spec and the surface names, never the scene or a road mesh.
export function calibrationRequest(sim,stage,settings,id,surfaces) {
  return {
    id, surfaces, power:stage.power, rally:!!stage.rally, spec:sim.CAR_SPECS[id],
    settings:{
      setup:{[id]:settings.setup[id]}, upgrades:{[id]:settings.upgrades[id]},
      esc:settings.esc, tc:settings.tc, abs:settings.abs, wear:settings.wear
    }
  };
}

export function* calibrationSteps({id,surfaces,power,rally,spec,settings}){
  const sim=createSimulation({settings,stageDef:{power,rally},SURFACE_PARAMS:SURFACE_DEFAULTS});
  Object.assign(sim.CAR_SPECS[id],spec);
  yield* sim.capabilitySteps(sim.CAR_SPECS[id],surfaces);
  return [...sim.planCaps.cache];
}

export function measureCalibration(payload){
  const steps=calibrationSteps(payload);
  let result;
  do{result=steps.next()}while(!result.done);
  return result.value;
}
