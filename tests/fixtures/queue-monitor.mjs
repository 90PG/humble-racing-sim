// Use the host clock and the world positions from the first stopped cycle.
// A different reason for waiting is not evidence that a lane has cleared.
// This function is also evaluated directly on the host page by Playwright.
export function observeQueues(target=window){
  const holds=new Map();
  let peak={seconds:0},longest={seconds:0},unobserved=null;
  target.observeQueue=(tick,cars)=>{
    const byId=new Map(cars.map(c=>[c.id,c]));
    const chains=new Set(),samples=[];
    for(const car of cars){
      if(car.still>=2&&car.still>longest.seconds){
        const queue=[];
        let link=car;
        while(link&&!queue.some(q=>q.id===link.id)){
          queue.push({id:link.id,road:link.edge?.road?.label,reason:link.reason,leader:link.leaderId});
          link=byId.get(link.leaderId);
        }
        longest={id:car.id,tick,seconds:car.still,reason:car.reason,leader:car.leaderId,queue};
      }
      if(chains.has(car.id))continue;
      const chain=[];
      let c=car;
      while(c&&c.still>=2&&!chains.has(c.id)){
        chains.add(c.id);chain.push(c);c=byId.get(c.leaderId);
      }
      if(!c||!chain.includes(c))continue;
      const members=chain.slice(chain.indexOf(c)).sort((a,b)=>a.id-b.id);
      const key=members.map(b=>b.id).join('/');
      if(!holds.has(key))holds.set(key,{tick,last:tick,members:members.map(b=>({id:b.id,trip:b.tripId,x:b.x,z:b.z}))});
    }
    for(const [key,h] of holds){
      let missing=false;
      const moved=h.members.some(p=>{
        const c=byId.get(p.id);
        if(!c||c.tripId!==p.trip){missing=true;return false}
        return Math.hypot(c.x-p.x,c.z-p.z)>1;
      });
      // Rebinding can change the route station without moving the car.
      // Losing sight of it only provides a lower bound on the wait.
      if(moved||missing){
        if(!moved&&(!unobserved||h.last-h.tick>unobserved.seconds*60))
          unobserved={ids:h.members.map(b=>b.id),tick:h.last,seconds:(h.last-h.tick)/60};
        holds.delete(key);
        continue;
      }
      h.last=tick;
      const seconds=(tick-h.tick)/60,ids=h.members.map(b=>b.id);
      if(seconds>peak.seconds)peak={ids,tick,seconds};
      if(seconds===5||seconds===60)samples.push({key,age:seconds,ids});
    }
    return {peak,longest,samples,unobserved};
  };
}
