// 车身构建 barrel：实现按职责拆分在同目录 car-*.mjs，此处保持既有导入面（car-object 与测试由此导入）。
export {carMesh,carBox,carQuad,carFacetGeometry,carFacets,vehicleParts,contactShadow,carMeshPart} from "./car-mesh-kit.mjs";
export {carHoodHeight,carBodySideWidth,swiftChinHeight,carNoseZ,carProfileAtHeight,carFlankHalfWidth,shapeCarFlanks,carPlanInset,carTailFold,carTailPoint,carLampPanel,carLampSurround,carEndPoint,carEndLamps,roadsterHoodEdge,carBumperPoint,wheelWell,shapeRoadsterArch,carCowl} from "./car-profiles.mjs";
export {buildSwiftNose,buildCarNose,buildRoadsterHood,buildCowlPanel,buildCarEnd,buildCarTail,utilityEnd,buildUtilityShell,buildX6Shell,x6LampRows,buildSimpleCarShell} from "./car-shells.mjs";
export {carCabinCorners,carSurfaceNormals,buildCarCabin,buildFramedWindscreen,buildConvertibleCabin,popupStep,buildPopups} from "./car-cabin.mjs";
export {buildCarDetails,buildRearWing} from "./car-details.mjs";
export {DRIVING_WHEEL_SEGMENTS,buildSpokeRim,wheelLathe,joinWheelParts,wheelGeometry,buildCarWheels,fitCarWheels,treadStyleKey,tyreTreadMaterial} from "./car-wheels.mjs";
export {motorcycleControls,motorcycleFork,motorcycleSwingarm,buildMotorcycle} from "./car-moto.mjs";
export {motorcycleBrake} from "./car-wheels.mjs";
export {buildDriver} from "./car-driver.mjs";
export {buildFarmTractor,livestockLoad,buildLivestock} from "./car-farm.mjs";
export {buildNZPassengerCommercial,buildCommercial,buildShogunCab,buildSemitrailer} from "./car-commercial.mjs";
