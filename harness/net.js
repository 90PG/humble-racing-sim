#!/usr/bin/env node
'use strict';
// ===== 联机房间赛台架（466 netplay + server/relay.mjs）=====
// 两段回归：
//   A) 中继协议：原生 WebSocket 直打本地中继——建房/按码加入/错误路径（房间码错/满员/赛中锁房）/
//      双向二进制路由（客机输入带 peerId 前缀转发房主、房主快照广播）/完赛回大厅/房主离开解散房间。
//   B) 双引擎端到端：同一 Node 进程里两份游戏沙箱（房主 + 客机）经本地中继打一场金港——
//      两边都自动驾驶（demo.on → demoDrive 写 input.state）：房主自己跑物理并替客机跑（网络输入直写 ctl），
//      客机自车本地预测 + 30Hz 上行输入 + 18Hz 快照插值。断言：快照流动、时钟对齐、自车贴合
//      （客机位姿 vs 房主权威位偏差有界）、两边名次一致、碰撞冲击有界、无 NaN、双双完赛（非 --quick）。
// 用法：node harness/net.js [--stage goldenport] [--laps 1] [--quick] [--port 18140] [--json out.json]
// 沙箱口径与 race.js 一致（真 three、weather=null、接触数据覆写），另加真 performance/timers 与 WebSocket。

const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os');
const ROOT = process.env.HARNESS_ROOT || (fs.existsSync(path.join(__dirname, '..', 'src', 'vendor', 'three.js')) ? path.join(__dirname, '..') : __dirname);

