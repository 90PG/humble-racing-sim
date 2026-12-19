// The room owns these records. Spatial windows and visibility never release
// one. A late end event is keyed by the original trip, not the licence plate.
export function trafficProfiles(capacity=10000){
  if(!Number.isSafeInteger(capacity)||capacity<1)throw RangeError('Invalid profile capacity');
  const trips=new Map(),idle=new Set(),available=new Map();
  let serial=0;
  function removeIdle(p){
    idle.delete(p);
    const q=available.get(p.key);
    q.delete(p);
    if(!q.size)available.delete(p.key);
  }
  function start(trip,car,purpose){
    if(!trip||trips.has(trip))return null;
    const key=purpose+'/'+car.type;
    let p=available.get(key)?.values().next().value;
    if(p)removeIdle(p);
    else{
      if(trips.size===capacity)return null;
      if(trips.size+idle.size===capacity)removeIdle(idle.values().next().value);
      const id=++serial;
      p={id,key,purpose,plate:'W'+id.toString(36).toUpperCase().padStart(5,'0'),type:car.type,
        style:car.style,preference:car.preference,basePace:car.basePace,events:[]};
    }
    trips.set(trip,p);
    return p;
  }
  function record(trip,{type,tick,reason,way}){
    const p=trips.get(trip);
    if(!p)return;
    p.events.push({type,tick,reason,way});
    if(p.events.length>5)p.events.shift();
  }
  function finish(trip){
    const p=trips.get(trip);
    if(!p)return false;
    trips.delete(trip);
    idle.add(p);
    if(!available.has(p.key))available.set(p.key,new Set());
    available.get(p.key).add(p);
    return true;
  }
  return {start,record,finish,get:trip=>trips.get(trip),get size(){return trips.size+idle.size},get active(){return trips.size}};
}
