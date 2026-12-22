import {SURFACE_DEFAULTS} from '../../simulation/vehicle-dynamics/surfaces.mjs';
import {bodyOverlap} from '../../simulation/collision-system/car-pair.mjs';
import {routeStation} from '../../world/road-network/route-time.mjs';
import {project,predict,sweptGap,rearObstructed} from './roam-motion.mjs';
import {startPass,continuePass} from './roam-passing.mjs';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// Sample in metres, not sample counts. A way can have both 1 m junction
// points and 19 m rural segments, including duplicates at shared nodes.
function point(nav,at,i,out){
  const {points,cum}=nav;
  i=Math.min(i,points.length-2);
  while(i>0&&cum[i]>at)i--;
  while(i<points.length-2&&cum[i+1]<=at)i++;
  const a=points[i],b=points[i+1],len=cum[i+1]-cum[i];
  const t=clamp((at-cum[i])/(len||1),0,1);
  out.x=a.x+(b.x-a.x)*t;
  out.z=a.z+(b.z-a.z)*t;
  out.y=a.y+(b.y-a.y)*t;
  out.fx=(b.x-a.x)/(len||1);out.fz=(b.z-a.z)/(len||1);
  return i;
}

function profile(nav,track,room=false){
  const {points,cum,route}=nav,n=points.length,a={},b={};
  const speed=new Float32Array(n),curve=new Float32Array(n),grade=new Float32Array(n);
  const crest=new Float32Array(n),hairpins=[];
  for(let i=0;i<n;i++){
    const s=track.samples[route[i]],r=track.roads[s.road],p=points[i];
    const w=s.w||r.w||6;
    // Use the pavement available to the car. A divided road can be only
    // one lane wide at a fork and still have a clear straight ahead.
    const open=!r.roundabout&&(w>=5.85||r.oneway&&w>=3.5);
    speed[i]=open?Infinity:Math.max(8,(w-1.9)*11+8);
    if(room){
      const dir=route[i+1]===route[i]-1||route[i-1]===route[i]+1?-1:1;
      const posted=track.streets?.traffic?.limit(r.id,dir);
      const limit=posted>0?posted:r.rank<2?100:r.rank<5?50:30;
      speed[i]=Math.min(speed[i],limit/3.6);
    }
    point(nav,cum[i]-6,i,a);point(nav,cum[i]+6,i,b);
    // Resolve sustained bends and crests over the distance the car actually
    // travels at speed. Keep the short span for sharp turns and abrupt steps.
    const prev=track.samples[route[i-1]],next=track.samples[route[i+1]];
    // A changing width only demands steering if it moves the driving line.
    const taper=prev&&next&&Math.abs((next.w||w)-(prev.w||w))>.6&&
      Math.abs(Math.hypot(prev.p.x-points[i-1].x,prev.p.z-points[i-1].z)-
               Math.hypot(next.p.x-points[i+1].x,next.p.z-points[i+1].z))>.3;
    // Inspect vertical curvature independently of the steering chord.
    // A 40 m chord hides a short hump. Ignore survey chatter on the short
    // windows, but retain sustained changes of grade on longer windows.
    const available=Math.min(cum[i],cum[n-1]-cum[i]);
    for(const run of [6,12,24,40]){
      if(available<run)break;
      if(run>6){point(nav,cum[i]-run,i,a);point(nav,cum[i]+run,i,b)}
      const rise=2*p.y-a.y-b.y;
      const noise=run<=12?.34:.26;
      // After a clear change of grade the entire rise unloads the tyres.
      // Taper the noise allowance away instead of masking a steep summit.
      const signal=clamp((rise-noise)/noise,0,1);
      const curvature=signal*rise/(run*run);
      crest[i]=Math.max(crest[i],curvature);
    }
    if(available>=12){point(nav,cum[i]-6,i,a);point(nav,cum[i]+6,i,b)}
    const span=Math.min(taper?6:open?40:14,available);
    let radius=6;
    const kink=Math.hypot(2*p.x-a.x-b.x,2*p.z-a.z-b.z);
    if(span>6&&Math.abs(2*p.y-a.y-b.y)<.55&&kink<.82&&!r.roundabout){
      radius=span;
      point(nav,cum[i]-radius,i,a);point(nav,cum[i]+radius,i,b);
      // A chord spanning more than the road width cuts inside a real bend.
      // Shorten the window there without amplifying individual noisy samples.
      const bow=Math.hypot(2*p.x-a.x-b.x,2*p.z-a.z-b.z);
      if(bow>w){
        radius=6;
        point(nav,cum[i]-radius,i,a);point(nav,cum[i]+radius,i,b);
      }
    }
    const run=Math.hypot(b.x-a.x,b.z-a.z);
    grade[i]=run>1?clamp((b.y-a.y)/run,-.23,.23):0;
    const slope=Math.abs(grade[i]);
    if(slope>.085)speed[i]=Math.min(speed[i],Math.sqrt(48/slope));
    if(crest[i]>0)speed[i]=Math.min(speed[i],Math.sqrt(4.5/crest[i]));
    const ux=p.x-a.x,uz=p.z-a.z,vx=b.x-p.x,vz=b.z-p.z;
    const d=Math.hypot(ux,uz)*Math.hypot(vx,vz);
    if(d>.04){
      // Circumcircle curvature with a separate term for near-hairpins.
      const angle=Math.acos(clamp((ux*vx+uz*vz)/d,-1,1));
      curve[i]=Math.max(2*Math.abs(ux*vz-uz*vx)/(d*Math.max(.25,run)),angle/(radius+1));
      // An inside hairpin can occupy both lanes well beyond the graph node.
      // Use the exit arm to identify the conflicting oncoming approach.
      if(angle>1.98&&uz*vx>ux*vz){
        const group=track.junctionBySample?.get(route[i]);
        if(!group||hairpins.at(-1)?.at===cum[i])continue;
        let j=i+1;
        while(j<n&&cum[j]-cum[i]<.01)j++;
        if(j<n)hairpins.push({id:group[0],at:cum[i],exit:track.samples[route[j]].road});
      }
    }
  }
  return {speed,curve,grade,crest,aim:{},at:0,hairpins};
}

