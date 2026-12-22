import {dataSources,readWeather} from '../../infrastructure/live-environment.mjs';

const interval=600000;
export async function fetchRoadWeather({lon,lat},now,signal){
  const url=dataSources(+lon.toFixed(2),+lat.toFixed(2)).weather;
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal});
  if(!response.ok)throw Error('Weather unavailable');
  return readWeather(await response.json(),now);
}
function conditions(obs){
  const {cloud:overcast,rain,temp,visibility,windX,windZ,snow=false,snowFraction=0}=obs;
  return {overcast,rain,temp,visibility,windX,windZ,snow,snowFraction,cover:snowFraction*rain,
    wet:Math.min(1,rain*1.6),shade:(1-.52*rain)*(1-.16*overcast*(1-rain))};
}

// Each host round owns a single sampler. The wall clock controls network
// refresh. The simulation clock controls random weather and interpolation.
export function roadWeather({anchor,seed,publish,request=fetchRoadWeather}){
  const site=Object.freeze({lat:anchor?.lat,lon:anchor?.lon});
  let revision=0,closed=false,controller,mode,next=0,last,nextChange=0,fallback=false;
  let cloud=.5;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function simulated(tick,now,reason){
    cloud=cloud*.4+random()*.6;
    nextChange=tick+10800;
    const rain=Math.max(0,cloud-.5)*1.7;
    publish({source:reason?'fallback':'dynamic',reason,updated:now,observationAt:last?.value.time,
      weather:conditions({cloud,rain,temp:17-cloud*5,visibility:30000-26000*rain,
        windX:random()*12-6,windZ:random()*12-6})});
  }
  function cancel(){
    revision++;
    controller?.abort();
    controller=null;
  }
  function update(value,tick,now){
    if(closed)return;
    if(value!==mode){
      cancel();
      mode=value;
      next=nextChange=0;
      fallback=false;
    }
    if(mode==='auto'){
      if(tick>=nextChange)simulated(tick,now);
      return;
    }
    if(mode!=='live')return;
    if(!Number.isFinite(site.lon+site.lat)){
      if(tick>=nextChange)simulated(tick,now,'location');
      return;
    }
    const expired=last&&(now<last.at||now-last.at>=interval*2);
    if(expired&&!fallback){
      simulated(tick,now,'expired');
      fallback=true;
    }else if(fallback&&tick>=nextChange)simulated(tick,now,last?'expired':'offline');
    if(controller||now<next)return;
    const token=++revision;
    const current=controller=new AbortController();
    const timeout=setTimeout(()=>current.abort(),10000);
    next=now+interval;
    return Promise.resolve().then(()=>request(site,now,current.signal)).then(observation=>{
      if(token!==revision)return;
      if(!observation||last&&observation.time<last.value.time)throw Error('Stale observation');
      last={at:now,value:observation};
      fallback=false;
      publish({source:'live',observationAt:observation.time,updated:now,weather:conditions(observation)});
    }).catch(()=>{
      if(token!==revision)return;
      if(last&&!expired)publish({source:'cached',observationAt:last.value.time,updated:last.at,
        reason:'offline',weather:conditions(last.value)});
      else if(!fallback){fallback=true;simulated(tick,now,last?'expired':'offline')}
    }).finally(()=>{
      clearTimeout(timeout);
      if(token===revision)controller=null;
    });
  }
  // The receiver can have a different system clock. Only observation age
  // and time until refresh cross the wire. Never transfer an in-flight request.
  function save(now){
    if(mode!=='auto'&&mode!=='live')return;
    const age=last?Math.min(2*interval,Math.max(0,now-last.at)):0;
    return {mode,seed:seed>>>0,cloud,nextChange,fallback,
      retryIn:controller?0:Math.max(0,Math.min(interval,next-now)),
      last:last?{age,value:last.value}:undefined};
  }
  function restore(data,tick,now){
    if(closed||mode!==undefined||!data||!['auto','live'].includes(data.mode)||
      !Number.isSafeInteger(data.seed)||data.seed<0||data.seed>0xffffffff||
      !Number.isFinite(data.cloud)||data.cloud<0||data.cloud>1||
      !Number.isSafeInteger(data.nextChange)||data.nextChange<0||data.nextChange>tick+10800||
      !Number.isFinite(data.retryIn)||data.retryIn<0||data.retryIn>interval)return false;
    if(data.last){
      const {age,value}=data.last;
      const keys=['time','rain','temp','cloud','visibility','windX','windZ'];
      if(!Number.isFinite(age)||age<0||age>interval*2||
          !keys.every(key=>Number.isFinite(value?.[key])))return false;
      const observation=Object.fromEntries(keys.map(key=>[key,value[key]]));
      observation.snow=value.snow===true;
      observation.snowFraction=Number.isFinite(value.snowFraction)?value.snowFraction:0;
      last={at:now-age,value:observation};
    }
    mode=data.mode;seed=data.seed;cloud=data.cloud;fallback=data.fallback===true;
    nextChange=data.nextChange;next=now+data.retryIn;
    return true;
  }
  return {update,save,restore,close(){closed=true;cancel()}};
}
