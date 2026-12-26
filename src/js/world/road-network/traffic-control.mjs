import {speedingDriver,trafficSpeedFactor,trafficLimit,SPEEDING_FACTOR} from './traffic-speed.mjs';
import {nzSignalState} from '../streaming/nz-streets.mjs';
import {pathIndex,trafficStation,trafficPose,trafficSameLevel,passingSlope} from './traffic-route.mjs';
import {queueSeconds,startOvertakes,passingRoom,passingLane} from './traffic-overtake.mjs';
import {footprintContact,displaceTraffic} from '../../simulation/collision-system/car-pair.mjs';

const BRAKE=3.2;
const halfLength=2.25;
const stepClearance=.035;
const brakeSpeed=(distance,speed=0)=>Math.sqrt(speed*speed+2*BRAKE*Math.max(0,distance));

// Distance along the planned lane, with an elevation gate so a queue on an
// overpass cannot stop traffic on the street underneath it.
function project(points,ptr,at,other,range,lateral){
  let best=Infinity,offset=lateral*lateral;
  for(let i=ptr;i+1<points.length&&points[i].at-at<range;i++){
    const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
    if(len<.001)continue;
    const raw=((other.x-a.x)*dx+(other.z-a.z)*dz)/len;
    // The obstacle can project outside both segments at a bend, or its
    // rear bumper can still cover the last few metres of a shorter trip.
    if(i===ptr&&raw<0)continue;
    const u=Math.max(0,Math.min(1,raw));
    const d=a.at+u*(b.at-a.at)-at;
    if(d<.01||Math.abs(a.y+u*(b.y-a.y)-other.y)>2.2)continue;
    const err=(other.x-a.x-u*dx)**2+(other.z-a.z-u*dz)**2;
    if(err<offset){best=d;offset=err}
  }
  return best;
}

function constrain(c,gap,reason,speed=0){
  if(gap<c.gap){c.gap=Math.max(0,gap);c.reason=reason}
  c.target=Math.min(c.target,brakeSpeed(gap,speed));
}

// Reserve the gap before the nose leaves its lane. A car in the destination
// lane can be alongside or behind, outside the usual forward following cone.
function mergeGap(c,others,requests){
  for(const change of c.path.changes||[]){
    const d=change.start-c.at;
    if(c.at>=change.end)continue;
    if(d>Math.max(17,3*c.speed))break;
    c.indicator=change.turn;
    if(d<0){
      // Both drivers may have entered a long merge while well apart.
      // Compare the distance left to their common lane, even when the
      // leading vehicle is still outside the following projection.
      const p=c.path.points[change.to];
      if(!p)break;
      for(const b of others){
        if(c===b||!b.path||b.body||Math.abs(c.y-b.y)>2||
          (c.x-b.x)**2+(c.z-b.z)**2>32**2)continue;
        for(const other of b.path.changes||[]){
          if(other.start>b.at)break;
          if(other.end<b.at-6)continue;
          const q=b.path.points[other.to];
          if(!q||(p.x-q.x)**2+(p.z-q.z)**2>2.4**2||Math.abs(p.y-q.y)>2)continue;
          const lead=change.end-c.at-(other.end-b.at);
          if(lead<0||lead===0&&c.id<b.id)continue;
          const space=lead-(c.halfLength||halfLength)-(b.rearLength||b.halfLength||halfLength)-1.55;
          if(space<c.gap)c.leaderId=b.id;
          constrain(c,space,'follow',b.speed);
        }
      }
      break;
    }
    const line=Math.max(0,d-(c.halfLength||halfLength)-1);
    const arrival=Math.min(3,line/Math.max(3,c.speed));
    for(const b of others){
      if(c===b||Math.abs(c.y-b.y)>2)continue;
      const dx=b.x-c.x,dz=b.z-c.z;
      const side=(dx*c.fz-dz*c.fx)*change.turn;
      if(Math.abs(side)>10||c.fx*b.fx+c.fz*b.fz<.85)continue;
      const along=dx*c.fx+dz*c.fz;
      const buffer=(c.halfLength||halfLength)+(b.halfLength||halfLength)+2;
      if(Math.abs(along)<buffer+6){
        const other=b.path?.changes?.find(m=>m.end>b.at&&m.start-b.at<Math.max(17,3*b.speed));
        if(other){
          const p=c.path.points[change.to],q=b.path.points[other.to];
          const same=p&&q&&(p.x-q.x)**2+(p.z-q.z)**2<2.4**2;
          const swap=side>1.5&&side<5.1&&other.turn===-change.turn;
          // Reserve the destination even if the other car starts two
          // lanes away. Once a car has committed it must finish first.
          if(same||swap&&Math.abs(along)<buffer){
            const steps=(change.steps||1)-(other.steps||1);
            const first=b.at<=other.start&&(steps?steps<0:Math.abs(along)>1?along<0:c.id<b.id);
            if(first)continue;
            if(line<c.gap)c.leaderId=b.id;
            constrain(c,line,'yield');
            continue;
          }
        }
      }
      if(side<1.5||side>5.1)continue;
      if(b.speed<.15&&along<-(b.halfLength||halfLength)-.8)continue;
      // A slow queue can leave a merge permanently blocked. Ask the
      // following lane driver to open a gap only if it can brake normally.
      const room=-along-buffer;
      if(b.path&&!b.body&&room<Math.max(14,b.speed*3)&&room>b.speed*.4+b.speed**2/(2*BRAKE)&&
        (c.still>5&&line<.5||c.yielding===b.id)){
        requests.push({front:c,back:b,room});
        continue;
      }
      if(along>d+buffer||along+b.speed*(arrival+1.5)<line-buffer)continue;
      if(along+b.speed*arrival>line+buffer&&b.speed>=c.speed)continue;
      if(line<c.gap)c.leaderId=b.id??-1;
      constrain(c,line,'yield');
    }
    break;
  }
}

// Between junctions a semitrailer cuts the inside of a bend. A car in
// the next lane can reach the trailer before either driver sees a leader.
// Compare the swept lanes, including the hitch, before entering that bend.
const bendSweeps=new WeakMap();
function reserveBend(truck,car){
  if(car.trailer||car.body||truck.impact||car.impact||
    truck.edge.road!==car.edge.road||truck.edge.dir!==car.edge.dir||
    truck.edge.lane===car.edge.lane||truck.fx*car.fx+truck.fz*car.fz<.5)return;
  let cache=bendSweeps.get(truck.path);
  if(!cache)bendSweeps.set(truck.path,cache=new WeakMap());
  let sweep=cache.get(car.path);
  if(!sweep||truck.at<sweep.a||car.at<sweep.b||truck.at>sweep.a+4||car.at>sweep.b+4){
    const sample=c=>{
      const probe={...c},poses=[];
      for(let d=0;d<=32&&c.at+d<c.path.length;d++){
        probe.at=c.at+d;
        trafficPose(probe);
        if(probe.edge.road!==c.edge.road||probe.edge.dir!==c.edge.dir||probe.edge.lane!==c.edge.lane)break;
        poses.push({...probe});
      }
      return poses;
    };
    const lane=sample(car);
    sweep={a:truck.at,b:car.at,start:Infinity,stop:Infinity};
    for(const rig of sample(truck))for(const pose of lane){
      if(!touching(rig,pose,.15))continue;
      sweep.start=Math.min(sweep.start,rig.at-1);
      sweep.stop=Math.min(sweep.stop,pose.at-1);
      break;
    }
    cache.set(car.path,sweep);
  }
  if(!Number.isFinite(sweep.stop))return;
  const room=sweep.start-truck.at,gap=sweep.stop-car.at;
  // Do not swap the order as the yielding vehicle brakes to a standstill.
  const carFirst=truck.previousYield===car.id||
    car.previousYield!==truck.id&&room>0&&(gap<=0||gap-car.speed**2/(2*BRAKE)<room-truck.speed**2/(2*BRAKE));
  const wait=carFirst?truck:car,other=carFirst?car:truck,d=carFirst?room:gap;
  if(d<=wait.gap)wait.leaderId=other.id;
  constrain(wait,d,'yield');
}

// Route stations are monotone. Keep the upstream edge at an exact
// boundary: its closure or stop line still applies at this position.
function firstEdge(edges,at){
  let lo=0,hi=edges.length;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(edges[mid].end<at)lo=mid+1;else hi=mid;
  }
  return lo;
}

