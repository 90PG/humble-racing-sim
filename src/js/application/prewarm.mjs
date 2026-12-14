import {calibrationRequest,calibrationSteps} from '../simulation/driver-ai/calibrate.mjs';
import {WorkerPool} from '../infrastructure/worker-pool.mjs';

function yieldToBrowser(){
  if(globalThis.scheduler?.yield)return globalThis.scheduler.yield();
  return new Promise(resolve=>setTimeout(resolve,0));
}

export async function measureInSlices(payload,current,yieldTask=yieldToBrowser){
  const steps=calibrationSteps(payload);
  while(current()){
    const deadline=performance.now()+8;
    do{
      const result=steps.next();
      if(result.done)return result.value;
    }while(performance.now()<deadline);
    await yieldTask();
  }
  return [];
}

export function createPrewarmer(game,source,threads=2){
  const pool=source?new WorkerPool(source,Math.max(1,Math.min(3,threads-1))):null;
  const active=new Map();
  const sim=game.simulation;
  let localQueue=Promise.resolve();
  let generation=0;

  async function measure(payload,current){
    if(pool){
      try{return (await pool.run(payload)).entries}
      catch(error){
        if(error.message==='cancelled')return [];
        console.warn('使用本地物理标定',error);
      }
    }
    // One shared CPU budget for the whole grid. Each job has an isolated
    // simulation, so yielding never changes the live weather or controls.
    const task=localQueue.then(()=>measureInSlices(payload,current));
    localQueue=task.catch(()=>{});
    return task;
  }

  async function warm(ids,progress){
    const track=game.track;
    if(!track||track.roam)return true;
    const epoch=generation;
    const surfaces=game.withDryParams(()=>sim.calibrationSurfaces());
    const required=[...new Set(ids)].filter(id=>sim.CAR_SPECS[id]);
    let count=0;
    const ready=await Promise.all(required.map(async id=>{
      const prefix=()=>sim.calibrationKey(sim.CAR_SPECS[id])+surfaces[0]+'|';
      const key=prefix();
      const current=()=>generation===epoch&&game.track===track&&prefix()===key;
      if(surfaces.some(sf=>!sim.planCaps.cache.has(key+sf))){
        const token=key+surfaces.join('|');
        let job=active.get(token);
        if(!job||job.track!==track){
          const request=calibrationRequest(sim,game.stageDef,game.settings,id,surfaces);
          const payload=typeof structuredClone==='function'?structuredClone(request):JSON.parse(JSON.stringify(request));
          const task=measure(payload,current).then(entries=>{
            if(!current())return;
            for(const [k,value] of entries)if(k.startsWith(key))sim.rememberCalibration(k,value);
          }).finally(()=>{
            if(active.get(token)===job)active.delete(token);
          });
          job={track,task};
          active.set(token,job);
        }
        await job.task;
      }
      if(!current())return false;
      progress?.(++count,required.length);
      return true;
    }));
    return generation===epoch&&track===game.track&&ready.every(Boolean);
  }

  function close(){
    generation++;
    active.clear();
    pool?.close();
  }
  return {warm,pool,close};
}
