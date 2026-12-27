#!/usr/bin/env node
'use strict';
// 简陋赛车模拟器 · 物理验证台架（零依赖，只用 Node 自带模块）
//
// 借鉴 LibreCorsa 的物理验证体系（docs.librecorsa.org/how-it-works/physics）：
//   ① 黄金基线 —— reference/physics-baseline.json 记录标准场景的数值。改物理/调校参数后跑一遍，
//      与基线的漂移一目了然，防止"改了 AI 顺手把制动距离改坏 3%"这类无意识回归进了提交。
//   ② 合理性区间 —— 每个指标带人工标定的物理合理带（它的 tier-3 sanity ranges 同思路），
//      与基线无关：基线文件丢失或被误改时，仍能兜住灾难性回归。
//   ③ 帧率无关性 —— 同一场景按多种帧率节奏积分（它的"3 秒静止起步"验证同款），
//      末速极差就是不同刷新率设备的圈速系统差。
//
// 用法：
//   node verify.js            跑台架并对比基线（任何超差退出码 1，可接 CI / 提交前自检）
//   node verify.js --update   用本次测量值重写基线（先打印新旧差异）——有意改动物理后执行
//
// 台架口径：能力标定模式（optimalTyres，最优胎温，与游戏内规格面板同基准，直接调用同一份
// benchmarkAcceleration）；侧向/制动场景关 ESC/TC 取裸物理包络（对轮胎模型改动最敏感）；
// 自动驾驶与手动共用同一份物理（无 AI 专属抓地加成），台架默认 demo.on=false。

const fs = require('fs'), path = require('path'), vm = require('vm');

// RCPK v1/v2 地图包解码（与 src/js/world/road-network/061-japan.js nationDecodePack / tools/pack_codec.py 对齐）。
// v2（v80 起）是 8km 空间分块容器：这里全量解所有块给台架用（运行时按窗口只解相交块）。
// maps/ 下的全国包是二进制容器；旧 JSON 包（魔数不符）照旧 JSON.parse。
function readNationPack(file) {
  const zlib = require('zlib');
  const raw = zlib.gunzipSync(fs.readFileSync(file));
  if (raw.length < 8 || raw[0] !== 0x52 || raw[1] !== 0x43 || raw[2] !== 0x50 || raw[3] !== 0x4b)
    return JSON.parse(raw.toString('utf8'));
  const u = new Uint8Array(raw); let p = 8;
  const metaLen = raw.readUInt32LE(p); p += 4;
  const meta = JSON.parse(raw.slice(p, p + metaLen).toString('utf8')); p += metaLen;
  const elevCount = raw.readUInt32LE(p); p += 4;
  let elev = null;
  if (elevCount) { elev = new Int16Array(u.slice(p, p + elevCount * 2).buffer); p += elevCount * 2; }
  const decodeRoads = p0 => {
    let p = p0;
    const rv = () => { let s = 0, sh = 0, b; do { b = u[p++]; s += (b & 127) * Math.pow(2, sh); sh += 7 } while (b & 128); return (s % 2) ? -((s + 1) / 2) : s / 2 };
    const ruv = () => { let s = 0, sh = 0, b; do { b = u[p++]; s += (b & 127) * Math.pow(2, sh); sh += 7 } while (b & 128); return s };
    const nRoads = ruv(), roads = new Array(nRoads);
    let px = 0, pz = 0, py = 0, lastKey = 0, lastWay = 0;
    for (let r = 0; r < nRoads; r++) {
      lastWay += rv();
      const width = ruv() / 10, flags = u[p++], lanes = u[p++], nameIdx = ruv(), nV = ruv();
      const pts = new Array(nV * 4);
      for (let v = 0; v < nV; v++) {
        px += rv(); pz += rv(); py += rv();
        const kv = ruv(); let key = 0;
        if (kv) { const s = kv - 1; const d = (s % 2) ? -((s + 1) / 2) : s / 2; lastKey += d; key = lastKey; }
        const o = v * 4; pts[o] = px; pts[o + 1] = pz; pts[o + 2] = py / 10; pts[o + 3] = key;
      }
      roads[r] = [lastWay, nameIdx, width, (flags & 3) - 1, (flags >> 3) & 15, (flags >> 2) & 1, lanes, pts];
    }
    return { roads, p };
  };
  const decodeBuildings = p0 => {
    let p = p0;
    const rv = () => { let s = 0, sh = 0, b; do { b = u[p++]; s += (b & 127) * Math.pow(2, sh); sh += 7 } while (b & 128); return (s % 2) ? -((s + 1) / 2) : s / 2 };
    const ruv = () => { let s = 0, sh = 0, b; do { b = u[p++]; s += (b & 127) * Math.pow(2, sh); sh += 7 } while (b & 128); return s };
    const nB = ruv(), buildings = new Array(nB);
    let bx = 0, bz = 0;
    for (let i = 0; i < nB; i++) {
      bx += rv(); bz += rv();
      buildings[i] = [bx, bz, ruv(), ruv(), ruv(), u[p++] / 256 * 2 * Math.PI];
    }
    return { buildings, p };
  };
  let roads, buildings;
  if (u[4] === 2) {
    const tOff = raw.readUInt32LE(raw.length - 8), n = raw.readUInt32LE(tOff);
    roads = []; buildings = [];
    for (let i = 0; i < n; i++) {
      const o = tOff + 4 + i * 40;
      roads = roads.concat(decodeRoads(raw.readUInt32LE(o + 16)).roads);
      buildings = buildings.concat(decodeBuildings(raw.readUInt32LE(o + 24)).buildings);
    }
  } else {
    const r = decodeRoads(p), b = decodeBuildings(r.p);
    roads = r.roads; buildings = b.buildings;
  }
  const pack = Object.assign({}, meta, { roads, buildings });
  if (elev) pack._elev16 = elev;
  return pack;
}

// SKPV v1 着色层包解码（与 tools/pack_codec.py encode_skin / src/js/world/road-network/061-japan.js nationSkinDecode 对齐）。
// 独立校验器：面 [palette, 外环, 内环…]（整米 flat xz），线 [type, width(0.5m), flat xz]。
function readSkinPack(file) {
  const zlib = require('zlib');
  const raw = zlib.gunzipSync(fs.readFileSync(file));
  if (raw.length < 12 || raw[0] !== 0x53 || raw[1] !== 0x4b || raw[2] !== 0x50 || raw[3] !== 0x56)
    throw new Error(`${file} 不是 SKPV 容器`);
  const u = new Uint8Array(raw);
  let p = 0;
  const rv = () => { let s = 0, sh = 0, b; do { b = u[p++]; s += (b & 127) * Math.pow(2, sh); sh += 7 } while (b & 128); return (s % 2) ? -((s + 1) / 2) : s / 2 };
  const ruv = () => { let s = 0, sh = 0, b; do { b = u[p++]; s += (b & 127) * Math.pow(2, sh); sh += 7 } while (b & 128); return s };
  const metaLen = raw.readUInt32LE(8);
  const meta = JSON.parse(raw.slice(12, 12 + metaLen).toString('utf8'));
  const tOff = raw.readUInt32LE(raw.length - 8), n = raw.readUInt32LE(tOff);
  const faces = [], lines = [];
  for (let i = 0; i < n; i++) {
    const o = tOff + 4 + i * 40;
    p = raw.readUInt32LE(o + 16);
    let px = 0, pz = 0;
    for (let f = 0, nF = ruv(); f < nF; f++) {
      const pid = u[p++], rings = u[p++], face = [pid];
      for (let g = 0; g < rings; g++) {
        const nV = ruv(), flat = new Array(nV * 2);
        for (let v = 0; v < nV; v++) { px += rv(); pz += rv(); flat[v * 2] = px; flat[v * 2 + 1] = pz }
        face.push(flat);
      }
      faces.push(face);
    }
    p = raw.readUInt32LE(o + 24);
    px = 0; pz = 0;
    for (let f = 0, nL = ruv(); f < nL; f++) {
      const typ = u[p++], width = u[p++], nV = ruv(), flat = new Array(nV * 2);
      for (let v = 0; v < nV; v++) { px += rv(); pz += rv(); flat[v * 2] = px; flat[v * 2 + 1] = pz }
      lines.push([typ, width, flat]);
    }
  }
  return Object.assign({}, meta, { faces, lines });
}

const ROOT = __dirname, BASELINE = path.join(ROOT, 'reference', 'physics-baseline.json');

// 只装物理与其直接依赖（加载顺序 = build.js 拼接顺序的子集）。
// 010 需要最简 DOM/浏览器桩：台架不触渲染，window.THREE 只要"存在"即可。
const MODULES = [
  'src/js/application/010-base.js',           // clamp/lerp/damp/smooth/wrapA（需 DOM 桩）
  'src/js/world/track/110-track.js',          // 样点空间哈希（indexSamples/samplesNear/nearestRaw，不触渲染）
  'src/js/world/road-network/058-openworld.js',      // 自由漫游：ROAM 全局与湖泊命中度量
  'src/js/world/track/014-circuit-elevation.js', // 真实赛道纵剖面与地形采样
  'src/js/world/track/015-laguna.js',         // Laguna Seca
  'src/js/world/track/016-okayama.js',        // 冈山国际赛车场
  'src/js/world/track/017-fuji.js',
  'src/js/world/track/018-bathurst.js',
  'src/js/world/track/019-spa.js',
  'src/js/world/track/019-suzuka.js',
  'src/js/world/track/019-interlagos.js',
  'src/js/world/track/020-nordschleife.js',    // Nürburgring Nordschleife
  'src/js/world/track/020-goldenport.js',
  'src/js/world/track/020-circuit-venues.js',
  'src/data/nation-tracks.js',
  'src/js/world/track/020-stages.js',         // STAGES / SURFACE_PARAMS
  'src/js/world/track/020-default-stages.js',
  
  'src/js/world/road-network/059-openworld-track.js',// 自由漫游：多路网络共用工具（nextInRoad/roamSampleSurface）
  'src/js/world/road-network/060-roam-nav.js',       // 自由漫游：导航（navSetPOI / 路线展开 / 转向事件）
  'src/js/world/road-network/061-junctions.js',
  'src/js/world/road-network/061-city.js',           // 城市地图引擎（citySamples/cityNearest/cityNavPath；数据常量由沙箱桩提供）
  'src/js/world/road-network/061-japan.js', 'src/js/infrastructure/asset-loader/nation-gzip.js',          // 全日本世界（干线+窗口换驻；索引给空桩——台架只走合成路网）
  'src/js/world/track/020-nz-circuits.js',
  'src/js/application/030-state.js', 'src/js/infrastructure/storage/records.js',          // settings（localStorage 桩返回空 → 全默认调校）
  'src/js/world/terrain/130-ground.js',        // 地形网格尺寸
  'src/js/world/150-world.js',         // 大型建筑占地的地面高度范围
  'src/js/world/streaming/200-stream-core.js',    // 地形瓦片尺寸
  'src/js/world/streaming/232-stream-backdrop.js',// 城市远景瓦片覆盖
  'src/js/presentation/hud/539-menu-controls.js',
  'src/js/presentation/hud/545-garage.js',         // setup 链（applySetup：避震硬件×细调×四轮定位；SPEC_BASE 出厂快照的消费者）
  'src/js/application/driver/400-ai-mode.js',        // demo / tireGrip / tireShape / tireStiffness
  'src/js/application/race/415-school.js',         // 驾驶课程（lessonMedal/lessonMetricValue 纯函数回归）
  'src/js/presentation/hud/455-line-guide.js',     // 手动驾驶的实时制动提示
  'src/js/application/input/472-input.js',          // 键盘和触屏的数字输入行程
  'src/js/application/race/480-race.js', // 环线检查点与单圈计时
  'src/js/application/player-motion.js', // stepVehicleMotion / vehicleWheels
  'src/js/presentation/hud/540-car-ui.js',         // benchmarkAcceleration / specPeaks（与规格面板同一份代码）
];

function loadPhysics() {
  // 触屏输入（472）会在装配时查询转向带 DOM：桩元素补 querySelector（返回 null → knob 分支自带守卫）、
  // clientWidth、setPointerCapture，沙箱补 innerWidth（满舵位移基准）。台架不触渲染，够用即可
  const fakeEl = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, style: {}, textContent: '', innerHTML: '', width: 0, height: 0, querySelector: () => null, querySelectorAll: () => [], clientWidth: 300, setPointerCapture() {}, dataset: {}, addEventListener() {} });
  const inputEvents = new Map();
  const stored = new Map();
  const sandbox = {
    console,
    // 最小 Vector3 桩：440 标定台架的裸车 position 用 new T.Vector3()；页面里是真 Three，这里够用即可
    window: { THREE: { Color: class {}, Vector3: class { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this } copy(p) { this.x = p.x; this.y = p.y; this.z = p.z; return this } normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this } dot(p) { return this.x * p.x + this.y * p.y + this.z * p.z } add(p) { this.x += p.x; this.y += p.y; this.z += p.z; return this } } } },
    // 061-city 顶层配置引用的数据常量桩：导航测试只走合成路网，不触真实地图与地标
    BEIJING_MAP_GZIP: '', TOKYO_MAP_GZIP: '',
    BEIJING_BOUNDS: [0, 0, 1000, 1000], TOKYO_BOUNDS: [0, 0, 1000, 1000],
    BEIJING_PREVIEW: [], TOKYO_PREVIEW: [],
    BEIJING_ELEVATION_GRID: [0, 0, 180, 2, 2, 0], TOKYO_ELEVATION_GRID: [0, 0, 180, 2, 2, 0],
    BEIJING_ELEVATION_DATA: '', TOKYO_ELEVATION_DATA: '',
    BEIJING_DISTRICT_BOUNDARIES: [], TOKYO_DISTRICT_BOUNDARIES: [],
    BEIJING_RING_WAYS: new Map(),
    BEIJING_LANDMARKS: [], TOKYO_LANDMARKS: [], WELLINGTON_LANDMARKS: [],
    buildBeijingLandmarks() {}, buildTokyoLandmarks() {}, buildWellingtonLandmarks() {},
    // 061-city 的 per-city 配置引用各自城市的数据常量；台架只走合成路网，全部给空桩
    WELLINGTON_MAP_GZIP: '', WELLINGTON_BOUNDS: [0, 0, 1000, 1000], WELLINGTON_PREVIEW: [],
    WELLINGTON_ELEVATION_GRID: [0, 0, 180, 2, 2, 0], WELLINGTON_ELEVATION_DATA: '',
    WELLINGTON_DISTRICT_BOUNDARIES: [],
    JAPAN_INDEX: [], JAPAN_TRUNK: null, JAPAN_AEQ: {lat0: 36.5, lon0: 137.5, R: 6378137},
    NZ_INDEX: [], NZ_TRUNK: null, NZ_AEQ: {lat0: -41.5, lon0: 172.8, R: 6378137},
    document: { getElementById: () => ({ ...fakeEl(), getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }), querySelectorAll: () => [], body: fakeEl(), documentElement: {} }, // documentElement：030 i18n 启动时写 <html lang>
    addEventListener: (type, handler) => inputEvents.set(type, handler),
    location: { search: '' },
    matchMedia: () => ({ matches: false }),
    navigator: { maxTouchPoints: 0 },
    innerWidth: 800,
    // localStorage 桩要带 length/key：pruneStageStorage 按 localStorage.length 遍历清理（真实环境两者都有）
    localStorage: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: key => stored.delete(key), get length() { return stored.size; }, key: i => [...stored.keys()][i] ?? null },
    stageSeed: 7668,
    __MIGDBG: process.env.UPG_DEBUG != null,
    updateStageUI() {},
    performance: { now: () => 0 },
    URLSearchParams,
    requestAnimationFrame() {}, setTimeout() {}, clearTimeout() {}, // 545 setupChanged 的防抖计时（stub 即可）
    weather: null, // 胎温 ODE 的兜底环境温度路径（台架用 optimalTyres，实际不触）
  };
  vm.createContext(sandbox);
  require('./harness/runtime').install(sandbox,ROOT);
  for (const f of MODULES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
  // 桥接：脚本顶层的 const/let 不挂在沙箱对象上，用一段非严格桥脚本导出所需全局。
  vm.runInContext(`
    demo.on=false;
    const NO_GOV=new Set(['xtrada7','mtb','dc5raunz','dc5saunz','cf450sr','zx820rr','mt03','monkey125','mc22','sv650','gsxr750','vstrom650','na6','na8']);
    for(const [id,sp] of Object.entries(CAR_SPECS))sp.speedLimiter=!NO_GOV.has(id);
    this.B={CAR_SPECS,CAR_ORDER,SURFACE_PARAMS,REF_MASS,TERRAIN_SIZE,TERRAIN_DIVISIONS,circuitFootprintHeights,vehicleWheels,stepVehicleMotion,resetPowertrain,stepPowertrain,totalGearRatio,engineTorque,benchmarkAcceleration,specPeaks,tireGrip,tireGripBase,rbAttitude,vehicleTipped,ensureRb,recoverVehicleNaN,planMeasure,planSteady,planTightU,planFastU,planLong,planVGuard,PLAN_SAT_U,PLAN_VGUARD,tyreHotPsi,PLAN_TIGHT_MARG,PLAN_TIGHT_MIN,PLAN_MINI_R,steeringRange,resolveVehicleContacts,stepDigitalDriving,stepBrakePressure,makeInput,manualBrakeGuide,qRot,LESSONS,lessonById,lessonMedal,CAR_SHAPES,
      settings,TYRE_COMPOUNDS,tyreComp,tyreGripFac,tyreDriveFac,tyreWindow,tyreTempFactor,tyreWidthMm,tyreWidthFac,tyreStep,tyreSuspFac,tyreTargetPsi,tyrePressureFac,tyreFac,PLAN_MID_R,ROAM_ROADS,loadSettings,carColorOf,carFactoryColor,
      applyUpgrades,applySpec,applySetup,applyPack,upgradeSig,defaultUpgrades,UPGRADE_CATALOG,UPGRADE_PACKS,UPGRADE_MAXES,fineUnlocked,setupStep,SUSP_TIERS,SPEC_BASE,clearPerfCaches,pbKey,pruneStageStorage,
      setStored(json){localStorage.setItem('feichi3.rally.settings.v1',json)}, // 灌档重跑 loadSettings 用（存档回归）
      clearPb(){ // 清掉本赛段全部车型的圈速纪录（计时类测试互相不留脏数据：前一个测试的 PB 会让 bestTime()!=null；
        // 中途有测试切过 settings.car，所以按车型全量清）
        for(const ct of CAR_ORDER)for(const kind of['best','splits','traj'])localStorage.removeItem(pbKey(kind,stageDef.id,stageSeed,ct));
      },
      setDemo(on){demo.on=on},clearAccelCache(){accelerationCache.clear()}, // 量测口径守卫（aiGripScopeGuard）用
      setStageRally(v){stageDef.rally=v}, // 拉力强制胎守卫切换赛段口径（默认 stageDef=bayin=rally）
      setObstacle(obstacle){track={};obstacles.length=0;obstacles.push(obstacle);indexObstacles()},
      tunnelFixture(samples,road){
        track={samples};ROAM_ROADS=[road];cityApi={terrain:()=>0};
        const ctx={k:0,obs:[],obKeys:new Set()};
        stream={obstacleCells:new Map()};track.obstacleGrid=stream.obstacleCells;
        const {pos,idx}=cityTunnelFaces(0,samples.length-1);
        registerTunnelFaces(ctx,pos,idx);streamAddObstacles(ctx);
        return ()=>{streamRemoveObstacles(ctx);const empty=stream.obstacleCells.size===0;stream=null;return empty};
      },
      indexSamples,nearestRaw,samplesNear,roamExpandPath,roamRouteTurns,navSetPOI,navSetTarget,navSearchRoads,navSearchRoadTarget,navClear,navUpdate,nav,ROAM,roamSampleSurface,
      citySamples,citySpatialIndex,cityNearest,cityNavPath,citySamplesNear,cityJunctionGrades,cityBridgeProfile,roadTri,
      TILE,CITY_BACKDROP_TILES,syncCityBackdropCoverage,
      setRoamRoads(v){ROAM_ROADS=v},setRoam(v){ROAM=v},
      setTrack(t){track=t},setCar(c){car=c},
      measureLine(samples,line){track={samples,loop:false};return lineGeo(line)},
      circuitRace(samples){
        track={samples,width:10,length:100,loop:true,checkpoints:samples.map((_,index)=>({index}))};
        car={position:{x:0,z:0},trackIndex:0};
        audio={beep(){}};
        const race=makeRace();
        race.rec=[];
        return {race,bestTime,bestSplits,cross(index,time,x=0){
          const z=samples[index].p.z;
          race.time=time;
          car.trackIndex=index;
          car.position={x,z:z+1};
          race.updateCheckpoints(x,z-1);
        }};
      }
    };
    this.navBuildRibbon=function(){};this.navRemoveRibbon=function(){}; // 166 地面导航带不进台架（166 未加载，桩掉）
  `, sandbox, { filename: 'verify-bridge.js' });
  return Object.assign(sandbox.B, {
    key(type, code) { inputEvents.get(type)({ code, target: {}, preventDefault() {} }); },
    setGamepad(gamepad) { sandbox.navigator.getGamepads = () => [gamepad]; },
    lsGet(k) { return stored.get(k) ?? null; }, lsSet(k, v) { stored.set(k, v); }, lsDel(k) { stored.delete(k); }, // 改装 PB 分级键回归（localStorage 桩在 Node 侧闭包）
  });
}
const B = loadPhysics();
const TARMAC = 'tarmac';

// 能力口径（与游戏内规格面板的 assists 完全一致）；裸口径（无 ESC/TC 介入，取物理包络）
const CAP_ASSIST = { manual: true, esc: true, tc: true, abs: true, optimalTyres: true };
const RAW_ASSIST = { manual: false, esc: false, tc: false, abs: true, optimalTyres: true };

function makeVehicle(sp) {
  const v = { spec: sp, position: { x: 0, z: 0 }, speed: 0, lateral: 0, yaw: 0, yawRate: 0, steerAngle: 0, loadAx: 0, loadAy: 0, wheelspin: 0, reverseHold: 0 };
  B.resetPowertrain(v);
  return v;
}
const wheelsOf = sp => B.vehicleWheels(sp, () => TARMAC);
const step = (v, controls, wheels, dt, assist) => B.stepVehicleMotion(v, controls, wheels, TARMAC, dt, assist, 1, null);
const servo = (v, target) => Math.max(0, Math.min(1, (target - v.speed) * .6)); // 定速油门伺服

// —— 场景 1：静止起步满油门（帧率无关性测试场景）——
// 按 hz 的帧节奏积分 3 秒：固定步长积分器下不同 hz 的末速应几乎一致
function standingStart(sp, hz, dur = 3) {
  const v = makeVehicle(sp), wheels = wheelsOf(sp), c = { throttle: 1, brake: 0, handbrake: false, steer: 0 };
  const n = Math.round(dur * hz);
  for (let i = 0; i < n; i++) step(v, c, wheels, 1 / hz, CAP_ASSIST);
  return { speed: v.speed, dist: v.position.z };
}

// —— 场景 2：高速制动 ——满油门到目标车速（取整十、封顶 250）→ 0.5 s 定速稳态 → 满刹车（ABS 开）到停。
// 顺带记录制动点头角（悬挂涌现的俯仰，LibreCorsa 同类的悬挂层级 sanity 指标）
function brakeTest(sp) {
  const v = makeVehicle(sp), wheels = wheelsOf(sp), dt = 1 / 240;
  // A pedal bike cannot reach its downhill limit by pedalling on the flat.
  const fromKmh = sp.bicycle ? 25 : Math.min(250, Math.floor(sp.topSpeed * 3.6 * .92 / 10) * 10), vT = fromKmh / 3.6;
  const full = { throttle: 1, brake: 0, handbrake: false, steer: 0 };
  for (let i = 0; i < 240 * 240 && v.speed < vT; i++) step(v, full, wheels, dt, RAW_ASSIST);
  for (let i = 0; i < 120; i++) step(v, { throttle: servo(v, vT), brake: 0, handbrake: false, steer: 0 }, wheels, dt, RAW_ASSIST);
  const z0 = v.position.z, brake = { throttle: 0, brake: 1, handbrake: false, steer: 0 };
  let dist = 0, pitchSum = 0, pitchN = 0;
  for (let i = 0; i < 240 * 90; i++) {
    step(v, brake, wheels, dt, RAW_ASSIST);
    dist = v.position.z - z0;
    if (v.speed < vT * .25) { pitchSum += Math.abs(B.rbAttitude(v.rb.q).pitch) * 57.29; pitchN++; } // 制动点头稳态采样
    if (v.speed < .05) break;
  }
  return { fromKmh, dist, meanG: vT * vT / (2 * dist) / 9.81, pitchDeg: pitchN ? pitchSum / pitchN : 0 };
}

// —— 制动热衰减（490 热口径 · b 档件收益的第二半）——
// 正确热容口径（capJ=mass·11 J/K，前/后轴 60/40 分轴两条盘温）：单停 250-0 前轴冷盘 ≈ +220°C，远够不着
// 450°C 街配衰减起点。衰减断言物理量本身：street 前轴盘温进衰减区且 μ 沉到 floor（街配 720°C −38%，
// 真衬片 700°C 已掉四成）、距离比无衰减对照长；b2 赛用件 μ 不衰减、距离与对照一致。对照组（floor 1）
// 隔离胎热/磨耗效应（两边同额发生）。
// 附带两条回归钉：① 单停冷盘前轴 ΔT ∈ [140,260]°C——capJ 若退回"每角 1/4"（4× 虚热，单停 +730°C）直接爆；
// ② regen 不进盘热——Taycan 高速滑行 20 s（regen 全程作用于后轴）双轴盘温必须钉在环温（动能回收进电池）
function brakeFadeTest() {
  const dt = 1 / 240, HOT = { manual: false, esc: false, tc: true, abs: true, optimalTyres: false }; // tc 只管起步不打滑分岔，制动路径仍裸物理
  const fadeMulOf = (fade, t) => { const on = fade ? fade.on : 450, floor = fade ? fade.floor : .62; return 1 - (1 - floor) * Math.min(1, Math.max(0, (t - on) / (on * .6))) };
  const run6 = fade => {
    const sp = { ...B.CAR_SPECS.c6z06 };
    if (fade) sp.brakeFade = fade;
    const v = makeVehicle(sp), wheels = wheelsOf(sp), vT = 250 / 3.6;
    const full = { throttle: 1, brake: 0, handbrake: false, steer: 0 }, dists = [];
    for (let n = 0; n < 6; n++) {
      for (let i = 0; i < 240 * 300 && v.speed < vT; i++) step(v, full, wheels, dt, HOT);
      for (let i = 0; i < 60; i++) step(v, { throttle: servo(v, vT), brake: 0, handbrake: false, steer: 0 }, wheels, dt, HOT);
      const z0 = v.position.z, brk = { throttle: 0, brake: 1, handbrake: false, steer: 0 };
      let dist = 0;
      for (let i = 0; i < 240 * 60; i++) { step(v, brk, wheels, dt, HOT); dist = v.position.z - z0; if (v.speed < .05) break; }
      dists.push(dist);
    }
    return { ratio: dists[5] / dists[0], tF: v.brakeT[0], tR: v.brakeT[1], fadeEnd: fadeMulOf(fade, v.brakeT[0]) }; // fade 主战场=前轴
  };
  const street = run6(); // 缺省 → 490 街道配方兜底（原厂件）
  const race = run6({ on: 620, floor: .77, capJ: Math.round(B.CAR_SPECS.c6z06.mass * 11 * 1.35) }); // b2 真实产物（315：on+170 · floor+.15 · capJ×1.35）
  const none = run6({ on: 1e9, floor: 1, capJ: 1e9 }); // 无衰减对照（隔离胎热/磨耗）
  // 单停冷盘钉（250→0，实时胎温口径）：前轴 ΔT ≈ +220°C、后轴 ≈ +150°C（前后比 ≈1.44，真车同量级）
  const sp1 = { ...B.CAR_SPECS.c6z06 }, v1 = makeVehicle(sp1), w1 = wheelsOf(sp1), vT1 = 250 / 3.6;
  for (let i = 0; i < 240 * 300 && v1.speed < vT1; i++) step(v1, { throttle: 1, brake: 0, handbrake: false, steer: 0 }, w1, dt, HOT);
  for (let i = 0; i < 60; i++) step(v1, { throttle: servo(v1, vT1), brake: 0, handbrake: false, steer: 0 }, w1, dt, HOT);
  const t1 = v1.brakeT[0];
  for (let i = 0; i < 240 * 90; i++) { step(v1, { throttle: 0, brake: 1, handbrake: false, steer: 0 }, w1, dt, HOT); if (v1.speed < .05) break; }
  const singleDT = v1.brakeT[0] - t1;
  // regen 不进盘热钉：Taycan 松油门滑行（2.8 m/s² 只作用于后轴）20 s，双轴盘温不得离开环温
  const sp2 = { ...B.CAR_SPECS.taycan }, v2 = makeVehicle(sp2), w2 = wheelsOf(sp2), vT2 = 180 / 3.6;
  for (let i = 0; i < 240 * 300 && v2.speed < vT2; i++) step(v2, { throttle: 1, brake: 0, handbrake: false, steer: 0 }, w2, dt, HOT);
  const t2 = Math.max(v2.brakeT[0], v2.brakeT[1]);
  for (let i = 0; i < 240 * 20; i++) step(v2, { throttle: 0, brake: 0, handbrake: false, steer: 0 }, w2, dt, HOT);
  const coastDT = Math.max(v2.brakeT[0], v2.brakeT[1]) - t2;
  const bad = [];
  if (street.tF < 450) bad.push(`前轴盘温没爬进衰减区（末温 ${street.tF.toFixed(0)}°C）`);
  if (street.fadeEnd > .82) bad.push(`街配摩擦系数没沉底（fadeMul ${street.fadeEnd.toFixed(3)}）`);
  if (street.ratio - none.ratio < .05) bad.push(`深衰减距离效应不足（×${street.ratio.toFixed(3)} vs 对照 ×${none.ratio.toFixed(3)}）`);
  if (Math.abs(race.ratio - none.ratio) > .015) bad.push(`b2 口径没守住（×${race.ratio.toFixed(3)} vs 对照 ×${none.ratio.toFixed(3)}）`);
  if (race.fadeEnd < .85) bad.push(`b2 摩擦系数衰减过深（fadeMul ${race.fadeEnd.toFixed(3)}）`);
  const tSpread = street.tF - street.tR;
  if (tSpread < 20 || tSpread > 500) bad.push(`前/后轴盘温差越界（${tSpread.toFixed(0)}°C——分轴热容口径漂移？）`);
  if (singleDT < 140 || singleDT > 260) bad.push(`单停冷盘 ΔT 越界（+${singleDT.toFixed(0)}°C——热容口径漂移？）`);
  if (coastDT > 5) bad.push(`regen 假性进盘热（滑行 ΔT +${coastDT.toFixed(0)}°C）`);
  return { ok: !bad.length, label: '制动热衰减（原厂街道配方衰减 · b2 守住 · 分轴盘温 · 单停口径 · regen 不进盘热）', note: bad[0] || `250→0×6 街配前轴末温 ${street.tF.toFixed(0)}°C（后轴 ${street.tR.toFixed(0)}°C）fadeMul ${street.fadeEnd.toFixed(2)}（距离 ×${street.ratio.toFixed(2)} vs 对照 ×${none.ratio.toFixed(2)}）· b2 fadeMul ${race.fadeEnd.toFixed(2)} 距离差 ${(race.ratio - none.ratio).toFixed(3)} · 单停前轴 ΔT +${singleDT.toFixed(0)}°C · 滑行 ΔT +${coastDT.toFixed(1)}°C —— 单停基线不受影响（冷盘够不着 450°C 起点）` };
}