function lookAhead(c,others,players,track,time,dt,requests,clearing){
  const {path,at,ptr}=c,point=path.points[ptr],next=path.points[ptr+1];
  const range=45+c.speed*c.speed/5;
  c.previousYield=c.reason==='yield'?c.leaderId:null;
  c.gap=Infinity;c.reason='';c.indicator=0;c.leaderId=null;
  if(speedingDriver(c)&&point.fastCap!=null&&next.fastCap!=null){
    const cruise=Math.min(point.fastCap,brakeSpeed(next.at-at,next.fastCap));
    const safe=Math.min(point.safetyCap??Infinity,brakeSpeed(next.at-at,next.safetyCap??Infinity));
    c.target=Math.min(cruise*trafficSpeedFactor(c,true)/SPEEDING_FACTOR,safe*c.pace);
  }else c.target=Math.min(point.cap,brakeSpeed(next.at-at,next.cap))*c.pace;
  if(c.cap!=null)c.target=Math.min(c.target,c.cap); // 重型车法定限速帽（90/80/50 km/h）
  // 线路巴士停站：到站前按刹车曲线减速，停稳后停留约 10 s（上下客），再驶向下一站。
  if(c.haltAt?.length){
    const stop=c.haltAt[0],d=stop-at;
    if(d<range){
      if(d<=.1&&c.speed<.05&&c.haltUntil==null)c.haltUntil=time+10;
      if(c.haltUntil!=null&&time+1e-8>=c.haltUntil){c.haltAt.shift();c.haltUntil=null}
      else constrain(c,c.haltUntil==null?d:0,'bus-stop');
    }
  }
  if(c.clearUntil>at)c.target=Math.min(c.target,2.3);
  if(path.deadEnd)constrain(c,path.length-at-3,'end');
  c.aheadIndex=firstEdge(path.edges,at);
  for(let i=c.aheadIndex;i<path.edges.length;i++){
    const edge=path.edges[i];
    if(edge.start>at+range)break;
    const incident=track.reports?.segments.get(Math.min(edge.from,edge.to));
    if(incident?.closed)constrain(c,edge.start-at-c.halfLength-2,'closure');
    else if(incident)c.target=Math.min(c.target,brakeSpeed(edge.start-at,edge.limit*incident.factor/3.6));
    for(const h of track.signalStops?.get(edge.road.id)||[]){
      if(h.walk||edge.fx*h.fx+edge.fz*h.fz<.7)continue;
      const d=trafficStation(edge,h.sx,h.sz)-at;
      if(d<0||d>range)continue;
      const state=nzSignalState(h,time);
      if(state===2||state===1&&d<c.speed*c.speed/9+(c.halfLength||halfLength)+.5)continue;
      constrain(c,d-(c.halfLength||halfLength)-.65,'signal');
    }
  }
  for(const sign of path.signs){
    const d=sign.at-at;
    if(d<0||d>range||!sign.h.stop||sign.served)continue;
    const gap=d-(c.halfLength||halfLength)-.45;
    if(gap<=.12&&c.speed<.1){
      sign.hold=(sign.hold||0)+dt;
      if(sign.hold>=1){sign.served=true;continue}
    }
    constrain(c,gap,'stop');
  }
  mergeGap(c,others,requests);
  const lane=c.overtake?passingLane(c):path;
  const lanePtr=c.overtake?pathIndex(lane,at):ptr;
  if(c.overtake){
    const pass=c.overtake,d=at-pass.start;
    if(!pass.exit||Math.abs(pass.shift)>1&&d>=pass.back-1)
      c.indicator=Math.sign(pass.shift)*(d<pass.out?1:d>=pass.back-1?-1:0);
    c.target=Math.min(c.target,d<pass.out?2.3:3.5);
  }
  c.controlGap=c.gap;c.controlSpeed=c.target;
  for(const other of others){
    if(c===other)continue;
    if(other===clearing)continue;
    if(c.clearUntil>at&&other.id===c.clearPast){
      // A tight sweep is valid only while the other driver stays still.
      if(c.mergePass&&(other.speed||other.impact||c.impact)){
        c.clearUntil=null;c.mergePass=false;
      }else if(other.speed<.1){
        if(c.mergePass||other.trailer&&other.previousYield===c.id)requests.push({front:c,back:other,room:0});
        continue;
      }
    }
    const dx=other.x-c.x,dz=other.z-c.z;
    if(dx*dx+dz*dz>range*range)continue;
    const human=players.includes(other),turning=human&&other.turning;
    const dot=c.fx*other.fx+c.fz*other.fz;
    const opposingLane=!human&&c.edge?.road===other.edge?.road&&
      c.edge?.dir===-other.edge?.dir&&dot<-.95;
    const lateral=opposingLane?(c.halfWidth||.95)+(other.halfWidth||.95)+.2:
      turning?5.5:human?2.05:1.97;
    let d=project(lane.points,lanePtr,at,other,range,lateral);
    if(Math.abs(dot)<.95&&dx*dx+dz*dz<20**2&&other.speed<2){
      const r=other.halfLength||halfLength;
      for(const sign of [-1,1]){
        const end={x:other.x+sign*other.fx*r,z:other.z+sign*other.fz*r,y:other.y};
        d=Math.min(d,project(lane.points,lanePtr,at,end,range,1.92)+r);
      }
    }
    // A trailer can still obstruct this lane after the tractor turned off.
    if(other.trailer){
      const t=other.trailer;
      // A divided road can have one way ID per carriageway. The tractor
      // has straightened, but the bogie is still sweeping the other lane.
      const oppositeTail=opposingLane||!human&&dot<-.8&&c.fx*t.fx+c.fz*t.fz<-.5;
      const reach=oppositeTail?(c.halfWidth||.95)+t.halfWidth+.2+
        t.halfLength*Math.abs(c.fx*t.fz-c.fz*t.fx):2.2;
      const gap=project(lane.points,lanePtr,at,{x:t.x,y:other.y,z:t.z},range,reach)-t.halfLength-(c.halfLength||halfLength)-1.55;
      if(gap<c.gap){
        c.leaderId=other.id??-1;
        constrain(c,gap,'follow',Math.max(0,other.speed*(t.fx*c.fx+t.fz*c.fz)));
      }
    }
    if(!Number.isFinite(d))continue;
    // The corner projection can still cover a few centimetres of a
    // fully checked lane change. Only discount a stationary obstacle
    // when its actual footprint clears the entire remaining curve.
    if(c.overtake&&!turning&&Math.abs(other.speed)<.001&&!other.impact&&!other.trailer&&
      d<12+Math.max(0,c.overtake.start-c.at)&&
      clearExit(c,[other],c.overtake.start+c.overtake.end-c.at))continue;
    const leadSpeed=Math.max(0,other.speed*dot);
    const rear=dot>0?other.rearLength:0;
    const buffer=turning?6:human&&!c.overtake&&passingRoom(c,other,dot)?3.6:1.55;
    const space=d-(c.halfLength||halfLength)-(rear||other.halfLength||halfLength)-buffer;
    // A moving leader permits steady following. The gap remains a hard limit
    // for this step, even when the car in front has just stopped.
    if(space<c.gap)c.leaderId=other.id??-1;
    constrain(c,space,'follow',leadSpeed);
    const follow=leadSpeed<.1&&space<.15?0:Math.max(0,(space+leadSpeed*.65)/(2.05+.75*(c.caution||0)));
    c.target=Math.min(c.target,follow);
  }
}

function stoppableForTurn(row){
  return row.car.still>.6||row.line>row.car.speed*row.car.speed/(2*2.6)+1.5;
}

// Only the front driver in each incoming lane can claim the intersection.
// A following vehicle can still be inside the preceding node of a short link.
function sameApproach(a,b){
  const left=a.node.edge,right=b.node.edge;
  return left&&right&&left.road===right.road&&left.dir===right.dir&&left.lane===right.lane;
}

function hasPriority(a,b){
  if(sameApproach(a,b))return a.distance<b.distance||a.distance===b.distance&&a.car.id<b.car.id;
  if(a.inside!==b.inside)return a.inside;
  const A=a.node,B=b.node;
  if(A.circulating!==B.circulating)return A.circulating;
  // A distant approach does not reserve the crossing indefinitely.
  // Compare arrivals from the stop line, allowing time for a standing start.
  const arrival=row=>Math.max(0,row.line)/Math.max(3,row.car.speed);
  const delta=arrival(a)-arrival(b);
  if(Math.abs(delta)>3.5)return delta<0;
  // Take turns at a standing queue. Keep the normal right of way for
  // circulating traffic, moving approaches and cars already crossing.
  if(!a.inside&&!A.entering&&!B.entering){
    const queued=row=>row.line<.4&&row.car.waited>queueSeconds;
    // A driver who has already offered a gap keeps braking as the
    // stopping distance shrinks, until the other nose crosses the line.
    const clear=(row,other)=>row.car.previousYield===other.car.id||
      row.car.still>.6||row.line>2+row.car.speed*.5+row.car.speed**2/(2*BRAKE);
    if(queued(a)&&queued(b))return a.car.waited===b.car.waited?a.car.id<b.car.id:a.car.waited>b.car.waited;
    if(queued(a)&&clear(b,a))return true;
    if(queued(b)&&clear(a,b))return false;
    // Starved approaches stopped at their line for a long time get a turn over
    // rivals that can still brake gently to their own line before entering.
    if(a.starved&&!b.inside&&(clear(b,a)||stoppableForTurn(b)))return true;
    if(b.starved&&!a.inside&&(clear(a,b)||stoppableForTurn(a)))return false;
  }
  const yieldA=A.entering||!!A.sign,yieldB=B.entering||!!B.sign;
  if(yieldA!==yieldB)return !yieldA;
  if(!!A.sign?.h.stop!==!!B.sign?.h.stop)return !A.sign?.h.stop;
  // Left-hand driving. Yield across the oncoming lane when turning right.
  const dot=A.fx*B.fx+A.fz*B.fz;
  if(dot<-.65&&(A.turn<0)!==(B.turn<0))return A.turn>=0;
  if(A.rank!==B.rank)return A.rank<B.rank;
  const right=A.fz*B.fx-A.fx*B.fz;
  if(Math.abs(right)>.4)return right<0;
  return a.distance<b.distance||a.distance===b.distance&&a.car.id<b.car.id;
}

// A long rigid nose can swing across the opposing lane during the turn,
// and an articulated tail may cut across it long after the cab leaves.
// The outermost contact determines where to wait, the last one when to go.
const turnSweeps=new WeakMap();
function turnSweep(turn,approach){
  let cached=turnSweeps.get(turn.node);
  if(!cached)turnSweeps.set(turn.node,cached=new WeakMap());
  if(cached.has(approach.node))return cached.get(approach.node);
  const tractor={...turn.car},waiting={...approach.car};
  const reach=Math.max(2.5*(tractor.rearLength||tractor.halfLength||halfLength)+turn.node.width,
    turn.node.width*2+(waiting.halfLength||halfLength)+2);
  const stops=[];
  // Follow the approach forwards so that an articulated waiting vehicle
  // keeps its trailer behind the cab, including on a curved approach.
  const limit=Math.floor(Math.min(reach,approach.node.at)/.75);
  waiting.trailer=null;
  const beyond=approach.through?Math.floor(Math.min(throughReach-1,reach,waiting.path.length-approach.node.at)/.75):0;
  for(let i=limit;i>=-beyond;i--){
    waiting.at=approach.node.at-i*.75;
    trafficPose(waiting);
    const arm=approach.node.edge;
    if(waiting.edge.road!==arm.road&&i>0){
      // The final mapped way can be shorter than the truck's sweep.
      // Keep the continuous through lane back to its preceding junction.
      const straight=!approach.arrival&&!approach.node.turn&&!approach.node.circulating&&
        !approach.node.entering&&!arm.road.roundabout&&!waiting.edge.road.roundabout&&
        waiting.edge.lane===arm.lane&&waiting.edge.road.structure===arm.road.structure&&
        waiting.edge.fx*arm.fx+waiting.edge.fz*arm.fz>.96&&
        !waiting.path.nodes.some(n=>n.at>=waiting.at&&n.at<approach.node.at)&&
        !waiting.path.changes?.some(m=>m.end>=waiting.at&&m.start<approach.node.at);
      if(!straight){stops.length=0;continue}
    }
    stops.push({...waiting});
  }
  const sweep={setback:0,end:turn.node.at,start:Infinity,throughEnd:-Infinity};
  // At a short trip's destination the two routes can join again after
  // the truck circles a block. Reserve only until the rigid body clears.
  const end=Math.min(tractor.path.length,turn.node.at+
    (approach.arrival?2*tractor.halfLength+turn.node.width:reach));
  for(let at=tractor.at;at<=end;at+=.5){
    tractor.at=at;
    trafficPose(tractor);
    for(let i=0;i<stops.length;i++){
      if(!touching(tractor,stops[i],.3))continue;
      sweep.setback=Math.max(sweep.setback,approach.node.at-stops[i].at+1);
      sweep.end=Math.max(sweep.end,at+1);
      if(approach.through){
        sweep.start=Math.min(sweep.start,at-1);
        sweep.throughEnd=Math.max(sweep.throughEnd,stops[i].at+1);
        continue;
      }
      break;
    }
  }
  cached.set(approach.node,sweep);
  return sweep;
}

// Only an ordinary car with a clear lane behind it can offer space.
// Recheck the whole remaining reverse manoeuvre on each physical step.
function canBackTo(c,stop,truck,others,track,straddled,giveWay){
  if(c.speed||c.trailer||c.busLine||c.impact||c.controlGap<.001||stop<c.path.points[0].at||
    c.path.nodes.some(n=>n.at>=stop-c.halfLength&&n.at<=c.at&&(n!==straddled||stop<=n.at))||
    // At a signed merge the rear may already straddle the give-way
    // marking. The centre never crosses a line in reverse; an explicit
    // giveWay also lets only the rear overhang that marking again.
    c.path.signs.some(s=>s.at>=stop-c.halfLength&&s.at<=c.at&&
      !(s===giveWay&&s.h.stop===0&&s.at<stop))||
    c.path.changes?.some(m=>m.end>=stop&&m.start<=c.at))return false;
  for(const edge of c.path.edges){
    if(edge.end<stop-c.halfLength||edge.start>c.at)continue;
    if(track.reports?.segments.get(Math.min(edge.from,edge.to))?.closed)return false;
    for(const h of track.signalStops?.get(edge.road.id)||[]){
      if(h.walk||edge.fx*h.fx+edge.fz*h.fz<.7)continue;
      const at=trafficStation(edge,h.sx,h.sz);
      if(at>=stop-c.halfLength&&at<=c.at)return false;
    }
  }
  const probe={...c};
  for(let at=c.at;at>stop;){
    probe.at=at=Math.max(stop,at-.1);
    trafficPose(probe);
    if(probe.edge.road!==c.edge.road||probe.edge.dir!==c.edge.dir||probe.edge.lane!==c.edge.lane||
      others.some(b=>b!==c&&touching(probe,b,b===truck ? stepClearance : .5)))return false;
  }
  return true;
}

function canAdvanceTo(c,stop,others){
  if(c.impact||stop<=c.at||stop>c.path.length)return false;
  const probe={...c};
  for(let at=c.at;at<stop;){
    probe.at=at=Math.min(stop,at+.1);
    trafficPose(probe);
    if(others.some(b=>b!==c&&touching(probe,b,stepClearance)))return false;
  }
  return true;
}

