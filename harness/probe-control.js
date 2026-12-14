#!/usr/bin/env node
'use strict';
// ===== 无头 AI 圈速台架（仓库内持久化版；2025-12-08 按 na8diag 口径重建，原版随 /tmp 重启丢失）=====
// 加载游戏真实模块（THREE 真包 + 物理 + AI 链），在真实赛段上让自动驾驶开 N 圈，
// 输出圈速/复位/冲出赛道段落/逐帧 loss 行的量化数据。与 verify.js 分工：verify 只装物理做微工况回归，
// 这里装完整 AI 链做整圈回归——圈速、复位数、冲出段落是 judged 指标。
// 用法：node lap.js [--car na8] [--stage manfeild] [--laps 3] [--json out.json] [--trace]
//            [--probe R] [--dump lo:hi] [--esc 0-3] [--tc 0-3] [--abs 0/1] [--seed N] [--quiet]
// HARNESS_ROOT 环境变量切源码树（修复前/后 A/B）；重活跑远程（备忘录：ssh junhao@10.0.1.79）。
// 重建口径（与原台架一致的取舍，见 .zcode/notes.md⑦⑨⑪）：
//   · 沙箱 three.js 用 src/vendor 真包（需 AbortController/atob 全局）；weather=null（476 不装，
//     胎温 ODE 走环境温度兜底，与 verify.js 同口径）；lineGripFactor 不装（455 不装，橡胶线增益跳过）。
//   · 150-world 照常装载（circuitFootprintHeights 场馆整平在里面的 placeCircuitBuilding 里），
//     buildRoad/buildTerrain 装载后覆写为"只建接触数据"版：track.roadContact（路面/路肩三角顶点，
//     按 150 的顶点序：每样点 左/右 × 2）与 track.terrainContact（DIV+1 方格，groundHeight−.12，含湖面压低）——
//     130-ground 的 contactHeight 只消费这两组顶点，渲染几何不要。
//   · stream=null：contactHeight 走地形网格 + 路面三角路径；场馆走 buildCircuitVenue（不影响接触场，
//     只整平建筑地基、注册障碍）。
//   · stageSetup 复刻 loadStage 的非渲染路径（种子 / terrainOff / TERRAIN 尺寸 / activeSurfaces /
//     makeTrack / lineGuideInit+demoLine / venue / car.reset+race 状态复位），渲染分支不进。

const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.HARNESS_ROOT || (fs.existsSync(path.join(__dirname, '..', 'src', 'vendor', 'three.js')) ? path.join(__dirname, '..') : __dirname);

const argv = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) argv[a.slice(2)] = process.argv[i + 1] == null || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1], i += (argv[a.slice(2)] === true ? 0 : 1);
}

// ---------- 沙箱 ----------
const fakeEl = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, style: {}, textContent: '', innerHTML: '', width: 0, height: 0, querySelector: () => null, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, setPointerCapture() {}, dataset: {}, addEventListener() {}, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }), focus() {}, appendChild() {}, blur() {}, get parentElement() { return this === fakeEl._pb ? null : (fakeEl._pb = fakeEl()) } });
const stored = new Map();
const sandbox = {
  console, Math, JSON, Float64Array, Float32Array, Int32Array, Uint8Array, Uint32Array, Int8Array, Int16Array, Uint16Array, ArrayBuffer, Map, Set, Promise, Error, TypeError, RangeError, isFinite, Number, String, Boolean, Array, Object, Date, RegExp, Symbol, Proxy, WeakMap, WeakSet, BigInt,
  performance: { now: () => 0 },
  process: { env: Object.assign({}, process.env) }, // PLAN_KT 等 A/B 实验参数注入（浏览器端无 process，走默认值）
  URLSearchParams, setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {}, requestAnimationFrame() {},
  AbortController, TextDecoder, TextEncoder, self: {}, atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64'),
  location: { search: '' },
  matchMedia: () => ({ matches: false }),
  navigator: { maxTouchPoints: 0, getGamepads: () => [] },
  innerWidth: 800, innerHeight: 600, devicePixelRatio: 1,
  localStorage: { getItem: k => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, v), removeItem: k => stored.delete(k) },
  document: { getElementById: () => fakeEl(), querySelector: () => null, querySelectorAll: () => [], createElement: () => fakeEl(), createElementNS: () => fakeEl(), body: fakeEl(), documentElement: fakeEl(), addEventListener() {} },
  addEventListener() {},
  Image: function () { return { addEventListener() {} }; },
  weather: null, // 476 未加载：胎温 ODE 走环境温度兜底（与 verify.js 同口径）
};
sandbox.window = sandbox;
vm.createContext(sandbox);
require('./runtime').install(sandbox,ROOT);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/vendor/three.js'), 'utf8'), sandbox, { filename: 'three.js' });
const THREE = sandbox.window.THREE;

// ---------- 环境桩（渲染 / 流送 / 天气 / 车库 / UI 不装的模块对外暴露的符号） ----------
vm.runInContext('var fakeEl=' + fakeEl.toString() + ';', sandbox);
vm.runInContext(`
var stream=null;                 // 200-232 不装
// LONG_CHUNK 不再桩：050-route-long 已装载并声明（远端 node 25 对 vm 先 var 后 const 抛 SyntaxError）
var menuShow=()=>{},bindUI=()=>{},resize=()=>{},updateStageUI=typeof updateStageUI==='function'?updateStageUI:()=>{};
var buildMap=()=>null,buildOverview=()=>null,buildBigMap=()=>{},bigMap=null,drawMapScene=()=>{};
var lineGuideTint=()=>{},buildLineGuide=()=>{},updateLineGuide=()=>{}; // 455 不装
var lineGripFactor=null; // 476 不装：橡胶线增益跳过（490 的 && 短路——undeclared 会 ReferenceError，必须是值）
var navResetTrack=()=>{},navUpdate=()=>{},navClear=()=>{},navSetPOI=()=>{}; // 060 不装（漫游专用）
var roadClear=(x,z,margin)=>{const n=nearestRaw(x,z,1);return n.distance>((n.sample&&n.sample.w)||track.width)*.5+margin}; // 170 不装：摆位几何判据照抄
var inLake=(x,z)=>{const L=activeLake;if(!L)return false;const dx=(x-L.x)/L.rx,dz=(z-L.z)/L.rz;return dx*dx+dz*dz<1.2};
var addSky=()=>{},envFromSky=()=>{},buildStreamBackdrop=()=>{},makeStream=()=>null,streamDispose=()=>{},streamInit=()=>{},placeLakes=()=>{};
var buildScenery=()=>{},buildProps=()=>{},placeRoamLakes=()=>{},buildRoamWorld=()=>{};



var setupChanged=()=>{},renderGarage=()=>{},showCarDetail=()=>{},hideCarDetail=()=>{},updateGarageTuningLines=()=>{};
var withDryParams=f=>typeof f==='function'?f():undefined;    // 476 不装：干燥基准直通
var weatherStageReset=()=>{};
var updateHUD=()=>{},updateCps=()=>{},updateMinimap=()=>{},updateBigMap=()=>{};
var mapHold=()=>false; // 511 不装：大地图冻结逻辑不存在
`, sandbox, { filename: 'stubs.js' });

