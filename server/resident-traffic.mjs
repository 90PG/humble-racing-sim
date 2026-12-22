// Deterministic, fixed-step background traffic; no wall-clock dependency.
export function createResidentTraffic(graph, {seed = 1, count = 4096, state, busRoutes = [], schedule} = {}) {
  const edges = graph.edges;
  if (!edges.length && count && !state) throw new Error('traffic requires edges');
  const outgoing = new Map();
  for (const e of edges) { if (!outgoing.has(e.from)) outgoing.set(e.from, []); outgoing.get(e.from).push(e.id); }
  // Chains contain [only, ...wayIds]. Keep only matching suffixes, so the
  // cost at a junction depends on restrictions beginning on recent roads.
  const restrictions = new Map();
  let maxChain = 1;
  for (const chain of graph.turnChains ?? []) {
    const [only, ...ways] = chain;
    if (ways.length < 2) continue;
    maxChain = Math.max(maxChain, ways.length);
    let list = restrictions.get(ways[0]);
    if (!list) restrictions.set(ways[0], list = []);
    list.push({only: !!only, ways});
  }
  function allowedTurn(history, nextWay) {
    if (history.at(-1) === nextWay) return true;
    let onlyRequired = false, onlyMatches = false;
    for (let start = 0; start < history.length; start++) {
      for (const chain of restrictions.get(history[start]) ?? []) {
        const n = history.length - start;
        if (n >= chain.ways.length) continue;
        let matches = true;
        for (let i = 0; i < n; i++) if (history[start + i] !== chain.ways[i]) { matches = false; break; }
        if (!matches) continue;
        if (chain.only) { onlyRequired = true; if (chain.ways[n] === nextWay) onlyMatches = true; }
        if (!chain.only && n === chain.ways.length - 1 && chain.ways[n] === nextWay) return false;
      }
    }
    return !onlyRequired || onlyMatches;
  }
  let random = (state?.random ?? seed) >>> 0;
  const rand = () => { random = (Math.imul(random, 1664525) + 1013904223) >>> 0; return random / 4294967296; };
  const types = ['fit08', 'gti7', 'gt86', 'dc5', 'sedan05', 'van20', 'fit08', 'sedan05', 'fit08', 'bus'];
  let seconds = state?.seconds ?? 0, remainder = state?.remainder ?? 0;
  const occupied = new Map();
  function available(id, distance) {
    return !(occupied.get(id) || []).some(d => Math.abs(d - distance) < 6);
  }
  function reserve(id, distance) {
    let list = occupied.get(id); if (!list) occupied.set(id, list = []); list.push(distance);
  }
  const vehicles = state ? state.vehicles.map(v => ({...v})) : Array.from({length: count}, (_, id) => {
    let edgeId, distance, found = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      edgeId = Math.floor(rand() * edges.length);
      distance = rand() * edges[edgeId].length;
      if (available(edgeId, distance)) { found = true; break; }
    }
    if (!found) {
      for (const e of edges) {
        for (let d = 0; d <= e.length; d += 6) if (available(e.id, d)) { edgeId = e.id; distance = d; found = true; break; }
        if (found) break;
      }
    }
    if (!found) throw new Error('insufficient road capacity for resident traffic');
    reserve(edgeId, distance);
    return {id, edgeId, distance, type: types[Math.floor(rand()*types.length)], tripId: 0, wait: 0, speed: 0, tripDistance: 0, tripTarget: 1500 + rand() * 4500, parked: 0};
  });
  if (!state && schedule) schedule.initialize(vehicles);
  if (!state && !schedule && busRoutes.length) {
    let routeIndex = 0;
    for (const v of vehicles) {
      if (v.type !== 'bus') continue;
      if (routeIndex >= busRoutes.length * 3) { v.type = 'van20'; continue; }
      const route = busRoutes[routeIndex % busRoutes.length];
      if (!route?.edges?.length) continue;
      v.busRoute = routeIndex++ % busRoutes.length;
      v.busIndex = 0;
      v.parked = 1 + Math.floor((routeIndex - 1) / busRoutes.length) * 300;
    }
  }
  let recoveries=state?.recoveries??0;
  // Only release a verified circular wait. A long red light or a single
  // slow leader is never sufficient. Keep scheduled vehicles in service.
  function resolveCycles(blocking) {
    const done=new Set();
    for(const first of blocking.keys()){
      const chain=new Set();
      let v=first;
      while(v && v.still>=45 && !done.has(v)){
        if(chain.has(v)){
          let selected=v,other=blocking.get(v);
          while(other!==v){
            if(other.busRoute==null&&!other.duty&&((selected.busRoute!=null||selected.duty)||other.id<selected.id))selected=other;
            other=blocking.get(other);
          }
          if (!selected.duty && selected.busRoute == null) {
            selected.parked=60;
            selected.still=0;
            recoveries++;
          }
          break;
        }
        chain.add(v);
        v=blocking.get(v);
      }
      for(const member of chain)done.add(member);
    }
  }
  // Compare intersection chords between the midpoints of incoming and
  // outgoing roads. Opposing straight movements share a centreline but use
  // opposite lanes; a shared exit is always a conflict.
  function movementsConflict(a, b) {
    if (a.exit.id === b.exit.id || a.incoming.id === b.incoming.id) return true;
    const point = edge => [(edge.x + edge.endX) / 2, (edge.z + edge.endZ) / 2];
    const p = point(a.incoming), q = point(a.exit);
    const r = point(b.incoming), s = point(b.exit);
    const cross = (a, b, c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
    const c1 = cross(p,q,r), c2 = cross(p,q,s), c3 = cross(r,s,p), c4 = cross(r,s,q);
    if (Math.abs(c1)+Math.abs(c2)+Math.abs(c3)+Math.abs(c4) < 1e-8) {
      const av = [q[0]-p[0],q[1]-p[1]], bv = [s[0]-r[0],s[1]-r[1]];
      return av[0]*bv[0]+av[1]*bv[1] >= 0;
    }
    return c1*c2 <= 0 && c3*c4 <= 0;
  }
  // Reuse queues in first-seen order. Reset only the edges touched by the
  // previous step, including entries reserved by new departures or turns.
  const queues=new Array(edges.length), pool=[], priority=[],ordinary=[];
  const groups={get:id=>queues[id]};
  const clearance=new Float64Array(edges.length).fill(Infinity), touched=[];
  const entry={
    get:id=>clearance[id],
    set(id,distance){
      if(clearance[id]===Infinity)touched.push(id);
      clearance[id]=distance;
    }
  };
  let used=0;
  function tick() {
    schedule?.tick(vehicles, seconds);
    const junctions=new Map(),blocking=new Map();
    for(const id of touched)clearance[id]=Infinity;
    touched.length=0;
    for(let i=0;i<used;i++)queues[pool[i].edgeId]=undefined;
    used=priority.length=ordinary.length=0;
    for(const v of vehicles){
      if(v.parked>0)continue;
      const id=v.edgeId;
      let g=queues[id];
      if(!g){
        g=pool[used++]??(pool[used-1]=[]);
        g.length=g.age=0;
        g.edgeId=id;
        queues[id]=g;
      }
      g.push(v);
      if(v.still>g.age)g.age=v.still;
      if(v.distance<clearance[id])entry.set(id,v.distance);
    }
    for (const v of vehicles) {
      if (!(v.parked > 0)) continue;
      v.speed = 0;
      const managedRoute = schedule?.route(v);
      if (v.parked > 1) { if (!v.duty && !managedRoute) v.parked--; continue; }
      if (v.duty && !managedRoute) continue;
      for (let attempt = 0; attempt < 20; attempt++) {
        const candidate = managedRoute ? managedRoute.edges[0] : v.busRoute != null ? busRoutes[v.busRoute]?.edges[0] : Math.floor(rand() * edges.length);
        if (candidate !== undefined && (entry.get(candidate) ?? Infinity) >= 6) {
          v.edgeId = candidate; v.distance = 0; v.parked = 0; v.wayHistory = [edges[candidate].way];
          v.tripId++; v.tripDistance = 0; v.tripTarget = 1500 + rand() * 4500;
          v.busIndex = managedRoute || v.busRoute != null ? 0 : undefined;
          entry.set(candidate, 0); break;
        }
      }
    }
    // Give waiting approaches first chance at an opening. Otherwise a
    // continuous stream through a short merge can starve one branch.
    for(let i=0;i<used;i++){
      const group=pool[i];
      (group.age>=10?priority:ordinary).push(group);
    }
    priority.sort((a,b)=>b.age-a.age);
    for(let i=0;i<used;i++){
      const group=i<priority.length?priority[i]:ordinary[i-priority.length];
      const id=group.edgeId,e=edges[id];
      if(group.length>1)group.sort((a,b)=>b.distance-a.distance||a.id-b.id);
      let ahead = Infinity, leader;
      for (const v of group) {
        let travelled = 0;
        v.wayHistory ??= [edges[v.edgeId].way];
        v.tripDistance ??= 0;
        v.tripTarget ??= 1500 + rand() * 4500;
        v.parked ??= 0;
        if (v.wait > 0) {
          v.wait--;
        } else {
          let budget = Math.max(0, e.speed);
          let newEdgeClearance = Infinity;
          for (let steps = 0; steps < 32 && budget > 0; steps++) {
            const road = edges[v.edgeId];
            const old = v.distance;
            const allowed = v.edgeId === id ? ahead - 6 : newEdgeClearance;
            v.distance = Math.max(old, Math.min(road.length, old + budget, allowed));
            const moved = v.distance - old;
            travelled += moved;
            v.tripDistance += moved;
            budget -= moved;
            if (v.distance < road.length || (v.edgeId === id && ahead !== Infinity)) {
              if (leader && !travelled) blocking.set(v,leader);
              break;
            }
            const route = schedule?.route(v) ?? (v.busRoute == null ? undefined : busRoutes[v.busRoute]);
            if (!route && v.tripDistance >= v.tripTarget) {
              // Longer overnight stays, with shorter urban dwell times.
              const hour = (8 + seconds / 3600) % 24;
              const night = hour < 6 || hour >= 22;
              const scale = road.zone === 'urban' ? 1 : road.zone === 'suburban' ? 1.5 : 2;
              v.parked = Math.ceil((night ? 300 : 90) * scale * (0.75 + rand() * 0.5));
              break;
            }
            if (road.signal && ((seconds + (road.phase ?? road.id * 7)) % (road.cycle ?? 30) + (road.cycle ?? 30)) % (road.cycle ?? 30) >= (road.cycle ? 18 : 15)) break;
            if (route && v.busIndex >= route.edges.length - 1) {
              if (schedule?.route(v)) { v.parked = 2; schedule.arrive(v, seconds); }
              else v.parked = 300;
              break;
            }
            const routeNext = route?.edges[v.busIndex + 1];
            const choices = (outgoing.get(road.to) || []).filter(candidate =>
              !road.blockedWays?.includes(edges[candidate].way) && allowedTurn(v.wayHistory, edges[candidate].way) && (routeNext == null || candidate === routeNext));
            if (!choices.length && outgoing.get(road.to)?.length && !route) {
              // An incomplete map or a restriction can leave no legal exit.
              // End this trip rather than permanently obstructing the road.
              v.parked = 60;
              break;
            }
            let next, downstreamBlocker;
            if (choices?.length) {
              const forward = choices.filter(candidate => edges[candidate].to !== road.from);
              const candidates = forward.length ? forward : choices;
              const sameWay = candidates.filter(candidate => edges[candidate].way === road.way);
              // Always following the OSM way would keep cars circulating
              // on roundabouts even when an exit is clear.
              const stay=sameWay.length && v.still<20 && (sameWay.length===candidates.length||rand()<.72);
              const preferred = stay ? sameWay : candidates;
              const start = Math.floor(rand() * preferred.length);
              for (let i = 0; i < preferred.length; i++) {
                const candidate = preferred[(start + i) % preferred.length];
                const destination = edges[candidate];
                // Do not enter a short connector unless there is room to clear it.
                const exits = outgoing.get(destination.to) ?? [];
                const routeExit = route?.edges[v.busIndex + 2];
                const legalExits = exits.filter(exit => (routeExit == null || routeExit === exit) &&
                  !destination.blockedWays?.includes(edges[exit].way));
                const clear = destination.length >= 6 || !legalExits.length || legalExits.some(exit =>
                  (entry.get(exit) ?? Infinity) >= 6);
                if (!clear) {
                  const blockedExit = routeExit ?? exits.find(exit => (entry.get(exit) ?? Infinity) < 6);
                  const queue = groups.get(blockedExit);
                  if (queue?.length) downstreamBlocker = queue.reduce((a,b) => a.distance < b.distance ? a : b);
                }
                const movement = {incoming: road, exit: destination};
                const conflict = (junctions.get(road.to) ?? []).some(other => movementsConflict(movement, other));
                if ((entry.get(candidate) ?? Infinity) >= 6 && clear && !conflict) { next = candidate; break; }
              }
              if (next===undefined&&!travelled) {
                const queue=groups.get(preferred[start]);
                if (downstreamBlocker && downstreamBlocker !== v) blocking.set(v, downstreamBlocker);
                else if(queue)blocking.set(v,queue.reduce((a,b)=>a.distance<b.distance?a:b));
              }
            } else if (!(outgoing.get(road.to)?.length)) {
              for (let i = 0; i < 20; i++) {
                const candidate = Math.floor(rand() * edges.length);
                const destination = edges[candidate];
                // Do not enter a short connector unless there is room to clear it.
                const exits = outgoing.get(destination.to) ?? [];
                const routeExit = route?.edges[v.busIndex + 2];
                const legalExits = exits.filter(exit => (routeExit == null || routeExit === exit) &&
                  !destination.blockedWays?.includes(edges[exit].way));
                const clear = destination.length >= 6 || !legalExits.length || legalExits.some(exit =>
                  (entry.get(exit) ?? Infinity) >= 6);
                if (!clear) {
                  const blockedExit = routeExit ?? exits.find(exit => (entry.get(exit) ?? Infinity) < 6);
                  const queue = groups.get(blockedExit);
                  if (queue?.length) downstreamBlocker = queue.reduce((a,b) => a.distance < b.distance ? a : b);
                }
                const movement = {incoming: road, exit: destination};
                const conflict = (junctions.get(road.to) ?? []).some(other => movementsConflict(movement, other));
                if ((entry.get(candidate) ?? Infinity) >= 6 && clear && !conflict) { next = candidate; break; }
              }
            }
            if (next === undefined) break;
            if (!choices?.length && route) { v.parked = 300; break; }
            if (!choices?.length) { v.tripId++; v.tripDistance = 0; v.tripTarget = 1500 + rand() * 4500; budget = 0; }
            let movements = junctions.get(road.to);
            if (!movements) junctions.set(road.to, movements = []);
            movements.push({incoming: road, exit: edges[next]});
            newEdgeClearance = (entry.get(next) ?? Infinity) - 6;
            v.edgeId = next;
            if (v.wayHistory.at(-1) !== edges[next].way) {
              v.wayHistory = [...v.wayHistory, edges[next].way].slice(-maxChain);
            }
            if (route) v.busIndex++;
            v.distance = 0;
            entry.set(next, 0);
            if ((route && route.stops?.includes(v.busIndex)) || (!route && v.type === 'bus' && edges[next].service)) { v.wait = 10; break; }
            budget = Math.min(budget, Math.max(0, edges[next].speed));
          }
        }
        v.speed = travelled;
        v.still=travelled>0||v.parked?0:(v.still??0)+1;
        leader=v;
        ahead = v.edgeId === id ? v.distance : e.length + 6;
      }
    }
    if(seconds%5===0)resolveCycles(blocking);
  }
  // Built only on demand and reused until the next simulation second.
  const cellSize = 500;
  let indexSecond = -1, cells, indexed;
  function ensureNearIndex() {
    if (indexSecond === seconds) return;
    cells = new Map();
    indexed = [];
    for (const v of vehicles) {
      if (v.parked > 0) continue;
      const e = edges[v.edgeId], t = Math.min(1, v.distance / e.length);
      const px = e.x + (e.endX-e.x)*t, pz = e.z + (e.endZ-e.z)*t;
      const item = {v, e, px, pz};
      indexed.push(item);
      const key = `${Math.floor(px/cellSize)},${Math.floor(pz/cellSize)}`;
      let bucket = cells.get(key);
      if (!bucket) cells.set(key, bucket = []);
      bucket.push(item);
    }
    indexSecond = seconds;
  }
  function near(x,z,radius,limit=64) {
    ensureNearIndex();
    const r = Math.abs(radius);
    const minX = Math.floor((x-r)/cellSize), maxX = Math.floor((x+r)/cellSize);
    const minZ = Math.floor((z-r)/cellSize), maxZ = Math.floor((z+r)/cellSize);
    const width = maxX-minX+1, height = maxZ-minZ+1;
    let candidates = indexed;
    // Fall back to a bounded scan for world-sized or extreme-coordinate queries.
    if ([minX,maxX,minZ,maxZ].every(Number.isSafeInteger) && width > 0 && height > 0 &&
        width * height <= Math.max(32, indexed.length * 4)) {
      candidates = [];
      for (let cx=minX; cx<=maxX; cx++) for (let cz=minZ; cz<=maxZ; cz++) {
        const bucket = cells.get(`${cx},${cz}`);
        if (bucket) candidates.push(...bucket);
      }
    }
    const result=[];
    for(const {v,e,px,pz} of candidates){
      if((px-x)**2+(pz-z)**2>radius**2)continue;
      const row={id:v.id,way:e.way,x:px,z:pz,yaw:Math.atan2(e.endX-e.x,e.endZ-e.z),
        speed:v.speed,type:v.type,tripId:v.tripId,edgeId:v.edgeId};
      const route=schedule?.route(v) ?? busRoutes[v.busRoute];
      if(route){row.routeIndex=v.busIndex;row.line=route.line;row.purpose=route.purpose;row.wait=v.wait;if(v.duty)row.departAt=v.departAt;}
      result.push(row);
    }
    const distance=c=>(c.x-x)**2+(c.z-z)**2;
    result.sort((a,b)=>distance(a)-distance(b)||a.id-b.id);
    return result.slice(0,limit);
  }

  return {
    near,
    advance(dt) {
      if(!Number.isFinite(dt)||dt<0)throw new Error('invalid duration');
      remainder+=dt;
      while(remainder>=1){remainder--;seconds++;tick()}
    },
    save() { return {version:1,seconds,remainder,random,recoveries,vehicles:vehicles.map(v=>({...v, ...(v.wayHistory ? {wayHistory:[...v.wayHistory]} : {})}))}; },
    stats() { return {seconds:seconds+remainder,count:vehicles.length,recoveries,parked:vehicles.filter(v=>v.parked>0).length}; }
  };
}