// A trip can end on the other half of a divided street before reaching
// the junction. Use its last lane point as the limit of the approach.
function reserveShortArrival(turn,cars,others,track){
  const {car:driver,node}=turn;
  if(driver.trailer||driver.impact)return;
  const exit=driver.path.points[pathIndex(driver.path,node.at,driver.ptr)].edge;
  for(const c of cars){
    if(c===driver||c.trailer||c.busLine||c.impact||c.halfLength>3||
      c.path.length-c.at>20)continue;
    // A route may already have crossed this junction before circling
    // the block. Only a current or upcoming visit can claim the approach.
    if(c.path.nodes.some(n=>n.id===node.id&&n.at+n.width+c.halfLength>=c.at))continue;
    const end=c.path.points.at(-1);
    if((end.x-node.point.x)**2+(end.z-node.point.z)**2>(node.width+3)**2||
      Math.abs(end.y-node.point.y)>1.65||c.edge.road!==end.edge.road)continue;
    // A short trip on the other side of a right-turn exit has no node
    // to claim. Also cover a long rigid nose crossing a divided street.
    const across=node.turn<0&&exit.road===end.edge.road&&exit.dir===-end.edge.dir;
    if(!across&&(driver.halfLength<5||c.fx*node.fx+c.fz*node.fz>-.7))continue;
    const sweep=turnSweep(turn,{car:c,node:end,arrival:true});
    if(!sweep.setback||driver.at>sweep.end)continue;
    const stop=end.at-sweep.setback,room=stop-c.at;
    // A passing driver may have found enough room before the full
    // setback. Keep the stopped arrival clear until the rear has passed.
    const passing=driver.clearPast===c.id&&driver.clearUntil>driver.at&&!c.speed;
    // A second driver still outside the intersection has no claim over
    // an arrival already at its setback. Wait at the line instead of
    // transferring the first driver's reservation down the entire queue.
    if(across&&!turn.inside&&!passing&&room<=.01){
      if(turn.line<driver.gap)driver.leaderId=c.id;
      constrain(driver,turn.line,'yield');
      turn.blocked=true;turn.pairBlocked=true;
      continue;
    }
    // At the exact setback the arrival is already giving way. Its centre
    // can still project onto the turning lane, even when both bodies fit.
    // Hold that one vehicle and relax only its projection on the next step.
    if(across&&room>=0&&room<.01&&turn.inside&&c.speed===0&&c.still>=1.5&&
      driver.speed===0&&driver.still>=1.5&&driver.reason==='follow'&&driver.leaderId===c.id&&
      !(driver.clearUntil>driver.at)&&driver.still>=(driver.checkExitAt||0)){
      const until=Math.max(sweep.end,node.at+node.width+driver.halfLength+1);
      driver.checkExitAt=driver.still+.4;
      if(until<driver.path.length&&driver.at+driver.controlGap>=until&&
        clearExit(driver,others,until-driver.at,c,stepClearance)){
        driver.mergePass=true;driver.clearPast=c.id;driver.clearUntil=until;
      }
    }
    if(room<0&&!passing){
      // If both noses have already stopped at the footprint guard, only
      // back up within this lane and never reverse across a control point.
      const mutual=c.previousYield===driver.id&&driver.previousYield===c.id||
        across&&c.leaderId===driver.id&&driver.leaderId===c.id;
      if(room< -3||c.speed||driver.speed||c.still<1.5||driver.still<1.5||!mutual||
        driver.controlGap<=0||!canBackTo(c,stop,driver,others,track))continue;
      c.backTo=stop;
      driver.leaderId=c.id;
      constrain(driver,0,'yield');
    }
    if(room<=c.gap)c.leaderId=driver.id;
    constrain(c,room,'yield');
  }
}

// Retain a straight car past the usual junction envelope just for the
// rear swing check. It cannot claim the junction again.
const throughReach=18;
function reserveWideTurn(turn,rows){
  const {car,node}=turn;
  const exit=car.path.points[pathIndex(car.path,node.at,car.ptr)].edge;
  for(const other of rows){
    const incoming=other.node.edge;
    // The trailer can swing back into the neighbouring through lane of
    // the same approach, well upstream of the normal junction stop line.
    // Protect the whole sweep before either vehicle becomes boxed in.
    if(car.trailer&&!node.entering&&!node.circulating&&!node.leaving&&
      other.car!==car&&!other.node.turn&&!other.node.entering&&!other.node.circulating&&
      incoming?.road===node.edge.road&&incoming.dir===node.edge.dir&&incoming.lane!==node.edge.lane){
      const sweep=turnSweep(turn,{...other,through:true}),b=other.car;
      if(!sweep.setback||car.at>sweep.end||b.at>sweep.throughEnd)continue;
      const room=sweep.start-car.at,gap=other.distance-sweep.setback;
      if(room>0&&(gap<-.1||b.previousYield!==car.id&&gap<b.speed*b.speed/(2*BRAKE))){
        if(room<=car.gap)car.leaderId=b.id;
        constrain(car,room,'yield');
        turn.blocked=true;turn.pairBlocked=true;
      }else{
        if(gap<=b.gap)b.leaderId=car.id;
        constrain(b,gap,'yield');
        other.blocked=true;other.pairBlocked=true;
      }
      continue;
    }
    // A long rigid vehicle turning left can swing its rear into the
    // opposite lane beyond the common node. Keep one approach outside
    // the overlap until the committed driver has cleared it.
    if(node.turn>0&&!car.trailer&&car.halfLength>=5&&!node.entering&&!node.circulating&&
      other.car!==car&&!other.node.turn&&!other.node.circulating&&!other.node.entering&&!other.car.trailer&&
      // A mapped way can end at this node. Include a straight continuation
      // on the opposite arm, then verify actual overlap using turnSweep.
      incoming&&(incoming.road===node.edge.road&&incoming.dir===-node.edge.dir||
        incoming.road!==node.edge.road&&node.fx*other.node.fx+node.fz*other.node.fz<-.96)){
      const sweep=turnSweep(turn,{...other,through:true}),b=other.car;
      if(car.at>sweep.end||b.at>sweep.throughEnd)continue;
      const room=sweep.start-car.at,gap=other.distance-sweep.setback;
      if(room>=0&&gap<Math.max(.1,b.speed*b.speed/(2*BRAKE))){
        if(room<=car.gap)car.leaderId=b.id;
        constrain(car,room,'yield');
      }else{
        if(gap<=b.gap)b.leaderId=car.id;
        constrain(b,gap,'yield');
      }
      continue;
    }
    if(other.car===car||other.distance<=0||incoming?.road!==exit.road||incoming.dir!==-exit.dir)continue;
    const sweep=turnSweep(turn,other);
    if(!sweep.setback||car.at>sweep.end)continue;
    const space=other.distance-sweep.setback;
    // Let the approaching driver clear if they cannot brake before the
    // swept area. Once they have offered a gap, keep that decision stable.
    if(!turn.inside&&(space<-.1||other.car.previousYield!==car.id&&space<other.car.speed**2/(2*BRAKE))){
      if(turn.line<=car.gap)car.leaderId=other.car.id;
      constrain(car,turn.line,'yield');
      turn.blocked=true;turn.pairBlocked=true;
    }else if(turn.inside||!turn.blocked&&hasPriority(turn,other)){
      if(space<=other.car.gap)other.car.leaderId=car.id;
      constrain(other.car,space,'yield');
      other.blocked=true;other.pairBlocked=true;
    }
  }
}

// Meter only upstream admissions to a saturated ring. A waiting driver still
// has to yield to circulating traffic and find space beyond the exit. A
// blocked arm gets short gaps, never an indefinite hold over the other arms.
function meterEntries(entries){
  if(entries.length<2)return;
  const waiting=entries.filter(({car,line,inside})=>!inside&&line<.45&&car.waited>queueSeconds&&
    (car.waited-queueSeconds)%18<10&&car.controlGap>line+.5);
  for(const row of entries){
    const {car,node,line}=row;
    if(row.inside||row.blocked)continue;
    for(const next of waiting){
      if(next.node.id===node.id||next.car.waited<car.waited||
        next.car.waited===car.waited&&next.car.id>car.id)continue;
      if(car.previousYield!==next.car.id&&line+.1<car.speed**2/(2*BRAKE))continue;
      if(!car.path.nodes.some(n=>n.at>node.at&&n.at<=Math.min(node.exit??Infinity,node.at+45)&&
        n.circulating&&n.id===next.node.id))continue;
      if(line<=car.gap)car.leaderId=next.car.id;
      constrain(car,line,'yield');
      row.blocked=true;row.pairBlocked=true;
      break;
    }
  }
}

function sameExit(a,b){
  const exit=({car,node})=>car.path.points[pathIndex(car.path,node.at,car.ptr)].edge;
  const x=exit(a),y=exit(b);
  return x.road===y.road&&x.dir===y.dir&&x.lane===y.lane;
}

// Two lanes of the same approach can converge during a turn, before
// normal following can see a leader in the common destination lane.
function parallelTurns(a,b){
  const A=a.node,B=b.node;
  return A.turn*B.turn>0&&!!A.edge&&!!B.edge&&A.edge.road===B.edge.road&&A.edge.dir===B.edge.dir&&
    A.edge.lane!==B.edge.lane&&!A.entering&&!B.entering&&!A.circulating&&!B.circulating&&
    !A.leaving&&!B.leaving&&sameExit(a,b);
}

function reserveParallelTurn(a,b){
  // The inner and outer lanes can converge before either rear has
  // cleared a two-lane roundabout with a single-lane exit.
  const exit=a.node.leaving&&b.node.leaving&&a.node.edge.lane!==b.node.edge.lane&&sameExit(a,b);
  if(!a.inside&&!b.inside||!exit&&!parallelTurns(a,b))return;
  const ahead=a.inside!==b.inside?a.inside:
    a.distance!==b.distance?a.distance<b.distance:a.car.id<b.car.id;
  const first=ahead?a:b,second=ahead?b:a;
  if(first.car.leaderId===second.car.id&&first.car.reason==='follow')return;
  if(second.line<=second.car.gap)second.car.leaderId=first.car.id;
  constrain(second.car,second.line,'yield');
  second.blocked=true;second.pairBlocked=true;
}

// Two queued turns can be beyond their stop lines together when the
// previous car clears. They still need one reservation for the exit lane.
// A vehicle already at the corner must finish before the other turns in.
function reserveTurnExit(a,b){
  if(!a.inside||!b.inside||a.node.turn*b.node.turn>=0||
    a.node.fx*b.node.fx+a.node.fz*b.node.fz>-.65)return;
  if(!sameExit(a,b))return;
  const room=row=>row.distance-(row.car.halfLength||halfLength)-1;
  const left=room(a),right=room(b);
  if(left<=0&&right<=0)return;
  const ahead=left<=0||right>0&&hasPriority(a,b);
  const first=ahead?a:b,second=ahead?b:a;
  const gap=room(second);
  if(gap<=second.car.gap)second.car.leaderId=first.car.id;
  constrain(second.car,gap,'yield');
  second.blocked=true;second.pairBlocked=true;
}

