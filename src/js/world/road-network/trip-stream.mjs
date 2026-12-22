// Read-only, independent of player history. Trips are functions of absolute time.
import {departureLoad} from './traffic-demand.mjs';
const SEC=1000,HOUR=3600000,DAY=86400000,SIZE=1000;
// Convert UTC instants to the Auckland civil calendar using the host tz database.
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Pacific/Auckland',calendar:'gregory',
  year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function wallTime(ms){
  if(!Number.isFinite(ms)||!Number.isFinite(new Date(ms).getTime()))throw RangeError('Invalid timestamp');
  const p=Object.fromEntries(fmt.formatToParts(ms).map(v=>[v.type,v.value]));
  return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)+((ms%1000)+1000)%1000;
}
export function local(ms){
  if(!Number.isFinite(ms)||!Number.isFinite(new Date(ms).getTime()))throw RangeError('Invalid timestamp');
  const wall=ms+utcOffset(ms),day=Math.floor(wall/DAY);
  return {day,hour:(wall-day*DAY)/HOUR,weekday:((day+4)%7+7)%7};
}
// Cache UTC offsets by UTC hour. Auckland transitions occur on hour boundaries.
const hourOffsets=new Map();
function utcOffset(ms){
  const hour=Math.floor(ms/HOUR);
  if(!hourOffsets.has(hour)){
    if(hourOffsets.size>=256)hourOffsets.clear();
    hourOffsets.set(hour,wallTime(hour*HOUR)-hour*HOUR);
  }
  return hourOffsets.get(hour);
}
// Resolve a civil service time independently of midnight, including DST days.
// Ambiguous times choose the earlier occurrence. Missing times shift forward.
export function serviceTime(day,seconds){
  const wall=day*DAY+seconds*SEC;
  const offsets=new Set([utcOffset(wall-DAY),utcOffset(wall),utcOffset(wall+DAY)]);
  const candidates=[...offsets].map(offset=>wall-offset);
  const exact=candidates.filter(t=>t+utcOffset(t)===wall);
  if(exact.length)return Math.min(...exact);
  return candidates.filter(t=>t+utcOffset(t)>wall).sort((a,b)=>(a+utcOffset(a))-(b+utcOffset(b)))[0];
}
function choice(seed,id,slot,attribute){
  let v=seed^Math.imul(id+1,0x9E3779B1)^Math.imul(slot,0x1B873593)^Math.imul(attribute+1,0xC2B2AE35);
  v=Math.imul(v^(v>>>16),0x7feb352d);
  v=Math.imul(v^(v>>>15),0x846ca68b);
  return ((v^(v>>>16))>>>0)/4294967296;
}
const carTypes=['fit08','fit08','gt86','gti7','sedan05','dc5','van20','fit08'];
function instances(ms,seed,duration,meta,day){
  const [kind,base]=meta,rows=[];
  function include(id,dep,slot,leg,extra={}){
    if(ms<dep||ms-dep>duration*1.14)return;
    const factor=1000+Math.floor(choice(seed,id,slot,4)*140);
    const t=Math.floor((ms-dep)*1000/factor);
    if(t>=duration)return;
    rows.push({id,tripId:slot,t,factor,leg,kind,dep,type:carTypes[Math.floor(choice(seed,id,0,2)*carTypes.length)],...extra});
  }
  if(kind==='ordinary'){
    const [,,leg,zone,periodSec]=meta;
    const period=periodSec*SEC;
    const phase=Math.floor(period*choice(seed,base,0,5));
    const slot=Math.floor((ms-phase)/period);
    if((slot&1)!==leg)return rows;
    // Both legs share the outbound demand decision, so a return cannot
    // appear without its corresponding outbound departure.
    const pair=slot-leg;
    const departureFor=s=>s*period+phase+Math.floor(choice(seed,base,s,1)*period*.075);
    const dep=departureFor(slot);
    const {weekday,hour}=local(departureFor(pair)),weekend=weekday===0||weekday===6;
    const demand=weekend?departureLoad(zone,Math.max(0,hour-1.75))*(hour<10?.6:.9):departureLoad(zone,hour);
    if(choice(seed,base,pair,3)<demand)include(base,dep,slot,leg);
    return rows;
  }
  for(const d of [day-1,day]){
    const epoch=serviceTime(d,0);
    if(ms-epoch<2*HOUR||ms-epoch>28*HOUR)continue;
    if(kind==='commute'){
      const [,,leg,depart,back,waves,n]=meta,weekday=((d+4)%7+7)%7;
      const attendance=(weekday===0||weekday===6)?.17:.94;
      for(let i=0;i<waves;i++){
        const id=base+i*n;
        if(choice(seed,id,d,7)>=attendance)continue;
        const wave=(i%2?-1:1)*Math.ceil(i/2)*397;
        const jitter=Math.round((choice(seed,id,d,8+leg)-.5)*900);
        const dep=serviceTime(d,(leg?back-wave:depart+wave)+jitter);
        include(id,dep,d*2+leg,leg);
      }
    }else{
      const [,,name,dir,pool,slots]=meta;
      for(let i=0;i<slots.length;i++){
        const when=serviceTime(d,slots[i]);
        if(when>ms)break;
        if(when+duration*1.14+90000<ms)continue;
        const id=base+i%pool,slot=d*86400+slots[i];
        const dep=when+Math.floor(choice(seed,id,slot,9)*(kind==='bus'?24000:90000));
        include(id,dep,slot,dir,kind==='bus'?{type:'bus',line:name,serviceId:[name,dir,d,slots[i]].join('/')}:{type:name});
      }
    }
  }
  return rows;
}
export function needed(centres,r=750){
  if(!Number.isFinite(r)||r<0)throw RangeError('Invalid radius');
  const keys=new Set();
  for(const {x,z} of centres){
    if(!Number.isFinite(x)||!Number.isFinite(z))throw RangeError('Invalid centre');
    for(let a=Math.floor((x-r)/SIZE);a<=Math.floor((x+r)/SIZE);a++){
      for(let b=Math.floor((z-r)/SIZE);b<=Math.floor((z+r)/SIZE);b++){
        const dx=Math.max(a*SIZE-x,0,x-(a+1)*SIZE),dz=Math.max(b*SIZE-z,0,z-(b+1)*SIZE);
        if(dx*dx+dz*dz<=r*r)keys.add(a+','+b);
      }
    }
  }
  return [...keys].sort();
}
export function nearby(tiles,centres,ms,seed=23,r=750){
  if(!Number.isFinite(r)||r<0)throw RangeError('Invalid radius');
  const day=local(ms).day,active=new Map(),cars=new Map();
  for(const tile of tiles){
    if(!tile)continue;
    for(const [rid,duration,meta,fragments] of tile.frags){
      let events=active.get(rid);
      if(events===undefined){events=instances(ms,seed,duration,meta,day);active.set(rid,events)}
      for(const c of events){
        const {t}=c;
        if(t<fragments[0]||t>=fragments.at(-2))continue;
        let lo=0,hi=fragments.length/4;
        while(lo<hi){const mid=(lo+hi)>>>1;if(fragments[mid*4+2]<=t)lo=mid+1;else hi=mid}
        const p=lo*4;
        if(p>=fragments.length||t<fragments[p])continue;
        const go=fragments[p+1],end=fragments[p+2];
        const [x0,z0,x1,z1,way,layer,edgeId]=tile.edges[fragments[p+3]];
        const f=Math.max(0,(t-go)/(end-go));
        const x=x0+f*(x1-x0),z=z0+f*(z1-z0);
        if(centres&&!centres.some(q=>(x-q.x)**2+(z-q.z)**2<=r*r))continue;
        if(cars.has(c.id)){
          const prev=cars.get(c.id);
          if(prev.tripId!==c.tripId||prev.edgeId!==edgeId)throw Error('duplicate scheduled vehicle '+c.id);
          continue;
        }
        cars.set(c.id,{...c,rid,way,layer,edgeId,x,z,yaw:Math.atan2(x1-x0,z1-z0),wait:Math.max(0,(go-t)*c.factor/1e6),
          speed:t<go?0:Math.hypot(x1-x0,z1-z0)*1e6/(end-go)/c.factor});
      }
    }
  }
  return [...cars.values()].sort((a,b)=>a.id-b.id);
}
