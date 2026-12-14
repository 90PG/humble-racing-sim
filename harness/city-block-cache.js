// node harness/city-block-cache.js [v2地图包]
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const src=fs.readFileSync('src/js/world/road-network/061-japan.js','utf8');
const {nationPackLoad,nationDecodeBlocks}=vm.runInNewContext(
  src.slice(src.indexOf('function nationDecodeRoads'),src.indexOf('// —— SKPV'))+
  '\n({nationPackLoad,nationDecodeBlocks})',{TextDecoder});
const bytes=require('zlib').gunzipSync(fs.readFileSync(process.argv[2]||'maps/jp-osaka-1.gz'));
const pack=nationPackLoad(Uint8Array.from(bytes).buffer);
const i=pack._info.table.findIndex(e=>e.nB>0&&e.nR>0);
assert(i>=0);
const {b,nB,nR}=pack._info.table[i];
nationDecodeBlocks(pack,[i],9000,b[2]+12000,b[1]);
const block=pack._blocks.get(i),roads=block.roads;
assert.equal(roads.length,nR);
assert.equal(block.buildings.length,0);
nationDecodeBlocks(pack,[i],9000,b[0],b[1]);
assert.equal(pack._blocks.get(i).buildings.length,nB);
assert.equal(pack._blocks.get(i).roads,roads);
const buildings=block.buildings;
nationDecodeBlocks(pack,[i]);
assert.equal(pack._blocks.get(i).buildings,buildings);
console.log({i,nB,nR});