// Two approaches can overlap well upstream of their shared exit. Even a
// short car rolling a few centimetres farther may pin the other driver.
// Once committed, compare fronts instead of centres.
function reserveMerge(a,b,taper){
  if(!sameExit(a,b))return false;
  // The mapped give-way line can be several metres upstream of the
  // junction envelope. If the shared exit is occupied, queue behind the
  // marking before the two fronts overlap, even on a blocked main road.
  for(const row of [a,b]){
    const {node,car}=row;
    if(node.turn&&node.sign?.h.stop===0&&!node.entering&&!row.inside){
      row.giveWayLine=node.sign.at-car.at-(car.halfLength||halfLength)-.45;
    }
  }
  const nose=row=>row.distance-(row.car.halfLength||halfLength);
  const da=nose(a),db=nose(b);
  if(Math.min(da,db)>taper-halfLength)return false;
  const aFirst=Math.abs(da-db)<.1?hasPriority(a,b):da<db;
  const first=aFirst?a:b,second=aFirst?b:a;
  // Leave uncommitted cars under normal junction priority. A driver still
  // behind the line may be following the very car they would hold back.
  if(!a.wideTurn&&!b.wideTurn&&first.line>.1)return false;
  if(first.distance< -Math.max(5,first.car.rearLength||first.car.halfLength||0))return false;
  const gap=Math.max(0,second.distance-taper);
  if(gap<second.car.gap)second.car.leaderId=first.car.id;
  constrain(second.car,gap,'yield');
  second.blocked=true;second.pairBlocked=true;
  return true;
}

// A lane near the outer kerb can cross the departing arm several metres
// after the mapped node. Keep only the affected approach reserved. The
// sweep uses the actual lane positions and releases as soon as the tail
// clears, even if the car later stops on the outgoing road.
function reserveOffsetCrossing(turn,rows){
  const {car,node}=turn;
  if(turn.distance>0||node.entering||node.circulating)return;
  for(const approach of rows){
    const b=approach.car,n=approach.node;
    if(b===car||approach.distance<=0||n.turn||n.entering||n.circulating||
      n.edge?.road===node.edge?.road||Math.abs(n.fx*node.fx+n.fz*node.fz)>.7||
      (n.offset||0)+b.halfWidth<n.width*.75)continue;
    const sweep=turnSweep(turn,approach);
    if(!sweep.setback||car.at>sweep.end)continue;
    const gap=approach.distance-sweep.setback;
    if(gap< -1.5&&approach.inside)continue;
    if(gap<=b.gap)b.leaderId=car.id;
    constrain(b,gap,'yield');
    approach.blocked=true;approach.pairBlocked=true;
  }
}

// The default stop envelope allows for a full car even on a motorcycle.
// A smaller vehicle may queue on a short link if it can clear both
// junctions completely. Keep the second stop active past the first node.
function shortLinkStop(car,first,node,others){
  if(!first||car.trailer||car.impact||car.halfLength>=halfLength||!car.halfWidth||
    first.node.turn||first.node.entering||first.node.circulating||node.entering||node.circulating||
    car.still<1.5||first.line>.4||first.inside||car.still<(car.checkLinkAt||0))return;
  const at=(node.at+first.node.at)*.5,d=at-car.at;
  if(car.gap<d||car.controlGap<d)return;
  car.checkLinkAt=car.still+.5;
  const probe={...car,at};
  trafficPose(probe);
  const clearance=Math.hypot(car.halfLength,car.halfWidth)+1;
  for(const n of [first.node,node]){
    if(Math.hypot(n.point.x-probe.x,n.point.z-probe.z)<n.width+clearance)return;
  }
  if(!clearExit(car,others,d))return;
  return car.linkWait={node,path:car.path,at};
}

function junctions(cars,players,track,others){
  const groups=new Map(),entries=[];
  for(const car of cars){
    if(car.linkWait&&(car.linkWait.path!==car.path||car.at>car.linkWait.node.at||car.impact))car.linkWait=null;
    let approaching=null;
    for(const node of car.path.nodes){
      const distance=node.at-car.at;
      const rear=Math.max(halfLength,car.rearLength||car.halfLength||0);
      const wideTurn=node.turn&&(car.trailer&&car.rearLength||car.halfLength>3);
      const offsetTurn=node.turn&&!node.circulating&&!node.entering&&node.width>=5;
      const past=distance<-(node.width+rear);
      const through=!node.turn&&!node.entering&&!node.circulating&&distance<0&&distance>=-throughReach;
      if(!through&&distance<-(node.width+(wideTurn?2.5*rear:rear)+(offsetTurn?node.width:0)))continue;
      // A stopped outbound queue still occupies its own lane. Once the
      // rear has passed the centre, let non-conflicting paths use the
      // crossing. Following distances and body checks remain in force.
      const departed=car.still>1.5&&distance<-(car.halfLength||halfLength)-.7;
      if(!through&&!wideTurn&&!offsetTurn&&departed)continue;
      if(distance>Math.max(38,car.speed*3+car.speed**2/6))break;
      // A waiting approach has no circulating priority at the next
      // entrance. Reserving it can deadlock all four arms of a small ring.
      if(node.circulating&&!car.edge.road.roundabout)break;
      // A stopped queue on the upstream side of a ring cannot reach the
      // next entry yet. Do not transfer an earlier node's "inside" status
      // across the ring to an unoccupied exit.
      if(node.circulating&&car.still>1.5&&distance>node.width+(car.halfLength||halfLength)+2)break;
      if(!car.indicator&&node.turn&&distance>-2&&distance<Math.max(16,car.speed*3))
        car.indicator=node.turn;
      // Separate reservations can deadlock opposite approaches. Only
      // combine crossings whose waiting envelopes overlap on this lane.
      // A tight offset turn can fold several metres of path into the
      // intersection. Keep the waiting body outside the swept crossing.
      const dx=node.point.x-car.x,dz=node.point.z-car.z;
      const sweep=node.circulating?0:node.turn?Math.max(node.setback||0,Math.min(3,node.width*.55)):node.skew||0;
      const front=Math.max(halfLength,car.halfLength||0);
      const storage=node.width+(approaching?.node.width||0)+front+rear+1+sweep;
      if(approaching&&distance-approaching.distance>storage)break;
      if(!groups.has(node.id))groups.set(node.id,[]);
      const approach=distance>node.width+14?distance:Math.min(distance,Math.hypot(dx,dz));
      const outside=!node.turn&&node.width>=5&&(node.offset||0)+(car.halfWidth||.95)>=node.width*.75;
      // A shallow entry can reach the circulating lane before its mapped
      // centre intersects the ring. Keep the nose behind the give-way line.
      const giveWay=node.entering&&node.sign?.h.stop===0?node.sign.at-car.at-front-.45:Infinity;
      const stop=Math.min(giveWay,approach-node.width-front-1-sweep-(outside?Math.max(.5,car.halfWidth||.95):0));
      const hold=car.linkWait||shortLinkStop(car,approaching,node,others);
      const line=hold?.node===node?hold.at-car.at:approaching?Math.min(stop,approaching.line):stop;
      // A long vehicle's swept-area stop line can sit well before the
      // junction. Crossing that staging line does not give it occupancy
      // priority until its nose actually reaches the junction footprint.
      const inside=line<-.15&&(!wideTurn||distance<=node.width*.5+front+.35);
      // Leave a full turn and a car length clear on the opposing arm.
      // Cars already beyond that line must be allowed to finish crossing.
      for(const player of players){
        const turn=player.crossing;
        if(!turn||turn.id!==node.id||node.edge?.road!==track.roads[turn.exit])continue;
        const room=distance-18-(car.halfLength||halfLength)-player.halfLength-2;
        if(room>=-.1)constrain(car,room,'yield');
      }
      const blocked=car.gap<distance-.1||car.reason==='follow'&&car.gap<distance+node.width+3;
      // A driver held at its own stop line for a long time by cross traffic,
      // never by a red light, a mandatory stop or a roundabout entry.
      const starved=!inside&&line<.4&&car.waited>25&&!node.entering&&!node.circulating&&
        car.reason!=='signal'&&car.reason!=='stop';
      const row={node,car,distance,line,inside,blocked,entry:approaching,wideTurn,starved,pairBlocked:false,
        offsetTurn,tailOnly:past||departed&&!wideTurn};
      if(!approaching&&distance>0)approaching=row;
      groups.get(node.id).push(row);
      if(node.entering)entries.push(row);
    }
  }
  // Closely spaced roundabout entries can be on different OSM ways. Keep
  // room for one vehicle to clear the next exit before admitting another.
  const ring=cars.filter(c=>c.edge.road.roundabout);
  entries.sort((a,b)=>a.line-b.line||a.car.id-b.car.id);
  meterEntries(entries);
  for(const row of entries){
    const {car,node}=row;
    if(!row.inside&&node.exit!=null&&car.gap<node.exit-car.at+(car.halfLength||halfLength)+1.5){
      row.blocked=true;row.pairBlocked=true;
      constrain(car,row.line,'yield');
    }
    if(row.blocked&&!row.inside)continue;
    const p=row.node.point;
    const busy=ring.find(c=>{
      if(c===row.car||Math.abs(p.y-c.y)>=2.2)return false;
      const x=p.x-c.x,z=p.z-c.z;
      const radius=c.still>1.5?node.width+(c.halfLength||halfLength)+2:15;
      if(x*x+z*z>=radius*radius)return false;
      // The rear has cleared this entry. Keep reserving it only if
      // the circulating lane curves back through the same junction.
      return x*c.fx+z*c.fz>=-(c.halfLength||halfLength)-2||
        c.path.nodes.some(n=>n.id===row.node.id&&n.at>=c.at&&n.at-c.at<18);
    });
    if(!row.inside&&busy){
      row.blocked=true;row.pairBlocked=true;
      if(row.line<=car.gap)car.leaderId=busy.id;
      constrain(row.car,row.line,'yield');
    }else if(row.line<5)ring.push(row.car);
  }
  // A driver waiting for the far half of a short link must not hold
  // priority over the very approach that could clear that link.
  for(const rows of groups.values()){
    for(const row of rows){
      if(row.wideTurn)reserveWideTurn(row,rows);
      if(row.wideTurn||row.node.turn<0&&!row.node.entering&&!row.node.circulating){
        reserveShortArrival(row,cars,others,track);
      }
      if(row.offsetTurn)reserveOffsetCrossing(row,rows);
    }
    // A cab that has left the junction only reserves its actual swept lane.
    for(let i=rows.length-1;i>=0;i--)if(rows[i].tailOnly)rows.splice(i,1);
    const occupant=rows.find(row=>row.inside);
    if(!occupant)continue;
    for(const {car,entry} of rows){
      if(!entry||entry.inside||occupant.car===car)continue;
      entry.blocked=true;entry.pairBlocked=true;
    }
  }
  for(const rows of groups.values()){
    if(!rows.length)continue;
    // Shallow slip roads start overlapping a car length or more before
    // their shared node. Hold the lower-priority approach before the taper.
    for(let i=0;i<rows.length;i++){
      const a=rows[i];
      for(let j=i+1;j<rows.length;j++){
        const b=rows[j],dot=a.node.fx*b.node.fx+a.node.fz*b.node.fz;
        reserveTurnExit(a,b);
        if(dot<.72||a.car===b.car)continue;
        if(a.node.circulating||b.node.circulating){
          if(a.node.leaving&&b.node.leaving&&a.node.edge?.road===b.node.edge?.road)reserveParallelTurn(a,b);
          continue;
        }
        if(a.node.edge?.road===b.node.edge?.road){
          reserveParallelTurn(a,b);
          continue;
        }
        const cross=Math.abs(a.node.fx*b.node.fz-a.node.fz*b.node.fx);
        // An outside lane can meet a turning car several metres before
        // the two centre lines meet. Leave room for the rear corner too.
        const offset=Math.max(a.node.offset||0,b.node.offset||0);
        const taper=Math.min(31,4.5+(3.6+offset)/Math.max(.12,cross));
        if(Math.min(a.distance,b.distance)>taper+12)continue;
        if(reserveMerge(a,b,taper))continue;
        const first=hasPriority(a,b)?a:b,second=first===a?b:a;
        if(first.distance< -5||first.blocked&&!first.inside||second.inside)continue;
        if(first.distance>second.distance+12)continue;
        constrain(second.car,Math.max(0,second.distance-taper),'yield');
        second.blocked=true;second.pairBlocked=true;
      }
    }
    const {point,width}=rows[0].node;
    const occupied=players.some(player=>{
      if(Math.abs(point.y-player.y)>=2.2)return false;
      const dx=point.x-player.x,dz=point.z-player.z;
      const ahead=dx*player.fx+dz*player.fz;
      // Parked cars outside the junction do not reserve the approach.
      const radius=width+(Math.abs(player.speed)<.1&&!player.turning?0:2);
      return dx*dx+dz*dz<radius*radius||
        Math.abs(player.speed)>1&&ahead*player.speed>0&&Math.abs(ahead)<Math.abs(player.speed)*2.25+width&&
        Math.abs(dx*player.fz-dz*player.fx)<width+2;
    });
    let first;
    for(const row of rows){
      if(!row.inside&&((row.blocked&&!(row.starved&&!row.pairBlocked))||row.entry?.blocked))continue;
      if(!first||hasPriority(row,first))first=row;
    }
    for(const row of rows){
      const {car,node,inside,line,distance}=row;
      if(inside||node.circulating)continue;
      const starvedLead=row.starved&&first===row;
      const blockedExit=!starvedLead&&car.reason==='follow'&&car.gap>line&&car.gap<distance+node.width+3;
      const opposing=first&&node.fx*first.node.fx+node.fz*first.node.fz<-.85;
      let conflict=first&&first!==row&&!sameApproach(row,first)&&!(opposing&&node.turn>=0&&first.node.turn>=0);
      // A vehicle stuck on a different arm can reserve a large junction
      // long after its path has separated. Check the actual swept exit.
      if(conflict&&!occupied&&!blockedExit&&!row.blocked&&!node.entering&&
        first.inside&&first.car.still>2&&!first.node.circulating&&line<.4){
        if(car.waited>3&&car.waited>=(car.nextSweep||0)){
          car.nextSweep=car.waited+.5;
          if(clearExit(car,others,distance+node.width+3))car.crossPast=first.car.id;
        }
        if(car.crossPast===first.car.id){
          conflict=false;
          car.target=Math.min(car.target,2.3);
        }
      }
      if(occupied||blockedExit||conflict){
        const clearance=conflict&&opposing&&node.turn<0?(first.car.halfLength||halfLength)+1.5:0;
        const stop=Math.min(line-clearance,row.giveWayLine??Infinity);
        if(stop<=car.gap&&!blockedExit)car.leaderId=occupied?-1:first.car.id;
        constrain(car,stop,'yield');
      }
    }
  }
}

