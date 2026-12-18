#!/usr/bin/env node
'use strict';
// ===== 无头客机:加入联机房间并自动驾驶(真人玩家的"机器人替身",也用于调试/E2E) =====
// 用法:node harness/net-guest.js --code XXXXX [--url ws://127.0.0.1:8150/ws] [--stage goldenport]
//                [--car c6z06] [--name 名字] [--dur 120] [--quiet]
// 连上中继→入房→等房主 start→race.start→按 race.update 泵帧(demo.on 自动驾驶经 input.state 上行);
// 期间周期打印名次/贴合,完赛或 --dur 到点退出。沙箱口径与 harness/race.js 一致。

const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.HARNESS_ROOT || (fs.existsSync(path.join(__dirname, '..', 'src', 'vendor', 'three.js')) ? path.join(__dirname, '..') : __dirname);
const argv = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) argv[a.slice(2)] = process.argv[i + 1] == null || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1], i += (argv[a.slice(2)] === true ? 0 : 1);
}
const CODE = String(argv.code || '').toUpperCase();
const URL = argv.url || (typeof window !== 'undefined' && window.NET_RELAY ? '' : '') || null;
const STAGE = argv.stage || 'goldenport', DUR = +(argv.dur || 180);
if (!CODE) { console.error('# 需要 --code'); process.exit(1); }

const fakeEl = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, style: {}, textContent: '', innerHTML: '', width: 0, height: 0, querySelector: () => null, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, setPointerCapture() {}, dataset: {}, addEventListener() {}, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }), focus() {}, appendChild() {}, blur() {}, get parentElement() { return this === fakeEl._pb ? null : (fakeEl._pb = fakeEl()) } });
const stored = new Map();
const relayArg = argv.url ? '&relay=' + encodeURIComponent(argv.url) : '';
const sandbox = {
  console, Math, JSON, Float64Array, Float32Array, Int32Array, Uint8Array, Uint32Array, Int8Array, Int16Array, Uint16Array, ArrayBuffer, Map, Set, Promise, Error, TypeError, RangeError, isFinite, Number, String, Boolean, Array, Object, Date, RegExp, Symbol, Proxy, WeakMap, WeakSet, BigInt,
  performance: { now: () => performance.now() },
  process: { env: Object.assign({}, process.env) },
  URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame() {},
  WebSocket, fetch, AbortController, TextDecoder, TextEncoder, self: {}, atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64'),
  location: { search: '?fast' + relayArg },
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
vm.createContext(sandbox);
require('./runtime').install(sandbox,ROOT);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/vendor/three.js'), 'utf8'), sandbox, { filename: 'three.js' });
vm.runInContext('var fakeEl=' + fakeEl.toString() + ';', sandbox);
vm.runInContext(`
var stream=null;
var menuShow=()=>{},bindUI=()=>{},resize=()=>{},updateStageUI=()=>{};
var buildMap=()=>null,buildOverview=()=>null,buildBigMap=()=>{},bigMap=null,drawMapScene=()=>{};
var lineGuideTint=()=>{},buildLineGuide=()=>{},updateLineGuide=()=>{};
var lineGripFactor=null;
var navResetTrack=()=>{},navUpdate=()=>{},navClear=()=>{},navSetPOI=()=>{};
var roadClear=(x,z,margin)=>{const n=nearestRaw(x,z,1);return n.distance>((n.sample&&n.sample.w)||track.width)*.5+margin};
var inLake=(x,z)=>{const L=activeLake;if(!L)return false;const dx=(x-L.x)/L.rx,dz=(z-L.z)/L.rz;return dx*dx+dz*dz<1.2};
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
`, sandbox, { filename: 'stubs.js' });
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
  'src/js/presentation/three-renderer/300-car-body.js', 'src/js/presentation/three-renderer/320-car-object.js',
  'src/js/presentation/hud/545-garage.js',
  'src/js/application/driver/400-ai-mode.js', 'src/js/application/race/415-school.js', 'src/js/world/track/420-long-surfaces.js',
  'src/js/application/driver/460-ai-drive.js', 'src/js/application/race/465-rivals.js', 'src/js/infrastructure/network/466-netplay.js', 'src/js/application/input/472-input.js', 'src/js/application/race/480-race.js',
  'src/js/application/player-motion.js',
  'src/js/presentation/hud/540-car-ui.js',
];
for (const m of MODULES) vm.runInContext(fs.readFileSync(path.join(ROOT, m), 'utf8'), sandbox, { filename: m });
vm.runInContext(`
renderer={shadowMap:{needsUpdate:false},render(){},setSize(){},domElement:fakeEl(),capabilities:{isWebGL2:true},outputColorSpace:0};
camera={far:800,near:.1,position:{x:0,y:0,z:0,set(){},copy(){}},updateProjectionMatrix(){},fov:68};
sun={position:{x:0,y:0,z:0,set(){}},color:{set(){},copy(){},r:1,g:1,b:1},intensity:1,shadow:{camera:{far:330},updateProjectionMatrix(){}}};
scene={add(){},remove(){},fog:{color:{set(){},copy(){}}},environment:null,background:null,traverse(){}};
particles={emit(){},clear(){}};
audio={beep(){},volume(){},pause(){},resume(){}};
var DT=1/60;
`, sandbox, { filename: 'globals.js' });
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

