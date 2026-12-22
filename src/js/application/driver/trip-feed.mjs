// The sampling clock can be changed by the host. Acceptance is ordered by
// simulation seconds instead, so returning to morning cannot revive old data.
export function createTripFeed(base,{open=url=>new Worker(url),timeout=20000,now=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout}={}){
  let worker,closed=false,job,sequence=0,retryAt=0,failures=0;
  const stats={requested:0,accepted:0,failed:0,stale:0,rows:0};
  function closeWorker(){
    if(job)cancel(job.timer);
    job=null;
    worker?.terminate();
    worker=null;
  }
  function fail(id,message){
    if(closed||job?.id!==id)return;
    closeWorker();
    stats.failed++;
    stats.error=String(message).slice(0,120);
    retryAt=now()+Math.min(15000,500*2**Math.min(5,failures++));
  }
  function sample({centres,utc,version,seconds,flow,valid,seed=23}){
    if(closed||job||now()<retryAt||!centres.length||!Number.isFinite(utc))return false;
    const id=++sequence;
    stats.requested++;
    job={id,timer:schedule(()=>fail(id,'timeout'),timeout)};
    try{
      worker??=open(base+'/worker.js');
      worker.onerror=error=>{error.preventDefault?.();fail(id,error.message||'worker')};
      worker.onmessage=({data})=>{
        if(closed||data?.id!==id||job?.id!==id)return;
        if(data.error||!Array.isArray(data.value?.rows))return fail(id,data.error||'rows');
        cancel(job.timer);
        job=null;failures=0;stats.error='';
        if(!valid(version,seconds)){stats.stale++;return}
        const {rows,extensions,counters}=data.value;
        flow.receiveResidents(rows,seconds,extensions);
        Object.assign(stats,{counters,utc,rows:rows.length,accepted:stats.accepted+1});
      };
      worker.postMessage({id,centres,utc:Math.round(utc),seed,extensions:flow.residentRequests()});
    }catch(error){fail(id,error.message)}
    return true;
  }
  return {sample,stats,close(){closed=true;closeWorker()}};
}