// Some access-filtered merges have only two routable arms. The shared
// outgoing lane still needs a gap even when neither approach has a node.
function sharedExits(cars){
  for(let i=0;i<cars.length;i++){
    const a=cars[i];
    for(let j=0;j<i;j++){
      const b=cars[j];
      if(a.edge.road===b.edge.road||a.edge.road.roundabout||b.edge.road.roundabout||
        (a.x-b.x)**2+(a.z-b.z)**2>42**2||
        a.fx*b.fx+a.fz*b.fz<.45)continue;
      let da,db;
      find:for(let u=a.aheadIndex;u<a.path.edges.length;u++){
        const e=a.path.edges[u];
        if(e.start-a.at>45)break;
        for(let v=b.aheadIndex;v<b.path.edges.length;v++){
          const f=b.path.edges[v];
          if(f.start-b.at>45)break;
          if(e.from!==f.from||e.to!==f.to)continue;
          da=e.start-a.at;db=f.start-b.at;
          break find;
        }
      }
      if(da==null||da<0||db<0)continue;
      // A marked merge already has one priority decision in junctions().
      // An independent distance tie-break can make both drivers yield.
      if(a.path.nodes.some(n=>Math.abs(n.at-a.at-da)<.1&&
        b.path.nodes.some(m=>m.id===n.id&&Math.abs(m.at-b.at-db)<.1)))continue;
      const aFirst=Math.abs(da-db)>2?da<db:a.edge.road.rank!==b.edge.road.rank?
        a.edge.road.rank<b.edge.road.rank:a.id<b.id;
      const d=aFirst?db:da,other=aFirst?a:b;
      if(other.gap<(aFirst?da:db)-4)continue;
      const taper=Math.min(24,5+3.4/Math.max(.14,Math.abs(a.fx*b.fz-a.fz*b.fx)));
      constrain(aFirst?b:a,Math.max(0,d-taper),'yield');
    }
  }
}

function clearExit(c,others,distance,waiting,margin=.012){
  const test={...c,speed:0};
  const steps=Math.ceil(distance/(waiting ? .025 : .25));
  for(let i=1;i<=steps;i++){
    test.at=c.at+distance*i/steps;
    trafficPose(test);
    for(const b of others){
      if(c===b||!trafficSameLevel(test,b,1.8))continue;
      if(footprintContact(test,b,b===waiting ? margin : .08))return false;
    }
  }
  return !waiting||!touching(test,waiting,.2);
}

// The normal 35 mm buffer can strand an already stopped pair. Try the
// tractor first. On the outside of a bend only the other car may fit.
// Never waive a traffic control, shrink a body, or move past a human here.
const crawlSpeed=.45;
function trailerClearance(c,cars,others){
  let pass=c.tailPass;
  if(pass&&(pass.path!==c.path||pass.until<=c.at||pass.until>c.at+c.gap||
    !cars.includes(pass.waiting)||pass.waiting.speed!==0||pass.waiting.impact||c.impact||
    pass.waiting.x!==pass.x||pass.waiting.z!==pass.z))pass=c.tailPass=null;
  if(!pass){
    if(c.still<1.5||c.speed!==0||c.previousYield==null||c.gap<6||c.at+6>c.path.length||
      c.impact||c.still<(c.tailCheckAt||0))return;
    const b=cars.find(row=>row.id===c.previousYield);
    if(!b||!!b.trailer===!!c.trailer||b.impact||b.speed!==0||b.still<1.5||b.clearUntil>b.at||
      !(b.leaderId===c.id||b.leaderId==null&&b.previousYield===c.id)||
      b.fx*c.fx+b.fz*c.fz>-.8||!touching(c,b,.08))return;
    c.tailCheckAt=c.still+.5;
    if(!clearExit(c,others,6,b))return;
    pass=c.tailPass={path:c.path,until:c.at+6,waiting:b,x:b.x,z:b.z};
  }
  c.target=Math.min(c.target,crawlSpeed);
  pass.waiting.leaderId=c.id;
  constrain(pass.waiting,0,'yield');
}

// The back of a rigid bus can swing towards the opposing lane even on a
// left turn. Both centres must stay past the same uncontrolled junction.
function straddledJunction(truck,c){
  const over=n=>!n.entering&&!n.circulating&&!n.leaving&&!n.sign;
  const turn=truck.path.nodes.find(n=>n.turn>0&&over(n)&&n.at<truck.at&&truck.at-n.at<truck.halfLength);
  if(!turn||turn.edge.road!==c.edge.road||turn.edge.dir!==-c.edge.dir)return;
  return c.path.nodes.find(n=>n.id===turn.id&&!n.turn&&over(n)&&n.at<c.at&&c.at-n.at<c.halfLength&&
    n.edge.road===c.edge.road&&n.edge.dir===c.edge.dir&&n.edge.lane===c.edge.lane);
}

// Trace the entire turn and keep the waiting car still until the rear
// clears. Never back the car across a junction or out of its lane.
function turnRoom(truck,cars,others,track){
  let room=truck.turnSpace;
  if(room&&(room.path!==truck.path||truck.at>=room.until||!cars.includes(room.car)||
    room.car.path!==room.lane||room.car.speed||room.car.impact||truck.impact||
    truck.tailPass||room.car.tailPass))room=truck.turnSpace=null;
  if(!room){
    if(truck.speed||truck.still<2||truck.impact||truck.tailPass||truck.previousYield==null||
      truck.still<(truck.spaceCheckAt||0))return;
    const c=cars.find(b=>b.id===truck.previousYield);
    if(!c||c.trailer||c.busLine||c.halfLength>3||c.speed||c.still<2||c.impact||c.tailPass||
      c.leaderId!==truck.id||!touching(truck,c,.08))return;
    let straddled;
    if(truck.trailer){
      if(c.reason!=='follow'||c.edge.road!==truck.edge.road||c.edge.dir!==-truck.edge.dir||
        c.fx*truck.fx+c.fz*truck.fz>-.8)return;
    }else{
      straddled=straddledJunction(truck,c);
      if(!straddled||c.reason!=='follow'&&c.reason!=='yield')return;
    }
    truck.spaceCheckAt=truck.still+.5;
    const end=truck.at+(truck.rearLength||truck.halfLength)+4;
    if(end>truck.path.length||truck.controlGap<6)return;
    const waiting={...c};
    for(let d=.25;d<=Math.min(4.5,2*c.halfLength+.5);d+=.25){
      waiting.at=c.at-d;
      if(waiting.at<c.path.points[0].at||straddled&&waiting.at<=straddled.at)break;
      trafficPose(waiting);
      const rig={...truck};
      let blocked=false;
      for(let at=truck.at;at<end;){
        rig.at=at=Math.min(end,at+.1);
        trafficPose(rig);
        if(touching(rig,waiting,.1)){blocked=true;break}
      }
      if(blocked)continue;
      room=truck.turnSpace={car:c,lane:c.path,path:truck.path,stop:waiting.at,until:end,straddled};
      break;
    }
    if(!room)return;
  }
  const c=room.car;
  if(c.at>room.stop){
    if(!canBackTo(c,room.stop,truck,others,track,room.straddled)){
      truck.turnSpace=null;
      return;
    }
    c.backTo=room.stop;
    truck.leaderId=c.id;
    constrain(truck,0,'yield');
  }
  c.leaderId=truck.id;
  constrain(c,0,'yield');
}

// At a shallow merge the two stop lines can leave less than the normal
// 8 cm sweep margin. Only a stationary pair sharing the next exit can use
// the tighter sweep. Keep the full step guard and hold the second car.
function clearMerge(c,b,others){
  if(c.speed||b.speed||c.impact||b.impact||c.trailer||b.trailer||b.leaderId!==c.id||
    c.fx*b.fx+c.fz*b.fz<.72||!touching(c,b,.5))return false;
  const next=car=>car.path.nodes.find(n=>n.at>car.at);
  const a=next(c),d=next(b);
  return a&&d&&a.id===d.id&&a.edge.road!==d.edge.road&&!a.entering&&!d.entering&&
    sameExit({car:c,node:a},{car:b,node:d})&&clearExit(c,others,9,b,stepClearance);
}

// An angled pair of stopped vehicles can each project onto the other's
// lane, even though one has room to clear the junction. Trace that car's
// whole body up to the exit before relaxing just its following distance.
function releaseQueue(cars,others){
  for(const c of cars){
    if(c.still<1.5||c.reason!=='follow'||c.controlGap<9||c.leaderId==null||c.leaderId<0)continue;
    const other=cars.find(b=>b.id===c.leaderId);
    if(!other||other.still<1.5||other.clearUntil>other.at)continue;
    // Also handle a third approach holding a merge, and vehicles that
    // stopped abreast in adjacent lanes. Never relax a stop line.
    // A trailer can stop at the final footprint check, after lookAhead.
    // Its new prediction has no leader until it attempts that move again.
    // Only consider the previous hold while the two bodies are still close.
    const held=other.previousYield===c.id&&other.trailer&&touching(c,other,.08);
    if(!held&&other.leaderId!==c.id&&c.still<4)continue;
    if(!held&&other.reason!=='follow'&&other.reason!=='yield'&&other.reason!=='signal')continue;
    if(c.still<(c.checkExitAt||0))continue;
    c.checkExitAt=c.still+.4;
    const close=!clearExit(c,others,9);
    if(close&&!clearMerge(c,other,others))continue;
    c.mergePass=close;
    if(held||close){
      other.leaderId=c.id;
      constrain(other,0,'yield');
    }
    c.clearUntil=c.at+7;c.clearPast=other.id;
    c.gap=c.controlGap;c.target=Math.min(c.controlSpeed,2.3);c.reason='';c.leaderId=null;
  }
}