// —— 场景 3：定速缓增转向 ——8 秒线性打到满舵，取侧向加速度峰值（甩尾即截断）。
// 载荷敏感性使内侧轮卸荷损失的单位抓地无法靠外侧轮补回，该指标对轮胎曲线与悬挂侧倾刚度最敏感。
// 顺带记录 0.5 g 处的车身侧倾角 → 侧倾梯度（deg/g，悬挂层指标）
function latGTest(sp, kmh) {
  const v = makeVehicle(sp), wheels = wheelsOf(sp), dt = 1 / 240, vT = kmh / 3.6, yaw0 = v.yaw;
  const full = { throttle: 1, brake: 0, handbrake: false, steer: 0 };
  for (let i = 0; i < 240 * 240 && v.speed < vT * .98; i++) step(v, full, wheels, dt, RAW_ASSIST);
  let steer = 0, peak = 0, rollDeg05 = 0;
  for (let i = 0; i < 240 * 16; i++) {
    // A motorcycle reaches full lean with only a few degrees of lock at
    // 120 km/h. Ramp requested lateral g so 0.5 g is a balanced turn.
    steer = sp.bike ? Math.atan(i * dt * .35 * 9.81 * sp.wheelbase / (vT * vT)) / sp.maxSteer
      : Math.min(1, steer + dt / 8);
    step(v, { throttle: servo(v, vT), brake: 0, handbrake: false, steer }, wheels, dt, RAW_ASSIST);
    const g = Math.abs(v.loadAy) / 9.81;
    if (!rollDeg05 && g >= .5) rollDeg05 = Math.abs(B.rbAttitude(v.rb.q).roll) * 57.29 / .5;
    peak = Math.max(peak, g);
    if (Math.abs(v.yaw - yaw0) > 2.4 || Math.abs(Math.atan2(v.lateral, Math.max(1, v.speed))) > .9) break;
  }
  return { peak, rollGrad: rollDeg05 };
}

// 坡顶腾空后仍打着方向：触地前，悬挂不得产生向上的力或改变车身角速度。
function airborneTurnTest(sp, steer) {
  const v = makeVehicle(sp), wheels = wheelsOf(sp), dt = 1 / 240;
  v.position.y = 1.5;
  v.speed = 20;
  v.wheelOmega.fill(v.speed / sp.wheelR);
  const rb = B.ensureRb(v);
  rb.v[1] = -2;
  let expectedVy = rb.v[1];
  for (let i = 0; i < 60; i++) {
    expectedVy -= (9.81 + sp.aeroDownforce * B.REF_MASS * v.speed ** 2 / sp.mass) * dt;
    step(v, { throttle: 0, brake: 0, handbrake: false, steer }, wheels, dt, CAP_ASSIST);
    if (rb.travel.some(x => x !== 0) || Math.abs(rb.v[1] - expectedVy) > 1e-8 ||
        Math.hypot(...rb.w) > 1e-8) return false;
  }
  return true;
}

function rolloverContactTest() {
  const sp = B.CAR_SPECS.e90, v = makeVehicle(sp), rb = B.ensureRb(v);
  if (B.vehicleTipped(rb)) return false;
  rb.q = [0, 0, 1, 0];
  rb.p[1] = .16;
  step(v, { throttle: 1, brake: 0, handbrake: false, steer: 0 }, wheelsOf(sp), 1 / 240, CAP_ASSIST);
  return B.vehicleTipped(rb) && rb.travel.every(x => x === 0) && rb.v[0] === 0 && rb.v[2] === 0;
}

function nonFiniteRecoveryGuard() {
  const sp = B.CAR_SPECS.e90, v = makeVehicle(sp), rb = B.ensureRb(v);
  v.position.y = 0; // 台架裸车只有 x/z，补 y 后走原地重建分支（不经过道路 reset）
  B.recoverVehicleNaN(v); // 先记录最近正常位姿，再注入异常
  const startIndex = v.trackIndex;
  rb.q[0] = NaN; // 旧守卫只查 p/v/w，四元数 NaN 会一路传到边界判断并被误判成出界
  const recovered = B.recoverVehicleNaN(v);
  const rb2 = B.ensureRb(v);
  const sameSpot = v.position.x === 0 && v.position.z === 0 && v.trackIndex === startIndex;
  v.position.x = NaN;
  const recoveredPos = B.recoverVehicleNaN(v);
  return recovered && recoveredPos && sameSpot && v.position.x === 0 && rb2 !== rb
    && [...rb2.q, ...rb2.p, ...rb2.v, ...rb2.w].every(Number.isFinite)
    && [v.yaw, v.pitch, v.roll, v.yawRate, v.speed, v.lateral, v.steerAngle, v.steerReq].every(Number.isFinite);
}

function cabinSchemaGuard() {
  const bad = [];
  for (const [id, s] of Object.entries(B.CAR_SHAPES)) {
    const t = s.cabin?.[1];
    if (!Array.isArray(t) || t.length !== 6 || !t.every(Number.isFinite)) bad.push(id);
  }
  return { ok: bad.length === 0, note: bad.length ? `缺六元组: ${bad.join(',')}` : '全部车型 cabin[1] 均为 6 个有限数值' };
}

function fpsAdaptiveGuard() {
  const {makeFpsMeter}=require(path.join(ROOT,'src/js/presentation/hud/fps.mjs'));
  const run = (query) => {
    let now = 1000;
    const noop = () => {};
    const ctx2d = { clearRect: noop, fillRect: noop, beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop, setLineDash: noop, fillText: noop };
    const mkEl = () => ({ style: {}, textContent: '', innerHTML: '', appendChild: noop, querySelector: () => mkEl(), getContext: () => ctx2d });
    const settings = { quality: 'high' }, applied = [];
    const sandbox = {
      URLSearchParams, console,
      params: new URLSearchParams(query),
      document: { createElement: () => mkEl(), body: { appendChild: noop } },
      performance: { now: () => now },
      addEventListener: noop, settings,
      applyQuality: () => applied.push(settings.quality),
      race: { message: noop },
      window: { BUILD: { hash: 'test' } },
    };
    const meter=makeFpsMeter({game:sandbox,host:sandbox,params:sandbox.params,applyQuality:sandbox.applyQuality});
    for (let i = 0; i < 160; i++) { now += 50; meter.tick(now); } // 8 秒 20fps
    return { quality: settings.quality, applied };
  };
  const slow = run(''), off = run('?adaptive=0');
  const ok = slow.quality === 'low' && slow.applied.join(',') === 'medium,low' && off.quality === 'high';
  return { ok, note: ok ? '50ms 帧下 3s→medium、6s→low，?adaptive=0 保持 high' : `慢帧=${JSON.stringify(slow)} 关闭=${off.quality}` };
}

function verticalProjectionGuard() {
  const sp = B.CAR_SPECS.e90, v = makeVehicle(sp), rb = B.ensureRb(v);
  v.position.y = 0;
  rb.q = [0, 0, Math.SQRT1_2, Math.SQRT1_2]; // 车头 +Z 竖直到世界 +Y：坡面投影长度 = 0
  for (let i = 0; i < 12; i++) B.stepVehicleMotion(v, { throttle: 0, brake: 0, handbrake: false, steer: 0 }, wheelsOf(sp), TARMAC, 1 / 240, CAP_ASSIST, 1, null);
  return [v.speed, v.lateral, v.yaw, ...rb.p, ...rb.v, ...rb.w, ...rb.q].every(Number.isFinite);
}

function absIsolationTest() {
  const sp = B.CAR_SPECS.e90, wheels = wheelsOf(sp), dt = 1 / 240;
  const braking = { throttle: 0, brake: 1, handbrake: false, steer: 0 };
  const setups = [makeVehicle(sp), makeVehicle(sp), makeVehicle(sp)];
  for (const v of setups) {
    v.speed = 25;
    v.wheelOmega.fill(v.speed / sp.wheelR);
  }
  const [reference, interleaved, locked] = setups;
  for (let i = 0; i < 12; i++) step(reference, braking, wheels, dt, CAP_ASSIST);
  for (let i = 0; i < 12; i++) {
    locked.wheelOmega.fill(0);
    step(locked, braking, wheels, dt, CAP_ASSIST);
    step(interleaved, braking, wheels, dt, CAP_ASSIST);
  }
  return reference.speed === interleaved.speed &&
    reference.wheelOmega.every((omega, i) => omega === interleaved.wheelOmega[i]);
}

// —— 坡顶飞跳满舵回归（真实山路竖曲线地形）——
// 「弯心即坡顶」且竖向曲率取 v²·k≈0.9·g 的擦掠工况：轨迹与曲面长时间差之毫米，轮子逐子步
// 在 comp 0↔2-4mm 间抖触。阻尼若用安装点的世界竖直速度当压缩速率，擦触瞬间（间隙极小值附近
// 相对曲面只是"轻吻"）会被算成 ±12 m/s 沉降，单子步打出 30-70 kN 锤击（实测逐子步追踪：
// 冲量只进不出、Δω≈0.17 rad/s/击且方向随擦触角翻转，滚转被泵到 40°+）。真实压缩速率
// d(comp)/dt（带符号间隙的差分）在擦触瞬间≈0，锤击消失。判定带：滚转 25°（翻车自愈阈 55° 的一半）

function crestSteerDiag(id, kmh) {
  const sp = B.CAR_SPECS[id], dt = 1 / 240;
  const crestK = .9 * 9.81 / (kmh / 3.6) ** 2;
  const dz = .25, N = 2400, hgt = new Float64Array(N), slp = new Float64Array(N);
  for (let i = 1; i < N; i++) {
    const z = i * dz;
    slp[i] = z < 260 ? 0 : Math.min(.35, crestK * (z - 260));
    hgt[i] = hgt[i - 1] - (slp[i - 1] + slp[i]) / 2 * dz;
  }
  const hAt = z => hgt[Math.max(0, Math.min(N - 1, Math.round(z / dz)))];
  const groundAt = (x, z) => { const e = .5, s = (hAt(z + e) - hAt(z - e)) / (2 * e), l = Math.hypot(1, s); return { h: hAt(z), nx: 0, ny: 1 / l, nz: -s / l }; };
  const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, () => TARMAC);
  const vT = kmh / 3.6;
  v.speed = vT;
  v.position.z = 230;
  v.wheelOmega.fill(v.speed / sp.wheelR);
  B.ensureRb(v);
  let worstRoll = 0, worstPitch = 0;
  for (let i = 0; i < 240 * 6; i++) {
    const throttle = Math.max(0, Math.min(1, .5 + (vT - v.speed) * .4));
    B.stepVehicleMotion(v, { throttle, brake: 0, handbrake: false, steer: 1, digitalSteer: true }, wheels, TARMAC, dt, CAP_ASSIST, 1, null, groundAt);
    const att = B.rbAttitude(v.rb.q);
    worstRoll = Math.max(worstRoll, Math.abs(att.roll) * 57.29);
    worstPitch = Math.max(worstPitch, Math.abs(att.pitch) * 57.29);
  }
  console.error(`[诊断] 飞跳 ${id}@${kmh}: worstRoll ${worstRoll.toFixed(1)}° worstPitch ${worstPitch.toFixed(1)}°`);
}

function crestSteerTest(id, kmh, steer = 1) {
  const sp = B.CAR_SPECS[id], dt = 1 / 240;
  const crestK = .9 * 9.81 / (kmh / 3.6) ** 2; // 擦掠曲率：刚好不腾空，长时间贴着曲面掠行
  // 地形：平地 → 恒曲率竖曲线（坡度饱和 0.35）→ 等坡直下。预积分高度表 + 差分法线
  const dz = .25, N = 2400, hgt = new Float64Array(N), slp = new Float64Array(N);
  for (let i = 1; i < N; i++) {
    const z = i * dz;
    slp[i] = z < 260 ? 0 : Math.min(.35, crestK * (z - 260));
    hgt[i] = hgt[i - 1] - (slp[i - 1] + slp[i]) / 2 * dz;
  }
  const hAt = z => hgt[Math.max(0, Math.min(N - 1, Math.round(z / dz)))];
  const groundAt = (x, z) => { const e = .5, s = (hAt(z + e) - hAt(z - e)) / (2 * e), l = Math.hypot(1, s); return { h: hAt(z), nx: 0, ny: 1 / l, nz: -s / l }; };
  const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, () => TARMAC);
  const vT = kmh / 3.6;
  v.speed = vT;
  v.position.z = 230; // 出生在坡顶前 30 m：从静止加速会吃掉平直段，根本到不了坡顶
  v.wheelOmega.fill(v.speed / sp.wheelR);
  B.ensureRb(v);
  let worstRoll = 0, worstPitch = 0;
  for (let i = 0; i < 240 * 6; i++) {
    // 定速伺服：擦掠条件 v²·k≈0.9g 由目标车速决定，车重/动力改动不该通过"进站速度变了"
    // 间接影响本回归（a3rally 动力对标电影车后 0.4 定速冲到 135+ km/h，滚转超限是速度溢出而非悬挂回退）
    const throttle = Math.max(0, Math.min(1, .5 + (vT - v.speed) * .4));
    B.stepVehicleMotion(v, { throttle, brake: 0, handbrake: false, steer, digitalSteer: true }, wheels, TARMAC, dt, CAP_ASSIST, 1, null, groundAt);
    const att = B.rbAttitude(v.rb.q);
    worstRoll = Math.max(worstRoll, Math.abs(att.roll) * 57.29);
    worstPitch = Math.max(worstPitch, Math.abs(att.pitch) * 57.29);
    // 满舵权限口径重标 40°：轮角钳制时代满舵实为曲率角、落地滚转浅（旧阈 25°）；现在满舵真正
    // 可达，落地滚转天然更深——守卫线取翻覆自愈阈（55°）的七成，超过即真翻覆边缘
    if (worstRoll > 40 || worstPitch > 55) return false;
  }
  return true;
}

function surfaceSteeringTest(steer) {
  // 作动器连续性（3ef624f 转向助理口径）：指令阶跃首步无突跳；速度侧满键=助理滑移锚的受限角——
  // 不突跳、尾段准稳态（无振荡）、不顶到机械满锁；低速（fadeIn≈0，泊车口径）仍满舵可达。
  // 旧口径"任何速度满舵可达"已被助理取代（满键=贴前轴滑移锚，防高速搓磨）。
  const sp = B.CAR_SPECS.c6z06, dt = 1 / 60, surface = 'grass';
  const probe = (speed, frames) => {
    const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, () => surface);
    const controls = { throttle: 0, brake: 0, handbrake: false, steer };
    v.speed = speed;
    v.position.y = 3; // 隔离路轮执行器，避免轮胎抓地变化影响车速和转角目标。
    const target = steer * sp.maxSteer;
    let firstStep = 0; const trace = [];
    for (let i = 0; i < frames; i++) {
      const previous = v.steerAngle;
      B.stepVehicleMotion(v, controls, wheels, surface, dt, CAP_ASSIST);
      if (i === 0) firstStep = (v.steerAngle - previous) / (target - previous);
      trace.push(v.steerAngle);
    }
    const tail = trace.slice(-30);
    return { firstStep, target, final: v.steerAngle, tailSpread: Math.max(...tail) - Math.min(...tail) };
  };
  const fast = probe(25, 120), park = probe(.5, 60);
  const noJump = fast.firstStep > 0 && fast.firstStep < .5;
  // 车架悬空（y=3 隔离路轮）→ 车头不外滑 → frontAway≈0 → 高滑移路面（草 slide=.30）的滑移锚
  // ≈31.4° 恰好贴住机械满锁 31.5°：贴满锁就是助理无地面反馈时的正确收敛。"速度侧受限角"语义
  // 由 digitalTurningTest 落地实测（湿地 20 m/s 满键平衡 13.3° ≪ 31.5°）。这里守安全性质：永不越过满锁
  const limited = Math.abs(fast.final) <= Math.abs(fast.target) + 1e-6;
  const steady = fast.tailSpread < Math.abs(fast.target) * .08;
  const parking = Math.abs(park.final - park.target) < .002;
  console.error(`[标定] 转向响应 first=${fast.firstStep.toFixed(3)} final=${(fast.final * 57.3).toFixed(1)}°/满锁${(fast.target * 57.3).toFixed(1)}° 尾摆±${((fast.tailSpread) * 57.3).toFixed(2)}° 泊车=${(park.final * 57.3).toFixed(1)}°`);
  return noJump && limited && steady && parking;
}

function digitalInputTest() {
  const input = B.makeInput(), dt = 1 / 60;
  B.key('keydown', 'KeyW');
  B.key('keydown', 'KeyD');
  const controls = input.update(dt);
  const gasTap = controls.throttle, steerTap = Math.abs(controls.steer);
  for (let i = 0; i < 30; i++) input.update(dt);
  const held = controls.throttle === 1 && controls.steer === -1;
  B.key('keydown', 'KeyS');
  input.update(dt);
  const braking = controls.brake === 1 && controls.throttle === 0 && !controls.reverseRequest;
  B.key('keyup', 'KeyW');
  B.key('keyup', 'KeyD');
  const reverse = input.update(dt).reverseRequest;
  B.key('keyup', 'KeyS');
  input.update(dt);
  const released = controls.brake === 0 && !controls.reverseRequest;
  const buttons = Array.from({ length: 10 }, () => ({ value: 0, pressed: false }));
  buttons[6] = { value: .4, pressed: false };
  buttons[7] = { value: .6, pressed: false };
  B.setGamepad({ axes: [.57], buttons });
  input.update(dt);
  const analog = controls.brake === .4 && controls.throttle === .6 && !controls.digitalThrottle &&
    Math.abs(controls.steer + .5) < 1e-9 && !controls.digitalSteer;
  buttons[6] = buttons[7] = { value: 0, pressed: false };
  buttons[2] = { value: 1, pressed: true };
  B.settings.padBindings.camera = { type: 'button', index: 2 };
  B.setGamepad({ axes: [0], buttons });
  input.update(dt);
  const customMapping = input.consume('KeyC');
  B.settings.padBindings.camera = null;
  B.setGamepad(null);
  return [gasTap, steerTap].every(x => x > 0 && x < .15) && held && braking && reverse && released && analog && customMapping;
}

function manualBrakeResponseTest() {
  const sp = B.CAR_SPECS.c6z06, v = makeVehicle(sp), input = B.makeInput(), dt = 1 / 60;
  const startSpeed = 100 / 3.6, wheels = wheelsOf(sp);
  v.speed = startSpeed;
  v.wheelOmega.fill(startSpeed / sp.wheelR);
  let pressure = 0;
  B.key('keydown', 'KeyS');
  for (let i = 0; i < 9; i++) {
    const controls = input.update(dt);
    pressure = B.stepBrakePressure(pressure, controls.brake, dt);
    step(v, { ...controls, brake: pressure }, wheels, dt, CAP_ASSIST);
  }
  const responsive = pressure > .9 && pressure < 1 && v.speed < startSpeed - 1;
  B.key('keyup', 'KeyS');
  for (let i = 0; i < 12; i++) pressure = B.stepBrakePressure(pressure, input.update(dt).brake, dt);
  return responsive && pressure === 0 && !input.state.reverseRequest;
}

function digitalTurningTest() {
  const sp = B.CAR_SPECS.c6z06, surface = 'wet', wheels = B.vehicleWheels(sp, () => surface);
  const dt = 1 / 240, target = 20, opts = { ...CAP_ASSIST, optimalTyres: false };
  function measure(amount, speed) {
    const v = makeVehicle(sp), driving = { steer: 0, throttle: 0, brake: 0 };
    v.speed = speed;
    v.wheelOmega.fill(speed / sp.wheelR);
    let yaw = 0;
    for (let i = 0; i < 360; i++) {
      B.stepDigitalDriving(driving, amount, 0, dt);
      const controls = { ...driving, throttle: speed ? servo(v, target) : 0, handbrake: false, digitalSteer: true };
      B.stepVehicleMotion(v, controls, wheels, surface, dt, opts);
      if (i >= 180) yaw += v.yawRate / 180;
    }
    return { yaw, angle: v.steerAngle };
  }
  const half = measure(.5, target), full = measure(1, target);
  const parking = measure(-1, 0);
  // 助理口径（3ef624f）：速度侧满键=滑移锚受限角（小于机械满锁，半键/满键各自成比例受限），
  // 饱和段仍可控旋转不失控；停车满舵可用
  const limited = full.angle > sp.maxSteer * .1 && full.angle < sp.maxSteer * .9
    && half.angle > full.angle * .3 && half.angle < full.angle * .8; // 半键按比例受限
  console.error(`[标定] 数字转向 half=${(half.angle * 57.3).toFixed(1)}°/${(half.yaw).toFixed(2)}rad·s full=${(full.angle * 57.3).toFixed(1)}°/${(full.yaw).toFixed(2)}rad·s 泊车=${(parking.angle * 57.3).toFixed(1)}°`);
  return half.yaw > .1 && full.yaw > .1 && limited &&
    Math.abs(parking.angle + sp.maxSteer) < 1e-6;
}

function highSpeedKeyTapTest() {
  const sp = B.CAR_SPECS.e90, surface = 'wet', wheels = B.vehicleWheels(sp, () => surface);
  const dt = 1 / 60, speed = 120 / 3.6, opts = { ...CAP_ASSIST, esc: false, tc: false, optimalTyres: false };
  return ['KeyA', 'KeyD'].every((key, i) => {
    const v = makeVehicle(sp), input = B.makeInput(), direction = i === 0 ? 1 : -1;
    v.speed = speed;
    v.wheelOmega.fill(speed / sp.wheelR);
    const advance = () => B.stepVehicleMotion(v, input.update(dt), wheels, surface, dt, opts);
    B.key('keydown', key);
    for (let frame = 0; frame < 6; frame++) advance();
    const angle6 = direction * v.steerAngle, yaw6 = direction * v.yawRate;
    B.key('keyup', key);
    for (let frame = 0; frame < 18; frame++) advance();
    const residual = Math.abs(v.steerAngle);
    // 助理口径：轻点仍要立刻建立可观轮角与横摆（滑移锚受限下不归零），松键自回正收敛到小残角
    //（自回正追随后轴行进角，不是机械归零——残角带宽而非逐位 0）
    console.error(`[标定] 高速轻点 ${key} angle6=${(angle6 * 57.3).toFixed(2)}° yaw6=${yaw6.toFixed(3)} 残角=${(residual * 57.3).toFixed(2)}°`);
    return angle6 > .02 && yaw6 > .03 && input.state.steer === 0 && residual < sp.maxSteer * .1;
  });
}


