import {residentSchedule} from './resident-schedule.mjs';
import { readFile, writeFile, rename, mkdir, unlink, readdir, rmdir } from 'node:fs/promises';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { gunzip } from 'node:zlib';
import { promisify } from 'node:util';

const unzip = promisify(gunzip);

// One writer per local state file. Only reclaim the exact previous owner's
// token, and only if the OS confirms the process is gone on this machine.
async function reserveState(path){
  await mkdir(dirname(path),{recursive:true});
  const lock=path+'.writer';
  const owner=join(lock,randomUUID());
  try{
    await mkdir(lock);
  }catch(error){
    if(error.code!=='EEXIST')throw error;
    const names=await readdir(lock);
    const busy=new Error('Resident checkpoint already in use');
    if(names.length!==1)throw busy;
    const token=join(lock,names[0]);
    const previous=JSON.parse(await readFile(token,'utf8'));
    if(previous.host!==hostname()||!Number.isSafeInteger(previous.pid)||previous.pid<=0)throw busy;
    try{process.kill(previous.pid,0);throw busy}
    catch(e){if(e.code!=='ESRCH')throw e}
    await unlink(token);
    await rmdir(lock);
    await mkdir(lock);
  }
  try{await writeFile(owner,JSON.stringify({host:hostname(),pid:process.pid}),{flag:'wx'})}
  catch(error){await rmdir(lock).catch(()=>{});throw error}
  return async()=>{await unlink(owner);await rmdir(lock)};
}

export async function openResidentService(options){
  const release=await reserveState(options.statePath);
  try{
    const service=await startResidentService(options);
    const close=service.close;
    let closing;
    service.close=()=>closing??=close().finally(release);
    return service;
  }catch(error){
    await release();
    throw error;
  }
}

