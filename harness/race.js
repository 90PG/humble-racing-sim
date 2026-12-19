#!/usr/bin/env node
'use strict';
// ===== 无头竞速台架：比赛模式端到端回归（465-rivals）=====
// 玩家=自动驾驶（demo.on），与 N 台 AI 对手在真实赛道上打一场完整比赛：
// 发车格静止起步 → 倒计时 → 计圈/名次 → 玩家跑满圈数触发 finishRace。
// 断言（比赛智能与物理的整体健康度，与 lap.js 的单人圈速回归互补）：
//   · 全程无 NaN（所有车的 position/speed/rb.v）
//   · 玩家完赛（race.state==='finished' 由 finishRace 触发，不是超时）
//   · 对手进度合理：玩家完赛时没完赛的对手至少已进入最后一圈（同 pace 车队不该被套圈）
//   · 名次表合法：位置 1..N+1 不重不漏
//   · 碰撞冲击有界（车车 OBB 冲量的 impactSpeed 上限抽查）
//   · 对手无长时间蠕行（脱困自愈兜底之外的病态）
// 用法：node harness/race.js [--stage goldenport] [--car c6z06] [--opp 5] [--laps 2] [--skill amateur]
//                [--seed N] [--probe] [--json out.json] [--quiet]
// HARNESS_ROOT 环境变量切源码树（A/B）；沙箱口径与 lap.js 一致（真 three、weather=null、接触数据覆写）。

const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.env.HARNESS_ROOT || (fs.existsSync(path.join(__dirname, '..', 'src', 'vendor', 'three.js')) ? path.join(__dirname, '..') : __dirname);

const argv = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) argv[a.slice(2)] = process.argv[i + 1] == null || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1], i += (argv[a.slice(2)] === true ? 0 : 1);
}

// ---------- 沙箱（与 lap.js 同一装配） ----------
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
vm.createContext(sandbox);
require('./runtime').install(sandbox,ROOT);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/vendor/three.js'), 'utf8'), sandbox, { filename: 'three.js' });

