import {saveOvertake,queueSeconds} from './traffic-overtake.mjs';
// Capture only stable road references. Local lane objects, GPU references,
// other drivers and old junction reservations must never cross windows.
const nodeKeys=['width','turn','skew','setback','entering','leaving','circulating','rank','fx','fz'];
const numbers=['id','generation','residentId','sourceTrip','profileId','style','preference','basePace','pace','speed',
  'x','y','z','yaw','pitch','roll','bank','still','indicator','mileage','anchorIndex','initialRouteIndex','nextStop','haltUntil'];
const finite=n=>Number.isFinite(n)&&Math.abs(n)<1e12;
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>finite(o?.[k])).map(k=>[k,o[k]]));
const copyTrailer=t=>t&&pick(t,['px','pz','heading','yaw','fx','fz','x','z','halfLength','halfWidth','travel']);
const rounded=n=>Math.round(n*100)/100;
// A span can follow hundreds of metres of a curved street with one road ID.
// Keep the bends needed to interpolate by distance while a window is unloaded.
// The journey is immutable, so repeat checkpoints need not simplify it again.
const packedPaths=new WeakMap();
function packPath(journey){
  let saved=packedPaths.get(journey);
  if(saved)return saved;
  const {points:p,spans}=journey;
  const point=i=>[rounded(p[i*4]),rounded(p[i*4+1]),rounded(p[i*4+2]),
    i===p.length/4-1?p[i*4+3]:rounded(p[i*4+3])];
  function bend(a,b,extra,origin){
    if(b<=a+1)return;
    const from=a*4,to=b*4,dist=p[to+3]-p[from+3];
    for(let k=from+4;k<to;k+=4){
      const t=(p[k+3]-p[from+3])/dist;
      const dx=p[k]-p[from]-t*(p[to]-p[from]);
      const dy=p[k+1]-p[from+1]-t*(p[to+1]-p[from+1]);
      const dz=p[k+2]-p[from+2]-t*(p[to+2]-p[from+2]);
      if(dx*dx+dy*dy+dz*dz<=.3**2)continue;
      const m=(a+b)>>1;
      bend(a,m,extra,origin);
      // Centimetre offsets keep large national map coordinates off the wire.
      for(let j=0;j<4;j++)extra.push(Math.round((p[m*4+j]-p[origin+j])*100));
      bend(m,b,extra,origin);
      return;
    }
  }
  saved=spans.map((s,i)=>{
    const row=[s.way,s.dir,s.layer??null,s.limit,...(i?[]:point(s.first)),...point(s.last)];
    const extra=[];
    bend(s.first,s.last,extra,s.first*4);
    if(s.node||extra.length||s.roundabout)row.push(s.node?nodeKeys.map(k=>s.node[k]):null);
    if(extra.length||s.roundabout)row.push(extra.length?extra:null);
    if(s.roundabout)row.push(true);
    return row;
  });
  packedPaths.set(journey,saved);
  return saved;
}
function unpackPath(rows){
  if(!Array.isArray(rows)||!rows.length||rows.length>1024)return;
  const p=[],spans=[];
  for(const [i,row] of rows.entries()){
    if(!Array.isArray(row))return;
    const [way,dir,layer,limit,...values]=row;
    if(!Number.isSafeInteger(way)||![-1,1].includes(dir)||layer!=null&&!finite(layer)||!finite(limit))return;
    const count=i?4:8,node=values[count],extra=values[count+1];
    if(values.length<count||!values.slice(0,count).every(finite))return;
    if(!i)p.push(...values.slice(0,4));
    const first=p.length/4-1,start=p.at(-1),end=values[count-1];
    if(!(end>start))return;
    if(extra!=null){
      if(!Array.isArray(extra)||extra.length%4||p.length+extra.length>4*8192)return;
      for(let k=0;k<extra.length;k+=4){
        const before=p.at(-1);
        for(let j=0;j<4;j++){
          const n=extra[k+j];
          if(!Number.isSafeInteger(n)||Math.abs(n)>1e8)return;
          p.push(p[first*4+j]+n/100);
        }
        if(!(before<p.at(-1)&&p.at(-1)<end))return;
      }
    }
    p.push(...values.slice(count-4,count));
    const span={way,dir,layer:layer??undefined,limit,start,end,first,last:p.length/4-1,roundabout:values[count+2]===true};
    if(Array.isArray(node)&&node.length===nodeKeys.length&&node.every(n=>finite(n)||typeof n==='boolean'||n==null))
      span.node=Object.fromEntries(nodeKeys.map((key,j)=>[key,node[j]]));
    spans.push(span);
  }
  return {points:new Float64Array(p),spans,length:p.at(-1)};
}
const anchor=a=>a&&finite(a.x)&&finite(a.z)&&Number.isSafeInteger(a.way)?{
  ...pick(a,['x','z','index','layer','way','t']),stop:!!a.stop,terminal:!!a.terminal}:null;
