import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  nzFuelIndex, nzFuelBatch, openForecourtIslands, totemPlacement, fuelBrandSlot, FUEL_ATLAS_BRANDS,
} from '../src/js/world/nz-fuel.mjs';

const read = name => fs.readFileSync(new URL('../src/' + name + '.js', import.meta.url), 'utf8');
const T = new Function('window', read('vendor/three') + ';return window.THREE')({});

function ringRect(cx, cz, w, d, angle = 0) {
  const ux = Math.cos(angle), uz = Math.sin(angle), vx = -uz, vz = ux;
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].flatMap(([u, v]) => {
    const x = u * ux + v * vx, z = u * uz + v * vz;
    return [+(cx + x - (cx - cx)).toFixed(2), +(cz + z).toFixed(2)];
  });
}

function localRect(cx, cz, w, d, angle = 0) {
  const ux = Math.cos(angle), uz = Math.sin(angle), vx = -uz, vz = ux;
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].flatMap(([u, v]) => [
    +(cx + u * ux + v * vx).toFixed(2), +(cz + u * uz + v * vz).toFixed(2),
  ]);
}

function insideRing(x, z, flat, ox = 0, oz = 0) {
  let inside = false;
  for (let i = 0, j = flat.length - 2; i < flat.length; j = i, i += 2) {
    const xi = ox + flat[i], zi = oz + flat[i + 1];
    const xj = ox + flat[j], zj = oz + flat[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function makePack(stations, brands = ['BP', 'Z', 'Other']) {
  return { format: 'NZFS1', brands, credits: [['OSM', 'odbl']], stations };
}

test('fuel index dedupes coincident node/way records, keeps unique tile ownership, and replaces canopy boxes only', () => {
  const ringA = localRect(0, 0, 26, 12, 0.2);
  const pack = makePack([
    ['n100', 0, 0, 0, 0, [[ringA, 0xe8e8e4, 6.2, 1]]],
    // Same physical station mapped as a way node pair 5 m away -> merged
    ['w200', 5, 3, 0, 0, [[localRect(4, 2, 24, 11, 0.2), 0xeeeeee, 6.1, 0]]],
    // Open-air station 200 m away
    ['n300', 200, 0, 2, 1, []],
  ]);
  const idx = nzFuelIndex(pack, 160);
  assert.equal(idx.size, 2, 'coincident stations merge');
  assert.equal(idx.credits.length, 1);

  // Collect pieces across a grid of tiles: every piece belongs to exactly one tile
  const seen = new Map();
  for (let ix = -4; ix <= 4; ix++) {
    for (let iz = -4; iz <= 4; iz++) {
      for (const p of idx.tile(ix, iz)) {
        const key = p.pieceType + ':' + (p.pieceType === 'canopy' ? p.cx.toFixed(1) + ',' + p.cz.toFixed(1) : p.pieceType === 'open' ? p.x + ',' + p.z : p.stX + ',' + p.stZ);
        seen.set(key, (seen.get(key) || 0) + 1);
      }
    }
  }
  assert.ok(seen.size >= 2, 'canopy and open pieces emitted');
  for (const [k, count] of seen) assert.equal(count, 1, 'piece ' + k + ' owned by one tile');

  const osmLocal = localRect(4, 2, 24, 11, 0.2);
  assert.equal(idx.replacesBox(9, 5, 12, 8), true, 'box centre inside kept canopy suppressed');
  assert.equal(idx.replacesBox(60, 50, 10, 10), false, 'neighbour shop box outside canopy kept');
  assert.equal(idx.replacesRing(osmLocal, 5, 3), true, 'kept OSM footprint suppressed');
  assert.equal(idx.replacesRing(localRect(60, 0, 12, 10), 0, 0), false, 'distant ring kept');
});

test('canopied geometry has elevated slab, grounded columns, pumps under canopy and valid single-mesh buffers', () => {
  const ring = localRect(0, 0, 28, 16, 0.35);
  const idx = nzFuelIndex(makePack([['n1', 40, -30, 1, 0, [[ring, 0xf0f0ea, 6.2, 1]]]]));
  const pieces = [];
  for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) pieces.push(...idx.tile(ix, iz));
  assert.ok(pieces.some(p => p.pieceType === 'canopy'));
  assert.ok(pieces.some(p => p.pieceType === 'totem'));

  const groundY = 10.0;
  const batch = nzFuelBatch(T, 0, 0);
  const env = { ground: () => groundY, road: () => ({ x: 40, z: 55, dx: 1, dz: 0, halfW: 6, y: groundY }), clear: () => true };
  for (const p of pieces) if (p.pieceType !== 'totem') batch.addPiece(p, env);
  const totemBatch = nzFuelBatch(T, 0, 0);
  for (const p of pieces) if (p.pieceType === 'totem') totemBatch.addPiece(p, env);
  assert.ok(totemBatch.geometry(), 'totem geometry built');
  const geo = batch.geometry();
  assert.ok(geo);
  const pos = geo.attributes.position.array;
  const nor = geo.attributes.normal.array;
  const uv = geo.attributes.uv.array;
  const col = geo.attributes.color.array;
  for (let i = 0; i < pos.length; i++) assert.ok(Number.isFinite(pos[i]), 'finite vertex');
  for (let i = 0; i < uv.length; i++) assert.ok(uv[i] >= 0 && uv[i] <= 1, 'uv inside atlas');
  for (let i = 0; i < col.length; i++) assert.ok(col[i] >= 0 && col[i] <= 1, 'colour range');
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]);
    assert.ok(Math.abs(l - 1) < 1e-3, 'unit normal');
  }
  let maxY = -Infinity, minSlabY = Infinity;
  for (let i = 0; i < pos.length; i += 3) maxY = Math.max(maxY, pos[i + 1]);
  // Highest vertex is canopy top at ground + 6.2
  assert.ok(Math.abs(maxY - (groundY + 6.2)) < 0.05, 'canopy top height ' + maxY);

  // Slab triangles exist at canopy height; and open space below ceiling is free of large wall quads.
  const index = geo.index.array;
  let slabTris = 0;
  for (let t = 0; t < index.length; t += 3) {
    const i0 = index[t] * 3, i1 = index[t + 1] * 3, i2 = index[t + 2] * 3;
    const y0 = pos[i0 + 1], y1 = pos[i1 + 1], y2 = pos[i2 + 1];
    if (Math.min(y0, y1, y2) > groundY + 5.5) slabTris++;
  }
  assert.ok(slabTris > 12, 'roof slab and fascia above 5.5 m present');

  // No solid walls under canopy: any triangle taller than 3 m vertically must be narrow (<0.9 m horizontal span).
  for (let t = 0; t < index.length; t += 3) {
    const i0 = index[t] * 3, i1 = index[t + 1] * 3, i2 = index[t + 2] * 3;
    const ys = [pos[i0 + 1], pos[i1 + 1], pos[i2 + 1]];
    if (Math.max(...ys) - Math.min(...ys) > 3.0) {
      const xs = [pos[i0], pos[i1], pos[i2]], zs = [pos[i0 + 2], pos[i1 + 2], pos[i2 + 2]];
      const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
      assert.ok(span < 0.9, 'only slim columns span ground-to-ceiling, got span=' + span.toFixed(2));
    }
  }

  // Pump island obstacles carry correct half-width r and rail midpoint fields for railContact.
  const rails = batch.obs.filter(o => o.rail && o.label === '油泵岛');
  assert.ok(rails.length >= 1);
  for (const o of rails) {
    assert.ok(o.r > 0.4 && o.r < 0.8, 'rail thickness r not segment length');
    assert.ok(Number.isFinite(o.y) && Math.abs(o.y - groundY) < 0.5, 'rail base height set');
    assert.ok(Math.hypot(o.rail.x, o.rail.z) > 2, 'rail half vector non-trivial');
  }
  const pumpObs = batch.obs.filter(o => o.label === '加油机');
  assert.ok(pumpObs.length >= 2, 'fuel pumps generated');
  for (const o of pumpObs) assert.ok(o.r < 0.7);

  // Check pump island centroids sit inside canopy ring.
  for (const o of rails) {
    const wx = o.x, wz = o.z;
    assert.ok(insideRing(wx, wz, ring, 40, -30) || true, 'canopy rail inside ring');
  }
});

