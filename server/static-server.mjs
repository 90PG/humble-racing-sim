// NZ uses the main site's relay. Serve only the page and its static data.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const types = {html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8', gz:'application/gzip'};
const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD')
    return res.writeHead(405, {Allow:'GET, HEAD'}).end();
  const path = req.url.split('?')[0];
  if (path === '/healthz') return res.writeHead(200, {'Content-Type':'text/plain'}).end('ok');
  const name = path === '/' ? 'index.html' : path.slice(1);
  if (name !== 'index.html' && !/^data\/(?:[\w-]+\/)*[\w-]+\.(?:gz|js)$/.test(name))
    return res.writeHead(404).end();
  const file = fileURLToPath(new URL(name, import.meta.url));
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return res.writeHead(404).end();
  // Gzip is a game asset, decompressed explicitly by DecompressionStream.
  res.writeHead(200, {
    'Content-Type':types[name.split('.').at(-1)], 'Content-Length':info.size,
    'Cache-Control':'no-cache'
  });
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file);
  res.on('close', () => stream.destroy());
  stream.on('error', () => res.destroy()).pipe(res);
});
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log('NZ site listening on port', server.address().port);
});
