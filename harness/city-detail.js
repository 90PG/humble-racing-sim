// Check generated detail packs against the same regional registries as the map builders.
// Optionally pass the two web roots (Japan, NZ) to verify the published manifests too.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
for (const [i, registry] of ['japan-prefectures', 'nz-regions'].entries()) {
  const {filePrefix, prefectures} = require('../tools/' + registry + '.json');
  const web = process.argv[i + 2];
  const page = web && fs.readFileSync(path.join(web, 'index.html'), 'utf8');
  const counts = [0, 0, 0, 0];
  const origins = new Set();
  for (const {id} of prefectures) {
    const name = filePrefix + '-detail-' + id + '.gz';
    const bytes = fs.readFileSync(path.join(root, 'maps', name));
    if (web) {
      assert(page.includes('data/' + name), name);
      assert(bytes.equals(fs.readFileSync(path.join(web, 'data', name))), name);
    }
    const {tiles, origin, radius, sea, rails} = JSON.parse(zlib.gunzipSync(bytes));
    assert(origin.length === 2 && origin.every(Number.isFinite) && radius > 0, name);
    origins.add(origin.join(','));
    assert(Object.keys(tiles).length && Array.isArray(sea) && Array.isArray(rails), name);
    for (const [key, groups] of Object.entries(tiles)) {
      assert.equal(groups.length, 4, name);
      groups.forEach((rows, kind) => {
        counts[kind] += rows.length;
        for (const [x,z,h,ring] of rows) {
          assert(Number.isFinite(h) && h >= 0, name);
          // Coordinates are rounded to 10 cm after the source point is assigned.
          const ix = Math.floor(key / 16384) - 8192, iz = key % 16384 - 8192;
          assert(Math.abs(x - ix*160 - 80) <= 80.051 && Math.abs(z - iz*160 - 80) <= 80.051, name);
          if (!kind) {
            assert(Math.max(Math.abs(x-origin[0]), Math.abs(z-origin[1])) <= radius, name);
            assert(ring.length >= 6 && !(ring.length % 2) && ring.every(Number.isFinite), name);
          }
        }
      });
    }
  }
  assert.equal(origins.size, prefectures.length);
  console.log(filePrefix, origins.size, 'regions: buildings, trees, lamps, crossings', counts);
}