// ---------- 按构建顺序加载游戏模块 ----------
const MODULES = [
  'src/js/application/010-base.js',
  'src/js/world/track/014-circuit-elevation.js',
  'src/js/world/track/015-laguna.js', 'src/js/world/track/016-okayama.js', 'src/js/world/track/017-fuji.js',
  'src/js/world/track/018-bathurst.js', 'src/js/world/track/019-spa.js', 'src/js/world/track/019-suzuka.js', 'src/js/world/track/019-interlagos.js',
  'src/js/world/track/020-nordschleife.js', 'src/js/world/track/020-goldenport.js',
  'src/js/world/track/040-route-circuit.js',          // stageSeed / terrainOff / activeSurfaces
  'src/js/world/track/050-route-long.js',            // 拉力长段生成（generateLongRoute——bayin 等随机拉力赛段 headless 需要）
  'src/js/world/track/020-circuit-venues.js',
  'src/js/world/terrain/052-landform.js', 'src/js/world/terrain/054-profile-terrain.js', // land / baseHeight
  'src/js/world/track/020-stages.js',
  'src/js/world/track/020-default-stages.js',
  'src/js/application/030-state.js', 'src/js/infrastructure/storage/records.js',
  'src/js/world/track/110-track.js',                  // makeTrack / indexSamples / nearestRaw / sampleSurface
  'src/js/world/track/120-stage.js',                  // loadStage（只取 placeLake / updateStageUI 等；主装配走 stageSetup）
  'src/js/world/terrain/130-ground.js',                 // groundHeight / contactHeight / contactNormal
  'src/js/presentation/three-renderer/140-textures.js',               // 纹理生成（venue 材质要）
  'src/js/world/150-world.js',                  // circuitFootprintHeights / placeCircuitBuilding（buildRoad/Terrain 装载后覆写）
  'src/js/world/151-circuit-venue.js', 'src/js/world/152-circuit-buildings.js',
  'src/js/presentation/three-renderer/300-car-body.js', 'src/js/presentation/three-renderer/320-car-object.js',
  'src/js/presentation/hud/545-garage.js',                // setup 链真装（applySetup：避震硬件×细调×四轮定位的 spec 组合；bindGarage 有 DOM 守卫不触发）
  'src/js/application/driver/400-ai-mode.js', 'src/js/application/race/415-school.js', 'src/js/world/track/420-long-surfaces.js',
  'src/js/application/driver/460-ai-drive.js', 'src/js/application/race/465-rivals.js', 'src/js/infrastructure/network/466-netplay.js', 'src/js/application/input/472-input.js', 'src/js/application/race/480-race.js',
  'src/js/application/player-motion.js',
  'src/js/presentation/hud/540-car-ui.js',                // specPeaks / benchmarkAcceleration（--bench 用；顶层只有函数声明）
];
for (const m of MODULES) {
  const p = path.join(ROOT, m);
  if (!fs.existsSync(p)) { console.error('# 缺模块 ' + m); process.exit(1); }
  vm.runInContext(fs.readFileSync(p, 'utf8'), sandbox, { filename: m });
}

// 030-state 用 let 声明了 renderer/scene/camera/sun/particles/audio 等全局（等 makeRenderer 赋值），
// 遮蔽了前面的 var 桩——模块装载完再赋值一次（let 绑定可写）
vm.runInContext(`
renderer={shadowMap:{needsUpdate:false},render(){},setSize(){},domElement:fakeEl(),capabilities:{isWebGL2:true},outputColorSpace:0};
camera={far:800,near:.1,position:{x:0,y:0,z:0,set(){},copy(){}},updateProjectionMatrix(){}};
sun={position:{x:0,y:0,z:0,set(){}},color:{set(){},copy(){},r:1,g:1,b:1},intensity:1,shadow:{camera:{far:330},updateProjectionMatrix(){}}};
scene={add(){},remove(){},fog:{color:{set(){},copy(){}}},environment:null,background:null,traverse(){}};
particles={emit(){},clear(){}};
audio={beep(){},volume(){},pause(){},resume(){}};
var DT=1/60; // 主循环逐帧步长（race.update(DT) 在沙箱内调用）
// 120 的 updateStageUI 在模块装载时覆盖了前面的桩（同名 function 声明优先）——台架不渲染选段面板，整体覆写
updateStageUI=function(){};
`, sandbox, { filename: 'globals.js' });

// ---------- 覆写渲染分支：接触数据-only 的 buildRoad / buildTerrain（顶点序与 150 逐位一致） ----------
vm.runInContext(`
buildRoad=function(){
  const isCirc=!!stageDef.circuit,W=track.width,n=track.count;
  const road=new Float32Array((n+1)*2*3),sh=new Float32Array((n+1)*2*3);
  for(let i=0;i<=n;i++){
    const s=track.samples[i];
    for(const side of[-1,1]){
      const vi=i*2+(side<0?0:1),o=vi*3;
      road[o]=s.p.x+s.r.x*W*.5*side; road[o+1]=s.p.y; road[o+2]=s.p.z+s.r.z*W*.5*side;
      const W2=W*.5+(isCirc?.95:1.1);
      sh[o]=s.p.x+s.r.x*W2*side; sh[o+1]=s.p.y-(isCirc?.03:.09); sh[o+2]=s.p.z+s.r.z*W2*side;
    }
  }
  const attr=a=>({array:a,getX:i=>a[i*3],getY:i=>a[i*3+1],getZ:i=>a[i*3+2],count:a.length/3});
  track.roadContact=[attr(road),attr(sh)];
};
buildTerrain=function(){
  const div=TERRAIN_DIVISIONS,size=TERRAIN_SIZE,h=new Float32Array((div+1)*(div+1));
  for(let row=0;row<=div;row++)for(let col=0;col<=div;col++){
    const x=-size*.5+col*size/div,z=-size*.5+row*size/div;
    let y=groundHeight(x,z,nearestRaw(x,z,2))-.12;
    if(activeLake){const L=activeLake,dx=(x-L.x)/L.rx,dz=(z-L.z)/L.rz,t2=dx*dx+dz*dz;
      if(t2<1.08){const w=smooth(clamp((1.08-t2)/.42,0,1));y=lerp(y,L.y-.15,w)}}
    h[row*(div+1)+col]=y;
  }
  track.terrainContact={array:h,getY:i=>h[i]};
};
buildGates=function(){};
`, sandbox, { filename: 'contact.js' });

