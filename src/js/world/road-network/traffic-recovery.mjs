import {clamp} from '../../simulation/math.mjs';
import {footprintContact,displaceTraffic} from '../../simulation/collision-system/car-pair.mjs';
import {nzSignalState} from '../streaming/nz-streets.mjs';
import {pathIndex,trafficPose,trafficSameLevel,trafficStation} from './traffic-route.mjs';
import {passingLane} from './traffic-overtake.mjs';

// A crash can leave the car across the road. Use its own route and deck,
// including the passing line if it was changing lanes when hit.
function laneTarget(c,canSteer){
  const lane=c.overtake?passingLane(c):c.path;
  let best=canSteer ? 7**2 : .75**2,at;
  // A route may visit the same street twice. Keep the search local to
  // the last occupied station, including the distance of the collision.
  const anchor=c.path.points[c.ptr??0];
  const reach=Math.hypot(c.x-anchor.x,c.z-anchor.z)+8;
  const start=pathIndex(lane,c.at-reach,c.overtake?0:c.ptr);
  for(let i=start;i+1<lane.points.length;i++){
    const a=lane.points[i],b=lane.points[i+1];
    if(a.at>c.at+reach)break;
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.01||!canSteer&&c.fx*dx+c.fz*dz<.975*len)continue;
    const t=clamp(((c.x-a.x)*dx+(c.z-a.z)*dz)/(len*len),0,1);
    const d=(a.x+t*dx-c.x)**2+(a.z+t*dz-c.z)**2;
    if(d>=best||Math.abs(a.y+t*(b.y-a.y)-c.y)>1)continue;
    best=d;at=a.at+t*(b.at-a.at);
  }
  if(at==null)return;
  const target={...c,at,impact:null};
  trafficPose(target);
  return target;
}

function clearGap(c,target,others){
  for(const other of others){
    if(c===other||!trafficSameLevel(target,other,1.65))continue;
    if(footprintContact(target,other,.5))return false;
    const x=other.x-target.x,z=other.z-target.z,along=x*target.fx+z*target.fz;
    if(Math.abs(x*target.fz-z*target.fx)>(target.halfWidth??1)+(other.halfWidth??1)+.5)continue;
    const delta=target.speed-(other.body?.speed??other.speed)*(target.fx*other.fx+target.fz*other.fz);
    const gap=(target.halfLength??2.3)+(other.halfLength??2.3)+1.5;
    if(Math.abs(along)<gap+Math.max(0,delta*Math.sign(along))*1.5)return false;
  }
  return true;
}

// Check the whole car through the steering arc, including the tail swinging
// out in reverse. Re-evaluate before each input, leaving room to brake.
function clearArc(c,target,others,track,time,steer,reverse){
  const {spec}=c.body,axle=spec.wheelbase*spec.wdF;
  const k=Math.tan(steer*spec.maxSteer)/spec.wheelbase;
  // Allow .35 s to react, 3 m/s² to stop and .65 m of free space.
  const steps=Math.ceil((.65+c.speed*.35+c.speed*c.speed/6)/.15);
  const ds=reverse?-.15:.15;
  const probe={halfLength:c.halfLength,halfWidth:c.halfWidth};
  const near=others.filter(b=>b!==c&&Math.hypot(c.x-b.x,c.z-b.z)<
    c.halfLength+(b.rearLength||b.halfLength||2.25)+6+1.5*Math.abs(b.speed||0)&&trafficSameLevel(c,b,1.65));
  let x=c.x-axle*c.fx,z=c.z-axle*c.fz;
  let lo=target.at,hi=target.at;
  for(let i=1;i<=steps;i++){
    const yaw=c.yaw+k*ds*i;
    x+=ds*Math.sin(yaw-k*ds*.5);
    z+=ds*Math.cos(yaw-k*ds*.5);
    probe.fx=Math.sin(yaw);probe.fz=Math.cos(yaw);
    probe.x=x+axle*probe.fx;probe.z=z+axle*probe.fz;
    const at=target.at+(probe.x-target.x)*target.fx+(probe.z-target.z)*target.fz;
    lo=Math.min(lo,at);hi=Math.max(hi,at);
    for(const b of near){
      if(footprintContact(probe,b,.25))return false;
      // Do not pull across a moving driver's path. A reversing player
      // approaches from the opposite end of the same swept rectangle.
      const speed=b.body?.speed??b.speed??0;
      if(Math.abs(speed)<.5)continue;
      const dx=probe.x-b.x,dz=probe.z-b.z;
      const along=dx*b.fx+dz*b.fz;
      if(along*speed<=0)continue;
      const travel=Math.sign(speed)*Math.min(Math.abs(along),1.5*Math.abs(speed));
      // Translate the probe so both a tractor and its trailer are tested.
      const approach={...probe,x:probe.x-b.fx*travel,z:probe.z-b.fz*travel};
      if(footprintContact(approach,b,.4))return false;
    }
  }
  // Do not back across a node or enter a roundabout without a reservation.
  if(c.path.nodes.some(n=>reverse&&n.at>=lo-c.halfLength&&n.at<=hi||
    n.entering&&n.at>=lo&&n.at<=hi+c.halfLength))return false;
  if(reverse&&c.path.changes?.some(m=>m.end>=lo&&m.start<=hi))return false;
  lo-=c.halfLength;hi+=c.halfLength+.4;
  if(lo<c.path.points[0].at||hi>c.path.length||c.path.signs.some(s=>s.at>=lo&&s.at<=hi))return false;
  for(const edge of c.path.edges){
    if(edge.end<lo)continue;
    if(edge.start>hi)break;
    if(track.reports?.segments.get(Math.min(edge.from,edge.to))?.closed)return false;
    for(const h of track.signalStops?.get(edge.road.id)||[]){
      if(h.walk||edge.fx*h.fx+edge.fz*h.fz<.7)continue;
      const at=trafficStation(edge,h.sx,h.sz);
      if(at>=lo&&at<=hi&&(at<=target.at&&reverse||nzSignalState(h,time)!==2))return false;
    }
  }
  return true;
}

