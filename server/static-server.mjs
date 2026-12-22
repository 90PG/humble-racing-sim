// NZ serves compact navigation and can share its HTTP listener with the road relay.
import {createServer} from 'node:http';
import {createReadStream, existsSync, readFileSync} from 'node:fs';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Worker} from 'node:worker_threads';

// Only build-listed URLs can start work or enter the cache. Share in-flight
// requests and keep at most one gzip per listed tile, regardless of query.
const index = new URL('./nav-index.json', import.meta.url);
const routes = new Map(), pending = new Map();
if (existsSync(index)) {
  for (const [id,{namesStart,namesEnd,tiles}] of Object.entries(JSON.parse(readFileSync(index)))) {
    tiles.forEach((order,i) => routes.set('data/nav/'+id+'-'+i+'.gz', {id,namesStart,namesEnd,order}));
  }
}
let worker, idle;
function startWorker() {
  const w = new Worker(new URL('./nz-nav-worker.mjs', import.meta.url), {
    resourceLimits:{maxOldGenerationSizeMb:48, maxYoungGenerationSizeMb:8}
  });
  w.on('message', ({name,bytes,error}) => {
    const job = pending.get(name);
    pending.delete(name);
    if (error) job.reject(Error(error));
    else job.resolve(bytes);
    if (!pending.size) idle = setTimeout(() => {
      worker = null;
      w.terminate();
    }, 30000).unref();
  });
  w.on('error', error => console.error('Navigation worker', error));
  w.on('exit', () => {
    if (worker !== w) return;
    clearTimeout(idle);
    worker = null;
    for (const job of pending.values()) job.reject(Error('Navigation worker exited'));
    pending.clear();
  });
  return w;
}
function routeTile(name, info) {
  if (info.result) return info.result;
  clearTimeout(idle);
  worker ??= startWorker();
  const {id,namesStart,namesEnd,order} = info;
  info.result = new Promise((resolve,reject) => {
    pending.set(name,{resolve,reject});
    worker.postMessage({name,id,namesStart,namesEnd,order});
  }).catch(error => {
    pending.delete(name);
    delete info.result;
    throw error;
  });
  return info.result;
}

const types = {html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8', gz:'application/gzip',
  json:'application/json', png:'image/png', webmanifest:'application/manifest+json'};
const publicFiles = new Set(['index.html','manifest.webmanifest','apple-touch-icon.png','icon-512.png']);
// No graph, checkpoint or arbitrary modules are served alongside the route data.
const trips = /^trips\/[a-f0-9]{16}\/(?:worker\.js|list\.json|tiles\/-?\d+,-?\d+\.gz|anchors\/\d+\.gz)$/;
export const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD')
    return res.writeHead(405, {Allow:'GET, HEAD'}).end();
  const path = req.url.split('?')[0];
  if (path === '/healthz') return res.writeHead(200, {'Content-Type':'text/plain'}).end('ok');
  const name = path === '/' ? 'index.html' : path.slice(1);
  if (!publicFiles.has(name) && !trips.test(name) && !/^data\/(?:[\w-]+\/)*[\w-]+\.(?:gz|js)$/.test(name))
    return res.writeHead(404).end();
  const file = fileURLToPath(new URL(name, import.meta.url));
  const route = routes.get(name);
  let bytes, size;
  if (route) {
    try { bytes = await routeTile(name, route); }
    catch (error) {
      console.error(name, error.message);
      return res.writeHead(503).end();
    }
    size = bytes.length;
  } else {
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return res.writeHead(404).end();
    size = info.size;
  }
  // Gzip is a game asset, decompressed explicitly by DecompressionStream.
  res.writeHead(200, {
    'Content-Type':types[name.split('.').at(-1)], 'Content-Length':size,
    'Cache-Control':trips.test(name)?'public, max-age=31536000, immutable':'no-cache'
  });
  if (req.method === 'HEAD') return res.end();
  if (bytes) return res.end(bytes);
  const stream = createReadStream(file);
  res.on('close', () => stream.destroy());
  stream.on('error', () => res.destroy()).pipe(res);
});
if(process.env.NZ_ROAD_SERVER!=='1')server.listen(Number(process.env.PORT || 3000), process.env.STATIC_HOST || '0.0.0.0', () => {
  console.log('NZ site listening on port', server.address().port);
});