const text=s=>typeof s==='string'?s.slice(0,96):undefined;
function serviceStops(rows){
  if(!Array.isArray(rows))return;
  return rows.slice(0,64).filter(r=>r&&finite(r.meter)).map(r=>({...pick(r,['x','z','id','meter']),street:text(r.street)}));
}
// Keep the entry tangent while the car is still changing lanes on a new
// leg. Reject an invalid pose or an anchor outside the original approach.
function laneStart(p,journey,mileage){
  if(!p||mileage>40||![p.x,p.y,p.z,p.fx,p.fz].every(finite)||
    Math.abs(Math.hypot(p.fx,p.fz)-1)>.001)return;
  const q=journey.points;
  if(Math.hypot(p.x-q[0],p.z-q[2])>20||Math.abs(p.y-q[1])>2)return;
  return pick(p,['x','y','z','fx','fz']);
}
export function packTrafficCar(c,saveBody){
  if(!c.journey||c.residentId==null)return;
  const src=c.extension||c.latestSource;
  return {...pick(c,numbers),type:c.type,path:packPath(c.journey),detailed:!!c.path,terminal:!!c.terminal,
    blockedFor:c.blockedFor?Math.min(c.blockedFor,queueSeconds):undefined,overtake:saveOvertake(c),
    laneStart:laneStart(c.laneStart,c.journey,c.mileage),
    previousSchedule:c.previousSchedule||undefined,fixedRoute:!!c.fixedRoute,purpose:c.purpose,
    busLine:c.busLine,direction:c.direction,serviceId:c.serviceId,
    serviceStops:serviceStops(c.serviceStops),routeDestination:anchor(c.routeDestination),
    route:src?.ahead?.map(anchor).filter(Boolean).slice(0,8),rid:c.latestSource?.rid,
    trailer:copyTrailer(c.trailer),impact:c.impact&&pick(c.impact,['x','z','vx','vz']),
    braking:!!c.braking,atStop:!!c.atStop,reason:c.reason,body:c.body?saveBody(c.body):undefined};
}
export function unpackTrafficCar(row,model){
  if(!model||!row||!Number.isInteger(row.residentId)||row.residentId<0||row.residentId>=8192||
    !Number.isSafeInteger(row.sourceTrip)||row.sourceTrip<0||
    ![row.x,row.y,row.z,row.yaw,row.mileage,row.speed,row.basePace].every(finite))return;
  const journey=unpackPath(row.path);
  if(!journey||row.mileage<0||row.mileage>=journey.length)return;
  const c=pick(row,numbers);
  c.blockedFor=finite(row.blockedFor)?Math.max(0,Math.min(row.blockedFor,queueSeconds)):0;
  c.laneStart=laneStart(row.laneStart,journey,c.mileage);
  c.pace??=c.basePace;
  c.previousSchedule=row.previousSchedule===true;
  c.id=0x40000000+c.residentId;c.profileId=c.id;c.tripId='region/'+c.residentId+'/'+c.sourceTrip;
  c.plate='WR'+c.residentId.toString(36).toUpperCase().padStart(5,'0');
  c.generation=(c.generation||0)&65535;
  const ahead=Array.isArray(row.route)?row.route.slice(0,8).map(anchor).filter(Boolean):[];
  const direction=['a','b',0,1].includes(row.direction)?row.direction:undefined;
  const type=model.type,routeDestination=anchor(row.routeDestination);
  Object.assign(c,{type,journey,halfWidth:model.halfWidth,halfLength:model.halfLength,rearLength:model.rearLength,
    fixedRoute:!!row.fixedRoute,terminal:!!row.terminal,purpose:text(row.purpose),direction,routeDestination,
    serviceId:text(row.serviceId),busLine:text(row.busLine),serviceStops:serviceStops(row.serviceStops),
    atStop:!!row.atStop,braking:!!row.braking,reason:text(row.reason),updated:0,still:c.still||0,
    trailer:copyTrailer(row.trailer),impact:row.impact&&['x','z','vx','vz'].every(k=>finite(row.impact[k]))?
      pick(row.impact,['x','z','vx','vz']):null,
    latestSource:{tripId:c.sourceTrip,ahead,direction,rid:Number.isSafeInteger(row.rid)&&row.rid>=0?row.rid:undefined,
      received:-10,purpose:text(row.purpose)}});
  if(c.serviceStops)c.nextStop=Math.max(0,Math.min(c.serviceStops.length,c.nextStop|0));
  return c;
}
