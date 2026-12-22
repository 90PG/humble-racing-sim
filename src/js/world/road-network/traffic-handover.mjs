// Capture only stable road references. Local lane objects, GPU references,
// other drivers and old junction reservations must never cross windows.
const nodeKeys=['width','turn','skew','setback','entering','leaving','circulating','rank','fx','fz'];
const numbers=['id','generation','residentId','sourceTrip','profileId','style','preference','basePace','pace','speed',
  'x','y','z','yaw','pitch','roll','bank','still','indicator','mileage','anchorIndex','initialRouteIndex','nextStop','haltUntil'];
const finite=n=>Number.isFinite(n)&&Math.abs(n)<1e12;
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>finite(o?.[k])).map(k=>[k,o[k]]));
const copyTrailer=t=>t&&pick(t,['px','pz','heading','yaw','fx','fz','x','z','halfLength','halfWidth','travel']);
const rounded=n=>Math.round(n*100)/100;
function packPath({points,spans}){
  const point=i=>[rounded(points[i*4]),rounded(points[i*4+1]),rounded(points[i*4+2]),rounded(points[i*4+3])];
  return spans.map((s,i)=>[s.way,s.dir,s.layer??null,s.limit,...(i?[]:point(s.first)),...point(s.last),
    ...(s.node?[nodeKeys.map(k=>s.node[k])]:[])]);
}
function unpackPath(rows){
  if(!Array.isArray(rows)||!rows.length||rows.length>1024)return;
  const points=new Float64Array((rows.length+1)*4),spans=[];
  for(const [i,row] of rows.entries()){
    if(!Array.isArray(row))return;
    const [way,dir,layer,limit,...values]=row;
    if(!Number.isSafeInteger(way)||![-1,1].includes(dir)||layer!=null&&!finite(layer)||!finite(limit))return;
    const count=i?4:8,node=values[count];
    if(values.length<count||!values.slice(0,count).every(finite))return;
    points.set(values.slice(0,count),i?4*(i+1):0);
    const start=points[i*4+3],end=points[i*4+7];
    if(!(end>start))return;
    const span={way,dir,layer:layer??undefined,limit,start,end,first:i,last:i+1};
    if(Array.isArray(node)&&node.length===nodeKeys.length&&node.every(n=>finite(n)||typeof n==='boolean'||n==null))
      span.node=Object.fromEntries(nodeKeys.map((key,j)=>[key,node[j]]));
    spans.push(span);
  }
  return {points,spans,length:points.at(-1)};
}
const anchor=a=>a&&finite(a.x)&&finite(a.z)&&Number.isSafeInteger(a.way)?{
  ...pick(a,['x','z','index','layer','way','t']),stop:!!a.stop,terminal:!!a.terminal}:null;
const text=s=>typeof s==='string'?s.slice(0,96):undefined;
function serviceStops(rows){
  if(!Array.isArray(rows))return;
  return rows.slice(0,64).filter(r=>r&&finite(r.meter)).map(r=>({...pick(r,['x','z','id','meter']),street:text(r.street)}));
}
export function packTrafficCar(c,saveBody){
  if(!c.journey||c.residentId==null)return;
  const src=c.extension||c.latestSource;
  return {...pick(c,numbers),type:c.type,path:packPath(c.journey),detailed:!!c.path,terminal:!!c.terminal,
    fixedRoute:!!c.fixedRoute,purpose:c.purpose,busLine:c.busLine,direction:c.direction,serviceId:c.serviceId,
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
    latestSource:{tripId:c.sourceTrip,ahead,direction,rid:row.rid,received:-10,purpose:text(row.purpose)}});
  if(c.serviceStops)c.nextStop=Math.max(0,Math.min(c.serviceStops.length,c.nextStop|0));
  return c;
}
