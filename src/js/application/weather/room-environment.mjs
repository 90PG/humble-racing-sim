import {localHour,skyPosition,solarDay} from '../../infrastructure/astronomy.mjs';

// The relay pins the calendar date. Convert a civil hour to UTC twice in case
// the offset differs before and after the local daylight-saving transition.
export function civilTime(epoch,hour,zone){
  let ms=epoch+(hour-localHour(epoch,zone))*3600000;
  let error=hour-localHour(ms,zone);
  if(error>12)error-=24;
  if(error<-12)error+=24;
  return Math.round(ms+error*3600000);
}
export function fixedEnvironment(config,epoch,{lat,lon,zone},version){
  // "custom" is an exact instant the host chose: its own date sets sunrise and sunset.
  const stamp=config.time==='custom'?config.timeAt:epoch;
  const events=solarDay(stamp,lat,lon,zone);
  const preset={day:12,morning:8,night:0,late:22,cycle:12,live:localHour(epoch,zone)}[config.time];
  const utc=config.time==='custom'?config.timeAt:preset!==undefined?civilTime(epoch,preset,zone):
    Math.round(config.time==='dawn'?events.riseMs+1200000:events.setMs-1200000);
  const hour=localHour(utc,zone),rain=config.weather==='rain'?.5:0;
  const wet=rain?.8:config.weather==='wet'?.55:0;
  const overcast=rain||config.weather==='cloudy'?1:config.weather==='wet'?.36:0;
  const temp=Number((15+4*Math.cos((hour-14)*Math.PI/12)-overcast*2).toFixed(2));
  const sky={...skyPosition(utc,lat,lon),hour,rise:events.rise,set:events.set};
  return {version,epoch,utc,zone,lat,lon,hour,sky,source:config.weather==='live'?'pending':config.weather==='auto'?'dynamic':'preset',time:config.time,mode:config.weather,
    rain,wet,overcast,temp,visibility:rain?6500:overcast?18000:100000,windX:0,windZ:0,cover:0,
    snow:false,snowFraction:0,shade:(1-.52*rain)*(1-.16*overcast*(1-rain))};
}
export function applyRoomConditions(weather,env){
  for(const key of ['rain','wet','temp','windX','windZ','overcast','visibility','cover','shade','lat','lon','snow','snowFraction'])
    weather[key]=env[key];
  weather.rainT=env.rain;
  weather.liveWeight=env.source==='live'||env.source==='cached'?1:0;
  weather.observation=weather.liveWeight?env:null;
  weather.forecast=env.source||'room';
  weather.environmentVersion=env.version;
}

const clamp01=v=>Math.min(1,Math.max(0,v));
const mix=(a,b,f)=>a+(b-a)*f;
const rate=time=>time==='cycle'?72:1;
const variable=time=>time==='cycle'||time==='live';
const physical=['rain','overcast','temp','visibility','windX','windZ','cover','snowFraction','shade'];
// One immutable description suffices for a late join. Evaluate by room tick,
// never by the number of rendered frames or a guest's local clock.
function climateAt(segment,tick){
  const {from,to,start,serviceHour,serviceEpoch,traffic}=segment;
  const seconds=Math.max(0,tick-start)/60;
  const weatherSeconds=Math.max(0,tick-(segment.weatherStart??start))/60;
  const timeSeconds=Math.max(0,tick-(segment.timeStart??start))/60;
  const f=clamp01(weatherSeconds/30),smooth=f*f*(3-2*f);
  const out={...to,traffic,tick,serviceEpoch,serviceHour:serviceHour+seconds*rate(to.time)/3600};
  // A fixed sun does not freeze departures. The service calendar advances
  // from its own anchor, unaffected by visual blends and weather-only edits.
  out.serviceUtc=to.utc+Math.round(timeSeconds*1000*rate(to.time));
  if(f<1)for(const key of physical)out[key]=mix(from[key],to[key],smooth);
  const drying=to.wet<from.wet;
  const wetPhase=drying?clamp01((weatherSeconds-12)/125):clamp01(weatherSeconds/48);
  out.wet=mix(from.wet,to.wet,wetPhase*wetPhase*(3-2*wetPhase));
  // An instant the host pinned lands directly: the room should not watch
  // the sun drift there for half a minute. Presets keep their sweep.
  if(variable(to.time)||to.time!=='custom'&&from.utc!==to.utc&&timeSeconds<30){
    const target=to.utc+(variable(to.time)?timeSeconds*1000*rate(to.time):0);
    const progress=clamp01(timeSeconds/30);
    out.utc=Math.round(mix(from.utc,target,progress*progress*(3-2*progress)));
    out.hour=localHour(out.utc,to.zone);
    out.sky={...skyPosition(out.utc,to.lat,to.lon),hour:out.hour,rise:to.sky.rise,set:to.sky.set};
  }
  return out;
}
export function roadClimate(initial,config){
  let active={from:initial,to:initial,start:0,serviceHour:initial.hour,
    serviceEpoch:initial.version,traffic:config.traffic};
  let pending;
  const state={
    sample(tick){
      if(pending&&tick>=pending.start){active=pending;pending=null}
      return climateAt(active,tick);
    },
    observe(tick,{weather,source,reason,updated,observationAt}){
      if(pending||tick<active.start||!['auto','live'].includes(active.to.mode))return false;
      const from=climateAt(active,tick);
      // Retain the time and service origins through a weather-only change.
      from.utc=active.from.utc;
      const to={...active.to,...weather,source,reason,updated,observationAt};
      active={...active,from,to,weatherStart:tick};
      return true;
    },
    schedule({start,version,config,observation}){
      if(!Number.isSafeInteger(start)||start<active.start||!Number.isSafeInteger(version)||
        version<=(pending||active).to.version)return false;
      // An edit during the warning period supersedes the pending target.
      const from=climateAt(active,start);
      // Another pinned instant is a time change too, whatever the preset name says.
      const changed=from.time!==config.time||config.time==='custom'&&from.utc!==config.timeAt;
      const to=fixedEnvironment(config,from.epoch,from,version);
      const sameWeather=from.mode===config.weather&&!observation;
      if(sameWeather){
        for(const key of ['source','updated','reason','observationAt','snow'])to[key]=active.to[key];
        for(const key of [...physical,'wet']){
          from[key]=active.from[key];
          if(!changed||key!=='temp')to[key]=active.to[key];
        }
      }
      if(!changed){
        from.utc=active.from.utc;
        to.utc=active.to.utc;
      }
      if(changed&&to.time==='live')to.utc=from.epoch+Math.round(start*1000/60);
      if(observation)Object.assign(to,observation);
      const hour=variable(to.time)?localHour(to.utc,to.zone):to.hour;
      pending={from,to,start,weatherStart:sameWeather?active.weatherStart??active.start:start,
        timeStart:changed?start:active.timeStart??active.start,
        traffic:config.traffic,serviceEpoch:changed?version:from.serviceEpoch,
        serviceHour:changed?Math.floor(start/(60*86400))*24+hour:from.serviceHour};
      return true;
    },
    save(){return {active,pending}},
    restore(data){
      if(!data?.active?.to||
        (data.pending||data.active).to.version<(pending||active).to.version)return false;
      active=data.active;
      pending=data.pending;
      return true;
    },
  };
  return state;
}