// Project onto the original lane only after the chassis settles on its wheels.
function resumeLane(c,others){
  const {rb,age,lateral,yawRate}=c.body;
  if(age<1||Math.abs(lateral)>.55||Math.abs(yawRate)>.2||Math.abs(rb.v[1])>.6||
    rb.travel.filter(v=>v>0).length<3||1-2*(rb.q[0]**2+rb.q[2]**2)<.92)return;
  const points=(c.overtake?passingLane(c):c.path).points;
  let best=.75**2,at;
  for(let i=0;i+1<points.length;i++){
    const a=points[i],b=points[i+1];
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.01||c.fx*dx+c.fz*dz<.975*len)continue;
    const t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.z-a.z)*dz)/(len*len)));
    const d=(a.x+t*dx-c.x)**2+(a.z+t*dz-c.z)**2;
    if(d>=best||Math.abs(a.y+t*(b.y-a.y)-c.y)>1)continue;
    best=d;at=a.at+t*(b.at-a.at);
  }
  if(at==null)return;
  const target={...c,at,impact:null};
  trafficPose(target);
  for(const other of others){
    if(c===other||!trafficSameLevel(target,other,1.65))continue;
    if(footprintContact(target,other,.5))return;
    const x=other.x-target.x,z=other.z-target.z,along=x*target.fx+z*target.fz;
    if(Math.abs(x*target.fz-z*target.fx)>(target.halfWidth??1)+(other.halfWidth??1)+.5)continue;
    const delta=target.speed-other.speed*(target.fx*other.fx+target.fz*other.fz);
    const gap=(target.halfLength??2.3)+(other.halfLength??2.3)+1.5;
    if(Math.abs(along)<gap+Math.max(0,delta*Math.sign(along))*1.5)return;
  }
  c.body=null;c.at=at;c.impact=null;c.roadPlane=null;
  const {x,z}=c;
  trafficPose(c);
  displaceTraffic(c,x-c.x,z-c.z,0,0);
}

// Check a lane driver's next pose against the occupied bodies, including
// cars that have already advanced this tick. Leave genuine impact motion
// to the contact solver rather than snapping a displaced chassis to a lane.
function touching(a,b,pad=0){
  // The footprint rejects distant pairs before a trailer needs a
  // second lane-height lookup on steep streets.
  const hit=footprintContact(a,b,pad);
  if(hit&&trafficSameLevel(a,b,1.65))return hit;
}

// A restored queue can already have two lane cars occupying the same space.
// Rejecting every step that ends in contact also rejects the leader's first
// step out. Only allow it to creep forward, with the follower stopped. Both
// rear corners must recede along the follower's axis, even on a bend. The
// shortest SAT axis can switch between the side and the bumper in a queue.
function separatingLeader(c,b,x,z,fx,fz){
  if(!b.path||b.id<0||b.speed!==0||b.body||b.impact||
    !(b.leaderId===c.id&&(b.reason==='follow'||b.reason==='yield')||b.previousYield===c.id)||
    c.trailer||b.trailer||c.busLine||b.busLine||c.halfLength>3||b.halfLength>3)return false;
  const along=(x-b.x)*b.fx+(z-b.z)*b.fz;
  const facing=fx*b.fx+fz*b.fz;
  if(along<=0||facing<.98||c.fx*b.fx+c.fz*b.fz<.98)return false;
  const dx=c.x-x,dz=c.z-z;
  const gain=dx*b.fx+dz*b.fz;
  const turn=(c.fx-fx)*b.fx+(c.fz-fz)*b.fz;
  const side=(c.fz-fz)*b.fx-(c.fx-fx)*b.fz;
  if(gain<=0||gain>.05||gain<.95*Math.hypot(dx,dz)||
      gain<=c.halfLength*Math.abs(turn)+c.halfWidth*Math.abs(side))return false;
  const before={...c,x,z,fx,fz};
  // Keep the ordinary guard for new contacts, including the final few
  // centimetres where only the safety margin is still touching.
  return !!touching(before,b,stepClearance)&&(!touching(c,b)||!!touching(before,b));
}

// A long vehicle or two converging turns can pin a car at a shared node.
// Move only the ordinary car and hold it while the first driver clears.
// The stored permission excludes that one stationary partner from following
// projections. Controls, other road users and the final body guard stay active.
function nodeSweep(driver,waiting,until,others,firstStep=.1){
  const probe={...driver};
  for(let at=driver.at;at<until;){
    probe.at=at=Math.min(until,at+(at-driver.at<.1?firstStep:.1));
    trafficPose(probe);
    for(const other of others){
      if(other===driver)continue;
      const body=other===waiting.original?waiting:other;
      if(touching(probe,body,body===waiting?stepClearance:.08))return false;
    }
  }
  return !touching(probe,waiting,.2);
}

function clearNodeSpace(c){
  c.nodeSpace=null;
}

function prepareNodeSpaces(cars,others,track,dt){
  const clearing=new Map();
  for(const driver of cars){
    const space=driver.nodeSpace;
    if(!space)continue;
    const c=space.car;
    space.elapsed+=dt;
    if(space.path!==driver.path||space.lane!==c.path||!cars.includes(c)||driver.impact||c.impact||
      space.elapsed>(space.segment?75:30)||driver.at>=space.until||c.trailer||c.busLine||
      space.phase!=='pass'&&(driver.at!==space.start||driver.speed!==0)||
      space.phase==='pass'&&(c.speed!==0||Math.abs(c.at-space.stop)>.001)){
      clearNodeSpace(driver);
      continue;
    }
    if(space.phase!=='pass'&&Math.abs(c.at-space.stop)<.001){
      space.phase='pass';
      space.x=c.x;space.z=c.z;
    }
    if(space.phase==='pass'){
      space.passStill=driver.speed<.05?(space.passStill||0)+dt:0;
      if(c.x!==space.x||c.z!==space.z||space.cycle&&space.passStill>4){clearNodeSpace(driver);continue}
      clearing.set(driver,c);
    }else if(space.phase==='forward'){
      if(c.speed>crawlSpeed+.001||!canAdvanceTo(c,space.stop,others)){
        clearNodeSpace(driver);continue;
      }
      clearing.set(c,driver);
    }else if(!canBackTo(c,space.stop,driver,others,track,space.straddled,space.giveWay))clearNodeSpace(driver);
  }
  return clearing;
}

// Two opposing cars can meet mid-segment or at an unsignalled junction
// mouth and stand off staggered: each body projects onto the other's lane
// as a gap-zero leader (互为 leader、双方静止——63.60 秒一类长停车与整片路网
// 连环堵死的根因之一), yet the junction resolvers require a shared next
// node and never see them. Back one of them up just enough for the
// staggered pass — the same reverse-and-hold envelope as the junction
// resolvers — hold it there, and wave the other through its own corridor.
// Both rears are validated by canBackTo, so a queue right behind either
// car keeps this resolver out and the standoff waits.
function reserveSegmentStandoff(driver,c,others,track){
  if(driver.trailer||driver.busLine||c.trailer||c.busLine||
    driver.halfLength>3||c.halfLength>3||driver.waited<4||c.waited<4)return false;
  const span=Math.hypot(driver.x-c.x,driver.z-c.z);
  if(span>12)return false;
  // controlGap 在这里恒为 0——双方的投影正是僵局本身，通行性交给 nodeSweep 验证。
  // 单车道正对会车时让车方要倒出一个全车身+余量（~10–12 m），环数按它给。
  const until=Math.min(driver.at+span+(driver.halfLength||halfLength)+(c.halfLength||halfLength)+2.5,
    driver.path.length-.5);
  if(until<=driver.at+1)return false;
  const head=(c.halfLength||halfLength);
  for(let distance=0;distance<=14;distance+=.5){
    const stop=c.at-distance;
    // 允许倒到路径起点为止：真实路网里路径起点接着它驶入的路口，车身悬过去
    // 与悬进路口同义；夹具的尽头路由同样安全（nodeSweep/canBackTo 全程把关）。
    if(stop<c.path.points[0].at)break;
    if(distance&&!canBackTo(c,stop,driver,others,track))break;
    const waiting={...c,at:stop,original:c};
    trafficPose(waiting);
    if(!nodeSweep(driver,waiting,until,others))continue;
    driver.nodeSpace={car:c,path:driver.path,lane:c.path,start:driver.at,stop,until,
      phase:distance?'reverse':'pass',elapsed:0,x:c.x,z:c.z,segment:true};
    return true;
  }
  return false;
}

// Two drivers can project onto each other's lanes. Prefer a verified
// forward exit. Only offer a fixed retreat if it clears the whole path,
// and reuse the per-step controls and cancellation of other node passes.
// Two drivers can project onto each other's lanes. Prefer a verified
// forward exit. Only offer a fixed retreat if it clears the whole path,
// and reuse the per-step controls and cancellation of other node passes.
function reserveStoppedPair(driver,c,others,track){
  if(driver.trailer||driver.busLine||c.halfLength>3||driver.waited<4||c.waited<4)return false;
  const next=car=>car.path.nodes.find(n=>n.at>car.at);
  const a=next(driver),b=next(c);
  const dot=driver.fx*c.fx+driver.fz*c.fz;
  let length,retreat;
  if(driver.halfLength>=5&&driver.edge.road===c.edge.road&&driver.edge.dir===-c.edge.dir&&dot<-.7){
    // A long rigid vehicle meeting an opposing car on a tight bend.
    // Junctions, lane changes and trailers have separate envelopes.
    length=2*driver.halfLength+8;
    if(a&&a.at-driver.at<length||b&&b.at-c.at<length||
      driver.path.changes?.some(m=>m.end>=driver.at&&m.start<=driver.at+length))return false;
    retreat=2;
  }else{
    if(!a||!b||a.id!==b.id||a.entering||b.entering||a.circulating||b.circulating||
      a.leaving||b.leaving||a.sign||b.sign||driver.halfLength>3)return false;
    if(a.edge.road===b.edge.road){
      // The turning car is already committed. Prefer a stationary
      // neighbour, then try the smallest safe retreat on the through
      // lane if the tail would otherwise clip its front corner.
      if(!a.turn||b.turn||a.edge.dir!==b.edge.dir||a.edge.lane===b.edge.lane||
        a.at-driver.at>a.width||a.at-driver.at>=b.at-c.at)return false;
      length=a.at-driver.at+a.width+driver.halfLength+1;
      retreat=.5;
    }else{
      // At a shallow merge choose one order for both updates.
      if(driver.id>=c.id||driver.waited<=queueSeconds||c.waited<=queueSeconds||dot<.72||
        !sameExit({car:driver,node:a},{car:c,node:b}))return false;
      length=9;
      retreat=.5;
    }
  }
  const until=driver.at+length;
  if(until>driver.path.length-.4||driver.controlGap<length||driver.controlSpeed<=0)return false;
  for(let distance=0;distance<=retreat;distance+=.25){
    const stop=c.at-distance;
    if(distance&&!canBackTo(c,stop,driver,others,track))break;
    const waiting={...c,at:stop,original:c};
    trafficPose(waiting);
    if(!nodeSweep(driver,waiting,until,others))continue;
    driver.nodeSpace={car:c,path:driver.path,lane:c.path,start:driver.at,stop,until,
      phase:distance?'reverse':'pass',elapsed:0,x:c.x,z:c.z};
    return true;
  }
  return false;
}

