#!/usr/bin/env node
'use strict';
// ===== 无头漫游浸泡台架：全国地图 SOAK 自动驾驶，验证脱线护栏与导航跟线 =====
// 装配 = race.js 沙箱（物理/车/输入）+ wellington-seams.js 的全国图构建（真实 maps/nz-*.gz 路网包）。
// 物理：stepFleet（race.js --contacts 同口径），使用玩家车辆的分层接地和逐轮物理。
// 大脑：460 的 demoDrive → ai-drive roamDrive（与页面同一颗），导航 060 roam-nav（真实 A* + reroute），
//       SOAK 自动选 1.8–9 km 目的地连跑，stuck/reset/skip/offroute 事件进 soakApi 计数。
// --strict 额外检查非预期倒车脱困、复位、跳段和偏航。--region 使用对应大区的默认起点。
// 用法：node harness/roam-soak.js [--region northland] [--strict] [--minutes 6] [--car c6z06] [--x 165800] [--z -21500] [--json out.json] [--quiet]
// 车流随机路线：node harness/roam-soak.js --drive --region canterbury --seed 624030 --weather cloudy --car mt03 [--urban] [--traffic busy] [--seconds 240] [--json run.json]
// --urban 从街道密集区随机选起点。终点取直线 650–1400 米内的随机道路样点。
// 路口回归：node harness/roam-soak.js --ruahine [--dense] [--car r1] [--z -19160]

const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
// 进程级播种：漫游栈（roam-nav/ai-drive 等 ESM）跑在 Node realm，Math.random 是宿主的——
// 沙箱侧播种盖不到它们，这里直接换宿主实现保证 SOAK 选点可复现
{ const SEED = 20260621; let s = SEED;
  const rng = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  Math.random = rng; }
const ROOT = process.env.HARNESS_ROOT || (fs.existsSync(path.join(__dirname, '..', 'src', 'vendor', 'three.js')) ? path.join(__dirname, '..') : __dirname);
const offlineSource = () => require(path.join(ROOT, 'build')).offlineSource;
const readSrc = p => offlineSource()('src/' + p + '.js').text;

const argv = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) argv[a.slice(2)] = process.argv[i + 1] == null || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1], i += (argv[a.slice(2)] === true ? 0 : 1);
}
const MINUTES = Math.max(1, +(argv.minutes || 6));
const ruahine = !!argv.ruahine;
const region = ruahine ? 'wellington' : argv.region || 'wellington';
const entry = new Function(readSrc('data/nz')+';return NZ_INDEX')().find(r=>r.id===region);
if (!entry) throw Error('Unknown NZ region '+region);
const start = ruahine ? [166432,-19160] : argv.region ? entry.start : [165800,-21500];
let START_X = +(argv.x || start[0]), START_Z = +(argv.z || start[1]);

// ---------- 沙箱（与 race.js 同一装配） ----------
const fakeEl = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, style: {}, textContent: '', innerHTML: '', width: 0, height: 0, querySelector: () => null, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, setPointerCapture() {}, dataset: {}, addEventListener() {}, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }), focus() {}, appendChild() {}, blur() {}, get parentElement() { return this === fakeEl._pb ? null : (fakeEl._pb = fakeEl()) } });
const stored = new Map();
const sandbox = {
  console, Math, JSON, Float64Array, Float32Array, Int32Array, Uint8Array, Uint32Array, Int8Array, Int16Array, Uint16Array, ArrayBuffer, Map, Set, Promise, Error, TypeError, RangeError, isFinite, Number, String, Boolean, Array, Object, Date, RegExp, Symbol, Proxy, WeakMap, WeakSet, BigInt,
  performance: { now: () => 0 },
  process: { env: Object.assign({}, process.env) },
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
  weather: null,
};
sandbox.window = sandbox;
// 可复现：SOAK 选点走 Math.random，用 mulberry32 种子化（--seed N）
{ let s = (argv.seed != null ? +argv.seed : 20260621) >>> 0;
  const rng = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  sandbox.Math = Object.create(Math); sandbox.Math.random = rng; }
vm.createContext(sandbox);
require('./runtime').install(sandbox, ROOT);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/vendor/three.js'), 'utf8'), sandbox, { filename: 'three.js' });