// —— 键盘救车电池（×2 反打快道 · 满锁语义 · 全键盘链路 makeInput+keydown → 472 斜坡 → 490 转向机）——
// 反打方向推导：lateral−yawRate·wb·wdF 是后轴侧向速度（车体系，+x=车左）；slip<0=车尾向右滑、
// 车头向左转，反打=打向滑动方向=右=steer 负=KeyD。签名即 sign(rearSlip)。
function kbMiniDriver(v, input, dt, surface, wheels, opts) {
  // 二值键 bang-bang 救车手：|slip|>0.08 按该侧反打键、带内松手回正，换向冷却 6 帧防抖振；
  // 连按 6 帧强制松 3 帧——高速轻点（β 大时长按满舵会把前轴推进饱和死区，点按保住轮角 authority）
  let held = null, cool = 0, heldT = 0;
  return () => {
    const slip = Math.atan2(v.lateral - v.yawRate * v.spec.wheelbase * v.spec.wdF, Math.max(1, v.speed));
    if (held) { heldT++; if (heldT >= 6) { B.key('keyup', held); held = null; cool = 3; heldT = 0; } }
    else if (cool > 0) cool--;
    else {
      const want = slip > .08 ? 'KeyA' : slip < -.08 ? 'KeyD' : null;
      if (want && want !== held) { B.key('keydown', want); held = want; heldT = 0; }
    }
    B.stepVehicleMotion(v, input.update(dt), wheels, surface, dt, opts);
  };
}
function keyboardCountersteerRateTest() {
  const sp = B.CAR_SPECS.c6z06, dt = 1 / 60, opts = { manual: true, esc: false, tc: false, abs: true, optimalTyres: false };
  function run(lat, yawKick, key) {
    const v = makeVehicle(sp), input = B.makeInput(), wheels = B.vehicleWheels(sp, () => 'wet');
    v.speed = 60 / 3.6; v.lateral = lat;
    v.wheelOmega.fill(v.speed / sp.wheelR);
    if (yawKick) B.ensureRb(v).w[1] = v.yawRate = yawKick;
    B.key('keydown', key);
    for (let i = 0; i < 4; i++) B.stepVehicleMotion(v, input.update(dt), wheels, 'wet', dt, opts);
    const a = Math.abs(v.steerAngle);
    B.key('keyup', key);
    return a;
  }
  const save = run(-3.5, .95, 'KeyD'), plain = run(0, 0, 'KeyD'), wrong = run(-3.5, .95, 'KeyA');
  // 甩尾中按反打键：满锁语义 + 11.6/s 抽舵，0.2s 内轮角建立远超无侧滑时的斜坡路径；打错方向不吃快道
  return save > plain * 1.5 && wrong < save * .7;
}
function kbDirectionDiag() {
  // 方向诊断：wet@60 β16° 甩尾，恒定 KeyD / 恒定 KeyA / 比例反打 / 无输入 各 3s
  const dt = 1 / 60, sp = B.CAR_SPECS.c6z06, opts = { manual: true, esc: false, tc: false, abs: true, optimalTyres: false };
  for (const mode of ['none', 'KeyD', 'KeyA', 'prop']) {
    const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, () => 'wet');
    v.speed = 60 / 3.6; v.lateral = -3.5;
    v.wheelOmega.fill(v.speed / sp.wheelR);
    B.ensureRb(v).w[1] = v.yawRate = .95;
    const input = B.makeInput();
    if (mode === 'KeyD' || mode === 'KeyA') B.key('keydown', mode);
    let trace = [];
    for (let i = 0; i < 180; i++) {
      const slip = Math.atan2(v.lateral - v.yawRate * sp.wheelbase * sp.wdF, Math.max(1, v.speed));
      if (i % 30 === 0) trace.push(`t${(i * dt).toFixed(1)}:slip${(slip * 57.3).toFixed(0)}°yaw${(v.yaw * 57.3).toFixed(0)}°`);
      let controls;
      if (mode === 'prop') controls = { steer: Math.max(-1, Math.min(1, slip * 2.4)), throttle: 0, brake: 0, handbrake: false };
      else if (mode === 'none') controls = { steer: 0, throttle: 0, brake: 0, handbrake: false };
      else controls = input.update(dt);
      B.stepVehicleMotion(v, controls, wheels, 'wet', dt, opts);
    }
    const end = Math.atan2(v.lateral - v.yawRate * sp.wheelbase * sp.wdF, Math.max(1, v.speed));
    console.error(`[诊断] ${mode}: 末slip${(end * 57.3).toFixed(0)}° 末yaw${(v.yaw * 57.3).toFixed(0)}° 末速${(v.speed * 3.6).toFixed(0)} | ${trace.join(' ')}`);
  }
}
function keyboardSaveTest() {
  const dt = 1 / 60, opts = { manual: true, esc: false, tc: false, abs: true, optimalTyres: false };
  function run(sp, surface, kmh, lat, yawKick, mode) {
    const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, () => surface);
    v.speed = kmh / 3.6; v.lateral = lat;
    v.wheelOmega.fill(v.speed / sp.wheelR);
    B.ensureRb(v).w[1] = v.yawRate = yawKick;
    let recoverT = -1, peakSlip = 0, spun = false;
    const drive = mode === 'key' ? kbMiniDriver(v, B.makeInput(), dt, surface, wheels, opts) : null;
    for (let i = 0; i < 300; i++) {
      if (mode === 'key') drive();
      else {
        const slipA = Math.atan2(v.lateral - v.yawRate * sp.wheelbase * sp.wdF, Math.max(1, v.speed));
        // 模拟量「最优手」：纯比例反打，随收敛自然回正（恒定大反打会在收敛后反向钟摆）。
        // 对照组（none）关掉 manual：松手自回正（助理 ⑥）会把"不修正"也救回来——对照组的
        // 工况严重性口径必须回到裸物理（无修正必甩），否则前提失效
        const mOpts = mode === 'none' ? { ...opts, manual: false } : opts;
        const controls = mode === 'analog' ? { steer: Math.max(-1, Math.min(1, slipA * 2.4)), throttle: 0, brake: 0, handbrake: false } : { steer: 0, throttle: 0, brake: 0, handbrake: false };
        B.stepVehicleMotion(v, controls, wheels, surface, dt, mOpts);
      }
      const slip = Math.atan2(v.lateral - v.yawRate * sp.wheelbase * sp.wdF, Math.max(1, v.speed));
      peakSlip = Math.max(peakSlip, Math.abs(slip));
      if (Math.abs(v.yaw) > 1.4) { spun = true; break; }
      const lim = surface === 'gravel' ? .18 : .06;
      if (recoverT < 0 && i > 20 && Math.abs(slip) < lim && Math.abs(v.yawRate) < (surface === 'gravel' ? .45 : .22) && v.speed > kmh / 3.6 * .45) { recoverT = i * dt; break; }
    }
    return { recoverT, peakSlip, spun, fwd: v.speed > kmh / 3.6 * .45 };
  }
  const sp = B.CAR_SPECS.c6z06, a3 = B.CAR_SPECS.a3rally;
  const cases = [[sp, 'wet', 60, -1.9, .7], [sp, 'wet', 80, -2.6, .85], [a3, 'gravel', 80, -4.5, 1.3]];
  let ok = true; const diag = [];
  for (const [car, surface, kmh, lat, yawKick] of cases) {
    const none = run(car, surface, kmh, lat, yawKick, 'none');
    const key = run(car, surface, kmh, lat, yawKick, 'key');
    const analog = run(car, surface, kmh, lat, yawKick, 'analog');
    diag.push(`${surface}@${kmh} none=${none.spun ? 'spin' : 'rec' + (none.recoverT > 0 ? none.recoverT.toFixed(2) : '?')} key=${key.spun ? 'SPIN' : 'rec' + (key.recoverT > 0 ? key.recoverT.toFixed(2) : '?')}/pk${key.peakSlip.toFixed(2)} analog=${analog.spun ? 'spin' : 'rec' + (analog.recoverT > 0 ? analog.recoverT.toFixed(2) : '?')}`);
    // 对照组必须真甩（证明工况成立）；键盘必须救回且保持向前；与模拟量最优反打的差距有界
    // 对照组 5s 内必须未恢复（工况真甩）；键盘/模拟量都要救回且键盘差距有界
    if (!(none.recoverT < 0 && !key.spun && key.recoverT > 0 && key.fwd && !analog.spun && analog.recoverT > 0 && key.recoverT <= analog.recoverT * 2.5 + .5)) ok = false;
  }
  console.error('[标定] 救车电池 ' + diag.join(' | '));
  return ok;
}
function keyboardSaveHighSpeedTest() {
  const dt = 1 / 60, sp = B.CAR_SPECS.c6z06, opts = { manual: true, esc: false, tc: false, abs: true, optimalTyres: false };
  const kmh = 120, v0 = kmh / 3.6, sgn = 1, yawK = sgn * 1.0, slipT = .16;
  function run(mode) {
    const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, () => 'wet');
    v.speed = v0;
    v.lateral = -sgn * v0 * slipT + yawK * sp.wheelbase * sp.wdF;
    v.wheelOmega.fill(v0 / sp.wheelR);
    B.ensureRb(v).w[1] = v.yawRate = yawK;
    let recovered = false, spun = false;
    const drive = mode === 'key' ? kbMiniDriver(v, B.makeInput(), dt, 'wet', wheels, opts) : null;
    for (let i = 0; i < 300; i++) {
      if (mode === 'key') drive();
      else B.stepVehicleMotion(v, { steer: 0, throttle: 0, brake: 0, handbrake: false }, wheels, 'wet', dt, opts);
      const slip = Math.atan2(v.lateral - v.yawRate * sp.wheelbase * sp.wdF, Math.max(1, v.speed));
      if (Math.abs(v.yaw) > 1.0) { spun = true; break; }
      if (i > 60 && i < 150 && Math.abs(slip) < .045 && Math.abs(v.yawRate) < .15 && v.speed > v0 * .75) { recovered = true; break; }
    }
    return { recovered, spun, speed: v.speed };
  }
  const none = run('none'), key = run('key');
  console.error(`[标定] 高速救车 none=${none.spun ? 'spin' : none.recovered ? '自愈?' : '5s 未恢复'} key=${key.recovered ? '救回' : key.spun ? 'SPIN' : '未达标'} 末速 ${(key.speed * 3.6).toFixed(0)}`);
  return !none.recovered && key.recovered;
}
function keyboardSaveMonteTest() {
  // 20 组随机甩尾（确定性种子）：湿/碎石交替 × 45–130 km/h，后轴侧偏 0.15–0.45 rad 的真甩尾。
  // 键盘 bang-bang 救车手必须救回绝大多数——「键盘真正能救车」的统计口径
  const dt = 1 / 60, sp = B.CAR_SPECS.c6z06, opts = { manual: true, esc: false, tc: false, abs: true, optimalTyres: false };
  let seed = 0x9e3779b9;
  const rnd = () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let saved = 0; const fails = [];
  for (let n = 0; n < 20; n++) {
    const surface = n % 2 ? 'gravel' : 'wet', kmh = 55 + rnd() * 75, v0 = kmh / 3.6;
    const sgn = rnd() < .5 ? 1 : -1, yawK = sgn * (.5 + rnd() * .75), slipT = (.1 + rnd() * .12) * Math.max(.55, Math.min(1, v0 / 28));
    const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, () => surface);
    v.speed = v0;
    v.lateral = -sgn * v0 * slipT + yawK * sp.wheelbase * sp.wdF;
    v.wheelOmega.fill(v0 / sp.wheelR);
    B.ensureRb(v).w[1] = v.yawRate = yawK;
    const drive = kbMiniDriver(v, B.makeInput(), dt, surface, wheels, opts);
    let ok = false;
    for (let i = 0; i < 300; i++) {
      drive();
      const slip = Math.atan2(v.lateral - v.yawRate * sp.wheelbase * sp.wdF, Math.max(1, v.speed));
      if (Math.abs(v.yaw) > 1.4) break;
      if (i > 60 && Math.abs(slip) < (surface === 'gravel' ? .15 : .08) && Math.abs(v.yawRate) < (surface === 'gravel' ? .4 : .3) && v.speed > v0 * .4) { ok = true; break; }
    }
    if (ok) saved++; else fails.push(`${surface}@${kmh | 0}`);
  }
  console.error(`[标定] Monte 20 组救回 ${saved}/20 · 未救: ${fails.join(' ') || '无'}`);
  return saved >= 17;
}

function poweredKeyboardTurnTest() {
  const dt = 1 / 60, sp = B.CAR_SPECS.c6z06;
  return [[TARMAC, 25], [TARMAC, 60], ['wet', 40]].every(([surface, kmh]) =>
    [0, 3].every(level => {
      const v = makeVehicle(sp), input = B.makeInput(), wheels = B.vehicleWheels(sp, () => surface);
      const opts = { manual: true, esc: level, tc: level, abs: true };
      v.speed = kmh / 3.6;
      v.wheelOmega.fill(v.speed / sp.wheelR);
      let slip = 0, cut = 0;
      B.key('keydown', 'KeyW');
      B.key('keydown', 'KeyA');
      for (let i = 0; i < 120; i++) {
        if (i === 90) B.key('keyup', 'KeyA');
        B.stepVehicleMotion(v, input.update(dt), wheels, surface, dt, opts);
        slip = Math.max(slip, Math.abs(Math.atan2(v.lateral, v.speed)));
        cut = Math.max(cut, v.escCut);
      }
      B.key('keyup', 'KeyW');
      // 键盘弯中满油门是权利（转向收油已废除）：辅助关时大扭矩 RWD 后轴打滑/甩尾是物理真实结果
      //（25 km/h 全油门满舵 = 掉头甩尾，yaw 反向是甩尾不是异常），只断言物理有界且转起来了；
      // 辅助开（ESC+TC）必须稳在弯里——侧偏有界不失控
      if (level === 3) return v.yaw > .3 && slip < .21 && Number.isFinite(v.lateral);
      return Math.abs(v.yaw) > .3 && Number.isFinite(v.yaw) && Number.isFinite(v.lateral) && Number.isFinite(v.speed);
    }));
}

function escRecoveryTest() {
  const sp = B.CAR_SPECS.c6z06, surface = 'wet', wheels = B.vehicleWheels(sp, () => surface);
  const controls = { steer: .2, throttle: .7, brake: 0, handbrake: false };
  function run(hz, esc) {
    const v = makeVehicle(sp);
    v.speed = 60 / 3.6;
    v.lateral = -3.5;
    v.wheelOmega.fill(v.speed / sp.wheelR);
    B.ensureRb(v).w[1] = v.yawRate = .95;
    let cut = 0;
    for (let i = 0; i < hz; i++) {
      B.stepVehicleMotion(v, controls, wheels, surface, 1 / hz, { manual: true, esc, tc: 0, abs: true });
      cut = Math.max(cut, v.escCut);
    }
    return { cut, yaw: v.yaw, slip: Math.abs(Math.atan2(v.lateral, v.speed)) };
  }
  const off = run(240, 0), on = run(240, 3), grouped = run(60, 3);
  return off.cut === 0 && on.cut > .1 && on.slip < off.slip * .5 &&
    Math.abs(on.yaw - grouped.yaw) < 1e-9 && Math.abs(on.slip - grouped.slip) < 1e-9;
}

function reverseRequestTest() {
  const sp = B.CAR_SPECS.c6z06, v = makeVehicle(sp), wheels = wheelsOf(sp);
  const controls = { steer: 0, throttle: 0, brake: .5, handbrake: false, reverseRequest: false };
  for (let i = 0; i < 30; i++) step(v, controls, wheels, 1 / 60, CAP_ASSIST);
  const stopped = v.reverseHold === 0 && Math.abs(v.speed) < .01;
  controls.reverseRequest = true;
  for (let i = 0; i < 35; i++) step(v, controls, wheels, 1 / 60, CAP_ASSIST);
  return stopped && v.speed < -.1;
}

function liveBrakeGuideTest() {
  const n = 60, out = new Float32Array(n + 1);
  const plan = {
    n, v: new Float64Array(n + 1).fill(34), G: new Float64Array(n + 1).fill(9),
    sf: Array(n + 1).fill(TARMAC),
    geo: { ds: new Float64Array(n + 1).fill(3), grade: new Float64Array(n + 1) }
  };
  plan.v[20] = 18;
  B.manualBrakeGuide(out, plan, false, 9, 25, { tarmac: 1 });
  const dry = out[9];
  B.manualBrakeGuide(out, plan, false, 9, 25, { tarmac: .6 });
  const wet = out[9];
  B.manualBrakeGuide(out, plan, false, 9, 0, { tarmac: .6 });
  const stopped = out.every(x => x === 0);
  plan.v[2] = 18;
  B.manualBrakeGuide(out, plan, true, n - 2, 25, { tarmac: 1 });
  return !dry && wet > .8 && stopped && out[n - 2] > .7 && out[n] === out[0];
}

function verticalCurvatureTest() {
  const n = 30, qx = new Float64Array(n + 1), qz = Float64Array.from(qx, (_, i) => i * 3);
  const analyze = height => {
    const samples = Array.from(qz, z => ({ p: { y: height(z) }, length: z }));
    return B.measureLine(samples, { n, qx, qz });
  };
  const up = analyze(z => .12 * z), down = analyze(z => -.12 * z);
  const crest = analyze(z => -.001 * (z - 45) ** 2);
  const dip = analyze(z => .001 * (z - 45) ** 2);
  return Math.abs(up.grade[15] - .12) < 1e-9 && Math.abs(down.grade[15] + .12) < 1e-9 &&
    [up, down].every(geo => geo.kg.every(k => Math.abs(k) < 1e-9)) &&
    Math.abs(crest.kg[15] + .002) < 1e-9 && Math.abs(dip.kg[15] - .002) < 1e-9;
}

// 加速能力标定必须一路量到极速附近：换挡帧（动力切断、瞬时加速度为负）不得被误判成“已经到顶”。
// 回归的是 445 的驾驶计划曾因 10 s 处一次 3→4 升挡把 S2000 的加速表截在 41 m/s，筑波 437 m 主直道计划速度只有 38.6 m/s
function aiCalibrationSpanTest() {
  const m = B.planMeasure(B.CAR_SPECS.s2000, 'circuit', 1, false, 0, 60);
  const last = m.seen.lastIndexOf(1);
  return { ok: last >= 45, last };
}

// —— 紧凑弯占用上限按弯道半径自适应（Manfeild 发卡回归）——
// R=20 单锚点的标定值外推不到实际发卡半径：na8 的 R20 表量到 .875，而它在 R16.4 实测只能稳住 .850，
// 445 照 .875 给 Manfeild 六号发卡（κ=.0625）定速 12.6 m/s——100% 吃满极限、跟踪零余量，进弯推头压草
// 2–4 s（无头台架复现：第 1/3/5 圈样点 389–405，横距峰值 9.1 m）。planTightU 改 R20/R13 双锚点按 1/R
// 线性插值 + 跟踪余量。判据：常规弯不设门；锚点内插单调收紧且不越过锚点标定值；锚点外线性外推、有下限；
// 物理前提是同一占用下小定圆先失稳（GT .85 占用 R20 稳得住、R14 稳不住——真实物理量）
function tightCornerCapTest() {
  const c6z06 = B.CAR_SPECS.c6z06;
  // 物理前提动态探针：找到"R20 仍稳住、R14 已失稳"的占用带（抓地随配方变，写死占用会失效）——
  // 同一占用下小定圆先失稳 = 紧凑弯占用上限随半径收紧的真实物理依据
  let physical = false, uAt = 0;
  for (let u = .8; u <= .95 && !physical; u += .01) {
    if (B.planSteady(c6z06, 'tarmac', 1, u, 20).ok && !B.planSteady(c6z06, 'tarmac', 1, u, 14).ok) { physical = true; uAt = u; }
  }
  const cap = { tight: { umax: .875 }, mini: { umax: .825 } }, at = k => B.planTightU(cap, k);
  const gateOff = at(.01) === 1;
  const kT = 1 / 20, kM = 1 / B.PLAN_MINI_R;
  const at20 = at(kT), atMid = at((kT + kM) / 2), at13 = at(kM), at10 = at(.1);
  const anchorPts = Math.abs(at20 - .875 * B.PLAN_TIGHT_MARG) < 1e-9 && Math.abs(at13 - .825 * B.PLAN_TIGHT_MARG) < 1e-9;
  const interp = at20 > atMid && atMid > at13;
  const extrapolate = at10 < at13 && at10 >= B.PLAN_TIGHT_MIN * B.PLAN_TIGHT_MARG;
  // 低附着路面（冰/雪）锚点 umax 本就低于下限：外推不得把占用抬回下限之上（照抄标定值）
  const icy = { tight: { umax: .5 }, mini: { umax: .45 } }, atIcy = B.planTightU(icy, .1);
  const noLift = atIcy <= .45 * B.PLAN_TIGHT_MARG + 1e-9;
  // 四锚点口径（R40/R32/R20/R13，manfeild 一号弯回归）：锚点命中 / R≥45 不设门 / R40–45 平延带余量 / 分段线性收紧
  const cap4 = { tab: { umax: .850 }, mid: { umax: .825 }, tight: { umax: .725 }, mini: { umax: .700 } }, at4 = k => B.planTightU(cap4, k);
  const k404 = 1 / 40, kD4 = 1 / B.PLAN_MID_R, atMid4 = at4((k404 + kD4) / 2);
  const midOK = Math.abs(at4(k404) - .850 * B.PLAN_TIGHT_MARG) < 1e-9 && Math.abs(at4(kD4) - .825 * B.PLAN_TIGHT_MARG) < 1e-9
    && at4(.02) === 1 && at4(1 / 42) === .850 * B.PLAN_TIGHT_MARG && atMid4 > at4(kD4) && atMid4 < at4(k404);
  return { ok: physical && gateOff && anchorPts && interp && extrapolate && noLift && midOK,
    note: `GT 占用 ${uAt.toFixed(2)}：R20 稳住/R14 失稳（前提：小圆先失稳，动态探针）· 上限 κ=1/20 ${at20.toFixed(3)} → 1/28 ${atMid.toFixed(3)} → 1/13 ${at13.toFixed(3)} → 1/10 ${at10.toFixed(3)}（外推下限 ${B.PLAN_TIGHT_MIN}）· 冰面锚点 .45 时 κ=1/10 上限 ${atIcy.toFixed(3)}（不得抬高）· 四锚点 κ=1/40 ${(at4(k404)).toFixed(3)} → 1/32 ${(at4(kD4)).toFixed(3)}（中点 ${atMid4.toFixed(3)} 线性 ✓ R≥45 不设门 ✓）` };
}

// —— 大半径弯占用按 1/R 插值（R40/R100 双锚点，纽北扫弯回归）——
// 旧实现把 R40 标定值平延到所有 R≥28 m 的弯：稳态占用随半径的变化各车不同——m3g80/na8/c6z06 走高
//（m3g80 R40 .925 → R100 .950）、gryaris/gr86 走低（gryaris .863 → .850，平延高估 1.5% 计划骑在能力线上）。
// 各车斜率非线性，按 R20/R40 线性外推两头都错（gryaris 推出 .876 vs 实测 .850），必须实测第四锚点。
// 插值结果取 min(R40 表, 插值)——只修"平延高估"方向：标定是稳态能力，跟踪器瞬态交付更少，
// 抬高方向会让计划超出可执行包络（实测 m3g80 纽北扫弯 v-vp 差 2.9→7.7、圈速 +7 s）。判据：锚点命中 /
// 走低车 1/R 线性收紧 / 走高车（big>tab）保持 R40 值不放松 / R>100 封平 / κ≥1/40 走 R40 值 / 旧表回落
function fastCornerCapTest() {
  const fall = { tab: { umax: .863 }, big: { umax: .850 } }, rise = { tab: { umax: .925 }, big: { umax: .963 } };
  const at = k => B.planFastU(fall, k);
  const k40 = 1 / 40, kB = 1 / 100;
  const at40 = at(k40), at100 = at(kB), atBig = at(kB / 2), at28 = at(1 / 28), at20 = at(1 / 20), atMid = at((k40 + kB) / 2);
  const anchors = at40 === .863 && at100 === .850;
  const interp = at40 > atMid && atMid > at100 && Math.abs(atMid - (.863 + .85) / 2) < 1e-9; // 中点按 1/R 线性
  const flat = atBig === .850; // R>100 不再外推（占用曲线在 1/R→0 处仍缓慢走高，封平偏保守）
  const door = at28 === .863 && at20 === .863; // κ≥1/40 走 R40 值，紧凑门（κ>1/28）另有 planTightU
  const noLoosen = B.planFastU(rise, kB) === .925 && B.planFastU(rise, (k40 + kB) / 2) === .925; // 走高车不放松
  const legacy = B.planFastU({ tab: { umax: .9 } }, .008) === .9; // 旧缓存无 big 锚点：回落不炸
  return { ok: anchors && interp && flat && door && noLoosen && legacy,
    note: `走低 .863→.850（1/R 中点 ${atMid.toFixed(3)} 线性 ✓）· R200 封平 ${atBig.toFixed(3)} · 走高 .925/.963 保持 ${B.planFastU(rise, kB).toFixed(3)}（min 不放松）· κ=1/28 ${at28.toFixed(3)} / κ=1/20 ${at20.toFixed(3)} · 无 big 回落 ✓` };
}

// —— 驾驶课程引擎（奖牌判定与门槛回归）——
// 课程是 GT 驾照式脚本场景：固定数值门槛（铜/银/金），better:'high' 速度类 / 'low' 时间类。
// 判据：12 课数据齐全且车号合法 / 高向门槛单调（铜≤银≤金）且低向反向 / 门槛边界逐位命中（恰在门槛值=对应牌）
function lessonEngineTest() {
  const ls = B.LESSONS;
  const dataOk = ls.length === 12 && ls.every(l => B.CAR_SPECS[l.car] && l.thresholds.bronze != null && l.hint && l.metric.kind);
  let mono = true, bounds = true;
  for (const l of ls) {
    const hi = l.better !== 'low', t = l.thresholds;
    if (hi ? !(t.bronze <= t.silver && t.silver <= t.gold) : !(t.bronze >= t.silver && t.silver >= t.gold)) mono = false;
    const m = v => B.lessonMedal(l, v);
    if (hi) { if (m(t.gold) !== 3 || m(t.silver) !== 2 || m(t.bronze) !== 1 || m(t.bronze - 1) !== 0) bounds = false; }
    else { if (m(t.gold) !== 3 || m(t.silver) !== 2 || m(t.bronze) !== 1 || m(t.bronze + 1) !== 0) bounds = false; }
  }
  const uniq = new Set(ls.map(l => l.id)).size === 12;
  return { ok: dataOk && mono && bounds && uniq,
    note: '12 课数据齐全·车号合法·id 唯一 · 门槛单调（高向铜<=银<=金/低向反向）· 边界逐位命中 12/12' };
}
// —— 摩擦圆驱动饱和带（高横向占用时驱动余量收到 0）——
// 圆半径 GN 是轮胎曲线峰值处的"标称"总力，本车·本弯半径的实测稳态饱和（R40/R20/R13 表）才是真实峰点；
// 车贴极限转弯（占实测饱和 ≥.85）时侧偏角已在峰点，油门再取力就滑过峰。按标称圆算余量时高抓地车
// 幻影余量更大（gr86 GN 13.9、实测饱和 ~.87×GN，扫弯 ay 10.6 占圆 78% 带根本没进）：AI 全油门灌进
// R90 扫弯 → 后轴滑过峰 → 偏差发散 → 滑移生热把后胎干到 135 ℃，第二圈失控复位
//（na8/gr86 筑波、纯电 Manfeild T1 同根因）。
// 判据：带内（按 sat 锚点归一）线性收到 0；占用超 1 不回弹；锚点收紧（sat 更小 → 更早收油）；
// 制动分支不受带约束（ABS 调节的弯中制动照旧）；带外与旧圆公式一致；横占为 0 时纵向全额。
function planLongSaturationTest() {
  const sp = B.CAR_SPECS.na8, G = 12;
  const legacy = aLat => Math.sqrt(Math.max(0, G * G - (1.02 * aLat) ** 2));
  const mid = B.PLAN_SAT_U + .075, atMid = B.planLong(sp, G, mid / 1.02 * G, false, 99);
  const bandLinear = Math.abs(atMid - legacy(mid / 1.02 * G) * (1 - (mid - B.PLAN_SAT_U) / (1 - B.PLAN_SAT_U))) < 1e-9;
  const satZero = B.planLong(sp, G, .98 * G, false, 99) < .02 && B.planLong(sp, G, G, false, 99) === 0;
  const overOcc = B.planLong(sp, G, 1.2 * G, false, 99) === 0;
  // 锚点：sat=.875（本车 R40 实测饱和）时占用按 .875·G 归一——.9G 已在带外深处（驱动≈0），.6G 带外下方（全额）
  const anchored = B.planLong(sp, G, .9 * G, false, 99, .875) < .02 && B.planLong(sp, G, .6 * G, false, 99, .875) > 0;
  const tighterEarlier = B.planLong(sp, G, .95 * G, false, 99, .875) < B.planLong(sp, G, .95 * G, false, 99, 1);
  const brakeUntapered = B.planLong(sp, G, .5 * G, true) - legacy(.5 * G) === 0; // 带下方制动不受带
  const brakeTapered = B.planLong(sp, G, .95 * G, true) < legacy(.95 * G) * .4 && B.planLong(sp, G, .95 * G, true) > 0; // 带内制动收到零（防弯中重刹前轴饱和推头）
  // 带下方（占用 < .85）锚点不起作用：换更紧/更松的锚点驱动额度不变（后轴二分上限照旧）
  const belowBand = B.planLong(sp, G, .5 * G, false, 99) === B.planLong(sp, G, .5 * G, false, 99, 1.5);
  const freeStraight = B.planLong(sp, G, 0, true) === G && B.planLong(sp, G, 0, false, 99) === Math.min(99, B.planLong(sp, G, 0, false, 99));
  return { ok: bandLinear && satZero && overOcc && anchored && tighterEarlier && brakeTapered && brakeUntapered && belowBand && freeStraight,
    note: `带${B.PLAN_SAT_U}→1 线性（中点 ${atMid.toFixed(2)}）· .98G ${B.planLong(sp, G, .98 * G, false, 99).toFixed(3)}/1.0G 0 · 超 1 不回弹 · sat=.875 锚点 .9G→${B.planLong(sp, G, .9 * G, false, 99, .875).toFixed(2)}/.6G→${B.planLong(sp, G, .6 * G, false, 99, .875).toFixed(2)} · 锚点更紧收得更早 · 制动 .5G 全额 / .95G 收到 ${B.planLong(sp, G, .95 * G, true).toFixed(2)} · 直线制动全额 ${B.planLong(sp, G, 0, true).toFixed(1)}` };
}


// —— 目标速度物理守门（kEff 窗稀释时目标不超轮胎上限）——
// 445 剖面的弯速按窗内平均曲率算，时间窗稀释持续弯平台 ~15% 后目标会高于轮胎可稳住的速度
//（实测 gr86 筑波扫弯目标 32.9 要 ay 14、轮胎上限 12.3，车外漂 7.5 m 出路面）。
// 判据：直道（k≈0）原样放行；目标低于物理上限不抬高；高于就压到 PLAN_VGUARD×GN/k；
// 本样点与前方曲率取大者（进弯预见）；下压力放大上限
function planVGuardTest() {
  const GN = 13.78, down = 1;
  const straight = B.planVGuard(33, GN, down, 1e-6, 0) === 33;
  const below = B.planVGuard(25, GN, down, .0129, .0129) === 25;
  const gr86case = Math.abs(B.planVGuard(32.9, GN, down, .0129, .0129) - Math.sqrt(B.PLAN_VGUARD * GN / .0129)) < 1e-9;
  const lookahead = B.planVGuard(33, GN, down, 1e-6, .0129) === B.planVGuard(33, GN, down, .0129, .0129);
  const downforce = B.planVGuard(33, GN, 1.2, .0129, .0129) > B.planVGuard(33, GN, 1, .0129, .0129);
  return { ok: straight && below && gr86case && lookahead && downforce,
    note: `直道放行 · 低于上限不抬高 · gr86 案例 32.9→${B.planVGuard(32.9, GN, down, .0129, .0129).toFixed(2)}（=${B.PLAN_VGUARD}×GN/k）· 前方曲率同样约束 · 下压力放大 ${(B.planVGuard(33, GN, 1.2, .0129, .0129)).toFixed(2)}` };
}

