// All times are simulated local seconds, with day zero starting at 08:00.
// Every decision needed after a restart is on the vehicle, never on an observer.
const day=86400, epoch=8*3600;
export function residentSchedule(graph) {
  const duties=[];
  function add(routes,slots,type) {
    if(!slots.length)return;
    const list=slots.slice().sort((a,b)=>a.time-b.time);
    duties.push({routes,slots:list,type});
  }
  for(const [purpose,routes] of [['bus',graph.busRoutes],['freight',graph.freightRoutes]]){
    for(const path of routes??[]){
      if(!path.departures?.length)continue;
      const route={...path,purpose};
      // Interleave vehicles, without letting a delayed bus start a second trip.
      const pool=purpose==='bus'?4:2;
      for(let i=0;i<pool;i++)add([route],path.departures.filter((_,j)=>j%pool===i)
        .map(time=>({time,leg:0})),purpose==='bus'?'bus':path.type);
    }
  }
  // Several independent households may use the same pair of road anchors.
  const waves=graph.commuteWaves??1;
  for(let i=0;i<waves;i++)for(const pair of graph.commutes??[]){
    const offset=(i%2?-1:1)*Math.ceil(i/2)*397;
    add([{edges:pair.out,purpose:'work'},{edges:pair.back,purpose:'home'}],
      [{time:pair.depart+offset,leg:0},{time:pair.returnAt-offset,leg:1}]);
  }
  if(!duties.length)return;
  function park(v,duty,now){
    const today=Math.floor(now/day)*day;
    const slot=duty.slots.find(s=>today+s.time>=now);
    const next=slot??duty.slots[0];
    v.departAt=today+next.time+(slot?0:day);
    v.leg=next.leg;
    v.busIndex=0;
    v.wait=0;
    v.parked=2;
    v.still=0;
  }
  function route(v){return v?.duty?duties[v.duty-1]?.routes[v.leg]:undefined}
  return {
    route,
    initialize(vehicles){
      for(const v of vehicles){
        const duty=duties[v.id];
        if(v.type==='bus')v.type='fit08';
        if(!duty)continue;
        if(duty.type)v.type=duty.type;
        v.duty=v.id+1;
        park(v,duty,epoch);
      }
    },
    tick(vehicles,seconds){
      const now=epoch+seconds;
      for(const v of vehicles){
        if(!v.duty||!v.parked)continue;
        if(now-v.departAt>180){
          v.missed=(v.missed??0)+1;
          park(v,duties[v.duty-1],now);
        }
        if(now>=v.departAt)v.parked=1;
      }
    },
    arrive(v,seconds){
      const duty=duties[v.duty-1];
      // Record service slots lost to a trip which overran its next departure.
      for(let start=Math.floor(v.departAt/day)*day;start<=epoch+seconds;start+=day)
        for(const slot of duty.slots)if(start+slot.time>v.departAt&&start+slot.time<=epoch+seconds)
          v.missed=(v.missed??0)+1;
      v.completed=(v.completed??0)+1;
      park(v,duties[v.duty-1],epoch+seconds+1);
    },
    describe(id,leg){return duties[id]?.routes[leg]},
    type(id){return duties[id]?.type},
    size:duties.length
  };
}
