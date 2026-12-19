// Relative weekday demand, beginning at midnight local time. This is a
// simulation preset. No live traffic count is inferred from these weights.
const hourly={
  urban:   [.21,.16,.12,.11,.14,.23,.46,.85,1,.86,.74,.71,.76,.75,.72,.8,.92,1,.85,.7,.55,.47,.39,.28],
  suburban:[.14,.10,.08,.07,.10,.22,.52,.9,.95,.67,.6,.59,.64,.62,.63,.74,.81,.94,.78,.58,.44,.34,.25,.18],
  rural:   [.09,.06,.05,.06,.12,.34,.55,.69,.77,.63,.58,.57,.55,.53,.56,.6,.65,.68,.59,.4,.28,.22,.16,.11],
};
export function departureLoad(zone,hour,caution=0){
  const t=(hour%24+24)%24,h=Math.floor(t),f=t-h,row=hourly[zone];
  return (row[h]+(row[(h+1)%24]-row[h])*f*f*(3-2*f))*(1-.25*caution);
}

// The input graph already owns each way once. Count metres instead of
// anchors so denser bridge or city surveys do not create more trips.
export function districtIndex(track){
  const cells=new Map(),P=track.positions;
  const cell=(x,z)=>Math.floor(x/500)*65536+Math.floor(z/500);
  for(const r of track.roads){
    if(r.rank>=8||r.id>=1e10)continue;
    for(let i=r._start;i<r._end;i++){
      const k=4*i;
      const x=P?P[k]:track.samples[i].p.x,z=P?P[k+2]:track.samples[i].p.z;
      const dx=(P?P[k+4]:track.samples[i+1].p.x)-x,dz=(P?P[k+6]:track.samples[i+1].p.z)-z;
      const key=cell(x+dx/2,z+dz/2);
      cells.set(key,(cells.get(key)||0)+Math.hypot(dx,dz)*(r.rank<3?.75:1));
    }
  }
  return ({x,z},rank)=>{
    const density=(cells.get(cell(x,z))||0)+(rank<=3?200:0);
    return density>=3700?'urban':density>=1450?'suburban':'rural';
  };
}

export function trafficDemand(){
  const zones=Object.keys(hourly);
  const stats=Object.fromEntries(zones.map(z=>[z,{requests:0,sent:0,rejected:{},types:{},scheduled:0}]));
  const counts={urban:0,suburban:0,rural:0};
  const origins=[],loads={};
  let classify,peak=0,fullSteps=0,promotions=0;
  function bind(track){
    classify=districtIndex(track);
    origins.length=0;
    for(const z of zones)counts[z]=0;
  }
  function origin(index,s,road){
    const zone=origins[index]=classify(s.p,road.rank);
    counts[zone]++;
    return zone;
  }
  function goal(limit,hour,caution){
    let goal=0,total=0;
    for(const z of zones){
      loads[z]=departureLoad(z,hour,caution);
      goal+=counts[z]*loads[z];total+=counts[z];
    }
    return total?Math.ceil(limit*goal/total):0;
  }
  function result(index,reason,car){
    const s=stats[origins[index]];
    if(!s)return;
    s.requests++;
    if(reason){s.rejected[reason]=(s.rejected[reason]||0)+1;return}
    s.sent++;
    s.types[car.type]=(s.types[car.type]||0)+1;
    if(car.busLine)s.scheduled++;
  }
  function detail(n,added,capacity){
    peak=Math.max(peak,n);
    if(n===capacity)fullSteps++;
    promotions+=added;
  }
  return {bind,origin,goal,result,detail,zone:i=>origins[i],load:i=>loads[origins[i]],
    snapshot:()=>structuredClone({...stats,origins:counts,detail:{peak,fullSteps,promotions}})};
}
