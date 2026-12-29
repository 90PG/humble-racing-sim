export {vehicleField} from '../simulation/vehicle-dynamics/vehicle-records.mjs';
export {exportGarage,previewGarage,shareLimit,garageCompounds} from './garage-share.mjs';
export {garageQr,readGarageFile} from '../presentation/hud/garage-qr.mjs';
export * from '../infrastructure/live-environment.mjs';
export {roadWeather} from './weather/road-weather.mjs';
export {fixedEnvironment, applyRoomConditions, roadClimate} from './weather/room-environment.mjs';
export {createSkyClock} from './weather/sky-clock.mjs';
export {updateConditions} from './weather/conditions.mjs';
export {createAtmosphere,isaAtmosphere} from './weather/atmosphere.mjs';
import {createSimulation, defaultSetup, defaultUpgrades, SURFACE_DEFAULTS} from '../simulation/index.mjs';
export {resolveSettings, settingsForSave, CAR_ORDER, CAR_RENAME, ASSIST_KEYS, CAR_COLOR_PARTS, CAR_COLOR_RE, validCarColor, BUS_LIVERY_CHOICES, BUS_LIVERY_CUSTOM} from './settings.mjs';
export {t, tOr, trName, nameAliases, foldSearchChars, setLang, getLang, resolveLang, fmtDist} from '../infrastructure/i18n/index.mjs';
export {createPersonalBests} from '../infrastructure/storage/personal-bests.mjs';
export {readSettings, writeSettings} from '../infrastructure/storage/settings.mjs';
export * from '../simulation/index.mjs';
export {fitBridgeApproaches} from '../world/road-network/bridge-profiles.mjs';
export {fitNzRoadGrades,reconcileNzGrades} from '../world/road-network/nz-road-grades.mjs';
export {applyHillProfiles} from '../world/road-network/nz-hill-profiles.mjs';
export {profileWindow,applyRoadProfiles,applyStitchedProfile} from '../world/road-network/nz-profile-tiles.mjs';
export {fitTunnelProfiles} from '../world/road-network/tunnel-profiles.mjs';
export {pavementContact} from '../world/terrain/pavement-contact.mjs';
export {portalSurvey} from '../world/terrain/portal-survey.mjs';
export {cleanMapDuplicates} from '../infrastructure/asset-loader/map-cache-duplicates.mjs';
export {createMapPack, readCatalog, savedMapHandle} from '../infrastructure/asset-loader/local-map-pack.mjs';
export {loadHeightGrid} from '../infrastructure/asset-loader/height-grid.mjs';
export {nzDemWindow} from '../world/terrain/nz-dem-window.mjs';
export {nativeTerrain} from '../world/terrain/nz-native-dem.mjs';
export {localTerrain} from '../world/terrain/nz-fine-terrain.mjs';
export {nzLandmarkTerrain} from '../world/terrain/nz-landmark-terrain.mjs';
export {demPlan} from '../world/terrain/nz-dem-plan.mjs';
export {demRevision,gridPoint} from '../world/terrain/nz-dem-grid.mjs';
export {tunnelEnvelope,clipTunnelFace} from '../world/road-network/tunnel-clearance.mjs';
export {fitRoadStation,roadSections,pavementWidth,ROAD_CURVE_MARGIN} from '../world/road-network/road-alignment.mjs';
export {closeNzJunctions} from '../world/road-network/nz-junctions.mjs';
export {junctionSurfaceSteps} from '../world/road-network/junction-surface.mjs';
export {regionDistance} from '../world/streaming/region-distance.mjs';
export {clipRoadToRegion, roadRouteInRegion, roadRegionStatus, roadBoundaryPlan, roadRegionNeighbours, createRoadBoundary, boundaryControls, roadLinkInRegion} from '../world/road-network/road-region.mjs';
export {createRoadWindows,roadStaticGrid} from '../world/road-network/road-window.mjs';
export {createWorldClock, createWorldRecorder,firstWorldDivergence} from '../world/road-network/world-replay.mjs';
export {nzBackdropGrid,nzViewRange} from '../world/streaming/nz-backdrop.mjs';
export {channelIndex,waterSurface} from '../world/terrain/water-surface.mjs';
export {nzHouseBatch,nzHouseDetail} from '../world/nz-houses.mjs';
export {nzFuelIndex,nzFuelBatch} from '../world/nz-fuel.mjs';
export {nzBuildings} from '../world/nz-buildings.mjs';
export {wellingtonPrecinct,shopFronts} from '../world/wellington-commercial.mjs';
export {nzParcelSpace,nzHouseDatum,nzHouseBeds} from '../world/nz-parcels.mjs';
export {nzSurveyWindow} from '../world/streaming/nz-survey.mjs';
export {polygonClearance,insideRotatedBox,landTreeDensity} from '../world/streaming/vegetation-rules.mjs';
export {nzStreetIndex,nzSignalSites,nzSignalState,nzAttachStops,nzSignalDistance} from '../world/streaming/nz-streets.mjs';
export {nzRailIndex,nzRailTile} from '../world/streaming/nz-rail.mjs';
export {playerRoadCost} from '../world/road-network/player-route.mjs';
export {routeTime} from '../world/road-network/route-time.mjs';
export {routeGraph,routeLinks,routeDestination,routeContinuation} from '../world/road-network/route-graph.mjs';
export {joinScenicAccess} from '../world/road-network/scenic-access.mjs';
export {roomAddresses,trafficGraph,trafficReplica} from '../world/road-network/traffic-trips.mjs';
export {createTraffic,trafficCounts,trafficCapacity} from '../world/road-network/traffic.mjs';
export {speedingDriver} from '../world/road-network/traffic-speed.mjs';
export {overtakeRefusal} from '../world/road-network/traffic-overtake.mjs';
export {BUS_LINES,headwayMinutes} from '../world/road-network/traffic-schedule.mjs';
export {trafficMeshes,parkedCarPaint,bakeModel as bakeTrafficModel} from '../presentation/three-renderer/traffic-cars.mjs';
export {nzBusLiveryAt} from '../presentation/three-renderer/nz-bus-livery.mjs';
export {nzRoadBed,nzBedHeight} from '../world/terrain/nz-road-bed.mjs';
export {WorkerPool} from '../infrastructure/worker-pool.mjs';
export {nzRoadPaint} from '../world/road-network/nz-road-paint.mjs';
export {nzHouseMaterial} from '../presentation/three-renderer/nz-house-material.mjs';
export {nzFuelMaterial} from '../presentation/three-renderer/nz-fuel-material.mjs';
export {nzBlockMaterial} from '../presentation/three-renderer/nz-block-material.mjs';
export {nzGroundMaterial} from '../presentation/three-renderer/nz-ground.mjs';
export {nzSignalMaterials,nzSignalMeshes,nzSignMeshes} from '../presentation/three-renderer/nz-signals.mjs';
export {bindThree} from '../presentation/three-renderer/three-context.mjs';
export {createCarObject} from '../presentation/three-renderer/car-object.mjs';
export {popupStep,contactShadow} from '../presentation/three-renderer/car-body.mjs';
export {createCarUi} from '../presentation/hud/car-ui.mjs';
export {createKeyboardInput} from './input/keyboard-input.mjs';
export {createHaptics} from './haptics.mjs';
export {CONTROL_GROUPS,CONTROL_ACTIONS,CONTROL_ACTION,BINDABLE_ACTIONS,DEFAULT_PAD_BINDINGS,
  keyboardKeyLabel,keyboardBindingLabel,gamepadBindingLabel,padButtonName,menuPadButtons,detectPadFamily,detectPadModel,
  normalizePadBindings,reassignPadBinding} from './input/control-actions.mjs';
