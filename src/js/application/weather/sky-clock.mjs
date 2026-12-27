import {localHour,skyPosition,solarDay} from '../../infrastructure/astronomy.mjs';
import {smooth} from '../../simulation/math.mjs';

const day=86400000;

// Keep UTC monotonic through midnight and DST. The clock shown to the driver
// is local civil time, never an input to the orbit except for preset selection.
// `custom` (mode 'custom') is an exact UTC instant the driver typed in.
export function createSkyClock(start,zone){
  const noon=start+(12-localHour(start,zone))*3600000;
  let auto=start,cycle=noon,previous,transition,events,shown;
  return (dt,now,mode,lat,lon,custom)=>{
    auto+=dt*24000;
    if(mode==='cycle')cycle+=dt*72000;
    const fixed=custom??start;
    const date=mode==='live'?now:mode==='custom'?fixed:start;
    if(!events||Math.abs(date-events.date)>60000||Math.abs(lat-events.lat)+Math.abs(lon-events.lon)>.005||
      Math.abs(localHour(date,zone)-localHour(events.date,zone))>12){
      events={date,lat,lon,...solarDay(date,lat,lon,zone)};
    }
    const ms={live:now,auto,cycle,day:noon,night:noon-day/2,custom:fixed,
      dawn:events.riseMs+20*60000,dusk:events.setMs-20*60000}[mode];
    // On resume, teleport or switching live time, follow the short arc of
    // Earth's rotation. Keep the orbital dates so the Moon also ends up right.
    // Another date altogether lands directly: sweeping it would spin the Sun
    // through every day in between. A held frame (dt 0, the paused photo
    // viewfinder) lands on its target directly and starts no sweep.
    if(!dt)transition=null;
    else if(shown&&Math.abs(ms-shown.ms)>2*day)transition=null;
    else if(previous&&(mode!==previous.mode||(mode==='live'&&Math.abs(ms-previous.ms-dt*1000)>2000)||
      Math.abs(lat-previous.lat)+Math.abs(lon-previous.lon)>.05)){
      const turns=Math.round((ms-shown.ms)/day+(lon-shown.lon)/360);
      transition={...shown,turns,elapsed:0};
    }
    previous={mode,ms,lat,lon};
    shown={ms,lat,lon};
    if(transition){
      const f=1-smooth((transition.elapsed+=dt)/6);
      shown.ms+=(transition.ms-ms)*f;
      shown.lat+=(transition.lat-lat)*f;
      shown.lon+=(transition.lon-lon+transition.turns*360)*f;
      if(!f)transition=null;
    }
    const sky=skyPosition(shown.ms,shown.lat,shown.lon);
    return {...sky,hour:localHour(ms,zone),rise:events.rise,set:events.set,instant:ms,zone};
  };
}
