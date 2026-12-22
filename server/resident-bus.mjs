// Approximate terminal anchors in the Wellington road pack's projected coordinates.
const corridors = [
  ['Metlink 21', 'Karori Road', [163130,-22490], 'Lambton Quay', [165275,-22536]],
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
  function route([line, start, a, end, b]) {
    const starts = terminals(start,a), ends = terminals(end,b);
    if (!starts.length || !ends.length) return null;
    const targets = new Map(ends.map(e => [e.id,e.d]));
    const costs = new Float64Array(edges.length).fill(Infinity);
    const prev = new Int32Array(edges.length).fill(-1), heap = new Heap();
    for (const s of starts) {
      const cost = s.d + edges[s.id].length;
      costs[s.id] = cost; heap.push([cost,s.id]);
    }
    let best = Infinity, finish = -1;
    while (heap.a.length) {
      const [cost,id] = heap.pop();
      if (cost !== costs[id]) continue;
      if (cost >= best) break;
      if (targets.has(id) && cost + targets.get(id) < best) {
        best = cost + targets.get(id); finish = id;
      }
      const e = edges[id];
      for (const next of outgoing.get(e.to) || []) {
        const n = edges[next];
        if (e.blockedWays?.includes(n.way) || n.to === e.from) continue;
        const d = cost + n.length;
        if (d < costs[next]) {
          costs[next] = d; prev[next] = id; heap.push([d,next]);
        }
      }
    }
    if (finish < 0) return null;
    const path = [];
    for (let i = finish; i >= 0; i = prev[i]) path.push(i);
    path.reverse();
    let distance = 0, nextStop = 480;
    const stops = [0];
    for (let i = 0; i < path.length; i++) {
      distance += edges[path[i]].length;
      if (distance >= nextStop) {
        if (i+1 < path.length) stops.push(i+1);
        while (nextStop <= distance) nextStop += 480;
      }
    }
    return {line, edges:path, stops, distance};
  }
  return corridors.map(route).filter(Boolean);
}