export {createRoamDrive} from './driver/ai-drive.mjs';
export {createRoamNav} from '../world/road-network/roam-nav.mjs';
export {installPauseIcons,wheelIcon} from '../presentation/hud/pause-map.mjs';
export {installReplay} from '../presentation/replay.mjs';
export {createPrewarmer} from './prewarm.mjs';
export {makeFpsMeter} from '../presentation/hud/fps.mjs';
export {scheduleFrame,createFrameLoop,createRoadFrameTime} from './frame.mjs';
export {RaceController} from './race/controller.mjs';
export {showGhost} from '../presentation/ghost.mjs';
export {raceDisplay} from '../presentation/hud/race-results.mjs';
export {createCarCatalog,CAR_CATALOG,CAR_BRAND_REGION,CAR_REGION_ORDER,CAR_FACETS,CAR_SORTS,CAR_GROUPS,CAR_VIEWS,carSections,carFamilyId,carModelCards} from '../presentation/hud/car-catalog.mjs';
export {carFamilyCard,openCarVariants} from '../presentation/hud/car-variants.mjs';
export {syncPortraitVisibility} from '../presentation/three-renderer/portrait-visibility.mjs';
export {installCarFilters} from '../presentation/hud/car-filters.mjs';

export * from './driver/road-world.mjs';
export {createTripFeed} from './driver/trip-feed.mjs';
export {saveRoadBody,restoreRoadBody,reconcileRoadMotion} from './driver/road-body-state.mjs';
export {boundedCheckpoint,compressCheckpoint,decompressCheckpoint,restoreCheckpointPaths} from './driver/road-checkpoint.mjs';
export {createRoadChallenge} from './driver/road-challenge.mjs';
export {roadPublisher,roadReader,roadStreams} from '../infrastructure/network/road-codec.mjs';
export {rearObstructed} from './driver/roam-motion.mjs';
export {pilotConditions,pilotPlan,avoidTraffic,startTurn,reverseForRoom} from './driver/roam-pilot.mjs';
export {playerPlanner} from './driver/player-planner.mjs';

