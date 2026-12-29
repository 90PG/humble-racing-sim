import {vehicleField} from '../../simulation/vehicle-dynamics/vehicle-records.mjs';
import {speedingDriver,cruiseSpeed} from './traffic-speed.mjs';
import {saveOvertake,restoreOvertake,queueSeconds} from './traffic-overtake.mjs';
import {trafficDemand} from './traffic-demand.mjs';
import {trafficProfiles} from './traffic-profiles.mjs';
import {journeyFor,bindJourney,advanceJourney,trafficReplica} from './traffic-trips.mjs';
import {advanceTraffic,trafficLeader} from './traffic-control.mjs';
import {trafficEdge,addressEdgeLimit,planTrip,laneGeometry,trafficPose,trafficSameLevel,directedTrafficTrip} from './traffic-route.mjs';
import {BUS_LINES,nextBusHour,serviceStops} from './traffic-schedule.mjs';
import {createTrafficReestimateQueue} from './traffic-reestimate.mjs';
import {trafficLodRows} from './traffic-lod.mjs';
import {packTrafficCar,unpackTrafficCar} from './traffic-handover.mjs';

import {trailers,tailReach} from '../../simulation/vehicle-dynamics/articulation.mjs';
import {CAR_SHAPES} from '../../simulation/vehicle-dynamics/body-shapes.mjs';
// Relative in-game values, independent of paint, tuning and player selection.
// 商用车与拖拉机按新西兰路面占比取稀有值：房车与巴士高于跑车、低于私家车；
// 奶罐车最少（清晨班次），拖拉机只在乡村路生成（见 depart 的情境加权）。
// Order is part of seeded traffic sampling. Values and driving rules live with each model.
const trafficOrder=[
  'e60535d','cl7','r53','r56','f56','e46330ci','e46330cd','e82135i','nb1','nb8','nc1','nc1rht',
  'nc2','nc2rht','nc','nc3rht','e46325i','e46330i','e46325it','e46330it','e46325ti','e46325tilci',
  'e46m3','e46330cicab','e46m3cab','nd115','nd120','nd215','nd220','nd315','nd320','nd',
  'nd12r','nd1rf','nd2rf','nd3rf','gti7','golf7r','focusrs','prado14','dc2r96','dc2',
  'db8r96','db8','dc5','dc5raunz','dc5fl','dc5is','dc5s','dc5saunz','ef8','ef9','eg6','gtir','evo3',
  'e87120i','r1','cf450sr','zx820rr','gt93','tour01','r32','r34','r35','sport95',
  'saloon03','majesta04','grs184','hybrid12','nhw20','liftback10','city13','zc31s','utility16','crv',
  'sedan05','pickup15','van20','hiace200','f45tourer','f60jcw','e90','e90323','na6','na8',
  'fv2653','fp1640','sv650','gsxr750','vstrom650','mt03','monkey125','mc22','campervan','bus',
  'logtruck','stocktruck','milktruck','containertruck','tractor','ek9','ek9race','ek9fl','ek9flrace','ek9rx',
  'ep3','ep3fl','fd2','fl5','wrxsti','wrx','cayman98727','cayman987','gt86','gr86',
  'rx8','rx8base','rx8e','rx8ms','rx8e06','rx840mt','rx840at','rx8base08','rx8e08','rx8s08','rx8rs','rx8spirit','rx8spiritat',
  'gryaris','s2000','broncoraptor','fit01','fit08','fit14','fit20','c6z06','vipervx',
  'm3g80','sq7','x7g07','x6mf96','taycan','a3rally','f458italia','f458speciale','e60m5','golf7tsi','787b',
  'e90m3','e91325i','e91330i','e91335i',
  'e92325i','e92330i','e92335i','e92335d','e92m3',
  'e93325i','e93330i','e93335i','e93m3','a3','s3','rs3',
  'evo5','evo6',
  'r53jcw','r56jcw','f56jcw',
  'zc32s','zc33s',
  'gc8wrx','gc8sti','gc8r',
];
const traffic=vehicleField('traffic');
export const trafficValues=Object.fromEntries(trafficOrder.map(id=>[id,traffic[id].value]));
let totalWeight=0;
const fleet=Object.entries(trafficValues).map(([type,value])=>{
  const {body,spareDepth=0}=CAR_SHAPES[type];
  totalWeight+=1/value;
  const rig=trailers[type];
  return {type,threshold:totalWeight,rearLength:rig?tailReach(rig):undefined,halfLength:Math.max(spareDepth-body[0][0],body.at(-1)[0]),
    halfWidth:Math.max(...body.map(b=>b[1]))};
});
export function trafficModel(sample){
  const target=sample*totalWeight;
  return fleet.find(m=>target<m.threshold)??fleet.at(-1);
}
// 游戏车流的速度上限（km/h），兼顾车辆最高车速和道路用途。
export const npcSpeedCaps=Object.fromEntries(trafficOrder.filter(id=>traffic[id].speedCap!=null)
  .map(id=>[id,traffic[id].speedCap]));
const TRUCK_TYPES=new Set(trafficOrder.filter(id=>traffic[id].truck));
const weighted=Object.entries(traffic).filter(([,v])=>v.rankBands||v.hours);
function contextWeights(road,streets,hour){
  const zone=streets<6?0:streets>10?2:1;
  const weights={};
  for(const [id,{rankBands,hours}] of weighted){
    const band=rankBands?.find(([max])=>max==null||road.rank<=max)?.[1]??1;
    let multiplier=Array.isArray(band)?band[zone]:band;
    if(hours){
      const [start,end,peak,other]=hours;
      multiplier*=hour>=start&&hour<end?peak:other;
    }
    weights[id]=multiplier;
  }
  return weights;
}
export function trafficModelFor(sample,road,streets,hour=12){
  const weights=contextWeights(road,streets,hour);
  let total=0;
  for(const m of fleet)total+=1/trafficValues[m.type]*(weights[m.type]??1);
  const target=sample*total;
  let acc=0;
  for(const m of fleet){
    acc+=1/trafficValues[m.type]*(weights[m.type]??1);
    if(target<acc)return m;
  }
  return fleet.at(-1);
}

export const trafficCounts={live:4096,auto:4096,off:0,light:1024,normal:4096,busy:8192};
// Interpolate local demand through midnight and the two commute peaks.
const demand=[.32,.24,.19,.18,.21,.35,.7,1.3,1.7,1.34,1.06,1,1.1,1.05,1,1.14,1.45,1.78,1.52,1.08,.84,.68,.55,.42,.32];
export function trafficConditions(mode,{hour=12,rain=0,wet=0}={}){
  const h=Math.floor(hour)%24,t=hour%1;
  const load=demand[h]+(demand[h+1]-demand[h])*t*t*(3-2*t);
  const caution=Math.min(1,rain*1.4+wet*.35);
  const scale=mode==='auto'||mode==='live'?load*(1-.25*caution):1;
  return {goal:Math.round((trafficCounts[mode]||0)*scale),caution};
}

export function departureChance(road,streets){
  const urban=Math.min(1,streets/14);
  const arterial=road.rank<=3?.44:road.rank<=5?.19:.04;
  return Math.min(1,.13+arterial+.54*urban+.06*Math.max(0,(road.lanes||2)-2));
}
export const trafficCapacity=64;
const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;

// Reserve the body and a braking gap in both directions. A new trip must
// not cut into a queue or appear just ahead of a fast approaching vehicle.
function obstructsEntry(c,b){
  const dx=b.x-c.x,dz=b.z-c.z;
  if(!trafficSameLevel(c,b,2))return false;
  const separation=dx*dx+dz*dz;
  const length=(c.rearLength||c.halfLength)+(b.rearLength||b.halfLength);
  if(separation<(length+1.6)**2)return true;
  const closing=(c.fx*c.speed-b.fx*b.speed)*dx+(c.fz*c.speed-b.fz*b.speed)*dz;
  if(closing<=0)return false;
  const relative=closing/Math.sqrt(separation);
  const range=length+2+relative*.65+relative*relative/9;
  if(separation>range*range)return false;
  const width=c.halfWidth+b.halfWidth+.42;
  return Math.abs(dx*c.fz-dz*c.fx)<width||Math.abs(dx*b.fz-dz*b.fx)<width;
}

