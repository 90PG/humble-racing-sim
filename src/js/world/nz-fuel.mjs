// NZ fuel stations surveyed offline from OSM + LINZ LiDAR DSM/DEM + orthophoto (maps/nz-fuel.gz, NZFS1).
// One merged mesh per 160 m city tile carries canopies, columns, pump islands, pumps and price totems.

export const FUEL_ATLAS_BRANDS = [
  'BP', 'Z', 'Mobil', 'Caltex', 'Gull', 'GAS', 'NPD', 'Challenge',
  'Waitomo', 'Allied', 'PAK\'nSAVE', 'McKeown', 'RD Petroleum', 'New World', 'U-GO', 'Other',
];

export const FUEL_PUMP_CAP = {
  BP: 0x007a33, Z: 0xe1251b, Mobil: 0x005baa, Caltex: 0x0057a8, Gull: 0xffd200, GAS: 0xd71920,
  NPD: 0x0057a8, Challenge: 0xe8481d, Waitomo: 0x7ac143, Allied: 0xd8261c, 'PAK\'nSAVE': 0xffd200,
  McKeown: 0x1f5fa8, 'RD Petroleum': 0x1f6d43, 'New World': 0xd91f26, 'U-GO': 0x1f2a44, Other: 0x4b6b7c,
};
export const FUEL_BRAND_STYLE = {
  BP: { bg: '#007a33', fg: '#ffffff', accent: '#ffd100', pump: 0xeef0ea, label: 'BP' },
  Z: { bg: '#e1251b', fg: '#ffffff', accent: '#ffd200', pump: 0xf2f2ee, label: 'Z' },
  Mobil: { bg: '#f4f4f2', fg: '#005baa', accent: '#e31b23', pump: 0xf2f3f0, label: 'Mobil' },
  Caltex: { bg: '#0057a8', fg: '#ffffff', accent: '#e41e26', pump: 0xf0f2f4, label: 'Caltex' },
  Gull: { bg: '#ffd200', fg: '#181818', accent: '#181818', pump: 0x2b2b2b, label: 'Gull' },
  GAS: { bg: '#ffd200', fg: '#d71920', accent: '#d71920', pump: 0xf0f0ea, label: 'G.A.S.' },
  NPD: { bg: '#0057a8', fg: '#ffffff', accent: '#ffd200', pump: 0xeef1f4, label: 'NPD' },
  Challenge: { bg: '#e8481d', fg: '#ffffff', accent: '#1d4f91', pump: 0xf2f0ec, label: 'Challenge' },
  Waitomo: { bg: '#1e1e1c', fg: '#ffffff', accent: '#7ac143', pump: 0x252525, label: 'Waitomo' },
  Allied: { bg: '#d8261c', fg: '#ffffff', accent: '#1c4d8c', pump: 0xf0efec, label: 'Allied' },
  'PAK\'nSAVE': { bg: '#ffd200', fg: '#111111', accent: '#111111', pump: 0x242424, label: 'PAK\'nSAVE' },
  McKeown: { bg: '#1f5fa8', fg: '#ffffff', accent: '#f0f0f0', pump: 0xeef0f2, label: 'McKeown' },
  'RD Petroleum': { bg: '#1f6d43', fg: '#ffffff', accent: '#ffd200', pump: 0xeeeeea, label: 'RD' },
  'New World': { bg: '#d91f26', fg: '#ffffff', accent: '#f4d000', pump: 0xf0f0ec, label: 'New World' },
  'U-GO': { bg: '#1f2a44', fg: '#ffd200', accent: '#ffd200', pump: 0xe8eaee, label: 'U-GO' },
  Other: { bg: '#d8dcd8', fg: '#26313b', accent: '#4b6b7c', pump: 0xe8eae6, label: '' },
};

// UV rects inside the shared 1024x1024 atlas (canvas pixel coords -> Three flipY UVs).
const ATLAS_W = 1024, ATLAS_H = 1024;
export function fuelUvRect(x, y, w, h) {
  const p = 2.5;
  return [(x + p) / ATLAS_W, 1 - (y + h - p) / ATLAS_H, (x + w - p) / ATLAS_W, 1 - (y + p) / ATLAS_H];
}
export const FUEL_UV = {
  white: fuelUvRect(960, 480, 64, 32),
  glow: fuelUvRect(960, 520, 64, 32),
  price: fuelUvRect(512, 0, 512, 200),
  pump0: fuelUvRect(512, 200, 128, 260),
  pump1: fuelUvRect(640, 200, 128, 260),
  fascia(slot) {
    return fuelUvRect(0, slot * 60, 512, 60);
  },
  logo(slot) {
    return fuelUvRect(768 + (slot % 4) * 64, 200 + Math.floor(slot / 4) * 64, 64, 64);
  },
};

export function fuelBrandSlot(brandName) {
  if (brandName === 'G.A.S.') return FUEL_ATLAS_BRANDS.indexOf('GAS');
  const i = FUEL_ATLAS_BRANDS.indexOf(brandName);
  return i < 0 ? FUEL_ATLAS_BRANDS.indexOf('Other') : i;
}