// ---------- 环境桩 ----------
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
var cameraMode=0; // 对手车 updateVisual 读（玩家 FOV 守卫只对 this===car 生效，对手不碰相机）
var refreshGhost=()=>{}; // 400 不装：比赛里幽灵车本就让位
var syncSettings=()=>{},saveSettings=()=>{};
`, sandbox, { filename: 'stubs.js' });

// ---------- 按构建顺序加载游戏模块（同 lap.js，465 在 460 之后） ----------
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
  'src/js/presentation/three-renderer/300-car-body.js',
  'src/js/presentation/three-renderer/311-mountain-bike.js',
  'src/js/presentation/three-renderer/320-car-object.js',
  'src/js/presentation/hud/545-garage.js',
  'src/js/application/driver/400-ai-mode.js', 'src/js/application/race/415-school.js', 'src/js/world/track/420-long-surfaces.js',
  'src/js/application/driver/460-ai-drive.js', 'src/js/application/race/465-rivals.js', 'src/js/infrastructure/network/466-netplay.js', 'src/js/application/input/472-input.js', 'src/js/application/race/480-race.js',
  'src/js/application/477-flight.js', 'src/js/application/player-motion.js',
  'src/js/presentation/hud/540-car-ui.js',
];
for (const m of MODULES) {
  const p = path.join(ROOT, m);
  if (!fs.existsSync(p)) { console.error('# 缺模块 ' + m); process.exit(1); }
  vm.runInContext(fs.readFileSync(p, 'utf8'), sandbox, { filename: m });
}

// ---------- 渲染单例桩 + 接触数据覆写（与 lap.js 同口径，顶点序逐位一致） ----------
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

// ---------- 桥 ----------
vm.runInContext(`
this.__expose=function(){
  return { STAGES, stageDefOf:i=>STAGES[i], setStage(i){stageIndex=i;stageDef=STAGES[i];return stageDef}, set seed(v){stageSeed=v}, get seed(){return stageSeed},
    makeTrack, get track(){return track}, settings, demo, CAR_SPECS,
    makeInput(){return makeInput()}, get input(){return input}, set input(v){input=v}, makeRace, set race(v){race=v}, get race(){return race},
    setCar(c){car=c}, get car(){return car},
    get rivals(){return rivals}, clamp, fmt, planKey, buildDrivePlan, demoLine,
    SURFACE_PARAMS, tireGrip, updateCar, resetPowertrain, ensureRb, contactHeight, contactNormal, nearestRaw, samplesNear };
};
`, sandbox, { filename: 'bridge.js' });
const B = sandbox.__expose();

// ---------- 赛段装配（lap.js 的 stageSetup 同款，非渲染路径） ----------
function stageSetup(stageName, customSeed) {
  const idx = B.STAGES.findIndex(s => s.id === stageName);
  if (idx < 0) { console.error('# 未知赛段 ' + stageName + '（可选：' + B.STAGES.filter(s=>s.real).map(s => s.id).join(' ') + '）'); process.exit(1); }
  B.setStage(idx);
  const st = B.stageDefOf(idx);
  if (!st.real) { console.error('# 比赛模式只做真实赛道，「' + stageName + '」不是（stageDef.real=false）'); process.exit(1); }
  const isStream = !!st.streamCircuit;
  vm.runInContext(`
    stageSeed=stageDef.fixSeed||(${customSeed != null ? customSeed : '16011'});
    seed=stageSeed*131+stageIndex*977;
    terrainOff={x:0,z:0};
    ${isStream?'':'TERRAIN_SIZE=stageDef.terrainSize||460; TERRAIN_DIVISIONS=stageDef.terrainDivisions||180;'}
    obstacles.length=0;placedZones.length=0;propsAnim=null;
    stageGroup=new T.Group();
    land=null;
  `, sandbox);
  vm.runInContext('var __trng=mulberry32(stageSeed*7919+stageIndex*104729);var __gen=generateStagePoints(stageDef,__trng);makeTrack(stageDef,__gen,__trng);"ok"', sandbox, { filename: 'gen' });
  vm.runInContext('activeSurfaces=[];lineGuideInit();demoLine();', sandbox);
  vm.runInContext('buildRoad();' + (isStream ? '' : 'buildTerrain();'), sandbox);
  if (st.venue && !isStream) vm.runInContext('buildCircuitVenue(stageDef.venue)', sandbox);
  vm.runInContext('indexObstacles()', sandbox);
  return st;
}

// ---------- 每帧遥测（整段在沙箱内算好，跨边界一次） ----------
vm.runInContext(`
this.__step=()=>{
  const alive=race.update(DT);
  let mx=0,bad=null,fin=0,list=null;
  if(rivals){
    list=[];
    for(const r of rivals.list){
      const c=r.car,p=c.position;
      if(!isFinite(p.x+p.y+p.z+c.speed+(c.rb?c.rb.v[0]+c.rb.v[1]+c.rb.v[2]+c.rb.w[0]+c.rb.w[1]+c.rb.w[2]:0)))bad=bad||('对手 '+r.name);
      if(c.impactSpeed>mx)mx=c.impactSpeed;
      if(r.finishTime!=null)fin++;
      list.push({n:r.name,s:+r.s.toFixed(1),laps:r.laps,fin:r.finishTime,prog:+r.progress.toFixed(1),v:+Math.abs(c.speed).toFixed(2)});
    }
    if(rivals.standings&&!rivals.standings.every((e,i)=>e.pos===i+1))bad=bad||'名次表错乱';
  }
  const pc=car.position;
  if(!isFinite(pc.x+pc.y+pc.z+car.speed))bad=bad||'玩家';
  if(car.impactSpeed>mx)mx=car.impactSpeed;
  return{alive,state:race.state,time:race.time,lap:race.lap,lastLap:race.lastLap,
    rivals:rivals?{raceLaps:rivals.raceLaps,playerPos:rivals.playerPos,total:rivals.list.length+1,fin,mx,bad,list,
      rows:rivals.standings?rivals.standings.map(e=>({pos:e.pos,name:e.name,fin:e.fin,prog:+e.prog.toFixed(1),v:+(e.v||0).toFixed(1)})):null}:null,
    px:+car.position.x.toFixed(1),pz:+car.position.z.toFixed(1),off:car.offroad};
}`, sandbox, { filename: 'step.js' });

// 补时校验（--probe）：玩家冲线后把对手 finishTime 清空，继续按真实物理跑到各自冲线，
// 对比「结算补时推算」与「实际续跑」的差（玩家 rb 摘掉——真实比赛里冲线车会驶离，不应在终点挡路）
vm.runInContext(`
this.__probeFinish=()=>{
  const proj=rivals.list.map(r=>({n:r.name,fin:r.finishTime}));
  for(const r of rivals.list)r.finishTime=null;
  const keepRb=car.rb;car.rb=null;
  let t=race.time,guard=0;
  while(rivals.list.some(r=>r.finishTime==null)&&guard++<60*240){t+=1/60;race.time=t;updateRivals(1/60)}
  rivalsOrder(); // 探针退出时最后一台冲线可能没赶上 8Hz 的名次刷新——手动补一次，与产品 finishRace 同口径
  car.rb=keepRb;
  return{proj,actual:rivals.list.map(r=>({n:r.name,fin:r.finishTime}))};
}`, sandbox, { filename: 'probe.js' });

// ---------- 主程序 ----------
const DT = 1 / 60, OPP = clampInt(+(argv.opp || 5), 1, 7), LAPS = clampInt(+(argv.laps || 2), 1, 9), SKILL = ['rookie', 'amateur', 'pro'].includes(argv.skill) ? argv.skill : 'amateur';
function clampInt(v, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(v))); }
const t0 = Date.now();
const st = stageSetup(argv.stage || 'goldenport', argv.seed != null ? +argv.seed : null);
const sp = B.CAR_SPECS[argv.car || 'c6z06'];
if (!sp) { console.error('# 未知车型 ' + argv.car); process.exit(1); }
console.log(`# 比赛 ${st.id}（seed ${B.seed}）· ${sp.id} + ${OPP} 台 AI · ${LAPS} 圈 · 水平 ${SKILL}`);
vm.runInContext('settings.car=' + JSON.stringify(sp.id) + ';car=makeCar();car.setType(settings.car);input=makeInput();race=makeRace();'
  + 'settings.raceOpp=' + OPP + ';settings.raceLaps=' + LAPS + ';settings.raceSkill=' + JSON.stringify(SKILL) + ';', sandbox);