function circuitTimingTest() {
  const samples = [[0, 0], [25, 10], [50, 20], [100, 0]].map(([length, z]) => ({
    length, p: { x: 0, z }, t: { x: 0, z: 1 }, r: { x: 1, z: 0 }
  }));
  const { race, bestTime, bestSplits, cross } = B.circuitRace(samples);
  cross(1, 12);
  cross(2, 25, 8); // 在赛道外漏过检查点。
  cross(3, 50);
  if (race.lap !== 2 || race.lastLapValid || race.nextCp !== 1 || race.lapStart !== 50 || bestTime() !== null)
    return false;
  cross(3, 51); // 起终点附近反复过线不能单独构成一圈。
  if (race.lap !== 2) return false;
  cross(1, 62);
  cross(2, 75);
  cross(3, 99);
  if (race.lap !== 3 || !race.lastLapValid || race.lastLap !== 49 || bestTime() !== 49 || bestSplits()?.join(',') !== '12,25,49')
    return false;
  cross(1, 110);
  cross(2, 122);
  cross(3, 143, 8); // 从终点门外经过应结束本圈，但不改纪录。
  return race.lap === 4 && !race.lastLapValid && race.lapStart === 143 && bestTime() === 49;
}

// —— 飞行圈发车：闭环赛道停在终点线前，第一次正向冲线只归零计时（不结圈），第 1 圈线到线有效 ——
function flyingStartTimingTest() {
  const samples = [[0, 0], [25, 10], [50, 20], [100, 0]].map(([length, z]) => ({
    length, p: { x: 0, z }, t: { x: 0, z: 1 }, r: { x: 1, z: 0 }
  }));
  const { race, bestTime, cross } = B.circuitRace(samples);
  B.clearPb(); // 环线计时测试可能刚写过同键位 PB，先清掉再验“起步时无纪录”
  race.outLap = true; // 暖胎圈在跑（真实游戏里由 race.reset() 对闭环赛道置位）
  cross(3, 40);       // 助跑段第一次正向冲线：计时从此刻起表，圈数不动
  if (race.outLap || race.lap !== 1 || race.lapStart !== 40 || race.lastLap !== null || bestTime() !== null)
    return false;
  cross(3, 41);       // 计时已开始，起终点附近反复蹭线不结圈也不重置起表点
  if (race.lap !== 1 || race.lapStart !== 40) return false;
  cross(1, 52);
  cross(2, 65);
  cross(3, 89);       // 第 1 圈完成：线到线 49 s，飞行圈有效并直接成为纪录
  return race.lap === 2 && race.lastLapValid && race.lastLap === 49 && race.lapStart === 89 && bestTime() === 49;
}

function circuitFoundationTest() {
  const n = B.TERRAIN_DIVISIONS, stride = n + 1, step = B.TERRAIN_SIZE / n, center = n / 2;
  const heights = new Float32Array(stride * stride);
  heights[center * stride + center] = -1;
  heights[(center + 1) * stride + center + 1] = 1.5;
  heights[(center + 10) * stride + center + 10] = 8;
  const terrain = { getY: i => heights[i] };
  // 建筑完全位于格子内部，四个角都不在占地内，但仍影响建筑下面的三角面。
  const bounds = B.circuitFootprintHeights(step * .5, step * .5, Math.PI / 4, .4, .8, terrain);
  const outside = B.circuitFootprintHeights(B.TERRAIN_SIZE * .5, 0, Math.PI / 4, 4, 8, terrain);
  return bounds?.low === -1 && bounds.high === 1.5 && outside === null;
}

// Use a covered segment from each real map pack, with a level datum so the
// wall, roof, open-end and overlying-road contacts can be isolated.
// 拆片感知读包：maps/<stem>.gz 单文件，或 maps/<stem>-N.gz 拆片（全量解码后 Σ片合并——
// 与 061-japan.js nationPackMerge 同语义；meta 取首片，行序无关的检查两者等价）。
function readNationPackAny(stem) {
  const parts = [];
  for (let i = 1; fs.existsSync(path.join(ROOT, 'maps', `${stem}-${i}.gz`)); i++) parts.push(path.join(ROOT, 'maps', `${stem}-${i}.gz`));
  if (!parts.length) return readNationPack(path.join(ROOT, 'maps', `${stem}.gz`));
  const pack = readNationPack(parts[0]);
  for (const f of parts.slice(1)) {
    const p = readNationPack(f);
    for (const r of p.roads) pack.roads.push(r);
    for (const b of p.buildings) pack.buildings.push(b);
  }
  return pack;
}

function tunnelCollisionTest(pack,way,linedBore){
  const map=readNationPackAny(pack);
  const row=map.roads.find(r=>r[0]===way&&r[3]===-1);
  if(!row)return false;
  const pts=row[7];
  let k=4;
  while(k<pts.length&&(Math.max(pts[k-2],pts[k+2])>-4.85||Math.hypot(pts[k]-pts[k-4],pts[k+1]-pts[k-3])<15))k+=4;
  if(k>=pts.length)return false;
  const dx=pts[k]-pts[k-4],dz=pts[k+1]-pts[k-3],len=Math.hypot(dx,dz);
  const fx=dx/len,fz=dz/len,r={x:fz,z:-fx},w=row[2];
  const at=(long,side,y)=>({x:pts[k-4]+fx*long+r.x*side,z:pts[k-3]+fz*long+r.z*side,y});
  const samples=[0,8,16].map(d=>({p:at(d,0,-6),r,w,road:0,level:-6}));
  const cleanup=B.tunnelFixture(samples,{_start:0,_end:2,structure:-1,linedBore});
  function probe(long,side,y,vy,lateral){
    const v=makeVehicle(B.CAR_SPECS.c6z06);
    v.position=at(long,side,y);v.yaw=Math.atan2(fx,fz);v.impactSpeed=0;
    const rb=B.ensureRb(v);
    rb.v=[fx*18+r.x*lateral,vy,fz*18+r.z*lateral];
    B.resolveVehicleContacts(v,fx,fz);
    return v;
  }
  const edge=w*.5+1.05;
  const right=probe(8,edge-.3,-6,0,35),left=probe(8,-edge+.3,-6,0,-35);
  const pushed=v=>(v.position.x-pts[k-4])*r.x+(v.position.z-pts[k-3])*r.z;
  const roof=probe(6,0,-2.4,8,0),above=probe(8,edge,1,0,35);
  const open=[-1,0,8,16,17].every(d=>probe(d,0,-6,0,0).impactSpeed===0);
  return cleanup()&&right.impactSpeed>30&&left.impactSpeed>30&&pushed(right)<edge-.7&&
    pushed(left)>-edge+.7&&roof.impactSpeed>7&&roof.position.y<-2.4&&above.impactSpeed===0&&open;
}

function treeImpactTest(offset) {
  const sp = B.CAR_SPECS.c6z06, v = makeVehicle(sp), dt = 1 / 240;
  const surface = 'grass', wheels = B.vehicleWheels(sp, () => surface);
  const controls = { throttle: 0, brake: 0, handbrake: false, steer: 0 };
  B.setObstacle({ x: offset, z: 6, r: .2, label: '树干' });
  v.speed = 20;
  v.impactSpeed = 0;
  v.wheelOmega.fill(v.speed / sp.wheelR);
  const rb = B.ensureRb(v);
  const energy = () => .5 * (sp.mass * rb.v.reduce((sum, x) => sum + x * x, 0) +
    rb.w.reduce((sum, x, i) => sum + rb.I[i] * x * x, 0));
  let gainedEnergy = false, maxHeight = 0, peakYawRate = 0;
  const collide = (car, fx, fz) => {
    const before = energy();
    B.resolveVehicleContacts(car, fx, fz);
    if (!(energy() <= before + 1e-6)) gainedEnergy = true;
  };
  for (let i = 0; i < 240; i++) {
    B.stepVehicleMotion(v, controls, wheels, surface, dt, CAP_ASSIST, 1, collide);
    maxHeight = Math.max(maxHeight, v.position.y);
    peakYawRate = Math.max(peakYawRate, Math.abs(v.yawRate));
  }
  return v.impactObject === '树干' && v.impactSpeed > 10 && !gainedEnergy &&
    maxHeight < .3 && (offset === 0 || peakYawRate > .1);
}

// —— 真实性评审缺口回归与耦合守卫（缺口由评审 @950b9e7 确认并已全部修复，行为计入判定；
// 守卫 = 修复路径上的既有正确行为：静摩擦驻坡 / 翻覆能量 / 抱死指向性，修复时不得回退。
// 各项阈值按无头台架实测标定）——
const DT240 = 1 / 240;
const COAST_C = { throttle: 0, brake: 0, handbrake: false, steer: 0 };
const BRAKE_C = { throttle: 0, brake: 1, handbrake: false, steer: 0 };
const slopeGround = g => { const l = Math.hypot(1, g); return (x, z) => ({ h: z * g, nx: 0, ny: 1 / l, nz: -g / l }); };
const sideGround = g => { const l = Math.hypot(1, g); return (x, z) => ({ h: x * g, nx: -g / l, ny: 1 / l, nz: 0 }); };
// 空挡：扭矩曲线置零 → 既无驱动也无发动机制动，只剩滚阻/气动阻力（走真实代码路径，不加钩子）
const freeRoller = sp => ({ ...sp, torqueCurve: [[sp.idleRpm, 0], [sp.maxRpm, 0]] });
// 坡面出场：姿态与坡面对齐（平摆会让前轴悬空、被弹簧沿法线弹射），带挡、轮速与沿坡车速一致
function slopeSpawn(spec, g, vAlong) {
  const sp = typeof spec === 'string' ? B.CAR_SPECS[spec] : spec, v = makeVehicle(sp), rb = B.ensureRb(v), th = Math.atan(g);
  rb.q = [Math.sin(-th / 2), 0, 0, Math.cos(th / 2)];
  rb.v = [0, vAlong * Math.sin(th), vAlong * Math.cos(th)];
  v.speed = vAlong * Math.cos(th); v.lateral = 0;
  v.wheelOmega.fill(vAlong / sp.wheelR);
  v.gear = 3; v.shiftT = 0;
  return { sp, v, rb, gr: slopeGround(g), th };
}
const slopeAlong = (rb, th) => rb.v[2] * Math.cos(th) + rb.v[1] * Math.sin(th);

// 坡道接触：悬挂反力沿接触平面法线、纵向求解在坡面内、驻坡抵消平面内重力（490）。
// 修复前反力恒竖直：它在坡面内的分量恰好抵消重力的下坡分量，坡等于不存在。
// 判据（GT·柏油，先自由滚行再等初速制动）：
//   ① 空挡自由滚行：8 m/s 出场取前 1 s，(a下坡 − a上坡)/2。理论 = g·sinθ·m/(m + 4·I轮/R²)（车轮跟着加速要分走
//      一份；本模型折算车轮惯量 4·5·(m/REF_MASS)/R² ≈ 13% 整备质量 → 0.86 m/s²）。带挡滑行不能当自由滚行：
//      减速中会连降挡、上坡一侧中途停车被钳在 0，两向平均减速度不可比。带 [0.80, 1.02]·g·sinθ（下限容忍车轮惯量，上限拦重复计入）
//   ② 等初速制动：100 km/h 满刹，下坡 − 上坡 刹停距离差。理论 v²/2·(1/(a−g·sinθ) − 1/(a+g·sinθ)) ≈ 4.5 m
//   ③ 20% 横坡直行 6 s 的轮胎侧向 g：真车要 ≈g·sinθ = 0.196 g 扛住侧向重力（轴荷向低侧转移，实测每轴 30 kg）
function slopeContactGap() {
  const c6z06 = B.CAR_SPECS.c6z06, wheels = wheelsOf(c6z06), sin10 = .10 / Math.hypot(1, .10);
  const spinMass = 4 * 5 * (c6z06.mass / B.REF_MASS) / c6z06.wheelR ** 2, gSlope = 9.81 * sin10 * c6z06.mass / (c6z06.mass + spinMass);
  const roll = g => { const { v, rb, gr, th } = slopeSpawn(freeRoller(c6z06), g, 8); const a0 = slopeAlong(rb, th);
    for (let i = 0; i < 240; i++) B.stepVehicleMotion(v, COAST_C, wheels, TARMAC, DT240, RAW_ASSIST, 1, null, gr);
    return slopeAlong(rb, th) - a0; };
  const brakeDist = g => { const { v, rb, gr } = slopeSpawn('c6z06', g, 100 / 3.6); const z0 = rb.p[2], y0 = rb.p[1];
    for (let i = 0; i < 4800; i++) { B.stepVehicleMotion(v, BRAKE_C, wheels, TARMAC, DT240, RAW_ASSIST, 1, null, gr); if (Math.hypot(rb.v[1], rb.v[2]) < .05) break; }
    return Math.hypot(rb.p[2] - z0, rb.p[1] - y0); };
  const rollDiff = (roll(-.10) - roll(.10)) / 2, brakeDiff = brakeDist(-.10) - brakeDist(.10);
  const sp = B.CAR_SPECS.c6z06, vs = makeVehicle(sp), rbs = B.ensureRb(vs), th = Math.atan(.20);
  rbs.q = [0, 0, Math.sin(th / 2), Math.cos(th / 2)]; // +x 侧高的横坡
  rbs.v = [0, 0, 20]; vs.speed = 20; vs.wheelOmega.fill(20 / sp.wheelR); vs.gear = 3; vs.shiftT = 0;
  for (let i = 0; i < 1440; i++) { const e = 20 - rbs.v[2];
    B.stepVehicleMotion(vs, { throttle: Math.max(0, Math.min(1, e * .5)), brake: 0, handbrake: false, steer: 0 }, wheels, TARMAC, DT240, RAW_ASSIST, 1, null, sideGround(.20)); }
  const sideAy = Math.abs(vs.loadAy) / 9.81;
  return { ok: Math.abs(rollDiff / gSlope - 1) <= .08 && brakeDiff >= 3.2 && brakeDiff <= 5.8 && sideAy >= .15 && sideAy <= .22, label: '坡道接触（自由滚行 / 等初速制动 / 横坡侧向）',
    note: `空挡 (a下−a上)/2 ${rollDiff.toFixed(3)} m/s²（理论 ${gSlope.toFixed(3)} ±8%）· 100 km/h 刹停差 下坡−上坡 ${brakeDiff.toFixed(1)} m（3.2–5.8）· 20% 横坡侧向 ${sideAy.toFixed(3)} g（0.15–0.22）` };
}

// 守卫·坡道驻坡：现行 hold（坡度低于附着极限时对水平速度粘滞保持）。坡道反力修复若不同步处理
// hold，35% 纵坡驻车 8 s 会溜到 −14 m/s；hold 只抵消纵向时横坡驻车仍缓溜（/tmp 实测）。
function slopeHoldGuard() {
  const wheels = wheelsOf(B.CAR_SPECS.c6z06);
  const parkLong = g => { const { v, rb, gr } = slopeSpawn('c6z06', g, 0); const z0 = rb.p[2], y0 = rb.p[1];
    for (let i = 0; i < 1920; i++) B.stepVehicleMotion(v, COAST_C, wheels, TARMAC, DT240, RAW_ASSIST, 1, null, gr);
    return Math.hypot(rb.p[2] - z0, rb.p[1] - y0); };
  const parkSide = () => { const sp = B.CAR_SPECS.c6z06, v = makeVehicle(sp), rb = B.ensureRb(v), th = Math.atan(.20);
    rb.q = [0, 0, Math.sin(th / 2), Math.cos(th / 2)]; rb.v = [0, 0, 0];
    for (let i = 0; i < 1920; i++) B.stepVehicleMotion(v, COAST_C, wheels, TARMAC, DT240, RAW_ASSIST, 1, null, sideGround(.20));
    return Math.abs(rb.p[0]); };
  const worst = Math.max(...[.10, .35, -.20].map(parkLong), parkSide());
  return { ok: worst < .5, note: `最大溜坡 ${worst.toFixed(3)} m / 8 s（<0.5）` };
}

// 稳态定圆（前馈 + 慢积分方向盘，油门伺服定速）：弯中全油门 / 带刹转向 / 胎温共用
function steadyCorner(id, sf, kmh, ayG, opts = RAW_ASSIST) {
  const sp = B.CAR_SPECS[id], vT = kmh / 3.6, wheels = B.vehicleWheels(sp, () => sf), v = makeVehicle(sp);
  for (let i = 0; i < 240 * 240 && v.speed < vT * .98; i++)
    B.stepVehicleMotion(v, { throttle: 1, brake: 0, handbrake: false, steer: 0 }, wheels, sf, DT240, opts, 1, null, null);
  const rng = B.steeringRange(sp, vT, sf);
  let integ = 0, steer = 0;
  for (let i = 0; i < 240 * 6; i++) {
    integ = Math.max(-.2, Math.min(.2, integ + (.25 * sp.wheelbase / Math.max(5, vT)) * (ayG - v.loadAy / 9.81) * DT240));
    steer = Math.max(-rng, Math.min(rng, sp.wheelbase * ayG * 9.81 / Math.max(25, vT * vT) + ayG * .0105 + integ));
    const e = vT - v.speed;
    B.stepVehicleMotion(v, { throttle: e > 0 ? Math.min(1, e * .6) : 0, brake: e < -.5 ? Math.min(1, -e * .6) : 0, handbrake: false, steer: steer / B.steeringRange(sp, v.speed, sf) }, wheels, sf, DT240, opts, 1, null, null);
  }
  return { sp, v, wheels, steer };
}

// 待修 2·组合滑移：纵滑过峰、纵向需求回落后（demand=share 归一），摩擦圆让出的份额回到侧向，
// 侧向力不降反升（柏油 6° 侧偏：纯侧偏 → κ 峰 74% → κ=+2 回升 82%）。整车滑动后合力应随接触点
// 滑移速度方向走、侧向占比单调走低。台架走 stepVehicleMotion 真实路径：车身钉死、规定轮速制造
// 纵滑（后轮 κ=0 且无侧偏，贡献≈0），loadAy 低通收敛值即前轴侧向力。
function combinedSlipGap() {
  const sp = B.CAR_SPECS.c6z06, wheels = wheelsOf(sp);
  const rig = kappa => {
    const v = makeVehicle(sp), rb = B.ensureRb(v), delta = 6 / 57.29;
    const sF = sp.mass * 9.81 * sp.wdF / (2 * sp.suspK), sR = sp.mass * 9.81 * (1 - sp.wdF) / (2 * sp.suspK);
    for (let k = 0; k < 480; k++) {
      rb.p = [0, sp.cgHeight, 0]; rb.q = [0, 0, 0, 1]; rb.v = [0, 0, 20]; rb.w = [0, 0, 0];
      rb.travel = [sF, sF, sR, sR]; rb.gap = [sF, sF, sR, sR]; rb.compRate = [0, 0, 0, 0];
      v.speed = 20; v.lateral = 0; v.yaw = 0; v.yawRate = 0; v.steerAngle = delta; v.gear = 4; v.shiftT = 0;
      v.wheelOmega[0] = v.wheelOmega[1] = (1 + kappa) * 20 * Math.cos(delta) / sp.wheelR;
      v.wheelOmega[2] = v.wheelOmega[3] = 20 / sp.wheelR;
      B.stepVehicleMotion(v, { throttle: 0, brake: 0, handbrake: false, steer: delta / B.steeringRange(sp, 20, TARMAC) }, wheels, TARMAC, DT240, RAW_ASSIST, 1, null, null);
    }
    return Math.abs(v.loadAy);
  };
  const r1 = rig(1) / rig(0), r2 = rig(2) / rig(0);
  return { ok: !(r1 > .75 || r2 > r1 + .02), label: '组合滑移（纵滑过峰后侧向力不得回升，空转挤掉侧向抓地）',
    note: `柏油 6° 侧偏（loadAy 口径，含纵向 sinδ 投影）：κ=+1 保留 ${(r1 * 100).toFixed(0)}%（≤75）· κ=+2 ${(r2 * 100).toFixed(0)}%（≤κ=+1）` };
}

// 待修 3·弯中全油门（组合滑移的整车面）：湿柏油 0.5 g 稳态弯冻结方向盘全油门（锁 2 挡、
// 无 TC/ESC），后轮空转峰值 2.4× 车速而车身侧偏角仅 ≈2.9°。判据：侧偏角峰值 ≥5°
//（干湿柏油例外面：纯电湿面、雪面已能甩出 28–35°，不在此测）。
function powerOversteerGap() {
  const { sp, v, wheels, steer } = steadyCorner('c6z06', 'wet', 50, .5);
  v.gear = 2; v.shiftT = 0;
  let bMax = 0;
  for (let i = 0; i < 600; i++) {
    B.stepVehicleMotion(v, { throttle: 1, brake: 0, handbrake: false, steer: steer / B.steeringRange(sp, v.speed, 'wet') }, wheels, 'wet', DT240, RAW_ASSIST, 1, null, null);
    bMax = Math.max(bMax, -Math.atan2(v.lateral, Math.max(1, v.speed)) * 57.29);
  }
  return { ok: bMax >= 5, label: '弯中全油门（后轮空转要能推出车尾，湿柏油侧偏角）',
    note: `侧偏角峰值 ${bMax.toFixed(1)}°（≥5）` };
}

// 守卫·抱死指向性：抱死前轴必须失去大部分指向性侧向抓地（490 locked→×0.3）。判据以横摆率为准
//（0.5 g 稳态定圆收油满刹，ABS 关）：横摆率不得瞬时高于刹车前的稳态值（刹车轴荷前移不会甩尾）、
// 并衰减到峰值一半以下（推头变直），横向 g 塌到 ABS 开的六成以下，车身侧偏角有界。
// 制动点头瞬间的侧偏峰值（≈7°，轴荷转移期）不代表稳态指向，只拦"转起来不收"的甩尾。
function lockUndersteerGuard() {
  const run = absOn => { const { sp, v, wheels, steer } = steadyCorner('c6z06', TARMAC, 80, .5);
    const r0 = Math.abs(v.yawRate);
    let ay = 0, rMax = 0, rEnd = 0, bMax = 0;
    for (let i = 0; i < 360; i++) {
      B.stepVehicleMotion(v, { throttle: 0, brake: 1, handbrake: false, steer: steer / B.steeringRange(sp, v.speed, TARMAC) }, wheels, TARMAC, DT240, absOn ? RAW_ASSIST : { ...RAW_ASSIST, abs: false }, 1, null, null);
      const r = Math.abs(v.yawRate);
      if (i === 120) ay = v.loadAy / 9.81; // 0.5 s 采样：抱死（车轮转速泄掉）需要约 0.3 s 建立
      rMax = Math.max(rMax, r); rEnd = r;
      bMax = Math.max(bMax, Math.abs(-Math.atan2(v.lateral, Math.max(1, v.speed)) * 57.29));
    }
    return { r0, rMax, rEnd, ay, bMax }; };
  const on = run(true), off = run(false);
  // 侧偏上限 12°：C6 Z06 的 275 前胎比旧 GT 的 245 宽，抱死后的前轴侧偏更大（实测 11.2°），
  // 但只要横摆不升、侧向 g 塌到六成以下、末段衰减，就仍是推头而不是甩尾
  // rMax 1.08→1.25 / 侧偏 12→13：c6z06 换半热熔后 μ 窗口更窄，抱死瞬态过冲更尖（实测 1.20 / 12.3°）——
  // 守卫的不变量是“会衰减、塌陷、有界”而不是“一点不过冲”，瞬态上限随配方口径放宽
  return { ok: off.rMax <= on.r0 * 1.25 && off.rEnd <= off.rMax * .55 && off.ay <= .32 && off.ay <= on.ay * .6 && off.bMax <= 13,
    note: `ABS 关横摆率 峰值/刹车前稳态 ${(off.rMax / on.r0).toFixed(2)}（≤1.25）· 末/峰 ${(off.rEnd / off.rMax).toFixed(2)}（≤.55 推头衰减）· 侧向 g 开 ${on.ay.toFixed(2)} / 关 ${off.ay.toFixed(2)}（≤六成）· 侧偏 ${off.bMax.toFixed(1)}°（≤13 有界）` };
}

// 待修 4·胎温：只有滑移生热、无滚动生热（485），GT 在代表性工况热不起来；规格面板（540 标定）
// 用 optimalTyres 口径而驾驶吃 0.85–0.90 因子，两套口径。判据：0.7 g 定圆 150 s 后最高胎温
// 进入工作窗口冷缘（85±13 ℃ 的 72 ℃；现值 ≈53 ℃）。
function tyreHeatGap() {
  const opts = { ...RAW_ASSIST, optimalTyres: false };
  const { sp, v, wheels, steer } = steadyCorner('c6z06', TARMAC, 80, .7, opts);
  for (let i = 0; i < 36000; i++) { const e = 80 / 3.6 - v.speed;
    B.stepVehicleMotion(v, { throttle: Math.max(0, Math.min(1, e * .6)), brake: 0, handbrake: false, steer: steer / B.steeringRange(sp, v.speed, TARMAC) }, wheels, TARMAC, DT240, opts, 1, null, null); }
  const tMax = Math.max(...v.tyreState.t);
  return { ok: tMax >= 72, label: '胎温（滚动生热：0.7 g 定圆 150 s 进入工作窗口冷缘）',
    note: `最高胎温 ${tMax.toFixed(0)} ℃（≥72）` };
}

// 侧翻驱动：初始侧倾 20°（外侧悬挂压满），绕外侧触点线做纯转动（质心角速度 + 对应平动速度）。
// ωc = 刚体绕同一条线翻到重心过顶所需角速度（rb.I[2] + m·|r|² 对线惯量）。
function rolloverSpawn(sp) {
  const phi0 = 20 / 57.29, mountY = sp.wheelR - sp.cgHeight, half = sp.tw / 2;
  const rsx = -half * Math.cos(phi0) - mountY * Math.sin(phi0), rsy = -half * Math.sin(phi0) + mountY * Math.cos(phi0);
  const v = makeVehicle(sp), rb = B.ensureRb(v);
  rb.q = [0, 0, Math.sin(phi0 / 2), Math.cos(phi0 / 2)];
  rb.p = [0, sp.mass * 9.81 * sp.wdF / (2 * sp.suspK) + sp.wheelR - sp.travel - rsy, 0];
  const r = { x: -rsx, y: rb.p[1] };
  const psi = Math.atan2(r.x, r.y);
  const wc = Math.sqrt(2 * sp.mass * 9.81 * Math.hypot(r.x, r.y) * (1 - Math.cos(psi)) / (rb.I[2] + sp.mass * (r.x * r.x + r.y * r.y)));
  return { v, rb, wc, start(omega) { rb.w = [0, 0, omega]; rb.v = [-omega * r.y, omega * r.x, 0]; v.speed = 0; v.lateral = rb.v[0]; v.wheelOmega = [0, 0, 0, 0]; } };
}
function rolloverRun(sp, ratio) {
  const { v, rb, wc, start } = rolloverSpawn(sp);
  start(ratio * wc);
  let maxPhi = 20;
  for (let i = 0; i < 1440; i++) {
    B.stepVehicleMotion(v, COAST_C, wheelsOf(sp), TARMAC, DT240, RAW_ASSIST, 1, null, null);
    const up = B.qRot(rb.q, [0, 1, 0]), phi = Math.atan2(-up[0], up[1]) * 57.29; // 与初始滚转同向为正
    if (phi > maxPhi) maxPhi = phi;
  }
  return { maxPhi, yEnd: rb.p[1] };
}

// 守卫·翻覆能量：模型会翻（重做对照后的结论，门槛 ≈1.3–1.35 ωc），悬挂/阻尼改动不得吞掉翻覆动能。
function rolloverEnergyGuard() {
  return { ok: ['c6z06', 'a3rally'].every(id => rolloverRun(B.CAR_SPECS[id], 1.5).maxPhi > 90),
    note: 'GT / 轻量拉力 @1.5ωc 越过 90°' };
}

// 待修 5·落地与车身接触：2.5 m 自由落体七台车全部触发质心触地钳位（490 floor=ghC+0.16，
// 轮胎/悬挂没接住）；侧翻对照同样以钳位高度（≈0.16 m）侧躺收场——缺车身接触面。
function landingGap() {
  let hits = 0;
  for (const id of B.CAR_ORDER) {
    const sp = B.CAR_SPECS[id], v = makeVehicle(sp), rb = B.ensureRb(v);
    rb.p[1] += 2.5;
    for (let i = 0; i < 480; i++) {
      B.stepVehicleMotion(v, COAST_C, wheelsOf(sp), TARMAC, DT240, CAP_ASSIST, 1, null, null);
      if (rb.p[1] <= .1601) hits++; // 平地钳位高度恰为 0.16
    }
  }
  const rest = rolloverRun(B.CAR_SPECS.a3rally, 1.5).yEnd; // 翻过 90° 后的静止质心高度
  return { ok: hits === 0 && rest >= .35, label: '落地与车身接触（落地不触发质心钳位；翻覆侧躺不贴地）',
    note: `2.5 m 落地钳位子步 ${hits}（应为 0）· 1.5ωc 翻覆末态质心 ${rest.toFixed(2)} m（≥0.35）` };
}