vm.runInContext(`
this.__expose=function(){
  return { STAGES, setStage(i){stageIndex=i;stageDef=STAGES[i];return stageDef}, stageDefOf:i=>STAGES[i],
    get track(){return track}, settings, CAR_SPECS,
    get input(){return input}, makeRace, get race(){return race},
    get car(){return car}, get rivals(){return rivals}, get net(){return net} };
};
`, sandbox, { filename: 'bridge.js' });
const B = sandbox.__expose();
(function stageSetup() {
  const idx = B.STAGES.findIndex(s => s.id === STAGE);
  if (idx < 0) { console.error('# 本地没有赛道 ' + STAGE); process.exit(1); }
  B.setStage(idx);
  const st = B.stageDefOf(idx);
  const isStream = !!st.streamCircuit;
  vm.runInContext(`
    stageSeed=stageDef.fixSeed; seed=stageSeed*131+stageIndex*977;
    terrainOff={x:0,z:0};
    ${isStream ? '' : 'TERRAIN_SIZE=stageDef.terrainSize||460; TERRAIN_DIVISIONS=stageDef.terrainDivisions||180;'}
    obstacles.length=0;placedZones.length=0;propsAnim=null;
    stageGroup=new T.Group(); land=null;
  `, sandbox, { filename: 'seed.js' });
  vm.runInContext('var __trng=mulberry32(stageSeed*7919+stageIndex*104729);var __gen=generateStagePoints(stageDef,__trng);makeTrack(stageDef,__gen,__trng);"ok"', sandbox, { filename: 'gen' });
  vm.runInContext('activeSurfaces=[];lineGuideInit();demoLine();', sandbox, { filename: 'line' });
  vm.runInContext('buildRoad();' + (isStream ? '' : 'buildTerrain();'), sandbox, { filename: 'contact2' });
  vm.runInContext('indexObstacles()', sandbox, { filename: 'obstacles' });
})();
sandbox.__label = argv.name || 'guest';
vm.runInContext(`settings.car=${JSON.stringify(argv.car || 's2000')};car=makeCar();car.setType(settings.car);input=makeInput();race=makeRace();`, sandbox, { filename: 'init' });
vm.runInContext('netJoin(' + JSON.stringify(CODE) + ')', sandbox, { filename: 'join' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const t0 = Date.now();
let joined = false, started = false, frames = 0;
(async () => {
  for (;;) {
    await sleep(40);
    const nt = B.net, rc = B.race, rv = B.rivals, ca = B.car;
    if (nt.on && nt.code) { if (!joined) { joined = true; if (!argv.quiet) console.log('# 已入房 ' + nt.code + ' id=' + nt.id + ' 成员 ' + nt.members.length); } }
    if (joined && rv && rc.state !== 'title') { if (!started) { started = true; if (!argv.quiet) console.log('# 开赛 ' + rv.list.length + ' 台对手 · ' + rc.state); } }
    if (!started) continue;
    rc.update(1 / 60);
    frames++;
    if (frames % 900 === 0 && !argv.quiet) {
      const rows = rv.standings ? rv.standings.map(e => 'P' + e.pos + ' ' + e.name).join(' ') : '';
      console.log('# t=' + rc.time.toFixed(0) + 's lap=' + rc.lap + ' v=' + (Math.abs(ca.speed) * 3.6).toFixed(0) + 'km/h ' + rows);
    }
    if (rc.state === 'finished') { console.log('# 完赛 ' + rc.time.toFixed(1) + 's'); break; }
    if (Date.now() - t0 > DUR * 1000) { console.log('# 到点退出 state=' + rc.state); break; }
  }
  process.exit(0);
})().catch(e => { console.error('# guest 异常 ' + (e && e.message)); process.exit(1); });
