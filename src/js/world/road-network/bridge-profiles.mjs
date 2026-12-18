// Road positions store pavement height in metres, levels store the rise above
// terrain in centimetres. Both arrays must be final before creating citySamples.
const BRIDGE_MARGIN = .5;
const GRADE = .05;
const MIN_SEPARATION_CM = 450;
const TARGET_SEPARATION = 6.3;

// Keep space for an independent road beneath the span. A layer tag alone
// cannot identify a lower street. Require a transverse centerline crossing,
// away from junctions, and enough separation in the input profile.
function preserveOverpasses(P, levels, roadOf, roads, targets, nearby) {
  const awayFromJoin = (rd, d) => d >= 6 && P[rd._end*4+3]-d >= 6 &&
    !rd.anchors.some(k => Math.abs(P[4*k+3]-d) < 6);
  const at = (i, axis, t) => P[4*i+axis]*(1-t)+P[4*i+4+axis]*t;
  const rise = (i, t) => levels[i]*(1-t)+levels[i+1]*t;
  const candidates = [];
  for (const rd of roads) {
    if (rd.structure !== 1 || rd.rank === 0 || rd.gRef == null || rd.fixedProfile) continue;
    for (let i = rd._start; i < rd._end; i++) {
      if (!targets.has(i) && !targets.has(i+1)) continue;
      const a = 4*i, dx = P[a+4]-P[a], dz = P[a+6]-P[a+2];
      if (!dx && !dz) continue;
      nearby(i, candidates);
      for (const j of candidates) {
        const other = roads[roadOf[j]];
        if (other.structure !== 0 || j === other._end || other.openApproach) continue;
        const b = 4*j, ex = P[b+4]-P[b], ez = P[b+6]-P[b+2];
        const det = dx*ez-dz*ex;
        if (!det || det*det < .09*(dx*dx+dz*dz)*(ex*ex+ez*ez)) continue;
        const x = P[b]-P[a], z = P[b+2]-P[a+2];
        const u = (x*ez-z*ex)/det, v = (x*dz-z*dx)/det;
        if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        if (!awayFromJoin(rd, at(i,3,u)) || !awayFromJoin(other, at(j,3,v))) continue;
        if (Math.round(rise(i,u)-rise(j,v)) < MIN_SEPARATION_CM) continue;
        // The importer's 6.3 m separation includes the slab. Retain a smaller
        // source gap as-is and let the grade solver carry it onto the approaches.
        const excess = Math.max(0, at(i,1,u)-at(j,1,v)-TARGET_SEPARATION);
        for (const k of [i,i+1]) {
          if (targets.has(k)) targets.set(k, Math.max(targets.get(k), P[4*k+1]-excess));
        }
      }
    }
  }
}

export function fitBridgeApproaches(positions, levels, roadOf, roads, junctionBySample, nearby, lift=.16) {
  const height = i => positions[4*i+1];
  const road = i => roads[roadOf[i]];
  const targets = new Map();

  // The importer extended each estimated bridge rise along adjoining roads.
  // Lowering only the tagged way leaves that same rise at the other end of
  // a shared node. Start with the deck cap while retaining the original profile.
  for (const rd of roads) {
    if (rd.gRef == null || rd.fixedProfile || rd.structure !== 1 || rd.rank === 0) continue;
    const cap = rd.gRef + BRIDGE_MARGIN + lift;
    for (let i = rd._start; i <= rd._end; i++) {
      if (height(i) > cap) targets.set(i, cap);
    }
  }

  if (!targets.size) return;
  if (nearby) preserveOverpasses(positions, levels, roadOf, roads, targets, nearby);

  function neighbors(i, visit) {
    const rd = road(i);
    if (i > rd._start) visit(i, i-1, positions[4*i+3]-positions[4*i-1]);
    if (i < rd._end) visit(i, i+1, positions[4*i+7]-positions[4*i+3]);
    const group = junctionBySample.get(i);
    if (group) for (const j of group) if (j !== i) visit(i, j, 0);
  }

  // Follow only the descending part of a positive approach, including branches
  // and short ways between intersections. Other rises supply boundary heights.
  function includeApproach(i, j) {
    if (targets.has(j) || levels[j] <= 0 || levels[j] > levels[i]) return;
    const rd = road(j);
    if (rd.structure !== 0 || rd.rank === 0 || rd.fixedProfile || rd.openApproach) return;
    targets.set(j, height(j)-levels[j]*.01);
  }
  // Map iteration includes entries appended during the traversal.
  for (const i of targets.keys()) neighbors(i, includeApproach);

  // Relax upwards from the deck and all unchanged boundaries. Zero-length
  // connections share one height. Never lift a road above its original grade.
  const queue = Array.from(targets.keys());
  function relax(i, j, run) {
    const value = Math.min(height(i), (targets.get(j) ?? height(j))-GRADE*run);
    if (value > targets.get(i)) {
      targets.set(i, value);
      queue.push(i);
    }
  }
  function propagate(i, j, run) {
    if (targets.has(j)) relax(j, i, run);
  }
  for (const i of targets.keys()) neighbors(i, relax);
  for (let k = 0; k < queue.length; k++) neighbors(queue[k], propagate);

  for (const [i, y] of targets) {
    const before = height(i);
    positions[4*i+1] = y;
    levels[i] += Math.round((height(i)-before)*100);
  }
}
