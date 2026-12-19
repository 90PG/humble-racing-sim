import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {WELLINGTON_ROOM} from './fixtures/wellington-room.mjs';
import {regionDistance} from '../src/js/world/streaming/region-distance.mjs';
import {createRoadBoundary, clipRoadToRegion, roadRouteInRegion, roadRegionStatus} from '../src/js/world/road-network/road-region.mjs';

const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('src/js/world/road-network/061-japan.js', root), 'utf8');
const decode = new Function(source.slice(source.indexOf('function nationDecodeRoads('),
  source.indexOf('function nationPackLoad(')) + '\nreturn nationDecodePack;')();
const registry = new Function(readFileSync(new URL('src/data/nz.js', root), 'utf8') + ';return NZ_INDEX;')();
const outline = registry.find(region => region.id === 'wellington').outline;
const projection = new Function('const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));' +
  source.slice(source.indexOf('function nationUtmToGeo('), source.indexOf('const JAPAN_DECODE_KEEP')) +
  ';return {geo:nationAeqdToGeo,utm:nationGeoToUtm,project:nationGeoToAeqd};')();
const districts = new Function(readFileSync(new URL('src/data/wellington-districts.js', root), 'utf8') +
  ';return WELLINGTON_DISTRICT_BOUNDARIES;')();

function packAt(directory) {
  const bytes = gunzipSync(readFileSync(new URL('nz-wellington.gz', directory)));
  return decode(Uint8Array.from(bytes).buffer);
}

function checkSamples(pack) {
  // The centreline of Hutt Road comes within a metre of the coast.
  // Reproduce the stopped guest using the actual exported way and outline.
  const row=pack.roads.find(r=>r[0]===79138850);
  assert.ok(row,'Hutt Road coastal section');
  const points=row[7],n=points.length/4;
  const road={id:row[0],w:row[2],structure:row[3],rank:row[4],oneway:row[5],_start:0,_end:n-1};
  const track={positions:[],roads:[road],roadOf:new Uint8Array(n),junctionBySample:new Map()};
  for(let i=0;i<n;i++)track.positions.push(points[4*i],4.3,points[4*i+1],0);
  const guard=createRoadBoundary(track,outline);
  const car={trackIndex:points.findIndex((x,i)=>i%4===0&&x===170800)/4,
    position:{x:170803.15,z:-27908.55},speed:27.7,yaw:2.14};
  assert.ok(car.trackIndex>=0);
  assert.equal(guard.inspect(car,{ready:()=>true}).state,'inside');
  car.yaw=.5;
  assert.equal(guard.inspect(car,{ready:()=>true}).state,'waiting');
  for (const point of WELLINGTON_ROOM.samples) {
    const road = pack.roads.find(row => row[0] === point.road.way);
    assert.ok(road, point.id + ' missing road');
    assert.equal(pack.names[road[1]], point.road.label, point.id);
    assert.equal(road[3], point.road.structure, point.id + ' road layer');
    assert.equal(road[5], point.road.oneway, point.id + ' direction');
    if(point.observedRuntimeRoad){
      const observed=pack.roads.find(row=>row[0]===point.observedRuntimeRoad.way);
      assert.ok(observed,point.id+' observed runtime road');
      assert.equal(observed[3],point.observedRuntimeRoad.structure,point.id+' observed runtime layer');
      assert.equal(pack.names[observed[1]],point.observedRuntimeRoad.label,point.id+' observed runtime label');
    }
    const offset = point.road.segment * 4;
    const p = road[7], t = point.road.t;
    assert.ok(offset + 5 < p.length, point.id + ' segment');
    assert.ok(Math.abs(p[offset] + (p[offset + 4] - p[offset]) * t - point.position.x) < .001, point.id + ' x');
    assert.ok(Math.abs(p[offset + 1] + (p[offset + 5] - p[offset + 1]) * t - point.position.z) < .001, point.id + ' z');
    assert.equal(regionDistance(outline, point.position.x, point.position.z), 0, point.id + ' region polygon');
    const [longitude, latitude] = projection.geo(point.position.x, -point.position.z, WELLINGTON_ROOM.projection);
    const [east, north] = projection.utm(longitude, latitude, 60);
    const hdDistricts = districts.filter(district =>
      regionDistance(district[2], east - 313781.0698224985, 5427052.795877879 - north) === 0);
    assert.deepEqual(hdDistricts.map(district => district[0]), point.hdDistricts, point.id + ' actual HD polygon');
    if (point.source.coordinateSystem === 'WGS84') {
      const [x, northing] = projection.project(point.source.longitude, point.source.latitude, WELLINGTON_ROOM.projection);
      assert.ok(Math.abs(Math.hypot(x - point.position.x, -northing - point.position.z) - point.snapDistance) < .001);
      assert.ok(regionDistance(outline, point.source.latitude, point.source.longitude) > 1000, 'degrees cannot be game coordinates');
    }
  }
  const boundary = WELLINGTON_ROOM.boundary;
  assert.equal(regionDistance(outline, ...boundary.inside), 0);
  assert.ok(regionDistance(outline, ...boundary.outside) > 1);
  const crossing = [boundary.inside, boundary.outside];
  assert.equal(roadRouteInRegion(outline, crossing), false);
  const clipped = clipRoadToRegion(outline, crossing);
  assert.equal(clipped.length, 1);
  assert.equal(clipped[0].from, 0);
  assert.ok(clipped[0].to > 0 && clipped[0].to < 1);
  assert.equal(roadRegionStatus(outline, {x:boundary.outside[0],z:boundary.outside[1]}, {ready:false,layer:0}), 'waiting');
  const highway = pack.roads.find(row => row[0] === boundary.way);
  assert.ok(highway);
  for (const position of [boundary.inside, boundary.outside]) {
    assert.ok(highway[7].some((_, i, vertices) => i % 4 === 0 &&
      vertices[i] === position[0] && vertices[i + 1] === position[1]));
  }
  const junction = boundary.turnaround;
  assert.equal(regionDistance(outline, junction.x, junction.z), 0);
  for (const id of junction.ways) {
    const road = pack.roads.find(row => row[0] === id);
    assert.ok(road && road[3] === 0 && road[5] === 0, 'two-way ground-level turnaround access');
    assert.ok(road[7].some((value, i) => i % 4 === 3 && value === junction.node));
  }
}

test('Wellington samples preserve coordinate systems, coverage and point identities', () => {
  assert.deepEqual(WELLINGTON_ROOM.samples.map(point => point.id), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  for (const point of WELLINGTON_ROOM.samples) {
    assert.equal(point.coordinateSystem, 'NZ-AEQD-x-east-z-south');
    assert.equal(point.region, 'wellington');
    assert.equal(point.safeSpawn, false);
    assert.ok(Number.isFinite(point.road.heading));
  }
  for (const id of ['G', 'H']) assert.deepEqual(WELLINGTON_ROOM.samples.find(point => point.id === id).hdDistricts, []);
  assert.equal(WELLINGTON_ROOM.samples.find(point => point.id === 'H').road.label, 'Kāpiti Expressway');
});

test('A–I match the actual local regional road pack', {
  skip: !existsSync(new URL('maps/nz-wellington.gz', root)) && 'local map pack unavailable',
}, () => checkSamples(packAt(new URL('maps/', root))));

test('A–I match the supplied compact preview road pack', {
  skip: !process.env.WELLINGTON_ROOM_PREVIEW && 'set WELLINGTON_ROOM_PREVIEW to a compact preview directory',
}, () => checkSamples(packAt(pathToFileURL(resolve(process.env.WELLINGTON_ROOM_PREVIEW, 'data') + '/'))));
