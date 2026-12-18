import {advanceTraffic,trafficLeader} from './traffic-control.mjs';
import {addressEdgeLimit,planTrip,laneGeometry,trafficPose} from './traffic-route.mjs';
import {BUS_LINES,headwayMinutes} from './traffic-schedule.mjs';

import {trailers,tailReach} from '../../simulation/vehicle-dynamics/articulation.mjs';
import {CAR_SHAPES} from '../../simulation/vehicle-dynamics/body-shapes.mjs';

// Relative in-game values, independent of paint, tuning and player selection.
// 商用车与拖拉机按新西兰路面占比取稀有值：房车与巴士高于跑车、低于私家车；
// 奶罐车最少（清晨班次），拖拉机只在乡村路生成（见 depart 的情境加权）。
export const trafficValues={
  e60535d:31,cl7:39,r53:26,e46330ci:35,e46330cd:42,e82135i:43,nb1:23,nb8:24,nc1:25,nc:27,
  nd:34,gti7:22,golf7r:38,prado14:30,dc5:58,eg6:32,gtir:75,evo3:88,e87120i:20,
  r1:149,cf450sr:66,zx820rr:122,
  gt93:105,tour01:37,sport95:115,saloon03:49,
  hybrid12:9,liftback10:11,city13:7,zc31s:1,utility16:19,
  sedan05:7,pickup15:17,van20:14,hiace200:7,f45tourer:18,e90:20,e90323:16,na8:24,
  fv2653:155,fp1640:170,sv650:74,gsxr750:138,vstrom650:93,mt03:57,monkey125:51,mc22:91,
  campervan:150,bus:160,logtruck:185,stocktruck:195,milktruck:215,containertruck:175,tractor:260,
  ek9:35,wrxsti:38,gr86:42,gryaris:48,s2000:53,broncoraptor:92,
  fit01:24,fit08:26,fit14:28,fit20:30,
  c6z06:95,m3g80:110,x6mf96:142,taycan:160,a3rally:185,f458italia:360,f458speciale:620
};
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
export const npcSpeedCaps={fv2653:90,fp1640:90,campervan:90,bus:80,logtruck:89,stocktruck:90,milktruck:85,containertruck:90,tractor:25};
const TRUCK_TYPES=new Set(['logtruck','stocktruck','milktruck','containertruck','fv2653','fp1640']);
// 情境抽取权重（相对基础 1/value 的乘子，按新西兰路面实况标定）：
// 原木/运畜车走乡村与林区干线；厢式货车集中在城市与港口周边的干道；
// 奶罐车是清晨收奶班次；房车是乡村旅游公路（城市 CBD 里很罕见）；
// 巴士只在城区线路；拖拉机只在乡村支路，慢速驶过城镇纯属顺路。
function contextWeights(road,streets,hour){
  const rank=road.rank,rural=streets<6,urban=streets>10;
  const ruralArterial=rank<=5?2.2:1;
  return {
    fv2653:rank<=3?5:rank<=5?1.6:0,
    fp1640:rank<=3?4.5:rank<=5?(urban?2:1):0,
    r1:urban?.65:1.2,cf450sr:urban?1.45:1,zx820rr:urban?.8:1.1,
    prado14:rural?1.6:1,r53:urban?1.3:.7,gti7:urban?1.4:1,golf7r:urban?1.2:1,
    mt03:urban?1.6:1,monkey125:rank<=1?0:urban?1.4:.4,mc22:urban?.8:1,
    sv650:urban?1.55:.95,gsxr750:rank<=5?1.2:.65,vstrom650:rural?1.9:.85,
    logtruck:(rural?1.3:urban?.35:1)*ruralArterial,
    stocktruck:rural?2.2:urban?.3:1,
    milktruck:(hour>=5&&hour<9?3.2:.25)*(rural?1.6:urban?.4:1),
    containertruck:urban?3:rank<=5?1.6:.3,
    campervan:(rural?2.6:urban?.15:1)*(hour>=9&&hour<17?1.4:1),
    bus:urban?1.6:rural?.25:.8,
    tractor:rural&&rank>=4?1.6:0,
  };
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
  if(Math.abs(c.y-b.y)>2)return false;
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

function playerState(car){
  const {x,y,z}=car.position;
  return {x,y,z,trailer:car.trailer,rearLength:car.spec?.rig&&tailReach(car.spec.rig),turning:car.roamTurning,fx:Math.sin(car.yaw),fz:Math.cos(car.yaw),speed:car.speed,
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
  return {samples,roads,streets:track.streets,junctionBySample:track.junctionBySample,get reports(){return track.reports}};
}

export function createTraffic({track,lanePath,random,ready,massOf,nearby,addresses}){
  const graph=graphForTrips(track),population=[],cars=[],rendered=[];
  let nextId=0,cursor=random(),elapsed=0,previousPlayer,opening=0;
  const size=track.samples.length;
  const buffer=[],origins=[],originStreets=[],stops=new Set(),departed=new Map();
  let automatic=false,caution=0,hourNow=12,hoursTotal=0,prevHour=null;
  // 巴士排班：线路端点在地址流里逐字匹配（nz-addr-*.gz 的真实街道名），
  // 两端都有候选才激活；班次按 traffic-schedule 的公开时刻表规律定时发车。
  const lines=BUS_LINES.map(l=>({...l,a:[],b:[],rot:0,next:null}));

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
    originStreets[best]=streets;
    stops.add(best);
    // 巴士线路端点登记：街道名逐字匹配（如 Lambton Quay），每端只收前几个候选。
    for(const st of lines){
      if(st.a.length>=6&&st.b.length>=6)continue;
      if(street===st.ends[0]){if(st.a.length<6)st.a.push(best)}
      else if(street===st.ends[1]){if(st.b.length<6)st.b.push(best)}
    }
    return true;
  }

  function depart(budget){
    cursor=(cursor+(origins.length<=64?1/origins.length:.61803398875))%1;
    const origin=origins[Math.floor(cursor*origins.length)];
    if((departed.get(origin)??-Infinity)>elapsed-6)return;
    const road=track.roads[graph.samples[origin].road];
    const dir=road.oneway||origin===road._start?1:origin===road._end?-1:random()<.5?1:-1;
    const model=trafficModelFor(random(),road,originStreets[origin]??0,hourNow);
    // Exponential trip lengths favour nearby addresses but allow long journeys.
    // 重卡是干线长途：目标里程拉长（SH1 一类线运输的日常）。
    const goal=(120-1200*Math.log1p(-random()))*(TRUCK_TYPES.has(model.type)?2.4:1);
    const trip=planTrip(graph,origin,dir,random,[],goal,stops,budget);
    if(!trip)return;
    departed.set(origin,elapsed);
    const pace=.84+random()*.145;
    const cap=model.type in npcSpeedCaps?npcSpeedCaps[model.type]/3.6:Infinity;
    const c={id:nextId++,origin,destination:trip.edges.at(-1).to,trip,pace,basePace:pace,
      type:model.type,rearLength:model.rearLength,halfLength:model.halfLength,halfWidth:model.halfWidth,mass:massOf?.(model.type),
      style:Math.floor(random()*12),preference:random(),speed:Math.min(8,trip.edges[0].limit*pace/3.6,cap),
      cap:cap===Infinity?null:cap,
      still:0,indicator:0,braking:false,index:0,offset:0,updated:elapsed,path:null};
    let i=0;
    for(const e of trip.edges)e.index=i++;
    coarse(c,0);
    population.push(c);
  }

  // 按时刻表发一班巴士：从线路一端的端点站出发，终点固定为另一端。
  // 时刻表是服务承诺：人口上限放宽 3 个名额，不被普通车流配额挤掉。
  function departScheduled(st,budget,goal){
    if(population.length>=goal+3)return false;
    st.rot=(st.rot+1)%8;
    const fromA=st.rot%2===0;
    const pool=fromA?st.a:st.b,dests=fromA?st.b:st.a;
    const origin=pool[st.rot%pool.length];
    const road=track.roads[graph.samples[origin].road];
    const dir=road.oneway||origin===road._start?1:origin===road._end?-1:1;
    const goalLen=st.goal*(.9+random()*.25);
    const destSet=new Set(dests);
    // 端点可能在目的地"后方"：正向找不到就反向再试一次。
    let trip=planTrip(graph,origin,dir,random,[],goalLen,destSet,budget);
    if(!trip)trip=planTrip(graph,origin,-dir,random,[],goalLen,destSet,budget);
    if(!trip)return false;
    const model=fleet.find(m=>m.type==='bus'),pace=.88+random()*.1;
    const cap=npcSpeedCaps.bus/3.6;
    const c={id:nextId++,origin,destination:trip.edges.at(-1).to,trip,pace,basePace:pace,type:'bus',
      halfLength:model.halfLength,halfWidth:model.halfWidth,mass:massOf?.('bus'),
      style:5,preference:random(),speed:Math.min(8,trip.edges[0].limit*pace/3.6,cap),cap,
      busLine:st.label,haltAt:null,haltUntil:null,
      still:0,indicator:0,braking:false,index:0,offset:0,updated:elapsed,path:null};
    let i=0;
    for(const e of trip.edges)e.index=i++;
    coarse(c,0);
    population.push(c);
    return true;
  }

  function coarse(c,dt){
    const edges=c.trip.edges;
    let e=edges[c.index];
    const reports=track.reports?.segments;
    if(reports?.get(Math.min(e.from,e.to))?.closed){c.speed=0;c.updated=elapsed;return true}
    c.speed=Math.min(c.speed+2*dt,e.limit*c.pace/3.6,c.cap??Infinity);
    c.offset+=dt*c.speed;
    while(c.offset>=e.length){
      c.offset-=e.length;
      if(++c.index===edges.length)return false;
      e=edges[c.index];
      if(reports?.get(Math.min(e.from,e.to))?.closed){c.offset=0;c.speed=0;break}
    }
    c.speed=Math.min(c.speed,e.limit*c.pace/3.6,c.cap??Infinity);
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
    c.updated=elapsed;
    return true;
  }

  function promote(c){
    const path=c.path=laneGeometry(track,c.trip.edges,lanePath,()=>c.preference);
    const e=path.edges[c.index];
    c.at=e.start+(e.end-e.start)*c.offset/e.length;
    c.ptr=e.first;
    trafficPose(c);
    c.speed=Math.min(c.speed,path.points[c.ptr].cap,c.cap??Infinity);
  }

  function demote(c){
    const e=c.edge;
    c.index=e.index;
    c.offset=e.length*Math.min(1,Math.max(0,(c.at-e.start)/(e.end-e.start||1)));
    if(c.body){c.body=null;c.speed=0}
    c.path=c.roadPlane=c.clearUntil=c.impact=c.trailer=null;
    c.updated=elapsed;
  }

  function tripCapacity(){
    return Math.min(Math.ceil(size/3),Math.ceil(origins.length/12),stops.size);
  }

  function tick(dt,time,car,mode,crossing,environment){
    const conditions=trafficConditions(mode,environment);
    if(environment?.hour!=null){
      hourNow=Math.floor(environment.hour);
      // 世界时钟锚定：首帧直接取当前时刻；跨日回绕补 24 h。hoursTotal 是
      // 不回绕的绝对游戏小时，时刻表按它连续推班。
      if(prevHour==null)hoursTotal=environment.hour;
      else{
        if(environment.hour+1e-6<prevHour)hoursTotal+=24;
        hoursTotal+=environment.hour-prevHour;
      }
      prevHour=environment.hour;
    }
    if(dt>0&&conditions.goal&&addresses)addresses(512,addAddress);
    const goal=Math.min(conditions.goal,tripCapacity());
    if(!goal){rendered.length=cars.length=population.length=0;previousPlayer=null;return}
    if(dt<=0)return;
    automatic=mode==='auto'||mode==='live';
    caution=conditions.caution;
    elapsed+=dt;
    const player=playerState(car);
    player.crossing=crossing;
    const moved=!previousPlayer||distance2(player,previousPlayer)>80**2;
    if(moved)opening=elapsed+1.25;
    previousPlayer=player;
    // Manual reductions retire distant trips first. Automatic demand only
    // regulates new journeys so existing queues survive a change of weather.
    if(!automatic&&population.length>goal){
      let excess=population.length-goal,keep=0;
      for(const c of population){
        if(excess&&!c.path){excess--;continue}
        population[keep++]=c;
      }
      population.length=keep;
    }
    // 时刻表排班先于普通出发：时刻表是服务承诺，用独立小预算，
    // 不与普通车流的搜索配额竞争（traffic=off 时无目标不发班）。
    if(conditions.goal&&hoursTotal>0){
      // 只有真正到点的班次才消耗预算（每 tick 每线最多 2 班）；长线（跨城 70 路）
      // 一次规划可扫过上千条边，预算与普通出发同量级但互不挤占。
      const busBudget={remaining:2048};
      for(const st of lines){
        if(!st.a.length||!st.b.length)continue;
        if(st.next==null){
          const day=Math.floor(hoursTotal/24)*24;
          st.next=day+st.span[0];
          if(st.next<hoursTotal||hoursTotal%24>st.span[1])st.next+=24;
          continue;
        }
        let fired=0;
        while(hoursTotal>=st.next&&fired<2){
          departScheduled(st,busBudget,goal);
          st.next+=headwayMinutes(st.next)/60;
          if(st.next%24>st.span[1])st.next=Math.floor(st.next/24)*24+24+st.span[0];
          fired++;
        }
      }
    }
    // Reserve a full search before starting so busy ticks don't bias trips short.
    // Failed searches and discarded tails consume the same budget as successful ones.
    const budget={remaining:2048};
    for(let k=0;k<Math.min(64,stops.size)&&population.length<goal;k++){
      if(budget.remaining<addressEdgeLimit)break;
      depart(budget);
    }
    const local=[];
    let live=0;
    for(const c of population){
      if(c.basePace!=null){
        const e=c.path?c.edge:c.trip.edges[c.index];
        c.pace=c.basePace*(1-.17*caution)*(track.reports?.segments.get(Math.min(e.from,e.to))?.factor??1);
      }
      if(c.path){
        if(!c.body&&c.path.length-c.at<.4)continue;
        if(distance2(c,player)>390**2)demote(c);
      }else{
        const age=elapsed-c.updated;
        if(age>=.4||distance2(c,player)<365**2){
          if(!coarse(c,age))continue;
        }
      }
      population[live++]=c;
      if(c.path||distance2(c,player)<350**2)local.push(c);
    }
    population.length=live;
    // Reserve incumbents first, even when a new arrival is closer to the
    // viewer. A small distance bias keeps the last slot from oscillating.
    const priority=c=>c.body?-Infinity:distance2(c,player)-(c.path?55**2:0);
    local.sort((a,b)=>priority(a)-priority(b)||a.id-b.id);
    cars.length=0;
    const arrivals=[],visible=Math.max(65,Math.abs(player.speed)*3);
    for(const c of local){
      if(!ready(c.x,c.z)){
        if(c.path)demote(c);
        continue;
      }
      if(c.path)cars.push(c);
      else{
        if(!moved&&c.retryAt>elapsed||elapsed>opening&&distance2(c,player)<visible*visible)continue;
        arrivals.push(c);
      }
    }
    for(const c of arrivals){
      if(cars.length>=trafficCapacity&&priority(c)>=priority(cars.at(-1)))break;
      promote(c);
      // A coarse trip has not reserved a turn or a lane change. Only
      // hand it to a lane driver outside those conflict zones.
      const crossing=c.path.nodes.some(n=>Math.abs(n.at-c.at)<n.width+(c.rearLength||c.halfLength)+3);
      const merging=c.path.changes.some(m=>c.at>m.start-5&&c.at<m.end+5);
      if(crossing||merging||!ready(c.x,c.z)||obstructsEntry(c,player)||cars.some(b=>obstructsEntry(c,b))){
        demote(c);
        c.retryAt=elapsed+.65;
        continue;
      }
      if(cars.length>=trafficCapacity)demote(cars.pop());
      let slot=cars.length;
      while(slot&&priority(cars[slot-1])>priority(c))slot--;
      cars.splice(slot,0,c);
    }
    for(const c of cars)c.caution=caution;
    advanceTraffic(cars,player,track,time,dt);
  }
  // The next fixed steps consume exactly the instances submitted for this view.
  function selectVisible(intersects){
    rendered.length=0;
    for(const c of cars){
      if(intersects(c)){rendered.push(c);continue}
      if(!c.body&&!c.impact)continue;
      if(c.body)c.speed=Math.max(0,c.body.speed);
      c.body=c.impact=c.roadPlane=null;
      trafficPose(c);
      if(intersects(c))rendered.push(c);
    }
  }
  return {track,population,cars,rendered,tripCapacity,selectVisible,tick,leader:(nav,player)=>trafficLeader(cars,nav,player)};
}
