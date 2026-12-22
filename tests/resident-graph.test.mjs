import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {buildWellingtonTraffic} from '../tools/build-wellington-traffic.mjs';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';

const missing = ['nz-wellington','nz-streets'].some(name=>!existsSync(new URL('../maps/'+name+'.gz',import.meta.url)));
let cached;
const load = () => cached ??= buildWellingtonTraffic();

test('resident graph includes the Wellington sample roads and valid directed edges', {skip: missing}, () => {
  const graph = load();
  assert.equal(graph.version, 1);
  assert.ok(graph.edges.length > 1000);
  for (const [id, edge] of graph.edges.entries()) {
    assert.equal(edge.id, id);
    assert.ok(edge.length > 0 && edge.speed > 0);
    assert.ok(Number.isFinite(edge.x) && Number.isFinite(edge.endZ));
  }
  for (const sample of WELLINGTON_ROOM.samples) assert.ok(graph.edges.some(edge => edge.way === sample.road.way), sample.id);
});

test('resident graph has consistent junction positions and a connected regional backbone', {skip: missing}, () => {
  const {edges} = load();
  const positions = new Map(), parent = [];
  function root(n) { if (parent[n] === undefined) parent[n] = n; return parent[n] === n ? n : parent[n] = root(parent[n]); }
  for (const e of edges) {
    for (const [id, x, z] of [[e.from,e.x,e.z],[e.to,e.endX,e.endZ]]) {
      const old = positions.get(id);
      if (old) assert.ok(Math.hypot(old[0]-x, old[1]-z) < 0.001, `node ${id} joins different positions`);
      else positions.set(id, [x,z]);
    }
    parent[root(e.from)] = root(e.to);
  }
  const sizes = new Map();
  for (const e of edges) { const id = root(e.from); sizes.set(id, (sizes.get(id) || 0) + 1); }
  assert.ok(Math.max(...sizes.values()) / edges.length > .95, 'regional backbone');
  const signalled = edges.filter(e => e.signal);
  assert.ok(signalled.length > 0 && signalled.length < edges.length / 20);
  assert.ok(edges.some(e => e.service === 'Karori Road'));
  assert.ok(edges.some(e => !e.service));
});

test('shared bridge endpoints connect without welding unkeyed crossings', {skip: missing}, async () => {
  const {readFileSync} = await import('node:fs');
  const {gunzipSync} = await import('node:zlib');
  const source = readFileSync(new URL('../src/js/world/road-network/061-japan.js', import.meta.url), 'utf8');
  const decode = new Function(source.slice(source.indexOf('function nationDecodeRoads('), source.indexOf('function nationPackLoad(')) + '\nreturn nationDecodePack;')();
  const bytes = gunzipSync(readFileSync(new URL('../maps/nz-wellington.gz', import.meta.url)));
  const roads = decode(Uint8Array.from(bytes).buffer).roads;
  const shared = new Map();
  for (const [way,,,layer,,,,points] of roads) for (let i=0;i<points.length;i+=4) {
    if (!points[i+3]) continue;
    const key = `${points[i+3]}:${points[i]}:${points[i+1]}`;
    if (!shared.has(key)) shared.set(key, []);
    shared.get(key).push({way,layer,x:points[i],z:points[i+1]});
  }
  const graph = buildWellingtonTraffic(), at = new Map();
  for (const e of graph.edges) for (const [id,x,z] of [[e.from,e.x,e.z],[e.to,e.endX,e.endZ]]) {
    const key = `${e.way}:${x}:${z}`;
    if (!at.has(key)) at.set(key, new Set());
    at.get(key).add(id);
  }
  let checked = 0;
  for (const group of shared.values()) {
    const bridge = group.find(a => a.layer === 1);
    const ground = group.find(a => a.layer === 0 && a.way !== bridge?.way);
    if (!bridge || !ground) continue;
    const a = at.get(`${bridge.way}:${bridge.x}:${bridge.z}`), b = at.get(`${ground.way}:${ground.x}:${ground.z}`);
    if (!a || !b) continue;
    assert.ok([...a].some(id => b.has(id)), `shared bridge endpoint ${JSON.stringify({bridge,ground,a:[...a],b:[...b]})}`);
    checked++;
  }
  assert.ok(checked > 0, 'real bridge endpoints exercised');
});

test('real traffic controls and density zones are attached locally', {skip: missing}, async () => {
  const {readFileSync} = await import('node:fs');
  const {gunzipSync} = await import('node:zlib');
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../maps/nz-streets.gz', import.meta.url))));
  const {edges} = load();
  const zones = new Set(edges.map(e => e.zone));
  assert.deepEqual(zones, new Set(['urban','suburban','rural']));
  const controlled = edges.filter(e => e.signal);
  assert.ok(controlled.length > 100 && controlled.length < edges.length / 100);
  for (const e of controlled) {
    assert.ok(Number.isInteger(e.phase) && e.cycle >= 34);
    assert.ok(data.signals.some(([,x,z,flags,,,,controller,axes]) => (flags & 1) && controller % 127 <= 126 && axes * 23 + 11 === e.cycle && Math.hypot(x-e.endX,z-e.endZ) < 32));
  }
  const restricted = edges.filter(e => e.blockedWays?.length);
  assert.ok(restricted.length > 0);
  for (const e of restricted) {
    assert.ok(data.traffic.turns.some(([from,, ,x,z]) => from === e.way && Math.hypot(x-e.endX,z-e.endZ) <= 5.5));
    assert.ok(e.blockedWays.every(Number.isSafeInteger));
  }
});
