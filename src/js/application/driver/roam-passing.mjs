import {tailReach} from '../../simulation/vehicle-dynamics/articulation.mjs';
import {project,predict} from './roam-motion.mjs';

// A stopped queue on a wide approach may leave a usable middle lane.
// Require a gap to move back ahead of the car before the crossing itself.
function queueRoom(nav,track,plan,car,cars,leader,d){
  if(leader.reason!=='signal'||leader.indicator||leader.speed>5||d<11||d>23||
    car.speed>12||d<car.speed*1.65||nav.cum.at(-1)-plan.at<d+20)return false;
  const hd=nav.hd[nav.ptr],fx=Math.sin(hd),fz=Math.cos(hd);
  if(Math.cos(hd-car.yaw)<.99)return false;
  for(let i=nav.ptr;i<nav.route.length&&nav.cum[i]-plan.at<d+17;i++){
    const key=nav.route[i],s=track.samples[key],r=track.roads[s.road];
    if((s.w||r.w)<9||r.roundabout||r.structure||r.mappedTunnel||
      plan.curve[i]>.028||Math.cos(nav.hd[i]-hd)<.965)return false;
    const node=track.junctionBySample?.get(key);
    if(node?.length>2||node?.some(k=>{
      const b=track.samples[k],road=track.roads[b.road];
      return k>road._start&&k<road._end;
    }))return false;
  }
  for(const c of cars){
    if(c===leader)continue;
    const dx=c.x-car.position.x,dz=c.z-car.position.z;
    const ahead=dx*fx+dz*fz,side=dz*fx-dx*fz;
    if(ahead< -12||ahead>d+19+c.speed*5||Math.abs(c.y-car.position.y)>3+Math.abs(ahead)*.14)continue;
    if(Math.abs(side-2)<5+c.speed*4*Math.abs(c.fz*fx-c.fx*fz))return false;
  }
  return true;
}

// A way split in two by the importer can carry straight on. Count exits,
// not OSM way identifiers, when reserving a stretch of road for a pass.
function intersection(track,k){
  const node=track.junctionBySample?.get(k);
  if(!node)return false;
  return node.length!==2||node.some(i=>{
    const r=track.roads[track.samples[i].road];
    return i!==r._start&&i!==r._end;
  });
}

function pairedLane(track,nav,j){
  const k=nav.route[j],s=track.samples[k],r=track.roads[s.road];
  const forward=s.t?s.t.x*Math.sin(nav.hd[j])+s.t.z*Math.cos(nav.hd[j])>=0:true;
  const n=s.lanes??r.lanes??2;
  if(r.oneway)return forward&&n>=2;
  const tagged=track.streets?.traffic?.lanes?.(r.id,forward?1:-1);
  return n>=4||n>=3&&tagged?.length>=2;
}

// On a divided street, a side entrance does not end the inside lane.
// Full intersections, exits from the main road and changes of level do.
function crossing(track,nav,j,paired){
  const key=nav.route[j];
  if(!intersection(track,key))return false;
  if(!paired)return true;
  const s=track.samples[key],r=track.roads[s.road],node=track.junctionBySample.get(key);
  if(!r.oneway||node.length!==2||key===r._start||key===r._end||
     track.samples[nav.route[j+1]]?.road!==s.road)return true;
  const other=track.roads[track.samples[node.find(i=>i!==key)]?.road];
  return !other||other.rank<=r.rank||other.w>r.w;
}

// Compute the overtaking distance including the other car's acceleration,
// the player's braking profile and the time needed to steer back to the left.
function passingWindow(nav,track,plan,car,leader,d,paired,limit){
  const v=car.speed,{cum,route,ptr}=nav;
  const clearance=(car.spec.rig?tailReach(car.spec.rig):(car.spec.bodyLength||4.6)*.5)+(leader.halfLength||2.25)+3;
  let speed=v,other=leader.speed,along=0,advance=0,index=ptr,next=leader.ptr||0;
  const path=leader.path?.points,dt=.25;
  for(let time=dt;time<=(paired?8:6.5);time+=dt){
    while(index+1<cum.length&&cum[index]<plan.at+along)index++;
    // Keep the same corner and crest constraints as the normal driver.
    let target=limit*limit;
    for(let j=index;j<cum.length;j++){
      const ahead=cum[j]-plan.at-along;
      if(ahead>speed*speed/(2*plan.brake)+20)break;
      const k=plan.curve[j],lateral=paired&&k<=.023?6.7:4.7;
      const cap=Math.min(plan.speed[j]**2,lateral*plan.traction/Math.max(.0001,k));
      target=Math.min(target,cap+2*plan.brake*Math.max(0,ahead-3-speed*.37));
    }
    const accel=Math.max(1,3.25*plan.traction-9.81*plan.grade[index]);
    const pace=Math.min(speed+accel*dt,Math.sqrt(target));
    along+=(speed+pace)*dt*.5;speed=pace;
    if(path){
      while(next+1<path.length&&path[next+1].at<=leader.at+advance)next++;
      const cap=path[next].cap*(leader.pace||1);
      if(Number.isFinite(cap))other=Math.min(other+2.05*dt,Math.max(other-5.5*dt,cap));
    }
    advance+=other*dt;
    if(along<advance+d+clearance)continue;
    const room=along+Math.max(13,speed*1.25)+3;
    if(!paired&&room>175||plan.at+room>=cum.at(-1))return;
    let shift=3.1;
    for(let j=ptr;j<route.length;j++){
      const key=route[j],s=track.samples[key],r=track.roads[s.road],w=s.w||r.w;
      // Check the bend and grade at the actual return station. A sparse
      // sample can otherwise reject a pass for a bend beyond the manoeuvre.
      const excess=cum[j]-plan.at-room;
      const f=excess>0&&j>ptr?Math.min(1,excess/(cum[j]-cum[j-1]||1)):0;
      const k=f?plan.curve[j]*(1-f)+plan.curve[j-1]*f:plan.curve[j];
      const grade=f?plan.grade[j]*(1-f)+plan.grade[j-1]*f:plan.grade[j];
      if(w<5.85||(s.lanes??r.lanes??2)<2||!paired&&(r.structure||s.deck||r.mappedTunnel)||r.roundabout||
        crossing(track,nav,j,paired)||paired&&!pairedLane(track,nav,j)||
        k>(paired?.036:.028)||Math.abs(grade)>.16)return;
      shift=Math.min(shift,w*.5-.12);
      if(cum[j]-plan.at>=room)break;
    }
    if(shift<(car.spec.tw||1.6)*.5+.15+(leader.halfWidth||.93)+.65)return;
    return {room,duration:time+1.6,shift,limit,clearance,paired};
  }
}