function steerBack(c,target,others,track,time,backing){
  const {spec,speed}=c.body;
  const dot=target.fx*c.fx+target.fz*c.fz,cross=c.fx*target.fz-c.fz*target.fx;
  const angle=Math.atan2(cross,dot);
  const side=(c.x-target.x)*target.fz-(c.z-target.z)*target.fx;
  // Where would the rear axle finish if we drove forward at full lock?
  // If that would swing us further off the road, back into the turn first.
  const rear=side-spec.wheelbase*spec.wdF*cross;
  const radius=spec.wheelbase/Math.tan(spec.maxSteer);
  const outward=rear*Math.sign(angle)+radius*(1-dot);
  // In a pile-up the following car may occupy the reverse arc. Pull
  // forward instead if the turn stays within .75 m of the current offset.
  const pullOut=dot>.6&&outward<Math.abs(side)+.75&&(speed>.03||others.some(b=>b!==c&&b.body&&
    (b.x-c.x)*target.fx+(b.z-c.z)*target.fz<0&&trafficSameLevel(c,b,1.65)&&footprintContact(c,b,1.6)));
  const reverse=!pullOut&&Math.abs(angle)>.35&&outward>(backing ? .2 : 1.1);
  const steer=reverse?Math.sign(angle):clamp((-1.65*angle-.44*rear)/spec.maxSteer,-1,1);
  if(!clearArc(c,target,others,track,time,steer,reverse))return;
  if(reverse&&speed>.03||!reverse&&speed<-.03)return {steer,throttle:0,brake:.55,reverseRequest:false};
  if(reverse)return {steer,throttle:0,brake:clamp((1.05+speed)*.34,.001,.22),reverseRequest:true};
  return {steer,throttle:clamp((1.55-speed)*.44,0,.44),brake:clamp((speed-1.65)*.5,0,.48),reverseRequest:false};
}

export function resumeLane(c,others,track,time){
  const {body}=c,{rb,age,lateral,yawRate,spec,recovery}=body;
  body.recovery=null;
  if(age<1||Math.abs(rb.v[1])>.6||rb.travel.filter(v=>v>0).length<3||1-2*(rb.q[0]**2+rb.q[2]**2)<.92)return;
  const stable=Math.abs(lateral)<=.55&&Math.abs(yawRate)<=.2;
  // Start only from rest. Once moving, allow the yaw rate of a tight
  // low-speed turn while keeping the rigid body and contact solver active.
  const canSteer=age>=2&&spec?.wheelbase&&!spec.bike&&!c.trailer&&!c.busLine&&c.halfLength<=3&&
    (recovery?c.speed<2.5&&Math.abs(yawRate)<.8:stable&&c.speed<.12);
  if(!stable&&!canSteer)return;
  const target=laneTarget(c,canSteer);
  if(!target)return;
  const near=Math.hypot(target.x-c.x,target.z-c.z)<(recovery ? .4 : .75);
  const aligned=c.fx*target.fx+c.fz*target.fz>(recovery ? .995 : .975);
  if(stable&&near&&aligned&&(body.speed??c.speed)>=-.03&&clearGap(c,target,others)){
    c.body=null;c.at=target.at;c.impact=null;c.roadPlane=null;
    const {x,z}=c;
    trafficPose(c);
    displaceTraffic(c,x-c.x,z-c.z,0,0);
  }else if(canSteer){
    body.recovery=steerBack(c,target,others,track,time,recovery?.reverseRequest);
  }
}