// Only driving settings and world queries cross into the simulation. The stage,
// track and tuning can all change without rebuilding the simulation.
export function simulationEnvironment(world){
  const {settings, SURFACE_PARAMS, roadClear, inLake, withDryParams}=world;
  return {
    settings:{
      get setup(){return settings.setup},
      get upgrades(){return settings.upgrades},
      get esc(){return settings.esc},
      get tc(){return settings.tc},
      get abs(){return settings.abs},
      get wear(){return settings.wear},
      get aiKeys(){return settings.aiKeys},
    },
    SURFACE_PARAMS, roadClear, inLake, withDryParams,
    get track(){return world.track},
    get stageDef(){return world.stageDef},
    get stageIndex(){return world.stageIndex},
    get stageSeed(){return world.stageSeed},
    get weather(){return world.weather},
  };
}

export class GameContext {
  constructor({
    settings = {setup:{}, upgrades:{}, drive:'manual'},
    stageDef = {power:1}, surfaces = structuredClone(SURFACE_DEFAULTS),
    getWeather, getSeed, roadClear = () => true, inLake = () => false,
    withDryParams = fn => fn(),
  } = {}) {
    this.settings = settings;
    this.stageIndex = 0;
    this.stageDef = stageDef;
    this.stageGroup = null;
    this.track = this.car = this.race = this.rivals = null;
    this.ghost = this.ghostTraj = null;
    this.input = this.audio = this.particles = null;
    this.renderer = this.scene = this.camera = this.sun = this.post = null;
    this.demo = {on:settings.drive !== 'manual', nextT:0, line:null, plan:null};
    this.SURFACE_PARAMS = surfaces;
    this.getWeather = getWeather;
    this.getSeed = getSeed;
    this.roadClear = roadClear;
    this.inLake = inLake;
    this.withDryParams = withDryParams;
    settings.setup ??= {};
    settings.upgrades ??= {};
    this.simulation = createSimulation(simulationEnvironment(this));
    for (const id of Object.keys(this.simulation.CAR_SPECS)) {
      settings.setup[id] ??= defaultSetup();
      settings.upgrades[id] ??= defaultUpgrades();
    }
  }
  get weather(){ return this.getWeather?.() ?? null }
  get stageSeed(){ return this.getSeed?.() ?? 0 }
}
export {makaraTrails} from '../world/terrain/makara-trails.mjs';
export {makaraTile,makaraSummitTower} from '../presentation/three-renderer/makara-mesh.mjs';