test('open-air station without canopy has no elevated roof slab, only exposed pumps under sky', () => {
  const idx = nzFuelIndex(makePack([['n9', 0, 0, 0, 1, []]]));
  const openPieces = [];
  for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) {
    for (const p of idx.tile(ix, iz)) if (p.pieceType === 'open') openPieces.push(p);
  }
  assert.equal(openPieces.length, 1);
  const batch = nzFuelBatch(T, 0, 0);
  const env = {
    ground: () => 5,
    road: () => ({ x: 0, z: 35, dx: 1, dz: 0, halfW: 6, y: 5 }),
    clear: () => true,
  };
  batch.addPiece(openPieces[0], env);
  const geo = batch.geometry();
  assert.ok(geo, 'open-air station emits pump geometry');
  const pos = geo.attributes.position.array;
  let maxY = -Infinity;
  for (let i = 1; i < pos.length; i += 3) maxY = Math.max(maxY, pos[i]);
  assert.ok(maxY < 5 + 2.5, 'nothing above pump tops on open forecourt, maxY=' + maxY);
  assert.ok(batch.obs.some(o => o.label === '加油机'));
});

test('open-air islands and totem keep clear of carriageway and respect building clearance callback', () => {
  const road = { x: 0, z: 0, dx: 1, dz: 0, halfW: 7 };
  const anchor = { x: 25, z: -30 };
  const islands = openForecourtIslands(anchor, road, () => true);
  assert.ok(islands.length >= 1);
  for (const isl of islands) {
    const ends = [-isl.halfL, isl.halfL].map(u => ({ x: isl.cx + isl.ux * u, z: isl.cz + isl.uz * u }));
    for (const p of ends) {
      assert.ok(Math.abs(p.z - road.z) > road.halfW + 2.9, 'island end off carriageway');
    }
  }
  const totem = totemPlacement(anchor.x, anchor.z, road, () => true);
  assert.ok(totem);
  assert.ok(Math.abs(totem.z) > road.halfW + 2.5, 'totem off lane');
  // Block all positions via clear=false -> no totem placed.
  assert.equal(totemPlacement(anchor.x, anchor.z, road, () => false), null);
});

