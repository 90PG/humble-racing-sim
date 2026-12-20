// Bounded incident re-estimation. One live incident can only enqueue a trip once
// until its cooldown expires, which keeps repeated feed updates from starving
// ordinary traffic work.
export function createTrafficReestimateQueue({cooldown=1.5,max=256}={}){
  const pending=new Map(),last=new Map();
  return {
    enqueue(id,job,now=0){
      if(id==null||typeof job!=='function'||pending.has(id))return false;
      if(now-(last.get(id)??-Infinity)<cooldown)return false;
      if(pending.size>=max)return false;
      pending.set(id,{job,queuedAt:now}); return true;
    },
    drain(budget=4,now=0){
      const out=[];
      for(const [id,item] of pending){
        if(out.length>=budget)break;
        pending.delete(id); last.set(id,now);
        const result=item.job();
        if(result&&result.route)out.push({id,...result});
        else out.push({id,route:null,reason:result?.reason||'no-route'});
      }
      return out;
    },
    get size(){return pending.size},
    clear(){pending.clear()}
  };
}
