const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// Estimate normal travel time from mapped limits and typical road speeds.
// These values are for the clock only and never sent to the car.
const usualKmh=[100,95,75,60,50,40,30,20,15];
export function roadSeconds(metres,road,dir,traffic,factor=1){
  const posted=traffic?.limit?.(road.id,dir);
  const rank=road.rank??4;
  const speed=posted>0?posted:(usualKmh[rank]??30);
  const pace=road.roundabout?Math.min(25,speed):speed*(rank<=1?.95:rank<=3?.87:.78);
  return 3.6*metres/(pace*clamp(factor,.15,1.2));
}

// Both the driver and the clock need sub-segment progress through sparse
// samples, duplicate junction nodes and vertically overlapping roads.
export function routeStation(nav,p){
  const {points,cum,ptr}=nav;
  let best=Infinity,at=cum[ptr];
  for(let i=Math.max(0,ptr-3);i<Math.min(ptr+3,points.length-1);i++){
    const a=points[i],b=points[i+1],len=cum[i+1]-cum[i];
    if(len<.01)continue;
    const dx=b.x-a.x,dz=b.z-a.z;
    const f=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(len*len),0,1);
    const d=(p.x-a.x-f*dx)**2+(p.z-a.z-f*dz)**2+((p.y-a.y-f*(b.y-a.y))**2||0);
    if(d<best){best=d;at=cum[i]+f*len}
  }
  return at;
}

function timeProfile(nav,track){
  const {route,cum,turns}=nav,seconds=new Float64Array(route.length);
  const traffic=track.streets?.traffic;
  let turn=0;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],road=track.roads[track.roadOf?.[a]??track.samples[a].road];
    const factor=track.reports?.segments?.get(Math.min(a,b))?.factor;
    seconds[i]=seconds[i-1]+roadSeconds(cum[i]-cum[i-1],road,b>a?1:-1,traffic,factor);
    if(turns[turn]?.k===i)seconds[i]+=turns[turn++].u?9:4;
  }
  return seconds;
}

export function routeTime(nav,track,car,previous){
  const {goal,cum,continuation}=nav;
  const same=previous&&previous.goal.x===goal.x&&previous.goal.z===goal.z&&previous.goal.y===goal.y;
  const pace=same?previous.pace:{metres:0,normal:0,elapsed:0,recentNormal:0,recentTime:0};
  const tail=continuation?.seconds??(continuation?.distance||0)/23;
  let reports=track.reports,profile=timeProfile(nav,track);
  let lastAt=routeStation(nav,car.position),idle=0;
  function timeAt(at){
    let k=nav.ptr;
    while(k>0&&cum[k]>at)k--;
    while(k<cum.length-1&&cum[k+1]<=at)k++;
    if(k===cum.length-1)return profile[k];
    return profile[k]+(profile[k+1]-profile[k])*(at-cum[k])/(cum[k+1]-cum[k]);
  }
  function update(car,dt){
    if(track.reports!==reports){
      reports=track.reports;
      profile=timeProfile(nav,track);
    }
    const at=routeStation(nav,car.position),covered=timeAt(at),ds=at-lastAt;
    // Learn the time spent covering the same stretch at normal pace. This
    // carries a driver's pace from a motorway into town without assuming
    // the remaining streets can be driven at the motorway's average speed.
    idle=ds>.1?0:idle+dt;
    if(dt>0&&ds>=0&&ds<=6+dt*Math.max(35,Math.abs(car.speed||0)*1.5)&&
       (ds>.1||pace.metres>10&&idle<8)){
      const normal=covered-timeAt(lastAt),decay=Math.exp(-dt/25);
      pace.normal+=normal;pace.elapsed+=dt;pace.metres+=ds;
      pace.recentNormal=pace.recentNormal*decay+normal;
      pace.recentTime=pace.recentTime*decay+dt;
    }
    lastAt=at;
    const normal=Math.max(0,profile.at(-1)-covered+tail);
    const average=pace.elapsed/Math.max(.1,pace.normal);
    const recent=pace.recentTime/Math.max(.1,pace.recentNormal);
    const weight=.95*(1-Math.exp(-pace.metres/450));
    const scale=1+weight*(clamp(.4*average+.6*recent,.18,3)-1);
    const metres=Math.max(0,nav.total-at);
    return {metres,normal,seconds:Math.max(metres/(car.spec?.topSpeed||100),normal*scale)};
  }
  return {goal,pace,update};
}
