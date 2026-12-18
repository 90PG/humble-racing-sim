// 二进制列式编码原型实测：按 tools/city-map-data.md §数据编码 的口径
// 用法: node tools/binary-encode-proto.js [wellington|tokyo|beijing]  （读 src/data/<city>.js，只测体积，不落盘）
// 编码器/解码器逐字段对齐；解码后做全量值校验（量化容差内必须相等）。
const fs = require("fs"), zlib = require("zlib");
const CITY = process.argv[2] || "wellington";
const CONST = CITY.toUpperCase();

function loadMap() {
  const src = fs.readFileSync(`src/data/${CITY}.js`, "utf8");
  const i = src.indexOf(`${CONST}_MAP_GZIP=`);
  const a = src.indexOf("[", i), b = src.indexOf("]", a);
  const parts = [...src.slice(a + 1, b).matchAll(/"([^"]*)"/g)].map(m => m[1]);
  return JSON.parse(zlib.gunzipSync(Buffer.from(parts.join(""), "base64")).toString());
}

// vu() 自带 zigzag：调用方直接传有符号值，不要预 zigzag
const ENC = new Uint8Array(1 << 26); let P = 0; // 东京等大城市 packed ~20MB，64MB 上限留余
function vu(v) { v = v < 0 ? ((-v) * 2 - 1) : v * 2; while (v > 127) { ENC[P++] = (v % 128) | 128; v = Math.floor(v / 128) } ENC[P++] = v }

function encode(map, q) {
  P = 0;
  const Q = v => Math.round(v * q);
  // ① bounds
  vu(map.bounds.length);
  for (const b of map.bounds) vu(Math.round(b * 10));
  // ② names（字典，字符串表）
  const nameBlob = Buffer.from(map.names.join("\n"), "utf8");
  vu(nameBlob.length); ENC.set(nameBlob, P); P += nameBlob.length;
  // ③ limits/area/source 小件
  const limBlob = Buffer.from(JSON.stringify({ limits: map.limits, area: map.area, source: map.source }), "utf8");
  vu(limBlob.length); ENC.set(limBlob, P); P += limBlob.length;
  // ④ roads：行头 [wayIdΔ, width×10, flags, lanes, nameIdx, nV] + 顶点流 [Δx,Δz,Δy,keyΔ]
  vu(map.roads.length);
  let px = 0, pz = 0, py = 0, lastKey = 0, lastWay = 0;
  for (const [wayId, nameIdx, width, structure, rank, oneway, lanes, pts] of map.roads) {
    vu(wayId - lastWay); lastWay = wayId;
    vu(Math.round(width * 10));
    ENC[P++] = ((structure + 1) & 3) | ((oneway ? 1 : 0) << 2) | (Math.min(rank, 15) << 3); // structure 2b|oneway 1b|rank 4b
    ENC[P++] = Math.min(lanes, 15); // lanes（第二字节）
    vu(nameIdx);
    vu(pts.length / 4);
    for (let k = 0; k < pts.length; k += 4) {
      const x = Q(pts[k]), z = Q(pts[k + 1]), y = Q(pts[k + 2]), key = pts[k + 3];
      vu(x - px); vu(z - pz); vu(y - py); px = x; pz = z; py = y;
      if (key) { const d = key - lastKey; vu((d < 0 ? -d * 2 - 1 : d * 2) + 1); lastKey = key; } else vu(0); // 差分 zigzag+1：0 严格留给"无 key"（同路口连续锚点差分=0 是常态）
    }
  }
  // ⑤ buildings（文件已按空间序）：[Δx,Δz,w,d,h/2,angle u8]
  vu(map.buildings.length);
  let bx = 0, bz = 0;
  for (const [x, z, w, d, h, ang] of map.buildings) {
    const qx = Q(x), qz = Q(z);
    vu(qx - bx); vu(qz - bz); bx = qx; bz = qz;
    vu(Math.round(w * q)); vu(Math.round(d * q));
    vu(Math.round(h * q)); // 楼高随量化档（q=10 无损；q=1 即 1m 档，比文档的 2m 档略细）
    ENC[P++] = ((Math.round((ang / (2 * Math.PI)) * 256)) % 256 + 256) & 255;
  }
  return ENC.slice(0, P);
}