function pointInPoly(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, zi = pts[i].z, xj = pts[j].x, zj = pts[j].z;
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function polyArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a * 0.5;
}

function minRect(pts) {
  let best = null;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const ex = b.x - a.x, ez = b.z - a.z, el = Math.hypot(ex, ez);
    if (el < 0.2) continue;
    const ux = ex / el, uz = ez / el, vx = -uz, vz = ux;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of pts) {
      const u = (p.x - a.x) * ux + (p.z - a.z) * uz;
      const v = (p.x - a.x) * vx + (p.z - a.z) * vz;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
    const w = u1 - u0, d = v1 - v0, area = w * d;
    if (!best || area < best.area) {
      const cu = (u0 + u1) * 0.5, cv = (v0 + v1) * 0.5;
      best = { area, cx: a.x + ux * cu + vx * cv, cz: a.z + uz * cu + vz * cv, w, d, ux, uz, vx, vz };
    }
  }
  if (!best) return null;
  let ux = best.ux, uz = best.uz, vx = -best.uz, vz = best.ux, w = best.w, d = best.d;
  if (w < d) { ux = best.vx; uz = best.vz; vx = -best.ux; vz = -best.uz; w = best.d; d = best.w; }
  return { area: best.area, cx: best.cx, cz: best.cz, w, d, ux, uz, vx, vz };
}

function overlapFraction(ptsA, ptsB) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of ptsA) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const step = Math.max(1.5, Math.max(maxX - minX, maxZ - minZ) / 18);
  let insideA = 0, both = 0;
  for (let z = minZ + step * 0.5; z < maxZ; z += step) {
    for (let x = minX + step * 0.5; x < maxX; x += step) {
      if (pointInPoly(x, z, ptsA)) {
        insideA++;
        if (pointInPoly(x, z, ptsB)) both++;
      }
    }
  }
  return insideA ? both / insideA : 0;
}

function canopyLayout(pts) {
  const rect = minRect(pts);
  if (!rect) return { rect: null, columns: [], islands: [], pumps: [], lightBars: [] };
  const { cx, cz, w, d, ux, uz, vx, vz } = rect;
  const inset = 1.35;
  const columns = [];
  const addCol = (x, z) => {
    if (!pointInPoly(x, z, pts)) return;
    if (columns.some(c => (c.x - x) ** 2 + (c.z - z) ** 2 < 2.25)) return;
    columns.push({ x, z });
  };
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    addCol(cx + su * (w * 0.5 - inset) * ux + sv * (d * 0.5 - inset) * vx,
      cz + su * (w * 0.5 - inset) * uz + sv * (d * 0.5 - inset) * vz);
  }
  const extra = Math.floor((w - 4) / 10);
  for (let i = 1; i <= extra; i++) {
    const off = -w * 0.5 + (w * i) / (extra + 1);
    for (const sv of [-1, 1]) {
      addCol(cx + off * ux + sv * (d * 0.5 - inset) * vx,
        cz + off * uz + sv * (d * 0.5 - inset) * vz);
    }
  }
  if (d > 17) {
    for (const su of [-1, 1]) {
      addCol(cx + su * (w * 0.5 - inset) * ux, cz + su * (w * 0.5 - inset) * uz);
    }
  }

  const rows = d <= 12.5 ? [0] : d <= 23 ? [-d * 0.22, d * 0.22] : [-d * 0.27, 0, d * 0.27];
  const islands = [], pumps = [], lightBars = [];
  for (const offV of rows) {
    let halfL = Math.min(w * 0.36, 13.5);
    let ok = false;
    while (halfL >= 3.2) {
      const corners = [
        [-halfL, offV - 0.62], [halfL, offV - 0.62], [halfL, offV + 0.62], [-halfL, offV + 0.62],
      ].map(([u, v]) => ({ x: cx + u * ux + v * vx, z: cz + u * uz + v * vz }));
      const endsIn = corners.every(p => pointInPoly(p.x, p.z, pts));
      ok = endsIn;
      if (ok) break;
      halfL -= 0.8;
    }
    if (!ok) continue;
    const length = halfL * 2;
    islands.push({ cx: cx + offV * vx, cz: cz + offV * vz, halfL, ux, uz, vx, vz, length });
    const nPump = Math.max(1, Math.min(5, Math.round(length / 6.4)));
    for (let i = 0; i < nPump; i++) {
      const u = nPump === 1 ? 0 : -halfL * 0.84 + (2 * halfL * 0.84 * i) / (nPump - 1);
      const px = cx + u * ux + offV * vx, pz = cz + u * uz + offV * vz;
      if (!pointInPoly(px, pz, pts)) continue;
      if (columns.some(col => (col.x - px) ** 2 + (col.z - pz) ** 2 < 1.2)) continue;
      pumps.push({ x: px, z: pz, ux, uz, vx, vz, offV });
    }
    const nLight = Math.max(1, Math.round(length / 7));
    for (let i = 0; i < nLight; i++) {
      const u = nLight === 1 ? 0 : -halfL * 0.8 + (1.6 * halfL * i) / (nLight - 1);
      const lx = cx + u * ux + offV * vx, lz = cz + u * uz + offV * vz;
      if (pointInPoly(lx, lz, pts)) lightBars.push({ x: lx, z: lz });
    }
  }
  return { rect, columns, islands, pumps, lightBars };
}