function grip(car,wet){
  const surface=car.surface;
  if(surface==='ice')return .21;
  if(surface==='snow'||surface==='mud'||surface==='grass')return .42;
  if(surface==='gravel')return .68;
  return 1-.32*Math.max(surface==='wet' ? .85 : 0,clamp(wet||0,0,1));
}

// tireGrip already includes surface moisture, snow cover, compound and
// dimensions. Normalize against dry pavement once. Rain and crosswinds
// reserve steering authority before the road is completely wet.
export function pilotConditions(car,sim,weather,abs=true,currentMu=SURFACE_DEFAULTS.tarmac.mu){
  const sp=car.spec,sf=car.surface||'tarmac';
  const dry=sim.tireGrip(sp,'tarmac')*SURFACE_DEFAULTS.tarmac.mu/currentMu;
  const mu=sim.tireGrip(sp,sf)*sim.tyreSuspFac(sp,sf)*sim.tyreReserve(car);
  const wind=(weather?.windX||0)*Math.cos(car.yaw)-(weather?.windZ||0)*Math.sin(car.yaw);
  const cross=1.2*wind*clamp(car.speed,0,70)/sp.mass;
  const rain=clamp(weather?.rain||0,0,1);
  const reserve=clamp(1-Math.abs(cross)/9.81-.06*rain,.68,1);
  return {dryGrip:dry,crosswind:cross,traction:clamp(mu*reserve/dry,.12,1),
    fade:sim.brakeFadeNow(car)*(abs?1:.8)};
}