// A car can commit to a ring entry just before another driver arrives,
// leaving both noses pinned. Let the circulating vehicle clear first if
// possible. Only an entrant already past its line may take the other order.
function reserveRingSpace(cars,others,track,busy){
  const eligible=c=>!busy.has(c)&&!c.speed&&c.still>=queueSeconds&&!c.impact&&!c.overtake&&
    !c.trailer&&!c.busLine&&c.halfLength<=3&&!c.turnSpace&&!c.tailPass&&c.backTo==null;
  const blocked=(a,b)=>a.previousYield===b.id||a.leaderId===b.id&&(a.reason==='follow'||a.reason==='yield');
  for(const ring of cars){
    if(!ring.edge.road.roundabout||!eligible(ring)||ring.still<(ring.ringCheckAt||0))continue;
    const other=cars.find(b=>b!==ring&&eligible(b)&&blocked(ring,b)&&blocked(b,ring));
    if(!other||!touching(ring,other,1.2)||touching(ring,other,stepClearance))continue;
    const parallel=other.edge.road===ring.edge.road&&other.edge.dir===ring.edge.dir&&other.edge.lane!==ring.edge.lane;
    const near=(c,n)=>n.at>=c.at-(parallel?c.halfLength:0)&&n.at-c.at<n.width+c.halfLength+4;
    const a=ring.path.nodes.find(n=>n.circulating&&near(ring,n)&&
      other.path.nodes.some(m=>m.id===n.id&&near(other,m)&&(m.entering||parallel&&m.circulating)));
    if(!a)continue;
    const b=other.path.nodes.find(m=>m.id===a.id&&near(other,m));
    if(parallel&&(a.at-ring.at>b.at-other.at||a.at-ring.at===b.at-other.at&&ring.id>other.id))continue;
    ring.ringCheckAt=ring.still+.5;
    for(const [driver,c,node] of [[ring,other,a],[other,ring,b]]){
      if(node.entering&&(node.at-driver.at>node.width+driver.halfLength+1||
        node.sign&&driver.at<=node.sign.at))continue;
      const until=node.at+node.width+driver.halfLength+1;
      if(until>driver.path.length-.4||driver.controlGap<until-driver.at||driver.controlSpeed<=0)continue;
      const giveWay=c===other&&b.entering&&b.sign?.h.stop===0?b.sign:null;
      // On very short arcs the tail may already cover the previous
      // entry. Neither the centre nor the rear may cross it in reverse.
      const straddled=parallel&&c.path.nodes.find(n=>n.circulating&&!n.leaving&&!n.turn&&
        n.at>=c.at-c.halfLength&&n.at<c.at);
      for(const retreat of [0,.25,.5,.75,1]){
        const stop=c.at-retreat;
        if(retreat&&!canBackTo(c,stop,driver,others,track,straddled,giveWay))break;
        const waiting={...c,at:stop,original:c};
        trafficPose(waiting);
        if(!nodeSweep(driver,waiting,until,others,.005))continue;
        driver.nodeSpace={car:c,path:driver.path,lane:c.path,start:driver.at,stop,until,giveWay,straddled,
          phase:retreat?'reverse':'pass',elapsed:0,x:c.x,z:c.z};
        busy.add(driver);busy.add(c);
        break;
      }
      if(driver.nodeSpace)break;
    }
  }
}

// Multi-car stationary wait cycles (A waits on B, B waits on C, C waits on A)
// often span two close junctions, so no pairwise leader pair exists. Once the
// ordinary pair resolvers have had their window, find strongly connected
// components in the live hold graph and try one coordinated move: a stopped
// partner reverses along its own lane to a verified station while a driver
// advances along a swept corridor clear of every body. Execution reuses the
// nodeSpace state machine; signals, stop lines, closures and the per-step
// footprint guard stay in force throughout.
function reserveWaitCycles(cars,others,track,busy,time){
  const stopped=c=>c.still>=15&&!c.body&&!c.impact&&!c.speed;
  const byId=new Map(cars.map(c=>[c.id,c])),adj=new Map();
  for(const c of cars){
    if(!stopped(c))continue;
    const next=new Set();
    for(const id of [c.leaderId,c.reason==='yield'?c.previousYield:null]){
      if(id==null||id<0)continue;
      const b=byId.get(id);
      if(b&&b!==c&&b.still>=2&&!b.body&&!b.impact)next.add(id);
    }
    adj.set(c.id,next);
  }
  let index=0;const indices=new Map(),low=new Map(),stack=[],onStack=new Set(),sccs=[];
  function strong(v){
    indices.set(v,index);low.set(v,index);index++;stack.push(v);onStack.add(v);
    for(const w of adj.get(v)||[]){
      if(!adj.has(w))continue;
      if(!indices.has(w)){strong(w);low.set(v,Math.min(low.get(v),low.get(w)));}
      else if(onStack.has(w))low.set(v,Math.min(low.get(v),indices.get(w)));
    }
    if(low.get(v)===indices.get(v)){
      const comp=[];let w;
      do{w=stack.pop();onStack.delete(w);comp.push(w);}while(w!==v);
      if(comp.length>=2)sccs.push(comp);
    }
  }
  for(const id of [...adj.keys()].sort((a,b)=>a-b))if(!indices.has(id))strong(id);
  sccs.forEach(comp=>comp.sort((a,b)=>a-b));
  sccs.sort((a,b)=>a[0]-b[0]);
  const carOk=c=>c&&!c.trailer&&!c.busLine&&!c.impact&&!c.body&&!c.overtake&&c.halfLength<=4;
  let sweeps=0;
  for(const comp of sccs){
    const inComp=new Set(comp);
    let done=false;
    for(const id of comp){
      if(done||sweeps>=60)break;
      const driver=byId.get(id);
      if(!driver||busy.has(driver)||driver.trailer||driver.busLine||driver.overtake||driver.halfLength>4||
        (driver.reason!=='yield'&&driver.reason!=='follow')||time<(driver.cycleDriverCheckAt||0))continue;
      const targets=[...adj.get(id)||[]].filter(tid=>inComp.has(tid)).sort((a,b)=>a-b);
      driver.cycleDriverCheckAt=time+1;
      for(const tid of targets){
        if(done)break;
        const c=byId.get(tid);
        if(!carOk(c)||c.speed!==0||c.still<4||busy.has(c))continue;
        if(Math.hypot(driver.x-c.x,driver.z-c.z)>20)continue;
        // Only the rear may overhang an already-passed give-way marking; the
        // centre stays upstream of it so lookAhead never re-arms that line.
        // Stop signs and signals keep the full guard.
        const giveWay=c.path.signs.filter(s=>s.h.stop===0&&s.at<c.at).sort((a,b)=>b.at-a.at)[0]||null;
        const proj=project(driver.path.points,pathIndex(driver.path,driver.at),driver.at,c,35,4);
        const base=(Number.isFinite(proj)?proj:0)+(c.halfLength||halfLength)+(driver.halfLength||halfLength)+1.5;
        const untils=[];
        for(const u0 of [driver.at+3.5,driver.at+5.5,driver.at+base,driver.at+base+6]){
          const u=Math.min(driver.path.length-.5,u0);
          if(u>driver.at+2.5&&!untils.includes(u))untils.push(u);
        }
        for(let retreat=0;retreat<=10&&!done;retreat+=.5){
          const stop=c.at-retreat;
          if(retreat&&!canBackTo(c,stop,driver,others,track,null,giveWay))break;
          const waiting={...c,at:stop,original:c};
          trafficPose(waiting);
          for(const until of untils){
            if(sweeps>=60)break;
            sweeps++;
            if(!nodeSweep(driver,waiting,until,others,.1))continue;
            driver.nodeSpace={car:c,path:driver.path,lane:c.path,start:driver.at,stop,until,giveWay,
              phase:retreat?'reverse':'pass',elapsed:0,x:c.x,z:c.z,straddled:null,segment:true,cycle:true};
            busy.add(driver);busy.add(c);
            done=true;
            break;
          }
        }
      }
    }
  }
}