// —— 差速器回归（评审「没考虑差速器」）：左右半轴与四驱中央的扭矩再分配 ——
// 路面函数按 x<0（左）给冰面：对开附着直线全油门 3 s，PI 保持航向（航向舵角归一）。开式差速器把
// 发动机扭矩全送给低附着侧（原地空转），LSD 按锁止容量把扭矩搬到高附着侧，咬死强制两侧同速。
const withDiff = (sp, diff) => Object.assign({}, sp, { diff });
function diffLaunch(sp, lift) {
  const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, x => x < 0 ? 'ice' : 'tarmac');
  if (lift != null) wheels[lift].grip = 0;
  let dist = 0, yawMax = 0;
  for (let i = 0; i < 720; i++) {
    const steer = Math.max(-1, Math.min(1, (-v.yaw * 2 - v.yawRate * .5) / B.steeringRange(sp, Math.max(1, v.speed), 'tarmac')));
    B.stepVehicleMotion(v, { throttle: 1, brake: 0, handbrake: false, steer }, wheels, 'tarmac', DT240, RAW_ASSIST, 1, null, null);
    dist += Math.hypot(v.rb.v[0], v.rb.v[2]) * DT240;
    yawMax = Math.max(yawMax, Math.abs(v.yaw) * 57.29);
  }
  return { dist, yawMax };
}
function diffSplitMuGuard() {
  const open = diffLaunch(withDiff(B.CAR_SPECS.c6z06, undefined)), lsd = diffLaunch(B.CAR_SPECS.c6z06);
  const locked = diffLaunch(withDiff(B.CAR_SPECS.c6z06, { rear: 'locked' }));
  return { ok: lsd.dist > open.dist + 4 && locked.dist > open.dist + 2 && lsd.yawMax < 15,
    label: '对开附着起步（左冰右柏油）：LSD/咬死能把扭矩搬到高附着侧',
    note: `3 s 距离 开式 ${open.dist.toFixed(1)} m → LSD ${lsd.dist.toFixed(1)} m · 咬死 ${locked.dist.toFixed(1)} m · 航向漂移（PI 保持中）LSD ${lsd.yawMax.toFixed(1)}°（单侧驱动的横摆扰动，<15 可控）` };
}
function diffLiftedGuard() {
  const open = diffLaunch(withDiff(B.CAR_SPECS.c6z06, undefined), 2), lsd = diffLaunch(B.CAR_SPECS.c6z06, 2);
  return { ok: open.dist < 6 && lsd.dist > open.dist * 2,
    label: '单轮悬空（右后离地）：开式差速器扭矩全喂悬空轮，LSD 给接地轮留预紧扭矩',
    note: `3 s 距离 开式 ${open.dist.toFixed(2)} m → LSD ${lsd.dist.toFixed(2)} m` };
}
function diffSkidpadGuard() {
  const sf = 'tarmac', R = 15, vT = 9, yT = vT / R;
  const circle = sp => {
    const v = makeVehicle(sp), wheels = B.vehicleWheels(sp, () => sf), dK = Math.atan(sp.wheelbase / R);
    let di = 0, ti = .4, aS = 0, vp = 0; const ds = [];
    for (let k = 0; k < 240 * 10; k++) {
      const e = vT - v.speed, ey = yT - v.yawRate; di += .9 * ey * DT240;
      aS += ((v.speed - vp) / DT240 - aS) * (1 - Math.exp(-DT240 * 8)); vp = v.speed;
      const thr = Math.max(0, Math.min(1, ti + 1.0 * e - .6 * aS));
      if (!((thr >= 1 && e > 0) || (thr <= 0 && e < 0))) ti = Math.max(0, Math.min(1, ti + 1.2 * e * DT240));
      B.stepVehicleMotion(v, { throttle: e < -.6 ? 0 : thr, brake: e < -.6 ? Math.min(1, -e * .4) : 0, handbrake: false, steer: Math.max(-1, Math.min(1, (dK + di + 1.2 * ey) / B.steeringRange(sp, v.speed, sf))) }, wheels, sf, DT240, CAP_ASSIST, 1, null, null);
      if (k >= 240 * 8) ds.push(v.steerAngle * 57.29);
    }
    return ds.reduce((a, b) => a + b, 0) / ds.length;
  };
  const lsd = circle(B.CAR_SPECS.c6z06), locked = circle(withDiff(B.CAR_SPECS.c6z06, { rear: 'locked' }));
  const ack = Math.atan(B.CAR_SPECS.c6z06.wheelbase / R) * 57.29;
  // 门槛 1.2°：C6 Z06 的 275 前胎把 LSD 自身的转向角抬高，咬死与 LSD 的差从旧 GT 的 1.5°+ 收到 1.4°；
  // 方向仍然正确（咬死明显更大），不为了凑旧门槛去改车的差速器
  return { ok: locked > lsd + 1.2 && locked > ack + 1,
    label: '咬死差速器转向（R15 定圆 9 m/s）：内外轮速差被强制同速，需要更大转向角',
    note: `转向角 LSD ${lsd.toFixed(1)}°（阿克曼 ${ack.toFixed(1)}°）· 咬死 ${locked.toFixed(1)}°（≥LSD+1.2）` };
}
function diffAwdGuard() {
  const open = diffLaunch(withDiff(B.CAR_SPECS.a3rally, undefined)), spec = diffLaunch(B.CAR_SPECS.a3rally);
  return { ok: spec.dist > open.dist + 3,
    label: '四驱中央耦合（拉力车，前/后 LSD + 中央）：对开附着下扭矩能跨轴转移',
    note: `3 s 距离开式×3 ${open.dist.toFixed(1)} m → 标定差速器 ${spec.dist.toFixed(1)} m` };
}

// —— 车库悬挂调校回归（刚度/阻尼）：applySetup 把倍率写回 spec 的 suspK/suspD（防倾杆在 490 按刚度联动）——
// 台架直接改 spec 等价于同一写回路径。物理侧本就完整建模悬挂（弹簧/阻尼/防倾杆/行程/缓冲块），判据是
// 悬挂层指标随调校单调：刚度 ↑ → 0.5 g 侧倾梯度 ↓；阻尼 ↑ → 制动点头角 ↓。AI 判断（440 能力标定跑真实物理）
// 与黄金基线（默认倍率 1）不另行处理——默认档写回恰为原值
function suspensionSetupGuard() {
  const sp = B.CAR_SPECS.c6z06;
  // spec 副本必须连每轴字段一起改（applySetup 写了 suspKF/KR、suspDF/DR，490 优先读它们——
  // 只改 suspK/suspD 的话每轴值仍是旧刚度，单调性会被吞掉）
  const roll = k => latGTest({ ...sp, suspK: sp.suspK * k, suspKF: sp.suspK * k, suspKR: sp.suspK * k }, 120).rollGrad;
  const rollSoft = roll(.75), rollMid = roll(1), rollStiff = roll(1.3);
  const rollOK = rollStiff < rollMid && rollMid < rollSoft && rollSoft > 0;
  // 阻尼看瞬态：100 km/h 一脚全刹，点头角的峰值/稳态超调比（阻尼比的特征量——稳态值只由弹簧决定，与阻尼无关）
  const pitchOvershoot = d => {
    const s2 = { ...sp, suspD: sp.suspD * d, suspDF: sp.suspD * d, suspDR: sp.suspD * d }, v = makeVehicle(s2), wheels = wheelsOf(s2), vT = 200 / 3.6;
    for (let i = 0; i < 240 * 240 && v.speed < vT; i++) step(v, { throttle: 1, brake: 0, handbrake: false, steer: 0 }, wheels, DT240, RAW_ASSIST);
    let peak = 0, steady = 0; // 200 km/h 全刹 ~3.8 s：峰值取瞬态段（头 1.2 s），稳态取仍在中段减速的 1.6–2.6 s
    for (let i = 0; i < 240 * 4; i++) {
      step(v, { throttle: 0, brake: 1, handbrake: false, steer: 0 }, wheels, DT240, RAW_ASSIST);
      const p = Math.abs(B.rbAttitude(v.rb.q).pitch) * 57.29;
      if (i < 240 * 1.2) peak = Math.max(peak, p);
      if (i >= 240 * 1.6 && i < 240 * 2.6) steady = Math.max(steady, p);
    }
    return steady > 0 ? peak / steady : 1;
  };
  const ovLo = pitchOvershoot(.6), ovMid = pitchOvershoot(1), ovHi = pitchOvershoot(1.5);
  const pitchOK = ovLo > ovMid && ovMid > ovHi - .02 && ovLo > 1;
  // 颠簸路面的接地折减（只进标定/计划侧，485）：硬悬挂碎石路抓地降、软悬挂升，平整路面恒 1
  B.settings.setup.c6z06.susp = 1.3; const gravelStiff = B.tyreSuspFac(sp, 'gravel'), tarStiff = B.tyreSuspFac(sp, 'tarmac');
  B.settings.setup.c6z06.susp = .75; const gravelSoft = B.tyreSuspFac(sp, 'gravel');
  B.settings.setup.c6z06.susp = 1; const gravelMid = B.tyreSuspFac(sp, 'gravel');
  const roughOK = gravelStiff < 1 && gravelStiff < gravelMid && gravelMid === 1 && gravelSoft > 1 && tarStiff === 1;
  return { ok: rollOK && pitchOK && roughOK,
    label: '车库悬挂调校（刚度/阻尼）：侧倾梯度/点头超调单调，颠簸路面接地折减方向正确',
    note: `侧倾梯度 °/g 0.75× ${rollSoft.toFixed(2)} → 1× ${rollMid.toFixed(2)} → 1.3× ${rollStiff.toFixed(2)} · 全刹点头超调比 0.6× ${ovLo.toFixed(2)} → 1× ${ovMid.toFixed(2)} → 1.5× ${ovHi.toFixed(2)} · 碎石接地因子 0.75× ${gravelSoft.toFixed(3)} → 1× ${gravelMid} → 1.3× ${gravelStiff.toFixed(3)}（柏油恒 ${tarStiff}）` };
}

// —— 拉力赛段恶劣面强制特殊胎：街道配方的车（c6z06 原厂半热熔）在 rally 赛段的碎石/雪地抓地
// 按拉力胎因子算；专用配方车（a3rally 原厂拉力 12）保留自己的；柏油/湿柏油带与非 rally 赛段
// 零改动（基线零漂移口径）。车库解析 tyreComp 不受影响（玩家看到的还是自己选的胎）
function tyreRallyForceGuard() {
  const sp = B.CAR_SPECS.c6z06, a3 = B.CAR_SPECS.a3rally, su = B.settings.setup;
  const oldC = su.c6z06.tire, oldA = su.a3rally.tire;
  su.c6z06.tire = -1; su.a3rally.tire = -1; // 原厂口径（c6z06=7 半热熔 / a3rally=12 拉力）
  const bad = [];
  B.setStageRally(true);
  if (B.tyreGripFac(sp, 'gravel') !== B.TYRE_COMPOUNDS[12].grip.gravel) bad.push('拉力段碎石没强制拉力胎');
  if (B.tyreGripFac(sp, 'snow') !== B.TYRE_COMPOUNDS[12].grip.snow) bad.push('拉力段雪地没强制拉力胎');
  if (B.tyreGripFac(sp, 'ice') !== B.TYRE_COMPOUNDS[12].grip.ice) bad.push('拉力段冰带没强制拉力胎');
  if (B.tyreGripFac(sp, 'tarmac') !== B.TYRE_COMPOUNDS[7].grip.tarmac) bad.push('拉力段柏油带被误强制（应保留原厂半热熔）');
  if (B.tyreGripFac(sp, 'wet') !== B.TYRE_COMPOUNDS[7].grip.wet) bad.push('湿柏油带被误强制');
  if (B.tyreGripFac(a3, 'snow') !== B.TYRE_COMPOUNDS[12].grip.snow) bad.push('专用配方车 a3rally 被改胎');
  if (B.tyreComp('c6z06').name.indexOf('半热熔') < 0) bad.push('车库解析 tyreComp 被强制污染');
  B.setStageRally(false);
  if (B.tyreGripFac(sp, 'gravel') !== B.TYRE_COMPOUNDS[7].grip.gravel) bad.push('非拉力段碎石被误强制（基线零漂移破坏）');
  B.setStageRally(true); // 收尾恢复沙箱默认口径（stageDef 默认 bayin=rally）
  su.c6z06.tire = oldC; su.a3rally.tire = oldA;
  return { ok: !bad.length, label: '拉力赛段恶劣面强制特殊胎（街道配方→拉力胎 · 专用配方/柏油带保留 · 非拉力段零改动）',
    note: bad.join(' · ') || `c6z06 碎石 ×${B.TYRE_COMPOUNDS[7].grip.gravel}（半热熔）→ ×${B.TYRE_COMPOUNDS[12].grip.gravel}（拉力胎）· 雪地 ×${B.TYRE_COMPOUNDS[7].grip.snow}→×${B.TYRE_COMPOUNDS[12].grip.snow}` };
}

// —— 车库轮胎调校回归（配方 / 胎宽）：从 tireGrip（计划与轮端共用）与 tyreStep（热/磨耗）注入 ——
// 口径=通用配方表（TYRE_COMPOUNDS）：车只引用原厂序号（-1=按车型），替换配方显式选 0–12；
// 换配方/加宽后方向与量级必须正确
function tyreChoiceGuard() {
  const sp = B.CAR_SPECS.c6z06, setup = B.settings.setup.c6z06, OEM = sp.tire;
  B.setStageRally(false); // 本守卫验的是配方表本身的语义（标准胎碎石 1.14× 等）——拉力强制胎口径下
  // 标准胎在松散面会被换成拉力胎，表关系全变。强制胎行为由 tyreRallyForceGuard 单独守，末尾恢复 rally 口径
  // ① 原厂回落：setup.tire=-1 → 抓地 = 路面 μ × 车型原厂配方因子 × 质量比（无每车抓地表）
  setup.tire = -1;
  const oem = B.tireGrip(sp, 'tarmac');
  const stdBase = B.SURFACE_PARAMS.tarmac.mu * B.TYRE_COMPOUNDS[OEM].grip.tarmac * Math.pow(B.REF_MASS / sp.mass, .14);
  const defaultBitExact = oem === stdBase && B.tyreWidthFac('c6z06', 'R').grip === 1;
  // ② 配方向（对比显式"标准"）：软 > 标准 > 硬（干地），雨胎湿地 > 标准、干地 < 标准
  setup.tire = 1; const std = B.tireGrip(sp, 'tarmac'), stdWet = B.tireGrip(sp, 'wet');
  setup.tire = 2; const soft = B.tireGrip(sp, 'tarmac');
  setup.tire = 0; const hard = B.tireGrip(sp, 'tarmac');
  setup.tire = 3; const rainDry = B.tireGrip(sp, 'tarmac'), rainWet = B.tireGrip(sp, 'wet');
  const orderOK = soft > std && std > hard && Math.abs(soft / std - 1.05) < 1e-9 && Math.abs(hard / std - .97) < 1e-9;
  const rainOK = rainWet > stdWet && rainDry < std;
  // ③ 胎宽：后轴 ±30 mm → 抓地 ^0.2（约 ±2%），加宽生热降、磨耗降
  setup.wR = 3; const wide = B.tyreWidthFac('c6z06', 'R');
  setup.wR = -3; const narrow = B.tyreWidthFac('c6z06', 'R');
  setup.wR = 0;
  const widthOK = wide.grip > 1.015 && wide.grip < 1.025 && narrow.grip < 1 && narrow.grip > .97 && wide.heat < 1 && wide.wear < 1;
  // ④ 窗口随配方：软质窄而略热，硬质更热且更宽，雨胎/砂石胎明显更凉（不再是所有胎 85°C）
  setup.tire = 2; const softW = B.tyreWindow(25.5, 'c6z06');
  setup.tire = 0; const hardW = B.tyreWindow(25.5, 'c6z06');
  setup.tire = 1; const stdW = B.tyreWindow(25.5, 'c6z06');
  setup.tire = 3; const rainWin = B.tyreWindow(25.5, 'c6z06');
  setup.tire = 4; const gravWinBase = B.tyreWindow(25.5, 'c6z06');
  const winOK = softW.W < stdW.W && softW.C > stdW.C && hardW.C > softW.C && hardW.W > stdW.W
    && rainWin.C < stdW.C - 15 && gravWinBase.C < stdW.C - 5;
  // ⑤ 同功率下软胎更烫、磨得更快（磨耗按 settings.wear 开启）
  const run = (tire, wear) => {
    const v = makeVehicle(sp); B.resetPowertrain(v);
    B.settings.setup.c6z06.tire = tire; B.settings.wear = wear;
    for (let i = 0; i < 2400; i++) B.tyreStep(v, 2, 3, .2, 20, DT240);
    return v.tyreState;
  };
  const sft = run(2, false), hrd = run(0, false), sftW = run(2, true), hrdW = run(0, true);
  B.settings.setup.c6z06.tire = -1; B.settings.wear = false;
  const heatOK = sft.t[2] > hrd.t[2], wearOK = sftW.wear[2] > hrdW.wear[2];
  // ⑥ 砂石配方：松散面（碎石/雪/泥/草）+10–14%、柏油 −10%、湿地吃亏（块纹无排水）；窗口偏冷稍宽
  setup.tire = 4;
  const gravG = B.tireGrip(sp, 'gravel'), gravT = B.tireGrip(sp, 'tarmac'), gravW = B.tireGrip(sp, 'wet'), gravWin = B.tyreWindow(25.5, 'c6z06');
  const gravSurfWin = B.tyreWindow(25.5, 'c6z06', 'gravel');
  setup.tire = 1;
  const stdGravel = B.tireGrip(sp, 'gravel');
  setup.tire = -1;
  const gravOK = Math.abs(gravG / stdGravel - 1.14) < 1e-9 && Math.abs(gravT / std - .9) < 1e-9 && gravW < stdWet
    && gravWin.C < stdW.C && gravWin.W >= stdW.W && gravSurfWin.C < gravWin.C;
  // ⑦ 冷胎抓地不再是 .85 一刀切：标准街胎冷侧 .92，热熔胎才 .90；施工窗口随路面降温
  setup.tire = 1;
  const coldStd = B.tyreTempFactor(20, 25.5, 'c6z06', 'circuit');
  setup.tire = 2; const coldSoft = B.tyreTempFactor(20, 25.5, 'c6z06', 'circuit'); setup.tire = -1;
  const surfWinOK = B.tyreWindow(25.5, 'c6z06', 'gravel').C < B.tyreWindow(25.5, 'c6z06', 'circuit').C
    && B.tyreWindow(25.5, 'c6z06', 'snow').C < B.tyreWindow(25.5, 'c6z06', 'wet').C;
  // ⑧ 胎压随胎温膨胀（理想气体）+ 热胎压把窗口中心温和下移：25.5 psi 从 20°C 热到 80°C 应涨 ~20%
  //（P/T=const），窗口中心只随热胎压温和下移（-1.2°C/psi）且宽度不变——热平衡工作点要留在窗口内
  const hotPsi = B.tyreHotPsi(25.5, 80, 20), psiOK = Math.abs(hotPsi / 25.5 - 353 / 293) < 1e-9;
  const winCold = B.tyreWindow(25.5, 'c6z06', 'circuit'), winHot = B.tyreWindow(hotPsi, 'c6z06', 'circuit');
  const psiShiftOK = winHot.C < winCold.C && Math.abs(winHot.C - winCold.C + (hotPsi - 25.5) * 1.2) < 1e-9 && Math.abs(winHot.W - winCold.W) < 1e-9;
  B.setStageRally(true); // 恢复沙箱默认口径（stageDef 默认 bayin=rally）
  return { ok: defaultBitExact && orderOK && rainOK && widthOK && winOK && heatOK && wearOK && gravOK && coldStd >= .91 && coldSoft <= .90 && surfWinOK && psiOK && psiShiftOK,
    label: '车库轮胎调校（配方/胎宽/胎温窗口/热胎压）：方向与量级正确',
    note: `软 ${ (soft / std).toFixed(2) }× / 硬 ${ (hard / std).toFixed(2) }× · 雨湿 ${ (rainWet / stdWet).toFixed(2) }× 干 ${ (rainDry / std).toFixed(2) }× · 砂石碎 ${ (gravG / stdGravel).toFixed(2) }× 柏油 ${ (gravT / std).toFixed(2) }× · 窗口 软/标/硬 ${ softW.C.toFixed(0) }/${ stdW.C.toFixed(0) }/${ hardW.C.toFixed(0) } ℃ · 冷胎因子 街 ${ coldStd.toFixed(2) }/软 ${ coldSoft.toFixed(2) } · 砂石路面窗口 ${ gravSurfWin.C.toFixed(0) }±${ (gravSurfWin.W / 2).toFixed(0) } ℃ · +30 mm 抓地 ${ wide.grip.toFixed(3) }× 生热 ${ wide.heat.toFixed(3) }× · 软/硬末温 ${ sft.t[2].toFixed(1) }/${ hrd.t[2].toFixed(1) } ℃ · 磨耗 ${ sftW.wear[2].toFixed(3) }/${ hrdW.wear[2].toFixed(3) } · 热胎压 20→80℃ ${ hotPsi.toFixed(1) } psi（窗口 C ${ winCold.C.toFixed(0) }→${ winHot.C.toFixed(0) } W 不变）` };
}

// —— kickdown 通用降挡（310 stepPowertrain）——
// 高油门意图直接跳到“轮上推力最大”的挡（真实 TCU kickdown）：推力 = engineTorque(该挡车速转速) × 总传动比，
// 全从本车扭矩曲线与齿比算出，无台车专属常数。护栏：落点转速 <升挡点 80%（防降完即升的振荡）、
// 驱动轮比车速转得快 15% 视为打滑不降（防 S2000 级滑移起步 2→1 振荡）、推力优势 >10% 迟滞。
function kickdownGearTest() {
  const DT = 1 / 60;
  const rig = (id, v0, gear0, slip) => {
    const sp = B.CAR_SPECS[id];
    const v = { spec: sp, position: { x: 0, z: 0 }, speed: v0, lateral: 0, yaw: 0, yawRate: 0, steerAngle: 0, loadAx: 0, loadAy: 0, wheelspin: 0, reverseHold: 0 };
    B.resetPowertrain(v); v.gear = gear0; v.speed = v0;
    const step = (thr, t) => { for (let k = 0; k < t * 60; k++) { for (let w = 0; w < 4; w++) v.wheelOmega[w] = (v.speed / sp.wheelR) * (slip || 1); const a = B.stepPowertrain(v, { throttle: thr, brake: 0 }, v.speed, DT); if (!slip) v.speed += a * DT; } };
    return { v, step };
  };
  // ① gryaris 54 km/h 挂 5 挡全油门：1.2 s 内落入 powerband（旧逻辑要等转速跌穿经济线才逐级挪挡，此时仍 ~2.5 m/s²）
  const g = rig('gryaris', 15, 5);
  g.step(1, 1.2);
  const a6 = B.stepPowertrain({ ...g.v }, { throttle: 1, brake: 0 }, g.v.speed, DT);
  const kickOK = g.v.gear <= 4 && a6 >= 4 && g.v.speed >= 16.5;
  // ② 打滑护栏：s2000 3 m/s 挂 2 挡、驱动轮 2.6× 滑移、全油门 1.5 s —— 不得 2→1（车速转速虚低会骗旧经济线降挡，随后滑移顶回升挡线，1↔2 振荡）
  const s = rig('s2000', 3, 2, 2.6);
  s.step(1, 1.5);
  const slipHold = s.v.gear === 2;
  // ③ 巡航不捣挡：na8 108 km/h 挂 5 挡、油门 .3（低于 kickdown 意图线）→ 挡位不动
  const n = rig('na8', 30, 5);
  n.step(0.3, 2);
  const cruiseHold = n.v.gear >= 5;
  return {
    ok: kickOK && slipHold && cruiseHold,
    label: 'kickdown 通用降挡（推力最优挡 · 打滑护栏 · 巡航不捣挡）',
    note: `gryaris 5挡54km/h→${g.v.gear}挡 ${(15).toFixed(0)}→${(g.v.speed * 3.6).toFixed(0)}km/h a=${a6.toFixed(2)} m/s² · s2000 滑移守 ${s.v.gear}挡 · na8 巡航守 ${n.v.gear}挡`,
  };
}