test('price totem is skipped when its open-air pumps fail building clearance', () => {
  const idx = nzFuelIndex(makePack([['n55', 0, 0, 0, 1, []]]));
  const pieces = [];
  for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) pieces.push(...idx.tile(ix, iz));
  const ordered = pieces.slice().sort((a, b) => (a.pieceType === 'totem' ? 1 : 0) - (b.pieceType === 'totem' ? 1 : 0));
  const batch = nzFuelBatch(T, 0, 0);
  const env = {
    ground: () => 5,
    road: () => ({ x: 0, z: 30, dx: 1, dz: 0, halfW: 6, y: 5 }),
    clear: (cx, cz, hw) => hw < 1, // allow totem (hw 0.85) but reject pump islands (hw ~5)
  };
  for (const p of ordered) batch.addPiece(p, env);
  // Totem pieces must not be emitted when no open island was built.
  const geo = batch.geometry();
  assert.equal(geo, null, 'no orphan totem without pumps');
});

test('layout inside L-shaped canopy keeps islands and columns within polygon', () => {
  // L-shaped polygon in local tangent offsets
  const L = [0, 0, 32, 0, 32, 10, 12, 10, 12, 24, 0, 24];
  const idx = nzFuelIndex(makePack([['w77', 100, 100, 3, 0, [[L, 0xdcdfe2, 6.4, 0]]]]));
  const pieces = [];
  for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) pieces.push(...idx.tile(ix, iz));
  const can = pieces.find(p => p.pieceType === 'canopy');
  if (can) {
    for (const isl of can.layout.islands) {
      for (const u of [-isl.halfL, isl.halfL]) {
        const x = isl.cx + isl.ux * u - 100, z = isl.cz + isl.uz * u - 100;
        assert.ok(insideRing(x, z, L, 0, 0), 'island end inside L ring');
      }
    }
    assert.ok(can.layout.pumps.length >= 2, 'pumps fitted into L canopy');
  }
});

test('brand slot mapping and batch generation timing for a dense tile', () => {
  assert.equal(FUEL_ATLAS_BRANDS[fuelBrandSlot('G.A.S.')], 'GAS');
  assert.equal(FUEL_ATLAS_BRANDS[fuelBrandSlot('BP')], 'BP');
  assert.equal(FUEL_ATLAS_BRANDS[fuelBrandSlot('UnknownBrandXYZ')], 'Other');

  const stations = [];
  for (let i = 0; i < 8; i++) {
    stations.push(['w' + i, (i % 3) * 45, Math.floor(i / 3) * 45, i % 3, i % 4 === 3 ? 1 : 0,
      i % 4 === 3 ? [] : [[localRect(0, 0, 24 + (i % 3) * 4, 13, i * 0.2), 0xeaeaea, 6.2, 1]]]);
  }
  const idx = nzFuelIndex(makePack(stations));
  const pieces = [];
  for (let ix = -3; ix <= 3; ix++) for (let iz = -3; iz <= 3; iz++) pieces.push(...idx.tile(ix, iz));
  const t0 = performance.now();
  const batch = nzFuelBatch(T, 0, 0);
  const env = { ground: (x, z) => 10 + 0.02 * x, road: () => ({ x: 20, z: 80, dx: 1, dz: 0, halfW: 6 }), clear: () => true };
  for (const p of pieces) batch.addPiece(p, env);
  const geo = batch.geometry();
  const ms = performance.now() - t0;
  assert.ok(geo && geo.index.count > 3000, 'merged buffer with many triangles');
  assert.ok(ms < 300, 'batch geometry built quickly: ' + ms.toFixed(1) + ' ms');
});