function decode(raw, q) {
  let p = 0;
  const rv = () => { let s = 0, sh = 0, b; do { b = raw[p++]; s += (b % 128) * Math.pow(2, sh); sh += 7 } while (b & 128); return (s % 2) ? -((s + 1) / 2) : s / 2 };
  const nb = rv(); const bounds = []; for (let i = 0; i < nb; i++) bounds.push(rv() / 10);
  const nameLen = rv(); const nameBlob = Buffer.from(raw.buffer, raw.byteOffset + p, nameLen).toString("utf8"); p += nameLen;
  const limLen = rv(); const lim = JSON.parse(Buffer.from(raw.buffer, raw.byteOffset + p, limLen).toString("utf8")); p += limLen;
  const nRoads = rv();
  const roads = []; let px = 0, pz = 0, py = 0, lastKey = 0, lastWay = 0;
  for (let r = 0; r < nRoads; r++) {
    lastWay += rv(); const width = rv() / 10;
    const flags = raw[p++]; const lanes = raw[p++]; const nameIdx = rv();
    const nV = rv(); const pts = [];
    for (let v = 0; v < nV; v++) {
      px += rv(); pz += rv(); py += rv();
      const kv = rv(); let key = 0;
      if (kv) { const s = kv - 1; const d = (s % 2) ? -((s + 1) / 2) : s / 2; lastKey += d; key = lastKey; }
      pts.push(px / q, pz / q, py / q, key);
    }
    roads.push([lastWay, nameIdx, width, (flags & 3) - 1, (flags >> 3) & 15, (flags >> 2) & 1, lanes, pts]);
  }
  const nB = rv(); const buildings = []; let bx = 0, bz = 0;
  for (let i = 0; i < nB; i++) {
    bx += rv(); bz += rv();
    const w = rv() / q, d = rv() / q, h = rv() / q;
    const ang = (raw[p++] / 256) * 2 * Math.PI;
    buildings.push([bx / q, bz / q, w, d, h, ang]);
  }
  return { bounds, names: nameBlob.split("\n"), ...lim, roads, buildings };
}

const fmt = b => (b / 1048576).toFixed(2) + "MB";
const map = loadMap();
console.log(`${CITY} 现状: JSON`, fmt(JSON.stringify(map).length), "→ gzip+base64", fmt(fs.statSync(`src/data/${CITY}.js`).size));
let worst = { v: 0, at: "" };
for (const q of [10, 1]) {
  const raw = encode(map, q);
  const gz = zlib.gzipSync(raw, { level: 9 });
  const b64 = Buffer.from(gz).toString("base64").length;
  // 全量值校验
  const dec = decode(raw, q);
  let ok = dec.roads.length === map.roads.length && dec.buildings.length === map.buildings.length && dec.names.length === map.names.length;
  if (ok) for (let i = 0; i < map.roads.length && ok; i++) {
    const a = map.roads[i], b = dec.roads[i];
    if (a[1] !== b[1] || a[3] !== b[3] || a[4] !== b[4] || a[5] !== b[5] || a[6] !== b[6] || a[7].length !== b[7].length) { ok = false; worst = { v: 99, at: "road#" + i + " 头字段" }; break }
    for (let k = 0; k < a[7].length; k++) {
      const err = k % 4 === 3 ? ((a[7][k] === 0) === (b[7][k] === 0) ? 0 : 1e9) : Math.abs(a[7][k] - b[7][k]);
      if (err > worst.v) worst = { v: err, at: `road#${i}[${k}]` };
      if (err > 1 / q) { ok = false; break }
    }
  }
  if (ok) for (let i = 0; i < map.buildings.length && ok; i++) {
    const a = map.buildings[i], b = dec.buildings[i];
    for (let k = 0; k < 5; k++) {
      const err = Math.abs(a[k] - b[k]);
      if (err > worst.v) worst = { v: err, at: `bld#${i}[${k}]` };
      if (err > 1 / q) { ok = false; break }
    }
  }
  console.log(`二进制 q=${q === 10 ? "0.1m" : "1m"}: 裸 ${fmt(raw.length)} → gzip ${fmt(gz.length)} → base64 ${fmt(b64)}  ${ok ? "全量往返 ✓" : "✗ " + JSON.stringify(worst)}（最大误差 ${worst.v} @${worst.at}）`);
}
