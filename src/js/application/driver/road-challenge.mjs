// Room-local timing state for a preset road challenge. Cars and social traffic
// are owned by the road world and never enter this result table.
export function createRoadChallenge({duration=600}={}){
  let phase='idle',round=0,id='',elapsed=0,finishReason='';
  const participants=new Map(),waiting=new Set(),results=[];
  function finish(reason){
    if(phase!=='active')return false;
    phase='finished';finishReason=reason;
    return true;
  }
  return {
    start({round:nextRound,id:nextId='harbour-sprint',participants:ids=[],ai=1}={}){
      if(phase==='active'||!Array.isArray(ids)||ids.length>4||
        !Number.isInteger(ai)||ai<0||ai>1)return false;
      const humans=[...new Set(ids.map(value=>String(value)))];
      if(humans.some(value=>!value||value.length>32)||humans.length!==ids.length)return false;
      round=nextRound??round+1;id=String(nextId);elapsed=0;finishReason='';
      participants.clear();waiting.clear();results.length=0;
      for(const value of humans)participants.set(value,{id:value,ai:false,startedAt:null,done:false,time:null});
      for(let i=0;i<ai;i++){
        const key=`ai-${i+1}`;
        participants.set(key,{id:key,ai:true,startedAt:0,done:false,time:null});
      }
      phase='active';
      return true;
    },
    join(value){
      const key=String(value);
      if(phase!=='active')return false;
      if(participants.has(key))return 'active';
      waiting.add(key);
      return 'next';
    },
    startParticipant(value){
      const p=participants.get(String(value));
      if(!p||p.startedAt!=null||p.done||phase!=='active')return false;
      p.startedAt=elapsed;
      return true;
    },
    tick(dt){
      if(phase!=='active')return;
      elapsed=Math.max(0,elapsed+Math.max(0,dt));
      if(elapsed>=duration)finish('timeout');
    },
    finishParticipant(value){
      const p=participants.get(String(value));
      if(!p||p.done||p.startedAt==null||phase!=='active')return false;
      p.done=true;p.time=Math.max(0,elapsed-p.startedAt);
      results.push({id:p.id,ai:p.ai,time:p.time});
      if([...participants.values()].every(row=>row.done))finish('all-finished');
      return true;
    },
    finish(reason='host'){return finish(reason)},
    restore(snapshot){
      if(!snapshot||!['idle','active','finished'].includes(snapshot.phase)||
        !Number.isSafeInteger(snapshot.round)||!Array.isArray(snapshot.participants)||
        !Array.isArray(snapshot.waiting)||!Array.isArray(snapshot.results))return false;
      phase=snapshot.phase;round=snapshot.round;id=String(snapshot.id||'');
      elapsed=Math.max(0,Number(snapshot.elapsed)||0);
      finishReason=String(snapshot.finishReason||'');
      participants.clear();waiting.clear();results.length=0;
      for(const row of snapshot.participants){
        if(!row||row.id==null||participants.has(String(row.id)))return false;
        participants.set(String(row.id),{id:String(row.id),ai:row.ai===true,
          startedAt:row.startedAt==null?null:Math.max(0,Number(row.startedAt)||0),
          done:row.done===true,time:row.time==null?null:Math.max(0,Number(row.time)||0)});
      }
      for(const row of snapshot.waiting)waiting.add(String(row));
      for(const row of snapshot.results){
        if(!row||row.id==null||!Number.isFinite(row.time))return false;
        results.push({id:String(row.id),ai:row.ai===true,time:Math.max(0,row.time)});
      }
      return true;
    },
    state(){
      return {phase,round,id,elapsed,finishReason,
        participants:[...participants.values()].map(p=>({...p})),
        waiting:[...waiting],results:[...results]};
    }
  };
}
