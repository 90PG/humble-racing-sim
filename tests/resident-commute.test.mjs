import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {buildWellingtonTraffic} from '../tools/build-wellington-traffic.mjs';

test('real Wellington commutes are private and follow the directed graph', {skip: !existsSync(new URL('../maps/nz-addr-wellington.gz',import.meta.url)), timeout:300000}, () => {
  const graph=buildWellingtonTraffic(), edges=graph.edges;
  console.log("commute coverage", JSON.stringify(graph.commuteStats));
  assert.ok(graph.commutes.length >= 100);
  assert.ok(edges.every(e => Number.isInteger(e.layer) && e.layer >= -1 && e.layer <= 1));
  assert.ok(edges.some(e => e.layer === 1));
  assert.ok(gzipSync(JSON.stringify(graph)).length < 24*1024*1024);
  for (const route of [...graph.busRoutes, ...graph.freightRoutes].map(r => r.edges)) {
    const ways=[]; for(const id of route) if(ways.at(-1)!==edges[id].way) ways.push(edges[id].way);
    for(const [only,...chain] of graph.turnChains) for(let i=0;i<ways.length;i++) for(let k=1;k<chain.length;k++) {
      if(ways[i]!==chain[k-1] || !chain.slice(0,k).every((v,j)=>ways[i-k+1+j]===v)) continue;
      if(only && ways[i+1]!==undefined) assert.equal(ways[i+1],chain[k]);
      if(!only && k===chain.length-1) assert.notEqual(ways[i+1],chain[k]);
    }
  }
  assert.equal(graph.commuteWaves, 8);
  assert.equal(graph.commuteStats.residentialLand + graph.commuteStats.inferredHome, graph.commutes.length);
  assert.equal(graph.commuteStats.employmentLand + graph.commuteStats.poi + graph.commuteStats.inferredWork, graph.commutes.length);
  for(const c of graph.commutes){
    for (const id of [c.home,c.work]) { assert.equal(edges[id].layer, 0); assert.ok(edges[id].speed <= 60 / 3.6); }
    assert.deepEqual(Object.keys(c).sort(),['back','depart','home','out','returnAt','work']);
    assert.ok(c.depart>=0&&c.depart<c.returnAt&&c.returnAt<86400);
    assert.equal(c.out[0],c.home);assert.equal(c.out.at(-1),c.work);
    assert.equal(c.back[0],c.work);assert.equal(c.back.at(-1),c.home);
    for(const route of [c.out,c.back]) {
      const ways=[]; for(const id of route) if(ways.at(-1)!==edges[id].way) ways.push(edges[id].way);
      for(const [only,...chain] of graph.turnChains) for(let i=0;i<ways.length;i++) for(let k=1;k<chain.length;k++) {
        if(ways[i]!==chain[k-1] || !chain.slice(0,k).every((v,j)=>ways[i-k+1+j]===v)) continue;
        if(only && ways[i+1]!==undefined) assert.equal(ways[i+1],chain[k]);
        if(!only && k===chain.length-1) assert.notEqual(ways[i+1],chain[k]);
      }
      for(let i=1;i<route.length;i++){
      const a=edges[route[i-1]],b=edges[route[i]];
      assert.equal(a.to,b.from);assert.ok(!a.blockedWays?.includes(b.way));
      }
    }
  }
});
