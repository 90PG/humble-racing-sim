// Bounded incident re-estimation. One live incident can only enqueue a trip once
// until its cooldown expires, which keeps repeated feed updates from starving
// ordinary traffic work.
export function createTrafficReestimateQueue({cooldown=2,max=256}={}){
  const pending=new Map(),last=new Map();
  return {
    enqueue(id,job,now=0){
      if(id==null||typeof job!=='function'||pending.has(id))return false;
      if(now-(last.get(id)??-Infinity)<cooldown)return false;
      if(pending.size>=max)return false;
      pending.set(id,{job,queuedAt:now}); return true;
    },
    drain({jobs=4,budget=2048,now=0}={}){
      const out=[];
      const allowance={remaining:budget};
      let attempted=0;
      for(const [id,item] of pending){
        if(attempted>=jobs||allowance.remaining<=0)break;
        attempted++;
        const result=item.job(allowance);
        if(result?.pending)continue;
        pending.delete(id); last.set(id,now);
        out.push({id,route:result?.route??null,...(result?.reason?{reason:result.reason}:{})});
      }
      return out;
    },
    get size(){return pending.size},
    clear(){pending.clear()}
  };
}