async function startResidentService({
  graphPath, statePath, seed = 1, count = 4096,
  factory, now = Date.now, tickMs = 250, checkpointMs = 30000,
  maxCatchupSeconds = 60, maxStepSeconds = 1, autoStart = true,
  onError = () => {},
}) {
  if (!(Number.isFinite(maxStepSeconds) && maxStepSeconds > 0) ||
      !(Number.isFinite(maxCatchupSeconds) && maxCatchupSeconds >= 0)) {
    throw new RangeError('Invalid resident clock bounds');
  }
  const bytes = await readFile(graphPath);
  const raw = await unzip(bytes);
  const graph = JSON.parse(raw);
  if (graph.version !== 1 || !Array.isArray(graph.edges)) throw new Error('Invalid resident graph');
  const fingerprint = createHash('sha256').update(raw).digest('hex');
  let snapshot;
  try {
    snapshot = JSON.parse(await readFile(statePath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }
  const compatible = snapshot?.version === 1 && snapshot.fingerprint === fingerprint &&
    snapshot.seed === seed && snapshot.count === count && snapshot.state != null &&
    Number.isFinite(snapshot.savedAt);
  const busRoutes = graph.busRoutes ?? [];
  const schedule = residentSchedule(graph);
  const create = factory ?? (await import('./resident-traffic.mjs')).createResidentTraffic;
  let traffic;
  let restored = false;
  if (compatible) {
    try {
      if (!factory && !validTrafficState(snapshot.state, graph, count, schedule)) throw new Error('Invalid resident state');
      traffic = create(graph, { seed, count, schedule, busRoutes, state: snapshot.state });
      restored = true;
    } catch (error) {
      onError(error);
    }
  }
  traffic ??= create(graph, { seed, count, schedule, busRoutes });
  let last = now();
  const downtime = restored ? Math.max(0, (last - snapshot.savedAt) / 1000) : 0;
  const advance = seconds => {
    while (seconds > 0) {
      const step = Math.min(seconds, maxStepSeconds);
      traffic.advance(step);
      seconds -= step;
    }
  };
  const catchup = Math.min(downtime, maxCatchupSeconds);
  advance(catchup);
  let skippedSeconds = (restored && Number.isFinite(snapshot.skippedSeconds) && snapshot.skippedSeconds >= 0
    ? snapshot.skippedSeconds : 0) + downtime - catchup;
  let closed = false;
  let timer, saveTimer, pending, closing;
  function tick() {
    if (closed) return;
    const current = now();
    const elapsed = Math.max(0, (current - last) / 1000);
    const step = Math.min(elapsed, maxStepSeconds);
    advance(step);
    last = Math.max(last, current);
    // Suspension cannot trigger an unbounded sequence of ticks.
    skippedSeconds += elapsed - step;
  }
  function checkpoint() {
    if (closed) return closing ?? pending ?? Promise.resolve();
    tick();
    return queueSave();
  }
  function queueSave() {
    // At most one detached snapshot and one disk write are retained.
    if (pending) return pending;
    const data = JSON.stringify({version: 1, fingerprint, seed, count, savedAt: last,
      skippedSeconds, state: traffic.save()});
    const write = async () => {
      await mkdir(dirname(statePath), {recursive: true});
      const temp = statePath + '.' + randomUUID() + '.tmp';
      try {
        await writeFile(temp, data);
        await rename(temp, statePath);
      } finally {
        await unlink(temp).catch(() => {});
      }
    };
    const result = write();
    pending = result;
    result.then(() => { pending = undefined; }, error => {
      pending = undefined;
      onError(error);
    });
    return result;
  }
  if (autoStart) {
    timer = setInterval(() => { try { tick(); } catch (error) { onError(error); } }, tickMs);
    saveTimer = setInterval(() => {
      try { checkpoint().catch(() => {}); } catch (error) { onError(error); }
    }, checkpointMs);
    timer.unref();
    saveTimer.unref();
  }
  // A room may be delayed by an incident. Extend the immutable route from
  // its own cursor, without advancing or overwriting the public vehicle.
  function anchors(route,start){
    const ahead=[];
    let distance=0,next=250;
    for(let i=start;i<route.edges.length&&distance<1800&&ahead.length<16;i++){
      const edge=graph.edges[route.edges[i]];
      distance+=edge.length;
      const stop=route.stops?.includes(i+1)??false;
      if(stop||distance>=next||i===route.edges.length-1){
        ahead.push({way:edge.way,layer:edge.layer??0,index:i,x:edge.endX,z:edge.endZ,stop,terminal:i===route.edges.length-1});
        next=distance+300;
      }
    }
    return ahead;
  }
  return {
    extensions(requests){
      const result=[];
      if(!Array.isArray(requests))return result;
      for(const request of requests.slice(0,12)){
        const {id,tripId,after,leg}=request??{};
        if(!Number.isSafeInteger(id)||id<0||!Number.isSafeInteger(tripId)||tripId<0||
          !Number.isSafeInteger(after)||after<0||!(leg===0||leg===1))continue;
        const route=schedule?.describe(id,leg);
        if(route&&after+1<route.edges.length)
          result.push({id,tripId,after,ahead:anchors(route,after+1)});
      }
      return result;
    },
    near(...args) {
      const rows = traffic.near(...args);
      // Only send a short set of route anchors. A host may not have the
      // terminal's physics window loaded yet.
      for (const row of rows) {
        row.layer=graph.edges[row.edgeId].layer??0;
        if (!row.purpose && !row.line) continue;
        const route = schedule?.describe(row.id,row.purpose==='home'?1:0) ??
          busRoutes.find(r=>r.line===row.line&&r.edges.includes(row.edgeId));
        if (!route) continue;
        const start = row.routeIndex ?? route.edges.indexOf(row.edgeId);
        if (start<0||route.edges[start]!==row.edgeId)continue;
        row.direction=route.direction;
        const end=graph.edges[route.edges.at(-1)];
        row.destination={way:end.way,x:end.endX,z:end.endZ,layer:end.layer??0};
        if(row.line&&Number.isSafeInteger(row.departAt))
          row.serviceId=[row.line,row.direction,Math.floor(row.departAt/86400),row.departAt%86400].join('/');
        row.ahead=anchors(route,start);
      }
      return rows;
    },
    stats: () => ({...traffic.stats(), lagSeconds: skippedSeconds, skippedSeconds, fingerprint}),
    tick, checkpoint,
    close() {
      if (closing) return closing;
      clearInterval(timer);
      clearInterval(saveTimer);
      tick();
      closed = true;
      closing = (async () => {
        if (pending) await pending.catch(() => {});
        await queueSave();
      })();
      return closing;
    },
  };
}

function validTrafficState(state, graph, count, schedule) {
  if (!state || state.version !== 1 || !Number.isSafeInteger(state.seconds) || state.seconds < 0 ||
      !Number.isFinite(state.remainder) || state.remainder < 0 || state.remainder >= 1 ||
      !Number.isInteger(state.random) || state.random < 0 || state.random > 0xffffffff ||
      !Array.isArray(state.vehicles) || state.vehicles.length !== count) return false;
  const ids = new Set();
  return state.vehicles.every(v => {
    if (!v || !Number.isInteger(v.id) || v.id < 0 || v.id >= count || ids.has(v.id) ||
        !Number.isInteger(v.edgeId) || !graph.edges[v.edgeId] ||
        !Number.isFinite(v.distance) || v.distance < 0 || v.distance > graph.edges[v.edgeId].length ||
        !Number.isFinite(v.speed) || v.speed < 0 || !Number.isInteger(v.tripId) || v.tripId < 0 ||
        !Number.isFinite(v.wait) || v.wait < 0 ||
        !['logtruck','containertruck','milktruck','stocktruck','fit08','gti7','gt86','dc5','sedan05','van20','bus'].includes(v.type)) return false;
    if (v.wayHistory!=null&&(!Array.isArray(v.wayHistory)||!v.wayHistory.every(Number.isSafeInteger)||
        v.wayHistory.at(-1)!==graph.edges[v.edgeId].way))return false;
    if (v.duty != null || v.id < (schedule?.size??0)) {
      const route=schedule?.route(v);
      if(!route || v.duty!==v.id+1 || !Number.isSafeInteger(v.departAt) || v.departAt<0 || v.departAt>state.seconds+115200 || !Number.isInteger(v.leg) || !Number.isInteger(v.parked) ||
          (schedule.type(v.id) && schedule.type(v.id)!==v.type) ||
          !Number.isInteger(v.busIndex) || route.edges[v.busIndex]==null ||
          (!v.parked && route.edges[v.busIndex]!==v.edgeId))return false;
    }
    if (v.busRoute != null) {
      const route = graph.busRoutes?.[v.busRoute];
      if (!route || !Number.isInteger(v.busIndex) || route.edges[v.busIndex] == null ||
          (!v.parked && route.edges[v.busIndex] !== v.edgeId)) return false;
    }
    if (['parked', 'tripDistance', 'tripTarget', 'still', 'completed', 'missed'].some(k =>
      v[k] != null && (!Number.isFinite(v[k]) || v[k] < 0))) return false;
    ids.add(v.id);
    return true;
  });
}
