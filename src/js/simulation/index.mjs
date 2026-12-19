import { createRacingLine } from './driver-ai/430-race-line.mjs';
import { createGeometry } from './driver-ai/435-line-geo.mjs';
import { createPowertrain } from './vehicle-dynamics/310-car-specs.mjs';
import { createTuning } from './vehicle-dynamics/315-car-upgrades.mjs';
import { createTyres } from './vehicle-dynamics/485-tyres.mjs';
import { createDynamics } from './vehicle-dynamics/490-vehicle-motion.mjs';
import { createCollisions } from './collision-system/160-collision.mjs';
import { createCalibration } from './driver-ai/440-car-calib.mjs';
import { createPlanning } from './driver-ai/445-drive-plan.mjs';
import { createController } from './driver-ai/450-plan-track.mjs';
import { createFleet } from './physics-world/fleet.mjs';
import { createFlight } from './flight/flight-motion.mjs';
import { AIR_SPECS, AIR_DEFAULT } from './flight/aircraft-specs.mjs';

export * from './math.mjs';
export * from './vehicle-dynamics/config.mjs';
export * from './vehicle-dynamics/body-shapes.mjs';
export * from './vehicle-dynamics/surfaces.mjs';
export * from './collision-system/car-pair.mjs';
export {trafficContactCandidates,trafficBodyContacts} from './collision-system/traffic-body.mjs';
export * from './physics-world/rigid-body.mjs';
export * from './race-rules/checkpoint.mjs';
export * from './race-rules/session.mjs';
export { AIR_SPECS, AIR_DEFAULT, createFlight };

export function createSimulation(context){
  const sim = {};
  Object.assign(sim, createRacingLine(context));
  Object.assign(sim, createGeometry(context));
  Object.assign(sim, createPowertrain(context));
  Object.assign(sim, createTuning(context, sim));
  Object.assign(sim, createTyres(context, sim));
  Object.assign(sim, createDynamics(context, sim));
  // NPCs share the road and weather, but never the player's garage or wheel solver scratch buffers.
  let stock;
  sim.trafficDynamics=()=>{
    if(!stock){
      const environment={
        SURFACE_PARAMS:context.SURFACE_PARAMS,
        get weather(){return context.weather},
        get stageDef(){return context.stageDef},
        settings:{setup:{},get wear(){return context.settings.wear}}
      };
      const tyres=createTyres(environment,{...sim,CAR_SPECS:sim.SPEC_BASE,upgradeOf:null});
      stock=createDynamics(environment,{...sim,...tyres});
    }
    return stock;
  };
  Object.assign(sim, createCollisions(context, sim));
  Object.assign(sim, createCalibration(context, sim));
  Object.assign(sim, createPlanning(context, sim));
  Object.assign(sim, createController(context, sim));
  Object.assign(sim, createFleet(context, sim));
  // 飞行 API 不走 Object.assign：createFlight 的 ensureRb/FIXED_DT 与 490 同名（签名不同，
  // 直接 assign 会覆盖车辆装配入口——verify.js 的 airborneTurnTest 首个撞点）
  const flightApi=createFlight();
  sim.stepFlight=flightApi.stepFlight;
  sim.ensureFlightRb=flightApi.ensureRb;
  return sim;
}