// Stable per trip and tile. Do not consume the route planner's random
// stream, or a slow tile would change which journeys depart next.
function waitForRoad(c,elapsed){
  if(c.retryAt>elapsed)return;
  const key=(c.tripId??c.id)+'/'+Math.floor(c.x/160)+'/'+Math.floor(c.z/160);
  let hash=2166136261;
  for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619);
  c.retryAt=elapsed+.3+.6*((hash>>>0)/4294967296);
}

// New arrivals only. The absence of a visibility result means that an
// approaching player can see the road. Existing drivers keep their path.
export function safeTrafficArrival(c,players,occluded){
  const edge=c.path?c.edge:c.trip?.edges[c.index];
  const vx=(edge?.fx??c.fx)*c.speed,vz=(edge?.fz??c.fz)*c.speed;
  for(const p of players){
    const dx=c.x-p.x,dz=c.z-p.z,d=Math.hypot(dx,dz);
    if(d<100)return false;
    if(d>560)continue;
    const forward=dx*p.fx+dz*p.fz;
    const closing=((p.fx*p.speed-vx)*dx+(p.fz*p.speed-vz)*dz)/d;
    if(closing>0&&d<Math.min(485,closing*5.5))return false;
    if(forward<d*.46)continue;
    const sight=Math.max(180,Math.min(250,170+Math.abs(p.speed)*3));
    if(d<sight&&occluded?.(p,c)!==true)return false;
  }
  return true;
}

function playerState(row){
  const car=row.car??row,seat=row.seat??row.id??0;
  const {x,y,z}=car.position;
  return {seat,id:-1-seat,crossing:row.crossing,x,y,z,trailer:car.trailer,rearLength:car.spec?.rig&&tailReach(car.spec.rig),turning:car.roamTurning,fx:Math.sin(car.yaw),fz:Math.cos(car.yaw),speed:car.speed,
    halfLength:(car.spec?.bodyLength||4.6)*.5,halfWidth:(car.spec?.tw||1.6)*.5+.15};
}

// Read the packed graph without materializing renderer samples in the city cache.
function graphForTrips(track){
  const {positions:p,roadOf,roads}=track;
  if(!p||!roadOf)return track;
  const samples=new Proxy({}, {get(_,key){
    const i=+key,k=i*4,road=roadOf[i];
    return {road,w:roads[road].w,p:{x:p[k],y:p[k+1],z:p[k+2]}};
  }});
  // spatial rides along: a solo flow answers "nearby" with citySamplesNear,
  // which indexes the packed samples through it (rebinding after a window rebuild).
  return {samples,roads,positions:p,roadOf,samplesNear:track.samplesNear,streets:track.streets,junctionBySample:track.junctionBySample,spatial:track.spatial,get reports(){return track.reports}};
}