// Propagate the usable speed of every upcoming corner back to the current
// station. The horizon grows with stopping distance, including on wet descents.
export function pilotPlan(nav,track,car,wet,conditions){
  const plan=nav.pilot??=profile(nav,track,!!car.roadSeat);
  const {spec,position}=car,v=Math.max(0,car.speed);
  const {cum,ptr}=nav,at=plan.at=routeStation(nav,position),end=cum.at(-1);
  const ref=plan.ref??={};
  point(nav,at,ptr,ref);
  plan.crossTrack=(ref.x-position.x)*ref.fz-(ref.z-position.z)*ref.fx;
  plan.crossing=plan.hairpins.find(h=>h.at-at<=Math.max(10,v*2.25)&&at-h.at<18);
  const traction=plan.traction=conditions?.traction??grip(car,wet);
  const dryGrip=conditions?.dryGrip??1.2;
  const gripLimit=Math.min(spec.bike?5.65:6.35,dryGrip*5.6);
  const brake=Math.min(gripLimit*traction,(spec.brakeForce/spec.mass||10)*.62)*(conditions?.fade??1);
  const cornerLimit=spec.rig?4.35:spec.bike?5.05:Math.min(7.35,5.65*dryGrip);
  const local=plan.grade[ptr]||0;
  const decel=plan.brake=Math.max(1.1,brake+9.81*Math.min(0,local));
  const look=Math.max(85,v*v/(2*decel)+v*1.1+32);
  let target=(spec.topSpeed||65)**2;
  for(let i=Math.max(0,ptr-2);i<cum.length;i++){
    const d=cum[i]-at;
    if(d>look)break;
    if(d< -4&&i<ptr)continue;
    const k=plan.curve[i];
    const lateral=Math.min(k>.055?4.05:k>.023?5.15:k>.006?6.7:7.35,cornerLimit)*traction;
    // Remaining normal force on a convex road is m(g - v² / R).
    // Spend only that share of tyre grip on a simultaneous bend.
    const cap=Math.min(plan.speed[i]**2,lateral/Math.max(.0001,k+lateral*plan.crest[i]/9.81));
    const reserve=Math.max(0,d-3-v*.37);
    const b=Math.max(1.1,Math.min(decel,brake+9.81*plan.grade[i]));
    target=Math.min(target,cap+2*b*reserve);
  }
  // On a steep uphill bend the car loses speed as the driveline takes up
  // torque. Carry a fraction of a second of that loss into the turn, still
  // bounded by wet grip, the destination and the following-distance check.
  const pace=Math.sqrt(target);
  const reserve=clamp((local-.075)/.08,0,1)*Math.min(2.2,9.81*local)*traction;
  const approach=Math.max(pace,Math.min(9*traction,pace*1.4,pace+reserve));
  plan.speedGoal=Math.min(Math.max(2.6,approach),Math.sqrt(2*decel*Math.max(.4,end-at-1)));
  const drift=Math.abs(car.lateral||0);
  if(drift>1.5&&drift>v*.09)plan.speedGoal=Math.min(plan.speedGoal,Math.max(5,v*.72));
  // A long pursuit chord cuts across the uphill kerb of a tight corner.
  const bend=Math.max(plan.curve[ptr],plan.curve[ptr+1]||0,plan.curve[ptr+2]||0);
  const hill=clamp((local-.08)/.09,0,1)*clamp((bend-.035)/.045,0,1);
  // Preview the distance covered while the rider transfers bank.
  const ld=clamp(4.1+v*(spec.bike?.88:.54),5.3,52)*(1-.36*hill);
  const span=clamp(ld*.45,3,17);
  const behind=plan.behind??={},ahead=plan.ahead??={};
  point(nav,at-span,ptr,behind);point(nav,at+span,ptr,ahead);
  plan.heading=Math.atan2(ahead.x-behind.x,ahead.z-behind.z);
  plan.aimAt=Math.min(at+ld,end);
  plan.index=point(nav,plan.aimAt,ptr,plan.aim);
  plan.look=Math.max(3,Math.hypot(plan.aim.x-position.x,plan.aim.z-position.z));
  return plan;
}

// Flatten the steering arc by moving the aim towards the inside of a bend.
// Bound it against the raw road strip, leaving room for the entire vehicle.
// The shared lane and route stay intact for the map and traffic prediction.
function apexAim(nav,track,plan,car){
  const {index:i,aim,aimAt}=plan;
  const a=track.samples[nav.route[i]],b=track.samples[nav.route[i+1]];
  if(!b||a.road!==b.road||a.section||b.section||a.patch||b.patch)return;
  const road=track.roads[a.road],dx=b.p.x-a.p.x,dz=b.p.z-a.p.z;
  const len=Math.hypot(dx,dz);
  if(len<.1||road.roundabout)return;
  const width=Math.min(a.w||road.w,b.w||road.w);
  const room=width*.5-(car.spec.tw||1.6)*.5-.48;
  if(!(room>0))return;
  const span=Math.min(14,plan.look*.7,aimAt,nav.cum.at(-1)-aimAt);
  if(span<2)return;
  const before=plan.before??={},after=plan.after??={};
  point(nav,aimAt-span,i,before);point(nav,aimAt+span,i,after);
  const bow=((before.x+after.x-2*aim.x)*dz-(before.z+after.z-2*aim.z)*dx)/len;
  const offset=((aim.x-a.p.x)*dz-(aim.z-a.p.z)*dx)/len;
  // A bike looks farther ahead while changing bank. When the lane
  // already hugs the inside kerb, reserve the chord's inward excursion
  // instead of cutting the same corner a second time.
  const inside=car.spec.bike&&offset*bow>0;
  const sag=inside?Math.min(room*.5,Math.abs(bow)*.45):0;
  const shift=clamp(offset+(inside?0:clamp(bow*.25,-.85,.85)),sag-room,room-sag)-offset;
  aim.x+=shift*dz/len;aim.z-=shift*dx/len;
  plan.look=Math.max(3,Math.hypot(aim.x-car.position.x,aim.z-car.position.z));
}

