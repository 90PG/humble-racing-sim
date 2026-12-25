import {footprintContact} from '../../simulation/collision-system/car-pair.mjs';
import {trafficPose,trafficSameLevel,trafficStation} from './traffic-route.mjs';

// 解堵起步阈值：持续被堵（<0.15 m/s）满 5 秒开始找机会绕行。现实驾驶里
// 几秒就会有人借道，10 秒偏保守；无空位时仍按 0.5 秒节奏重试，安全检查不减。
export const queueSeconds=5;
const exitCurve={out:5.5,back:6.5,end:13,exit:true};

// Keep progress relative to the current pose. A replacement host can bind
// the same way to different sample indices and a different start station.
export function saveOvertake(c){
  if(!c.overtake||!c.path)return;
  const {shift,out,back,end,start,exit}=c.overtake;
  return {way:c.edge.road.id,dir:c.edge.dir,lane:c.edge.lane,progress:c.at-start,shift,out,back,end,exit};
}
export function restoreOvertake(c,e,pass){
  if(!pass||c.trailer||c.busLine||c.halfLength>3||
    e.road.id!==pass.way||e.dir!==pass.dir||e.lane!==pass.lane)return;
  const {progress,shift,out,back,end}=pass;
  if(![progress,shift,out,back,end].every(Number.isFinite)||progress>=end||
    c.at+end-progress>c.path.length)return;
  const start=c.at-progress;
  if(pass.exit===true){
    const node=c.path.nodes.find(n=>n.leaving&&n.at>=start-.1&&n.at<=start+5.1);
    if(!node||progress< -32)return;
    if(Math.abs(shift)<=.5&&out===exitCurve.out&&back===exitCurve.back&&end===exitCurve.end)
      return {start,shift,...exitCurve};
    const exit=c.path.edges[node.edge.index+1];
    if(exit?.road.oneway&&usable(exit,exit.lane-Math.sign(shift))&&
      Math.abs(Math.abs(shift)-exit.road.w/exit.road.lanes)<.1&&[6,7,8,9].includes(out)&&back===18&&end===28)
      return {start,shift,out,back,end,exit:true};
    return;
  }
  if(progress<0||e.road.roundabout||out<5||out>9||back<=out||back>30||end-back<6||end-back>10.001||
    !usable(e,e.lane-Math.sign(shift))||
    Math.abs(shift)<2.75||Math.abs(shift)>4.5||Math.abs(Math.abs(shift)-e.road.w/e.road.lanes)>.1)return;
  return {start,shift,out,back,end};
}

// Lane indices run from the driver's left. Reserve the other direction
// even on an unmarked road, and never borrow a turn-only or closed lane.
function usable(edge,lane){
  const n=edge.road.lanes;
  const count=edge.lanes?.length??(edge.road.oneway?n:Math.floor(n/2));
  return lane>=0&&lane<n&&lane<count&&(!edge.lanes||(edge.lanes[lane]&2)!==0);
}

// 借道超车允许占用对向直行车道：双向路上被静止障碍堵死的司机会借对向车道
// 越过障碍（现实驾驶），这是街上司空见惯的动作。对向来车的保护不在这里——
// available 的接近窗口、sweep 的全程身位采样与途中刹车负责；公交道（&2 位）
// 与封闭车道照旧排除。常规定位与让行间距仍用上面的 usable。
function usablePass(edge,lane){
  const n=edge.road.lanes;
  const count=edge.lanes?.length??n;
  return lane>=0&&lane<count&&(!edge.lanes||(edge.lanes[lane]&2)!==0);
}

// Leave steering room when approaching a stationary obstruction. A normal
// stop-line queue retains its usual headway.
export function passingRoom(c,b,dot){
  const e=c.edge;
  return !b.path&&Math.abs(b.speed)<.1&&dot>.9&&!c.busLine&&!c.trailer&&c.halfLength<=3&&
    !e.road.roundabout&&(usable(e,e.lane+1)||usable(e,e.lane-1));
}