// LINZ Wellington 2025 BQ31_1000_2028/2029. Survey only the pump
// roofs, excluding the attached shop and workshop. The two Mobil ways
// describe the same span. Use the same corners before deduplication.
const karoriRoofs = new Map([
  ['n995646591', [161950.04,-22139.29,161965.09,-22144.70,161969.80,-22131.48,161954.75,-22126.08]],
  ['w264836999', [162093.32,-22143.82,162128.12,-22156.32,162130.74,-22148.96,162095.95,-22136.46]],
]);
karoriRoofs.set('w587376621', karoriRoofs.get('w264836999'));

export function nzFuelIndex(pack, tileSize = 160) {
  const stations = [];
  const canopyBins = new Map(), pieceBins = new Map(), tilePieces = new Map();
  const binKey = (i, j) => (i + 32768) * 65536 + (j + 32768);
  const insertBin = (map, minX, minZ, maxX, maxZ, item) => {
    for (let i = Math.floor(minX / 32); i <= Math.floor(maxX / 32); i++) {
      for (let j = Math.floor(minZ / 32); j <= Math.floor(maxZ / 32); j++) {
        const k = binKey(i, j);
        let arr = map.get(k);
        if (!arr) map.set(k, arr = []);
        arr.push(item);
      }
    }
  };
  if (!pack || pack.format !== 'NZFS1' || !Array.isArray(pack.stations)) {
    return { size: 0, credits: [], tile: () => [], nearCanopies: () => [], replacesBox: () => false, replacesRing: () => false };
  }
  const brands = Array.isArray(pack.brands) ? pack.brands : [];
  const raw = [];
  for (const row of pack.stations) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const [id, ax, az, b, openFlag, canArr] = row;
    if (![ax, az, b].every(Number.isFinite)) continue;
    const canopies = [];
    for (const c of canArr || []) {
      const roof = karoriRoofs.get(id);
      const flat = roof || c?.[0];
      if (!Array.isArray(flat) || flat.length < 6 || flat.length % 2) continue;
      const pts = [];
      for (let i = 0; i < flat.length; i += 2) pts.push({ x: (roof ? 0 : ax) + flat[i], z: (roof ? 0 : az) + flat[i + 1] });
      let ccx = 0, ccz = 0;
      for (const p of pts) { ccx += p.x; ccz += p.z; }
      ccx /= pts.length; ccz /= pts.length;
      const area = Math.abs(polyArea(pts));
      if (area < 32 || area > 2400 || Math.hypot(ccx - ax, ccz - az) > 50) continue;
      if (canopies.some(prev => overlapFraction(prev.pts, pts) > 0.35 || overlapFraction(pts, prev.pts) > 0.35)) continue;
      canopies.push({ pts, colour: Number.isFinite(c[1]) ? c[1] : 0xe6e8e4, height: Math.min(9, Math.max(5, c[2] || 6.2)), source: c[3] || 0, cx: ccx, cz: ccz, area });
    }
    raw.push({ id: String(id), x: ax, z: az, brand: brands[b] || 'Other', brandIdx: b, open: openFlag === 1 || canopies.length === 0, canopies });
  }
  // Merge coincident node/way OSM records of the same physical station (within 19 m).
  raw.sort((a, b) => (b.canopies.length - a.canopies.length) || (b.id[0] === 'w' ? 1 : 0) - (a.id[0] === 'w' ? 1 : 0));
  const kept = [];
  for (const st of raw) {
    const prev = kept.find(k => (k.x - st.x) ** 2 + (k.z - st.z) ** 2 < 19 * 19);
    if (prev) {
      for (const c of st.canopies) {
        if (!prev.canopies.some(p => overlapFraction(c.pts, p.pts) > 0.3 || overlapFraction(p.pts, c.pts) > 0.3)) prev.canopies.push(c);
      }
      if (!prev.open || prev.canopies.length) prev.open = prev.canopies.length === 0;
      continue;
    }
    st.open = st.canopies.length === 0;
    kept.push(st);
  }

  for (const st of kept) {
    stations.push(st);
    const pieceList = [];
    if (st.canopies.length) {
      for (const c of st.canopies) {
        const layout = canopyLayout(c.pts);
        if (!layout.rect || !layout.pumps.length) continue;
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const p of c.pts) {
          minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
          minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
        }
        const canopy = { ...c, layout, minX, maxX, minZ, maxZ, pieceType: 'canopy', brand: st.brand, slot: fuelBrandSlot(st.brand) };
        insertBin(canopyBins, minX - 1, minZ - 1, maxX + 1, maxZ + 1, canopy);
        const ix = Math.floor(canopy.cx / tileSize), iz = Math.floor(canopy.cz / tileSize), key = binKey(ix, iz);
        if (!tilePieces.has(key)) tilePieces.set(key, []);
        tilePieces.get(key).push(canopy);
        pieceList.push(canopy);
      }
    } else {
      // Open-air forecourt piece is owned by the tile containing its anchor.
      const piece = { pieceType: 'open', x: st.x, z: st.z, brand: st.brand, slot: fuelBrandSlot(st.brand) };
      insertBin(pieceBins, st.x - 4, st.z - 4, st.x + 4, st.z + 4, piece);
      const ix = Math.floor(st.x / tileSize), iz = Math.floor(st.z / tileSize), key = binKey(ix, iz);
      if (!tilePieces.has(key)) tilePieces.set(key, []);
      tilePieces.get(key).push(piece);
      pieceList.push(piece);
    }
    // One price totem per station, owned by tile of its placed position (fallback: anchor tile).
    const totem = { pieceType: 'totem', stX: st.x, stZ: st.z, openStation: st.open, brand: st.brand, slot: fuelBrandSlot(st.brand) };
    const tix = Math.floor(st.x / tileSize), tiz = Math.floor(st.z / tileSize), tkey = binKey(tix, tiz);
    if (!tilePieces.has(tkey)) tilePieces.set(tkey, []);
    tilePieces.get(tkey).push(totem);
  }

  function nearCanopies(x, z, radius = 0) {
    const out = new Set();
    for (let i = Math.floor((x - radius) / 32); i <= Math.floor((x + radius) / 32); i++) {
      for (let j = Math.floor((z - radius) / 32); j <= Math.floor((z + radius) / 32); j++) {
        for (const c of canopyBins.get(binKey(i, j)) || []) out.add(c);
      }
    }
    return [...out];
  }

  function replacesBox(x, z, w, d) {
    for (const c of nearCanopies(x, z, Math.hypot(w, d) * 0.5)) {
      if (pointInPoly(x, z, c.pts)) return true;
      const corners = [[-0.4, -0.4], [-0.4, 0.4], [0.4, -0.4], [0.4, 0.4]];
      let inCount = 0;
      for (const [su, sv] of corners) if (pointInPoly(x + su * w, z + sv * d, c.pts)) inCount++;
      if (inCount >= 3) return true;
    }
    return false;
  }

  function replacesRing(flatWorld, offX = 0, offZ = 0) {
    if (!Array.isArray(flatWorld) || flatWorld.length < 6) return false;
    const pts = [];
    for (let i = 0; i < flatWorld.length; i += 2) pts.push({ x: offX + flatWorld[i], z: offZ + flatWorld[i + 1] });
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    const near = nearCanopies((minX + maxX) * 0.5, (minZ + maxZ) * 0.5, Math.max(maxX - minX, maxZ - minZ) * 0.6);
    for (const c of near) {
      if (overlapFraction(pts, c.pts) > 0.45 || overlapFraction(c.pts, pts) > 0.62) return true;
    }
    return false;
  }

  return {
    size: stations.length,
    credits: pack.credits || [],
    tile: (ix, iz) => tilePieces.get(binKey(ix, iz)) || [],
    nearCanopies,
    replacesBox,
    replacesRing,
  };
}