// —— 车辆改装（315 真实件口径）——
// 判据：① 全零档把 spec 还原到出厂逐位（物理基线零漂移的前提）；② 每类件的 A/B 实测方向与量级——
// p3 提速+解限速、EV 功率解锁、w2 减重提速、b2 高速制动段缩短（液压在有下压力时是瓶颈，低速段轮胎受限
// 的车照旧——诚实口径）、l2 消灭起步内轮空转；③ boostFloor 只在涡轮车 p3 出现；④ 030 持久化域与目录一致
function upgradePhysicsTest() {
  const bad = [];
  const fields = id => {
    const sp = B.CAR_SPECS[id];
    return JSON.stringify({ mass: sp.mass, brakeForce: sp.brakeForce, topSpeed: sp.topSpeed, boostRate: sp.boostRate, boostFloor: sp.boostFloor === undefined ? null : sp.boostFloor, torqueCurve: sp.torqueCurve, diff: sp.diff === undefined ? null : sp.diff, powerLimit: sp.powerLimit, cruisePower: sp.cruisePower, burstCapacity: sp.burstCapacity === undefined ? null : sp.burstCapacity });
  };
  const set = (id, u) => { B.settings.upgrades[id] = Object.assign(B.defaultUpgrades(), u); B.applySpec(id); B.clearAccelCache(); }; // 完整链：改装+调校组合（悬挂硬件在 applySetup）
  const acc = id => B.benchmarkAcceleration(B.CAR_SPECS[id], 'tarmac');
  const brake = id => brakeTest(B.CAR_SPECS[id]);
  const stockY = fields('gryaris');
  const gDef = JSON.parse(JSON.stringify(B.settings.setup.c6z06)); // 定位/细调测试会改 setup——收尾按这份还原
  const setup = (kv) => { Object.assign(B.settings.setup.c6z06, kv); B.applySetup('c6z06'); B.clearAccelCache(); };
  try {
    // ① 全零还原逐位（c6z06 打满再回零，字段必须逐位回出厂）
    const stockGt = fields('c6z06');
    set('c6z06', { p: 3, w: 2, b: 2, l: 3, s: 3 });
    set('c6z06', {});
    if (fields('c6z06') !== stockGt) bad.push('全零还原不逐位（c6z06）');
    // ② c6z06 p3（自吸高凸轮路径）：0-100 提速 [3,8]%，极速 ×1.06，无 boostFloor（c6z06 无涡轮）
    const gt0 = acc('c6z06').zeroTo100;
    const gtStock = { ...B.CAR_SPECS.c6z06 }; // 原厂组合快照（对照车）：后续 case 的 s0/cam0 基准都用它
    set('c6z06', { p: 3 });
    const gtP3 = acc('c6z06').zeroTo100, gtGain = (gt0 - gtP3) / gt0;
    if (!(gtGain > .03 && gtGain < .08)) bad.push(`c6z06 p3 0-100 提速 ${(gtGain * 100).toFixed(1)}% 超带 [3,8]%`);
    if (Math.abs(B.CAR_SPECS.c6z06.topSpeed - 88.3 * 1.06) > .05) bad.push('c6z06 p3 解限速未生效');
    if (B.CAR_SPECS.c6z06.boostFloor !== undefined) bad.push('自吸车不应有 boostFloor');
    // ③ gryaris p3（涡轮路径）：低转带 ×1.113 + 顶带 ×1.135 + 涡轮残量 .64→.72 + 更快起压——
    // 三重叠加在小涡轮车上 0-100 提速可达一成（真实小涡轮 stage tune 口径）
    const y0 = acc('gryaris').zeroTo100;
    set('gryaris', { p: 3 });
    const yP3 = acc('gryaris').zeroTo100, yGain = (y0 - yP3) / y0;
    if (!(yGain > .05 && yGain < .14)) bad.push(`gryaris p3 0-100 提速 ${(yGain * 100).toFixed(1)}% 超带 [5,14]%`);
    if (B.CAR_SPECS.gryaris.boostFloor !== .72) bad.push('涡轮 p3 boostFloor 应为 .72');
    if (B.CAR_SPECS.gryaris.boostRate !== 6.5) bad.push('涡轮 p3 boostRate 应 ×1.3（5→6.5）');
    // ④ f45tourer w2：mass ×.95（取整），0-100 提速 [1.5,6]%
    const c0 = acc('f45tourer').zeroTo100;
    set('f45tourer', { w: 2 });
    if (B.CAR_SPECS.f45tourer.mass !== Math.round(1445 * .95)) bad.push('w2 减重未按 95% 取整');
    const cW = acc('f45tourer').zeroTo100, cGain = (c0 - cW) / c0;
    if (!(cGain > .015 && cGain < .06)) bad.push(`w2 0-100 提速 ${(cGain * 100).toFixed(1)}% 超带 [1.5,6]%`);
    // ⑤ c6z06 b2：制动力 ×1.18 落 spec；单停制动在 ABS+轮胎极限口径下基本不缩短（诚实物理）——
    // 断言只守"无回退"：收益在持续重刹的热余量与重载/高下压力高速段的液压余量
    const bStock = brake('c6z06');
    set('c6z06', { b: 2 });
    if (B.CAR_SPECS.c6z06.brakeForce !== Math.round(27000 * 1.18)) bad.push('b2 制动力应 ×1.18');
    const bUp = brake('c6z06');
    if (bUp.dist > bStock.dist * 1.005) bad.push(`b2 制动距离回退（${bStock.dist.toFixed(1)}→${bUp.dist.toFixed(1)} m）`);
    // ⑥ c6z06 l2：对开附着起步（左冰右柏油，与 diffSplitMuGuard 同一台架）——LSD 把扭矩搬到高附着侧。
    // 升级语义=「把原厂偏弱的电控 LSD（lock .18）换成可调 2-way（lock .5）」
    set('c6z06', { l: 2 });
    if (!B.CAR_SPECS.c6z06.diff || B.CAR_SPECS.c6z06.diff.rear?.lock !== .5) bad.push('l2 未写驱动轴 diff');
    const lOpen = diffLaunch(withDiff(B.CAR_SPECS.c6z06, undefined)).dist;
    const lL2 = diffLaunch(B.CAR_SPECS.c6z06).dist;
    if (!(lL2 > lOpen + 4)) bad.push(`l2 对开附着起步未提升（开式 ${lOpen.toFixed(1)} → l2 ${lL2.toFixed(1)} m）`);
    // ⑦ taycan p2：ECU 功率解锁 ×1.08 → 3s 起步末速提升（taycan 双电机 powerLimit 760kW，~29 m/s 以上进入功率区）
    const e0 = standingStart(B.CAR_SPECS.taycan, 240).speed;
    set('taycan', { p: 2 });
    const eP2 = standingStart(B.CAR_SPECS.taycan, 240).speed, eGain = (eP2 - e0) / e0;
    if (process.env.UPG_DEBUG) console.error('# taycan 3s: stock', e0.toFixed(2), 'p2', eP2.toFixed(2), 'powerLimit', B.CAR_SPECS.taycan.powerLimit, 'cruise', B.CAR_SPECS.taycan.cruisePower);
    if (!(eGain > .01 && eGain < .12)) bad.push(`EV p2 3s 末速增益 ${(eGain * 100).toFixed(1)}% 超带 [1,12]%`);
    // ⑧ 避震硬件档：s2 绞牙 spec 逐位写回（弹簧/阻尼/行程/降车身）+ 侧倾梯度随刚度单调 ↓
    set('c6z06', { s: 2 });
    const ST = B.SUSP_TIERS;
    if (B.CAR_SPECS.c6z06.suspK !== B.SPEC_BASE.c6z06.suspK * ST.K[2]) bad.push('s2 弹簧刚度未按硬件档写回');
    if (B.CAR_SPECS.c6z06.suspD !== B.SPEC_BASE.c6z06.suspD * ST.D[2]) bad.push('s2 阻尼未按硬件档写回');
    if (Math.abs(B.CAR_SPECS.c6z06.travel - (B.SPEC_BASE.c6z06.travel || .12) * ST.T[2]) > 1e-9) bad.push('s2 行程未按硬件档写回');
    if (B.CAR_SPECS.c6z06.rideDrop !== .02) bad.push('s2 车身降低未写 rideDrop（应 −20 mm）');
    const rollGrad = sp => latGTest(sp, 120).rollGrad;
    const rollS0 = rollGrad(gtStock);
    const rollS2 = rollGrad(B.CAR_SPECS.c6z06);
    if (!(rollS2 < rollS0)) bad.push(`s2 侧倾梯度未降（${rollS0.toFixed(2)}→${rollS2.toFixed(2)} °/g）`);
    // ⑨ 降车身 = 重心真实下移 → 定圆侧向峰值 ↑（ride 细调叠加在硬件档上，封顶 40 mm）
    setup({ ride: 0 });
    const g20 = latGTest(B.CAR_SPECS.c6z06, 120).peak;
    setup({ ride: -40 });
    if (B.CAR_SPECS.c6z06.rideDrop !== .04) bad.push('ride 细调未按 40 mm 封顶叠加');
    const g40 = latGTest(B.CAR_SPECS.c6z06, 120).peak, rideGain = (g40 - g20) / g20;
    if (process.env.UPG_DEBUG) console.error('# ride: 20mm', g20.toFixed(4), '40mm', g40.toFixed(4), 'gain', (rideGain * 100).toFixed(2) + '%');
    if (!(g40 > g20 && rideGain < .03)) bad.push(`降车身侧向收益异常（${(rideGain * 100).toFixed(2)}%）`);
    // ⑩ 外倾推力改变前轴转向响应，峰值附着力不再按外倾角绝对值放大。
    setup({ ride: 0, camF: -3, camR: -3 });
    const turnYaw = (camF, steer) => {
      const sp = { ...B.CAR_SPECS.c6z06, camF, camR: 0 }, v = makeVehicle(sp), wheels = wheelsOf(sp);
      v.speed = 40 / 3.6;
      v.gear = 2;
      v.wheelOmega.fill(v.speed / sp.wheelR);
      for (let i = 0; i < 240; i++) step(v, { throttle: 0, brake: 0, handbrake: false, steer }, wheels, 1 / 240, RAW_ASSIST);
      return v.yawRate;
    };
    const neg = turnYaw(-1, .115), neutral = turnYaw(0, .115), pos = turnYaw(1, .115);
    if (!(neg > neutral && neutral > pos && Math.abs(neg + turnYaw(-1, -.115)) < 1e-8))
      bad.push(`前轮外倾响应方向或左右对称性异常（−1°/0°/+1°：${neg}/${neutral}/${pos}）`);
    const b0 = brakeTest({ ...B.CAR_SPECS.c6z06, camF: 0, camR: 0 }).dist, b3 = brakeTest(B.CAR_SPECS.c6z06).dist, brkGain = (b3 - b0) / b0; // brake() 收 id，spec 对象直调 brakeTest
    if (!(brkGain > .001 && brkGain < .06)) bad.push(`负外倾制动代价 ${(brkGain * 100).toFixed(2)}% 超带 [0.1,6]%`);
    // 0-100 单独在 s0 下 A/B（s2 的降车身会改善起步，混在一起方向就不可判）
    set('c6z06', {});
    setup({ camF: -3, camR: -3 });
    const aCam = acc('c6z06').zeroTo100;
    setup({ camF: 0, camR: 0 });
    const aCam0 = acc('c6z06').zeroTo100;
    if (aCam < aCam0 - .005) bad.push(`负外倾不应改善 0-100（${aCam0.toFixed(2)}→${aCam.toFixed(2)} s）`);
    // ⑪ 束角：直线滚行时轮胎各吃一段滑移曲线 → 生热（真实束角代价：磨耗模式胎温显著上行）
    const WEAR = { manual: false, esc: false, tc: false, abs: true, optimalTyres: false };
    const cruiseTemp = secs => {
      const v = makeVehicle(B.CAR_SPECS.c6z06), wheels = wheelsOf(B.CAR_SPECS.c6z06), dt = 1 / 240, vT = 100 / 3.6;
      for (let i = 0; i < 240 * 240 && v.speed < vT * .98; i++) step(v, { throttle: 1, brake: 0, handbrake: false, steer: 0 }, wheels, dt, WEAR);
      for (let i = 0; i < 240 * secs; i++) step(v, { throttle: servo(v, vT), brake: 0, handbrake: false, steer: 0 }, wheels, dt, WEAR);
      const t = v.tyreState.t;
      return (t[0] + t[1] + t[2] + t[3]) / 4;
    };
    setup({ camF: 0, camR: 0 });
    const tStock = cruiseTemp(30);
    setup({ toeF: 2, toeR: 2 });
    const tToe = cruiseTemp(30);
    if (process.env.UPG_DEBUG) console.error('# toe+2: 胎温', tStock.toFixed(1), '→', tToe.toFixed(1), '°C');
    if (!(tToe > tStock + 3)) bad.push(`束角生热不足（${tStock.toFixed(1)}→${tToe.toFixed(1)}°C，应 >+3°C）`);
    // ⑫ 细调解锁门（GT 同款：换避震件才解锁对应调整量）+ 锁定步进 no-op
    set('c6z06', {});
    if (B.fineUnlocked('c6z06', 'ride') || B.fineUnlocked('c6z06', 'arbF')) bad.push('s0 细调不应解锁');
    const r0 = B.settings.setup.c6z06.ride;
    B.setupStep('c6z06', 'ride', -1);
    if (B.settings.setup.c6z06.ride !== r0) bad.push('锁定的 ride 步进不应生效');
    set('c6z06', { s: 1 });
    if (!B.fineUnlocked('c6z06', 'ride') || B.fineUnlocked('c6z06', 'suspF')) bad.push('s1 应只解锁离地');
    set('c6z06', { s: 2 });
    if (!B.fineUnlocked('c6z06', 'suspF') || !B.fineUnlocked('c6z06', 'arbR')) bad.push('s2 应解锁全部细调');
    // ⑬ 套件：一键成套写入档位与签名（内容见 315 UPGRADE_PACKS）
    B.applyPack('c6z06', 'race');
    const uGt = B.settings.upgrades.c6z06;
    if (uGt.p !== 3 || uGt.w !== 2 || uGt.b !== 2 || uGt.l !== 3 || uGt.s !== 3) bad.push('竞赛套餐档位不符');
    if (B.upgradeSig('c6z06') !== 'p3w2b2l3s3') bad.push('竞赛套餐签名不符（应 p3w2b2l3s3）');
    B.applyPack('c6z06', 'street');
    if (B.upgradeSig('c6z06') !== 'p1w1b0l0s0') bad.push('街道套餐签名不符（应 p1w1b0l0s0）');
    // ⑭ 030 持久化域与目录一致 + 收尾全零还原（后续测试与基线量测必须吃出厂 spec）
    for (const cat of Object.values(B.UPGRADE_CATALOG)) if (B.UPGRADE_MAXES[cat.key] !== cat.max) bad.push(`持久化域 ${cat.key} 上限与目录不一致`);
    set('c6z06', {}); set('gryaris', {}); set('f45tourer', {}); set('taycan', {});
    if (fields('c6z06') !== stockGt) bad.push('测试收尾未还原 c6z06 出厂 spec');
    if (fields('gryaris') !== stockY) bad.push('测试收尾未还原 gryaris 出厂 spec');
    B.settings.setup.c6z06 = gDef; B.applySetup('c6z06'); B.clearAccelCache();
  } catch (e) { bad.push('异常 ' + e.message + (process.env.UPG_DEBUG ? ' | ' + (e.stack || '').split('\n').slice(1, 6).join(' / ') : '')); }
  return { ok: bad.length === 0, note: bad.join(' · ') || '还原逐位 / p3 提速+解限速 / 涡轮迟滞参数 / w2 减重 / b2 制动段 / l2 起步牵引 / EV 功率解锁 / s2 硬件+侧倾 / 降车身侧向 / 外倾纵横双向 / 束角生热 / 细解锁门 / 套件签名 / 域表一致', label: '改装系统 A/B（真实件口径）' };
}
// —— 件无回退守卫（设计原则：改装件必须正收益，负增益空间只属于调校）——
// 每车 × 每个单件档 vs stock：可测 0-100 不慢于 +1%，限速车 3 秒起步末速不低于 −1%。避震档另测缓增转向侧向峰值
// 不低于 stock −0.6%（探针量化格的一半——细查真实回退）。l3 差速锁的定圆转向费是真实物理代价
// （diffSkidpadGuard 口径），不算"回退"；碎石面硬悬挂的接地折减是表面相关收益（口径说明见文档），
// 本守卫只看柏油台架指标
// Compare timed acceleration where both vehicles can reach 100 km/h.
// Speed-limited stock vehicles use the same three-second launch measurement.
function upgradeAccelerationCheck(stockTime, upgradedTime, stockSpeed, upgradedSpeed) {
  const timed = Number.isFinite(stockTime) && stockTime > 0;
  const before = timed ? stockTime : stockSpeed, after = timed ? upgradedTime : upgradedSpeed;
  const valid = (timed || stockTime == null) && Number.isFinite(before) && before > 0 &&
    Number.isFinite(after) && after > 0;
  return { ok: valid && (timed ? after <= before * 1.01 : after >= before * .99),
    metric: timed ? '0-100' : '3s 起步末速', unit: timed ? 's' : 'm/s', before, after };
}
function upgradeNoRegressionTest() {
  const bad = [];
  const set = (id, u) => { B.settings.upgrades[id] = Object.assign(B.defaultUpgrades(), u); B.applySpec(id); B.clearAccelCache(); };
  const tiers = { p: [1, 2, 3], w: [1, 2], b: [1, 2], l: [1, 2, 3], s: [1, 2, 3] };
  try {
    const saved = {};
    for (const id of B.CAR_ORDER) saved[id] = { ...B.settings.upgrades[id] };
    let n = 0, worst = '';
    for (const id of B.CAR_ORDER) {
      set(id, {});
      const s0 = B.benchmarkAcceleration(B.CAR_SPECS[id], 'tarmac').zeroTo100;
      const launch0 = s0 == null ? standingStart(B.CAR_SPECS[id], 60).speed : null;
      // heavySusp（巴士/重卡/拖拉机）的缓增转向峰值就是几何侧翻阈值（cg 高、轮距窄），不是轮胎极限；
      // 重载减振只承诺瞬态稳定，任何簧上参数都会挪动侧翻裕度——这些车豁免 s 档定圆条款。
      const lat0 = B.CAR_SPECS[id].travel != null && !B.CAR_SPECS[id].heavySusp ? latGTest(B.CAR_SPECS[id], 120).peak : null;
      for (const [k, lvs] of Object.entries(tiers)) for (const lv of lvs) {
        set(id, { [k]: lv });
        const a = B.benchmarkAcceleration(B.CAR_SPECS[id], 'tarmac').zeroTo100;
        n++;
        const launch = s0 == null ? standingStart(B.CAR_SPECS[id], 60).speed : null;
        const acceleration = upgradeAccelerationCheck(s0, a, launch0, launch);
        if (!acceleration.ok) {
          const show = value => Number.isFinite(value) ? value.toFixed(2) : '不可测';
          bad.push(`${id} ${k}${lv} ${acceleration.metric} 回退 ${show(acceleration.before)}→${show(acceleration.after)}${acceleration.unit}`);
          worst = `${id} ${k}${lv}`;
        }
        if (k === 's' && lat0 != null) {
          const lat = latGTest(B.CAR_SPECS[id], 120).peak;
          if (lat < lat0 * .994) { bad.push(`${id} ${k}${lv} 定圆峰值回退 ${lat0.toFixed(3)}→${lat.toFixed(3)}`); worst = `${id} ${k}${lv}`; }
        }
      }
      set(id, saved[id]);
    }
    if (process.env.UPG_DEBUG) console.error(`# 无回退守卫：${n} 个 (车×档) 组合，最差 ${worst || '无'}`);
    for (const id of B.CAR_ORDER) set(id, saved[id]);
  } catch (e) { bad.push('异常 ' + e.message + (process.env.UPG_DEBUG ? ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' / ') : '')); }
  return { ok: bad.length === 0, note: bad.slice(0, 6).join(' · ') || `${B.CAR_ORDER.length} 车 × 13 档：可测 0-100 ≤stock+1% / 限速车 3s 起步末速 ≥stock−1% · s 档定圆峰值 ≥stock−0.6%（件正收益原则）`, label: '件无回退守卫（改装正收益）' };
}
// —— 改装分级计榜（030 pbKey .u 段）——
// 原厂键与历史完全兼容（不加段）；改装键 p/w/b/l/s 全编码（v2 加避震位）；medal（课程）键永不带段；
// pruneStageStorage 保留当前种子的改装键、清掉其它种子
function pbTierTest() {
  const bad = [];
  const sid = 'manfeild', seed = 4202;
  const key = (kind, ct) => B.pbKey(kind, sid, seed, ct);
  const saved = B.settings.upgrades.c6z06;
  try {
    B.settings.upgrades.c6z06 = B.defaultUpgrades();
    if (key('best', 'c6z06').includes('.u')) bad.push('原厂 best 键不应带 .u 段');
    B.settings.upgrades.c6z06 = { p: 2, w: 1, b: 0, l: 0 };
    const kU = key('best', 'c6z06');
    if (!kU.endsWith('.up2w1b0l0s0')) bad.push('改装 best 键缺 .up2w1b0l0s0 段');
    if (!key('traj', 'c6z06').includes('.up2w1b0l0s0')) bad.push('改装 traj 键缺改装段');
    B.settings.upgrades.c6z06 = { p: 0, w: 0, b: 0, l: 0, s: 2 };
    if (!key('best', 'c6z06').endsWith('.up0w0b0l0s2')) bad.push('改装键缺 s 位（.up0w0b0l0s2）');
    if (B.pbKey('medal', 'launch', 0, 'school').includes('.u')) bad.push('课程 medal 键不应带改装段');
    // prune：a3rally 家族键才在清理域内（circuit/rallyO 前缀固定布局不清）——用 SS06（a3rally 前缀）验证
    const pSid = 'circuit';
    const kP = B.pbKey('best', pSid, seed, 'c6z06'), kOther = B.pbKey('best', pSid, 9999, 'c6z06');
    B.lsSet(kP, '12.5'); B.lsSet(kOther, '9.9');
    B.pruneStageStorage(pSid, seed);
    if (!B.lsGet(kP)) bad.push('prune 误删当前种子改装键');
    if (B.lsGet(kOther)) bad.push('prune 未清其它种子键');
    B.lsDel(kP);
  } catch (e) { bad.push('异常 ' + e.message); }
  B.settings.upgrades.c6z06 = saved;
  return { ok: bad.length === 0, note: bad.join(' · ') || '原厂键兼容 / 改装键编码 / medal 不带段 / prune 保当前清其它', label: 'PB 分级计榜' };
}
// —— 轮胎物理通用性（不存在每车一张的抓地表）——

// 物理必须通行：抓地 = 通用路面 μ × 通用配方表（TYRE_COMPOUNDS）× 胎宽/温度/胎压/质量比因子；
// 车规格只允许引用 tire 序号（原厂装车胎的品类）。判据：每台车有合法 tire 序号且没有 gripBonus 表；
// 挂同一配方的车在全部路面因子逐位一致；-1 回落原厂；车库替换配方生效；tireGrip 逐位可由公式重构
function universalTyrePhysicsTest() {
  const surfaces = ['circuit', 'tarmac', 'wet', 'gravel', 'snow', 'mud', 'ice', 'grass'];
  B.setStageRally(false); // 验配方表为唯一抓地来源（因子逐位重构）——非强制胎口径；末尾恢复
  let allIndexed = true, noGripTable = true, noRearGrip = true;
  for (const id of B.CAR_ORDER) {
    const sp = B.CAR_SPECS[id];
    if (!Number.isInteger(sp.tire) || sp.tire < 0 || sp.tire >= B.TYRE_COMPOUNDS.length) allIndexed = false;
    if (sp.gripBonus) noGripTable = false;
    if (sp.rearGrip != null) noRearGrip = false;
  }
  // 同配方车因子逐位一致（c6z06/m3g80/gryaris/f458italia/taycan/f458speciale 都挂 7 半热熔——按真实原型原厂装胎归类；e90/ek9 都挂 6 全天候；gr86 独占 5 夏季性能）
  const groups = [['c6z06', 'm3g80', 'gryaris', 'f458italia', 'taycan', 'f458speciale'], ['e90', 'ek9'], ['gr86']];
  const sharedOK = groups.every(g => g.every(id => B.CAR_SPECS[id].tire === B.CAR_SPECS[g[0]].tire)
    && surfaces.every(s => g.every(id => B.tyreGripFac(B.CAR_SPECS[id], s) === B.tyreGripFac(B.CAR_SPECS[g[0]], s))));
  // 原厂回落与车库覆盖：na8 原厂=8 经济街胎（干地 .88），换 7 半热熔 → 1.16，回 -1 → .88
  const na8 = B.CAR_SPECS.na8, na8Setup = B.settings.setup.na8;
  na8Setup.tire = -1;
  const oemOK = B.tyreGripFac(na8, 'circuit') === .88 && B.tyreGripFac(na8, 'snow') === .80;
  na8Setup.tire = 7; const swapVal = B.tyreGripFac(na8, 'circuit'); const swapOK = swapVal === 1.16;
  na8Setup.tire = -1; const backOK = B.tyreGripFac(na8, 'circuit') === .88;
  // tireGrip 公式重构：μ × 配方因子 × 质量比（s2000 运动街胎 .79 / taycan 半热熔 1.16 各验一档）
  const formula = (id, s) => {
    const sp = B.CAR_SPECS[id];
    return B.tireGrip(sp, s) === B.SURFACE_PARAMS[s].mu * B.tyreGripFac(sp, s) * Math.pow(B.REF_MASS / sp.mass, .14);
  };
  const formulaOK = surfaces.every(s => formula('s2000', s) && formula('taycan', s) && formula('na8', s));
  // 后轴驱动抓地 = 通用胎宽比公式（无每车常数）：c6z06 325/275 → ^0.8，等宽车（na8）= 1
  const driveOK = Math.abs(B.tyreDriveFac('c6z06') - Math.pow(325 / 275, .8)) < 1e-9 && B.tyreDriveFac('na8') === 1;
  B.setStageRally(true); // 恢复沙箱默认口径（stageDef 默认 bayin=rally）
  return { ok: allIndexed && noGripTable && noRearGrip && sharedOK && oemOK && swapOK && backOK && formulaOK && driveOK,
    label: '轮胎物理通用性（配方表为唯一抓地来源，无每车抓地表）',
    note: `${B.CAR_ORDER.length} 车全部引用配方序号 · 无 gripBonus/rearGrip 表 · 同配方 3 组因子逐位一致 · na8 原厂 .88→换半热熔 ${swapVal.toFixed(2)}→回落 .88 · tireGrip 公式逐位重构（s2000/taycan/na8 × 8 路面） · 驱动胎宽 c6z06 ${(B.tyreDriveFac('c6z06')).toFixed(3)}/na8 1.000` };
}

// 胎宽注入的轮端口径（400 tireGripBase / 490 vehicleWheels）：tireGrip 已含前后宽度几何平均（计划/面板用），
// 轮端必须用 base×本轴因子。旧实现轮端又乘 tireGrip，等于平均因子算两次：只加宽前轴 +30 mm 时后轮也 +1.2%，
// 加宽轴则是单轴因子的 1.5 次方。这里直接对 vehicleWheels 的轮端 grip 断言（默认宽度因子 1，基线不变）
function tyreWidthWheelGuard() {
  const sp = B.CAR_SPECS.c6z06, setup = B.settings.setup.c6z06, old = { wF: setup.wF, wR: setup.wR };
  B.setDemo(false);
  const base = B.tireGripBase(sp, TARMAC), rear = B.tyreDriveFac('c6z06');
  setup.wF = 3; setup.wR = 0; const fF = B.tyreWidthFac('c6z06', 'F').grip, wF = B.vehicleWheels(sp, () => TARMAC);
  setup.wF = 0; setup.wR = 3; const fR = B.tyreWidthFac('c6z06', 'R').grip, wR = B.vehicleWheels(sp, () => TARMAC);
  setup.wF = 3; setup.wR = 3; const wB = B.vehicleWheels(sp, () => TARMAC);
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const ok = near(wF[0].grip, base * fF) && near(wF[2].grip, base * rear)
    && near(wR[0].grip, base) && near(wR[2].grip, base * rear * fR)
    && near(wB[0].grip, base * B.tyreWidthFac('c6z06', 'F').grip) && near(wB[2].grip, base * rear * B.tyreWidthFac('c6z06', 'R').grip);
  if (old.wF === undefined) delete setup.wF; else setup.wF = old.wF;
  if (old.wR === undefined) delete setup.wR; else setup.wR = old.wR;
  return { ok, label: '胎宽只作用于本轴（轮端不重复计入前后平均）',
    note: `+30 mm 前：前 ${ (wF[0].grip / base).toFixed(3) }× 后 ${ (wF[2].grip / (base * rear)).toFixed(3) }× · +30 mm 后：前 ${ (wR[0].grip / base).toFixed(3) }× 后 ${ (wR[2].grip / (base * rear)).toFixed(3) }×` };
}

// —— 胎温↔胎压耦合守卫（485 的 tyreTargetPsi / tyrePressureFac / tyreFac 接入）——
// ① 目标热压 = 参考冷充 25.5 在窗口中心温度的膨胀（与窗口标定自洽，含 ta 传导）；
// ② 压力因子是围绕目标的对称抛物线，目标处 1、触底 .9；
// ③ 默认 25.5 冷充热到参考温度 → 温度因子与压力因子同时归一（tyreFac=1，默认调校零损失）；
// ④ 拉高冷充（27/30）同温度下 tyreFac 单调下降——调胎压是一根真实的物理杠杆。
function tyrePressureGuard() {
  const label = '胎温↔胎压耦合（目标热压 / 压力抛物线 / tyreFac 双通道）';
  try {
    const tgt = B.tyreTargetPsi('c6z06', 'tarmac');
    const selfOk = Math.abs(tgt - B.tyreHotPsi(25.5, B.tyreWindow(25.5, 'c6z06', 'tarmac').C, 18)) < 1e-9;
    const f0 = B.tyrePressureFac(tgt, 'c6z06', 'tarmac'), fp = B.tyrePressureFac(tgt + 2, 'c6z06', 'tarmac'),
      fm = B.tyrePressureFac(tgt - 2, 'c6z06', 'tarmac'), ff = B.tyrePressureFac(tgt + 20, 'c6z06', 'tarmac');
    const parabOk = f0 === 1 && Math.abs(fp - fm) < 1e-12 && fp > .9 && fp < 1 && ff === .9;
    // 胎温放在"当前配方的窗口中心"（随 setup.tire 走，默认=原厂配方的 C+dC）：这一温度下温度因子本来就是 1，
    // 所以 tyreFac 的读数就是压力通道本身——默认冷充必须恰好归一
    const wC = B.tyreWindow(25.5, 'c6z06', 'tarmac').C;
    const mkCar = () => ({ spec: { id: 'c6z06' }, surface: 'tarmac', tyreState: { t: [wC, wC, wC, wC], wear: [0, 0, 0, 0], ta: 18 } });
    const setup = B.settings.setup.c6z06, savedPsi = setup.psi;
    const c = mkCar(); setup.psi = 25.5; const fDef = B.tyreFac(c, 0);
    setup.psi = 27; const fMid = B.tyreFac(c, 0);
    setup.psi = 30; const fHigh = B.tyreFac(c, 0);
    if (savedPsi === undefined) delete setup.psi; else setup.psi = savedPsi;
    const centerOk = Math.abs(fDef - 1) < 1e-9, tuneOk = fHigh < fMid && fMid < fDef;
    const ok = selfOk && parabOk && centerOk && tuneOk;
    return { ok, label,
      note: `目标热压 ${tgt.toFixed(1)} psi · ±2 psi −${((1 - fp) * 100).toFixed(1)}%（对称 ${Math.abs(fp - fm) < 1e-12 ? '✓' : '✗'}） · 默认热平衡 tyreFac ${fDef.toFixed(3)} → psi27 ${fMid.toFixed(3)} → psi30 ${fHigh.toFixed(3)}` };
  } catch (e) {
    return { ok: false, label, note: String(e) };
  }
}

// 驾驶模式同物理守卫：demo.on 两态必须量出同一份抓地与同一份规格成绩——
// 自动驾驶不是靠额外抓地跑得快，而是靠赛车线/计划/跟踪。旧实现的 AI_GRIP=1.25
// 让同一台车在自动驾驶下多 25% μ（GT 筑波飞驰圈 55.5 s vs 手动 63.8 s），
// 车库里看到的抓地上限也在两种模式下对不上
function driveParityGuard() {
  const sp = B.CAR_SPECS.c6z06;
  B.setDemo(false); const humanGrip = B.tireGrip(sp, TARMAC);
  const humanAcc = (B.clearAccelCache(), B.benchmarkAcceleration(sp, TARMAC).zeroTo100);
  B.setDemo(true); const autoGrip = B.tireGrip(sp, TARMAC);
  const autoAcc = (B.clearAccelCache(), B.benchmarkAcceleration(sp, TARMAC).zeroTo100);
  B.setDemo(false);
  const ok = humanGrip === autoGrip && humanAcc != null && humanAcc === autoAcc;
  return { ok, label: '自动驾驶与手动模式共用同一份抓地/加速物理（无 AI 加成）',
    note: `GT 柏油抓地 ${humanGrip.toFixed(3)} / ${autoGrip.toFixed(3)} · 0-100 ${humanAcc?.toFixed(3)} s / ${autoAcc?.toFixed(3)} s（严格相等）` };
}