// At a junction a corner may already lie on the next strip of pavement.
// Use raw road centrelines, so the smoothed lane cannot widen a bend.
function onStrip(track,a,b,x,y,z){
  if(!a||!b||a.road!==b.road)return false;
  const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z,len=dx*dx+dz*dz;
  if(len<.01)return false;
  const rx=x-a.p.x,rz=z-a.p.z,t=clamp((rx*dx+rz*dz)/len,0,1);
  if(Math.abs(y-a.p.y-(b.p.y-a.p.y)*t)>1.3)return false;
  const w=track.roads[a.road].w;
  const half=((a.w||w)*(1-t)+(b.w||w)*t)*.5-.08;
  return (rx-dx*t)**2+(rz-dz*t)**2<=half*half;
}
function onPavement(nav,track,i,x,y,z){
  const {samples,junctionBySample}=track;
  let previous;
  for(let j=Math.max(0,i-4);j<Math.min(i+5,nav.route.length-1);j++){
    const k=nav.route[j];
    // Rounded intersection corners extend beyond the two raw strips.
    // Test their actual asphalt triangles, excluding islands and shoulders.
    const patch=samples[k].patch;
    if(patch&&patch!==previous&&track.onJunction?.(patch,x,y,z))return true;
    previous=patch;
    if(onStrip(track,samples[k],samples[nav.route[j+1]],x,y,z))return true;
    const node=junctionBySample?.get(k);
    if(node)for(const a of node){
      if(onStrip(track,samples[a],samples[a+1],x,y,z)||
        onStrip(track,samples[a],samples[a-1],x,y,z))return true;
    }
  }
  return false;
}

// A vehicle waiting at a side street can protrude into the lane without
// blocking the whole roadway. Test a slow steering arc with a padded body
// before committing to move, including the return to the driving line.
function clearanceArc(nav,track,plan,car,cars,obstacle,d,side){
  const {position:p,spec}=car,goal={},near={};
  const length=(spec.bodyLength||4.6)*.5,width=(spec.tw||1.6)*.5+.15;
  const end=plan.at+d+5,remaining=nav.cum.at(-1)-plan.at;
  if(d<0||d>14||remaining<3.9||Math.abs(side)<(spec.bike?.75:1.5))return;
  // Use the same wheel centres as vehicleWheels(). The overhang can
  // swing past an asphalt corner, but still needs full body clearance.
  const base=spec.wheelbase||2.65,rear=-base*(spec.wdF??.5);
  const frontTrack=(spec.axleTracks?.[0]??spec.tw??1.6)*.5;
  const rearTrack=(spec.axleTracks?.[1]??spec.tw??1.6)*.5;
  const wheels=[[rear,-rearTrack],[rear,rearTrack],[rear+base,-frontTrack],[rear+base,frontTrack]];
  // The body centre cuts inside the pursuit arc on tight turns. Allow
  // for the rear axle offset as the car rotates around the obstacle.
  const padding=!spec.bike&&plan.curve.slice(nav.ptr,nav.ptr+4).some(k=>k>.055)?.85:.24;
  for(const amount of [0,.4,.75,1.2,1.75]){
    const offset=-Math.sign(side)*amount;
    let x=p.x,z=p.z,yaw=car.yaw,i=nav.ptr,clear=true;
    for(let travel=0;travel<=Math.min(d+10,remaining-2.5);travel+=.35){
      const at=plan.at+travel;
      i=point(nav,at,i,near);
      const s=track.samples[nav.route[i]],r=track.roads[s.road];
      const fx=Math.sin(yaw),fz=Math.cos(yaw);
      if(r.roundabout)return;
      for(const [nose,side] of wheels){
        if(!onPavement(nav,track,i,x+fx*nose+fz*side,near.y,z+fz*nose-fx*side))clear=false;
      }
      if(!clear)break;
      for(const c of cars){
        const dx=c.x-x,dz=c.z-z;
        if(Math.abs(c.y-near.y)>2||dx*dx+dz*dz>42)continue;
        if(bodyOverlap(dx,dz,fx,fz,length+.18,width+padding,c.fx,c.fz,c.halfLength||2.25,c.halfWidth||.93)){
          clear=false;break;
        }
      }
      if(!clear)break;
      point(nav,Math.min(at+5.3,nav.cum.at(-1)),i,goal);
      const shift=offset*clamp((end-at)/4,0,1);
      const dx=goal.x-goal.fz*shift-x,dz=goal.z+goal.fx*shift-z;
      const k=clamp(2*(dx*fz-dz*fx)/Math.max(9,dx*dx+dz*dz),-.17,.17);
      yaw+=k*.35;
      x+=.35*Math.sin(yaw);z+=.35*Math.cos(yaw);
    }
    if(clear)return {obstacle,offset,end};
  }
}

