import {BUS_LINES, headwayMinutes} from '../src/js/world/road-network/traffic-schedule.mjs';
// Approximate terminal anchors in the Wellington road pack's projected coordinates.
const corridors = [
  ['Metlink 21', 'Karori Road', [162120,-22182], 'Lambton Quay', [165245,-22048]],
  ['Metlink 3', 'Lambton Quay', [165275,-22536], 'Lyall Parade', [167000,-17000]],
  ['Metlink 7', 'Lambton Quay', [165275,-22536], 'Brooklyn Road', [164500,-20500]],
  ['Metlink 110', 'Jackson Street', [174298,-28362], 'High Street', [176370,-29777]],
];

class Heap {
  a = [];
  push(item) {
    const a = this.a;
    let i = a.length;
    a.push(item);
    while (i && a[(i-1)>>1][0] > item[0]) {
      a[i] = a[(i-1)>>1]; i = (i-1)>>1;
    }
    a[i] = item;
  }
  pop() {
    const a = this.a, first = a[0], last = a.pop();
    if (a.length) {
      let i = 0;
      while (2*i+1 < a.length) {
        let j = 2*i+1;
        if (j+1 < a.length && a[j+1][0] < a[j][0]) j++;
        if (a[j][0] >= last[0]) break;
        a[i] = a[j]; i = j;
      }
      a[i] = last;
    }
    return first;
  }
}

export function residentBusRoutes(graph) {
  const edges = graph.edges, outgoing = new Map();
  for (const e of edges) {
    if (!outgoing.has(e.from)) outgoing.set(e.from, []);
    outgoing.get(e.from).push(e.id);
  }
  function terminals(name, [x,z]) {
    return edges.filter(e => e.service === name).map(e => ({
      id:e.id, d:Math.hypot((e.x+e.endX)/2-x, (e.z+e.endZ)/2-z),
    })).filter(e => e.d < 600).sort((a,b) => a.d-b.d).slice(0,24);
  }
  function route([line, start, a, end, b], direction) {
    if (direction === 'b') [start,a,end,b] = [end,b,start,a];
    const starts = terminals(start,a), ends = terminals(end,b);
    if (!starts.length || !ends.length) return null;
    const targets = new Map(ends.map(e => [e.id,e.d]));
    const costs = new Float64Array(edges.length).fill(Infinity);
    const prev = new Int32Array(edges.length).fill(-1), heap = new Heap();
    const estimate = e => Math.max(0, Math.hypot(e.endX-b[0],e.endZ-b[1])-600-e.length);
    for (const s of starts) {
      const cost = s.d + edges[s.id].length;
      costs[s.id] = cost; heap.push([cost+estimate(edges[s.id]),s.id,cost]);
    }
    let best = Infinity, finish = -1;
    while (heap.a.length) {
      const [priority,id,cost] = heap.pop();
      if (priority >= best) break;
      if (cost !== costs[id]) continue;
      if (targets.has(id) && cost + targets.get(id) < best) {
        best = cost + targets.get(id); finish = id;
      }
      const e = edges[id];
      for (const next of outgoing.get(e.to) || []) {
        const n = edges[next];
        if (e.blockedWays?.includes(n.way) || n.to === e.from) continue;
        const d = cost + n.length;
        if (d < costs[next]) {
          costs[next] = d; prev[next] = id; heap.push([d+estimate(n),next,d]);
        }
      }
    }
    if (finish < 0) return null;
    const path = [];
    for (let i = finish; i >= 0; i = prev[i]) path.push(i);
    path.reverse();
    let distance = 0, nextStop = 480;
    const stops = [0], pathDistance = [0];
    for (let i = 0; i < path.length; i++) {
      distance += edges[path[i]].length;
      pathDistance.push(distance);
      if (distance >= nextStop) {
        if (i+1 < path.length) stops.push(i+1);
        while (nextStop <= distance) nextStop += 480;
      }
    }
    if (line === 'Metlink 21') {
      const source = direction === 'a' ? karoriStops : cbdStops;
      const mapped = [];
      for (const [x,z] of source) {
        let bestIndex = -1, score = 36**2;
        for (let i=1;i<path.length-1;i++) {
          const e=edges[path[i]], dx=e.endX-e.x, dz=e.endZ-e.z;
          const t=Math.max(0,Math.min(1,((x-e.x)*dx+(z-e.z)*dz)/(dx*dx+dz*dz || 1)));
          const d=(x-e.x-t*dx)**2+(z-e.z-t*dz)**2;
          if (d<score && i > (mapped.at(-1) ?? 0) &&
              (!mapped.length || pathDistance[i]-pathDistance[mapped.at(-1)] > 85)) {
            score=d; bestIndex=i;
          }
        }
        if (bestIndex>=0) mapped.push(bestIndex);
      }
      if (mapped.length) stops.splice(0,stops.length,...mapped);
    }
    const schedule = BUS_LINES.find(l=>l.label===line);
    const departures = dailyDepartures(schedule.span, direction === 'a' ? 0 : 5);
    return {line, direction, edges:path, stops, distance, departures};
  }
  return corridors.flatMap(c => [route(c, 'a'), route(c, 'b')].filter(Boolean));
}

// Service-day departures in local seconds. Keep the phase stable within each
// frequency period, and include the opening departure.
export function dailyDepartures(span, offsetMinutes = 0) {
  const start=Math.round(span[0]*3600), end=Math.round(span[1]*3600), result=[];
  for (let s=start+offsetMinutes*60; s<=end; ) {
    result.push(s);
    const step=headwayMinutes(s/3600)*60;
    const day=Math.floor((s-offsetMinutes*60)/86400)*86400;
    const boundary=[7*3600,9*3600,15*3600,18.5*3600,24*3600]
      .map(t=>day+t+offsetMinutes*60).find(t=>t>s);
    s=Math.min(s+step,boundary ?? s+step);
  }
  return result;
}

// Projected Metlink stop locations, from traffic-schedule.mjs.
const cbdStops = [
  [165228.5,-22176.2],[165255.6,-22308.1],[165287.2,-22589.1],
  [165313.4,-22618],[165347.4,-22641.5],[164697.7,-22697.3],
  [164557.6,-22557.3],[164127.4,-22237.4],[163867.2,-22017.5],
  [163756.7,-21767.1],[163676.7,-21697.1],[163657,-21817.4],
  [163348.7,-22140.9],[163288.8,-22349.7],[163139.3,-22490.4],
  [162805.3,-22410.4],[162275.9,-22222.8],[162029.9,-22132],
];
const karoriStops = [
  [162119.9,-22181.9],[162366.6,-22267.8],[162781.2,-22405.2],
  [163149.4,-22520.4],[163316.6,-22366.2],[163377.9,-22143.9],
  [163498.2,-21853.9],[163677.1,-21857.5],[163726.8,-21767.2],
  [163807.2,-21997.6],[164127.4,-22247.5],[164527.6,-22557.3],
  [164667.8,-22697.3],[165158.2,-22802.3],[165332.4,-22615.6],
  [165258.4,-22275],[165245,-22048.4],
];