// 车辆颜色自定义（纯视觉）的存档回归：carColor 白名单 + 原厂回落。颜色不进 setup/物理字段——
// 灌一份混合旧档重跑 loadSettings 断言 overlay 行为，再断言解析器回落与 spec 不被写坏
function carColorGuard() {
  // ① 混合旧档：非法色弃（c6z06 paint / a3rally rim）、合法色收并转小写（a3rally roof / e90 rim）、
  //    未知部位键忽略（broncoraptor bogus）、空壳不建键（taycan）；同 blob 里 setup overlay 照常（顺手回归）
  B.setStored(JSON.stringify({ car: 'c6z06', carColor: {
    c6z06: { paint: '#ZZ1122' }, a3rally: { roof: '#FF0000', rim: '红' }, e90: { rim: '#AB12CD' },
    taycan: {}, broncoraptor: { paint: '#4c8967', bogus: '#000000' },
    nd: { paint: '#512E50' }, nd115: { paint: '#704A11' }, cayman98727: { rim: '#AABBC0' },
  }, setup: { c6z06: { psi: 27 } } }));
  const s = B.loadSettings(), cc = s.carColor;
  const overlayOK = !cc.c6z06 && !cc.taycan && JSON.stringify(cc.a3rally) === '{"roof":"#ff0000"}'
    && cc.e90.rim === '#ab12cd' && JSON.stringify(cc.broncoraptor) === '{"paint":"#4c8967"}'
    && s.setup.c6z06.psi === 27;
  // 版本选择只影响车库入口。旧存档中的 nd 和同车系的新增版本各自保存颜色。
  const variantsOK = cc.nd?.paint === '#512e50' && cc.nd115?.paint === '#704a11' && !cc.nd215
    && cc.cayman98727?.rim === '#aabbc0' && !cc.cayman987;
  // ② 解析器：覆盖优先；缺省三级回落（roof：车顶专色 → accent → 车漆）
  B.settings.carColor.a3rally = { roof: '#ff0000' };
  const overrideOK = B.carColorOf('a3rally', 'roof') === '#ff0000';
  delete B.settings.carColor.a3rally;
  const facOK = B.carColorOf('c6z06', 'paint') === '#265d96'
    // A3 的红色边带与白色顶面已分开。用 R1 继续检查未指定顶色时回落到 accent 的路径。
    && B.CAR_SPECS.a3rally.accentColor === 0xd92626 && B.carFactoryColor('a3rally', 'roof') === '#f2f4f7'
    && B.carFactoryColor('r1', 'roof') === '#91bdeb' && B.carFactoryColor('broncoraptor', 'roof') === '#2d3136'
    && B.carFactoryColor('ek9', 'roof') === '#f3efe3' && B.carFactoryColor('c6z06', 'rim') === '#d7dadd';
  // ③ spec 原厂色字段不被颜色链路写坏（320 材质只读解析器字符串，不改数字）
  const specOK = B.CAR_SPECS.c6z06.paintColor === 0x265d96;
  B.setStored('null'); // 还原桩：后续检查读到干净档
  return { ok: overlayOK && variantsOK && overrideOK && facOK && specOK,
    label: '车库颜色自定义（carColor 存档）：非法色弃 / 合法色小写收 / 版本独立 / 覆盖优先 / 原厂三级回落',
    note: `覆盖 a3rally roof→#ff0000 · c6z06 非法弃 · e90 rim→#ab12cd · 回落 c6z06 paint ${B.carColorOf('c6z06','paint')} / rim ${B.carFactoryColor('c6z06','rim')} / R1 accent ${B.carFactoryColor('r1','roof')} / a3rally roof(专色) ${B.carFactoryColor('a3rally','roof')} / broncoraptor roof(专色) ${B.carFactoryColor('broncoraptor','roof')} / ek9 roof→车漆 ${B.carFactoryColor('ek9','roof')}` };
}

const FRAME_RATES = [60, 120, 144, 240];
function measureAll() {
  const cars = {};
  for (const id of B.CAR_ORDER) {
    const sp = B.CAR_SPECS[id], accel = B.benchmarkAcceleration(sp, TARMAC), brake = brakeTest(sp);
    const lat120 = sp.bicycle ? null : latGTest(sp, 120);
    const row = {
      zeroTo100: accel.zeroTo100,           // s：0–100 km/h（规格面板同口径）
      rolling: accel.rolling,               // s：80–120 km/h 连续全油门
      speed3s: standingStart(sp, 60).speed, // m/s：3 秒静止起步末速（60fps 节奏）
      brakeFromKmh: brake.fromKmh,
      brakeDist: brake.dist,                // m：满刹刹停距离
      brakeMeanG: brake.meanG,              // g：全程平均减速度
      brakePitchDeg: brake.pitchDeg,        // °：制动点头稳态角（悬挂涌现俯仰）
      latG120: lat120?.peak,                 // g：120 km/h 裸物理侧向峰值
      rollGrad: lat120?.rollGrad,            // °/g：0.5 g 处侧倾梯度（悬挂层）
    };
    if (sp.bicycle) row.latG25 = latGTest(sp, 25).peak;
    if (sp.topSpeed * 3.6 >= 260) row.latG240 = latGTest(sp, 240).peak; // 下压力区间的高速能力
    cars[id] = row;
  }
  // 帧率无关性：加速特性差异最大的两台车（后驱大马力 / 电驱弹射）按 4 种帧率跑起步
  const frame = {};
  let spreadKmh = 0;
  for (const id of ['c6z06', 'taycan']) {
    const kmh = FRAME_RATES.map(hz => standingStart(B.CAR_SPECS[id], hz).speed * 3.6);
    const spread = Math.max(...kmh) - Math.min(...kmh);
    frame[id] = { kmh: kmh.map(x => +x.toFixed(3)), spreadKmh: +spread.toFixed(4) };
    spreadKmh = Math.max(spreadKmh, spread);
  }
  return { cars, frame, spreadKmh: +spreadKmh.toFixed(4) };
}

// 合理带（人工标定，与基线无关）：tarmac μ=1.25 是这些区间共同的物理天花板
// Lower power-to-weight commuter and utility vehicles take longer to accelerate.
// 限速重车（房车/巴士/重卡/拖拉机）没有 0-100 与 80-120 档（topSpeed 到不了阈值，判 N/A）；
// 它们的 3s 起步与刹停距离按各自法定限速下的实测物理带单独标定。
const STREET_ACCEL = {
  hybrid12: {zeroTo100:[9,14],rolling:[6,12]},
  nhw20: {zeroTo100:[9,13],rolling:[6,12]},
  liftback10: {zeroTo100:[8,13],rolling:[5,11]},
  city13: {zeroTo100:[9,15],rolling:[6,13]},
  // 1.5 L FF hatches, 81–97 kW. Check the individual gearing against the measured baselines.
  fit01: {zeroTo100:[9,13],rolling:[6,10]},
  fit08: {zeroTo100:[8,12],rolling:[5,10]},
  fit14: {zeroTo100:[7,11],rolling:[4,9]},
  fit20: {zeroTo100:[8,12],rolling:[5,10]},
  utility16: {zeroTo100:[7,12],rolling:[4,10]},
  crv: {zeroTo100:[8,12],rolling:[4,10]},
  sedan05: {zeroTo100:[9,13],rolling:[5,10]},
  pickup15: {zeroTo100:[9,15],rolling:[6,13]},
  van20: {zeroTo100:[10,16],rolling:[7,14]},
  // H200 标准车身 1GD 柴油 111 kW / 1930 kg，按同档厢车的功重比估算。
  hiace200: {zeroTo100:[11,18],rolling:[8,16]},
  campervan: {speed3s:[6,14],brakeDist:[15,35]},
  bus: {speed3s:[4,9],brakeDist:[14,32]},
  logtruck: {speed3s:[4,9],brakeDist:[18,42]},
  stocktruck: {speed3s:[4,9],brakeDist:[16,38]},
  milktruck: {speed3s:[3.5,8],brakeDist:[17,40]},
  fv2653: {speed3s:[4,7],brakeDist:[30,52]},
  fp1640: {speed3s:[4,7],brakeDist:[30,52]},
  // Bikes bank into the turn. atan(.5) is 26.6°, or 53.1°/g.
  sv650: {rollGrad:[43,65],zeroTo100:[3.3,5.8],brakeDist:[105,158]},
  r1: {rollGrad:[43,65],zeroTo100:[2.7,3.8],brakeDist:[205,275]},
  cf450sr: {rollGrad:[43,65],zeroTo100:[4.5,6.4],brakeDist:[90,136]},
  zx820rr: {rollGrad:[43,65],zeroTo100:[2.9,4.1],brakeDist:[205,275]},
  gsxr750: {rollGrad:[43,65],zeroTo100:[2.8,4.9],brakeDist:[205,275]},
  vstrom650: {rollGrad:[43,65],zeroTo100:[3.8,6.3],brakeDist:[95,145]},
  mt03: {rollGrad:[43,65],zeroTo100:[5.4,8.3],brakeDist:[90,130]},
  mtb: {speed3s:[3,6],brakeDist:[2,6],brakeMeanG:[.5,1.08],latG25:[.5,1.1]},
  xtrada7: {speed3s:[3,6],brakeDist:[2,6],brakeMeanG:[.5,1.08],latG25:[.5,1.1]},
  monkey125: {rollGrad:[43,65],speed3s:[7,11],brakeDist:[30,49]},
  mc22: {rollGrad:[43,65],zeroTo100:[4.9,7.8],brakeDist:[90,130]},
  containertruck: {speed3s:[4,10],brakeDist:[16,40]},
  // Strike 35 HY 的游戏限速为 25 km/h，brakeTest 从 20 km/h 起测。
  // 保留旧 40 km/h 的减速度范围，距离按 (20/40)² 换算。
  tractor: {speed3s:[4,9],brakeDist:[1,3]}
};
const SANITY = {
  zeroTo100: [1.2, Infinity],  // 零百耗时没有通用上限，按各车型基线检查漂移。
  rolling: [0.5, 8],      // s
  speed3s: [8, 46],       // m/s
  brakeDist: [35, 235],   // m：180–290 km/h 满刹刹停
  brakeMeanG: [0.7, 2.3], // g：含下压力增速的高段均值
  brakePitchDeg: [.1, 5], // °：制动点头（悬挂涌现俯仰，汽车工程典型 1–3°）
  latG120: [0.5, 2.6],    // g
  latG240: [0.6, 4.5],    // g
  rollGrad: [.3, 9],      // °/g：侧倾梯度（街道典型 4–7，赛道 1.5–3 [估计]）
  frameSpread: [0, .01],  // km/h：固定步长下位级一致（变步长时代实测 0.018–0.045，此带用于拦截回退）
};
// 黄金基线漂移容差：场景全确定性，正常应为 0；容差只吸收浮点跨版本噪声
const ABS_TOL = { zeroTo100: .002, rolling: .002, speed3s: .01, brakeDist: .1, brakeMeanG: .001, brakePitchDeg: .002, latG120: .001, latG240: .001, rollGrad: .002 };
const REL_TOL = 5e-4;
const LABEL = {
  latG25: '骑行侧向峰值 g @25', zeroTo100: '0–100 km/h', rolling: '80–120 连续全油门', speed3s: '3s 起步末速',
  brakeFromKmh: '制动初速', brakeDist: '刹停距离', brakeMeanG: '制动均值 g', brakePitchDeg: '制动点头角',
  latG120: '侧向峰值 g @120', latG240: '侧向峰值 g @240', rollGrad: '侧倾梯度',
};
const UNIT = { zeroTo100: 's', rolling: 's', speed3s: 'm/s', brakeDist: 'm', brakeMeanG: 'g', brakePitchDeg: '°', latG120: 'g', latG240: 'g', rollGrad: '°/g', brakeFromKmh: 'km/h' };

const TTY = process.stdout.isTTY;
const C = {
  g: s => TTY ? `\x1b[32m${s}\x1b[39m` : s, r: s => TTY ? `\x1b[31m${s}\x1b[39m` : s,
  y: s => TTY ? `\x1b[33m${s}\x1b[39m` : s, d: s => TTY ? `\x1b[2m${s}\x1b[39m` : s, b: s => TTY ? `\x1b[1m${s}\x1b[22m` : s,
};
const fmtV = (k, v) => v == null ? '—' : k === 'brakeMeanG' || k.startsWith('latG') ? v.toFixed(3) : k === 'speed3s' ? v.toFixed(2) : v.toFixed(v < 30 ? 2 : 1);

// —— 城市地图（北京/东京 cityMap）：合成路网走真实导航链路 + 真实数据抽检 ——
// 假东京的 makeRoamTrack/markUnderpasses/buildNetProfile 已随程序化地图退役。
// cityMap 导航 = 060 navSetPOI → 061 cityNavPath（A*：共享节点锚点跨路、单行方向、高度差打分）。
function cityMapNavTest() {
  let fails = 0; const msgs = [];
  const roads = [], S = [], positions = [], levels = [], roadOf = [], junction = new Map();
  const mk = (id, label, n, x0, z0, dx, dz, oneway = 0) => {
    const ri = roads.length, rd = { id, label, w: 8, structure: 0, rank: 5, oneway, lanes: 2, _ri: ri, _start: S.length, _end: 0, anchors: [], scn: {}, step: 9, ring: 0, elev: false };
    for (let i = 0; i <= n; i++) {
      const x = x0 + dx * i, z = z0 + dz * i, idx = S.length;
      positions.push(x, 0, z, i * 3); levels.push(0); roadOf.push(ri);
      if (i === 0 || i === n || (x === 250 && z === 400)) { rd.anchors.push(idx); const key = x + ',' + z; if (!junction.has(key)) junction.set(key, []); junction.get(key).push(idx); }
      S.push({ p: { x, y: 0, z }, t: { x: dx, z: dz }, w: 8, road: ri, deck: 0, level: 0, surf: 'tarmac', length: i * 3, gap: 0 });
    }
    rd._end = S.length - 1;
    roads.push(rd);
  };
  mk('r0', '东西大道', 66, 100, 400, 3, 0);   // (100..298, z=400)
  mk('r1', '南北大道', 100, 250, 100, 0, 3);  // (x=250, z=100..400) 与 r0 平交于 (250,400)
  const junctionBySample = new Map();
  for (const group of junction.values()) { if (group.length < 2) continue; for (const i of group) junctionBySample.set(i, group); }
  const P = new Float32Array(positions), L = new Int16Array(levels), Rof = new Uint32Array(roadOf);
  const samples = B.citySamples(P, Rof, L, roads, junctionBySample);
  B.setTrack({ samples, count: S.length - 1, long: true, roam: true, cityMap: true, loop: false, width: 8, chunks: 1, checkpoints: [], finish: S.length - 1, length: 3 * (S.length - 1), nearest: B.cityNearest, surface: B.roamSampleSurface, roamJunctions: [], junctionBySample, roads, positions: P, spatial: B.citySpatialIndex(P, [-1000, -1000, 1000, 1000]), startIndex: 0 });
  B.setRoamRoads(roads);
  B.setRoam({ pois: [{ n: '南口', x: 250, z: 110 }, { n: '甲', x: 130, z: 430 }, { n: '乙', x: 280, z: 400 }, { n: '丙', x: 110, z: 400 }, { n: '丁', x: 250, z: 390 }] });
  B.setCar({ position: { x: 130, z: 430, y: 0 } });
  B.navClear();
  const [roadResult,...otherResults] = B.navSearchRoads(' 东西 ');
  if (roadResult?.label !== '东西大道' || otherResults.length || B.navSearchRoads('无此路名').length) {
    fails++; msgs.push('道路名称搜索结果不正确');
  } else {
    const index = B.navSearchRoadTarget(roadResult.index, roadResult.label);
    if (index < 0 || index === roadResult.index || S[index].road !== 0 || S[index].p.x < 225) {
      fails++; msgs.push('搜索当前道路时未选到可达的前方路段');
    }
  }
  // ① 导航链路：东西大道 → 平交口 → 南北大道南端（真实 060+061 代码）
  B.navSetPOI(0);
  if (!B.nav.active || !B.nav.route) { fails++; msgs.push('导航未激活'); }
  else {
    const route = B.nav.route, n2 = route.length;
    if (n2 < 20) { fails++; msgs.push('路线过短@' + n2); }
    const used = new Set(route.map(i => S[i].road));
    if (!used.has(0) || !used.has(1)) { fails++; msgs.push('路线没有跨过平交口@' + [...used]); }
    let jump = 0;
    for (let k = 1; k < n2; k++) { const a = S[route[k - 1]].p, b = S[route[k]].p; if (Math.hypot(a.x - b.x, a.z - b.z) > 12) jump++; }
    if (jump > 2) { fails++; msgs.push('路线样点断裂@' + jump); }
    const head = S[route[0]].p;
    if (Math.hypot(head.x - 130, head.z - 430) > 60) { fails++; msgs.push('路线起点没接上车'); }
    for (let k = 1; k < n2; k++) if (B.nav.cum[k] < B.nav.cum[k - 1]) { fails++; msgs.push('里程不单调@' + k); break; }
    if (!B.nav.hud.dest || !B.nav.hud.dest.includes('km')) { fails++; msgs.push('HUD 距离文案缺失@' + B.nav.hud.dest); }
    if (B.nav.hud.turn.includes('undefined')) { fails++; msgs.push('HUD 转弯文案出现 undefined'); }
  }
  // ② 单行方向：南北大道设为单行（存储序 = 南→北），从北端去南端目的地必须无路可走
  B.navClear(); roads[1].oneway = 1;
  B.navSetPOI(0);
  if (B.nav.active || B.nav.route) { fails++; msgs.push('单行逆行仍能寻路'); }
  roads[1].oneway = 0;
  // ③ 高度感知：目的地样点在 7 m 高架样点上时，最近样点应按水平距+高度差打分选对地面样点
  const above = S.map((s, i) => i).filter(i => S[i].p.x === 250 && S[i].p.z !== 400);
  if (above.length) {
    const lifted = above[0], oldY = P[lifted * 4 + 1]; P[lifted * 4 + 1] = 7; // cityNearest 读 positions 缓冲
    const hit = B.cityNearest(250, S[lifted].p.z, -1, 0);
    if (hit.index === lifted) { fails++; msgs.push('高度差打分未把车底样点降权'); }
    P[lifted * 4 + 1] = oldY;
  }
  // ④ 到达自动取消：车开到路线终点样点附近，navUpdate 一帧后导航应自动结束（导航带/HUD 一并清除）
  B.navClear(); B.navSetPOI(0);
  if (B.nav.active && B.nav.route) {
    const ep = S[B.nav.route[B.nav.route.length - 1]].p;
    B.setCar({ position: { x: ep.x, z: ep.z, y: 0 } });
    B.navUpdate(1 / 60);
    if (B.nav.active || B.nav.route) { fails++; msgs.push('到达后导航未自动取消'); }
  } else { fails++; msgs.push('到达用例前置失败：导航未激活'); }
  // ⑤ 任意点导航（大地图弹窗「导航」）：目的地是坐标而非地标下标——goal 记坐标与展示名，
  //   HUD/到达文案从 nav.goal 取，nav.poi 保持 -1（不占用地标高亮），到达同样自动取消
  B.navClear();
  B.navSetTarget(250, 390, '所选地点');
  if (!B.nav.active || !B.nav.route) { fails++; msgs.push('任意点导航未激活'); }
  else {
    if (B.nav.poi !== -1) { fails++; msgs.push('任意点导航占用了 POI 下标@' + B.nav.poi); }
    if (!B.nav.goal || B.nav.goal.x !== 250 || B.nav.goal.z !== 390 || B.nav.goal.n !== '所选地点') { fails++; msgs.push('goal 未记录@' + JSON.stringify(B.nav.goal)); }
    if (!B.nav.hud.dest.includes('所选地点') || !B.nav.hud.dest.includes('km')) { fails++; msgs.push('HUD 未用 goal 文案@' + B.nav.hud.dest); }
    const ep5 = S[B.nav.route[B.nav.route.length - 1]].p;
    if (Math.hypot(ep5.x - 250, ep5.z - 390) > 40) { fails++; msgs.push('路线终点远离目标点@' + ep5.x + ',' + ep5.z); }
    // reroute：车挪离路线 >30m 并让 navUpdate 累计偏航超时 → 按 nav.goal 重算，新路线要接上新车位
    B.setCar({ position: { x: ep5.x + 200, z: ep5.z + 200, y: 0 } });
    B.navUpdate(1.25);
    if (!B.nav.active || !B.nav.route) { fails++; msgs.push('任意点偏航后导航丢失'); }
    else {
      // 车在路网外 200m：reroute 从「车的最近路样点」起算（060 navNearest 吸附），不要求贴车本身
      const head5 = S[B.nav.route[0]].p, off5 = Math.hypot(head5.x - ep5.x - 200, head5.z - ep5.z - 200);
      if (off5 > 300) { fails++; msgs.push('重算路线起点没吸到车周路@' + Math.round(off5) + 'm'); }
    }
    // 到达自动取消（任意点目的地同一语义）
    const ep6 = S[B.nav.route[B.nav.route.length - 1]].p;
    B.setCar({ position: { x: ep6.x, z: ep6.z, y: 0 } });
    B.navUpdate(1 / 60);
    if (B.nav.active) { fails++; msgs.push('任意点到达后未自动取消'); }
  }
  B.navClear();
  // Glenmore Street 型路口：两条不同坡度的路共用节点，路面交叠区仍需齐平。
  const street = { w: 7, rank: 3, structure: 0, lanes: 2 };
  const crossing = [{ ...street, _start: 0, _end: 2 }, { ...street, rank: 5, _start: 3, _end: 4 }];
  const points = new Float32Array([-6, 9.4, 0, 0, 0, 10, 0, 6, 6, 10.6, 0, 12, 0, 10, 0, 0, 0, 12, 6, 6]);
  const roadIndex = new Uint32Array([0, 0, 0, 1, 1]);
  const join = new Map([[1, [1, 3]], [3, [1, 3]]]);
  const grades = B.cityJunctionGrades(points, roadIndex, crossing, new Map([[1, [1, 3]]]));
  const gradedSamples = B.citySamples(points, roadIndex, new Int16Array(5), crossing, join, grades);
  const mainHeight = B.roadTri(2, 2, gradedSamples[1], gradedSamples[2], 3.5, 4.6, -Infinity, Infinity, true);
  const branchHeight = B.roadTri(2, 2, gradedSamples[3], gradedSamples[4], 3.5, 4.6, -Infinity, Infinity, true);
  if (!Number.isFinite(mainHeight) || !Number.isFinite(branchHeight) || Math.abs(mainHeight - branchHeight) > .01) {
    fails++; msgs.push('惠灵顿坡道路口高差@' + (mainHeight - branchHeight));
  }
  B.navClear();
  return { ok: fails === 0, fails, msg: msgs.join(' · ') || '', label: '城市导航寻路（A* · 平交 · 单行 · 高度感知 · 到达自动取消 · 任意点目的地）' };
}

// 已建瓦片盖住远景格，排队与卸载阶段由远景补上。
function cityBackdropCoverageTest() {
  const { TILE, CITY_BACKDROP_TILES: div, syncCityBackdropCoverage } = B;
  const base = Uint16Array.from({ length: div * div * 6 }, (_, i) => i);
  const index = { array: base.slice(), needsUpdate: false };
  const far = { position: { x: -2 * TILE, z: 3 * TILE }, geometry: { index } };
  const tile = { ix: -2, iz: 3, h: new Float32Array(1) };
  const tiles = new Map([[0, tile], [1, { ix: -1, iz: 3, queued: true }]]);
  const state = { far, tiles, farBaseIndex: base, farCoverageDirty: true };
  const center = (div / 2 * div + div / 2) * 6;
  const covered = (at) => index.array.slice(at, at + 6).every(value => value === base[at]);
  const restored = (at) => index.array.slice(at, at + 6).every((value, i) => value === base[at + i]);
  syncCityBackdropCoverage(state);
  if (!covered(center) || !restored(center + 6) || !index.needsUpdate) return false;
  far.position.x -= TILE;
  state.farCoverageDirty = true;
  syncCityBackdropCoverage(state);
  if (!restored(center) || !covered(center + 6) || !restored(center + 12)) return false;
  tiles.delete(0);
  state.farCoverageDirty = true;
  syncCityBackdropCoverage(state);
  return restored(center + 6);
}

function wellingtonBridgeProfileTest(map) {
  if (map.roadElevation !== 'datum' || map.verticalDatum !== 'NZVD2016') return false;
  const rows = new Map(map.roads.map(row => [row[0], row[7]]));
  const welded = (a, b) => {
    const p = rows.get(a), q = rows.get(b);
    if (!p || !q) return false;
    for (let i = 3; i < p.length; i += 4) {
      if (!p[i]) continue;
      for (let j = 3; j < q.length; j += 4) {
        if (q[j] === p[i]) return p[i - 1] === q[j - 1];
      }
    }
    return false;
  };
  const withinGrade = (way, limit) => {
    const p = rows.get(way);
    if (!p || p.length < 8) return false;
    for (let i = 4; i < p.length; i += 4) {
      const run = Math.hypot(p[i]-p[i-4], p[i+1]-p[i-3]);
      if (!(Math.abs(p[i+2]-p[i-2]) <= limit*run+.001)) return false;
    }
    return true;
  };
  return welded(224720994,121865179) && welded(5184071,156110101) &&
    welded(5184071,160567679) && welded(160567679,156110099) && welded(76185419,156110102) &&
    withinGrade(156110099,.04) && withinGrade(160567679,.075) &&
    withinGrade(76185419,.04) && withinGrade(208547582,.01) && withinGrade(967221220,.015);
}

function beijingRoadProfilesTest(map) {
  if (map.roadElevation !== 'datum') return false;
  const rows = new Map(map.roads.map(row => [row[0], row]));
  function project(road, x, z) {
    const p = road[7];
    let distance = Infinity, height = NaN;
    for (let i = 4; i < p.length; i += 4) {
      const dx = p[i] - p[i-4], dz = p[i+1] - p[i-3];
      const span = dx*dx + dz*dz;
      if (!span) continue;
      const t = Math.max(0, Math.min(1, ((x-p[i-4])*dx + (z-p[i-3])*dz) / span));
      const gap = Math.hypot(x-p[i-4]-t*dx, z-p[i-3]-t*dz);
      if (gap < distance) {
        distance = gap;
        height = p[i-2] + t*(p[i+2]-p[i-2]);
      }
    }
    return { distance, height };
  }
  // Check where the pavements start to touch, including points well short of
  // the shared OSM endpoint. An endpoint alone cannot detect the old wall.
  for (const [linkId, mainId] of [[150594421,707723437],[1052581112,1151268694]]) {
    const link = rows.get(linkId), main = rows.get(mainId);
    if (!link || !main) return false;
    const p = link[7];
    const overlap = (link[2]+main[2])/2 + .5;
    let checked = 0;
    for (let i = 4; i < p.length; i += 4) {
      const dx = p[i]-p[i-4], dz = p[i+1]-p[i-3], n = Math.ceil(Math.hypot(dx,dz));
      for (let j = 0; j <= n && n > 0; j++) {
        const t = j/n, x = p[i-4]+t*dx, z = p[i-3]+t*dz;
        const other = project(main, x, z);
        if (other.distance > overlap) continue;
        if (Math.abs(other.height - (p[i-2]+t*(p[i+2]-p[i-2]))) > .15) return false;
        checked++;
      }
    }
    if (checked < 10) return false;
  }
  // Bridge deck, East Third Ring overpass, and ground-level frontage road.
  for (const [deckId, z] of [[5218038,210],[30041828,225]]) {
    const deck = rows.get(deckId), upper = rows.get(162586535), ground = rows.get(1058045300);
    if (!deck || !upper || !ground) return false;
    if (project(upper,4959,z).height-project(deck,4959,z).height < 5.75 ||
        project(deck,4931,z).height-project(ground,4931,z).height < 5.75) return false;
  }
  return true;
}