const argv = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) argv[a.slice(2)] = process.argv[i + 1] == null || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1], i += (argv[a.slice(2)] === true ? 0 : 1);
}
const PORT = +(argv.port || 18140), STAGE = argv.stage || 'goldenport', LAPS = Math.max(1, Math.min(9, +(argv.laps || 1)));
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v)));
if (typeof WebSocket === 'undefined') { console.error('# 本 Node 没有 WebSocket 客户端（需 ≥22）'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(f, ms = 8000, what = '条件') {
  const t0 = Date.now();
  for (;;) { if (f()) return; if (Date.now() - t0 > ms) throw new Error('until 超时：' + what); await sleep(25); }
}

// ---------- 起中继（静态根用一次性 tmpdir，带 index.html 供健康检查同款路径） ----------
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-harness-'));
fs.writeFileSync(path.join(tmpDir, 'index.html'), '<i>relay-harness</i>');
const relay = cp.spawn(process.execPath, [path.join(ROOT, 'server', 'relay.mjs'), tmpDir], { env: { ...process.env, PORT: String(PORT), RELAY_RESUME_MS: '2000' }, stdio: ['ignore', 'pipe', 'pipe'] });
relay.stderr.on('data', d => process.stderr.write('# relay: ' + d));
relay.on('exit', (code, sig) => process.stderr.write(`# relay exited code=${code} sig=${sig}\n`));
let relayLog = '';
relay.stdout.on('data', d => { relayLog += d; });

async function waitRelay() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/healthz`);
      if (res.ok) { const ok = await res.text(); if (ok.trim() === 'ok') return; }
    } catch { /* 未就绪 */ }
    await sleep(100);
  }
  throw new Error('中继 90s 未就绪');
}

// ---------- A) 协议回归 ----------
function wsOpen(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    const msgs = [], waiters = [];
    ws.onmessage = e => {
      const m = typeof e.data === 'string' ? JSON.parse(e.data) : new Uint8Array(e.data);
      const wi = waiters.findIndex(w => w.pred(m));
      if (wi >= 0) waiters.splice(wi, 1)[0].res(m);
      else msgs.push(m);
    };
    ws.onopen = () => res({
      ws,
      send: o => ws.send(typeof o === 'string' ? o : JSON.stringify(o)),
      sendBin: a => ws.send(new Uint8Array(a)),
      recv: (pred, ms = 3000, what = '消息') => new Promise((r, j) => {
        const i = msgs.findIndex(m => pred(m));
        if (i >= 0) { r(msgs.splice(i, 1)[0]); return; }
        const t = setTimeout(() => j(new Error('recv 超时：' + what)), ms);
        waiters.push({ pred, res: m => { clearTimeout(t); r(m); } });
      }),
      close: () => { try { ws.close(); } catch { /* 已断 */ } },
    });
    ws.onerror = () => rej(new Error('ws 连接失败 ' + url));
  });
}

async function protocolSuite() {
  const bad = [];
  const base = `ws://127.0.0.1:${PORT}/ws`;
  const check = (name, cond) => { if (!cond) bad.push(name); };
  const h = await wsOpen(base);
  h.send({ t: 'create', stage: 'goldenport', tag: 'RT11', name: '房主', car: 'c6z06' });
  const created = await h.recv(m => m.t === 'created', 3000, 'created');
  check('created.code 5 位', /^[A-Z0-9]{5}$/.test(created.code) && created.id === 1 && created.paint === 0);
  const code = created.code;

  const badJoin = await wsOpen(base);
  badJoin.send({ t: 'join', code: 'ZZZZZ', name: 'x', car: 'c6z06' });
  check('错码加入被拒', (await badJoin.recv(m => m.t === 'err', 3000, 'err')).m.includes('不存在'));

  const g = await wsOpen(base);
  g.send({ t: 'join', code, name: '客人', car: 's2000' });
  const joined = await g.recv(m => m.t === 'joined', 3000, 'joined');
  check('joined 字段', joined.id === 2 && joined.paint === 1 && joined.stage === 'goldenport' && joined.hostId === 1);
  const mems = await h.recv(m => m.t === 'members' && m.list.length === 2, 3000, 'members'); // 建房广播只有房主 1 人,等到客机入房后的那份
  check('成员表 2 人', mems.list.length === 2 && mems.list[0].host === true && mems.list[1].car === 's2000');

  g.sendBin([2, 200, 10, -20, 1, 0]); // 客机输入（ver=2）
  const up = await h.recv(m => m instanceof Uint8Array && m.length === 7, 3000, '上行转发');
  check('客机输入带 peerId 前缀', up[0] === 2 && up[1] === 2 && up[2] === 200 && up[5] === 1);
  h.sendBin([1, 9, 9]); // 房主快照
  const down = await g.recv(m => m instanceof Uint8Array && m.length === 3, 3000, '快照广播');
  check('快照原样广播', down[0] === 1 && down[1] === 9);

  h.send({ t: 'start', stage: 'goldenport', tag: 'RT11', laps: 1, skill: 'amateur', slots: [{ slot: 0, id: 1, type: 'c6z06', name: '房主', paint: 0, ai: false }, { slot: 1, id: 2, type: 's2000', name: '客人', paint: 1, ai: false }] });
  check('start 转发', (await g.recv(m => m.t === 'start', 3000, 'start')).laps === 1);
  const late = await wsOpen(base);
  late.send({ t: 'join', code, name: '迟到', car: 'na8' });
  check('赛中锁房', (await late.recv(m => m.t === 'err', 3000, 'err')).m.includes('开始'));

  g.send({ t: 'finish', rows: [] });
  g.send({ t: 'sync', name: '客人', car: 's2000' });
  check('客机不能提前结算', (await g.recv(m => m.t === 'members' && m.state === 'racing', 3000, '赛中成员表')).state === 'racing');
  h.send({ t: 'finish', rows: [{ pos: 1, name: '客人', tag: 'S2000', txt: '01:23.4' }] });
  check('房主结算转发', (await g.recv(m => m.t === 'finish', 3000, 'finish')).rows.length === 1);
  const rejoin = await wsOpen(base); // 回大厅后可以再进
  rejoin.send({ t: 'join', code, name: '再来', car: 'na8' });
  check('完赛回大厅可再进', (await rejoin.recv(m => m.t === 'joined', 3000, 'joined')).id === 3);

  h.close(); // 房主走 = 解散
  check('解散广播', (await g.recv(m => m.t === 'closed', 3000, 'closed')).t === 'closed');
  const gone = await wsOpen(base);
  gone.send({ t: 'join', code, name: '后到', car: 'na8' });
  check('解散后房间已删', (await gone.recv(m => m.t === 'err', 3000, 'err')).m.includes('不存在'));
  badJoin.close(); late.close(); rejoin.close(); gone.close(); g.close();
  if(argv.reconnect){
    const host=await wsOpen(base),guest=await wsOpen(base);
    host.send({t:'create',stage:'goldenport',canResume:true});
    const room=await host.recv(m=>m.t==='created');
    await host.recv(m=>m.t==='members'&&m.list.length===1);
    guest.send({t:'join',code:room.code,canResume:true});
    const seat=await guest.recv(m=>m.t==='joined');
    const roster=await host.recv(m=>m.t==='members'&&m.list.length===2);
    check('成员表不含私有凭据',!roster.list.some(p=>p.ticket));
    host.send({t:'start',laps:1,slots:[]});
    const first=await guest.recv(m=>m.t==='start');
    const resume={t:'resume',id:seat.id,code:room.code,ticket:seat.ticket};
    guest.ws.close(4001,'interrupted');
    await host.recv(m=>m.t==='members'&&m.list.some(p=>p.away));
    const back=await wsOpen(base);
    back.send({...resume,ticket:'invalid'});
    await back.recv(m=>m.t==='resumeDenied');
    host.send({t:'finish',rows:[{id:seat.id,pos:1}]});
    host.send({t:'sync'});
    await host.recv(m=>m.t==='members'&&m.state==='lobby'&&m.list.some(p=>p.away));
    back.send(resume);
    const result=await back.recv(m=>m.t==='resumed');
    check('补发离线时的结算',result.finish?.rows[0]?.id===seat.id&&result.finish.round===first.round);
    back.send({t:'leave'});
    await host.recv(m=>m.t==='members'&&m.list.length===1&&m.list[0].id===1);
    const fresh=await wsOpen(base);
    fresh.send(resume);
    await fresh.recv(m=>m.t==='resumeDenied');
    fresh.send({t:'join',code:room.code,canResume:true});
    const second=await fresh.recv(m=>m.t==='joined');
    fresh.ws.close(4001,'interrupted');
    await host.recv(m=>m.t==='members'&&m.list.some(p=>p.id===second.id&&p.away));
    await host.recv(m=>m.t==='members'&&m.list.length===1,5000,'离线车位超时回收');
    const stale=await wsOpen(base);
    stale.send({...resume,id:second.id,ticket:second.ticket});
    await stale.recv(m=>m.t==='resumeDenied');
    stale.close();host.close();back.close();
  }
  return bad;
}

// ---------- B) 引擎沙箱（race.js 同一装配，加真时钟/WebSocket/relay 参数） ----------
const fakeEl = () => ({ classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, style: {}, textContent: '', innerHTML: '', width: 0, height: 0, querySelector: () => null, querySelectorAll: () => [], clientWidth: 800, clientHeight: 600, setPointerCapture() {}, dataset: {}, addEventListener() {}, getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }), focus() {}, appendChild() {}, blur() {}, get parentElement() { return this === fakeEl._pb ? null : (fakeEl._pb = fakeEl()) } });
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
function makeEngine(label, seedOffset) {
  const stored = new Map();
  const sandbox = {
    console, Math, JSON, Float64Array, Float32Array, Int32Array, Uint8Array, Uint32Array, Int8Array, Int16Array, Uint16Array, ArrayBuffer, Map, Set, Promise, Error, TypeError, RangeError, isFinite, Number, String, Boolean, Array, Object, Date, RegExp, Symbol, Proxy, WeakMap, WeakSet, BigInt,
    performance: { now: () => performance.now() },
    process: { env: Object.assign({}, process.env) },
    URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame() {},
    WebSocket, fetch, AbortController, TextDecoder, TextEncoder, self: {}, atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64'),
    location: { search: '?fast&relay=' + encodeURIComponent(`ws://127.0.0.1:${PORT}/ws`) + (seedOffset ? '&seed=' + seedOffset : '') },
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
var menuShow=()=>{},pauseShow=()=>{},bindUI=()=>{},resize=()=>{},updateStageUI=()=>{};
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
    set seed(v){stageSeed=v}, get seed(){return stageSeed},
    makeTrack, get track(){return track}, settings, demo, CAR_SPECS,
    makeInput(){return makeInput()}, get input(){return input}, set input(v){input=v},
    makeRace, set race(v){race=v}, get race(){return race},
    setCar(c){car=c}, get car(){return car},
    get rivals(){return rivals}, get net(){return net}, clamp, fmt,
    ensureRb, updateCar, resetPowertrain, nearestRaw };
};
`, sandbox, { filename: 'bridge.js' });
  const B = sandbox.__expose();
  B.__sandbox = sandbox; // stageSetup / vm.runInContext 需要目标上下文
  B.rows = () => rivals && rivals.standings ? rivals.standings.map(e => ({ pos: e.pos, name: e.name, fin: e.fin, prog: +e.prog.toFixed(1) })) : null;
  // __step 必须是 vm 内函数(race.js 同款):宿主侧箭头看不见 vm 的全局绑定(race/car/rivals)
  vm.runInContext(`