export function avoidTraffic(nav,track,plan,car,cars,dt=0){
  const {position:p,spec}=car,v=Math.max(0,car.speed),at=plan.at;
  const length=(spec.bodyLength||4.6)*.5,width=(spec.tw||1.6)*.5+.15;
  const range=Math.max(58,v*v/(2*plan.brake)+v*1.2+30);
  const hit=plan.hit??={},future=plan.future??={};
  let from=nav.ptr;
  while(from>0&&nav.cum[from]>at-14)from--;
  let cap=Infinity,gap=Infinity,leader=null,leadDist=Infinity,blocker=null;
  const shift=plan.passing?.shift||3.05,ux=Math.sin(car.yaw),uz=Math.cos(car.yaw);
  if(plan.creep&&(at>plan.creep.end||!cars.includes(plan.creep.obstacle)||
    plan.creep.obstacle.speed>.15))plan.creep=null;
  if(plan.pass&&!continuePass(nav,plan,car,cars,from,dt))plan.pass=null;
  for(const c of cars){
    const dx=c.x-p.x,dz=c.z-p.z,dist=dx*dx+dz*dz;
    if(dist>(range+25)**2)continue;
    if(c===plan.creep?.obstacle)continue;
    const otherWidth=c.halfWidth||.93;
    // On a route change the body can still be in the old lane. Keep the
    // immediate swept nose clear until steering aligns with the new path.
    if(dist<14**2&&Math.abs(c.y-p.y)<1.9){
      const along=dx*ux+dz*uz,side=Math.abs(dx*uz-dz*ux);
      const dot=ux*c.fx+uz*c.fz,cross=Math.abs(ux*c.fz-uz*c.fx);
      const lead=Math.max(0,c.speed*dot),body=dot>0&&c.rearLength||c.halfLength||2.25;
      if(along>0&&side<width+Math.abs(dot)*otherWidth+cross*body+.1){
        const free=along-length-Math.abs(dot)*body-otherWidth*cross-.65;
        const safe=Math.sqrt(lead*lead+2*plan.brake*Math.max(0,free-.15*v));
        if(safe<cap){cap=safe;gap=free;blocker=c;leader=null}
      }
    }
    if(dist<18**2&&v<11&&Math.abs(car.yawRate)>.15&&ux*c.fx+uz*c.fz<.8){
      const curve=clamp(car.yawRate/Math.max(1,v),-.24,.24);
      const reach=Math.min(12,2+v*.35+v*v/(2*plan.brake));
      const room=sweptGap(car,c,curve,reach,Math.max(v,2),future);
      if(room<Infinity){
        const safe=Math.sqrt(2*plan.brake*Math.max(0,room-v*.2-.35));
        if(safe<cap){cap=safe;gap=room;blocker=c;leader=null}
      }
    }
    const err=project(nav,at,c.x,c.y,c.z,from,range,hit);
    if(!Number.isFinite(err))continue;
    const {d,side,fx,fz}=hit,dot=fx*c.fx+fz*c.fz,cross=Math.abs(fx*c.fz-fz*c.fx);
    const body=dot>0&&c.rearLength||c.halfLength||2.25;
    const lateral=width+otherWidth*Math.abs(dot)+body*cross+.28;
    if(plan.pass&&plan.passing.targets.includes(c)&&dot>.85){
      if(d>0&&d<13&&Math.abs((c.z-p.z)*fx-(c.x-p.x)*fz)<width+otherWidth+.2){
        cap=Math.min(cap,c.speed+Math.max(0,d-6)*.6);gap=Math.min(gap,d);
      }
      continue;
    }
    const occupied=err<lateral*lateral||plan.pass&&side>0&&side<shift+lateral||
      plan.creep&&Math.abs(side-plan.creep.offset)<lateral;
    if(occupied&&d>.1){
      const speed=Math.max(0,dot*c.speed);
      // Leave a rolling start on steep climbs when the queue moves away.
      const uphill=dot>.94&&plan.curve[nav.ptr]<.025&&ux*fx+uz*fz>.97?
        clamp((plan.grade[nav.ptr]-.06)*150,0,3.5)*clamp((5-speed)/4,0,1):0;
      const clearance=d-length-body*Math.abs(dot)-otherWidth*cross-2-(dot<.8?2.8:uphill);
      const free=Math.max(0,clearance-v*.24);
      const safe=Math.min(Math.sqrt(speed*speed+2*plan.brake*free),Math.max(0,speed+(clearance-speed*.68)*.8));
      if(safe<cap){
        cap=safe;gap=clearance;blocker=c;
        leader=dot>.96?c:null;leadDist=d;
      }
      if(dot>.94)continue;
    }
    // Slow cross traffic can be accelerating from a just-served stop.
    // Project its launch along its lane as well as the constant-speed path.
    const launch=v>8&&d>5&&cross>.4&&c.path?.points&&!c.body&&c.speed<5&&
      (c.gap>1||c.reason==='stop')&&err<(lateral+10)**2;
    if(!launch&&(c.speed<.25||err>(c.speed*4+5)**2))continue;
    if(dot>.97&&!c.indicator&&Math.abs(side)>lateral+1&&cross<.04)continue;
    if(dot<-.94&&Math.abs(side)>lateral+.25&&cross<.06&&!c.indicator)continue;
    // Scan the other car's upcoming lane, including turns. A side road
    // already clear at arrival does not impose a red-light stop.
    scan:for(let t=.2;t<=4;t+=.2){
      const reach=v*t+1.8*t*t+length+body+2;
      for(let trial=0;trial<=(launch?1:0);trial++){
        predict(c,t,future,trial?1.025*t*t:0);
        const error=project(nav,at,future.x,future.y,future.z,from,range,hit);
        if(error>(lateral+.18+(plan.pass?shift:0))**2||hit.d<1)continue;
        if(hit.d>reach||hit.d<v*(t-.6)-length-body-2)continue;
        if(dot>.94&&d<0&&c.speed<=v+1)continue;
        const free=hit.d-length-body-v*.35-3.5;
        const safe=Math.sqrt(2*plan.brake*Math.max(0,free));
        if(safe<cap){cap=safe;gap=free;leader=null;blocker=c}
        break scan;
      }
    }
  }
  plan.retryIn=Math.max(0,(plan.retryIn||0)-dt);
  const meeting=blocker?.leaderId===-1-(car.roadSeat||0)&&ux*blocker.fx+uz*blocker.fz<-.65;
  const waiting=blocker&&(blocker.reason==='signal'||blocker.reason==='follow');
  if(!plan.creep&&!plan.pass&&!plan.backup&&v<.35&&cap<.9&&(meeting||blocker?.reason==='yield'||waiting)&&
    blocker.speed<.15&&blocker.still>1.5&&!plan.retryIn){
    plan.retryIn=.5;
    const err=project(nav,at,blocker.x,blocker.y,blocker.z,from,range,hit);
    if(Number.isFinite(err)&&(meeting||waiting||Math.abs(hit.fx*blocker.fx+hit.fz*blocker.fz)<.85||
      Math.abs(ux*blocker.fx+uz*blocker.fz)<.85))
      plan.creep=clearanceArc(nav,track,plan,car,cars,blocker,hit.d,hit.side);
  }
  if(plan.creep){
    const offset=plan.creep.offset*clamp((plan.creep.end-at)/4,0,1);
    plan.aim.x-=plan.aim.fz*offset;plan.aim.z+=plan.aim.fx*offset;
    plan.speedGoal=Math.min(plan.speedGoal,2.3);
  }
  plan.passRetry=Math.max(0,(plan.passRetry||0)-dt);
  if(!plan.creep&&!plan.backup&&!plan.pass&&leader&&!(plan.cooldown>at)&&(!plan.passRetry||!dt)){
    const move=startPass(nav,track,plan,car,cars,leader,leadDist,from);
    if(move){
      plan.pass=leader;plan.passing=move;plan.returnAt=at+move.room;
      cap=Infinity;gap=Infinity;
    }else plan.passRetry=.18;
  }
  if(plan.pass){
    const {shift,limit}=plan.passing;
    plan.aim.x-=plan.aim.fz*shift;plan.aim.z+=plan.aim.fx*shift;
    plan.look=Math.max(plan.look,Math.hypot(plan.aim.x-p.x,plan.aim.z-p.z));
    plan.speedGoal=Math.min(plan.speedGoal,limit);
  }else{
    plan.passing=null;
    if(!plan.creep&&v>6&&!cars.some(c=>(c.x-p.x)**2+(c.z-p.z)**2<(plan.look+15)**2))
      apexAim(nav,track,plan,car);
  }
  plan.gap=gap;
  plan.speedGoal=Math.min(plan.speedGoal,cap);
  plan.blocked=gap<8&&cap<2;
  // A stationary queue can change its nearest vehicle every frame.
  // Keep braking throughout recovery. Never detour on a signal alone.
  const stopped=plan.speedGoal<.6&&v<.35&&blocker&&!waiting;
  plan.stopTime=stopped?(plan.stopTime||0)+dt:0;
  const jam=plan.blocked&&v<.4&&blocker?.speed<.2&&
    (blocker.leaderId===-1-(car.roadSeat||0)||blocker.still>55&&blocker.reason!=='signal');
  plan.stalled=jam&&plan.blocker===blocker?(plan.stalled||0)+dt:0;
  plan.blocker=jam?blocker:null;
  return plan;
}