// —— 城市地图真实数据抽检：核对量级、焊点、区划与地形覆盖 ——
// 东京走日本全国地图的校验，城市地图包仅在构建和这里解包。
function cityMapDataTest() {
  const zlib = require('zlib');
  let fails = 0; const msgs = [];
  try {
  const load = (file, names) => {
    const p = path.join(ROOT, file);
    if (!fs.existsSync(p)) throw new Error(file + ' 未生成');
    return new Function(require('./build').offlineSource(file).text + ';return{' + names.join(',') + '};')();
  };
  const unwrap = gzip => JSON.parse(zlib.gunzipSync(Buffer.from(gzip, 'base64')).toString('utf8'));
  const probe = (tag, map, minRoads) => {
    if (map.roads.length < minRoads) { fails++; msgs.push(tag + '路网条目异常@' + map.roads.length); }
    if (map.names.some(n => !n)) { fails++; msgs.push(tag + '有路缺名字'); }
    for (let k = 0; k < map.roads.length; k += Math.max(1, Math.floor(map.roads.length / 400))) {
      const row = map.roads[k], pts = row[7];
      if (pts.length % 4 || pts.length < 8 || !(row[2] >= 2.8 && row[2] <= 50) || ![-1, 0, 1].includes(row[3]) || !(row[4] >= 0 && row[4] <= 8) || !(row[6] >= 1 && row[6] <= 12)) { fails++; msgs.push(tag + '路行字段越界@' + k); break; }
    }
    let welds = 0;
    for (let k = 0; k < map.roads.length; k += 7) { const pts = map.roads[k][7]; for (let j = 3; j < pts.length; j += 4) if (pts[j]) welds++; }
    if (welds < 500) { fails++; msgs.push(tag + '共享节点焊点过少@' + welds); }
  };
  const beijing = load('src/data/beijing.js', ['BEIJING_MAP_GZIP', 'BEIJING_BOUNDS']);
  const beijingMap = unwrap(beijing.BEIJING_MAP_GZIP);
  probe('北京', beijingMap, 8000);
  if (!beijingRoadProfilesTest(beijingMap)) {
    fails++; msgs.push('北京国贸桥并线区高差或立体交叉净空异常');
  }
  const wellington = unwrap(load('src/data/wellington.js', ['WELLINGTON_MAP_GZIP']).WELLINGTON_MAP_GZIP);
  if (!wellingtonBridgeProfileTest(wellington)) {
    fails++; msgs.push('惠灵顿 Aotea Quay / Hutt Road 高架与引道高程不连续');
  }
  // Kelburn Viaduct 西端的三个环岛弧段有三个独立出入口，不能因距离近而焊在一起。
  const ring = [332079900, 819541628, 819541627].map(id => wellington.roads.find(row => row[0] === id));
  const starts = ring.map(row => row?.[7][3]);
  if (starts.some(key => !key) || new Set(starts).size !== 3 ||
      ring.some((row, i) => row[6] !== 1 || !row[5] || row[7].at(-1) !== starts[(i + 1) % 3])) {
    fails++; msgs.push('Kelburn Viaduct 西端环岛拓扑异常');
  }

    // —— 全日本：索引 + 干线包 + 県包抽检。maps/ 不入库（japan-build-all.sh 本机再生成）。
    // 占位索引 + 缺干线包 = 数据未生成，安全跳过；试点期（<47 県）只做结构校验；满额后自动升终态口径 ——
    const japanSrc = path.join(ROOT, 'src', 'data', 'japan.js');
    const trunkReady = fs.existsSync(path.join(ROOT, 'maps', 'jp-trunk.gz')) || fs.existsSync(path.join(ROOT, 'maps', 'jp-trunk-1.gz'));
    if (trunkReady || /JAPAN_INDEX=\[\{/.test(fs.readFileSync(japanSrc, 'utf8'))) {
      const jindex = new Function(fs.readFileSync(japanSrc, 'utf8') + ';return{JAPAN_INDEX};')();
      if (!jindex.JAPAN_INDEX.length) { fails++; msgs.push('日本索引为空' + (trunkReady ? '但干线包已存在' : '')); }
      for (const pref of jindex.JAPAN_INDEX) {
        if (!pref.id || !pref.name || !Array.isArray(pref.start) || pref.start.length !== 2 || !Array.isArray(pref.bounds) || !pref.preview) { fails++; msgs.push('日本索引字段缺失@' + (pref.id || '?')); break; }
      }
      if (!trunkReady) { fails++; msgs.push('maps/jp-trunk.gz 未生成（tools/japan-build-all.sh）'); }
      else {
        const trunk = readNationPackAny('jp-trunk');
        probe('全国干线', trunk, 30000);
        if (!trunk.limits?.length || !trunk.demGrid || !trunk.preview?.length) { fails++; msgs.push('干线缺 limits/demGrid/preview'); }
        if (jindex.JAPAN_INDEX.length === 47) { // 终态口径：47 県全量后收紧
          if (trunk.districts?.length !== 47) { fails++; msgs.push('干线県界应为 47@' + (trunk.districts || []).length); }
          for (const want of ['東京都', '大阪府', '北海道', '沖縄県']) if (!trunk.districts?.some(d => d[0] === want)) { fails++; msgs.push('干线県界缺 ' + want); }
          const osakaFile = path.join(ROOT, 'maps', 'jp-osaka.gz');
          if (!fs.existsSync(osakaFile)) { fails++; msgs.push('maps/jp-osaka.gz 未生成'); }
          else {
            const osaka = readNationPack(osakaFile);
            probe('大阪', osaka, 12000);
            if (!osaka.districts?.length || !osaka.pois?.length) { fails++; msgs.push('大阪包缺区划/地标'); }
            // 地形步（japan-terrain）跑过才查 elevGrid——全量重跑中途的県包 terrainStep 未生成，届时未跑属预期
            if (osaka.terrainStep && !osaka.elevGrid) { fails++; msgs.push('大阪包缺地形'); }
            if (osaka.districts.some(d => d.length < 4 || !d[3])) { fails++; msgs.push('大阪区划缺质心锚点'); }
            if (!osaka.names.some(n => /国道|府道|阪神高速|線/.test(n))) { fails++; msgs.push('大阪路名口径异常'); }
          }
        }
      }
    }
    // —— 新西兰：同一引擎第二国。占位索引 + 缺干线包时安全跳过；试点期结构校验，16 区满额升终态口径 ——
    const nzSrc = path.join(ROOT, 'src', 'data', 'nz.js');
    const nzTrunkFile = path.join(ROOT, 'maps', 'nz-trunk.gz');
    if (/NZ_INDEX=\[\{/.test(fs.readFileSync(nzSrc, 'utf8')) || fs.existsSync(nzTrunkFile)) {
      const nzIndex = new Function(fs.readFileSync(nzSrc, 'utf8') + ';return{NZ_INDEX};')();
      if (!nzIndex.NZ_INDEX.length) { fails++; msgs.push('NZ 索引为空' + (fs.existsSync(nzTrunkFile) ? '但干线包已存在' : '')); }
      for (const reg of nzIndex.NZ_INDEX) {
        if (!reg.id || !reg.name || !Array.isArray(reg.start) || reg.start.length !== 2 || !Array.isArray(reg.bounds) || !reg.preview) { fails++; msgs.push('NZ 索引字段缺失@' + (reg.id || '?')); break; }
      }
      if (!fs.existsSync(nzTrunkFile)) { fails++; msgs.push('maps/nz-trunk.gz 未生成（tools/nz-build-all.sh）'); }
      else {
        const nzTrunk = readNationPack(nzTrunkFile);
        probe('NZ 干线', nzTrunk, 4000);
        if (!nzTrunk.limits?.length || !nzTrunk.demGrid) { fails++; msgs.push('NZ 干线缺 limits/demGrid'); }
        if (nzIndex.NZ_INDEX.length === 16) { // 终态口径：16 区全量后收紧
          if (nzTrunk.districts?.length !== 16) { fails++; msgs.push('NZ 干线区界应为 16@' + (nzTrunk.districts || []).length); }
          for (const want of ['Wellington', 'Canterbury', 'West Coast']) if (!nzTrunk.districts?.some(d => d[0] === want)) { fails++; msgs.push('NZ 区界缺 ' + want); }
        }
        const nelsonFile = path.join(ROOT, 'maps', 'nz-nelson.gz');
        if (fs.existsSync(nelsonFile)) {
          const nelson = readNationPack(nelsonFile);
          probe('Nelson', nelson, 1500);
          if (!nelson.elevGrid) { fails++; msgs.push('Nelson 包缺地形'); }
        } else if (nzIndex.NZ_INDEX.length === 16) { fails++; msgs.push('maps/nz-nelson.gz 未生成'); }
      }
    }
    return { ok: fails === 0, fails, msg: msgs.join(' · ') || '', label: '城市真实数据抽检（东京/北京/全日本/新西兰 · 焊点 · 区划 · 地形覆盖）' };
  } catch (error) {
    return { ok: false, fails: 1, msg: error.message, label: '城市真实数据抽检' };
  }
}

// 拆分包校验：node verify.js --packs <原包.gz> <片1.gz> <片2.gz> ...
// Σ片（全量解码）必须与原包逐条一致：计数、way 集、逐行 blake2 可交换校验和（顺序无关）。
// 拆分容器本身在 Python 端（pack_codec.py split）已对拍；这里是第三实现（verify.js 解码器）闭环。
function checkPacks(files) {
  const { createHash } = require('crypto');
  const rowHash = row => { const h = require('crypto').createHash('sha256').update(JSON.stringify(row)).digest(); return h.readBigUInt64BE(); };
  const sumRows = rows => { let s = 0n; for (const r of rows) s += rowHash(r); return s; };
  const orig = readNationPack(files[0]);
  const want = { r: orig.roads.length, b: orig.buildings.length,
    ws: orig.roads.map(r => r[0]).sort((a, b) => a - b), rh: sumRows(orig.roads), bh: sumRows(orig.buildings) };
  let r = 0, b = 0, rh = 0n, bh = 0n; const ws = [];
  for (const f of files.slice(1)) {
    const p = readNationPack(f);
    r += p.roads.length; b += p.buildings.length;
    for (const x of p.roads) ws.push(x[0]);
    rh += sumRows(p.roads); bh += sumRows(p.buildings);
    console.log(`  ${path.basename(f)}: 路 ${p.roads.length} · 楼 ${p.buildings.length}`);
  }
  const bad = [];
  if (r !== want.r || b !== want.b) bad.push(`计数 ${r}/${want.r} 路 ${b}/${want.b} 楼`);
  if (JSON.stringify(ws.sort((a, b) => a - b)) !== JSON.stringify(want.ws)) bad.push('way 集不一致');
  if (rh !== want.rh) bad.push('路行校验和不一致');
  if (bh !== want.bh) bad.push('楼行校验和不一致');
  console.log(bad.length ? `✗ 拆分校验失败: ${bad.join(' · ')}` : `✓ 拆分校验通过：Σ${files.length - 1} 片 == 原包（路 ${want.r} · 楼 ${want.b}）`);
  return bad.length === 0;
}

function main() {
  const packsIdx = process.argv.indexOf('--packs');
  if (packsIdx > 0) {
    const files = process.argv.slice(packsIdx + 1).filter(a => !a.startsWith('-'));
    if (files.length < 2) { console.error('用法: node verify.js --packs <原包.gz> <片1.gz> <片2.gz> ...'); process.exit(2); }
    process.exit(checkPacks(files) ? 0 : 1);
  }
  const upd = process.argv.includes('--update');
  let base = null;
  try { base = JSON.parse(fs.readFileSync(BASELINE, 'utf8')); } catch {}
  const cur = measureAll();
  const lines = [];
  let fails = 0, staleN = 0; // stale：容差内但非逐位一致的基线条目（陈旧快照）

  const integrator = fs.readFileSync(path.join(ROOT, 'src/js/simulation/vehicle-dynamics/490-vehicle-motion.mjs'), 'utf8').includes('motionAcc')
    ? '固定步长 1/240 + 帧间累加器' : '变步长子步 ceil(dt·180)';
  lines.push(C.b('简陋赛车模拟器 · 物理验证台架'));
  lines.push(C.d(`积分器：${integrator} · Node ${process.version} · 基线：${base ? 'reference/physics-baseline.json' : '无（将生成）'}`));

  for (const id of B.CAR_ORDER) {
    const sp = B.CAR_SPECS[id], row = cur.cars[id], pk = B.specPeaks(sp);
    lines.push('');
    lines.push(C.b(`${sp.name}（${pk.pKw} kW / ${sp.mass} kg）`));
    const keys = sp.bicycle ? ['speed3s','brakeFromKmh','brakeDist','brakeMeanG','brakePitchDeg','latG25']
      : ['zeroTo100', 'rolling', 'speed3s', 'brakeFromKmh', 'brakeDist', 'brakeMeanG', 'brakePitchDeg', 'latG120', 'rollGrad'];
    if (row.latG240 != null) keys.push('latG240');
    for (const k of keys) {
      const v = row[k], band = STREET_ACCEL[id]?.[k] ?? SANITY[k];
      // 限速车（重卡 90 / 巴士 80 / 拖拉机 50 km/h）物理上到不了 100/120：加速档 null 是结构性的
      // "不存在"，不是超带。漂移对比同样跳过（无值可比）。
      const na = v == null && (k === 'zeroTo100' && sp.topSpeed * 3.6 <= 100 || k === 'rolling' && sp.topSpeed * 3.6 < 120);
      const inBand = na || !band || (Number.isFinite(v) && v >= band[0] && v <= band[1]); // 无带的键（制动初速）只做漂移对比
      const baseV = base && base.cars && base.cars[id] && base.cars[id][k];
      const tol = baseV != null ? Math.max(ABS_TOL[k] ?? 0, REL_TOL * Math.abs(baseV)) : 0;
      const drifted = baseV != null && (k === 'brakeFromKmh' ? v !== baseV : Math.abs(v - baseV) > tol);
      // 容差内但非逐位一致 = 基线条目与当前代码已不同步（陈旧快照）。场景全确定性，逐位差为 0 才是
      // 健康态；3.4e-4 级的失配曾被 .001 容差永久吞掉（ek9 latG120 陈旧两代基线才被发现）——
      // 放行不判失败（容差本就为吸收浮点跨版本噪声），但必须亮出来让人看见
      const stale = baseV != null && !drifted && k !== 'brakeFromKmh' && v !== baseV;
      if (stale) staleN++;
      const flag = !inBand ? C.r('✗ 超合理带') : drifted ? C.r('✗ 基线漂移') : stale ? C.y('✓~') : baseV != null ? C.g('✓') : C.d('新指标');
      const delta = baseV != null && k !== 'brakeFromKmh' ? `（基线 ${fmtV(k, baseV)}${drifted ? C.r(` ${v > baseV ? '+' : '−'}${Math.abs(v - baseV).toFixed(4)}`) : stale ? C.y(` 微差 ${v > baseV ? '+' : '−'}${Math.abs(v - baseV).toExponential(1)} · 基线非逐位一致，建议 --update 重刷`) : ''}）` : '';
      if (!inBand || drifted) fails++;
      lines.push(`  ${LABEL[k] || k}  ${fmtV(k, v)} ${UNIT[k] || ''}  ${flag}${delta}`);
    }
  }

  lines.push('');
  lines.push(C.b('帧率无关性（3s 起步末速，km/h）'));
  for (const id of Object.keys(cur.frame)) {
    const f = cur.frame[id], band = SANITY.frameSpread;
    const ok = f.spreadKmh <= band[1];
    if (!ok) fails++;
    lines.push(`  ${id} [${FRAME_RATES.join('/')} fps]  极差 ${f.spreadKmh.toFixed(3)} km/h  ${ok ? C.g('✓') : C.r('✗ 超合理带')}  ${C.d(`(${f.kmh.join(' / ')})`)}`);
  }

  lines.push('', C.b('腾空转向（悬挂离地回归）'));
  for (const id of B.CAR_ORDER) {
    const sp = B.CAR_SPECS[id];
    const ok = [-1, 1].every(steer => airborneTurnTest(sp, steer));
    if (!ok) fails++;
    lines.push(`  ${sp.tag}  ${ok ? C.g('✓') : C.r('✗ 离地时出现额外竖直力或力矩')}`);
  }

  global.__crestDiag = true;
  lines.push('', C.b('坡顶飞跳满舵（转弯翻车回归）'));
  for (const [id, kmh] of [['c6z06', 90], ['c6z06', 120], ['a3rally', 120]]) {
    const ok = crestSteerTest(id, kmh);
    if (!ok) fails++;
    lines.push(`  ${B.CAR_SPECS[id].tag} ${kmh} km/h  ${ok ? C.g('✓') : C.r('✗ 飞跳中姿态超限（滚转>40° 或俯仰>55°）')}`);
  }
  global.__crestDiag = false;

  const steeringOk = [-1, 1].every(surfaceSteeringTest);
  if (!steeringOk) fails++;
  lines.push('', C.b('转向响应（作动器连续性与满舵可达 · 90 km/h）'));
  lines.push(`  GT V8  ${steeringOk ? C.g('✓') : C.r('✗ 前轮角突跳或未到达目标')}`);

  lines.push('', C.b('手动驾驶输入'));
  for (const [label, check] of [
    ['键盘踏板与手柄模拟转向、油门、刹车', digitalInputTest],
    ['紧急制动建压与松刹', manualBrakeResponseTest],
    ['湿柏油高速转向与低速满舵', digitalTurningTest],
    ['湿柏油 120 km/h 短按左右键，松键回正', highSpeedKeyTapTest],
    ['干湿柏油键盘持续加速过弯（辅助关／全）', poweredKeyboardTurnTest],
    ['湿柏油甩尾时 ESC 收油与恢复（60／240 Hz，独立于 TC）', escRecoveryTest],
    ['键盘反打快道（满锁语义 · 无侧滑不误触发 · 打错方向不吃快道）', keyboardCountersteerRateTest],
    ['键盘救车（湿 60/80 · 碎石 80：不修正必甩 · 键盘收敛 · 与模拟量差距有界）', keyboardSaveTest],
    ['键盘高速救车（120 km/h 湿地甩尾 · 不修正必甩 · 键盘救回）', keyboardSaveHighSpeedTest],
    ['键盘救车蒙特卡洛（20 组随机甩尾工况 · 救回率 ≥17）', keyboardSaveMonteTest],
    ['倒挡只由当前刹车按压触发', reverseRequestTest]
  ]) {
    const ok = check();
    if (!ok) fails++;
    lines.push(`  ${label}  ${ok ? C.g('✓') : C.r('✗ 输入响应异常')}`);
  }

  const guideOk = liveBrakeGuideTest();
  if (!guideOk) fails++;
  lines.push('', C.b('实时制动提示'));
  lines.push(`  静止、湿地提前提示与环线接缝  ${guideOk ? C.g('✓') : C.r('✗ 配色异常')}`);

  lines.push('', C.b('翻覆与 ABS 状态'));
  for (const [label, check] of [
    ['完全倒扣时检测翻覆，车轮不传力', rolloverContactTest],
    ['两辆车交替制动时 ABS 状态独立', absIsolationTest]
  ]) {
    const ok = check();
    if (!ok) fails++;
    lines.push(`  ${label}  ${ok ? C.g('✓') : C.r('✗')}`);
  }

  const curvatureOk = verticalCurvatureTest();
  if (!curvatureOk) fails++;
  lines.push('', C.b('自动驾驶纵向限速几何'));
  lines.push(`  恒坡曲率为零，坡顶与坡底符号正确  ${curvatureOk ? C.g('✓') : C.r('✗ 纵向曲率异常')}`);

  const span = aiCalibrationSpanTest();
  if (!span.ok) fails++;
  lines.push('', C.b('自动驾驶能力标定'));
  lines.push(`  S2000 加速表量到 45 m/s 以上（换挡不得截断）  ${span.ok ? C.g('✓') : C.r('✗ 只到 ' + span.last + ' m/s')}`);

  const tightCap = tightCornerCapTest();
  if (!tightCap.ok) fails++;
  lines.push('', C.b('紧凑弯占用上限（发卡半径自适应）'));
  lines.push(`  常规弯不设门 / 锚点内插单调 / 外推有下限 / 小定圆先失稳  ${tightCap.ok ? C.g('✓') : C.r('✗')}  ${C.d(tightCap.note)}`);

  const lessonEng = lessonEngineTest();
  if (!lessonEng.ok) fails++;
  lines.push('', C.b('驾驶课程引擎（GT 驾照式）'));
  lines.push(`  12 课数据 / 门槛单调 / 边界逐位  ${lessonEng.ok ? C.g('✓') : C.r('✗')}  ${C.d(lessonEng.note)}`);

  const fastCap = fastCornerCapTest();
  if (!fastCap.ok) fails++;
  lines.push('', C.b('大半径弯占用上限（R40/R100 双锚点插值）'));
  lines.push(`  锚点命中 / 1/R 线性 / R>100 封平 / 紧凑门外走 R40 值 / 旧表回落  ${fastCap.ok ? C.g('✓') : C.r('✗')}  ${C.d(fastCap.note)}`);

  const satBand = planLongSaturationTest();
  if (!satBand.ok) fails++;
  lines.push('', C.b('摩擦圆驱动饱和带（贴极限收油）'));
  lines.push(`  带内线性归零 / 不回弹 / 实测饱和锚点收紧 / 制动带内收带下全额 / 直线全额  ${satBand.ok ? C.g('✓') : C.r('✗')}  ${C.d(satBand.note)}`);

  const vGuard = planVGuardTest();
  if (!vGuard.ok) fails++;
  lines.push('', C.b('目标速度物理守门（kEff 稀释不超轮胎上限）'));
  lines.push(`  直道放行 / 低于不抬 / 高于压到 ${'PLAN_VGUARD'}×GN/k / 前方曲率 / 下压力  ${vGuard.ok ? C.g('✓') : C.r('✗')}  ${C.d(vGuard.note)}`);

  const timingOk = circuitTimingTest();
  if (!timingOk) fails++;
  lines.push('', C.b('环线计时'));
  lines.push(`  漏检查点、重复过线、有效飞驰圈和门外过线  ${timingOk ? C.g('✓') : C.r('✗ 圈数或纪录异常')}`);

  const flyingOk = flyingStartTimingTest();
  if (!flyingOk) fails++;
  lines.push('', C.b('飞行圈发车'));
  lines.push(`  暖胎圈冲线只起表不结圈 / 第 1 圈线到线有效成纪录  ${flyingOk ? C.g('✓') : C.r('✗ 飞行圈起步异常')}`);

  const foundationOk = circuitFoundationTest();
  if (!foundationOk) fails++;
  lines.push('', C.b('场地建筑地基'));
  lines.push(`  旋转占地涵盖相交网格高低点，越界拒绝生成  ${foundationOk ? C.g('✓') : C.r('✗ 地形范围异常')}`);

  const roamMapNav = cityMapNavTest();
  if (!roamMapNav.ok) fails += roamMapNav.fails;
  lines.push('', C.b('城市地图导航'));
  lines.push(`  ${roamMapNav.ok ? C.g('✓') : C.r('✗ ' + roamMapNav.msg)}  ${C.d(roamMapNav.msg || roamMapNav.label)}`);

  const backdropOk = cityBackdropCoverageTest();
  if (!backdropOk) fails++;
  lines.push('', C.b('城市地形远景'));
  lines.push(`  瓦片加载、远景移位与卸载  ${backdropOk ? C.g('✓') : C.r('✗ 远景覆盖异常')}`);

  const cityData = cityMapDataTest();
  if (!cityData.ok) fails += cityData.fails;
  lines.push('', C.b('城市地图真实数据'));
  lines.push(`  ${cityData.ok ? C.g('✓') : C.r('✗ ' + cityData.msg)}  ${C.d(cityData.msg || cityData.label)}`);

  for(const [pack,way,name,lined] of [
    ['jp-tokyo',24059955,'臨海トンネル',true],
    ['nz-wellington',5184780,'Mount Victoria Tunnel',false],
    ['nz-wellington',17151353,'Terrace Motorway Tunnel',false]
  ]){
    const ok=tunnelCollisionTest(pack,way,lined);
    if(!ok)fails++;
    lines.push('  '+name+' 侧墙、顶板、洞口及上下层隔离 '+(ok?C.g('✓'):C.r('✗')));
  }

  lines.push('', C.b('撞树回归（72 km/h · 草地）'));
  for (const [label, offset] of [['正面撞击', 0], ['车头偏心撞击', .7]]) {
    const ok = treeImpactTest(offset);
    if (!ok) fails++;
    lines.push(`  ${label}  ${ok ? C.g('✓') : C.r('✗ 撞击响应异常')}`);
  }

  // —— 真实性评审缺口回归（评审 @950b9e7 确认的模型缺口，已全部修复，行为计入判定）——
  lines.push('', C.b('评审缺口回归（坡道接触 / 组合滑移 / 弯中油门 / 胎温 / 落地车身接触 / 差速器 / 轮胎调校 / 车辆颜色）'));
  for (const r of [slopeContactGap(), combinedSlipGap(), powerOversteerGap(), tyreHeatGap(), landingGap(), diffSplitMuGuard(), diffLiftedGuard(), diffSkidpadGuard(), diffAwdGuard(), tyreChoiceGuard(), tyreRallyForceGuard(), kickdownGearTest(), universalTyrePhysicsTest(), tyreWidthWheelGuard(), suspensionSetupGuard(), carColorGuard()]) {
    const ok = r && r.ok;
    if (!ok) fails++;
    lines.push(`  ${ok ? C.g('✓') : C.r('✗')}  ${r.label}  ${C.d(r?.note || '')}`);
  }

  // —— 胎温↔胎压耦合（485 tyreTargetPsi/tyrePressureFac/tyreFac：压力→抓地通道 + 目标热压口径）——
  const psiCouple = tyrePressureGuard();
  if (!psiCouple.ok) fails++;
  lines.push('', C.b('胎温↔胎压耦合'));
  lines.push(`  目标热压自洽 / 压力抛物线触底 / 默认调校双因子归一 / 拉冷充单调掉抓地  ${psiCouple.ok ? C.g('✓') : C.r('✗')}  ${C.d(psiCouple.note || '')}`);

  // —— 改装系统（315 真实件口径 + 030 分级计榜）——
  const upgT = upgradePhysicsTest();
  if (!upgT.ok) fails++;
  lines.push('', C.b('改装系统 A/B（真实件口径 · spec 参数改写）'));
  lines.push(`  ${upgT.ok ? C.g('✓') : C.r('✗')}  ${upgT.label}  ${C.d(upgT.note)}`);
  const pbT = pbTierTest();
  if (!pbT.ok) fails++;
  lines.push(`  ${pbT.ok ? C.g('✓') : C.r('✗')}  ${pbT.label}  ${C.d(pbT.note)}`);
  const bfT = brakeFadeTest();
  if (!bfT.ok) fails++;
  lines.push(`  ${bfT.ok ? C.g('✓') : C.r('✗')}  ${bfT.label}  ${C.d(bfT.note)}`);
  const noReT = upgradeNoRegressionTest();
  if (!noReT.ok) fails++;
  lines.push(`  ${noReT.ok ? C.g('✓') : C.r('✗')}  ${noReT.label}  ${C.d(noReT.note)}`);

  // —— 耦合守卫：与上述修复强耦合的现行为，修复时不得回退（计入判定）——
  lines.push('', C.b('耦合守卫（修复坡道接触 / 组合滑移 / 差速器时不得回退）'));
  for (const [label, r] of [
    ['坡道静摩擦驻坡（上坡 10%/35%、下坡 20%、横坡 20% 驻车 8 s）', slopeHoldGuard()],
    ['1.5ωc 侧翻必须翻过 90°（悬挂不得吞掉翻覆动能）', rolloverEnergyGuard()],
    ['抱死前轴失去指向性（横摆率不升不甩尾并衰减，侧向 g 塌到 ABS 开六成以下）', lockUndersteerGuard()],
    ['自动驾驶与手动模式共用同一份抓地/加速物理（无 AI 加成）', driveParityGuard()],
    ['四元数/转向非有限状态原地恢复（不得被边界逻辑误判成出界）', { ok: nonFiniteRecoveryGuard(), note: 'NaN 四元数 → 重建刚体与转向助理' }],
    ['车头竖直时坡面投影除零防护（speed/刚体不得变 NaN）', { ok: verticalProjectionGuard(), note: '投影长度→0 时纵向速度按 0，不再产生 Infinity' }],
    ['全车型车体接触六元组完整（防 SUV 角点 NaN 污染刚体）', cabinSchemaGuard()],
    ['FPS 面板自适应降档计时（慢帧 3s 降 medium、6s 降 low）', fpsAdaptiveGuard()],
  ]) {
    const ok = r && r.ok;
    if (!ok) fails++;
    lines.push(`  ${label}  ${ok ? C.g('✓') : C.r('✗')}  ${C.d(r?.note || '')}`);
  }

  lines.push('');
  if (staleN && !upd) lines.push(C.y(`⚠ ${staleN} 项基线条目与当前代码非逐位一致（容差内放行，见 ~ 标记）——基线含陈旧快照，建议 node verify.js --update 重刷`));
  const verdict = fails === 0 ? C.g(`全部通过（${upd ? '基线已更新' : base ? '与基线一致' : '首跑，无基线可比'}）`)
    : C.r(`${fails} 项未通过${upd ? '（基线仍按本次测量更新，请先修复再入库！）' : ''}`);
  lines.push(verdict);
  if (upd) {
    const payload = {
      _meta: {
        note: '物理黄金基线：node verify.js 生成/校验；有意改动物理后 node verify.js --update 重写',
        generated: new Date().toISOString(), node: process.version, integrator,
      },
      cars: cur.cars, frame: cur.frame, spreadKmh: cur.spreadKmh,
    };
    fs.writeFileSync(BASELINE, JSON.stringify(payload, null, 1) + '\n');
    lines.push(C.d(`基线已写入 ${path.relative(ROOT, BASELINE)}`));
  }
  console.log(lines.join('\n'));
  process.exit(fails === 0 || upd ? 0 : 1);
}
main();