// Test both the outward move and the return before leaving the queue.
// Stops on the original lane still apply throughout the manoeuvre.
function corridor(c,track,lane,end,leaving){
  const {at,path,edge}=c;
  const nose=end+c.halfLength+.5;
  if(nose>path.length||path.nodes.some(n=>n!==leaving&&n.at+n.width>=at-c.halfLength&&n.at-n.width<=nose)||
    path.signs.some(s=>s.at>=at-c.halfLength&&s.at<=nose)||
    path.changes?.some(m=>m.end>=at-c.halfLength&&m.start<=nose))return false;
  for(let i=c.aheadIndex??0;i<path.edges.length;i++){
    const e=path.edges[i];
    if(e.end<at)continue;
    if(e.start>nose)break;
    if(track.reports?.segments.get(Math.min(e.from,e.to))?.closed)return false;
    if(leaving){
      const ref=i>leaving.edge.index?path.edges[leaving.edge.index+1]:edge;
      if(e.road!==ref.road||e.dir!==ref.dir||e.lane!==ref.lane)return false;
    }else if(e.road!==edge.road||e.dir!==edge.dir||e.lane!==edge.lane||!usablePass(e,lane)||
      e.fx*c.fx+e.fz*c.fz<.94)return false;
    for(const h of track.signalStops?.get(e.road.id)||[]){
      if(h.walk||e.fx*h.fx+e.fz*h.fz<.7)continue;
      const line=trafficStation(e,h.sx,h.sz);
      if(line>=at&&line<=nose)return false;
    }
  }
  return true;
}

function halfRoad(track,e){
  return Math.min(track.samples?.[e.from]?.w??e.road.w,track.samples?.[e.to]?.w??e.road.w)/2;
}

// On the turn the front is already on the exit while the rear is still
// circulating. Check each corner against the union of the two pavements.
function onExit(probe,segments){
  for(const front of [-probe.halfLength,probe.halfLength])for(const side of [-probe.halfWidth,probe.halfWidth]){
    const x=probe.x+front*probe.fx+side*probe.fz,z=probe.z+front*probe.fz-side*probe.fx;
    if(!segments.some(({e,r})=>{
      const dx=x-e.origin.x,dz=z-e.origin.z;
      const d=Math.max(0,Math.min(e.length,dx*e.fx+dz*e.fz));
      return (dx-e.fx*d)**2+(dz-e.fz*d)**2<=r*r;
    }))return false;
  }
  return true;
}

// A passing lane can be clear alongside but have a faster driver closing
// from behind. Include opposing or reversing players in the same check.
function available(c,leader,others,pass,axis=c){
  for(const b of others){
    if(b===c||b===leader||!trafficSameLevel(c,b,2.2))continue;
    const dx=b.x-axis.x,dz=b.z-axis.z;
    const along=dx*axis.fx+dz*axis.fz,side=dx*axis.fz-dz*axis.fx;
    if(b.overtake&&Math.abs(side)<9&&Math.abs(along)<pass.end+8)return false;
    const closing=b.speed*(b.fx*axis.fx+b.fz*axis.fz);
    const room=(b.rearLength||b.halfLength||2.25)+c.halfLength+2;
    if(Math.abs(side-pass.shift)>(b.halfWidth||.93)+(c.halfWidth||.93)+.6)continue;
    if(along< -room-Math.max(0,closing)*4||along>pass.end+room+Math.max(0,-closing)*10)continue;
    return false;
  }
  return true;
}

// Sample the exact pose used by the live step, including both corners
// on the outside of the lane change. Never weaken the final body guard.
function sweep(c,others,track,pass){
  const probe={...c,overtake:pass};
  const travel=pass.start+pass.end-c.at;
  const near=others.filter(b=>b!==c&&Math.hypot(b.x-c.x,b.z-c.z)<travel+(b.rearLength||b.halfLength||2.25)+7);
  const segments=pass.exit&&c.path.edges.filter(e=>e.origin&&e.end>=pass.start-4&&e.start<=pass.start+pass.end+4)
    .map(e=>({e,r:halfRoad(track,e)-.05}));
  const count=Math.ceil(travel/.125);
  for(let j=0;j<=count;j++){
    probe.at=c.at+travel*j/count;
    trafficPose(probe);
    const e=probe.edge;
    if(segments){
      if(probe.at>=pass.start&&!onExit(probe,segments))return false;
    }else{
      const width=halfRoad(track,e);
      if(!e.origin||!Number.isFinite(width))return false;
      const lateral=(probe.x-e.origin.x)*e.fz-(probe.z-e.origin.z)*e.fx;
      const corner=Math.abs(probe.fx*e.fz-probe.fz*e.fx)*probe.halfLength+
        Math.abs(probe.fx*e.fx+probe.fz*e.fz)*(probe.halfWidth||.93);
      if(Math.abs(lateral)+corner>width-.015)return false;
    }
    for(const b of near)if(footprintContact(probe,b,.12)&&trafficSameLevel(probe,b,1.8))return false;
  }
  return true;
}