// ---------- 桥 ----------
vm.runInContext(`
this.__expose=function(){
  return { STAGES, stageDefOf:i=>STAGES[i], setStage(i){stageIndex=i;stageDef=STAGES[i];return stageDef}, set seed(v){stageSeed=v}, get seed(){return stageSeed},
    makeTrack, get track(){return track}, setTrack(t){track=t}, settings, demo, CAR_SPECS,
    makeInput(){return makeInput()}, get input(){return input}, set input(v){input=v}, makeRace, set race(v){race=v}, get race(){return race},
    updateCar, stepVehicleMotion, vehicleWheels, resetPowertrain, ensureRb, contactHeight, contactNormal, groundHeight, baseHeight, nearestRaw, samplesNear,
    setCar(c){car=c}, get car(){return car}, planKey, buildDrivePlan, planCaps, demoLine, lineGeo, planLapState,
    SURFACE_PARAMS, tireGrip, steeringRange, demoDrive, planDrive, tyreAvgFac, tyreFac, clamp, fmt, get demoObj(){return demo}, lineAbsK:game.simulation.lineAbsK, planSteady, LESSONS, lessonById, lessonPlace, get lesson(){return lesson}, get lessonRetry(){return lessonRetry}, lessonMetricValue, lessonMedal,
    applyUpgrades, applySpec, applySetup, fineUnlocked, applyPack, UPGRADE_PACKS, defaultUpgrades, defaultSetup, SETUP_FIELDS, specPeaks };
};
`, sandbox, { filename: 'bridge.js' });
const B = sandbox.__expose();

// ---------- 赛段装配（loadStage 的非渲染路径，环线/真实赛道分支口径） ----------
function stageSetup(stageName, customSeed) {
  const idx = B.STAGES.findIndex(s => s.id === stageName);
  if (idx < 0) { console.error('# 未知赛段 ' + stageName + '（可选：' + B.STAGES.map(s => s.id).join(' ') + '）'); process.exit(1); }
  B.setStage(idx);
  const st = B.stageDefOf(idx);
  const isStream = !!st.streamCircuit; // 纽北类流送赛道：游戏里接地由 2.5 m 瓦片提供，从不当场建全图网格/场馆
  vm.runInContext(`
    stageSeed=stageDef.real||stageDef.roam?(stageDef.fixSeed||ROAM_SEED):(${customSeed != null ? customSeed : '(((Date.now()^Math.floor(Math.random()*1e9))>>>0)%9000+1000)'});
    seed=stageSeed*131+stageIndex*977;
    terrainOff={x:0,z:0};
    ${isStream?'// 流送赛道保留 460/180 默认（2.5m 路缘过渡 ≈ 游戏 FINE_CELL 3.5m）；stageDef 的 8192m 是给瓦片用的，建网格=45m 量化':'TERRAIN_SIZE=stageDef.terrainSize||460; TERRAIN_DIVISIONS=stageDef.terrainDivisions||180;'}
    obstacles.length=0;placedZones.length=0;propsAnim=null;
    if(stageGroup){stageGroup.traverse(()=>{});}
    stageGroup=new T.Group();
    land=null;
  `, sandbox);
  const genPts = vm.runInContext('var __trng=mulberry32(stageSeed*7919+stageIndex*104729);var __gen=generateStagePoints(stageDef,__trng);makeTrack(stageDef,__gen,__trng);"ok"', sandbox, { filename: 'gen' });
  // 过渡面：真实赛道全场柏油；长赛段与游戏 loadStage 同序同 trng（gen 之后、demoLine 之前）调
  // placeLongSurfaces（泥泞/薄冰带按可爬纵坡排布）——台架此前漏了这一步，拉力段跑成纯碎石，代表性缺口
  vm.runInContext('activeSurfaces=track.long?placeLongSurfaces(stageDef,__trng):[];lineGuideInit();demoLine();', sandbox);
  // 接触数据：路面/路肩三角全赛道都要（游戏流送路径也叠 roadTri）；地形网格只给非流送赛道建——
  // 流送赛道不建 = contactHeight 走 130 精确 groundHeight 兜底（与游戏 2.5m 瓦片同为近解析高度）；
  // 曾给纽北建 45m 网格，R73 等起伏弯横坡被量化歪，5 台半热熔车集体摔车 +23~53s（实测教训）
  vm.runInContext('buildRoad();' + (isStream ? '' : 'buildTerrain();'), sandbox);
  if (st.venue && !isStream) vm.runInContext('buildCircuitVenue(stageDef.venue)', sandbox); // 流送分支的游戏 loadStage 不建场馆
  vm.runInContext('indexObstacles()', sandbox);
  if (process.env.HARNESS_DEBUG) console.error('# obstacles=' + vm.runInContext('obstacles.length', sandbox));
  return st;
}

