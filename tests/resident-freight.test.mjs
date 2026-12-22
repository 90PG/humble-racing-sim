import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {residentFreightRoutes} from '../server/resident-freight.mjs';
import {buildWellingtonTraffic} from '../tools/build-wellington-traffic.mjs';

test('regional freight routes obey direction and heavy vehicle restrictions',
  {skip: !existsSync(new URL('../maps/nz-wellington.gz', import.meta.url))}, () => {
  const graph=buildWellingtonTraffic({commutes:false}), routes=residentFreightRoutes(graph);
  assert.equal(routes.length,5);
  for(const r of routes) {
    assert.ok(r.distance>1000 && r.departures.length>0);
    assert.ok(r.departures.every((s,i)=>s>=0 && s<86400 && (!i || s>r.departures[i-1])));
    let total=0;
    for(const [i,id] of r.edges.entries()) {
      const e=graph.edges[id]; total+=e.length;
      assert.notEqual(e.hgv,false);
      assert.ok(!e.noHgv && !e.noFreight);
      if(i) {
        const prev=graph.edges[r.edges[i-1]];
        assert.equal(prev.to,e.from);
        assert.ok(!prev.blockedWays?.includes(e.way));
      }
    }
    assert.ok(Math.abs(total-r.distance)<1e-5);
  }
});

test('freight routing rejects restricted terminal edges', () => {
  const graph={edges:[{id:0,from:0,to:1,x:165900,z:-23600,endX:176370,endZ:-29777,length:1,speed:20,hgv:false}]};
  assert.deepEqual(residentFreightRoutes(graph),[]);
});
