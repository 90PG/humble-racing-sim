import { readFile, writeFile, rename, mkdir, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { gunzip } from 'node:zlib';
import { promisify } from 'node:util';

const unzip = promisify(gunzip);

export async function openResidentService({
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
  const create = factory ?? (await import('./resident-traffic.mjs')).createResidentTraffic;
  let traffic;
  let restored = false;
  if (compatible) {
    try {
      if (!factory && !validTrafficState(snapshot.state, graph, count)) throw new Error('Invalid resident state');
      traffic = create(graph, { seed, count, busRoutes, state: snapshot.state });
      restored = true;
    } catch (error) {
      onError(error);
    }
  }
  traffic ??= create(graph, { seed, count, busRoutes });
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
  return {
    near(...args) {
      const rows = traffic.near(...args);
      // Only send a short set of route anchors. A host may not have the
      // terminal's physics window loaded yet.
      for (const row of rows) {
        if (!row.line) continue;
        const route = busRoutes.find(r => r.line === row.line && r.edges.includes(row.edgeId));
        if (!route) continue;
        const start = route.edges.indexOf(row.edgeId);
        let distance = 0;
        row.ahead = [];
        for (let i = start; i < route.edges.length && distance < 1600; i++) {
          const edge = graph.edges[route.edges[i]];
          distance += edge.length;
          if (route.stops.includes(i) || i === route.edges.length - 1)
            row.ahead.push({way:edge.way, x:edge.endX, z:edge.endZ});
        }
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

function validTrafficState(state, graph, count) {
  if (!state || state.version !== 1 || !Number.isFinite(state.seconds) || state.seconds < 0 ||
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
        !['fit08','gti7','gt86','dc5','sedan05','van20','bus'].includes(v.type)) return false;
    if (v.busRoute != null) {
      const route = graph.busRoutes?.[v.busRoute];
      if (!route || !Number.isInteger(v.busIndex) || route.edges[v.busIndex] == null ||
          (!v.parked && route.edges[v.busIndex] !== v.edgeId)) return false;
    }
    if (['parked', 'tripDistance', 'tripTarget', 'still'].some(k =>
      v[k] != null && (!Number.isFinite(v[k]) || v[k] < 0))) return false;
    ids.add(v.id);
    return true;
  });
}