export function createTraffic({track,lanePath,random,ready,massOf,nearby,addresses,onEvent:emit,role='solo',round=0,occluded,profileCapacity,detailLimit=trafficCapacity,resident=false}){
  if(role==='replica')return trafficReplica(round);
  // Shared rooms keep the same promotion budget on every host.
  const detailCapacity=role==='solo'?Math.min(trafficCapacity,Math.max(1,detailLimit|0)):trafficCapacity;
  // A solo live driver uses the same scheduled journeys and handoff rules.
  // Its graphics budget remains independent of the shared-room capacity.
  // Both flags change in place when a solo driver crosses the boundary of the
  // trip region (switchRegion): the cars on the road stay, only the source of
  // new journeys changes. Rooms never leave the region.
  const population=[],cars=[],rendered=[];
  let shared=role==='host'||resident;
  let demand=shared?trafficDemand():null;
  demand?.bind(track);
  let profiles=shared?trafficProfiles(profileCapacity):null;
  const onEvent=event=>{
    if(!shared)return emit?.(event);
    if(event.type==='remove'&&event.id>=0x40000000){
      const id=event.id-0x40000000,car=activeResidents.get(id);
      if(car){
        event.tripId=car.tripId;
        if(!car.previousSchedule&&event.reason==='arrival'&&(!car.fixedRoute||car.terminal))
          completedResidents.set(id,car.sourceTrip);
      }
      activeResidents.delete(id);
    }
    const trip=event.tripId??round+'/'+event.id;
    profiles.record(trip,{...event,tick:Math.round(serviceTime*60)});
    if(event.type==='remove')profiles.finish(trip);
    emit?.(event);
  };
  let regional=shared&&resident;
  const activeResidents=new Map(),pendingResidents=new Map(),completedResidents=new Map();
  let residentGeneration=regional?new Uint16Array(8192):null;
  let residentTime=-1;
  function fallbackToAddresses(){
    // Never replace a running world or manufacture a second copy of a trip.
    // Local cars admitted before the region was entered are no resident trip.
    if(!regional||residentTime>=0||activeResidents.size)return false;
    regional=false;
    return true;
  }
  function residentRequests(){
    const requests=[];
    for(const c of activeResidents.values()){
      if(!c.fixedRoute||c.terminal||c.extension||!Number.isInteger(c.anchorIndex))continue;
      requests.push({id:c.residentId,tripId:c.sourceTrip,leg:c.purpose==='home'?1:0,after:c.anchorIndex,
        ...(Number.isInteger(c.latestSource?.rid)?{rid:c.latestSource.rid}:{})});
      if(requests.length===12)break;
    }
    return requests;
  }
  function receiveResidents(rows,seconds,extensions=[]){
    if(!regional||!Array.isArray(rows)||!Number.isFinite(seconds)||seconds<=residentTime)return;
    residentTime=seconds;
    for(const ext of extensions){
      const c=activeResidents.get(ext.id);
      if(c&&ext.tripId===c.sourceTrip&&ext.after===c.anchorIndex&&ext.ahead?.length)
        c.extension={purpose:c.purpose,ahead:ext.ahead,direction:c.direction,tripId:c.sourceTrip};
    }
    pendingResidents.clear();
    for(const row of rows.slice(0,192)){
      if(!Number.isInteger(row?.id)||row.id<0||row.id>=8192||
        !Number.isSafeInteger(row.tripId)||![row.x,row.z,row.yaw,row.speed].every(Number.isFinite))continue;
      if(row.tripId<=(completedResidents.get(row.id)??-1))continue;
      const local=activeResidents.get(row.id);
      if(local){
        local.latestSource={...row,received:elapsed};
        continue;
      }
      pendingResidents.set(row.id,row);
    }
  }
  let graph=graphForTrips(track);
  let nextId=0,cursor=random(),elapsed=0,previousPlayers=new Map(),movedSeats=[],retrackAt=-Infinity;
  let size=track.samples.length;
  const buffer=[],origins=[],originStreets=[],stops=new Set(),departed=new Map();
  let serviceTime=0;
  const reestimate=createTrafficReestimateQueue({cooldown:2,max:256});
  let automatic=false,caution=0,hourNow=12,hoursTotal=0,prevHour=null,serviceEpoch,previousMode;
  const dispatched=new Set();
  // 巴士排班：线路端点在地址流里逐字匹配（nz-addr-*.gz 的真实街道名），
  // 两端都有候选才激活；班次按 traffic-schedule 的公开时刻表规律定时发车。
  const lines=BUS_LINES.filter(l=>!shared||l.label.startsWith('Metlink ')).map(l=>({...l,a:[],b:[],rot:0,next:null}));

  function addAddress({x,z,street}){
    let best=-1,score=Infinity,streets=0;
    for(const i of nearby(x,z,65,buffer,track)){
      streets++;
      const road=track.roads[track.roadOf?track.roadOf[i]:track.samples[i].road];
      if(road.rank>=8||road.roundabout||road.id>=1e10||road.structure||road.passage||
        track.junctionBySample.has(i))continue;
      const p=track.positions;
      const d=p?(p[i*4]-x)**2+(p[i*4+2]-z)**2:distance2(graph.samples[i].p,{x,z});
      const same=street&&street===road.label;
      if(d>(same?65:30)**2)continue;
      const cost=d+(same?0:35**2);
      if(cost<score){score=cost;best=i}
    }
    // 返回登记是否成功：巴士端点种子失败后要重新排队，等该区域的
    // 路网样点随玩家推进加载后再试。
    if(best<0)return false;
    // Multiple homes sharing a driveway contribute independently to demand.
    origins.push(best);
    if(shared){
      const s=graph.samples[best],zone=demand.origin(best,s,track.roads[s.road]);
      originStreets[best]=zone==='urban'?14:zone==='suburban'?8:4;
    }else originStreets[best]=streets;
    stops.add(best);
    // 巴士线路端点登记：街道名逐字匹配（如 Lambton Quay），每端只收前几个候选。
    for(const st of lines){
      if(st.a.length>=6&&st.b.length>=6)continue;
      if(street===st.ends[0]){if(st.a.length<6&&!st.a.includes(best))st.a.push(best)}
      else if(street===st.ends[1]){if(st.b.length<6&&!st.b.includes(best))st.b.push(best)}
    }
    return true;
  }

  function register(c,serviceId){
    c.tripId=round+'/'+c.id;c.generation=0;c.mileage=0;
    if(serviceId)c.serviceId=serviceId;
    if(c.residentId!=null){
      // The baseline owns appearance across rooms. Each room keeps its
      // own trajectory once the car is admitted, including after contact.
      c.tripId='region/'+c.residentId+'/'+c.sourceTrip;
      c.generation=residentGeneration[c.residentId]++;
      c.profileId=c.id;
      c.plate='WR'+c.residentId.toString(36).toUpperCase().padStart(5,'0');
    }else if(profiles){
      const purpose=serviceId?'scheduled':TRUCK_TYPES.has(c.type)?'freight':'private';
      const profile=profiles.start(c.tripId,c,purpose);
      if(!profile)return false;
      c.profileId=profile.id;c.plate=profile.plate;
      c.style=profile.style;c.preference=profile.preference;
      c.pace=c.basePace=profile.basePace;
      c.speed=Math.min(8,c.trip.edges[0].limit*c.pace/3.6,c.cap??Infinity);
    }
    let distance=0;
    for(const [i,e] of c.trip.edges.entries()){e.index=i;e.meter=distance;distance+=e.length}
    // Every driver keeps the saved centreline of its trip. A window rebuild
    // or a change of trip source then continues the same car on the new sample
    // numbers instead of clearing the road.
    c.journey=journeyFor(graph,c.trip);
    coarse(c,0);
    population.push(c);
    return true;
  }

  function sameRoad(road,point){
    return road.id===point.way&&(road.structure??0)===(point.layer??0);
  }
  // A route anchor is an offline road position, not a local sample number.
  function corridor(row,approach,budget,after=-1){
    for(const anchor of (row.ahead??[]).slice().reverse()){
      if(anchor.index!=null&&anchor.index<=after)continue;
      const targets=nearby(anchor.x,anchor.z,18,buffer,track).filter(i=>
        sameRoad(graph.roads[graph.samples[i].road],anchor));
      if(!targets.length)continue;
      const trip=directedTrafficTrip(graph,[],targets,{limit:1200,minLength:40,approach}).run(budget);
      if(trip)return {trip,anchor};
      if(budget.remaining<360)break;
    }
  }
  function bindCorridor(c,row,anchor){
    c.terminal=!!anchor.terminal;
    c.anchorIndex=anchor.index;
    c.extension=null;
    if(!c.busLine)return;
    c.nextStop=0;
    c.haltUntil=null;
    c.atStop=false;
    const line=lines.find(l=>l.label===c.busLine);
    const stations=[];
    for(const a of row.ahead??[]){
      if(!a.stop||a.index>anchor.index)continue;
      let best,dist=25;
      for(const e of c.trip.edges){
        if(!sameRoad(e.road,a))continue;
        const p=graph.samples[e.to].p,d=Math.hypot(p.x-a.x,p.z-a.z);
        if(d<dist){best=e;dist=d}
      }
      if(!best)continue;
      const meter=best.meter+best.length;
      if(meter>c.mileage+1&&meter>(stations.at(-1)?.meter??0))
        stations.push({meter,id:a.index,x:a.x,z:a.z,street:best.road.label});
    }
    c.serviceStops=row.purpose?stations:serviceStops(track,c.trip,line,row.direction!=='b');
    if(row.wait>0&&row.routeIndex===c.initialRouteIndex){
      c.haltUntil=serviceTime+row.wait;
      c.serviceStops.unshift({meter:c.mileage,id:row.routeIndex,x:c.x,z:c.z});
      c.speed=0;
      reportStop(c);
    }
  }
  // Match a directed centreline, never just the nearest road (overpasses).
  function admitResident(row,budget){
    const model=fleet.find(m=>m.type===row.type);
    if(!model||!ready(row.x,row.z))return;
    const fx=Math.sin(row.yaw),fz=Math.cos(row.yaw);
    let best=null,error=8;
    for(const i of nearby(row.x,row.z,32,buffer,track)){
      const a=graph.samples[i];
      if(!sameRoad(graph.roads[a.road],row))continue;
      for(const dir of [1,-1]){
        const e=trafficEdge(graph,i,dir);
        if(!e||e.fx*fx+e.fz*fz<.7)continue;
        const dx=row.x-a.p.x,dz=row.z-a.p.z;
        const offset=Math.max(0,Math.min(e.length-.001,dx*e.fx+dz*e.fz));
        const d=Math.hypot(dx-e.fx*offset,dz-e.fz*offset);
        if(d<error){best={i,dir,offset};error=d}
      }
    }
    if(!best)return;
    const line=row.type==='bus'&&lines.find(l=>l.label===row.line);
    const fixedRoute=!!(line||row.purpose);
    const segment=fixedRoute&&corridor(row,{from:best.i,dir:best.dir},budget);
    const trip=fixedRoute?segment?.trip:planTrip(graph,best.i,best.dir,random,[],1200,null,budget);
    if(!trip||trip.length-best.offset<40)return;
    const c={id:0x40000000+row.id,residentId:row.id,sourceTrip:row.tripId,
      fixedRoute,purpose:row.purpose,routeDestination:row.destination,initialRouteIndex:row.routeIndex,
      latestSource:{...row,received:elapsed},
      type:model.type,halfWidth:model.halfWidth,halfLength:model.halfLength,rearLength:model.rearLength,
      mass:massOf?.(model.type),style:row.id%12,preference:(row.id*.61803398875)%1,
      trip,origin:best.i,destination:trip.edges.at(-1).to,pace:.95,basePace:.95,
      cap:npcSpeedCaps[row.type]?npcSpeedCaps[row.type]/3.6:null,speed:Math.max(0,row.speed),
      index:0,offset:best.offset,updated:elapsed,path:null,still:0,indicator:0,braking:false};
    if(register(c)){
      if(line){
        c.busLine=line.label;c.direction=row.direction;
        c.serviceId=row.serviceId??line.label+'/'+(row.direction?row.direction+'/':'')+c.tripId;
      }
      if(segment)bindCorridor(c,row,segment.anchor);
      activeResidents.set(row.id,c);
      onEvent?.({type:'spawn',id:c.id,tripId:c.tripId,reason:'regional-handoff'});
    }
  }

  function depart(budget){
    cursor=(cursor+(origins.length<=64?1/origins.length:.61803398875))%1;
    const origin=origins[Math.floor(cursor*origins.length)];
    if((departed.get(origin)??-Infinity)>elapsed-6)return demand?.result(origin,'cooldown');
    if(shared&&automatic&&random()>demand.load(origin))return demand.result(origin,'hour');
    const road=track.roads[graph.samples[origin].road];
    const dir=road.oneway||origin===road._start?1:origin===road._end?-1:random()<.5?1:-1;
    const model=trafficModelFor(random(),road,originStreets[origin]??0,hourNow);
    // Exponential trip lengths favour nearby addresses but allow long journeys.
    // 重卡是干线长途：目标里程拉长（SH1 一类线运输的日常）。
    const goal=(120-1200*Math.log1p(-random()))*(TRUCK_TYPES.has(model.type)?2.4:1);
    const trip=planTrip(graph,origin,dir,random,[],goal,stops,budget);
    if(!trip)return demand?.result(origin,'route');
    const pace=.84+random()*.145;
    const cap=model.type in npcSpeedCaps?npcSpeedCaps[model.type]/3.6:Infinity;
    const c={id:nextId++,origin,destination:trip.edges.at(-1).to,trip,pace,basePace:pace,
      type:model.type,rearLength:model.rearLength,halfLength:model.halfLength,halfWidth:model.halfWidth,mass:massOf?.(model.type),
      style:Math.floor(random()*12),preference:random(),speed:Math.min(8,trip.edges[0].limit*pace/3.6,cap),
      cap:cap===Infinity?null:cap,
      still:0,indicator:0,braking:false,index:0,offset:0,updated:elapsed,path:null};
    if(!register(c))return demand.result(origin,'pool');
    demand?.result(origin,null,c);
    departed.set(origin,elapsed);
    onEvent?.({type:'spawn',id:c.id,reason:'departure'});
  }

  // 按时刻表发一班巴士：从线路一端的端点站出发，终点固定为另一端。
  // 时刻表是服务承诺：人口上限放宽 3 个名额，不被普通车流配额挤掉。
  function departScheduled(st,budget,goal){
    if(population.length>=goal+3)return false;
    const fromA=st.rot%2===1;
    const pool=fromA?st.a:st.b,dests=fromA?st.b:st.a;
    // Depart from the registered terminus. Treating every address as an
    // interchangeable start let the shortest route skip whole city stops.
    st.pending??=directedTrafficTrip(track,[pool[0]],dests);
    const trip=st.pending.run(budget);
    if(trip===undefined)return;
    st.expansions=st.pending.expansions;
    st.pending=null;
    st.rot=(st.rot+1)%8;
    if(!trip){st.unavailable='route';demand?.result(pool[0],'route');return false}
    st.unavailable=null;
    const origin=trip.edges[0].from;
    const model=fleet.find(m=>m.type==='bus'),pace=.88+random()*.1;
    const cap=npcSpeedCaps.bus/3.6;
    const c={id:nextId++,origin,destination:trip.edges.at(-1).to,trip,pace,basePace:pace,type:'bus',
      halfLength:model.halfLength,halfWidth:model.halfWidth,mass:massOf?.('bus'),
      style:5,preference:random(),speed:Math.min(8,trip.edges[0].limit*pace/3.6,cap),cap,
      busLine:st.label,haltAt:null,haltUntil:null,
      still:0,indicator:0,braking:false,index:0,offset:0,updated:elapsed,path:null};
    if(!register(c,[st.label,fromA?'a':'b',Math.round(st.next*3600)].join('/'))){
      demand.result(origin,'pool');return false;
    }
    demand?.result(origin,null,c);
    c.serviceStops=serviceStops(track,trip,st,fromA);
    c.nextStop=0;
    onEvent?.({type:'spawn',id:c.id,tripId:c.tripId,serviceId:c.serviceId,reason:'scheduled-departure'});
    return true;
  }

  function reportStop(c){
    const atStop=c.haltUntil!=null;
    if(!!c.atStop===atStop)return;
    c.atStop=atStop;
    const station=c.serviceStops[c.nextStop];
    onEvent?.({type:atStop?'bus-stop':'bus-leave',time:serviceTime,id:c.id,tripId:c.tripId,serviceId:c.serviceId,
      stop:station?.id,street:station?.street,x:c.x,y:c.y,z:c.z,speed:c.speed});
    if(!atStop)c.nextStop++;
  }
  function serviceTravel(c,travel){
    if(c.serviceStops?.[c.nextStop]){
      if(c.haltUntil!=null&&serviceTime+1e-8>=c.haltUntil){c.haltUntil=null;reportStop(c)}
      const distance=c.serviceStops[c.nextStop]?.meter-c.mileage;
      if(distance<=travel||c.haltUntil!=null){
        c.haltUntil??=serviceTime+10;
        c.speed=0;
        travel=Math.max(0,distance);
      }
    }
    return travel;
  }
  const parked=new Map();
  function checkExit(c,players){
    if(c.body||c.impact||c.overtake||c.busLine||c.trailer||!c.trip||c.trip.partial||!Number.isInteger(c.destination)||
      c.checkBlockAt>elapsed)return;
    c.checkBlockAt=elapsed+.5;
    const path=c.path,node=path.nodes.find(n=>n.at>c.at+Math.max(20,c.speed*2));
    if(!node||node.at>c.at+120)return;
    const index=node.edge.index,exit=path.edges[index+1];
    if(!exit)return;
    let blocker;
    for(const p of players){
      if((parked.get(p.id)?.since??Infinity)>elapsed-8)continue;
      if(path.points.slice(exit.first,exit.first+16).some(q=>q.at<node.at+35&&
        Math.abs(q.y-p.y)<1.6&&Math.hypot(q.x-p.x,q.z-p.z)<1.8)){
        blocker=parked.get(p.id);break;
      }
    }
    const key=Math.min(exit.from,exit.to);
    if(!blocker&&!track.reports?.segments.get(key)?.closed)return;
    let search;
    reestimate.enqueue(c.id,budget=>{
      if(c.path!==path||c.body||c.impact||c.overtake||node.at-c.at<15||
        !(track.reports?.segments.get(key)?.closed||blocker&&parked.get(blocker.id)===blocker))
        return {reason:'cleared'};
      if(!search){
        const segments=new Map(track.reports?.segments);
        segments.set(key,{closed:true});
        const local=Object.create(track,{reports:{value:{segments}}});
        search=directedTrafficTrip(local,[],[c.destination],{approach:node.edge,limit:12000,minLength:1});
      }
      const result=search.run(budget);
      if(result===undefined)return {pending:true};
      if(!result||result.edges.some(e=>track.reports?.segments.get(Math.min(e.from,e.to))?.closed))
        return {reason:'no-legal-route'};
      const edges=path.edges.slice(0,index).map(e=>({...e}));
      result.edges[0].lane=node.edge.lane;
      edges.push(...result.edges);
      edges.forEach((e,i)=>e.index=i);
      const next=laneGeometry(track,edges,lanePath,()=>c.preference);
      const pose={...c,path:next};
      trafficPose(pose);
      if(Math.hypot(pose.x-c.x,pose.z-c.z,pose.y-c.y)>.01)return {reason:'lane-shift'};
      c.trip={edges,length:edges.reduce((n,e)=>n+e.length,0),partial:false};
      c.journey=journeyFor(graph,c.trip);
      c.path=next;
      trafficPose(c);
      return {reason:'diverted'};
    },elapsed);
  }
  function queueDetour(c,start,blocked){
    if(c.busLine||c.trip.partial)return;
    const key=Math.min(blocked.from,blocked.to);
    let search;
    reestimate.enqueue(c.id,budget=>{
      if(c.path||!c.trip||!track.reports?.segments.get(key)?.closed)return {reason:'cleared'};
      search??=directedTrafficTrip(track,[start],[c.destination],{limit:12000,minLength:1});
      const result=search.run(budget);
      if(result===undefined)return {pending:true};
      return result?{route:result.edges}:{reason:'no-legal-route'};
    },elapsed);
  }
  function coarse(c,dt){
    const edges=c.trip.edges;
    let e=edges[c.index];
    const reports=track.reports?.segments;
    if(reports?.get(Math.min(e.from,e.to))?.closed){
      if(c.offset<=.05)queueDetour(c,e.from,e);
      c.speed=0;c.updated=elapsed;return true}
    c.speed=Math.min(c.speed+2*dt,cruiseSpeed(c,e.limit,e.road.roundabout));
    let travel=dt*c.speed;
    if(c.serviceStops)travel=serviceTravel(c,travel);
    c.offset+=travel;
    while(c.offset>=e.length){
      const next=edges[c.index+1];
      if(next&&reports?.get(Math.min(next.from,next.to))?.closed){
        queueDetour(c,next.from,next);
        c.offset=e.length;c.speed=0;break;
      }
      c.offset-=e.length;
      if(++c.index===edges.length){
        if(!c.trip.partial)return false;
        c.mileage=c.trip.length+c.offset;
        detach(c);
        return advanceJourney(c,0);
      }
      e=edges[c.index];
      if(reports?.get(Math.min(e.from,e.to))?.closed){c.offset=0;c.speed=0;break}
    }
    c.speed=Math.min(c.speed,cruiseSpeed(c,e.limit,e.road.roundabout));
    c.mileage=(e.meter??0)+c.offset*(e.scale||1);
    c.yaw=Math.atan2(e.fx,e.fz);
    // Steady-state updates of distant vehicles read the packed samples
    // directly, without allocating two point wrappers for each update.
    const packed=track.positions;
    if(packed){
      const k=e.from*4;
      c.x=packed[k]+c.offset*e.fx;c.z=packed[k+2]+c.offset*e.fz;
      c.y=packed[k+1]+(packed[e.to*4+1]-packed[k+1])*c.offset/e.length;
    }else{
      const p=graph.samples[e.from].p,q=graph.samples[e.to].p;
      c.x=p.x+c.offset*e.fx;c.z=p.z+c.offset*e.fz;c.y=p.y+(q.y-p.y)*c.offset/e.length;
    }
    if(c.serviceStops)reportStop(c);
    c.updated=elapsed;
    return true;
  }

  function promote(c,pass){
    // A window replacement can rebuild the same approach mid-merge.
    const entry=c.trip.edges[0].meter===0?c.laneStart:null;
    const path=c.path=laneGeometry(track,c.trip.edges,lanePath,()=>c.preference,entry);
    const e=path.edges[c.index];
    c.at=e.start+(e.end-e.start)*c.offset/e.length;
    c.ptr=e.first;
    c.overtake=restoreOvertake(c,e,pass);
    if(c.serviceStops){
      c.haltAt=[];
      while(c.serviceStops[c.nextStop]?.meter<c.mileage-1)c.nextStop++;
      for(const stop of c.serviceStops.slice(c.nextStop)){
        const segment=path.edges.find(e=>e.meter+e.length*(e.scale||1)>=stop.meter);
        if(!segment)break;
        const f=Math.max(0,(stop.meter-segment.meter)/(segment.length*(segment.scale||1)));
        c.haltAt.push(segment.start+(segment.end-segment.start)*f);
      }
    }
    trafficPose(c);
    const point=path.points[c.ptr];
    c.speed=Math.min(c.speed,speedingDriver(c)?Math.min(point.fastCap,point.safetyCap*c.pace):point.cap,c.cap??Infinity);
  }

  function dropLaneReservations(c){
    // A pass can reference both the old lane graph and a waiting vehicle.
    c.tailPass=c.turnSpace=c.nodeSpace=c.linkWait=c.clearUntil=c.clearPast=c.crossPast=null;
    c.overtake=null;c.blockedFor=c.retryPassAt=0;
    c.mergePass=false;
    c.checkLinkAt=c.checkExitAt=c.tailCheckAt=c.spaceCheckAt=c.nodeCheckAt=c.ringCheckAt=0;
  }
  function demote(c){
    const e=c.edge;
    c.index=e.index;
    c.offset=e.length*Math.min(1,Math.max(0,(c.at-e.start)/(e.end-e.start||1)));
    if(c.body){c.body=null;c.speed=0}
    dropLaneReservations(c);
    c.path=c.roadPlane=c.impact=c.trailer=null;
    c.updated=elapsed;
  }

  function detach(c){
    dropLaneReservations(c);
    c.trip=c.edge=c.path=c.roadPlane=null;
    c.origin=c.destination=c.index=c.ptr=null;
    c.updated=elapsed;
  }
  function saveMileage(c){
    const e=c.edge;
    if(!c.path||!e||!Number.isFinite(e.meter))return;
    const along=Math.max(0,Math.min(1,(c.at-e.start)/(e.end-e.start||1)));
    c.mileage=Math.max(c.mileage,e.meter+along*e.length*(e.scale||1));
  }
  function retrack(next){
    retrackAt=elapsed;
    reestimate.clear();
    track=next;graph=graphForTrips(track);size=track.samples.length;
    origins.length=originStreets.length=0;
    departed.clear();stops.clear();demand?.bind(track);
    for(const line of lines){line.a.length=line.b.length=0;line.pending=null}
    addresses?.rewind?.();
    addresses?.(512,addAddress);
    cars.length=rendered.length=0;
    for(const c of population){
      const detailed=!!c.path;
      saveMileage(c);
      const previous=detailed&&{x:c.x,y:c.y,z:c.z,yaw:c.yaw,speed:c.speed,blockedFor:c.blockedFor};
      const pass=saveOvertake(c);
      const updated=c.updated;
      detach(c);
      // Keep the saved centreline for distant trips. Reconstruct lane edges
      // near a player, or now if a timetable or an incident needs the road.
      if(!detailed)c.updated=updated;
      if(!detailed&&!c.busLine&&!track.reports?.segments?.size)continue;
      if(!bindJourney(c,graph,nearby))continue;
      if(detailed){
        promote(c,pass);
        Object.assign(c,previous);
        cars.push(c);
      }
    }
  }
  // A window rebuild replaced the track: continue every car on the new sample
  // numbers. Distant trips keep their saved centreline; a car under a player
  // keeps its pose, block timer and an overtake in progress.
  function rebind(next){
    if(track===next)return false;
    retrack(next);
    return true;
  }
  // A solo driver crossed the boundary of the trip region. The same cars keep
  // driving; only the source of new journeys changes, so the road never empties
  // at the boundary. Entering the region adopts the shared rulebook in place:
  // existing local trips are registered as profiles so their later events and
  // removal are attributed like any other scheduled car.
  function switchRegion(next,resident){
    if(role==='host'||typeof resident!=='boolean')return false;
    if(resident&&!shared){
      demand=trafficDemand();demand.bind(track);
      profiles=trafficProfiles(profileCapacity);
      residentGeneration??=new Uint16Array(8192);
      shared=true;
      for(const c of population)if(c.tripId!=null){
        const profile=profiles.start(c.tripId,c,
          c.serviceId?'scheduled':TRUCK_TYPES.has(c.type)?'freight':'private');
        if(profile){c.profileId=profile.id;c.plate=profile.plate}
      }
      // Origins registered under the local generator carry no demand zone yet.
      if(origins.length)for(const o of origins){
        const s=graph.samples[o];
        demand.origin(o,s,track.roads[s.road]);
      }
    }
    regional=resident;
    pendingResidents.clear();
    if(resident)residentTime=-1;
    // No baseline owns the residents any more: none may be handed back to it
    // as "aligned" in the seconds after the last update.
    else for(const car of activeResidents.values())if(car.latestSource)car.latestSource.received=-Infinity;
    retrack(next);
    return true;
  }

  // A replacement host has a different set of local sample indices. Bind
  // transferred journeys on its own roads, just as for a physical window move.
  function saveHandover(saveBody){
    if(!regional)return;
    const rank=c=>c.body||c.impact?0:c.busLine?1:c.path?(c.still?2:3):4;
    const selected=population.filter(c=>c.residentId!=null&&c.journey)
      .sort((a,b)=>rank(a)-rank(b)||a.id-b.id).slice(0,192);
    return {serviceEpoch,cars:selected.map(c=>packTrafficCar(c,saveBody)),completed:[...completedResidents].slice(-384)};
  }
  function restoreHandover(state,now,sim,restoreBody){
    if(!regional||population.length||!Array.isArray(state?.cars))return 0;
    serviceTime=now;
    // The latest checkpoint can predate a service-clock change. Compare
    // with the actual room epoch on the first step, even after promotion.
    if(Number.isSafeInteger(state.serviceEpoch))serviceEpoch=state.serviceEpoch;
    if(Array.isArray(state.completed))for(const pair of state.completed.slice(-384)){
      if(Array.isArray(pair)&&Number.isInteger(pair[0])&&pair[0]>=0&&pair[0]<8192&&Number.isSafeInteger(pair[1]))
        completedResidents.set(pair[0],pair[1]);
    }
    for(const row of state.cars.slice(0,192)){
      if(!row||activeResidents.has(row.residentId))continue;
      const model=fleet.find(m=>m.type===row.type);
      const c=unpackTrafficCar(row,model);
      if(!c||c.sourceTrip<=(completedResidents.get(c.residentId)??-1))continue;
      c.mass=massOf?.(c.type);
      c.cap=npcSpeedCaps[c.type]?npcSpeedCaps[c.type]/3.6:null;
      if(row.detailed&&cars.length<detailCapacity&&bindJourney(c,graph,nearby)){
        const pose={x:c.x,y:c.y,z:c.z,yaw:c.yaw,speed:c.speed,trailer:c.trailer};
        promote(c,row.overtake);
        Object.assign(c,pose);
        c.fx=Math.sin(c.yaw);c.fz=Math.cos(c.yaw);
        if(row.body&&sim?.SPEC_BASE[c.type]){
          const body={spec:sim.SPEC_BASE[c.type],position:{x:c.x,y:c.y,z:c.z},yaw:c.yaw,
            speed:c.speed,refY:c.y,trackIndex:c.edge.from,trailer:c.trailer};
          if(restoreBody(body,row.body,sim))c.body=body;
        }
        cars.push(c);
      }
      population.push(c);
      activeResidents.set(c.residentId,c);
      residentGeneration[c.residentId]=c.generation+1;
    }
    return population.length;
  }
  function tripCapacity(){
    return Math.min(Math.ceil(size/3),Math.ceil(origins.length/12),stops.size);
  }

  function tick(dt,time,car,mode,crossing,environment){
    const players=Array.isArray(car)?car:[{car,seat:car.seat??0,crossing}];
    return tickPlayers(dt,time,players,mode,environment);
  }
  function tickPlayers(dt,time,rows,mode,environment){
    serviceTime=time;
    const currentPlayers=rows.map(playerState);
    for(const [id,p] of parked)if(!currentPlayers.some(q=>q.id===id&&Math.abs(q.speed)<.1&&
      Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<.5))parked.delete(id);
    for(const p of currentPlayers)if(Math.abs(p.speed)<.1&&!parked.has(p.id))parked.set(p.id,{...p,since:elapsed});
    // At most four route searches per simulation step. A failed search remains
    // stopped and may be retried after the queue cooldown.
    for(const result of reestimate.drain({jobs:4,budget:2048,now:elapsed})){
      const c=population.find(row=>row.id===result.id);
      if(!c||!result.route?.length)continue;
      result.route.forEach((e,i)=>e.index=i);
      c.trip={edges:result.route,length:result.route.reduce((n,e)=>n+e.length,0),partial:false};
      c.laneStart=null;
      c.index=0;c.offset=0;c.mileage=0;c.journey=journeyFor(graph,c.trip);
      const p=graph.samples[c.trip.edges[0].from].p;
      c.x=p.x;c.y=p.y;c.z=p.z;c.updated=elapsed;
    }
    const conditions=trafficConditions(mode,environment);
    if(environment?.hour!=null){
      hourNow=Math.floor(environment.hour);
      // 世界时钟锚定：首帧直接取当前时刻；跨日回绕补 24 h。hoursTotal 是
      // 不回绕的绝对游戏小时，时刻表按它连续推班。
      if(shared&&Number.isFinite(environment.serviceHour)){
        hoursTotal=environment.serviceHour;
        if(serviceEpoch!==environment.serviceEpoch||previousMode==='off'&&mode!=='off'){
          if(regional&&serviceEpoch!==undefined&&serviceEpoch!==environment.serviceEpoch){
            // Dialling the service clock backwards makes earlier departures
            // eligible again. Preserve visible cars until their own journey ends.
            pendingResidents.clear();
            completedResidents.clear();
            for(const car of activeResidents.values())car.previousSchedule=true;
          }
          serviceEpoch=environment.serviceEpoch;
          for(const st of lines){st.next=null;st.pending=null}
        }
      }else if(prevHour==null)hoursTotal=environment.hour;
      else{
        if(environment.hour+1e-6<prevHour)hoursTotal+=24;
        hoursTotal+=environment.hour-prevHour;
      }
      prevHour=environment.hour;
    }
    previousMode=mode;
    if(dt>0&&conditions.goal&&addresses)addresses(512,addAddress);
    const capacity=tripCapacity();
    const goal=shared&&(mode==='auto'||mode==='live')?
      Math.min(conditions.goal,demand.goal(capacity,environment?.hour??12,conditions.caution)):
      Math.min(conditions.goal,capacity);
    // A rebuilt window re-registers its address stops over the next seconds. An
    // empty catalogue right then does not mean the map has no addresses.
    if(!goal&&!shared&&(mode==='off'||elapsed-retrackAt>=3)){
      for(const c of population)onEvent?.({type:'remove',id:c.id,reason:mode==='off'?'traffic-off':'no-capacity'});
      rendered.length=cars.length=population.length=0;previousPlayers.clear();movedSeats=[];return;
    }
    if(dt<=0)return;
    automatic=mode==='auto'||mode==='live';
    caution=conditions.caution;
    elapsed+=dt;
    const players=currentPlayers.sort((a,b)=>a.seat-b.seat);
    if(!players.length)return;
    movedSeats=players.filter(p=>{
      const previous=previousPlayers.get(p.seat);
      return !previous||distance2(p,previous)>80**2;
    }).map(p=>p.seat);
    previousPlayers=new Map(players.map(p=>[p.seat,p]));
    // Connected groups reserve a single share even with coincident drivers.
    for(const p of players){
      p.enter=Math.max(350,Math.min(525,Math.abs(p.speed)*6+230));
      p.group=p.seat;
    }
    for(const a of players)for(const b of players){
      if(a.group>=b.group||distance2(a,b)>(a.enter+b.enter)**2)continue;
      const old=b.group;
      for(const p of players)if(p.group===old)p.group=a.group;
    }
    function within(c,margin){
      for(const p of players)if(distance2(c,p)<(p.enter+margin)**2)return true;
      return false;
    }
    // 接任降级的区域车不得穿过停驻玩家：行程前方近处被占时停住保持受阻计数，
    // 继续等窗口绑定回到详细层；90 秒仍绑不上才放行走完（兜底不永久卡死）。
    // 判定按行程走廊：采样点行进方向前方 1 m、横向 2.2 m 内算占道——停放玩家
    // 允许偏离车道中心，对向车道 3.5 m 横向天然排除。
    function heldBehindPlayer(c,dt){
      const pts=c.journey.points,end=Math.min(c.journey.length,c.mileage+16);
      let ahead=false;
      for(let s=Math.ceil(c.mileage)+1;s<=end&&!ahead;s+=2){
        const k=s*4,x=pts[k],z=pts[k+2],k2=(s+2)*4,nx=pts[k2],nz=pts[k2+2];
        if(!Number.isFinite(nx))break;
        // 行程点密度随路网而异：只看车头 16 m 内 physically 邻近的采样点
        if(Math.hypot(x-c.x,z-c.z)>16)break;
        const hx=nx-x,hz=nz-z,h=Math.hypot(hx,hz)||1;
        for(const p of players){
          if(Math.abs(p.speed)>.5)continue;
          const dx=p.x-x,dz=p.z-z;
          // 玩家必须就在该采样点上（前 2.5 m、横 2.2 m），远处同线不算
          const alongP=(dx*hx+dz*hz)/h,latP=Math.abs(dx*hz-dz*hx)/h;
          if(alongP>-1&&alongP<2.5&&latP<2.2){ahead=true;break}
        }
      }
      if(!ahead){c.holdSince=null;return false}
      c.blockedFor=Math.min((c.blockedFor||0)+dt,queueSeconds);
      c.holdSince??=elapsed;
      return elapsed-c.holdSince<90;
    }
    // 玩家可能看得见：近距全细节（<enter 半径）之外，远景 LOD 一直渲染到 1040m。
    function seenBy(c){
      for(const p of players)if(distance2(c,p)<1040**2)return true;
      return false;
    }
    // 到站不再凭空消失：视野内的车走完行程后，从到达节点按到达方向续规划一段新行程
    // （与发车同一规划器、同一预算池；行程终点同样是地址站），位置连续、直接接着开。
    // 规划失败（死路/预算尽）或已出所有玩家视野才按原逻辑移除。巴士须停靠终点站，不续程。
    function continueTrip(c,budget){
      if(!seenBy(c)||!conditions.goal||c.terminal||c.busLine&&!c.fixedRoute)return false;
      if(budget&&budget.remaining<64)return false;
      // Window eviction can leave only the saved centreline at trip end.
      const edge=c.trip?.edges.at(-1);
      if(!Number.isInteger(edge?.to))return false;
      // Outside the trip region no baseline feeds a resident. Its car carries
      // on like any other driver instead of stopping dead at the boundary.
      if(regional&&c.residentId!=null&&!c.fixedRoute&&
        (c.latestSource?.tripId!==c.sourceTrip||elapsed-c.latestSource.received>6))return false;
      let trip,segment;
      if(c.fixedRoute){
        const src=c.extension??c.latestSource;
        if(src?.tripId!==c.sourceTrip)return false;
        segment=corridor(src,{from:edge.to,dir:edge.dir},budget,c.anchorIndex);
        trip=segment?.trip;
      }else{
        const goal=(120-1200*Math.log1p(-random()))*(TRUCK_TYPES.has(c.type)?2.4:1);
        trip=planTrip(graph,edge.to,edge.dir,random,[],goal,stops,budget);
      }
      if(!trip)return false;
      let distance=0;
      for(const [i,e] of trip.edges.entries()){e.index=i;e.meter=distance;distance+=e.length}
      c.trip=trip;
      c.destination=trip.edges.at(-1).to;
      c.journey=journeyFor(graph,trip);
      // Only an already detailed driver has an occupied lane to preserve.
      // Post-impact displacement is applied independently by trafficPose.
      c.laneStart=c.path?{x:c.x-(c.impact?.x||0),y:c.y,z:c.z-(c.impact?.z||0),fx:c.fx,fz:c.fz}:null;
      c.mileage=0;c.station=0;c.index=0;c.offset=0;c.at=0;c.ptr=0;c.updated=elapsed;
      if(segment)bindCorridor(c,c.extension??c.latestSource,segment.anchor);
      if(c.path){c.path=c.roadPlane=null;dropLaneReservations(c)}
      return true;
    }
    // Manual reductions retire distant trips first. Automatic demand only
    // regulates new journeys so existing queues survive a change of weather.
    // Address capacity starts at zero on a new map. It limits departures,
    // while the host's actual setting limits the trips already on the road.
    // goal=0（traffic=off）沿用近距豁免（within(c,40)）：玩家身边的车、尤其停靠中的
    // 巴士不就地清场，玩家走远/车开远后自然清掉；真正的需求收缩（goal>0）才用远景
    // 视野豁免（seenBy，1040m），避免调低车流时把远处可见的车变没。
    const hiddenOnly=conditions.goal>0;
    if(shared&&!automatic&&population.length>conditions.goal){
      let retire=Math.min(population.length-conditions.goal,Math.max(1,Math.ceil(90*dt))),keep=0;
      for(const c of population){
        if(retire&&!c.body&&!c.impact&&!(hiddenOnly?seenBy(c):within(c,40))){
          retire--;
          onEvent?.({type:'remove',id:c.id,tripId:c.tripId,serviceId:c.serviceId,reason:'demand-reduction'});
        }else population[keep++]=c;
      }
      population.length=keep;
    }
    if(!automatic&&!shared&&population.length>goal){
      let excess=population.length-goal,keep=0;
      for(const c of population){
        if(excess&&!c.path&&!seenBy(c)){excess--;onEvent?.({type:'remove',id:c.id,reason:'demand-reduction'});continue}
        population[keep++]=c;
      }
      population.length=keep;
    }
    // 时刻表排班先于普通出发：时刻表是服务承诺，用独立小预算，
    // 不与普通车流的搜索配额竞争（traffic=off 时无目标不发班）。
    if(!regional&&conditions.goal&&hoursTotal>0){
      // 只有真正到点的班次才消耗预算（每 tick 每线最多 2 班）；长线（跨城 70 路）
      // 一次规划可扫过上千条边，预算与普通出发同量级但互不挤占。
      const busBudget={remaining:2048};
      for(const st of lines){
        if(!st.a.length||!st.b.length)continue;
        st.next??=nextBusHour(st,hoursTotal);
        if(hoursTotal+1e-9<st.next)continue;
        const slot=st.label+'/'+Math.round(st.next*3600);
        if(shared&&dispatched.has(slot)){
          st.next=nextBusHour(st,Math.max(hoursTotal,st.next)+1/3600);
          continue;
        }
        const result=departScheduled(st,busBudget,goal);
        if(result!==undefined){
          if(shared&&result)dispatched.add(slot);
          st.next=nextBusHour(st,Math.max(hoursTotal,st.next)+1/3600);
        }
      }
    }
    // Reserve a full search before starting so busy ticks don't bias trips short.
    // Failed searches and discarded tails consume the same budget as successful ones.
    const budget={remaining:2048};
    if(regional){
      if(!conditions.goal)pendingResidents.clear();
      let attempts=0;
      for(const [id,row] of pendingResidents){
        if(attempts++>=4||budget.remaining<360)break;
        pendingResidents.delete(id);
        // Stable nested density selections. The same vehicle is never
        // re-created by a second observer, a stream refresh or a weather tick.
        if((!row.line&&(Math.imul(id,4051)&8191)>=conditions.goal)||activeResidents.has(id)||!within(row,70))continue;
        admitResident(row,budget);
      }
    }
    for(let k=0;!regional&&k<Math.min(64,stops.size)&&population.length<goal;k++){
      if(budget.remaining<addressEdgeLimit)break;
      depart(budget);
    }
    const local=[];
    let live=0;
    for(const c of population){
      if(c.residentId!=null&&!c.body&&!c.impact&&!c.path&&!within(c,100)){
        // Hand back only an aligned trajectory. A diverged trip remains
        // locally simulated to its destination; it never mutates other rooms.
        const src=c.latestSource;
        const edge=c.trip?.edges[c.index];
        const aligned=src&&elapsed-src.received<2.5&&c.sourceTrip===src.tripId&&
          edge&&sameRoad(edge.road,src)&&Math.abs((c.x-src.x)*edge.fx+(c.z-src.z)*edge.fz)<15&&
          Math.hypot(c.x-src.x,c.z-src.z)<20&&Math.cos(c.yaw-src.yaw)>.94&&Math.abs(c.speed-src.speed)<5;
        if(aligned){
          onEvent?.({type:'remove',id:c.id,tripId:c.tripId,reason:'regional-return'});
          continue;
        }
      }
      if(!c.trip&&!c.path&&c.journey){
        const age=elapsed-c.updated;
        if(!c.busLine&&age<.4&&!within(c,45)){population[live++]=c;continue}
        if(c.basePace!=null)c.pace=c.basePace*(1-.17*caution);
        // 停滞只跳过推进：窗口绑定重试照常执行，绑回详细层即恢复绕行排队
        const held=heldBehindPlayer(c,dt);
        if(!held&&!advanceJourney(c,age,c.serviceStops?serviceTravel:null)){
          if(continueTrip(c,budget)){population[live++]=c;continue}
          onEvent?.({type:'remove',id:c.id,reason:'arrival'});continue;
        }
        if(c.serviceStops&&!held)reportStop(c);
        c.updated=elapsed;
        if(!within(c,40)||!bindJourney(c,graph,nearby)){
          population[live++]=c;continue;
        }
        c.holdSince=null;
      }
      if(c.basePace!=null){
        const e=c.path?c.edge:c.trip.edges[c.index];
        c.pace=c.basePace*(1-.17*caution)*(track.reports?.segments.get(Math.min(e.from,e.to))?.factor??1);
      }
      if(c.path){
        if(!c.body&&c.path.length-c.at<.4&&c.trip?.partial){
          c.mileage=c.trip.length;detach(c);population[live++]=c;continue;
        }
        if(!c.body&&c.path.length-c.at<.4){
          // 目视范围内的车到目的地不消失：续程后原地重建车道路径（新路径起点＝当前位置，
          // 不占每帧 2 台的晋升名额，也没有闪烁窗口），失败才移除。不 continue——
          // 让流程落到下面的 local.push，本帧继续留在 cars 里渲染。
          if(!continueTrip(c,budget)){onEvent?.({type:'remove',id:c.id,reason:'arrival'});continue}
          promote(c);
        }
        if(!c.body&&!c.impact&&!within(c,40))demote(c);
      }else{
        const age=elapsed-c.updated;
        if(age>=.4||c.haltUntil!=null||within(c,15)){
          if(!coarse(c,age)&&!continueTrip(c,budget)){onEvent?.({type:'remove',id:c.id,reason:'arrival'});continue}
        }
      }
      population[live++]=c;
      if(c.path||c.trip&&within(c,0))local.push(c);
    }
    population.length=live;
    // Rank by closest approach over the next three seconds. Contacts and
    // occupied crossings stay attached regardless of the camera direction.
    for(const c of local){
      let closest=Infinity,risk=Infinity;
      const edge=c.path?c.edge:c.trip.edges[c.index];
      const vx=edge.fx*c.speed,vz=edge.fz*c.speed;
      for(const p of players){
        const d=distance2(c,p);
        if(d<closest){closest=d;c.group=p.group}
        const dx=c.x-p.x,dz=c.z-p.z,rx=vx-p.fx*p.speed,rz=vz-p.fz*p.speed;
        const seconds=Math.min(3,Math.max(0,-(dx*rx+dz*rz)/(rx*rx+rz*rz||1)));
        risk=Math.min(risk,.45*d+.55*((dx+rx*seconds)**2+(dz+rz*seconds)**2));
      }
      const crossing=c.path?.nodes.some(n=>Math.abs(n.at-c.at)<n.width+(c.rearLength||c.halfLength)+2);
      c.priority=c.body||c.impact?-Infinity:crossing?-2e6:c.busLine?-1.5e6:risk-(c.path?55**2:0);
    }
    const order=(a,b)=>a.priority-b.priority||a.id-b.id;
    local.sort(order);
    cars.length=0;
    const arrivals=[];
    for(const c of local){
      if(!c.path&&c.retryAt>elapsed)continue;
      if(!c.body&&!c.impact&&!ready(c.x,c.z)){
        if(c.path)demote(c);
        waitForRoad(c,elapsed);
        continue;
      }
      if(c.path)cars.push(c);
      else{
        if(!safeTrafficArrival(c,players,occluded))continue;
        arrivals.push(c);
      }
    }
    // Reserve the best twelve per independent group. Interleave reserved
    // candidates so a busy city cannot exhaust every step's promotion budget.
    const shares=new Map();
    for(const c of [...cars,...arrivals].sort(order)){
      const index=shares.get(c.group)??0;
      shares.set(c.group,index+1);
      if(index<12&&shares.size<=4&&c.priority>=-1e6)c.priority=index*1000-1e6+c.group;
    }
    cars.sort(order);arrivals.sort(order);
    let promoted=0;
    for(const c of arrivals){
      if(!c.busLine&&promoted>=2)continue;
      if(cars.length>=detailCapacity&&order(c,cars.at(-1))>=0)break;
      promote(c);
      // A coarse trip has not reserved a turn or a lane change. Only
      // hand it to a lane driver outside those conflict zones.
      const crossing=c.path.nodes.some(n=>Math.abs(n.at-c.at)<n.width+(c.rearLength||c.halfLength)+3);
      const merging=c.path.changes.some(m=>c.at>m.start-5&&c.at<m.end+5);
      if(!ready(c.x,c.z)){demote(c);waitForRoad(c,elapsed);continue}
      if(crossing||merging||!safeTrafficArrival(c,players,occluded)||players.some(p=>obstructsEntry(c,p))||cars.some(b=>obstructsEntry(c,b))){
        demote(c);
        c.retryAt=elapsed+.65;
        continue;
      }
      if(cars.length>=detailCapacity)demote(cars.pop());
      let slot=cars.length;
      while(slot&&order(cars[slot-1],c)>0)slot--;
      cars.splice(slot,0,c);
      if(!c.busLine)promoted++;
    }
    demand?.detail(cars.length,promoted,detailCapacity);
    for(const c of cars)c.caution=caution;
    advanceTraffic(cars,players,track,time,dt,shared?onEvent:null);
    for(const c of cars){
      saveMileage(c);
      if(c.busLine)reportStop(c);
      else if(parked.size||track.reports?.segments.size)checkExit(c,players);
    }
  }
  function selectVisible(intersects,player={x:0,z:0},farTraffic=false){
    rendered.length=0;
    for(const c of cars)if(intersects(c))rendered.push(c);
    if(!farTraffic){
      for(const row of rendered)row.lod='near';
      return;
    }
    // Only the renderer sees distant trips. Keep physics and network membership unchanged.
    const coarseStart=rendered.length;
    for(const c of population){
      if(c.path||!Number.isFinite(c.y))continue;
      const d=distance2(c,player);
      if(d>150**2&&d<1040**2&&intersects(c))rendered.push(c);
    }
    const rows=trafficLodRows(rendered,player,{coarseStart});
    rendered.length=0;rendered.push(...rows.slice(0,trafficCapacity));
  }
  return {role,round,receiveResidents,residentRequests,fallbackToAddresses,saveHandover,restoreHandover,reestimate,get track(){return track},get elapsed(){return elapsed},get movedSeats(){return movedSeats},lines,rebind,switchRegion,get profiles(){return profiles},get demand(){return demand},population,cars,rendered,tripCapacity,selectVisible,tick,tickPlayers,leader:(nav,player)=>trafficLeader(cars,nav,player)};
}