this.__step=()=>{
  const alive=race.update(1/60);
  let mx=0,bad=null;
  for(const r of rivals?rivals.list:[]){
    const c=r.car,p=c.position;
    if(!isFinite(p.x+p.y+p.z+c.speed))bad=bad||('对手 '+r.name);
    if(c.impactSpeed>mx)mx=c.impactSpeed;
  }
  if(!isFinite(car.position.x+car.position.y+car.position.z+car.speed))bad=bad||'玩家';
  if(car.impactSpeed>mx)mx=car.impactSpeed;
  __lastRows=rivals&&rivals.standings?rivals.standings.map(e=>({pos:e.pos,name:e.name,fin:e.fin,prog:+e.prog.toFixed(1)})):null;
  return{alive,state:race.state,time:race.time,lap:race.lap,mx,bad,
    px:+car.position.x.toFixed(1),pz:+car.position.z.toFixed(1)};
}`, sandbox, { filename: 'step.js' });
  const rawStep = sandbox.__step;
  B.rowsLast = null;
  B.__step = () => { // 包装:异常带引擎名+栈上浮,不炸整段
    try { const S = rawStep(); B.rowsLast = sandbox.__lastRows; return S; }
    catch (e) { return { alive: false, bad: B.label + ':' + String(e && e.message || e).split('\n')[0], state: 'x', time: -1, mx: 0 }; }
  };
  B.label = label;
  return B;
}

function stageSetup(B, stageName) {
  const idx = B.STAGES.findIndex(s => s.id === stageName);
  if (idx < 0) { console.error('# 未知赛段 ' + stageName); process.exit(1); }
  B.setStage(idx);
  const st = B.stageDefOf(idx);
  if (!st.real) { console.error('# 联机只做真实赛道'); process.exit(1); }
  const isStream = !!st.streamCircuit;
  vm.runInContext(`
    stageSeed=stageDef.fixSeed; seed=stageSeed*131+stageIndex*977;
    terrainOff={x:0,z:0};
    ${isStream ? '' : 'TERRAIN_SIZE=stageDef.terrainSize||460; TERRAIN_DIVISIONS=stageDef.terrainDivisions||180;'}
    obstacles.length=0;placedZones.length=0;propsAnim=null;
    stageGroup=new T.Group(); land=null;
  `, B.__sandbox, { filename: 'seed.js' });
  vm.runInContext('var __trng=mulberry32(stageSeed*7919+stageIndex*104729);var __gen=generateStagePoints(stageDef,__trng);makeTrack(stageDef,__gen,__trng);"ok"', B.__sandbox, { filename: 'gen' });
  vm.runInContext('activeSurfaces=[];lineGuideInit();demoLine();', B.__sandbox, { filename: 'line' });
  vm.runInContext('buildRoad();' + (isStream ? '' : 'buildTerrain();'), B.__sandbox, { filename: 'contact2' });
  vm.runInContext('indexObstacles()', B.__sandbox, { filename: 'obstacles' });
  return st;
}

// ---------- 主流程 ----------
async function main() {
const t0 = Date.now();
const fails = [];
let protoBad = [];
try {
  await waitRelay();
  protoBad = await protocolSuite();
} catch (e) { protoBad = ['协议套件异常：' + e.message]; }
for (const f of protoBad) fails.push('协议 ' + f);
console.log(`# A) 中继协议：${protoBad.length ? 'FAIL（' + protoBad.length + ' 项）' : 'OK 全过'}`);