// A parked vehicle can obstruct the selected exit lane, or just clip
// the turning arc while parked in the neighbouring lane.
function followExit(c,leader,others,track){
  // Entry metering holds the approach when the exit appears blocked.
  // Plan the same small steering correction before entering, leaving the
  // upstream lane, signals and give-way checks in force until the turn.
  const next=c.path.nodes.find(n=>n.at>=c.at);
  const node=next?.entering?c.path.nodes.find(n=>n.leaving&&n.at===next.exit&&n.at-c.at<=32):
    next?.leaving&&next.at-c.at<=5?next:null;
  if(!node)return;
  const e=c.path.edges[node.edge.index+1];
  if(!e?.origin||!e.road.oneway||e.road.lanes<2||e.fx*leader.fx+e.fz*leader.fz<.92)return;
  const x=leader.x-e.origin.x,z=leader.z-e.origin.z,along=x*e.fx+z*e.fz;
  const width=e.road.w/e.road.lanes,side=x*e.fz-z*e.fx;
  const center=e.road.w/2-(e.lane+.5)*width,offset=side-center;
  if(!(width>=2.75&&width<=4.5)||along<0||along>10||Math.abs(side)>e.road.w/2)return;
  const sameLane=Math.abs(offset)<1;
  const entry=c.path.nodes.findLast(n=>n.entering&&n.at<node.at);
  const start=Math.max(c.at,node.at-(sameLane?3.2:2.5),entry?entry.at+entry.width+c.halfLength+.05:0);
  if(start>=node.at)return;
  const turn={...c,at:start};
  trafficPose(turn);
  if(!turn.edge.road.roundabout||!corridor(turn,track,e.lane,start+(sameLane?28:exitCurve.end),node))return;
  if(sameLane){
    const axis={x:e.origin.x+center*e.fz,z:e.origin.z-center*e.fx,fx:e.fx,fz:e.fz};
    for(const direction of [-1,1]){
      if(!usable(e,e.lane-direction))continue;
      const pass={start,shift:direction*width,back:18,end:28,exit:true};
      if(!available(c,leader,others,pass,axis))continue;
      for(const out of [9,8,7,6]){
        pass.out=out;
        if(sweep(c,others,track,pass))return pass;
      }
    }
    return;
  }
  if(Math.abs(offset)<width-.6)return;
  for(const amount of [.25,.35,.5]){
    const pass={...exitCurve,start,shift:-Math.sign(offset)*amount};
    if(sweep(c,others,track,pass))return pass;
  }
}

// tell receives the reason a request is refused. Only the diagnostic
// overtakeRefusal passes it; the simulation runs unchanged.
function plan(c,leader,others,track,tell){
  const refuse=why=>{tell?.(why)};
  if(!leader)return refuse('no-leader');
  if(Math.abs(leader.speed)>.05)return refuse('leader-moving');
  if(leader.turning)return refuse('leader-turning');
  if(leader.impact)return refuse('leader-impact');
  if(leader.trailer)return refuse('leader-trailer');
  if(leader.overtake)return refuse('leader-overtaking');
  if(leader.busLine)return refuse('leader-bus');
  if(['signal','closure','stop','bus-stop','yield'].includes(leader.reason))return refuse('leader-'+leader.reason);
  if(!trafficSameLevel(c,leader,1.65))return refuse('leader-level');
  if(c.edge.road.roundabout||c.reason==='yield'&&c.path.nodes.find(n=>n.at>=c.at)?.entering){
    const exit=followExit(c,leader,others,track);
    if(!exit)refuse('exit-turn');
    return exit;
  }
  const dx=leader.x-c.x,dz=leader.z-c.z,d=dx*c.fx+dz*c.fz;
  if(d<=0||d>15)return refuse('leader-not-ahead');
  if(Math.abs(dx*c.fz-dz*c.fx)>1.6)return refuse('leader-aside');
  if(leader.fx*c.fx+leader.fz*c.fz<.85)return refuse('leader-heading');
  const e=c.edge,width=e.road.w/e.road.lanes;
  if(!(width>=2.75&&width<=4.5))return refuse('lane-width');
  const back=d+(leader.halfLength||2.25)+c.halfLength+1;
  const end=Math.min(back+10,c.path.length-c.at-3);
  if(end-back<6)return refuse('no-room-ahead');
  for(const side of [-1,1]){
    const lane=e.lane-side;
    if(!usablePass(e,lane)){refuse('lane-unusable');continue}
    if(!corridor(c,track,lane,c.at+end)){refuse('corridor');continue}
    const pass={start:c.at,shift:side*width,out:0,back,end};
    if(!available(c,leader,others,pass)){refuse('gap-occupied');continue}
    for(const out of [9,7,6,5.25,5]){
      if(out>=back)continue;
      pass.out=out;
      if(sweep(c,others,track,pass))return pass;
    }
    refuse('body-sweep');
  }
}

