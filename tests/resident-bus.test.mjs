import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {residentBusRoutes, dailyDepartures} from '../server/resident-bus.mjs';
import {buildWellingtonTraffic} from '../tools/build-wellington-traffic.mjs';

test('bus routes respect directed connections and turn restrictions', () => {
  const edge = (id, from, to, x, z, endX, endZ, extra = {}) =>
    ({id, way:id, from, to, x,z,endX,endZ,length:Math.hypot(endX-x,endZ-z), ...extra});
  const edges = [
    edge(0,0,1,162120,-22182,162220,-22182,{service:'Karori Road',blockedWays:[1]}),
    edge(1,1,2,162220,-22182,165245,-22048,{service:'Lambton Quay'}),
    edge(2,1,3,162220,-22182,164000,-22000),
    edge(3,3,4,164000,-22000,165200,-22048),
    edge(4,4,2,165200,-22048,165245,-22048,{service:'Lambton Quay'}),
  ];
  const [route] = residentBusRoutes({edges});
  assert.equal(route.line, 'Metlink 21');
  assert.deepEqual(route.edges, [0,2,3,4]);
  assert.ok(route.stops.every(i => i >= 0 && i < route.edges.length));
});

test('regional graph routes select the intended Wellington and Hutt streets',
  {skip: !existsSync(new URL('../maps/nz-wellington.gz', import.meta.url))}, () => {
  const graph = buildWellingtonTraffic({commutes:false}), routes = residentBusRoutes(graph);
  assert.deepEqual(routes.map(r=>r.line), ['Metlink 21','Metlink 21','Metlink 3','Metlink 3','Metlink 7','Metlink 7','Metlink 110','Metlink 110']);
  const names = [['Karori Road','Lambton Quay'],['Lambton Quay','Lyall Parade'],
    ['Lambton Quay','Brooklyn Road'],['Jackson Street','High Street']];
  for (const [i,r] of routes.entries()) {
    const namesForDirection = r.direction === 'a' ? names[i>>1] : [...names[i>>1]].reverse();
    const es = r.edges.map(id=>graph.edges[id]);
    assert.deepEqual([es[0].service,es.at(-1).service], namesForDirection);
    assert.ok(r.distance > 1000 && r.distance < 15000);
    assert.ok(Math.abs(es.reduce((sum,e)=>sum+e.length,0)-r.distance)<1e-6);
    for (let j=1;j<es.length;j++) {
      assert.equal(es[j-1].to,es[j].from);
      assert.ok(!es[j-1].blockedWays?.includes(es[j].way));
    }
    assert.ok(r.stops.length >= 3);
  }
  const huttStart=graph.edges[routes[6].edges[0]], huttEnd=graph.edges[routes[6].edges.at(-1)];
  assert.ok(huttStart.x > 173000 && huttEnd.x > 175000);
});

test('departures follow peak frequencies and cross midnight without wrapping order', () => {
  const times=dailyDepartures([6,10]);
  assert.ok(times.includes(7*3600));
  const i=times.indexOf(7*3600);
  assert.equal(times[i+1]-times[i],600);
  const night=dailyDepartures([23,25],5);
  assert.ok(night.at(-1)>86400);
  assert.ok(night.every((t,i)=>!i || t>night[i-1]));
  assert.notDeepEqual(dailyDepartures([6,23],0),dailyDepartures([6,23],5));
});