// ---------- 主程序 ----------
const DT = 1 / 60, LAPS = +(argv.laps || 3);
const _t0=Date.now(); const st = stageSetup(argv.stage || 'manfeild', argv.seed != null ? +argv.seed : null); if(process.env.HARNESS_DEBUG) console.error('# stageSetup(含 makeTrack/demoLine/接触数据/venue): '+(Date.now()-_t0)+'ms');
const sp = B.CAR_SPECS[argv.car || 'na8'];
if (!sp) { console.error('# 未知车型 ' + argv.car); process.exit(1); }
console.log(`# 赛段 ${st.id}（seed ${B.seed}）样点 ${B.track.count} · 长度 ${(B.track.length / 1000).toFixed(3)} km · 车 ${sp.id} · ${LAPS} 圈`);
if (argv.esc != null || argv.dsc != null) B.settings.esc = +(argv.esc ?? argv.dsc);
if (argv.tc != null || argv.asc != null) B.settings.tc = +(argv.tc ?? argv.asc);
if (argv.abs != null) B.settings.abs = argv.abs !== '0';
if (argv.upgrades) { // --upgrades p3w2b2l1s2：注入改装档并改写 spec（--bench A/B 采集用；跑圈模式同样生效）
  const u = {};
  for (const m of String(argv.upgrades).matchAll(/([pwbls])(\d)/g)) u[m[1]] = +m[2];
  B.settings.upgrades[sp.id] = Object.assign(B.defaultUpgrades(), u);
  B.applySpec(sp.id); // 完整链：改装（动力/质量/制动/差速）+ 调校组合（避震硬件/定位/离地）
}
if (argv.setup) { // --setup camF=-2.8,ride=-30,arbF=1.1：注入调校（GT 式定位/细调 A/B 用；合法域按 SETUP_FIELDS 截断）
  const f = B.SETUP_FIELDS, g = {};
  for (const m of String(argv.setup).matchAll(/([a-zA-Z]+)=(-?[\d.]+)/g)) if (f[m[1]]) g[m[1]] = +m[2];
  const s = Object.assign(B.defaultSetup(), B.settings.setup[sp.id], g);
  for (const k in f) s[k] = B.clamp(+s[k], f[k][0], f[k][1]);
  B.settings.setup[sp.id] = s;
  B.applySpec(sp.id); // 与 --upgrades 同一条链（applySetup 乘子全从 SPEC_BASE 重算，幂等）
}

// ---------- 能力台架：--bench 输出标准化参数表（0-200 / 制动 / 定圆三半径 / 极速），不跑圈 ----------
// 用途：10.0.1.79 上的参数采集——每车一份能力基线（stock）+ 每类改装件的 A/B 实测对账
if (argv.bench) {
  const tB = Date.now();
  const assists = { manual: true, esc: true, tc: true, abs: true, optimalTyres: true }; // 规格面板同款量测口径
  const full = { throttle: 1, brake: 0, handbrake: false, steer: 0 };
  const freshVehicle = () => { // 每个阶段全新车辆：胎温/磨耗回环境——跨阶段复用会让极速的胎热污染制动段（实测 0.986g→0.9g 假回退）
    const v = { spec: sp, position: { x: 0, z: 0 }, speed: 0, lateral: 0, yaw: 0, yawRate: 0, steerAngle: 0, loadAx: 0, loadAy: 0, wheelspin: 0, reverseHold: 0 };
    B.resetPowertrain(v);
    return { v, wheels: B.vehicleWheels(sp, () => 'tarmac') };
  };
  // ① 0-100 / 0-200 秒表 + 3s 末速
  let { v: vehicle, wheels } = freshVehicle();
  const marks = [100, 200], times = [];
  let speed3 = 0;
  for (let i = 0; i < 60 * 300 && times.length < marks.length; i++) {
    const before = vehicle.speed;
    B.stepVehicleMotion(vehicle, full, wheels, 'tarmac', DT, assists);
    if (i === 180) speed3 = vehicle.speed;
    while (times.length < marks.length && vehicle.speed >= marks[times.length] / 3.6) {
      const vT = marks[times.length] / 3.6;
      times.push(i * DT - (vehicle.speed - vT) / Math.max(.01, vehicle.speed - before) * DT);
    }
  }
  // ② 极速：固定 90s 全油取末速（限速渐变的渐近平台，A/B 同口径可比）
  ({ v: vehicle, wheels } = freshVehicle());
  for (let i = 0; i < 60 * 90; i++) B.stepVehicleMotion(vehicle, full, wheels, 'tarmac', DT, assists);
  const topSpeedKmh = vehicle.speed * 3.6;
  // ③ 100-0 制动（全新冷胎）：从 min(250, 0.92×极速取整十) 定速 0.5s → 满刹（ABS 开）到停
  ({ v: vehicle, wheels } = freshVehicle());
  const fromKmh = Math.min(250, Math.floor(sp.topSpeed * 3.6 * .92 / 10) * 10), vT = fromKmh / 3.6;
  while (vehicle.speed < vT) B.stepVehicleMotion(vehicle, full, wheels, 'tarmac', DT, assists);
  for (let i = 0; i < 30; i++) B.stepVehicleMotion(vehicle, { throttle: B.clamp((vT - vehicle.speed) * .5, 0, 1), brake: 0, handbrake: false, steer: 0 }, wheels, 'tarmac', DT, assists);
  const z0 = vehicle.position.z;
  let dist = 0;
  for (let i = 0; i < 60 * 120; i++) {
    B.stepVehicleMotion(vehicle, { throttle: 0, brake: 1, handbrake: false, steer: 0 }, wheels, 'tarmac', DT, assists);
    dist = vehicle.position.z - z0;
    if (vehicle.speed < .05) break;
  }
  const brakeMeanG = vT * vT / (2 * dist) / 9.81, brakeDistCold = dist;
  // ③b 热保持（b 档收益第二半，490 热衰减口径）：同一辆车背靠背再停五次——第一停已把盘加热（上面的冷停），
  // 原厂街道配方盘温爬进衰减区后停距变长（brakeHot>1），赛用件（b1/b2）守住（≈1）。每停之间全油门拉回
  // vT（同 0.5s 定速整备），不留额外冷却时间——赛道日的「连续圈」口径
  const assistsHot = { ...assists, optimalTyres: false }; // 热衰减只积分真实慢状态（optimalTyres 门控跳过）——热停段切真实口径，胎热两边同额发生
  const hotDists = [];
  for (let n = 0; n < 5; n++) {
    while (vehicle.speed < vT) B.stepVehicleMotion(vehicle, full, wheels, 'tarmac', DT, assistsHot);
    for (let i = 0; i < 30; i++) B.stepVehicleMotion(vehicle, { throttle: B.clamp((vT - vehicle.speed) * .5, 0, 1), brake: 0, handbrake: false, steer: 0 }, wheels, 'tarmac', DT, assistsHot);
    const zH = vehicle.position.z;
    for (let i = 0; i < 60 * 120; i++) {
      B.stepVehicleMotion(vehicle, { throttle: 0, brake: 1, handbrake: false, steer: 0 }, wheels, 'tarmac', DT, assistsHot);
      dist = vehicle.position.z - zH;
      if (vehicle.speed < .05) break;
    }
    hotDists.push(dist);
  }
  const brakeHot = +(hotDists[4] / hotDists[0]).toFixed(3);
  // ④ 定圆侧向 g：R20/R40/R100 三点（占用探针同款，u·G = 该半径可稳住的侧向加速度）。
  // 两级扫掠：粗扫步进 .025（与 440/445 同款，量化格 ≈0.3 m/s²——单格翻转曾把 s 档改装误读成 −2.7%
  // 回退），在最后一个可行区间内再细分 5 步取极限——台架侧精度 ↑，游戏侧 planSteady 调用序列不动
  const G = B.tireGrip(sp, 'circuit') * 9.81, latG = {};
  for (const R of [20, 40, 100]) {
    let lo = 0, hi = 0;
    for (let u = .5; u <= 1.051; u += .025) { const s2 = B.planSteady(sp, 'circuit', 1, u, R); if (s2.ok) { lo = hi; hi = u; } else break; }
    if (hi > lo) for (let u = hi + .005; u <= hi + .0249; u += .005) { const s2 = B.planSteady(sp, 'circuit', 1, u, R); if (s2.ok) hi = u; else break; }
    latG['R' + R] = +(hi * G).toFixed(2);
  }
  const pk = B.specPeaks(sp);
  const out = { bench: true, car: sp.id, upgrades: argv.upgrades || 'stock', mass: sp.mass, ps: pk.ps, tQ: pk.tQ, brakeForce: sp.brakeForce,
    zeroTo100: +times[0].toFixed(2), zeroTo200: times[1] != null ? +times[1].toFixed(2) : null, speed3s: +speed3.toFixed(1),
    brakeFromKmh: fromKmh, brakeDist: +brakeDistCold.toFixed(1), brakeMeanG: +brakeMeanG.toFixed(3), brakeHot, brakeTEnd: +(vehicle.brakeT?.[0] ?? 0).toFixed(0),
    latG, topSpeedKmh: +topSpeedKmh.toFixed(1), wallMs: Date.now() - tB };
  if (argv.json) fs.writeFileSync(argv.json, JSON.stringify(out));
  console.log(`# 台架 ${sp.id}${argv.upgrades ? ' · ' + argv.upgrades : ' · 原厂'}: 0-100 ${out.zeroTo100}s · 0-200 ${out.zeroTo200 ?? '-'}s · 极速 ${out.topSpeedKmh} km/h · 制动 ${out.brakeDist} m @ ${out.brakeMeanG}g · 侧g R20/R40/R100 ${latG.R20}/${latG.R40}/${latG.R100}`);
  process.exit(0);
}