// Pure placement for open-air islands and totem given road geometry and building clearance.
export function openForecourtIslands(anchor, road, clear) {
  // road: {x, z, dx, dz, halfW} (unit dx, dz along road; halfW includes verge).
  const out = [];
  if (!road) {
    // No road nearby: small pair of parallel islands along anchor's own orientation.
    const ux = 1, uz = 0, vx = 0, vz = 1;
    for (const off of [-4.5, 4.5]) {
      const cx = anchor.x + vx * off, cz = anchor.z + vz * off;
      if (clear && !clear(cx, cz, 4.5, 0.6, ux, uz)) continue;
      out.push({ cx, cz, halfL: 4.5, ux, uz, vx, vz, length: 9 });
    }
    return out;
  }
  let tx = road.dx, tz = road.dz;
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl; tz /= tl;
  // Normal pointing from road toward station anchor (forecourt side).
  let nx = -tz, nz = tx;
  if ((anchor.x - road.x) * nx + (anchor.z - road.z) * nz < 0) { nx = -nx; nz = -nz; }
  // Along-road shift toward station anchor, clamped.
  const alongShift = Math.max(-18, Math.min(18, (anchor.x - road.x) * tx + (anchor.z - road.z) * tz));
  const baseDist = Math.max(road.halfW + 6.2, (anchor.x - road.x) * nx + (anchor.z - road.z) * nz - 3.5);
  const ux = tx, uz = tz, vx = nx, vz = nz;
  for (const [k, distOff] of [[0, 0], [1, 7.2]]) {
    const d0 = baseDist + distOff;
    const cx = road.x + tx * alongShift * (k ? 1.08 : 1) + nx * d0;
    const cz = road.z + tz * alongShift * (k ? 1.08 : 1) + nz * d0;
    let halfL = k ? 4.2 : 5.5;
    // Keep ends clear of the carriageway and buildings.
    while (halfL >= 3.0) {
      const ends = [[-halfL, 0], [halfL, 0], [0, -0.62], [0, 0.62]].map(([u, v]) => ({ x: cx + ux * u + vx * v, z: cz + uz * u + vz * v }));
      const offRoad = ends.every(p => {
        const rx = p.x - road.x, rz = p.z - road.z;
        return Math.abs(rx * nx + rz * nz) > road.halfW + 3.0;
      });
      if (offRoad && (!clear || clear(cx, cz, halfL, 0.65, ux, uz))) break;
      halfL -= 0.6;
    }
    if (halfL < 3.0) continue;
    out.push({ cx, cz, halfL, ux, uz, vx, vz, length: halfL * 2 });
  }
  return out;
}