// When two noses meet at the end of a turn, gain just enough steering
// room to rejoin the intended lane. Do not back up a normal following queue.
export function reverseForRoom(plan,nav,track,car,cars,st,dt){
  const {position:p,spec,speed}=car,fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);
  const c=plan.blocker;
  if(!plan.backup){
    if(plan.creep||!c||plan.stalled<1.8||Math.abs(speed)>.15||c.leaderId!==-1-(car.roadSeat||0)||
      fx*c.fx+fz*c.fz>-.65||(c.x-p.x)**2+(c.z-p.z)**2>7.5**2||
      plan.lastBackup===c)return false;
    plan.backup={x:p.x,z:p.z,elapsed:0,c};
  }
  const move=plan.backup;
  move.elapsed+=dt;
  const dist=(move.x-p.x)*fx+(move.z-p.z)*fz;
  const left=2.7-dist,half=(spec.bodyLength||4.6)*.5;
  const width=spec.bike?(spec.tyreW?.[1]??180)/2000+.08:(spec.tw||1.6)*.5+.22;
  const rearWheel=spec.bike?(spec.wheelbase||1.45)*(spec.wdF??.5):half;
  // A motorcycle may take several seconds just to engage reverse on a slope.
  // Allow a slow, moving bike to finish the same 2.7 m manoeuvre.
  const limit=spec.bike&&dist>.15?9:4;
  let ok=left>.16+speed*speed/9&&move.elapsed<limit&&cars.includes(move.c)&&!rearObstructed(car,cars);
  for(const other of cars){
    const dx=other.x-p.x,dz=other.z-p.z,rear=-dx*fx-dz*fz;
    if(rear<0||Math.abs(other.y-p.y)>2||Math.abs(dx*fz-dz*fx)>3.2)continue;
    if(rear<half+(other.halfLength||2.25)+left+1.1+Math.max(0,other.speed)*1.6)ok=false;
  }
  for(let d=rearWheel;ok&&d<rearWheel+left+.35;d+=.35)for(const s of [-width,width])
    if(!onPavement(nav,track,nav.ptr,p.x-fx*d+fz*s,p.y,p.z-fz*d-fx*s))ok=false;
  if(!ok){
    // A crossing vehicle can briefly occupy the space behind us. Brake
    // and recheck instead of permanently blacklisting this blocker.
    const interrupted=spec.bike&&dist>.15&&left>.2&&move.elapsed<limit&&
      cars.includes(move.c)&&move.c.speed<.15&&move.c.leaderId===-1-(car.roadSeat||0);
    if(Math.abs(speed)<.1&&!interrupted){
      plan.lastBackup=move.c;plan.backup=null;plan.retryIn=0;
    }
    st.brake=.85;
  }else st.brake=speed> -1.35?.4:0;
  st.reverseRequest=car.roamAutoReverse=ok;
  st.throttle=0;st.steer=0;
  return true;
}