const _ts = Date.now();
vm.runInContext('race.start()', sandbox);
if (process.env.HARNESS_DEBUG) console.error('# race.start(含对手计划/能力标定): ' + (Date.now() - _ts) + 'ms');

// node harness/race.js --contacts
if (argv.contacts) {
  const assert = require('node:assert/strict');
  const run = vm.runInContext(`(hz,reverse)=>{
    const world={motionAcc:0};
    const motions=[24,10,0].map((speed,i)=>{
      const c=makeCar();
      c.setType(settings.car);
      c.reset(car.trackIndex);
      c.position.set(0,0,i*(c.spec.bodyLength+.1));
      c.gridSlot=i;
      c.yaw=c.pitch=c.roll=c.lateral=c.yawRate=c.impactSpeed=0;
      c.speed=speed;
      c.rb=null;
      ensureRb(c);
      return {car:c,controls:{steer:0,brake:0,throttle:0,handbrake:false},
        wheels:vehicleWheels(c.spec,()=> 'tarmac'),surface:'tarmac',
        assists:{manual:false},power:1,groundAt:()=>({h:0,nx:0,ny:1,nz:0})};
    });
    const order=reverse?motions.slice().reverse():motions;
    for(let i=0;i<hz;i++)stepFleet(world,order,1/hz);
    return motions.map(({car:c})=>[c.impactSpeed,...c.rb.p,...c.rb.v,...c.rb.w,...c.rb.q,c.speed,c.lateral]);
  }`, sandbox);
  const expected=run(240,false);
  assert.ok(expected.every(row=>row[0]>0 && row.every(Number.isFinite)));
  for(const hz of [30,60,120,144,240]){
    for(const reverse of [false,true])assert.deepEqual(run(hz,reverse),expected);
  }
  console.log('三车碰撞通过：30/60/120/144/240 Hz，正逆序一致');
  process.exit(0);
}
let frame = 0, maxImpact = 0, badAll = null, finishState = false;
const slow = new Map(); // 对手蠕行监视：连续低速帧数
if (!argv.quiet) console.log(`# 发车格 ${B.rivals ? B.rivals.list.length + 1 + ' 台' : '未建队!!'} · 车手 ` + (B.rivals ? B.rivals.list.map(r => r.name + '(' + r.car.spec.id + ' x' + r.speedFac.toFixed(3) + ')').join(' ') : ''));
for (;;) {
  frame++;
  const S = sandbox.__step();
  if (S.rivals) {
    if (S.rivals.mx > maxImpact) maxImpact = S.rivals.mx;
    if (S.rivals.bad && !badAll) badAll = S.rivals.bad;
    for(const r of S.rivals.list||[]){
      const k=slow.get(r.n)||{f:0,t:0};
      if(S.state==='racing'&&r.v<1.2){k.f++;if(k.f>60)k.t+=DT}else k.f=0; // 累计慢速秒数（连续慢 1s 后开始计）
      slow.set(r.n,k);
    }
  }
  if (S.state === 'finished' && S.rivals && S.rivals.rows) { finishState = true; break; }
  if (!S.alive && S.state !== 'countdown') { console.error('# 比赛异常中断 state=' + S.state); break; }
  const cap = Math.max(300, B.track.length / 8 * (LAPS + 1));
  if (!(S.time <= cap) || Date.now() - t0 > 1500000) { console.error('# 超时护栏 sim=' + S.time.toFixed(0) + 's（cap ' + cap.toFixed(0) + 's）wall=' + ((Date.now() - t0) / 1000).toFixed(0) + 's'); break; } // 墙钟 25min：沙箱 0.3-0.4× 实速，长赛道别掐在完赛前
  if (argv.trace && frame % 120 === 0 && S.rivals) console.error('# t=' + S.time.toFixed(1) + ' lap=' + S.lap + ' P' + S.rivals.playerPos + '/' + S.rivals.total + ' fin=' + S.rivals.fin + ' impact=' + S.rivals.mx.toFixed(1));
}
const wallMs = Date.now() - t0;
if (argv.probe) {
  const probe = sandbox.__probeFinish();
  console.log('# 补时校验（推算 vs 实际续跑）');
  for (let i = 0; i < probe.proj.length; i++) {
    const p = probe.proj[i], a = probe.actual[i];
    console.log('  ' + p.n + ' 推算 ' + (p.fin == null ? 'DNF' : p.fin.toFixed(2)) + ' · 实际 ' + (a.fin == null ? 'DNF' : a.fin.toFixed(2)) +
      ' · 差 ' + (p.fin != null && a.fin != null ? (a.fin - p.fin).toFixed(2) + 's' : '—'));
  }
}
const S = sandbox.__step();
const R = S.rivals, L = B.track.length;
const fails = [];
if (badAll) fails.push('NaN/名次异常：' + badAll);
if (!finishState) fails.push('玩家未完赛（state=' + S.state + '，sim ' + S.time.toFixed(0) + 's）');
if (R) {
  if (!R.rows || R.rows.length !== R.total) fails.push('名次表缺失');
  else {
    const pos = new Set(R.rows.map(e => e.pos));
    if (pos.size !== R.total) fails.push('名次重复');
    const me = R.rows.find(e => e.name === '您');
    if (me && me.pos !== R.playerPos) fails.push('玩家名次不一致');
    // 正常比赛所有车均应取得成绩，名次按成绩递增。
    if (R.rows.some(e => e.fin == null)) fails.push('名次表仍有未完赛：' + R.rows.filter(e => e.fin == null).map(e => e.name).join(','));
    else for (let i = 1; i < R.rows.length; i++) if (R.rows[i].fin < R.rows[i - 1].fin - 1e-6) fails.push('名次表成绩倒序');
  }
  if (R.mx > 30) fails.push('碰撞冲击过大 ' + R.mx.toFixed(1) + ' m/s');
  const stuck = [...slow.entries()].filter(([, k]) => k.t > 15);
  if (stuck.length) fails.push('对手蠕行：' + stuck.map(([n, k]) => n + ' ' + k.t.toFixed(0) + 's').join(', '));
} else fails.push('车队未建立');
console.log((fails.length ? 'FAIL ' : 'OK ') + (R ? 'P' + R.playerPos + '/' + R.total + ' · ' + R.fin + ' 台已完赛 · maxImpact ' + maxImpact.toFixed(1) + ' m/s' : '') + ' · sim ' + S.time.toFixed(0) + 's · wall ' + (wallMs / 1000).toFixed(1) + 's · 帧 ' + frame);
for (const f of fails) console.log('  ✗ ' + f);
if (R && R.rows && !argv.quiet) for (const e of R.rows) console.log('  P' + e.pos + ' ' + e.name + ' · ' + (e.fin != null ? B.fmt(e.fin) : '+' + (e.prog / L).toFixed(2) + ' 圈') + (e.v ? ' · ' + (e.v * 3.6).toFixed(0) + ' km/h' : ''));
if (argv.json) fs.writeFileSync(argv.json, JSON.stringify({ stage: st.id, seed: B.seed, car: sp.id, opp: OPP, laps: LAPS, skill: SKILL, wallMs, ok: !fails.length, fails, playerPos: R && R.playerPos, rows: R && R.rows, maxImpact, simTime: S.time }));
process.exit(fails.length ? 1 : 0);
