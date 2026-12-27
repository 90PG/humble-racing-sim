// Angles in radians. East-positive longitude, local axes east / up / south.
// Low-order solar elements and principal lunar terms from Meeus,
// Astronomical Algorithms, chapters 22, 25 and 47. Epoch J2000.0.
const rad=Math.PI/180,day=86400000;
const clamp=x=>Math.max(-1,Math.min(1,x));
const clocks=new Map();

export function localHour(ms,zone='Pacific/Auckland'){
  let clock=clocks.get(zone);
  if(!clock){
    clock={format:new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'})};
    clocks.set(zone,clock);
  }
  // All supported map zones change offset on UTC hour boundaries.
  const utc=Math.floor(ms/3600000);
  if(clock.utc!==utc){
    clock.utc=utc;
    clock.hour=Number(clock.format.format(ms));
  }
  return clock.hour+(ms-utc*3600000)/3600000;
}

const fields=new Map();
// Civil date and clock as the date/time inputs show them, in the stage's zone.
export function zonedParts(ms,zone='Pacific/Auckland'){
  let format=fields.get(zone);
  if(!format){
    format=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
    fields.set(zone,format);
  }
  const parts={};
  for(const part of format.formatToParts(ms))if(part.type!=='literal')parts[part.type]=part.value;
  return {date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute+':'+parts.second};
}

// Wall clock in a zone ('YYYY-MM-DDTHH:mm[:ss]') to a UTC instant. Read the
// clock back at the guess and step by the whole date-time difference, so no
// offset wraps at the ±12 h dateline and a daylight-saving changeover converges.
export function zonedMs(wall,zone='Pacific/Auckland'){
  const want=Date.parse(wall+'Z');
  let ms=want;
  for(let i=0;i<3;i++){
    const {date,time}=zonedParts(ms,zone);
    const error=Date.parse(date+'T'+time+'Z')-want;
    if(!error)break;
    ms-=error;
  }
  return ms;
}

function elements(ms,lon){
  const utc=ms/day-10957.5;
  const d=utc+69.184/86400; // terrestrial time since J2000, contemporary leap seconds
  const node=(125.04452-.0529537648*d)*rad;
  const tilt=(23.43929-3.563e-7*d+.00256*Math.cos(node))*rad;
  const mean=(280.46646+.98564736*d)*rad,M=(357.52911+.98560028*d)*rad;
  const nutation=(-.00478*Math.sin(node)-.00037*Math.sin(2*mean))*rad;
  const sun=mean+rad*(1.9146*Math.sin(M)+.01999*Math.sin(2*M)+.00029*Math.sin(3*M)-.00569)+nutation;
  const sidereal=(280.46061837+360.98564736629*utc+lon)*rad+nutation*Math.cos(tilt);
  return {d,tilt,M,nutation,sun,sidereal};
}

function lunarOrbit({d,M,nutation}){
  const L=(218.31645+13.17639648*d)*rad; // mean lunar longitude
  const D=(297.85019+12.19074912*d)*rad; // elongation
  const m=(134.9634+13.06499295*d)*rad;  // lunar anomaly
  const F=(93.2721+13.22935024*d)*rad;   // argument of latitude
  const {sin,cos}=Math;
  const lon=L+nutation+rad*(6.28877*sin(m)+1.27403*sin(2*D-m)+.65831*sin(2*D)+.21362*sin(2*m)
    -.18512*sin(M)-.11433*sin(2*F)+.05879*sin(2*D-2*m)+.05707*sin(2*D-M-m)
    +.05332*sin(2*D+m)+.04576*sin(2*D-M)-.04092*sin(M-m)-.03472*sin(D)
    -.03038*sin(M+m)+.01533*sin(2*D-2*F)-.01253*sin(m+2*F)+.01098*sin(m-2*F)
    +.01067*sin(4*D-m)+.01003*sin(3*m)+.00855*sin(4*D-2*m)-.00789*sin(2*D+M-m)
    -.00677*sin(2*D+M)-.00516*sin(D-m)+.00499*sin(D+M)+.00404*sin(2*D-M+m));
  const lat=rad*(5.12812*sin(F)+.2806*sin(m+F)+.27769*sin(m-F)+.17324*sin(2*D-F)
    +.05541*sin(2*D-m+F)+.04627*sin(2*D-m-F)+.03257*sin(2*D+F)+.0172*sin(2*m+F)
    +.00927*sin(2*D+m-F)+.00882*sin(2*m-F)+.00822*sin(2*D-M-F)+.00432*sin(2*D-2*m-F)
    +.0042*sin(2*D+m+F)-.00336*sin(2*D+M-F));
  const distance=385000.56-20905.36*cos(m)-3699.11*cos(2*D-m)-2955.97*cos(2*D)-569.93*cos(2*m)
    +48.89*cos(M)-3.15*cos(2*F)+246.16*cos(2*D-2*m)-152.14*cos(2*D-M-m)-170.73*cos(2*D+m)
    -204.59*cos(2*D-M)-129.62*cos(M-m)+108.74*cos(D)+104.76*cos(M+m);
  return {lon,lat,distance};
}

function horizontal(e,phi,lambda,beta,distance,radius){
  const {sin,cos}=Math;
  const x=cos(beta)*cos(lambda),y=cos(beta)*sin(lambda)*cos(e.tilt)-sin(beta)*sin(e.tilt);
  const z=cos(beta)*sin(lambda)*sin(e.tilt)+sin(beta)*cos(e.tilt);
  // Subtract the observer on the WGS84 ellipsoid before normalising.
  // Lunar parallax at the horizon can exceed the diameter of the disc.
  const a=6378.137/Math.sqrt(1-.00669438*sin(phi)**2);
  const east=(y*cos(e.sidereal)-x*sin(e.sidereal))*distance;
  const meridian=(x*cos(e.sidereal)+y*sin(e.sidereal))*distance-a*cos(phi);
  const pole=z*distance-a*.99330562*sin(phi);
  const up=cos(phi)*meridian+sin(phi)*pole,south=sin(phi)*meridian-cos(phi)*pole;
  const range=Math.hypot(east,up,south),az=Math.atan2(south,east);
  const altitude=up/range,h=Math.asin(clamp(altitude))/rad;
  // Saemundsson refraction at standard pressure. Fade below the horizon
  // instead of evaluating the empirical fit at its singularity.
  const v=Math.max(-1,h);
  const fade=clamp(Math.max(0,(h+8)/7));
  const correction=Math.max(0,1.02/Math.tan((v+10.3/(v+5.11))*rad))/60*fade*fade*(3-2*fade);
  const apparent=(h+correction)*rad;
  return {az,altitude,radius:Math.asin(radius/range),
    x:cos(az)*cos(apparent),y:sin(apparent),z:sin(az)*cos(apparent)};
}

export function skyPosition(ms,lat,lon){
  const e=elements(ms,lon),orbit=lunarOrbit(e);
  const sun=horizontal(e,lat*rad,e.sun,0,149597871*(1-.01671*Math.cos(e.M)),695700);
  const moon=horizontal(e,lat*rad,orbit.lon,orbit.lat,orbit.distance,1737.4);
  moon.illuminated=(1-clamp(sun.x*moon.x+sun.y*moon.y+sun.z*moon.z))*.5;
  return {sun,moon};
}

// Solve for the upper limb on the observer's local calendar date. Evaluate
// the time zone at each event, including on a daylight-saving changeover.
export function solarDay(ms,lat,lon,zone='Pacific/Auckland'){
  const phi=lat*rad;
  const midday=ms+(12-localHour(ms,zone))*3600000;
  function event(sign){
    let t=midday+sign*day/4;
    for(let i=0;i<3;i++){
      const e=elements(t,lon);
      const dec=Math.asin(Math.sin(e.tilt)*Math.sin(e.sun));
      const ha=e.sidereal-Math.atan2(Math.cos(e.tilt)*Math.sin(e.sun),Math.cos(e.sun));
      const half=Math.acos(clamp((Math.sin(-.833*rad)-Math.sin(phi)*Math.sin(dec))/(Math.cos(phi)*Math.cos(dec))));
      const delta=sign*half-ha;
      t+=Math.atan2(Math.sin(delta),Math.cos(delta))*day/(2*Math.PI);
    }
    return t;
  }
  const riseMs=event(-1),setMs=event(1);
  return {riseMs,setMs,rise:localHour(riseMs,zone),set:localHour(setMs,zone)};
}

export function solarPosition(ms,lat,lon,zone){
  const {sun}=skyPosition(ms,lat,lon);
  return {...sun,hour:localHour(ms,zone),dawn:sun.x>0,...solarDay(ms,lat,lon,zone)};
}