// ---------- 环境桩（race.js 全套 + 漫游补桩） ----------
vm.runInContext('var fakeEl=' + fakeEl.toString() + ';', sandbox);
vm.runInContext(`
var stream=null;
var menuShow=()=>{},bindUI=()=>{},resize=()=>{},updateStageUI=()=>{};
var buildMap=()=>null,buildOverview=()=>null,buildBigMap=()=>{},bigMap=null,drawMapScene=()=>{};
var lineGuideTint=()=>{},buildLineGuide=()=>{},updateLineGuide=()=>{};
var lineGripFactor=null;
var navResetTrack=()=>{},navUpdate=()=>{},navClear=()=>{},navSetPOI=()=>{};
var roadClear=(x,z,margin)=>{const n=nearestRaw(x,z,1);return n.distance>((n.sample&&n.sample.w)||track.width)*.5+margin};
var inLake=(x,z)=>false;
var addSky=()=>{},envFromSky=()=>{},buildStreamBackdrop=()=>{},makeStream=()=>null,streamDispose=()=>{},streamInit=()=>{},placeLakes=()=>{};
var buildScenery=()=>{},buildProps=()=>{},placeRoamLakes=()=>{},buildRoamWorld=()=>{};
var setupChanged=()=>{},renderGarage=()=>{},showCarDetail=()=>{},hideCarDetail=()=>{},updateGarageTuningLines=()=>{};
var withDryParams=f=>typeof f==='function'?f():undefined;
var weatherStageReset=()=>{};
var updateHUD=()=>{},updateCps=()=>{},updateMinimap=()=>{},updateBigMap=()=>{};
var mapHold=()=>false;
var cameraMode=0;
var refreshGhost=()=>{};
var syncSettings=()=>{},saveSettings=()=>{};
var buildWellingtonLandmarks=()=>{};var WELLINGTON_LANDMARKS=[];
var navBuildRibbon=()=>({dispose(){}});var navRemoveRibbon=()=>{};
var CORRIDOR_prepare=null;
var NZ_PROFILE_TILES=null;
var IMAGERY={ok:false};
var t=s=>typeof s==='string'?s:s&&s.key||'';var trName=s=>s;var nameAliases=()=>[];var foldSearchChars=s=>s;
var trafficAvailable=()=>false; // 无头无交通：车 reset 的交通态检查直落 false
var ROAM={pois:[]}; // POI 注册表：navSetTarget 按 poiIdx 回查（SOAK 用 -1=自定义点，数组空即可）
`, sandbox, { filename: 'stubs.js' });

// ---------- 按构建顺序加载游戏模块（race.js 全套） ----------
const MODULES = [
  'src/js/application/010-base.js',
  'src/js/world/track/014-circuit-elevation.js',
  'src/js/world/track/015-laguna.js', 'src/js/world/track/016-okayama.js', 'src/js/world/track/017-fuji.js',
  'src/js/world/track/018-bathurst.js', 'src/js/world/track/019-spa.js', 'src/js/world/track/019-suzuka.js', 'src/js/world/track/019-interlagos.js',
  'src/js/world/track/020-nordschleife.js', 'src/js/world/track/020-goldenport.js',
  'src/js/world/track/040-route-circuit.js',
  'src/js/world/track/050-route-long.js',
  'src/js/world/track/020-circuit-venues.js',
  'src/js/world/terrain/052-landform.js', 'src/js/world/terrain/054-profile-terrain.js',
  'src/js/world/track/020-stages.js',
  'src/js/world/track/020-default-stages.js',
  'src/js/application/030-state.js', 'src/js/infrastructure/storage/records.js',
  'src/js/world/track/110-track.js',
  'src/js/world/track/120-stage.js',
  'src/js/world/terrain/130-ground.js',
  'src/js/presentation/three-renderer/140-textures.js',
  'src/js/world/150-world.js',
  'src/js/world/151-circuit-venue.js', 'src/js/world/152-circuit-buildings.js',
  'src/js/presentation/three-renderer/320-car-object.js',
  'src/js/presentation/hud/545-garage.js',
  'src/js/application/driver/400-ai-mode.js', 'src/js/application/race/415-school.js', 'src/js/world/track/420-long-surfaces.js',
  // 460-ai-drive 移到漫游栈后加载：createRoamDrive 在创建时即解构 deps.nav（getter 立即求值），
  // 须等 060 的 nav 就位——页面构建序同样是 060 先于 460
  'src/js/application/race/465-rivals.js', 'src/js/infrastructure/network/466-netplay.js', 'src/js/application/input/472-input.js', 'src/js/application/race/480-race.js',
  'src/js/application/477-flight.js', 'src/js/application/player-motion.js',
  'src/js/presentation/hud/540-car-ui.js',
];
for (const m of MODULES) {
  const p = path.join(ROOT, m);
  if (!fs.existsSync(p)) { console.error('# 缺模块 ' + m); process.exit(1); }
  vm.runInContext(fs.readFileSync(p, 'utf8'), sandbox, { filename: m });
}