// A destination behind the starting car needs a low-speed turn, independent
// of the stuck-vehicle recovery timer. Change direction before the corners
// of the body sweep across the road edge.
export function startTurn(plan,nav,track,car,cars,st){
  const angle=nav.hd[nav.ptr],fx=Math.sin(angle),fz=Math.cos(angle);
  const {position:p,spec,speed:v}=car;
  let turn=plan.turn;
  if(!turn){
    if(plan.at>3||Math.cos(angle-car.yaw)>-.74||plan.departed)return false;
    const s=track.samples[car.trackIndex]||track.samples[nav.route[nav.ptr]];
    const w=s.w||track.roads[s.road].w||6;
    // At a junction the first points of the new route can be on another
    // carriageway. Use the current road's normal for the available pavement.
    const tx=s.t?.x??fx,tz=s.t?.z??fz;
    const align=tx*fx+tz*fz<0?-1:1;
    const side=((p.x-s.p.x)*tz-(p.z-s.p.z)*tx)*align;
    const sign=side>0?1:-1;
    turn=plan.turn={x:s.p.x,z:s.p.z,fx:tx*align,fz:tz*align,angle,sign,half:w*.5,dir:1};
  }
  const delta=turn.angle-car.yaw,cos=Math.cos(delta);
  // Motorcycles need time to bank after low-speed steering. Hand over
  // closer to parallel so acceleration cannot carry them across the kerb.
  const aligned=cos>(spec.bike?.96:.8);
  if(aligned&&v>=-.05){
    plan.turn=null;plan.departed=true;car.roamAutoReverse=false;
    return false;
  }
  const side=(p.x-turn.x)*turn.fz-(p.z-turn.z)*turn.fx;
  const carX=Math.sin(car.yaw),carZ=Math.cos(car.yaw);
  const envelope=Math.abs(turn.fx*carX+turn.fz*carZ)*((spec.tw||1.6)*.5+.15)+
    Math.abs(turn.fz*carX-turn.fx*carZ)*(spec.bodyLength||4.6)*.5;
  const space=Math.max(.48,turn.half-envelope);
  const margin=space+turn.dir*turn.sign*side;
  const reverse=turn.dir<0;
  let hold=false,ahead=Infinity,behind=Infinity;
  for(const c of cars){
    const dx=c.x-p.x,dz=c.z-p.z;
    if(Math.abs(c.y-p.y)>2.2||dx*dx+dz*dz>100)continue;
    const dist=Math.hypot(dx,dz);
    if(dx*carX+dz*carZ>0)ahead=Math.min(ahead,dist);
    else behind=Math.min(behind,dist);
  }
  const clearance=reverse?behind:ahead;
  if(clearance<5.1+Math.max(0,turn.dir*v)*.6||reverse&&rearObstructed(car,cars,-turn.sign)){
    hold=true;
    if(Math.abs(v)<.2&&(reverse?ahead:behind)>6.3)turn.dir=-turn.dir;
  }
  if(!hold&&margin<.13+v*v/10&&!aligned){
    if(Math.abs(v)<.2)turn.dir=-turn.dir;
    hold=true;
  }
  if(aligned&&reverse){turn.dir=1;hold=true}
  st.reverseRequest=car.roamAutoReverse=reverse&&!hold;
  st.steer=turn.sign*turn.dir;
  st.throttle=!hold&&!reverse&&v<1.8 ? .32 : 0;
  st.brake=hold||v*turn.dir<-.1 ? .8 : reverse ? (v> -1.65 ? .5 : 0) : v>2 ? .38 : 0;
  return true;
}