// Diagnostics only: why a blocked driver is not overtaking at this moment.
// Used to attribute long stops in acceptance runs; the simulation never calls it.
export function overtakeRefusal(c,cars,track){
  if(c.overtake)return 'overtaking';
  if(c.blockedFor<queueSeconds-1e-8)return 'blocked-under-'+queueSeconds+'s';
  if(c.speed)return 'moving';
  if(c.impact)return 'impact';
  if(c.trailer)return 'trailer';
  if(c.busLine)return 'bus';
  if(c.halfLength>3)return 'too-long';
  if(c.nodeSpace||c.turnSpace)return 'junction-space';
  if(c.tailPass)return 'tail-pass';
  if(c.backTo!=null)return 'reversing';
  if(c.mergePass&&c.clearUntil>c.at)return 'merge-pass';
  if(c.blockedFor<c.retryPassAt)return 'retry-wait';
  if(c.leaderId==null)return 'no-leader';
  let why='no-pass';
  plan(c,cars.find(b=>b!==c&&(b.id??-1)===c.leaderId),cars,track,code=>{why=code});
  return why;
}

// Resolve simultaneous requests in a stable order, independent of the
// viewing player's distance. Retry a blocked gap without resetting the wait.
export function startOvertakes(cars,others,track){
  let queued;
  for(const c of cars){
    if(!(c.blockedFor>=queueSeconds-1e-8)||c.speed||c.overtake||c.impact||c.trailer||c.busLine||
      c.halfLength>3||c.nodeSpace||c.turnSpace||c.tailPass||c.backTo!=null||c.mergePass&&c.clearUntil>c.at||
      c.blockedFor<c.retryPassAt||c.leaderId==null)continue;
    (queued??=[]).push(c);
  }
  if(!queued)return;
  queued.sort((a,b)=>b.blockedFor-a.blockedFor||a.id-b.id);
  for(const c of queued){
    c.retryPassAt=c.blockedFor+.5;
    const leader=others.find(b=>b!==c&&(b.id??-1)===c.leaderId);
    const pass=plan(c,leader,others,track);
    if(pass){
      c.clearUntil=c.clearPast=null;
      c.mergePass=false;
      c.overtake=pass;
    }
  }
}

// Keep projections on the path the car will actually occupy. The map
// path is immutable, and handover only needs the five curve parameters.
const lanes=new WeakMap();
export function passingLane(c){
  const pass=c.overtake;
  let lane=lanes.get(pass);
  if(lane&&lane.path===c.path)return lane;
  const points=[],probe={...c,impact:null};
  for(let i=c.ptr;c.path.points[i]?.at<pass.start;i++)points.push(c.path.points[i]);
  const count=Math.ceil(pass.end/.4);
  for(let j=0;j<=count;j++){
    probe.at=pass.start+pass.end*j/count;
    trafficPose(probe);
    points.push({x:probe.x,y:probe.y,z:probe.z,at:probe.at});
  }
  for(let i=probe.ptr+1;i<c.path.points.length;i++){
    const p=c.path.points[i];
    points.push(p);
    if(p.at>probe.at+60)break;
  }
  lane={points,path:c.path};
  lanes.set(pass,lane);
  return lane;
}