// ---------- 开跑：装车、发车、逐帧 race.update，判圈/复位/冲出段落 ----------
if (process.env.HARNESS_DEBUG) console.error('# scene=' + vm.runInContext('typeof scene', sandbox) + ' camera=' + vm.runInContext('typeof camera', sandbox) + ' stageGroup=' + vm.runInContext('typeof stageGroup', sandbox));
vm.runInContext('settings.car='+JSON.stringify(sp.id)+';car=makeCar();car.setType(settings.car);input=makeInput();race=makeRace();', sandbox);
if(argv.aikeys!=null)vm.runInContext('settings.aiKeys='+(argv.aikeys===true||argv.aikeys!=='false')+';', sandbox); // AI 操作层 A/B：--aikeys false=模拟量直写
if(argv.dbg)vm.runInContext('demo.dbgOn=true;', sandbox); // --dbg：逐 30 帧打印计划调试量（vt/cmd/dCap/e/psi…450 demo.dbg）
  // 稳态占用探针：--probe R 量"R 定圆上最高可稳住占用"（AI 弯速问题第一诊断工具）
if (argv.probe) {
  for (let i = 0; i < 30 && !B.demo.plan; i++) { B.input.state.throttle = 0; B.updateCar(DT); }
  const G = B.tireGrip(sp, 'circuit') * 9.81;
  console.log('G(circuit)=' + G.toFixed(2) + ' m/s², 车=' + sp.id);
  const R = argv.probe === true ? 40 : +argv.probe;
  let hi = 0;
  for (let u = .5; u <= 1.051; u += .025) { const s2 = B.planSteady(sp, 'circuit', 1, u, R); if (s2.ok) hi = u; else break; }
  console.log('R=' + String(R).padEnd(5) + ' 最高稳住占用 u=' + hi.toFixed(3) + '  (u·G=' + (hi * G).toFixed(2) + ' m/s², v@R=' + Math.sqrt(hi * G * R).toFixed(1) + ' m/s)');
  process.exit(0);
}
// 计划/曲率 dump：--dump lo:hi 打印 lo..hi 样点的剖面（弯速诊断）
if (argv.dump) {
  for (let i = 0; i < 30 && !B.demo.plan; i++) { B.input.state.throttle = 0; B.updateCar(DT); }
  const P = B.demo.plan, geo = P.geo, [lo, hi] = argv.dump.split(':').map(Number), sf0 = P.sf[0], caps = P.caps.surf[sf0];
  console.log('# caps.tab.umax=' + caps.tab.umax.toFixed(3) + ' tight=' + caps.tight.umax.toFixed(3) + (caps.big ? ' big=' + caps.big.umax.toFixed(3) : ''));
  console.log('# caps.surf: ' + Object.keys(P.caps.surf).map(k => k + ' tab=' + P.caps.surf[k].tab.umax.toFixed(3) + ' tight=' + P.caps.surf[k].tight.umax.toFixed(3)).join(' · '));
  console.log('i    s(m)   kappa    kEff     plan.v  vFly   lat(需uG)  uTight门  line.off  sf');
  for (let i = lo; i <= hi; i++) {
    const k = geo.k[i], ke = P.kEff[i], v = P.v[i], uG = v * v * k / (B.tireGrip(sp, 'circuit') * 9.81);
    console.log(String(i).padStart(4), geo.s[i].toFixed(0).padStart(5), k.toFixed(4).padStart(8), ke.toFixed(4).padStart(8), v.toFixed(1).padStart(6), (P.vFly ? P.vFly[i].toFixed(1) : '-').padStart(6), uG.toFixed(3).padStart(8), k > 1 / 28 ? 'Y' : '.', B.demo.line.off[i].toFixed(1).padStart(8), '  ' + P.sf[i]);
  }
  process.exit(0);
}


