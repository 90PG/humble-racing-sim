// Evaluated in the loaded Japanese world by web-maps.py. Project onto the
// original pack geometry independently of the fitter and its modified levels.
(function auditBridgeCrossings() {
  const { track, japan } = window.__RALLY;
  const { positions: p, roads, samples } = track;
  const source = japan.currentBuilt.map.roads;
  const point = (i, axis, t) => p[4*i+axis] + (p[4*i+4+axis]-p[4*i+axis])*t;
  const threshold = 4.5;
  const pairs = new Map();
  const nearby = [];

  function nearJunction(road, s) {
    return s < 6 || p[4*road._end+3]-s < 6 ||
      road.anchors.some(i => Math.abs(p[4*i+3]-s) < 6);
  }

  function sourceRise(road, x, z) {
    const path = source[road._ri][7];
    let nearest = Infinity, rise;
    for (let k = 4; k < path.length; k += 4) {
      const ax = x-path[k-4], az = z-path[k-3];
      const dx = path[k]-path[k-4], dz = path[k+1]-path[k-3];
      const t = Math.max(0, Math.min(1, (ax*dx+az*dz)/(dx*dx+dz*dz || 1)));
      const d = (ax-dx*t)**2 + (az-dz*t)**2;
      if (d >= nearest) continue;
      nearest = d;
      rise = path[k-2] + t*(path[k+2]-path[k-2]);
    }
    if (!Number.isFinite(rise)) throw Error('Missing road profile '+road.id);
    return rise;
  }

  for (const upper of roads) {
    if (upper.structure !== 1 || upper.rank === 0 || upper.fixedProfile) continue;
    for (let i = upper._start; i < upper._end; i++) {
      const ax = p[4*i], az = p[4*i+2], dx = p[4*i+4]-ax, dz = p[4*i+6]-az;
      const length = Math.hypot(dx, dz);
      if (!length) continue;
      for (const j of citySamplesNear(ax, az, length+track.spatial.maxSpan, nearby)) {
        const lower = roads[samples[j].road];
        if (lower.structure !== 0 || j === lower._end) continue;
        const bx = p[4*j], bz = p[4*j+2], ex = p[4*j+4]-bx, ez = p[4*j+6]-bz;
        const det = dx*ez-dz*ex;
        if (!det || Math.abs(det) < .3*length*Math.hypot(ex, ez)) continue;
        const u = ((bx-ax)*ez-(bz-az)*ex)/det, v = ((bx-ax)*dz-(bz-az)*dx)/det;
        if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        if (nearJunction(upper, point(i,3,u)) || nearJunction(lower, point(j,3,v))) continue;
        const x = ax+dx*u, z = az+dz*u;
        const input = sourceRise(upper,x,z)-sourceRise(lower,x,z);
        if (input < threshold) continue;
        const gap = point(i,1,u)-point(j,1,v);
        if (!Number.isFinite(gap)) throw Error('Invalid crossing '+upper.id+' / '+lower.id);
        const key = upper.id+'/'+lower.id;
        if (pairs.has(key) && pairs.get(key).gap <= gap) continue;
        pairs.set(key, {upper:upper.id, lower:lower.id, x, z, input, gap});
      }
    }
  }
  const tight = [...pairs.values()].filter(row => row.gap < threshold).sort((a,b) => a.gap-b.gap);
  return {checked:pairs.size, below:tight.length, worst:tight.slice(0,5)};
})();
