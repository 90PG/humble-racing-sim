import {readFileSync, writeFileSync} from 'node:fs';
import {gzipSync, gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {residentBusRoutes} from '../server/resident-bus.mjs';
import {clipRoadToRegion} from '../src/js/world/road-network/road-region.mjs';

const root = new URL('../', import.meta.url);
export function buildWellingtonTraffic() {
  const source = readFileSync(new URL('src/js/world/road-network/061-japan.js', root), 'utf8');
  const decode = new Function(source.slice(source.indexOf('function nationDecodeRoads('), source.indexOf('function nationPackLoad(')) + '\nreturn nationDecodePack;')();
  const registry = new Function(readFileSync(new URL('src/data/nz.js', root), 'utf8') + ';return NZ_INDEX;')();
  const outline = registry.find(r => r.id === 'wellington').outline;
  const bytes = gunzipSync(readFileSync(new URL('maps/nz-wellington.gz', root)));
  const pack = decode(Uint8Array.from(bytes).buffer);
  const streets = JSON.parse(gunzipSync(readFileSync(new URL('maps/nz-streets.gz', root))));
  const limits = new Map(streets.traffic.limits.map(([id, f, b]) => [id, [f, b]]));
  // These are endpoint streets from traffic-schedule.mjs, not complete bus routes.
  const serviceNames = new Set(['Karori Road','Lambton Quay','Lyall Parade','Brooklyn Road','Jackson Street','High Street']);
  const edges = [], nodes = new Map();
  let nextNode = 0;
  const node = key => { if (!nodes.has(key)) nodes.set(key, nextNode++); return nodes.get(key); };
  for (const [rowIndex, row] of pack.roads.entries()) {
    const [way, name, , layer, rank, oneway, , originalPoints] = row;
    const points = originalPoints.slice();
    // Preserve junction identities when the pack has consecutive coincident samples.
    for (let start = 0; start < points.length;) {
      let end = start + 4;
      while (end < points.length && points[end] === points[start] && points[end+1] === points[start+1]) end += 4;
      const keys = new Set();
      for (let j = start; j < end; j += 4) if (points[j+3]) keys.add(points[j+3]);
      if (keys.size === 1) for (let j = start; j < end; j += 4) points[j+3] = keys.values().next().value;
      start = end;
    }
    for (let i = 0; i + 7 < points.length; i += 4) {
      const a = [points[i], points[i+1]], b = [points[i+4], points[i+5]];
      for (const part of clipRoadToRegion(outline, [a,b])) {
        const key = (offset, t) => t === 0 || t === 1 ? (points[offset+3] ? `n:${points[offset+3]}:${points[offset]}:${points[offset+1]}` : `row:${rowIndex}:${offset}`) : `clip:${rowIndex}:${i}:${t}`;
        const from = node(key(i, part.from)), to = node(key(i+4, part.to));
        const [x,z] = part.start, [endX,endZ] = part.end;
        const length = Math.hypot(endX-x,endZ-z);
        if (!length) continue;
        const speed = (rank <= 1 ? 90 : rank <= 3 ? 70 : 50) / 3.6;
        const add = (from,to,x,z,endX,endZ,dir) => {
          const limit = limits.get(way)?.[dir > 0 ? 0 : 1];
          const edge = {id:edges.length,way,from,to,x,z,endX,endZ,speed:limit > 0 ? limit / 3.6 : speed,length,zone:'wellington'};
          if (serviceNames.has(pack.names[name])) edge.service = pack.names[name];
          edges.push(edge);
        };
        add(from,to,x,z,endX,endZ,1);
        if (!oneway) add(to,from,endX,endZ,x,z,-1);
      }
    }
  }
  const outgoing = new Map(), byWay = new Map(), density = new Map();
  const cell = (x,z) => `${Math.floor(x/500)},${Math.floor(z/500)}`;
  for (const edge of edges) {
    if (!outgoing.has(edge.from)) outgoing.set(edge.from, new Set());
    outgoing.get(edge.from).add(edge.way);
    if (!byWay.has(edge.way)) byWay.set(edge.way, []);
    byWay.get(edge.way).push(edge);
    // Count each physical two-way segment once.
    const k = cell((edge.x+edge.endX)/2, (edge.z+edge.endZ)/2);
    density.set(k, (density.get(k) || 0) + edge.length / 2);
  }
  for (const edge of edges) {
    const ix = Math.floor((edge.x+edge.endX)/1000), iz = Math.floor((edge.z+edge.endZ)/1000);
    let metres = 0;
    for (let x=ix-1;x<=ix+1;x++) for (let z=iz-1;z<=iz+1;z++) metres += density.get(`${x},${z}`) || 0;
    edge.zone = metres >= 12000 ? 'urban' : metres >= 4000 ? 'suburban' : 'rural';
  }
  const rules = new Map();
  for (const [from,to,only,x,z] of streets.traffic.turns) {
    if (!rules.has(from)) rules.set(from, []);
    rules.get(from).push({to,only,x,z});
  }
  for (const edge of edges) {
    const applicable = (rules.get(edge.way) || []).filter(r => Math.hypot(r.x-edge.endX,r.z-edge.endZ) <= 5.5);
    if (!applicable.length) continue;
    const required = new Set(applicable.filter(r => r.only).map(r => r.to));
    const blocked = new Set(applicable.filter(r => !r.only).map(r => r.to));
    if (required.size) for (const way of outgoing.get(edge.to) || []) if (way !== edge.way && !required.has(way)) blocked.add(way);
    if (blocked.size) edge.blockedWays = [...blocked].sort((a,b) => a-b);
  }
  const special = new Set(['emergency','runway','bridge','bus_priority','cyclist_crossing','crossing_only']);
  for (const [,x,z,flags,type,,links,controller,axes] of streets.signals) {
    if (!(flags & 1) || special.has(type) || !Number.isSafeInteger(controller) || !(axes > 0)) continue;
    for (const [way,angle,axis] of links) {
      if (!(axis >= 0 && axis < axes)) continue;
      const vx = Math.sin(angle*Math.PI/180), vz = Math.cos(angle*Math.PI/180);
      let best = null, bestScore = 32;
      for (const edge of byWay.get(way) || []) {
        const dx=edge.endX-edge.x, dz=edge.endZ-edge.z;
        if ((dx*vx+dz*vz)/edge.length < .62) continue;
        const distance = Math.hypot(edge.endX-x,edge.endZ-z);
        if (distance < bestScore) {bestScore=distance; best=edge;}
      }
      if (best && !best.signal) {
        best.signal = true;
        best.phase = controller % 127 - axis * 23;
        best.cycle = axes * 23 + 11;
      }
    }
  }
  return {version:1,edges,busRoutes:residentBusRoutes({edges})};
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (!process.argv[2]) throw new Error('Usage: node tools/build-wellington-traffic.mjs <output.gz>');
  writeFileSync(process.argv[2], gzipSync(JSON.stringify(buildWellingtonTraffic())));
}
