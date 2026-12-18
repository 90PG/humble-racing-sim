// The player's cost is elapsed time. Keep the A* lower bound admissible by
// expressing time in metres at the maximum possible speed, including turns.
export function roadPace(width,rank,top){
  // Clearance and intersection density determine the usable sight distance.
  const sight=rank<=2?420:rank===3?280:rank===4?210:rank<=6?155:72;
  return Math.min(top,Math.sqrt(2*5.6*sight),Math.max(8,(width-1.9)*7.6+8));
}

export function playerRoadCost(track,spec,traffic){
  const P=track.positions,top=Math.min(70,spec?.topSpeed||60);
  const half=(spec?.tw||1.6)*.5+.15;
  function segment(road,i,j){
    const start=Math.min(i,j)*4,end=Math.max(i,j)*4;
    const width=road.w||6;
    if(width<half*2+.15)return Infinity;
    let cruise=roadPace(width,road.rank,top);
    // Meeting traffic on a single lane can leave no escape. With traffic off
    // a signed direction has no effect on either time or reachability.
    const opposing=traffic&&traffic!=='off'&&road.oneway&&j<i;
    const narrow=road.roundabout||width<5.6||width<2*half+2.6;
    // All lanes on a one-way approach can be occupied at once. Budget
    // for a queue even on wide roads, while leaving the segment routable.
    const load=traffic==='busy'?1:traffic==='light'?.25:.6;
    if(opposing)cruise/=1+load*(narrow?4:2.5);
    let time=opposing?load*(narrow?12:6):0;
    let px=0,pz=0,prev=0;
    for(let k=start;k<end;k+=4){
      const report=traffic==='live'?track.reports?.segments.get(k/4):null;
      if(report?.closed)return Infinity;
      const dx=P[k+4]-P[k],dz=P[k+6]-P[k+2],ds=P[k+7]-P[k+3];
      if(ds<.01)continue;
      const grade=Math.abs(P[k+5]-P[k+1])/ds;
      let v=cruise/(1+Math.min(.9,grade*2.4));
      if(prev){
        const bend=Math.abs(Math.atan2(dx*pz-dz*px,px*dx+pz*dz));
        if(bend>.012)v=Math.min(v,Math.sqrt(3*(prev+ds)/bend));
      }
      time+=ds/(v*(report?.factor??1));
      prev=ds;px=dx;pz=dz;
    }
    return time*top;
  }
  // Only shared nodes can transfer between ways. A projected crossing with
  // an incompatible elevation must never turn into a shortcut.
  function crossing(i,j,a,b){
    const x=i*4,y=j*4;
    const gap=Math.hypot(P[x]-P[y],P[x+2]-P[y+2]);
    if(Math.abs(P[x+1]-P[y+1])>1.3)return Infinity;
    if(gap>4&&track.samples?.[i].section?.parent!==j&&track.samples?.[j].section?.parent!==i)return Infinity;
    const u=Math.max(a._start,i-1)*4,v=Math.min(a._end,i+1)*4;
    const r=Math.max(b._start,j-1)*4,s=Math.min(b._end,j+1)*4;
    const dx=P[v]-P[u],dz=P[v+2]-P[u+2],ex=P[s]-P[r],ez=P[s+2]-P[r+2];
    const angle=Math.atan2(Math.abs(dx*ez-dz*ex),Math.abs(dx*ex+dz*ez));
    return gap+top*1.65*angle*angle;
  }
  return {segment,crossing};
}