export function totemPlacement(stX, stZ, road, clear) {
  if (!road) {
    const x = stX + 16, z = stZ;
    return clear && !clear(x, z, 0.8, 0.4, 1, 0) ? null : { x, z, nx: 1, nz: 0 };
  }
  let tx = road.dx, tz = road.dz;
  const tl = Math.hypot(tx, tz) || 1;
  tx /= tl; tz /= tl;
  let nx = -tz, nz = tx;
  if ((stX - road.x) * nx + (stZ - road.z) * nz < 0) { nx = -nx; nz = -nz; }
  const shift = Math.max(-28, Math.min(28, (stX - road.x) * tx + (stZ - road.z) * tz));
  for (const extraShift of [0, -8, 8]) {
    const s = shift + extraShift;
    for (const outDist of [2.8, 4.2, 5.8]) {
      const x = road.x + tx * s + nx * (road.halfW + outDist);
      const z = road.z + tz * s + nz * (road.halfW + outDist);
      if (clear && !clear(x, z, 0.85, 0.45, tx, tz)) continue;
      return { x, z, nx, nz };
    }
  }
  return null;
}

const s2l = v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const hexRgb = hex => [s2l((hex >> 16) & 255), s2l((hex >> 8) & 255), s2l(hex & 255)];
const C_WHITE = [1, 1, 1], C_CEIL = hexRgb(0xe6eaee), C_STEEL = hexRgb(0xc9ced2), C_CURB = hexRgb(0xbdbdb6),
  C_DARK = hexRgb(0x3b4046), C_YELLOW = hexRgb(0xf2c400), C_LIGHT = hexRgb(0xf4f4f0), C_SLAB_SIDE = hexRgb(0x9aa1a8);

