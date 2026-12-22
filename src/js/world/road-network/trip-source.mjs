import {needed, nearby} from './trip-stream.mjs';

const tileKey=/^-?\d{1,6},-?\d{1,6}$/;
const digest=/^[0-9a-f]{64}$/;
function prepareManifest(value) {
  const {version,tiles,anchors,files}=value??{};
  if (version!==1 || !Array.isArray(tiles) || !Number.isSafeInteger(anchors) ||
      anchors<0 || anchors>1000000 || tiles.length>1000000 ||
      tiles.some(key=>typeof key!=='string' || !tileKey.test(key)))
    throw new Error('Invalid trip manifest');
  const available=new Set(tiles);
  if (available.size!==tiles.length) throw new Error('Invalid trip manifest');
  if (files) {
    const valid=name=>{
      const record=files[name];
      return Array.isArray(record) && record.length===2 && Number.isSafeInteger(record[0]) &&
        record[0]>0 && typeof record[1]==='string' && digest.test(record[1]);
    };
    if (!tiles.every(key=>valid('tiles/'+key+'.gz'))) throw new Error('Invalid trip manifest');
    for (let i=0;i<anchors;i++) if (!valid('anchors/'+i+'.gz')) throw new Error('Invalid trip manifest');
  }
  return {available,anchors,files};
}

async function verify(data,record) {
  if (!record) return; // Pre-release fixtures did not carry individual file digests.
  if (data.byteLength!==record[0]) throw new Error('Trip size mismatch');
  // Web Crypto is available on HTTPS and loopback. Plain HTTP previews
  // still check length and the gzip trailer during decompression.
  if (!globalThis.crypto?.subtle) return;
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  const hash=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  if (hash!==record[1]) throw new Error('Trip checksum mismatch');
}

export function createTripSource(options = {}) {
  const fetcher = options.fetch ?? globalThis.fetch;
  const base = (options.baseUrl ?? '/trips').replace(/\/$/, '');
  const limit = Math.max(1, options.concurrency ?? 6);
  const budget = Math.max(0, options.cacheBytes ?? 16 * 1024 * 1024);
  const radius = options.radius ?? 750;
  const perCentre = options.perCentre ?? 48;
  const controller = new AbortController();
  const cache = new Map(), inflight = new Map(), paths = new Map(), queue = [];
  let used = 0, active = 0, bytes = 0, requests = 0, closed = false;
  const abortError = () => new DOMException('Trip source closed', 'AbortError');
  function pump() {
    while (!closed && active < limit && queue.length) {
      const item = queue.shift(); active++;
      Promise.resolve().then(item.run).then(item.resolve, item.reject).finally(() => { active--; pump(); });
    }
  }
  function schedule(run) {
    if (closed) return Promise.reject(abortError());
    return new Promise((resolve, reject) => { queue.push({run, resolve, reject}); pump(); });
  }
  async function decode(data) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
  }
  function load(path, files) {
    if (closed) return Promise.reject(abortError());
    if (cache.has(path)) {
      const entry = cache.get(path); cache.delete(path); cache.set(path, entry);
      return Promise.resolve(entry.value);
    }
    if (inflight.has(path)) return inflight.get(path);
    const promise = schedule(async () => {
      const response = await fetcher(`${base}/${path}`, {signal: controller.signal});
      if (!response.ok) throw new Error(`Trip data ${response.status}: ${path}`);
      const data = await response.arrayBuffer();
      bytes += data.byteLength; requests++;
      await verify(data,files?.[path]);
      const manifest=path==='list.json';
      const decoded=manifest?data:await decode(data);
      let value=JSON.parse(new TextDecoder().decode(decoded));
      if (manifest) value=prepareManifest(value);
      else if (path.startsWith('tiles/')) {
        if (path!=='tiles/'+value?.id+'.gz' || !Array.isArray(value.edges) || !Array.isArray(value.frags))
          throw new Error('Invalid trip tile');
      } else if (!Array.isArray(value) || !value.length) throw new Error('Invalid trip anchors');
      if (closed) throw abortError();
      const size = Math.max(data.byteLength,decoded.byteLength*2);
      if (size <= budget) {
        while (used + size > budget && cache.size) {
          const key = cache.keys().next().value; used -= cache.get(key).size; cache.delete(key);
        }
        cache.set(path, {value, size}); used += size;
      }
      return value;
    }).finally(() => inflight.delete(path));
    inflight.set(path, promise); return promise;
  }
  async function near(centres, utcMs, seed, extensions = []) {
    if (closed) throw abortError();
    if (!centres.length) return {rows: [], extensions: [], counters: {bytes, requests, tiles: 0, cacheBytes: used}};
    const manifest = await load('list.json');
    const {available,files}=manifest;
    const keys = needed(centres, radius).filter(key => available.has(key));
    const tiles = await Promise.all(keys.map(key => load(`tiles/${key}.gz`,files)));
    const all = nearby(tiles, centres, utcMs, seed, radius);
    const selected = new Map();
    const dist = (a,b) => (a.x-b.x)**2 + (a.z-b.z)**2;
    for (const centre of centres) {
      const closest = all.filter(car => dist(centre, car) <= radius ** 2)
        .sort((a,b) => dist(centre,a)-dist(centre,b) || a.id-b.id).slice(0,perCentre);
      for (const car of closest) selected.set(car.id, car);
    }
    const rows = [...selected.values()].sort((a,b) => a.id-b.id);
    await Promise.all(rows.map(async car => {
      if (car.kind === 'ordinary') return;
      if (!Number.isSafeInteger(car.rid) || car.rid < 0 || car.rid >= manifest.anchors) throw new Error('Invalid trip anchor');
      const path = await load(`anchors/${car.rid}.gz`,files);
      paths.set(`${car.id}/${car.tripId}`, car.rid);
      if (paths.size > 500) paths.delete(paths.keys().next().value);
      car.purpose = car.kind === 'commute' ? (car.leg ? 'home' : 'work') : car.kind;
      car.direction = car.leg; car.destination = path.at(-1);
      car.routeIndex = path.findLast(a => a.t <= car.t)?.index ?? 0;
      car.ahead = path.filter(a => a.t > car.t).slice(0,8);
    }));
    const resultExtensions = (await Promise.all(extensions.map(async request => {
      const rid = paths.get(`${request.id}/${request.tripId}`) ?? request.rid;
      if (!Number.isSafeInteger(rid) || rid < 0 || rid >= manifest.anchors) return null;
      const path = await load(`anchors/${rid}.gz`,files);
      return {...request, ahead: path.filter(a => a.index > request.after).slice(0,8)};
    }))).filter(Boolean);
    if (closed) throw abortError();
    return {rows, extensions: resultExtensions, counters: {bytes, requests, tiles: tiles.length, cacheBytes: used}};
  }
  function close() {
    if (closed) return;
    closed = true; controller.abort();
    for (const item of queue.splice(0)) item.reject(abortError());
    cache.clear(); paths.clear(); used = 0;
  }
  return {near, close};
}