function sharedNodeSpace(cars,others,track,time){
  const busy=new Set(cars.flatMap(c=>c.nodeSpace?[c,c.nodeSpace.car]:[]));
  reserveRingSpace(cars,others,track,busy);
  const ordinary=n=>!n.entering&&!n.circulating&&!n.leaving;
  for(const driver of cars){
    if(driver.nodeSpace||busy.has(driver)||driver.turnSpace||driver.tailPass||driver.speed||driver.still<1.5||driver.impact||
      (driver.previousYield==null&&!(driver.leaderId!=null&&
        (driver.reason==='follow'||driver.reason==='yield')))||time<(driver.nodeCheckAt||0))continue;
    const c=cars.find(row=>row.id===(driver.previousYield??driver.leaderId));
    if(!c)continue;
    const mutualQueue=c.leaderId===driver.id&&(driver.leaderId===c.id||driver.previousYield===c.id)&&
      (driver.reason===''||driver.reason==='follow'||driver.reason==='yield')&&
      (c.reason==='follow'||c.reason==='yield');
    const matchingStraight=n=>c.path.nodes.find(m=>m.id===n.id&&!m.turn&&!m.sign&&ordinary(m)&&m.at>c.at&&
      m.at-c.at<=(c.halfLength||halfLength)+m.width+4);
    const opposingStraight=n=>{
      const m=matchingStraight(n);
      return m&&m.edge.road===n.edge.road&&m.edge.dir===-n.edge.dir;
    };
    const opposingTurn=driver.halfLength<=3&&c.halfLength>=5&&
      driver.path.nodes.find(n=>n.turn&&!n.sign&&ordinary(n)&&n.at<driver.at&&
        driver.at-n.at<=(driver.halfLength||halfLength)+n.width+3&&opposingStraight(n));
    const rigidTurn=driver.halfLength>=5&&!driver.trailer&&!driver.busLine&&
      driver.path.nodes.find(n=>n.turn&&!n.sign&&ordinary(n)&&
        Math.abs(n.at-driver.at)<=(driver.halfLength||halfLength)+n.width+2&&matchingStraight(n));
    // Opposite-direction drivers can project onto each other as leaders
    // after a short car has committed to a turn across a rigid truck's arm.
    // Keep this recovery to the same unsignalled node, after the short car
    // has passed it and while the truck is still upstream.
    const rigidOncomingQueue=mutualQueue&&!!opposingTurn&&!c.trailer&&!c.busLine;
    const rigidTurnQueue=mutualQueue&&!!rigidTurn&&c.halfLength<=3&&!c.trailer&&!c.busLine;
    const rigidSweepQueue=rigidOncomingQueue||rigidTurnQueue;
    // 段中/路口嘴的深僵局：互为 gap-0 前车、双停超过逃跑阈值（60 秒，远超一切
    // 路口解算器的窗口，彼此的窗口早已错过）、车身间隙够不到贴身解算器——
    // 它们越过了 reserveStoppedPair 的节点窗口，此前无人接管（63.60 秒一类
    // 长停车与整片路网连环堵死的根因之一）。放在贴身卫兵之前单独接管，
    // 其余路径一字不动。
    const standoffEscape=mutualQueue&&!rigidSweepQueue&&!busy.has(c)&&c.backTo==null&&
      driver.still>=60&&c.still>=60&&
      !touching(driver,c,.2)&&!touching(driver,c,stepClearance);
    if(busy.has(c)||c.turnSpace||c.tailPass||c.backTo!=null||c.speed||c.still<1.5||c.impact||c.trailer||c.busLine||
      (c.halfLength>3&&!rigidSweepQueue)||
      c.leaderId!==driver.id||touching(driver,c,stepClearance)&&!standoffEscape)continue;
    if(mutualQueue&&!rigidSweepQueue&&touching(driver,c,.2)){
      driver.nodeCheckAt=time+.5;
      if(reserveStoppedPair(driver,c,others,track)){
        busy.add(driver);busy.add(c);
        continue;
      }
    }
    if(standoffEscape){
      driver.nodeCheckAt=time+.5;
      if(reserveSegmentStandoff(driver,c,others,track)){
        busy.add(driver);busy.add(c);
        continue;
      }
    }
    if(!rigidSweepQueue&&!touching(driver,c,.08))continue;
    const matchingTurn=n=>c.path.nodes.find(m=>m.id===n.id&&m.turn&&ordinary(m)&&
      Math.abs(m.at-c.at)<m.width+c.halfLength+6);
    const node=driver.path.nodes.find(n=>{
      if(n.sign||!ordinary(n)||Math.abs(n.at-driver.at)>=n.width+(driver.rearLength||driver.halfLength)+6)return false;
      if(rigidOncomingQueue&&n===opposingTurn&&matchingStraight(n))return true;
      if(rigidTurnQueue&&n===rigidTurn&&matchingStraight(n))return true;
      if(!n.turn)return (driver.halfLength>=5||driver.trailer)&&matchingTurn(n);
      if(n.at>driver.at||driver.trailer||driver.busLine)return false;
      const m=matchingTurn(n);
      return m&&!m.sign&&m.at>c.at&&parallelTurns({car:driver,node:n},{car:c,node:m});
    });
    if(!node)continue;
    const rigidSweep=rigidOncomingQueue&&node===opposingTurn||rigidTurnQueue&&node===rigidTurn;
    const turn=matchingTurn(node)||(rigidSweep?matchingStraight(node):null);
    const giveWay=turn?.sign;
    if(giveWay&&(giveWay.h.stop!==0||giveWay.at<c.at-c.halfLength||giveWay.at>=c.at||
      turn.at<=c.at||node.at<=driver.at||!sameExit({car:driver,node},{car:c,node:turn})))continue;
    driver.nodeCheckAt=time+.5;
    const until=node.at+node.width+(driver.rearLength||driver.halfLength||halfLength)+
      (rigidSweep?(c.halfLength||halfLength):0)+1;
    if(until>driver.path.length-.4||until<=driver.at)continue;
    const forward=!!driver.trailer&&!giveWay;
    for(const d of rigidSweep?[.25,.5,.75,1]:giveWay||node.turn?[.25,.5]:forward?[.5,1,1.5,2]:[1,1.5,2,2.5,3]){
      const stop=c.at+(forward?d:-d),waiting={...c,at:stop,original:c};
      if(forward?c.controlGap<d||c.controlSpeed<=0||!canAdvanceTo(c,stop,others):
        !canBackTo(c,stop,driver,others,track,null,giveWay))continue;
      trafficPose(waiting);
      if(!nodeSweep(driver,waiting,until,others))continue;
      driver.nodeSpace={car:c,path:driver.path,lane:c.path,start:driver.at,stop,until,giveWay,
        phase:forward?'forward':'reverse',elapsed:0};
      busy.add(driver);busy.add(c);
      break;
    }
  }
  reserveWaitCycles(cars,others,track,busy,time);
  for(const driver of cars){
    const space=driver.nodeSpace;
    if(!space)continue;
    const c=space.car;
    if(space.phase==='pass'){
      c.leaderId=driver.id;
      constrain(c,0,'yield');
      driver.target=Math.min(driver.target,1.5);
      if(space.cycle){
        // nodeSweep already verified this corridor; junction priority may
        // still reference the retreating partner as an occupant. Restore only
        // the gap left by hard controls and clamp to the verified corridor.
        const room=Math.max(0,space.until-driver.at);
        const gap=Math.min(room,driver.controlGap??Infinity);
        if(gap>driver.gap){driver.gap=gap;if(gap>0)driver.leaderId=null;}
        driver.target=driver.gap>.05?Math.min(1.5,Math.max(.8,driver.controlSpeed||0)):0;
      }
      continue;
    }
    const remaining=space.stop-c.at;
    if(space.phase==='reverse'){
      // 段中僵局的通过方本来就被对方投影钉死（controlGap=0 是解算的前提而非障碍），
      // 前向净空只对路口解算器有意义；倒车安全性由 canBackTo 逐步把关。
      if(!space.segment&&(driver.controlGap<space.until-driver.at||driver.controlSpeed<=0)||
        !canBackTo(c,space.stop,driver,others,track,space.straddled,space.giveWay)){clearNodeSpace(driver);continue}
      c.backTo=space.stop;
    }else{
      if(space.elapsed===0){
        driver.leaderId=c.id;
        constrain(driver,0,'yield');
        continue;
      }
      // Following was relaxed only for this partner before this step's
      // controls and all other following constraints were calculated.
      if(c.gap<remaining||c.controlGap<remaining||c.target<=0||!canAdvanceTo(c,space.stop,others)){
        clearNodeSpace(driver);constrain(c,0,'yield');continue;
      }
      c.gap=Math.min(c.gap,remaining);
      c.target=Math.min(c.target,crawlSpeed);
    }
    driver.leaderId=c.id;
    constrain(driver,0,'yield');
  }
}

// All vehicles decide from the same snapshot. Driving order never grants a
// second car permission to enter a crossing during the first car's update.
export function advanceTraffic(cars,player,track,time,dt,onCrossing){
  if(dt<=0)return;
  const players=Array.isArray(player)?player.slice().sort((a,b)=>a.seat-b.seat):[player];
  const others=[...cars,...players];
  for(const c of cars)if(c.body)resumeLane(c,others);
  if(cars.some(c=>c.body))cars=cars.filter(c=>!c.body);
  const clearing=prepareNodeSpaces(cars,others,track,dt);
  startOvertakes(cars,others,track);
  const requests=[];
  for(const car of cars){
    lookAhead(car,others,players,track,time,dt,requests,clearing.get(car));
    car.yielding=null;
    car.backTo=null;
  }
  for(const {front,back,room} of requests){
    if(room>=back.gap||front.controlGap<=0&&front.reason!=='yield')continue;
    front.yielding=back.id;
    back.leaderId=front.id;
    constrain(back,room,'yield');
    back.controlGap=room;back.controlSpeed=back.target;
  }
  for(const truck of cars)if(truck.trailer)for(const car of cars){
    if(car!==truck&&(truck.x-car.x)**2+(truck.z-car.z)**2<35**2)reserveBend(truck,car);
  }
  releaseQueue(cars,others);
  sharedExits(cars);
  junctions(cars,players,track,others);
  for(const c of cars)if(c.trailer)trailerClearance(c,cars,others);
  for(const c of cars)if(!c.trailer&&(c.tailPass||c.previousYield!=null))trailerClearance(c,cars,others);
  for(const c of cars)if(c.trailer||c.halfLength>=5)turnRoom(c,cars,others,track);
  sharedNodeSpace(cars,others,track,time);
  for(const c of cars){
    const previous=c.speed;
    const speed=Math.min(previous+dt*2.05,Math.max(previous-dt*5.5,c.target),trafficLimit(c,c.limit,c.edge?.road?.roundabout));
    const scale=c.overtake?Math.hypot(1,passingSlope(c.overtake,c.at)):1;
    const move=c.backTo==null?Math.min(c.gap,(previous+speed)*dt*.5/scale):Math.max(c.backTo-c.at,-crawlSpeed*dt);
    const hit=c.impact;
    if(hit){
      // Damped suspension of the lane offset. Keep post-impact motion even
      // when a signal or a stopped leader prevents commanded acceleration.
      const decay=Math.exp(-2.5*dt);
      for(const axis of ['x','z']){
        const v='v'+axis,u=hit[v]+2.5*hit[axis];
        hit[axis]=(hit[axis]+u*dt)*decay;
        hit[v]=(hit[v]-2.5*u*dt)*decay;
      }
      if(Math.abs(hit.x)+Math.abs(hit.z)+Math.abs(hit.vx)+Math.abs(hit.vz)<.005)c.impact=null;
    }
    const start=c.at,previousTrailer=c.trailer,x=c.x,z=c.z,fx=c.fx,fz=c.fz;
    c.at+=move;
    c.speed=move<0||move>=c.gap?0:speed;
    trafficPose(c);
    if(move!==0&&!hit){
      // The slow pass still checks a positive gap on every physical step.
      const waiting=c.speed<=crawlSpeed&&c.tailPass?.waiting;
      for(const b of others){
        if(c===b||!touching(c,b,b===waiting ? .01 : stepClearance))continue;
        if(move>0&&previous<=crawlSpeed&&separatingLeader(c,b,x,z,fx,fz)){
          c.speed=Math.min(c.speed,crawlSpeed);
          continue;
        }
        c.at=start;c.trailer=previousTrailer;
        c.speed=0;c.gap=0;c.reason='yield';c.leaderId=b.id??-1;
        trafficPose(c);
        break;
      }
    }
    // The player's physics substeps resolve player contacts. For two lane
    // drivers split penetration and exchange only closing normal velocity.
    for(const other of cars){
      if(c===other||!c.impact&&!other.impact)continue;
      const contact=touching(c,other);
      if(!contact)continue;
      const {nx,nz,bestDepth}=contact;
      const vx=c.fx*c.speed+(c.impact?.vx||0)-other.fx*other.speed-(other.impact?.vx||0);
      const vz=c.fz*c.speed+(c.impact?.vz||0)-other.fz*other.speed-(other.impact?.vz||0);
      const impulse=1.08*Math.max(0,vx*nx+vz*nz);
      const share=(c.mass||1400)/((c.mass||1400)+(other.mass||1400));
      const push=bestDepth+.005;
      displaceTraffic(c,-nx*push*(1-share),-nz*push*(1-share),-nx*impulse*(1-share),-nz*impulse*(1-share));
      displaceTraffic(other,nx*push*share,nz*push*share,nx*impulse*share,nz*impulse*share);
    }
    if(onCrossing&&c.at>start)for(const node of c.path.nodes){
      if(node.at>c.at)break;
      if(node.at>start)onCrossing({type:'crossing',id:c.id,tripId:c.tripId,way:node.edge.road.id,
        node:node.id,turn:node.turn,x:node.point.x,z:node.point.z});
    }
    c.braking=!!c.impact||c.speed<previous-.2*dt||c.speed<.2;
    c.still=c.speed<.15?c.still+dt:0;
    if(c.overtake&&c.at>=c.overtake.start+c.overtake.end)c.overtake=null;
    if(!c.overtake&&c.still&&c.backTo==null&&(c.reason==='follow'||c.reason==='yield'))
      c.blockedFor=(c.blockedFor||0)+dt;
    else c.blockedFor=c.retryPassAt=0;
    if(!c.still){c.checkExitAt=0;c.checkLinkAt=0;c.tailCheckAt=0;c.ringCheckAt=0;if(c.trailer)c.spaceCheckAt=0}
    // Creeping a few centimetres while a gap opens does not lose one's
    // queue position. Reset once the driver has made actual progress.
    if(c.waitAt==null||Math.abs(c.at-c.waitAt)>1){
      c.waitAt=c.at;c.waited=0;c.nextSweep=0;c.crossPast=null;
    }else c.waited+=dt;
  }
}

// The automatic player follows the same queue, without mistaking a stopped
// vehicle for an obstacle requiring the driver's reverse/reset routine.
export function trafficLeader(cars,nav,player){
  const {points,cum,ptr=0}=nav;
  if(!cars.length||!points?.length)return Infinity;
  const start=Math.max(0,ptr-1),p=player.position;
  let best=Infinity;
  for(const c of cars){
    if((c.x-p.x)**2+(c.z-p.z)**2>170**2)continue;
    let along=0;
    for(let j=start;j+1<points.length&&cum[j]-cum[ptr]<170;j++){
      const a=points[j],b=points[j+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      if(len<.01)continue;
      if(j<=ptr)along=Math.max(along,cum[j]-cum[start]+Math.max(0,Math.min(len,((p.x-a.x)*dx+(p.z-a.z)*dz)/len)));
      const u=((c.x-a.x)*dx+(c.z-a.z)*dz)/len;
      if(u<0||u>len||Math.abs((c.x-a.x)*dz-(c.z-a.z)*dx)>2*len||
        Math.abs(a.y+(b.y-a.y)*u/len-c.y)>2.2)continue;
      const d=cum[j]-cum[start]+u-along;
      if(d>0)best=Math.min(best,Math.max(.1,d-(c.rearLength||c.halfLength||halfLength)));
    }
  }
  return best;
}