let A = null, B = null;
try {
  A = makeEngine('房主', 0);
  B = makeEngine('客人', 0);
  stageSetup(A, STAGE);
  stageSetup(B, STAGE);
  for (const [E, name, car] of [[A, '房主', 'c6z06'], [B, '客人', 's2000']]) {
    E.settings.car = car;
    vm.runInContext(`car=makeCar();car.setType(settings.car);input=makeInput();race=makeRace();`, E.__sandbox, { filename: 'init-' + name });
  }
  vm.runInContext('netCreate()', A.__sandbox, { filename: 'create' });
  await until(() => A.net.on && A.net.code, 8000, '建房');
  vm.runInContext(`netJoin(${JSON.stringify(A.net.code)})`, B.__sandbox, { filename: 'join' });
  await until(() => B.net.id !== 0 && B.net.members.length === 2 && A.net.members.length === 2, 8000, '入房+成员表');
  console.log(`# B) 双引擎 ${STAGE} · 房间 ${A.net.code} · 房主 c6z06 + 客人 s2000 · ${LAPS} 圈` + (argv.fill ? ' · AI 补位 ' + argv.fill : ''));
  A.settings.raceLaps = LAPS;
  if (argv.fill) A.settings.raceOpp = clampInt(+(argv.fill), 0, 7); // 人机混编:真人条目无走线,rivalBrains 不得越界(465)
  // 客机切手动+脚本化输入:预测契约的干净验证 = 同一输入流两端应走出同一条轨迹。
  // (自动驾驶是反馈控制器,两端毫厘分歧会放大出路径差,不适合作位级判定)
  vm.runInContext('setDriveMode(true,false)', B.__sandbox, { filename: 'manual' });
  if (argv.nocorr) vm.runInContext('netCorrect=function(){}', B.__sandbox, { filename: 'nocorr' }); // 试验:关掉校正看自然分歧
  vm.runInContext('netStartRace()', A.__sandbox, { filename: 'start' });
  const DT = 1 / 60, quick = !!argv.quick;
  const capSim = quick ? 20 : Math.max(300, A.track.length / 8 * (LAPS + 1));
  let frame = 0, worstGap = 0, worstAt = 0, bufSeen = false, clockSeen = false, uplinkSeen = false, badAll = null, jumpReported = false;
  const gapSamples = [], jumpLog = [];
  const pump = () => {
    // B 的脚本输入在 race.update 之前写进 input.state(手动驾驶不会被 AI 覆盖)
    const s = B.input.state;
    s.throttle = 0.85; s.brake = 0; s.handbrake = false;
    s.steer = Math.sin(frame * 0.006) * 0.5;
    for (const E of [A, B]) { const S = E.__step(); frame++; if (S.bad && !badAll) badAll = E.label + ':' + S.bad; if (S.mx > 30) fails.push('碰撞冲击过大 ' + E.label + ' ' + S.mx.toFixed(1) + ' m/s'); }
  };
  // 状态机只在 race.update 里前进:等待期间持续泵帧(建队 → 倒计时 → 放行一条龙等到位)
  await until(() => { pump(); if (badAll) throw new Error('泵帧异常:' + badAll); return A.rivals && B.rivals && A.race.state !== 'title' && B.race.state !== 'title'; }, 15000, '开赛建队');
  await until(() => { pump(); if (badAll) throw new Error('泵帧异常:' + badAll); return A.race.state === 'racing' && B.race.state === 'racing'; }, 20000, '倒计时放行');
  if(argv.reconnect){
    A.race.pause();
    await until(()=>B.net.hostPaused,2000,'房主暂停广播');
    const clocks=[A.race.time,B.race.time];
    A.__step();B.__step();
    if(A.race.time!==clocks[0]||B.race.time!==clocks[1])throw Error('房主暂停后比赛继续计时');
    for(const [engine,other] of [[B,A],[A,B]]){
      const {id,code,ws}=engine.net;
      const car=engine.car, fleet=engine.rivals, time=engine.race.time;
      ws.close(4001,'interrupted');
      await until(()=>engine.net.recovering,3000,'重连开始');
      await until(()=>other.net.members.some(p=>p.id===id&&p.away),3000,'预留车位');
      await until(()=>engine.net.ws!==ws&&engine.net.ws?.readyState===1&&!engine.net.recovering,5000,'连接恢复');
      await until(()=>other.net.members.some(p=>p.id===id&&!p.away),2000,'车手回归');
      if(id!==engine.net.id||code!==engine.net.code||car!==engine.car||engine.rivals!==fleet||engine.race.time!==time)
        throw new Error('恢复连接丢失身份、车辆或本局进度');
    }
    if(!B.net.hostPaused)throw Error('重连丢失暂停状态');
    A.race.resume();
    await until(()=>!B.net.hostPaused,2000,'房主继续广播');
    B.race.pause();
    await until(()=>A.net.ctlIn.get(B.net.id)?.brk>.3,2000,'看图期间松油制动');
    if(A.race.state!=='racing')throw Error('客机本地菜单冻结房主');
    B.race.resume();
    vm.runInContext(`{
      const seq=net.lastSeq;
      const raw=new ArrayBuffer(44),v=new DataView(raw);
      v.setUint8(0,1);v.setUint8(1,1);v.setUint8(13,1);v.setUint8(14,net.id);
      net.lastSeq=65534;
      for(const n of [65535,0,65535,0,32768]){
        v.setUint16(2,n);v.setFloat32(16,n);netBin(raw)
      }
      if(net.lastSeq!==0||net.corr.x!==0)throw Error('快照序号回绕异常');
      v.setUint16(2,1);v.setFloat32(16,NaN);netBin(raw);netBin(raw.slice(0,40));
      if(net.lastSeq!==0||net.corr.x!==0)throw Error('错误帧进入插值队列');
      net.corr=net.off=null;net.lastSeq=seq;
    }`,B.__sandbox);
    console.log('# 暂停、双端掉线重连和快照校验通过');
  }
  // 30 Hz 的客机输入在高速机器上会触发中继的每秒 240 帧限制。
  // 每次最多推进 4 倍速，卡顿后从实际时刻重新计时，避免补帧突发。
  const interval = 1000 * DT / 4;
  const sockets = [A, B].map(engine => engine.net.ws);
  let closed;
  for (const [i, socket] of sockets.entries()) {
    socket.addEventListener('close', e => { closed = [A, B][i].label + ' 连接意外关闭 ' + e.code; });
  }
  for (;;) {
    const start = performance.now();
    pump();
    await sleep(Math.max(1, Math.ceil(start + interval - performance.now())));
    if (closed) throw new Error(closed);
    // 客机侧健康度：快照流入、时钟对齐、输入上行被房主收到、自车贴合房主权威位
    const snapN = [...B.net.buf.values()].reduce((n, b) => n + b.length, 0);
    if (snapN > 0) bufSeen = true;
    if (B.net.off != null) clockSeen = true;
    if ([...A.net.ctlIn.values()].some(pk => performance.now() - pk.at < 1000)) uplinkSeen = true;
    const rB = A.rivals.list.find(r => r.peer === B.net.id);
    if (rB && A.race.state === 'racing' && B.race.state === 'racing') {
      const gap = Math.hypot(rB.car.position.x - B.car.position.x, rB.car.position.z - B.car.position.z);
      jumpLog.push({ t: +A.race.time.toFixed(2), gap: +gap.toFixed(1), cx: +rB.car.position.x.toFixed(1), cz: +rB.car.position.z.toFixed(1), bx: +B.car.position.x.toFixed(1), bz: +B.car.position.z.toFixed(1) });
      if (jumpLog.length > 12) jumpLog.shift();
      if (gap > 12 && !jumpReported) { // 单帧跳变:打出前后 12 帧
        jumpReported = true;
        console.error('#   跳变(t=' + A.race.time.toFixed(2) + ' gap=' + gap.toFixed(1) + ')前后的逐帧轨迹(copy vs 客人本地):');
        for (const j of jumpLog) console.error(`#     t=${j.t} gap=${j.gap} copy=(${j.cx},${j.cz}) B=(${j.bx},${j.bz})`);
      }
      if (gap > worstGap) { worstGap = gap; worstAt = A.race.time; }
      if (frame % 30 === 0) gapSamples.push({ t: +A.race.time.toFixed(1), gap }); // 0.5s 采样:P95 看常态贴合,极值只看是否失控
    }
    if (badAll) break;
    const done = A.race.state === 'finished' && B.race.state === 'finished';
    if (done || A.race.time > capSim || Date.now() - t0 > 1500000) break;
    if (frame % 600 === 0 && !argv.quiet) {
      const atFresh = vm.runInContext('(function(){for(const pk of net.ctlIn.values())return Math.round(performance.now()-pk.at);return -1})()', A.__sandbox);
      const viewB = vm.runInContext('(function(){const r=(rivals||{list:[]}).list.find(e=>e.peer==='+B.net.id+');return r?JSON.stringify({x:+r.car.position.x.toFixed(1),z:+r.car.position.z.toFixed(1),v:+Math.abs(r.car.speed).toFixed(1),laps:r.laps,surf:r.car.surface}):"none"})()', A.__sandbox);
      const selfB = vm.runInContext('JSON.stringify({x:+car.position.x.toFixed(1),z:+car.position.z.toFixed(1),v:+Math.abs(car.speed).toFixed(1),lap:race.lap,surf:car.surface})', B.__sandbox);
      console.error(`#   t=${A.race.time.toFixed(0)}s 贴合 ${worstGap.toFixed(2)}m | A看B:${viewB} | B自:${selfB} | bh=${vm.runInContext('String(globalThis.__bh||0)', A.__sandbox)} atFresh=${atFresh}ms`);
    }
  }
  // 完赛（finish 消息）可能落在最后一次 pump 的 yield 间隙之后：补一帧，把结算后的名次表刷进 rowsLast
  if (A && B) { A.__step(); B.__step(); }
  if (badAll) fails.push('NaN：' + badAll);
  if (!bufSeen) fails.push('客机没收到任何快照');
  if (!clockSeen) fails.push('时钟未对齐');
  if (!uplinkSeen) fails.push('房主没收到客机输入');
  if (gapSamples.length >= 10) {
    const sorted = [...gapSamples].sort((a, b) => a.gap - b.gap);
    const p95e = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * .95))];
    if (p95e.gap > 6) fails.push('自车常态偏差过大 P95=' + p95e.gap.toFixed(2) + ' m'); // 校正契约:常态≤6m(0.05s 视觉差),无界发散才是病
    if (worstGap > 12) fails.push('自车瞬时偏差失控 ' + worstGap.toFixed(2) + ' m(t=' + worstAt.toFixed(3) + 's)');
    if (!argv.quiet) console.error('#   贴合采样 n=' + gapSamples.length + ' P50=' + sorted[Math.floor(sorted.length * .5)].gap.toFixed(2) + 'm P95=' + p95e.gap.toFixed(2) + 'm max=' + sorted[sorted.length - 1].gap.toFixed(2) + 'm(t=' + sorted[sorted.length - 1].t + 's 首样=' + gapSamples[0].gap.toFixed(2) + 'm@' + gapSamples[0].t + 's)');
  } else if (worstGap > 6) fails.push('自车与房主权威位偏差过大 ' + worstGap.toFixed(2) + ' m');
  if (protoBad.length === 0 && !fails.length) {
    if (A.net.members.length !== 2) fails.push('成员表人数异常');
  }
  if (!argv.quick) {
    if (A.race.state !== 'finished') fails.push('房主未完赛（state=' + A.race.state + '）');
    if (B.race.state !== 'finished') fails.push('客机未完赛（state=' + B.race.state + '）');
    if (!A.race.finalRows || !B.race.finalRows) fails.push('最终名次表缺失');
    else if (JSON.stringify(A.race.finalRows) !== JSON.stringify(B.race.finalRows)) fails.push('房主与客机最终名次表不一致');
  }
  console.log(`#   模拟 ${Math.max(A.race.time, B.race.time).toFixed(0)}s · 帧内快照条目 ${[...B.net.buf.values()].reduce((n, b) => n + b.length, 0)} · 最大贴合偏差 ${worstGap.toFixed(2)}m · 墙钟 ${((Date.now() - t0) / 1000).toFixed(0)}s`);
} catch (e) {
  fails.push('引擎段异常：' + (e.stack || e.message));
}
console.log((fails.length ? 'FAIL ' : 'OK ') + 'net 台架（协议' + (protoBad.length ? '✗' : '✓') + '·引擎' + (A ? '✓' : '✗') + '）· wall ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
for (const f of fails) console.log('  ✗ ' + f);
if (argv.json) fs.writeFileSync(argv.json, JSON.stringify({ ok: !fails.length, fails, wallMs: Date.now() - t0 }));
if (!argv.keep) relay.kill();
process.exit(fails.length ? 1 : 0);
}
main().catch(e => { console.error('# 台架异常：' + (e && e.stack || e)); relay.kill(); process.exit(1); });