// ---------- 主程序 ----------

const loss = { rows: [] };
const t0 = Date.now();
let frame = 0;
let settle = 1.2; // 静置悬挂（发车格上先跑 1.2 s，不计圈）
let nextCp0 = vm.runInContext('race.nextCp', sandbox);
const episodes = []; let ep = null;
const resetLog = []; let lastResets = 0;
const lapBest = [];
function snap(r) {
  const car = B.car, seg = car.trackIndex, P = B.demo.plan, geo = P ? P.geo : null, wl = car.wheels || (car.wheelsArr || null);
  let tFL = 0, tFR = 0, tRL = 0, tRR = 0;
  if (car.tyreState) { [tFL, tFR, tRL, tRR] = car.tyreState.t; }
  else if (car.tyreT) { tFL = car.tyreT[0]; tFR = car.tyreT[1]; tRL = car.tyreT[2]; tRR = car.tyreT[3]; }
  else if (wl && wl[0] && wl[0].temp != null) { tFL = wl[0].temp; tFR = wl[1].temp; tRL = wl[2].temp; tRR = wl[3].temp; }
  const row = {
    tf: +B.tyreFac(sp, car.surface).toFixed(3), tt: +((tFL + tFR + tRL + tRR) / 4).toFixed(1), tFL: +tFL.toFixed(1), tFR: +tFR.toFixed(1), tRL: +tRL.toFixed(1), tRR: +tRR.toFixed(1), bt: +(car.brakeT?.[0] ?? 0).toFixed(0), // bt=前轴盘温（490 brakeT=[前,后]）
    fF: 1, fR: 1, st: +(B.input.state.steer || 0).toFixed(3), ay: +car.loadAy.toFixed(1), ws: +car.wheelspin.toFixed(3), lat: +Math.abs(car.lateral || 0).toFixed(1),
    cmd: 0, areq: 0, dCap: 0, bAvail: 0, vt2: 0,
    seg, s: geo ? +geo.s[seg].toFixed(1) : 0, v: +car.speed.toFixed(2),
    vp: P ? +(P.v[seg] || 0).toFixed(2) : 0, e: 0, k: geo ? +geo.k[seg].toFixed(5) : 0,
    thr: +(B.input.state.throttle || 0).toFixed(2), brk: +(B.input.state.brake || 0).toFixed(2), lap: vm.runInContext('race.lap', sandbox),
  };
  // 抓地因子按轴（485 tyreFac 带轴参数时）
  try { row.fF = +B.tyreAvgFac(sp, car.surface).toFixed(3); } catch {}
  loss.rows.push(row);
}
let lastLapSeen = null, doneLaps = 0;
let stageTime = null; // 点对点长赛段（拉力）的完赛时间：race.state='finished' 而 lastLap 不设置（480 的赛段口径）
vm.runInContext("this.__step=()=>{const alive=race.update(DT);let e=0;{const L=demo.line;if(L&&L.qx){let bd=1e9;const i0=Math.max(0,car.trackIndex-6),i1=Math.min(L.qx.length-1,car.trackIndex+8);for(let j=i0;j<=i1;j++){const dx=car.position.x-L.qx[j],dz=car.position.z-L.qz[j],d=dx*dx+dz*dz;if(d<bd)bd=d}e=Math.sqrt(bd)}}return{alive,state:race.state,time:race.time,resets:race.resets,lap:race.lap,lastLap:race.lastLap,lastLapValid:race.lastLapValid,off:car.offroad,idx:car.trackIndex,dist:car.distance,x:car.position.x,z:car.position.z,ang:car.steerAngle,slip:Math.atan2(car.lateral,Math.max(1,car.speed)),e,des:input.state.steer}}", sandbox);
// —— 驾驶课程模式：AI 跑课（能力验证网）——
if (argv.lesson) {
  const def = B.lessonById(argv.lesson);
  if (!def) { console.error('# 未知课程 ' + argv.lesson + '（可选：' + B.LESSONS.map(l => l.id).join(' ') + '）'); process.exit(1); }
  const _c0 = Date.now();
  stageSetup(def.stage, null); // 台架自己的 loadStage 等价物（游戏 loadStage 渲染耦合，headless 不进）
  vm.runInContext('settings.car=' + JSON.stringify(def.car) + ';car.setType(settings.car);demo.plan=null;demo.on=true;', sandbox);
  vm.runInContext('race.reset();lineGuideInit();demoLine();lessonPlace(lessonById(' + JSON.stringify(def.id) + '),{ai:true});race.state=\'countdown\';race.countdown=.2;', sandbox, { filename: 'lesson' });
  if (process.env.HARNESS_DEBUG) console.error('# lesson 装配: ' + (Date.now() - _c0) + 'ms');
  for (;;) {
    frame++;
    const S = sandbox.__step();
    if (!B.lesson && B.lessonRetry) {
      const R2 = B.lessonRetry;
      const val = +(+R2.v).toFixed(2);
      console.log('课程 ' + R2.def.id + ' · ' + R2.def.name + ' · ' + (R2.invalid ? '无效' : '成绩 ' + val) + ' · 奖牌 ' + ['—','🥉','🥈','🥇'][R2.medal] + ' · 复位 ' + S.resets);
      const verdict = { lesson: R2.def.id, name: R2.def.name, car: R2.def.car, stage: R2.def.stage, metric: R2.def.metric.kind, value: val, medal: R2.medal, invalid: !!R2.invalid, resets: S.resets, wallMs: Date.now() - t0 };
      if (argv.json) fs.writeFileSync(argv.json, JSON.stringify(verdict));
      process.exit(0);
    }
    if (process.env.HARNESS_DEBUG && B.lesson && frame % 150 === 0) console.error('# t=' + S.time.toFixed(1) + ' gate' + B.lesson.gateIdx + ' v=' + (B.car.speed*3.6).toFixed(0) + ' thr=' + (B.input.state.throttle||0).toFixed(2) + ' brk=' + (B.input.state.brake||0).toFixed(2) + ' k=' + (B.loss && '') + ((B.demo.plan&&B.demo.plan.geo.k[B.car.trackIndex]||0).toFixed(4)));
    if (!S.alive || S.state === 'finished') { console.error('# 课程未完成即结束 state=' + S.state); const verdict = { lesson: def.id, name: def.name, car: def.car, stage: def.stage, metric: def.metric.kind, value: 0, medal: 0, invalid: true, resets: S.resets, wallMs: Date.now() - t0 }; if (argv.json) fs.writeFileSync(argv.json, JSON.stringify(verdict)); process.exit(0); }
    if (Date.now() - t0 > 300000) { console.error('# 课程超时护栏 300s'); const verdict = { lesson: def.id, name: def.name, car: def.car, stage: def.stage, metric: def.metric.kind, value: 0, medal: 0, invalid: true, resets: S.resets, wallMs: Date.now() - t0 }; if (argv.json) fs.writeFileSync(argv.json, JSON.stringify(verdict)); process.exit(0); }
  }
}
const ARM=argv.arm||'keys';
if(ARM==='bang'||ARM==='rawbang'||ARM==='raw'){
  // 对照臂注入（探针专用，不进游戏）：同一份 AI 连续指令 des（aiKeys=false 口径），不同作动层——
  // bang=二值按键+全链（472 斜坡+转向机）；rawbang=二值按键+零处理直写（无手感层的键盘极端）；
  // raw=连续指令+零处理直写（直接操作数据的极端）。逐帧计量击键次数/转向角活动量
  vm.runInContext(`
    var _realVM=stepVehicleMotion,_realSDD=stepDigitalDriving,_bbPed={steer:0,throttle:0},_bbKey=0,_bbToggles=0,_bbH=${argv.hyst?+argv.hyst:.06},_arm='${ARM}';
    // 只包装实跑（v===car，440 标定探针的 planCar 对象不包——标定口径恒模拟量不受污染）
    stepVehicleMotion=function(v,c,w,sf,dt,o,ps,rc,ga){
      const isCar=v===car;
      if(isCar&&(_arm==='bang'||_arm==='rawbang')){
        const des=c.steer,cur=v.steerAngle/v.spec.maxSteer;
        const key=des>cur+_bbH?1:des<cur-_bbH?-1:0;
        if(key!==_bbKey){_bbToggles++;_bbKey=key}
        _realSDD(_bbPed,key,0,dt);
        c.steer=_arm==='bang'?_bbPed.steer:key;
      }
      const r=_realVM(v,c,w,sf,dt,o,ps,rc,ga);
      if(isCar&&_arm==='raw'){v.steerReq=c.steer;v.steerAngle=c.steer*v.spec.maxSteer}
      else if(isCar&&_arm==='rawbang'){v.steerReq=c.steer;v.steerAngle=c.steer*v.spec.maxSteer}
      return r;
    };
  `, sandbox, { filename: 'arm.js' });
}
if (process.env.PLAN_DBG) {
  // 计划重建探针（PLAN_DBG=1）：包装 buildDrivePlan 计数 + 每 60 帧打重建数/盘温/衰减桶——
  // planKey 的 .b 盘温桶若在舍入边界上抖动（制动升温↔滑行降温反复跨界），460:47 的帧内比对会逐帧
  // 全量重建计划（planCaps+buildDrivePlan 每次几十 ms），一格从 30 s 墙钟涨到 13 min（bang-gryaris-muchen 实测）
  vm.runInContext(`var _realBDP=buildDrivePlan,_bdpN=0;buildDrivePlan=function(sp){_bdpN++;return _realBDP(sp)};`, sandbox, { filename: 'plandbg.js' });
}
if(ARM==='keys')vm.runInContext('settings.aiKeys=true;', sandbox);
else vm.runInContext('settings.aiKeys=false;', sandbox);
{const _t1=Date.now(); vm.runInContext("race.start()", sandbox); if(process.env.HARNESS_DEBUG) console.error('# race.start(含 planCaps 标定+buildDrivePlan): '+(Date.now()-_t1)+'ms');}
// —— 操作成本计量（探针专用）——
const M = { actDeg: 0, churn: 0, revs: 0, eSum: 0, eMax: 0, slipSum: 0, slipOver: 0, frames: 0, toggles: 0, _ang: null, _des: null, _s: 0 };
// 整帧编译一次：物理步 + 状态读出全在沙箱内完成，每帧只跨一次边界（vm.runInContext 每次调用都重编译脚本，十几次/帧的浪费）
for (;;) {
  frame++;
    const S = sandbox.__step();
    { // 操作成本累积（探针）
      if (M._ang != null) {
        const dA = Math.abs(S.ang - M._ang) * 57.296;
        M.actDeg += dA; M.churn += Math.abs(S.des - M._des);
        const dd = S.des - M._des;
        if (Math.abs(dd) > .03 && M._s !== 0 && Math.sign(dd) !== M._s) M.revs++;
        if (Math.abs(dd) > .03) M._s = Math.sign(dd);
      }
      M.eSum += S.e; if (S.e > M.eMax) M.eMax = S.e;
      const as = Math.abs(S.slip); M.slipSum += as;
      if (as > .15) M.slipOver += DT;
      M.frames++;
      M._ang = S.ang; M._des = S.des;
    }
  if (argv.dbg && frame % (argv.dbgN || 30) === 0) {
    const d = vm.runInContext('({vt:demo.dbgVt,dbg:demo.dbg,sf:car.surface,v:car.speed,ws:car.wheelspin,trim:demo.wsTrim,latch:demo.wsLatch?1:0,slatch:demo.slLatch?1:0,refY:car.refY,h:contactHeight(car.position.x,car.position.z,car.trackIndex,car.refY),x:car.position.x,z:car.position.z})', sandbox);
    if (d.dbg) console.log(`dbg t=${frame * DT | 0} sf=${d.sf} v=${d.v.toFixed(1)} h=${(+d.h).toFixed(2)} refY=${d.refY == null ? '-' : (+d.refY).toFixed(2)} seg=${d.dbg.seg} vt=${(+d.vt).toFixed(1)} cmd=${(+d.dbg.cmd).toFixed(2)} dCap=${(+d.dbg.dCap).toFixed(2)} accMax=${(+d.dbg.accMax).toFixed(2)} e=${(+d.dbg.e).toFixed(2)} psi=${(+d.dbg.psi).toFixed(3)} slip=${(+d.dbg.slip).toFixed(3)} aLat=${(+d.dbg.aLat).toFixed(1)} thr=${(+d.dbg.thr).toFixed(2)} aReq=${(+d.dbg.areq).toFixed(2)} ws=${d.ws.toFixed(2)} trim=${(d.trim??1).toFixed(2)} wl=${d.latch} sl=${d.slatch}`);
  }
  if (process.env.PLAN_DBG && frame % 60 === 0) {
    const p = vm.runInContext('({n:_bdpN,bt:car.brakeT?[car.brakeT[0],car.brakeT[1]]:null,f:brakeFadeNow(car)})', sandbox);
    console.log(`plandbg t=${frame * DT | 0} rebuilds=${p.n} bt=${p.bt ? p.bt.map(x => x.toFixed(0)).join('/') : '-'} fade=${p.f.toFixed(3)} bucket=${Math.round(p.f * 20)} wall=${Date.now() - t0}ms`);
  }
  if (settle > 0 && S.state === "countdown") { // 倒计时里静置悬挂（race.update 不跑物理，这里补）
    settle -= DT; B.input.state.throttle = 0; B.input.state.brake = 0; B.input.state.steer = 0;
    B.updateCar(DT);
    continue;
  }
  // 复位捕获（demoDrive 的脱困/翻覆自愈走 race.resets++）
  if (S.resets !== lastResets) {
    resetLog.push({ lap: S.lap, t: +S.time.toFixed(2), from: 0, to: 0, x: +S.x.toFixed(1), z: +S.z.toFixed(1), dist: 0 });
    lastResets = S.resets;
  }
  // 冲出段落聚段（car.offroad）
  if (S.off && !ep) ep = { t0: +S.time.toFixed(2), t1: 0, maxD: 0, idx0: S.idx, idx1: S.idx };
  if (ep) {
    if (S.off) { ep.t1 = +S.time.toFixed(2); ep.idx1 = S.idx; ep.maxD = Math.max(ep.maxD, S.dist); }
    else { episodes.push(ep); ep = null; }
  }
  // 圈捕获
  if (S.lastLap != null && S.lastLap !== lastLapSeen) {
    lastLapSeen = S.lastLap; doneLaps++;
    lapBest.push({ t: +S.lastLap.toFixed(3), valid: S.lastLapValid });
    if (!argv.quiet) console.log("# 圈 " + doneLaps + ": " + B.fmt(S.lastLap) + (S.lastLapValid ? "" : "（无效）"));
    if (doneLaps >= LAPS) break;
  }
  if (stageTime == null && S.state === "finished") stageTime = +S.time.toFixed(3);
  if (!S.alive || S.state === "finished") break;
  // 单圈护栏：短赛道 240 s，长赛道按里程放宽（纽北 20 km 单圈 8 min+）。写成 !(<=)：物理一旦 NaN
  // 大于比较恒 false，旧写法永不触发 → 死循环烧机；墙钟护栏兜住引擎级慢路径（本地 ~1x，远端 ~10x）。
  // CAP_S 环境变量可压低 sim 护栏（profiling 慢格用：崩速域一格墙钟 40 min+，全跑到 240 等不起）
  const cap = +process.env.CAP_S || Math.max(240, B.track.length / 8);
  if (!(S.time <= cap * (doneLaps + 1)) || Date.now() - t0 > cap * 5000) { console.error("# 超时护栏 " + cap.toFixed(0) + "s（sim " + S.time + "）"); break; }
  if (argv.trace && frame % 2 === 0) snap(B);
}
const wallMs = Date.now() - t0;
// —— 操作成本汇总（探针专用：操作频率 = 击键次数或指令换向次数；手法成本 = 转向活动量/走线误差/贴极限时长）——
M.toggles = ARM === 'bang' || ARM === 'rawbang' ? vm.runInContext('_bbToggles', sandbox) : 0;
const runT = lapBest.reduce((m, l) => m + l.t, 0) || lastLapSeen || 1;
console.log(`# [${ARM}] 圈 ${lapBest.filter(l=>l.valid).length} · 击键/换向 ${M.toggles} 次 · 指令换向 ${M.revs} 次（>${.03} 阈）· 转向活动 ${(M.actDeg / 1000).toFixed(1)} k°（${(M.actDeg / Math.max(1, B.track.length / 1000)).toFixed(0)}°/km）· 指令搅动 ${M.churn.toFixed(1)} · 走线误差均值 ${(M.eSum / Math.max(1, M.frames)).toFixed(3)} m 峰值 ${M.eMax.toFixed(2)} m · 贴极限（|侧偏|>8.6°）${M.slipOver.toFixed(1)} s / ${((M.frames * DT) / 1).toFixed(0)} s`);
const best = lapBest.filter(l => l.valid).reduce((m, l) => Math.min(m, l.t), Infinity);
const resets = lastResets;
console.log(`末圈：${lastLapSeen != null ? B.fmt(lastLapSeen) : stageTime != null ? '完赛 ' + B.fmt(stageTime) : '—'} · 最佳 ${best < Infinity ? B.fmt(best) : stageTime != null ? B.fmt(stageTime) : '—'} · 复位 ${resets} · 冲出段落 ${episodes.length}`);
console.log(`辅助：ESC=${['关', '低', '标准', '全'][B.settings.esc] ?? B.settings.esc} TC=${['关', '低', '标准', '全'][B.settings.tc] ?? B.settings.tc} ABS=${B.settings.abs !== false}`);
if (ep) episodes.push(ep);
const verdict = { stage: st.id, seed: B.seed, car: sp.id, name: sp.name, laps: LAPS, upgrades: argv.upgrades || null, setup: argv.setup || null, wallMs, resets, resetLog, episodes, stageTime, settingsAssist: { esc: B.settings.esc, tc: B.settings.tc, abs: B.settings.abs }, lap: { last: lastLapSeen, valid: lastLapSeen != null ? !!vm.runInContext('race.lastLapValid', sandbox) : stageTime != null }, lapTimes: lapBest, loss }; // 环线按圈有效判；点对点拉力 lastLap 不设（480 口径）——完赛（state='finished'）即有效，否则拉力完赛恒记 false
if (argv.json) fs.writeFileSync(argv.json, JSON.stringify(verdict));