// Evaluate vehicles on the curved route, at their own elevation. Reuse
// the local lane projection for cars crossing from the side and for fast
// traffic approaching from behind on the overtaking lane.
function occupied(nav,plan,car,cars,targets,move,from){
  const {room,duration,shift}=move,hit=plan.hit,future=plan.future;
  const half=(car.spec.tw||1.6)*.5+.15;
  for(const c of cars){
    if(targets.includes(c))continue;
    const reach=room+duration*Math.max(12,c.speed)+15;
    if((c.x-car.position.x)**2+(c.z-car.position.z)**2>reach**2)continue;
    for(let t=0;t<=duration+.25;t+=.25){
      predict(c,t,future);
      const err=project(nav,plan.at,future.x,future.y,future.z,from,reach,hit);
      if(err>(shift+4)**2)continue;
      const dot=c.fx*hit.fx+c.fz*hit.fz;
      const span=half+(c.halfWidth||.93)*Math.abs(dot)+
        (c.halfLength||2.25)*Math.abs(c.fx*hit.fz-c.fz*hit.fx)+.32;
      if(hit.side< -span||hit.side>shift+span)continue;
      if(dot<-.6&&hit.d>=-4&&hit.d<room+Math.max(c.speed,8)*(duration-t)+8)return true;
      const progress=room*Math.min(1,t/duration);
      if(hit.d>=progress-9&&hit.d<=progress+Math.max(11,car.speed*.8))return true;
    }
  }
  return false;
}

export function startPass(nav,track,plan,car,cars,leader,d,from){
  if(queueRoom(nav,track,plan,car,cars,leader,d))
    return {room:d+17,duration:5,shift:3.05,limit:12,clearance:7,targets:[leader]};
  const v=car.speed,ptr=nav.ptr,paired=pairedLane(track,nav,ptr);
  // At motorway speed the braking distance is several hundred metres.
  // Start looking for a clear parallel lane before braking for the leader.
  const reach=Math.max(24,paired?v*4.5:Math.min(85,v*3.2));
  if(v<3||d<Math.max(9,v*.72)||d>reach||
    leader.indicator||leader.speed>v+1.2||leader.speed>plan.speedGoal-1||
    plan.traction<.55||Math.abs(car.lateral||0)>1.4||
    Math.cos(nav.hd[ptr]-car.yaw)<.965)return;
  const limit=car.spec.topSpeed||65;
  const hit=plan.hit;
  if(project(nav,plan.at,leader.x,leader.y,leader.z,from,reach,hit)>1)return;
  const row=[{car:leader,d}];
  const queue=Math.max(100,reach);
  if(paired)for(const c of cars){
    if(c===leader||c.indicator||c.speed>limit-3)continue;
    if((c.x-car.position.x)**2+(c.z-car.position.z)**2>queue**2)continue;
    if(project(nav,plan.at,c.x,c.y,c.z,from,queue,hit)>1||hit.d<=d||c.fx*hit.fx+c.fz*hit.fz<.96)continue;
    row.push({car:c,d:hit.d});
  }
  row.sort((a,b)=>a.d-b.d);
  const targets=[];
  for(const target of row){
    const move=passingWindow(nav,track,plan,car,target.car,target.d,paired,limit);
    if(!move)break;
    targets.push(target.car);
    if(!occupied(nav,plan,car,cars,targets,move,from))return {...move,targets};
    if(targets.length===4)break;
  }
}

// Once alongside, finish clearing the other body. Never steer straight
// through it because an estimate expired or an NPC entered the loaded area.
export function continuePass(nav,plan,car,cars,from,dt){
  const move=plan.passing,{targets,clearance}=move,hit=plan.hit;
  let front=-Infinity,behind=Infinity;
  for(const c of targets){
    if(!cars.includes(c)||project(nav,plan.at,c.x,c.y,c.z,from,Math.max(180,move.room),hit)>9)continue;
    front=Math.max(front,hit.d);
    behind=Math.min(behind,hit.d);
  }
  if(front< -clearance){
    plan.cooldown=plan.at+Math.max(14,car.speed);
    return false;
  }
  move.elapsed=(move.elapsed||0)+dt;
  move.check=(move.check||0)-dt;
  if(behind>clearance&&(!dt||move.check<=0)){
    move.check=.15;
    const left=plan.returnAt-plan.at;
    if(left<front+clearance||move.elapsed>move.duration||targets.some(c=>c.indicator)||
       occupied(nav,plan,car,cars,targets,{room:left,shift:move.shift,duration:Math.max(2,move.duration-move.elapsed)},from)){
      plan.cooldown=plan.at+20;
      return false;
    }
  }
  return true;
}
