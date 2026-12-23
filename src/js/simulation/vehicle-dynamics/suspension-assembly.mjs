// Mazda Technical Review 42 (2026), pp.103–105, Fig.7. Relative to design
// alignment, ordered -X front, +X front, -X rear, +X rear. Angular units: degrees.
export function roadsterAssembly(finalAdjustment){
  // Fixed example of small residual errors after subassembly tightening and
  // production toe correction. These are NOT Mazda production tolerances.
  // Use the same initial errors for both processes, including in replays.
  const toeMinutes=[1.2,1.2,-.8,-.8];
  const camberMinutes=[3.2,3.2,-4.2,-4.2];
  const casterMinutes=[5.3,-5.3];
  // Final alignment corrects to the nearest 1 arcminute, not a random ±1′.
  const residual=minutes=>(minutes-(finalAdjustment?Math.round(minutes):0))/60;
  return {
    toe:toeMinutes.map(residual),
    camber:camberMinutes.map(residual),
    caster:casterMinutes.map(residual),
    // A small diagonal preload redistributes corner weights without changing
    // axle totals. Balance the roll moments for unequal track widths.
    twist:finalAdjustment?[0,0,0,0]:[.30,-.30,-.30*1495/1505,.30*1495/1505],
    // Front fixture: ~100 N difference at 3° pre-twist. Rear is an estimate.
    newtonsPerDegree:100/3,
    camberToSlip:.10
  };
}

// The linear wheel rate already includes bushing stiffness. Shifting its
// neutral angle adds only the preload (the two Fig.7 curves are parallel).
// Fade it out just before full droop to keep the contact force continuous.
export function bushPreload(assembly,i,compression){
  return assembly.twist[i]*assembly.newtonsPerDegree*Math.min(1,Math.max(0,compression/.005));
}

// Signed lean along the tyre lateral axis. Positive camber leans outwards.
// Positive caster tilts both front wheels into the turn.
export function wheelLean(side,camber,caster,steer){
  return side*camber+(caster?caster*Math.sin(steer):0);
}

// Small-angle equivalent slip. The 0.10 stiffness ratio is an estimate.
export function camberSlip(lean,forward,ratio=.10){
  return ratio*lean*Math.PI/180*Math.min(1,Math.abs(forward)/3);
}

export function alignmentSlip(assembly,i,steer,forward){
  const lean=wheelLean(i%2===0?-1:1,assembly.camber[i],i<2?assembly.caster[i]:0,steer);
  return camberSlip(lean,forward,assembly.camberToSlip);
}
