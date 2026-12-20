
// ---------- 车辆组装与车型热切换 ----------
// 逻辑全部在 car-object.mjs（经 RallyRuntime 暴露）；本壳只把页面态接进去。
// deps 全部用惰性 getter：本块先于 @@ai@@/@@ui@@ 求值，且各台架只装部分世界块——
// 首次调用才解引用，缺的块（cityLight、roamLaneOffset 等）按 typeof 落到 undefined。
RallyRuntime.bindThree(window.THREE);
const {makeCar}=RallyRuntime.createCarObject({
  get game(){return game},
  get settings(){return settings},
  get carColorOf(){return carColorOf},
  get CAR_ORDER(){return CAR_ORDER},
  get CAR_SPECS(){return CAR_SPECS},
  get resetPowertrain(){return resetPowertrain},
  contactShadow:RallyRuntime.contactShadow,
  get contactHeight(){return typeof contactHeight==='undefined'?undefined:contactHeight},
  get cityLight(){return typeof cityLight==='undefined'?undefined:cityLight},
  get roamLaneOffset(){return typeof roamLaneOffset==='undefined'?undefined:roamLaneOffset},
  get NZ_INDEX(){return typeof NZ_INDEX==='undefined'?[]:NZ_INDEX},
  get demo(){return typeof demo==='undefined'?undefined:demo},
  get trafficAvailable(){return typeof trafficAvailable==='undefined'?undefined:trafficAvailable},
  get cameraMode(){return typeof cameraMode==='undefined'?0:cameraMode},
  get cameraSnap(){return cameraSnap},
  set cameraSnap(v){cameraSnap=v},
});
const {popupStep,contactShadow}=RallyRuntime;