// ---------- 渲染单例桩 ----------
vm.runInContext(`
renderer={shadowMap:{needsUpdate:false},render(){},setSize(){},domElement:fakeEl(),capabilities:{isWebGL2:true},outputColorSpace:0};
camera={far:800,near:.1,position:{x:0,y:0,z:0,set(){},copy(){}},updateProjectionMatrix(){},fov:68};
sun={position:{x:0,y:0,z:0,set(){}},color:{set(){},copy(){},r:1,g:1,b:1},intensity:1,shadow:{camera:{far:330},updateProjectionMatrix(){}}};
scene={add(){},remove(){},fog:{color:{set(){},copy(){}}},environment:null,background:null,traverse(){}};
particles={emit(){},clear(){}};
audio={beep(){},volume(){},pause(){},resume(){}};
var DT=1/60;
`, sandbox, { filename: 'globals.js' });

// ---------- 全国图构建（wellington-seams.js 同款装配：真实路网包） ----------
vm.runInContext(`
if(typeof TILE==='undefined')globalThis.TILE=160;
if(typeof LONG_CHUNK==='undefined')globalThis.LONG_CHUNK=100;
if(typeof FINE_CELL==='undefined')globalThis.FINE_CELL=2.5;
if(typeof samplesNear==='undefined')globalThis.samplesNear=(x,z,r,out,tr)=>citySamplesNear(x,z,r,out,tr||globalThis.game.track);
if(typeof NZ_INDEX==='undefined')globalThis.NZ_INDEX=[];
`, sandbox, { filename: 'nation-pre.js' });
for (const n of ['nz-sh-refs', 'nz-road-tags', 'nz-road-widths', 'nz-hill-profiles', 'wellington', 'wellington-districts', 'wellington-terrain', 'wellington-terrain-fine', 'nz-huka', 'nz-scenic-dem', 'nz-landmark-dem']) {
  const p = path.join(ROOT, 'src/data', n + '.js');
  if (fs.existsSync(p)) vm.runInContext((ruahine || argv.region) ? readSrc('data/' + n) : fs.readFileSync(p, 'utf8'), sandbox, { filename: 'data/' + n });
  else console.error('# 缺数据文件 ' + n + '（跳过）');
}
for (const m of ['js/world/streaming/212-stream-tile', 'js/world/streaming/210-stream-road-deck', 'js/world/road-network/059-openworld-track', 'js/world/road-network/061-junctions', 'js/world/road-network/061-city', 'js/world/road-network/061-wellington']) {
  vm.runInContext(readSrc(m), sandbox, { filename: m });
}
// 061-japan 切片（seams 同款：整段在上下文顶层执行，截到 makeNationWorld 内的 return N;，
// 补 landmarkGround shim 并以 return Object.assign 收尾闭合函数体，最后调用 makeNationWorld）
{
  const nation = readSrc('js/world/road-network/061-japan');
  const code = [
    nation.slice(0, nation.indexOf('  return N;')),
    `N.landmarkGround=(track,detail,x,z,cell,radius)=>{throw new Error('headless: landmarkGround 不需要')};`,
    'return Object.assign(N,{game,cityIntersectionHeight,desired,prefDistance,projectNz,mergedMap,refreshLayers,buildTrack,buildCityOverlay,cityToNation,decodeRoute,nationPackLoad,near(t2,x,z){game.track=t2;ROAM_ROADS=t2.roads;return cityNearest(x,z)},route(t2,a,b){game.track=t2;ROAM_ROADS=t2.roads;return cityNavPath(a,b)}});}',
    'var NATION=makeNationWorld({key:"nz",index:NZ_INDEX,aeqd:{lat0:-41.5,lon0:172.8}});',
  ].join('\n');
  vm.runInContext(code, sandbox, { filename: '061-japan-slice.js' });
}
// 装载路网包并建图（惠灵顿地区）
vm.runInContext(`
var __zlibPack=null;
`, sandbox, { filename: 'nation-pre2.js' });
// zlib 不在沙箱：包解码在 Node 侧做，字节经 globalThis 传进去
function loadPack(id) {
  const buf = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'maps', 'nz-' + id + '.gz')));
  return sandbox.__decodePackBytes(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
// nationDecodePack 暴露在 N 的返回值里（seams 同款）
const decode = vm.runInContext('typeof nationDecodePack==="function"?nationDecodePack:null', sandbox);
if (!decode) { console.error('# nationDecodePack 未暴露'); process.exit(1); }
sandbox.__decodePackBytes = decode;
const N = vm.runInContext('NATION', sandbox);
N.trunk = loadPack('trunk');
N.resident = [region];
N.packs.set(region, loadPack(region));
if (ruahine || argv.region) {
  N.dem900 = loadPack('dem-900');
}
if (ruahine || argv.region === "wellington") {
  const overlay = N.cityOverlays[0], gzip = vm.runInContext('WELLINGTON_MAP_GZIP', sandbox);
  overlay.api.map = JSON.parse(zlib.gunzipSync(Buffer.from([gzip].flat().join(''), 'base64')));
  overlay.data = N.buildCityOverlay(overlay);
}
if (argv.drive) {
  if (!argv.region || ruahine) throw Error('--drive requires --region and cannot use --ruahine');
  if (!['dry','cloudy','wet','rain'].includes(argv.weather||'rain') ||
      !['light','normal','busy'].includes(argv.traffic||'normal') ||
      !Number.isSafeInteger(Number(argv.seed??20260621)) ||
      !(Number(argv.seconds??420)>0 && Number.isFinite(Number(argv.seconds??420))))
    throw Error('Invalid --weather, --traffic, --seconds or --seed');
  const bytes = id => zlib.gunzipSync(fs.readFileSync(path.join(ROOT,'maps','nz-'+id+'.gz')));
  N.streets = sandbox.RallyRuntime.nzStreetIndex(JSON.parse(bytes('streets')),160);
  const addresses = Uint8Array.from(bytes('addr-'+region)).buffer;
  N.addrPacks.set(region,vm.runInContext('nationDecodeAddrPack',sandbox)(addresses));
  const random = vm.runInContext('mulberry32',sandbox)(Number(argv.seed??20260621));
  if (argv.urban) {
    // Sample streets in dense 1 km squares to exercise NPC interactions.
    const cells = new Map();
    for (const street of N.addrPacks.get(region).streets) {
      const x=street.at(-2), z=street.at(-1), key=Math.floor(x/1000)+','+Math.floor(z/1000);
      if (!cells.has(key)) cells.set(key,[]);
      cells.get(key).push([x,z]);
    }
    const streets=[...cells.values()].filter(rows=>rows.length>=30).flat();
    if (!streets.length) throw Error('No dense streets in '+region);
    [START_X,START_Z]=streets[Math.floor(random()*streets.length)];
  } else {
    const roads = N.packs.get(region).roads.filter(r=>r[7].length>=12);
    const row = roads[Math.floor(random()*roads.length)][7];
    const i = 4*Math.floor(random()*row.length/4);
    START_X=row[i]; START_Z=row[i+1];
  }
}
N.refreshLayers();

// ---------- 建图 + 车辆 + 导航 + 自动驾驶 ----------
(async () => {
  const map = N.mergedMap(false, START_X, START_Z);
  if (ruahine || argv.region) {
    map.buildings = [];
    if (argv.dense) map.profileCenter = ruahine ? { x:166425, z:-19045 } : { x:START_X, z:START_Z };
  }
  sandbox.built = await N.buildTrack(map);
  vm.runInContext(`
    game.track=built.track;ROAM_ROADS=built.track.roads;cityApi=Object.assign({},NATION.api);
    game.track.roam=true; // 460 的 demoDrive 按 track.roam 分发到 roamDrive
    // 导航目标使用地形高度，车轮另走分层路面查询。
    groundHeight=(x,z)=>NATION.terrain?NATION.terrain(x,z):0;
  `, sandbox);
  const S = vm.runInContext('built.track.samples', sandbox);
  if (!S || !S.length) { console.error('# 建图失败：无样点'); process.exit(1); }
  const roadCount = vm.runInContext('built.track.roads.length', sandbox);
  if (!argv.quiet) console.log(`# 全国图就绪：样点 ${S.length} · 路 ${roadCount}`);

  // 出生点：找 START 附近等级最高的普通路样点
  const spawn = await vm.runInContext(`(function(){
    const S=game.track.samples,roads=game.track.roads,px=${START_X},pz=${START_Z};
    let best=-1,score=Infinity;
    for(let i=0;i<S.length;i++){
      const p=S[i].p,d=(p.x-px)*(p.x-px)+(p.z-pz)*(p.z-pz);
      if(d>score)continue;
      const rd=roads[S[i].road];
      if(!rd||rd.rank>=8||rd.roundabout||rd.structure||rd.passage)continue;
      if(game.track.junctionBySample&&game.track.junctionBySample.has(i))continue;
      score=d;best=i;
    }
    return best;
  })()`, sandbox);
  if (spawn < 0) { console.error('# 出生点未找到（附近无普通路）'); process.exit(1); }

  // 车 + 输入 + race（race.update 在漫游态的物理路径）
  vm.runInContext(`
    settings.car=${JSON.stringify(argv.car || (ruahine ? 'r1' : 'c6z06'))};
    car=makeCar();car.setType(settings.car);car.reset(${spawn});
    input=makeInput();race=makeRace();
    demo.on=true;settings.drive='auto';
  `, sandbox);

  // 060 roam-nav 壳：deps getter 引用沙箱全局（nation env 已就位）。壳内 const 解构是脚本作用域，
  // 追加一行挂到 globalThis，460 的 get nav() getter 与主循环才能读到
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/js/world/road-network/060-roam-nav.js'), 'utf8')
    + '\n;globalThis.nav=nav;globalThis.soakApi=soakApi;globalThis.navUpdate=navUpdate;globalThis.soakTick=soakTick;globalThis.navSetTarget=navSetTarget;'
    + 'if(!nav)throw new Error("060 装载后 nav 缺失");if(!globalThis.nav)throw new Error("globalThis.nav 挂载失败");',
    sandbox, { filename: '060-roam-nav.js' });
  // 460 现在才装：deps.nav 的 getter 能解析到 060 的 const nav
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/js/application/driver/460-ai-drive.js'), 'utf8'), sandbox, { filename: '460-ai-drive.js' });

  // 直接按平面最近点取高会把桥下的车辆抬到桥面。沿用玩家的逐轮分层接地。
  vm.runInContext(`
    stream={};
    tileHeightAt=(x,z)=>cityGroundHeight(x,z,null,game.track,cityApi);
    game.stageDef??={power:1};
    if(!Number.isFinite(game.stageDef.power))game.stageDef.power=1;
  `, sandbox);

  if (ruahine) {
    const report = vm.runInContext(`(()=>{
      const fort=built.map.pois.find(p=>p[0]==='Fort Ballance');
      if(!fort)throw Error('Fort Ballance missing');
      navSetTarget(fort[1],fort[2],fort[0]);
      const world={motionAcc:0},dt=1/60;
      const r={car:settings.car,closest:Infinity,minKmh:Infinity,maxRollDeg:0,reverseFrames:0,exited:false};
      for(let i=0;i<45*60&&nav.active;i++){
        const x0=car.position.x,z0=car.position.z;
        navUpdate(dt);
        const motion=preparePlayerMotion(dt);
        stepFleet(world,[motion],dt);
        finishPlayerMotion(motion,dt);
        const {x,y,z}=car.position;
        if(!Number.isFinite(x+y+z+car.speed)||window.__nanRecoveries||Math.hypot(x-x0,z-z0)>2)
          throw Error('invalid state or reset at frame '+i);
        const d=Math.hypot(x-166419,z+19049);
        if(d<15){
          if(d<r.closest)r.remainingKm=(nav.total-nav.cum[nav.ptr])/1000;
          r.closest=Math.min(r.closest,d);
          r.minKmh=Math.min(r.minKmh,Math.abs(car.speed)*3.6);
          r.maxRollDeg=Math.max(r.maxRollDeg,Math.abs(car.roll)*180/Math.PI);
          if(car.roamAutoReverse||car.speed<-.1)r.reverseFrames++;
        }
        // 沿 Wellington Road 驶过分叉后结束，排除原地停住和绕路跳过采样点。
        if(Math.hypot(x-166545,z+19017)<15){r.exited=true;break}
      }
      return r;
    })()`, sandbox, { filename: 'ruahine-ride.js' });
    const ok = report.exited && report.closest < 8 && report.minKmh > 1 &&
      report.maxRollDeg < 55 && report.reverseFrames === 0;
    console.log('Ruahine Street → Fort Ballance', JSON.stringify({ ok, ...report }));
    if (argv.json) fs.writeFileSync(argv.json, JSON.stringify({ ok, ...report }, null, 2));
    if (!ok) throw Error('Ruahine Street junction drive failed');
    return;
  }

  if (argv.drive) {
    const traffic = readSrc('js/application/driver/461-traffic');
    const climate = readSrc('js/application/weather/476-weather');
    const part = (s,a,b) => {
      const from=s.indexOf(a), to=s.indexOf(b,from+1);
      if(from<0||to<0)throw Error('Missing source boundary '+a+' / '+b);
      return s.slice(from,to);
    };
    vm.runInContext([
      part(traffic,'function trafficAddresses(', 'function trafficView('),
      part(traffic,'function prepareTrafficMotion(', 'function roadEvent('),
      part(climate,'const SURFACE_BASE=', 'const WEATHER_MODES='),
      'var dryLock=0;',
      part(climate,'function applySurfaceWetness()', 'function withDryParams(')
    ].join('\n'),sandbox);
    sandbox.options={region,urban:!!argv.urban,seed:Number(argv.seed??20260621),weather:argv.weather||'rain',
      traffic:argv.traffic||'normal',seconds:Number(argv.seconds??420)};
    const result=vm.runInContext(fs.readFileSync(path.join(__dirname,'traffic-drive.js'),'utf8'),sandbox,{filename:'traffic-drive.js'});
    const {trace,stops,...summary}=result;
    console.log(JSON.stringify(summary));
    if(argv.json)fs.writeFileSync(argv.json,JSON.stringify(result,null,2));
    if(!result.ok)process.exitCode=1;
    return;
  }

  // 主循环
  const DT = 1 / 60, SIM_SECONDS = MINUTES * 60;
  const startInfo = vm.runInContext(`
    demo.on=true;settings.drive='auto';
    window.__roamDbg=e=>{globalThis.__lastGuard=e}; // 护栏调试钩子（ai-drive 里 __roamDbg 门控）
    window.SOAK.start();
    ({soakOn:window.SOAK.on,navActive:nav.active,dest:nav.goal?nav.goal.n:null,
      km:nav.cum?+(nav.cum[nav.cum.length-1]/1000).toFixed(2):0});
  `, sandbox);
  if (!argv.quiet) console.log('# SOAK 启动：', JSON.stringify(startInfo));
  const report = await vm.runInContext(`(async function(){
    const DT=1/60,steps=${Math.round(SIM_SECONDS / DT)};
    const S=game.track.samples,roads=game.track.roads;
    const world={motionAcc:0};
    let waterFrames=0,kmDriven=0,maxY=0,minY=0,maxCrossTrack=0;
    const trace=[];
    let navNow=0;
    // —— 强制脱线实验（--force-offroute）：t=60s 把车横移 80m 离开路线，量护栏的兜回时间 ——
    const forceAt=${argv['force-offroute'] ? 3600 : -1};
    let previousResets,forcedAt=-1,recoveredAt=-1,forcedFrom=null;const forcedTrace=[];
    for(let k=0;k<steps;k++){
      const dt=DT;
      soakTick(dt);            // SOAK：空闲时选下一目的地
      navUpdate(dt);
      if(k===forceAt&&nav.active){ // 搜一个真·水面落点（terrain<0.2）：垂直航向 100-3000m 步进扫描，
        // 反方向兜底；CBD 网格里 80-400m 会被 navUpdate 的指针重锚优雅吸收——护栏只该在
        // 「重锚够不着、reroute 救不回」的水面级脱线出手
        const yaw=game.car.yaw,px=car.position.x,pz=car.position.z,dirY=yaw+Math.PI/2;
        const terrain=NATION.terrain||(() => 1);
        let bx=null,bz=null;
        outer: for(const sgn of[1,-1])for(let d=100;d<=3000;d+=100){
          const tx=px+Math.cos(dirY)*d*sgn,tz=pz-Math.sin(dirY)*d*sgn;
          if(terrain(tx,tz)<0.2){bx=tx;bz=tz;break outer}
        }
        if(bx==null){bx=px+Math.cos(dirY)*1200;bz=pz-Math.sin(dirY)*1200}
        forcedFrom={x:+px.toFixed(0),z:+pz.toFixed(0),water:+terrain(bx,bz).toFixed(2)};
        car.position.x=bx;car.position.z=bz;
        // 物理真身是 rb.p：只改 position 会在下一步被 rb 拉回原位（实测踩坑）
        if(car.rb){car.rb.p[0]=bx;car.rb.p[2]=bz;car.rb.p[1]=Math.max(1,car.rb.p[1]);
          car.rb.v[0]=0;car.rb.v[1]=0;car.rb.v[2]=0;car.rb.w[0]=0;car.rb.w[1]=0;car.rb.w[2]=0}
        car.speed=0;forcedAt=k;previousResets=window.SOAK.offroute||0;
      }
      if(forcedAt>0&&recoveredAt<0&&k<forcedAt+7200)nav.offT=0; // 冻结 reroute 逃生门：模拟水面/建筑内 A* 救不回的场景，专测护栏
      if(forcedAt>0&&recoveredAt<0&&k<forcedAt+1800){ // 搁浅保持 30s：每帧清速度（车轮空转但不位移，等效水面/建筑内）
        car.speed=0;
        if(car.rb){car.rb.v[0]=0;car.rb.v[1]=0;car.rb.v[2]=0;car.rb.w[0]=0;car.rb.w[1]=0;car.rb.w[2]=0}
      }
      const motion=preparePlayerMotion(dt);
      if(forcedAt>0&&recoveredAt<0){
        // 恢复 = 护栏完成过一次复位（offroute 事件=复位已执行，定义即「兜回路线」）
        if(window.SOAK.offroute>previousResets)recoveredAt=k;
      }
      if(forcedAt>0&&k>forcedAt&&k<=forcedAt+240){ // teleport 后逐帧 dump（4s），看护栏累积分支的真实走向
        const g=window.__lastGuard||{};
        const rtSame=nav.route===window.__lastRoute;window.__lastRoute=nav.route;
        forcedTrace.push({t:+((k-forcedAt)*DT).toFixed(2),ct:g.ct,win:g.win,pre:g.pre,post:g.post,
          revT:g.revT,offLine:g.offLine,rtSame,routeLen:nav.route?nav.route.length:0});
      }
      stepFleet(world,[motion],dt);
      finishPlayerMotion(motion,dt);
      if(car.position.y<0.2&&car.offroad)waterFrames++;
      kmDriven+=Math.abs(car.speed)*dt;
      if(nav.active)maxCrossTrack=Math.max(maxCrossTrack,Math.abs(nav.pilot?.crossTrack??0));
      if(window.__nanRecoveries)throw Error('vehicle recovery after invalid state');
      if(car.position.y>maxY)maxY=car.position.y;
      if(car.position.y<minY)minY=car.position.y;
      if(k%1800===0)trace.push({t:+(k*DT).toFixed(0),x:+car.position.x.toFixed(0),z:+car.position.z.toFixed(0),
        y:+car.position.y.toFixed(1),v:+Math.abs(car.speed).toFixed(1),surf:motion.surface,ct:nav.pilot?.crossTrack,roll:car.roll,goal:nav.pilot?.speedGoal,
        thr:+(motion.controls.throttle||0).toFixed(2),brk:+(motion.controls.brake||0).toFixed(2),
        str:+(motion.controls.steer||0).toFixed(2),rev:!!game.car.roamAutoReverse,
        rd:ROAM_ROADS[S[car.trackIndex]?.road]?.label||''});
      if(!isFinite(car.position.x+car.position.y+car.position.z+car.speed))return {fail:'NaN @step '+k};
    }
    return {waterFrames,maxCrossTrack,maxY:+maxY.toFixed(2),minY:+minY.toFixed(2),
      pos:{x:+car.position.x.toFixed(0),z:+car.position.z.toFixed(0),y:+car.position.y.toFixed(1),v:+Math.abs(car.speed).toFixed(1)},
      forced:{at:forcedAt>0?+(forcedAt*DT).toFixed(1):null,from:forcedFrom,
        recoveredAt:recoveredAt>forcedAt?+Math.max(0.1,(recoveredAt-forcedAt)*DT).toFixed(1):null,
        offrouteEvents:window.SOAK.spots.filter(s=>s.k==='offroute').length,
        trace:forcedTrace},
      kmDriven:+(kmDriven/1000).toFixed(2),trace};
  })()`, sandbox);
  if (report.fail) throw Error(report.fail);
  const R = JSON.parse(JSON.stringify(report));
  if (!argv.quiet) for (const r of R.trace)
    console.log(`  t=${String(r.t).padStart(3)}s v=${String(r.v).padStart(5)} thr=${r.thr} brk=${r.brk} str=${r.str} rev=${r.rev ? 1 : 0} ${r.surf.padEnd(6)} ${r.rd.slice(0, 26)}`);
  const st = vm.runInContext('window.SOAK.status()', sandbox);
  console.log(`# SOAK: routes=${st.routes} km=${st.km} stuck=${st.stuck} resets=${st.resets} skips=${st.skips} offroute=${st.offroute} picks=${st.picks} fail=${st.pickFail} · 终点 y=${R.pos.y} v=${R.pos.v}`);
  const hist = vm.runInContext('JSON.parse(JSON.stringify(window.SOAK.hist))', sandbox);
  for (const h of hist.slice(-6)) console.log(`# 路线${h.n} → ${h.dest.n} · 计划 ${h.km}km · ${h.stuck || 0}stuck ${h.resets || 0}reset ${h.skips || 0}skip ${h.offroute || 0}offroute`);
  const spots = vm.runInContext('JSON.parse(JSON.stringify(window.SOAK.spots))', sandbox);
  const kinds = {};
  for (const s of spots) kinds[s.k] = (kinds[s.k] || 0) + 1;
  console.log('# 事件分布:', JSON.stringify(kinds));
  for (const s of spots.slice(-8)) console.log(`# 事件 ${s.k} @ ${s.rd || '?'} (${s.x.toFixed ? s.x.toFixed(0) : s.x},${s.z.toFixed ? s.z.toFixed(0) : s.z})`);
  // —— 判决 ——
  const fails = [];
  if (argv.strict && (kinds.uturn || st.stuck || st.resets || st.skips || st.offroute > (argv['force-offroute'] ? 1 : 0) || st.offroad))
    fails.push('发生非预期脱困或偏航');
  if (!st.routes && R.kmDriven < 2) fails.push(`未完成路线且行驶里程不足（routes=0，${R.kmDriven}km）`);
  if (st.stuck > 120) fails.push(`stuck 事件过多（${st.stuck}）：疑似反复卡死不恢复`);
  if (R.waterFrames > 600) fails.push(`落水帧过多（${R.waterFrames}）：脱线护栏未兜住`);
  if (argv['force-offroute']) {
    if (!R.forced.recoveredAt) fails.push(`强制脱线后未恢复（从 ${JSON.stringify(R.forced.from)} 出发 ${MINUTES * 60 - 60}s 内没回到路线）`);
    else console.log(`# 强制脱线实验：t=60s 移出路线 → ${R.forced.recoveredAt}s 后触发恢复，护栏复位 ${R.forced.offrouteEvents} 次`);
    if (!argv.quiet) for (const r of R.forced.trace) console.log(`  +${String(r.t).padStart(5)}s 横偏 ${r.ct}m 窗口距离 ${r.win}m 偏航计时 ${r.post}s`);
  }
  // 停滞点诊断：终态车若不动，报最近样点是否在 junction（判「路网真卡点」还是「物理伪影」）
  if (R.pos.v < 1) {
    const diag = vm.runInContext(`(function(){
      const tr=game.track,n=cityNearest(car.position.x,car.position.z);
      const i=n&&n.index,grp=i!=null&&tr.junctionBySample?tr.junctionBySample.get(i):null;
      return {idx:i,junction:!!grp,grpSize:grp?grp.length:0,rd:ROAM_ROADS[tr.samples[i]?.road]?.label||'?',
        dist:+(n&&n.distance!=null?n.distance:-1).toFixed(2),routeLeft:nav.active?+(nav.total-nav.cum[nav.ptr||0]).toFixed(0):null};
    })()`, sandbox);
    console.log('# 停滞诊断:', JSON.stringify(diag));
  }
  console.log((fails.length ? 'FAIL ' : 'OK ') + `sim ${MINUTES}min · routes=${st.routes} km=${+st.km.toFixed(2)} stuck=${st.stuck} offroute=${st.offroute || 0} water=${R.waterFrames}f`);
  for (const f of fails) console.log('  ✗ ' + f);
  if (argv.json) fs.writeFileSync(argv.json, JSON.stringify({ ok: !fails.length, fails, soak: st, spots, report: R }, null, 1));
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('# 台架异常', e); process.exit(1); });
