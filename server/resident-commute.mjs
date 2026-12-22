// Offline synthetic schedules. Address coordinates and identifiers are not exported.
class Heap {
  items = [];
  push(value) {
    const a = this.items;
    let i = a.length;
    a.push(value);
    while (i) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= value[0]) break;
      a[i] = a[p];
      i = p;
    }
    a[i] = value;
  }
  pop() {
    const a = this.items, first = a[0], last = a.pop();
    if (a.length) {
      let i = 0;
      while (2 * i + 1 < a.length) {
        let j = 2 * i + 1;
        if (j + 1 < a.length && a[j + 1][0] < a[j][0]) j++;
        if (a[j][0] >= last[0]) break;
        a[i] = a[j];
        i = j;
      }
      a[i] = last;
    }
    return first;
  }
}

function inRing(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

function landIndex(faces) {
  const cells = new Map(), size = 1000;
  for (const face of faces) {
    const ring = face[1];
    if (!ring?.length) continue;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      minX = Math.min(minX, ring[i]); maxX = Math.max(maxX, ring[i]);
      minZ = Math.min(minZ, ring[i + 1]); maxZ = Math.max(maxZ, ring[i + 1]);
    }
    for (let x = Math.floor(minX / size); x <= Math.floor(maxX / size); x++) {
      for (let z = Math.floor(minZ / size); z <= Math.floor(maxZ / size); z++) {
        const key = `${x},${z}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(face);
      }
    }
  }
  return (x, z) => {
    const found = new Set();
    for (const [kind, ...rings] of cells.get(`${Math.floor(x / size)},${Math.floor(z / size)}`) || []) {
      if (inRing(rings[0], x, z) && !rings.slice(1).some(r => inRing(r, x, z))) found.add(kind);
    }
    return found;
  };
}

export function residentCommutes(graph, addresses, workplaces, chains = [], count = 160, land = [], ranks = []) {
  const edges = graph.edges, outgoing = new Map(), grid = new Map(), size = 250;
  for (const edge of edges) {
    if (!outgoing.has(edge.from)) outgoing.set(edge.from, []);
    outgoing.get(edge.from).push(edge.id);
    // A residence or workplace must be accessible from a ground-level local road.
    if (edge.layer !== 0 || edge.speed > 60 / 3.6 || (ranks[edge.id] ?? 0) < 2) continue;
    const key = `${Math.floor((edge.x + edge.endX) / (2 * size))},${Math.floor((edge.z + edge.endZ) / (2 * size))}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(edge.id);
  }
  function nearest(point) {
    let best = -1, distance = 100 ** 2;
    const ix = Math.floor(point.x / size), iz = Math.floor(point.z / size);
    for (let x = ix - 1; x <= ix + 1; x++) for (let z = iz - 1; z <= iz + 1; z++) {
      for (const id of grid.get(`${x},${z}`) || []) {
        const e = edges[id], dx = e.endX - e.x, dz = e.endZ - e.z;
        const t = Math.max(0, Math.min(1, ((point.x - e.x) * dx + (point.z - e.z) * dz) / e.length ** 2));
        const d = (point.x - e.x - t * dx) ** 2 + (point.z - e.z - t * dz) ** 2;
        if (d < distance) { distance = d; best = id; }
      }
    }
    return best;
  }
  const classify = landIndex(land);
  const residential = [], inferredHomes = [], employment = [], inferredJobs = [], poiJobs = [];
  const seen = new Set();
  for (const point of addresses) {
    const uses = classify(point.x, point.z);
    const id = nearest(point);
    if (id < 0 || seen.has(id)) continue;
    seen.add(id);
    if (uses.has(13)) residential.push(id);
    else if (![11, 12, 15].some(x => uses.has(x))) inferredHomes.push(id);
    if ([11, 12, 15].some(x => uses.has(x))) employment.push(id);
    else if (!uses.size && edges[id].zone === 'urban') inferredJobs.push(id);
  }
  for (const point of workplaces) {
    const id = nearest(point);
    if (id >= 0) poiJobs.push(id);
  }
  function legalChain(path) {
    const ways = [];
    for (const id of path) if (ways.at(-1) !== edges[id].way) ways.push(edges[id].way);
    for (const [only, ...chain] of chains) for (let i = 0; i < ways.length; i++) {
      for (let k = 1; k < chain.length; k++) {
        if (ways[i] !== chain[k - 1] || !chain.slice(0, k).every((w, j) => ways[i - k + 1 + j] === w)) continue;
        if (only && ways[i + 1] !== undefined && ways[i + 1] !== chain[k]) return false;
        if (!only && k === chain.length - 1 && ways[i + 1] === chain[k]) return false;
      }
    }
    return true;
  }
  function route(start, finish) {
    const target = edges[finish], dist = new Map([[start, 0]]), prev = new Map(), heap = new Heap();
    heap.push([0, start]);
    let expanded = 0;
    while (heap.items.length && expanded++ < 60000) {
      const [score, id] = heap.pop(), cost = dist.get(id), edge = edges[id];
      const estimate = Math.hypot(edge.endX - target.endX, edge.endZ - target.endZ) / 35;
      if (score > cost + estimate + 1e-7) continue;
      if (id === finish) {
        const path = [];
        for (let n = id; n !== undefined; n = prev.get(n)) path.push(n);
        path.reverse();
        return legalChain(path) ? path : null;
      }
      for (const nextId of outgoing.get(edge.to) || []) {
        const next = edges[nextId];
        if (edge.blockedWays?.includes(next.way) || next.to === edge.from) continue;
        const nextCost = cost + next.length / Math.max(1, next.speed);
        if (nextCost < (dist.get(nextId) ?? Infinity)) {
          dist.set(nextId, nextCost); prev.set(nextId, id);
          heap.push([nextCost + Math.hypot(next.endX - target.endX, next.endZ - target.endZ) / 35, nextId]);
        }
      }
    }
    return null;
  }
  const commutes = [], stats = {residentialLand:0, inferredHome:0, employmentLand:0, poi:0, inferredWork:0};
  const homes = residential.length ? residential : inferredHomes;
  const jobs = employment.length ? employment : inferredJobs;
  if (!homes.length || !(jobs.length || poiJobs.length)) return {commutes, stats};
  for (let i = 0; i < count * 8 && commutes.length < count; i++) {
    const home = homes[(i * 7919 + 17) % homes.length];
    const usePoi = i % 5 === 0 && poiJobs.length;
    const work = usePoi ? poiJobs[(i / 5) % poiJobs.length] : jobs[(i * 3571 + 31) % jobs.length];
    if (work === undefined) continue;
    const a = edges[home], b = edges[work], distance = Math.hypot(a.x - b.x, a.z - b.z);
    if (distance < 1500 || distance > 28000) continue;
    const out = route(home, work);
    if (!out) continue;
    const back = route(work, home);
    if (!back) continue;
    commutes.push({home, work, out, back, depart:6 * 3600 + i * 113 % 9000, returnAt:16 * 3600 + i * 197 % 9000});
    stats[residential.length ? 'residentialLand' : 'inferredHome']++;
    stats[usePoi ? 'poi' : employment.length ? 'employmentLand' : 'inferredWork']++;
  }
  return {commutes, stats};
}