export function nzFuelBatch(T, x0, z0) {
  const pos = [], rgb = [], uv = [], idx = [], obs = [];
  let tris = 0, stationCount = 0;

  function vert(p, col, u, v) {
    const i = pos.length / 3;
    pos.push(p.x - x0, p.y, p.z - z0);
    rgb.push(col[0], col[1], col[2]);
    uv.push(u, v);
    return i;
  }
  function tri(a, b, c, col, nHint, uvr = FUEL_UV.white) {
    let pts3 = [a, b, c], uvs = [[uvr[0], uvr[1]], [uvr[2], uvr[1]], [uvr[2], uvr[3]]];
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nHint.x + ny * nHint.y + nz * nHint.z < 0) { pts3 = [a, c, b]; uvs = [uvs[0], uvs[2], uvs[1]]; }
    const ia = vert(pts3[0], col, uvs[0][0], uvs[0][1]);
    const ib = vert(pts3[1], col, uvs[1][0], uvs[1][1]);
    const ic = vert(pts3[2], col, uvs[2][0], uvs[2][1]);
    idx.push(ia, ib, ic);
    tris++;
  }
  function quad(a, b, c, d, col, nHint, uvr = FUEL_UV.white) {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const pts4 = (nx * nHint.x + ny * nHint.y + nz * nHint.z < 0) ? [a, d, c, b] : [a, b, c, d];
    // Project onto viewer-right axis (Y x N) so text is never mirrored regardless of polygon winding.
    let rx = nHint.z, rz = -nHint.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const cx = (a.x + b.x + c.x + d.x) * 0.25, cz = (a.z + b.z + c.z + d.z) * 0.25;
    const ss = pts4.map(p => (p.x - cx) * rx + (p.z - cz) * rz);
    const s0 = Math.min(...ss), s1 = Math.max(...ss);
    const ys = pts4.map(p => p.y), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const uvq = ss.map((s, i) => [uvr[0] + (uvr[2] - uvr[0]) * ((s - s0) / (s1 - s0 || 1)),
      uvr[1] + (uvr[3] - uvr[1]) * ((ys[i] - y0) / (y1 - y0 || 1))]);
    const ia = vert(pts4[0], col, uvq[0][0], uvq[0][1]);
    const ib = vert(pts4[1], col, uvq[1][0], uvq[1][1]);
    const ic = vert(pts4[2], col, uvq[2][0], uvq[2][1]);
    const id = vert(pts4[3], col, uvq[3][0], uvq[3][1]);
    idx.push(ia, ib, ic, ia, ic, id);
    tris += 2;
  }
  function boxBasis(cx, cy, cz, su, sv, sy, ux, uz, colTop, colSide, uvrSide = FUEL_UV.white, uvrTop = FUEL_UV.white) {
    const vx = -uz, vz = ux, hu = su * 0.5, hv = sv * 0.5;
    const pt = (u, v, y) => ({ x: cx + ux * u + vx * v, y: cy + y, z: cz + uz * u + vz * v });
    const b0 = pt(-hu, -hv, -sy * 0.5), b1 = pt(hu, -hv, -sy * 0.5), b2 = pt(hu, hv, -sy * 0.5), b3 = pt(-hu, hv, -sy * 0.5);
    const t0 = pt(-hu, -hv, sy * 0.5), t1 = pt(hu, -hv, sy * 0.5), t2 = pt(hu, hv, sy * 0.5), t3 = pt(-hu, hv, sy * 0.5);
    quad(t0, t1, t2, t3, colTop, { x: 0, y: 1, z: 0 }, uvrTop);
    quad(b0, b1, b2, b3, colSide, { x: 0, y: -1, z: 0 }, uvrSide);
    quad(b0, b1, t1, t0, colSide, { x: -vx, y: 0, z: -vz }, uvrSide);
    quad(b2, b3, t3, t2, colSide, { x: vx, y: 0, z: vz }, uvrSide);
    quad(b1, b2, t2, t1, colSide, { x: ux, y: 0, z: uz }, uvrSide);
    quad(b3, b0, t0, t3, colSide, { x: -ux, y: 0, z: -uz }, uvrSide);
  }
  function prism(cx, cy, cz, r, h, sides, col) {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
      const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      const mx = (Math.cos(a0) + Math.cos(a1)) * 0.5, mz = (Math.sin(a0) + Math.sin(a1)) * 0.5;
      quad({ x: x0, y: cy, z: z0 }, { x: x1, y: cy, z: z1 }, { x: x1, y: cy + h, z: z1 }, { x: x0, y: cy + h, z: z0 }, col, { x: mx, y: 0, z: mz });
      tri({ x: cx, y: cy + h, z: cz }, { x: x0, y: cy + h, z: z0 }, { x: x1, y: cy + h, z: z1 }, col, { x: 0, y: 1, z: 0 });
    }
  }

  function buildIsland(isl, ground, style, pumpsOut, slot) {
    const cy = ground(isl.cx, isl.cz);
    const len = isl.length, w = 1.08;
    // Concrete curb island aligned with ux, uz.
    boxBasis(isl.cx, cy + 0.04, isl.cz, len, w, 0.28, isl.ux, isl.uz, C_CURB, C_CURB);
    obs.push({
      x: isl.cx, y: cy, z: isl.cz, r: 0.52, y0: cy - 0.2, y1: cy + 1.2,
      rail: { x: isl.ux * isl.halfL, y: 0, z: isl.uz * isl.halfL, height: 1.05 },
      label: '油泵岛',
    });
    // Yellow bollards at island ends.
    for (const s of [-1, 1]) {
      const bx = isl.cx + isl.ux * (isl.halfL - 0.25) * s, bz = isl.cz + isl.uz * (isl.halfL - 0.25) * s;
      prism(bx, ground(bx, bz), bz, 0.11, 0.92, 6, C_YELLOW);
    }
    const nPump = Math.max(1, Math.min(5, Math.round(len / 6.4)));
    for (let i = 0; i < nPump; i++) {
      const u = nPump === 1 ? 0 : -isl.halfL * 0.82 + (2 * isl.halfL * 0.82 * i) / (nPump - 1);
      const px = isl.cx + isl.ux * u, pz = isl.cz + isl.uz * u;
      if (pumpsOut.some(p => (p.x - px) ** 2 + (p.z - pz) ** 2 < 2.0)) continue;
      const gy = ground(px, pz);
      pumpsOut.push({ x: px, z: pz });
      // Pump base plinth and body; body orientation: u along island, v across.
      boxBasis(px, gy + 0.24, pz, 0.92, 0.52, 0.14, isl.ux, isl.uz, C_DARK, C_DARK);
      boxBasis(px, gy + 1.08, pz, 0.72, 0.42, 1.55, isl.ux, isl.uz, C_LIGHT, C_LIGHT);
      const brandKey = FUEL_ATLAS_BRANDS[slot] || 'Other';
      const capCol = hexRgb(FUEL_PUMP_CAP[brandKey] || FUEL_PUMP_CAP.Other);
      boxBasis(px, gy + 1.96, pz, 0.76, 0.46, 0.28, isl.ux, isl.uz, capCol, capCol);
      // Display faces on both driving-lane sides (+v and -v).
      for (const s of [-1, 1]) {
        const ox = isl.vx * s * 0.215, oz = isl.vz * s * 0.215;
        quad(
          { x: px - isl.ux * 0.3 + ox, y: gy + 1.05, z: pz - isl.uz * 0.3 + oz },
          { x: px + isl.ux * 0.3 + ox, y: gy + 1.05, z: pz + isl.uz * 0.3 + oz },
          { x: px + isl.ux * 0.3 + ox, y: gy + 1.72, z: pz + isl.uz * 0.3 + oz },
          { x: px - isl.ux * 0.3 + ox, y: gy + 1.72, z: pz - isl.uz * 0.3 + oz },
          C_WHITE, { x: isl.vx * s, y: 0, z: isl.vz * s }, i % 2 ? FUEL_UV.pump1 : FUEL_UV.pump0,
        );
      }
      obs.push({ x: px, z: pz, r: 0.48, y0: gy, y1: gy + 2.2, label: '加油机' });
    }
  }

  function buildCanopy(piece, env) {
    const { pts, height, colour, layout, brand } = piece;
    const style = FUEL_BRAND_STYLE[FUEL_ATLAS_BRANDS[piece.slot]] || FUEL_BRAND_STYLE.Other;
    const ground = env.ground;
    const gs = pts.map(p => ground(p.x, p.z)).filter(Number.isFinite).sort((a, b) => a - b);
    if (!gs.length) return false;
    const base = (gs[Math.floor(gs.length * 0.25)] + gs[Math.floor(gs.length * 0.6)]) * 0.5;
    const yTop = base + height, yUnder = yTop - 0.3, yFasc = yTop - 0.72;

    // Roof top polygon cap + light ceiling underside.
    const v2 = pts.map(p => new T.Vector2(p.x, p.z));
    const trisIdx = T.ShapeUtils.triangulateShape(v2, []);
    const topCol = hexRgb(colour);
    for (const [a, b, c] of trisIdx) {
      const pa = pts[a], pb = pts[b], pc = pts[c];
      tri({ x: pa.x, y: yTop, z: pa.z }, { x: pb.x, y: yTop, z: pb.z }, { x: pc.x, y: yTop, z: pc.z }, topCol, { x: 0, y: 1, z: 0 });
      tri({ x: pa.x, y: yUnder, z: pa.z }, { x: pb.x, y: yUnder, z: pb.z }, { x: pc.x, y: yUnder, z: pc.z }, C_CEIL, { x: 0, y: -1, z: 0 });
    }
    // Perimeter fascia strip (UV brand band) + thin side cap between fascia and roof.
    const fuv = FUEL_UV.fascia(piece.slot);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.05) continue;
      // Determine outward direction via midpoint offset test.
      const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
      const probe = 0.4;
      const ox = (b.z - a.z) / len, oz = -(b.x - a.x) / len;
      const sign = pointInPoly(mx + ox * probe, mz + oz * probe, pts) ? -1 : 1;
      const nOut = { x: ox * sign, y: 0, z: oz * sign };
      const segs = Math.max(1, Math.round(len / 7.5));
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs, t1 = (s + 1) / segs;
        const x0 = a.x + (b.x - a.x) * t0, z0 = a.z + (b.z - a.z) * t0;
        const x1 = a.x + (b.x - a.x) * t1, z1 = a.z + (b.z - a.z) * t1;
        quad({ x: x0, y: yFasc, z: z0 }, { x: x1, y: yFasc, z: z1 }, { x: x1, y: yTop, z: z1 }, { x: x0, y: yTop, z: z0 }, C_WHITE, nOut, fuv);
      }
    }

    // Columns: vertical steel posts with base plinth, extending to actual ground per column.
    const c = layout.columns;
    for (const col of c) {
      const gy = Math.min(ground(col.x, col.z), base + 0.4);
      boxBasis(col.x, (gy - 0.25 + yUnder) * 0.5, col.z, 0.3, 0.3, yUnder - (gy - 0.25), 1, 0, C_STEEL, C_STEEL);
      boxBasis(col.x, gy + 0.05, col.z, 0.48, 0.48, 0.22, 1, 0, C_DARK, C_DARK);
      obs.push({ x: col.x, z: col.z, r: 0.26, y0: gy - 0.2, y1: yUnder, label: '雨棚立柱' });
    }
    // Ceiling LED light fixtures (glow at night via emissive atlas cell).
    for (const lb of layout.lightBars) {
      boxBasis(lb.x, yUnder - 0.05, lb.z, 2.6, 0.22, 0.08, layout.rect.ux, layout.rect.uz, C_LIGHT, C_LIGHT);
      const ux = layout.rect.ux, uz = layout.rect.uz, vx = -uz, vz = ux;
      const yl = yUnder - 0.095;
      quad(
        { x: lb.x - ux * 1.2 - vx * 0.08, y: yl, z: lb.z - uz * 1.2 - vz * 0.08 },
        { x: lb.x + ux * 1.2 - vx * 0.08, y: yl, z: lb.z + uz * 1.2 - vz * 0.08 },
        { x: lb.x + ux * 1.2 + vx * 0.08, y: yl, z: lb.z + uz * 1.2 + vz * 0.08 },
        { x: lb.x - ux * 1.2 + vx * 0.08, y: yl, z: lb.z - uz * 1.2 + vz * 0.08 },
        C_WHITE, { x: 0, y: -1, z: 0 }, FUEL_UV.glow,
      );
    }
    const pumpsOut = [];
    for (const isl of layout.islands) buildIsland(isl, ground, style, pumpsOut, piece.slot);
    return true;
  }

  function buildOpen(piece, env) {
    const style = FUEL_BRAND_STYLE[FUEL_ATLAS_BRANDS[piece.slot]] || FUEL_BRAND_STYLE.Other;
    const ground = env.ground;
    const road = env.road(piece.x, piece.z);
    const islands = openForecourtIslands(piece, road, env.clear);
    if (!islands.length) return false;
    const pumpsOut = [];
    for (const isl of islands) buildIsland(isl, ground, style, pumpsOut, piece.slot);
    return pumpsOut.length > 0;
  }

  function buildTotem(piece, env) {
    const style = FUEL_BRAND_STYLE[FUEL_ATLAS_BRANDS[piece.slot]] || FUEL_BRAND_STYLE.Other;
    const ground = env.ground;
    const road = env.road(piece.stX, piece.stZ);
    const t = totemPlacement(piece.stX, piece.stZ, road, env.clear);
    if (!t) return false;
    const gy = ground(t.x, t.z);
    // Local face normal points toward road = (-t.nx, -t.nz); u along road tangent = (nz? compute)
    const nx = -t.nx, nz = -t.nz; // front normal (toward road)
    const ux = nz, uz = -nx; // perpendicular horizontal axis (u along face width)
    // Height 7.6 m total: base column + header fascia + price board.
    boxBasis(t.x, gy + 3.4, t.z, 1.05, 0.42, 6.8, ux, uz, C_DARK, C_DARK);
    // Brand header cabinet with fascia UV on all 4 sides.
    boxBasis(t.x, gy + 6.85, t.z, 1.55, 0.58, 1.25, ux, uz, hexRgb(parseInt(style.accent.slice(1), 16)), hexRgb(parseInt(style.bg.slice(1), 16)), FUEL_UV.logo(piece.slot), FUEL_UV.white);
    // Price board cabinet: front & back price UV quads over cabinet body.
    boxBasis(t.x, gy + 5.05, t.z, 1.38, 0.5, 2.1, ux, uz, C_LIGHT, C_DARK);
    const vx = -uz, vz = ux; // note boxBasis maps u->(ux,uz), v->(-uz,ux)
    const pxU = -uz, pxV = ux;
    for (const s of [-1, 1]) {
      const offX = pxU * s * 0.255, offZ = pxV * s * 0.255;
      const n = { x: pxU * s, y: 0, z: pxV * s };
      quad(
        { x: t.x - ux * 0.62 + offX, y: gy + 4.2, z: t.z - uz * 0.62 + offZ },
        { x: t.x + ux * 0.62 + offX, y: gy + 4.2, z: t.z + uz * 0.62 + offZ },
        { x: t.x + ux * 0.62 + offX, y: gy + 5.85, z: t.z + uz * 0.62 + offZ },
        { x: t.x - ux * 0.62 + offX, y: gy + 5.85, z: t.z - uz * 0.62 + offZ },
        C_WHITE, n, FUEL_UV.price,
      );
    }
    // Bollards beside totem base.
    for (const s of [-1, 1]) {
      const bx = t.x + ux * 1.05 * s, bz = t.z + uz * 1.05 * s;
      prism(bx, ground(bx, bz), bz, 0.11, 0.95, 6, C_YELLOW);
    }
    obs.push({ x: t.x, z: t.z, r: 0.78, y0: gy - 0.2, y1: gy + 7.5, label: '油价牌' });
    return true;
  }

  function addPiece(piece, env) {
    let ok = false;
    if (piece.pieceType === 'canopy') ok = buildCanopy(piece, env);
    else if (piece.pieceType === 'open') ok = buildOpen(piece, env);
    else if (piece.pieceType === 'totem') {
      if (piece.openStation) {
        const road = env.road(piece.stX, piece.stZ);
        if (!openForecourtIslands({ x: piece.stX, z: piece.stZ }, road, env.clear).length) return;
      }
      ok = buildTotem(piece, env);
    }
    if (ok) stationCount++;
  }

  function geometry() {
    if (!idx.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.userData.stations = stationCount;
    g.userData.tris = tris;
    return g;
  }

  return { addPiece, geometry, obs };
}
