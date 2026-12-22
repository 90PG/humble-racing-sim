// Deterministic, fixed-step background traffic; no wall-clock dependency.
export function createResidentTraffic(graph, {seed = 1, count = 4096, state, busRoutes = []} = {}) {
  const edges = graph.edges;
  if (!edges.length && count && !state) throw new Error('traffic requires edges');
  const outgoing = new Map();
  for (const e of edges) { if (!outgoing.has(e.from)) outgoing.set(e.from, []); outgoing.get(e.from).push(e.id); }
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
  if (!state && busRoutes.length) {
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
            if(other.busRoute==null&&(selected.busRoute!=null||other.id<selected.id))selected=other;
            other=blocking.get(other);
          }
          selected.parked=60;
          selected.still=0;
          recoveries++;
          break;
        }
        chain.add(v);
        v=blocking.get(v);
      }
      for(const member of chain)done.add(member);
    }
  }
  function tick() {
    const groups = new Map();
    for (const v of vehicles) { if (v.parked > 0) continue; let g = groups.get(v.edgeId); if (!g) groups.set(v.edgeId, g = []); g.push(v); }
    const entry = new Map(),blocking=new Map();
    for (const [id, group] of groups) entry.set(id, Math.min(...group.map(v => v.distance)));
    for (const v of vehicles) {
      if (!(v.parked > 0)) continue;
      v.speed = 0;
      if (v.parked > 1) { v.parked--; continue; }
      for (let attempt = 0; attempt < 20; attempt++) {
        const candidate = v.busRoute != null ? busRoutes[v.busRoute]?.edges[0] : Math.floor(rand() * edges.length);
        if (candidate !== undefined && (entry.get(candidate) ?? Infinity) >= 6) {
          v.edgeId = candidate; v.distance = 0; v.parked = 0;
          v.tripId++; v.tripDistance = 0; v.tripTarget = 1500 + rand() * 4500;
          v.busIndex = v.busRoute != null ? 0 : undefined;
          entry.set(candidate, 0); break;
        }
      }
    }
    // Give waiting approaches first chance at an opening. Otherwise a
    // continuous stream through a short merge can starve one branch.
    const priority=[],ordinary=[];
    for(const pair of groups) {
      if(pair[1].some(v=>v.still>=10))priority.push(pair);
      else ordinary.push(pair);
    }
    const age=pair=>Math.max(...pair[1].map(v=>v.still||0));
    priority.sort((a,b)=>age(b)-age(a));
    for (const [id, group] of priority.concat(ordinary)) {
      const e = edges[id]; group.sort((a,b) => b.distance-a.distance || a.id-b.id);
      let ahead = Infinity, leader;
      for (const v of group) {
        let travelled = 0;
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
            if (v.busRoute == null && v.tripDistance >= v.tripTarget) {
              // Longer overnight stays, with shorter urban dwell times.
              const hour = (8 + seconds / 3600) % 24;
              const night = hour < 6 || hour >= 22;
              const scale = road.zone === 'urban' ? 1 : road.zone === 'suburban' ? 1.5 : 2;
              v.parked = Math.ceil((night ? 300 : 90) * scale * (0.75 + rand() * 0.5));
              break;
            }
            if (road.signal && ((seconds + (road.phase ?? road.id * 7)) % (road.cycle ?? 30) + (road.cycle ?? 30)) % (road.cycle ?? 30) >= (road.cycle ? 18 : 15)) break;
            const route = v.busRoute == null ? undefined : busRoutes[v.busRoute];
            if (route && v.busIndex >= route.edges.length - 1) {
              v.parked = 300;
              break;
            }
            const routeNext = route?.edges[v.busIndex + 1];
            const choices = (outgoing.get(road.to) || []).filter(candidate =>
              !road.blockedWays?.includes(edges[candidate].way) && (routeNext == null || candidate === routeNext));
            let next;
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
                if ((entry.get(candidate) ?? Infinity) >= 6) { next = candidate; break; }
              }
              if (next===undefined&&!travelled) {
                const queue=groups.get(preferred[start]);
                if(queue)blocking.set(v,queue.reduce((a,b)=>a.distance<b.distance?a:b));
              }
            } else {
              for (let i = 0; i < 20; i++) {
                const candidate = Math.floor(rand() * edges.length);
                if ((entry.get(candidate) ?? Infinity) >= 6) { next = candidate; break; }
              }
            }
            if (next === undefined) break;
            if (!choices?.length && route) { v.parked = 300; break; }
            if (!choices?.length) { v.tripId++; v.tripDistance = 0; v.tripTarget = 1500 + rand() * 4500; budget = 0; }
            newEdgeClearance = (entry.get(next) ?? Infinity) - 6;
            v.edgeId = next;
            if (route) v.busIndex++;
            v.distance = 0;
            entry.set(next, 0);
            if (v.type === 'bus' && (route ? route.stops?.includes(v.busIndex) : edges[next].service)) { v.wait = 5; break; }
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
  function near(x,z,radius,limit=64) {
    const result=[];
    for(const v of vehicles){
      if(v.parked>0)continue;
      const e=edges[v.edgeId], t=Math.min(1,v.distance/e.length);
      const px=e.x+(e.endX-e.x)*t, pz=e.z+(e.endZ-e.z)*t;
      if((px-x)**2+(pz-z)**2>radius**2)continue;
      const row={id:v.id,way:e.way,x:px,z:pz,yaw:Math.atan2(e.endX-e.x,e.endZ-e.z),
        speed:v.speed,type:v.type,tripId:v.tripId,edgeId:v.edgeId};
      if(busRoutes[v.busRoute])row.line=busRoutes[v.busRoute].line;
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
    save() { return {version:1,seconds,remainder,random,recoveries,vehicles:vehicles.map(v=>({...v}))}; },
    stats() { return {seconds:seconds+remainder,count:vehicles.length,recoveries,parked:vehicles.filter(v=>v.parked>0).length}; }
  };
}
