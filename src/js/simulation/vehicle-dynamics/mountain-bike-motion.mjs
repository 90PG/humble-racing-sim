import {clamp,damp,wrapA} from '../math.mjs';
import {qMul,qYawA} from '../physics-world/rigid-body.mjs';

const g=9.81;
const hard=new Set(['tarmac','wet','concrete']);
const slippery=new Set(['wet','snow','ice']);
const flat=()=>({h:0,nx:0,ny:1,nz:0});

// Unilateral front/rear spring-dampers. Each end supports half the sprung
// mass. Stops are progressive, and the tyre can leave the ground without
// the damper pulling the bike towards the road. The shared telemetry has
// two channels per axle.
function spring(rb,i,ground,sag,maxTravel,transfer,dt,sp){
  const end=rb.ends[i/2],mass=sp.mass/2;
  const stroke=ground+sag-end.y;
  const compression=clamp(stroke,0,maxTravel);
  const relative=clamp((ground-end.h)/dt,-5,5)-end.v;
  const force=stroke>0?Math.max(0,2*(sp.suspK*compression+sp.suspD*relative)
    +95000*Math.max(0,stroke-maxTravel)):0;
  end.v+=dt*(force/mass-g-transfer);
  end.y+=end.v*dt;
  end.h=ground;
  if(end.y<ground+sag-maxTravel){
    end.y=ground+sag-maxTravel;
    end.v=Math.max(0,end.v);
  }
  rb.compRate[i]=rb.compRate[i+1]=(compression-rb.travel[i])/dt;
  rb.travel[i]=rb.travel[i+1]=compression;
  return force;
}

function drivetrain(car,speed,effort,dt){
  const {spec:sp}=car,gears=sp.gears;
  const wheelRPM=speed*30/(Math.PI*sp.wheelR);
  car.shiftT=Math.max(0,car.shiftT-dt);
  const rpm=wheelRPM*gears[car.gear-1];
  if(car.shiftT===0){
    const shift=rpm>sp.shiftUp?1:rpm<sp.shiftDn?-1:0;
    const gear=clamp(car.gear+shift,1,gears.length);
    if(gear!==car.gear){car.gear=gear;car.shiftDir=shift;car.shiftT=sp.shiftTime}
  }
  // Ratchet freewheel. Pedals cannot drag the rear hub when the rider rests.
  const ratio=gears[car.gear-1],omega=ratio*speed/sp.wheelR;
  const cadence=omega*30/Math.PI;
  car.pedal=damp(car.pedal||0,effort,effort>0?10:34,dt);
  const spinOut=clamp((sp.maxRpm-cadence)/(sp.maxRpm-110),0,1);
  const torque=car.pedal*Math.min(79,sp.peakWatts/Math.max(omega,.01))*spinOut;
  car.watts=torque*omega;
  car.cadence=damp(car.cadence||0,effort>.01?Math.min(sp.maxRpm,cadence):0,22,dt);
  car.rpmVal=car.cadence;
  car.rpm=car.cadence/sp.maxRpm;
  car.crank=((car.crank||0)+car.cadence*(Math.PI/30)*dt)%(Math.PI*2);
  return torque*ratio*.95/sp.wheelR;
}

export function stepMountainBike(car,rb,input,wheels,surface,dt,opts,contacts,groundAt,step,maxSteps){
  const sp=car.spec,wb=sp.wheelbase,m=sp.mass,sag=m*g/(4*sp.suspK);
  const ground=groundAt||flat;
  const acc=(car.motionAcc||0)+dt,count=Math.floor(acc/step+1e-10);
  car.motionAcc=count>maxSteps?0:Math.max(0,acc-count*step);
  const brake=clamp(input.brake||0,0,1);
  const effort=brake>.05?0:clamp(input.throttle??input.throttleTarget??0,0,1);
  const loose=!hard.has(surface),wet=slippery.has(surface);
  const mu=clamp(Math.min(...wheels.map(w=>w.grip)),.24,wet?.62:loose?.86:1.04);
  const rolling=surface==='grass'?.057:loose?.02:.011;
  const lean=input.lean||{};
  car.leanAssist=opts?.lean??2;
  car.riderLean=lean;
  let speed=clamp(car.speed||0,0,sp.topSpeed),yaw=car.yaw;
  for(let n=0;n<Math.min(count,maxSteps);n++){
    const fx=Math.sin(yaw),fz=Math.cos(yaw),half=wb*.5*Math.cos(car.pitch||0);
    const front=ground(rb.p[0]+fx*half,rb.p[2]+fz*half);
    const rear=ground(rb.p[0]-fx*half,rb.p[2]-fz*half);
    const slope=Math.atan2(clamp(front.h-rear.h,-wb,wb),2*half);
    if(!rb.ends){
      const height=rb.p[1]-sp.cgHeight,pitch=car.pitch||0;
      rb.ends=[front,rear].map((p,i)=>({y:height+(i?1:-1)*Math.sin(pitch)*wb*.5,h:p.h,v:rb.v[1]}));
    }
    const [a,b]=rb.ends;
    car.hopTime=Math.max(0,(car.hopTime||0)-step);
    if(input.handbrake&&!car.hopHeld&&car.hopTime===0&&rb.travel[0]>0&&rb.travel[2]>0){
      a.v+=2.38;b.v+=2.12;
      car.hopTime=.68;
    }
    car.hopHeld=!!input.handbrake;
    // Braking pitches load onto the fork. Body weighting moves the centre
    // of pressure, without increasing the combined grip budget.
    const transfer=clamp(-2*(car.loadAx||0)*sp.cgHeight/wb+(lean.y||0)*1.3,-7,7);
    rb.frontLoad=spring(rb,0,front.h,sag,sp.travel,transfer,step,sp);
    rb.rearLoad=spring(rb,2,rear.h,sag,sp.rearTravel,-transfer,step,sp);
    const supported=rb.frontLoad+rb.rearLoad>12;
    const contact=supported?clamp((rb.frontLoad+rb.rearLoad)/(m*g),.22,1.25):0;
    const drive=drivetrain(car,speed,effort,step);
    const traction=Math.min(drive,mu*rb.rearLoad);
    const resistance=m*(g*rolling*Math.cos(slope)*contact+sp.aeroDrag*speed*speed);
    const grade=supported?g*Math.sin(slope):0;
    const braking=Math.min(sp.brakeForce*brake,mu*m*g*contact);
    const prev=speed;
    speed=clamp(speed+((traction-resistance-braking)/m-grade)*step,0,sp.topSpeed);
    // At rest a rider can put a foot down instead of rolling backwards.
    if(!effort&&speed<.025&&prev<.025&&car.hopTime===0)speed=0;
    const ax=(speed-prev)/step;
    car.loadAx=damp(car.loadAx||0,ax+grade,13,step);
    const available=Math.sqrt(Math.max(.1,(mu*g)**2-(braking/m)**2));
    const limit=Math.min(sp.maxSteer,Math.atan2(wb*available,Math.max(.1,speed*speed)));
    const steer=clamp(input.steer||0,-1,1);
    const request=input.digitalSteer?steer*(.5+.5*steer*steer):steer;
    const {angle=0,weight=0}=input.trailGuide||{};
    const target=opts?.manual===false?clamp(steer*sp.maxSteer,-limit,limit)
      :clamp(request*limit+weight*angle,-limit,limit);
    car.steerAngle=damp(car.steerAngle||0,target,speed<4?17:12,step);
    car.yawRate=rb.frontLoad>4?clamp(speed*Math.tan(car.steerAngle)/wb,-1.75,1.75):0;
    const ay=car.yawRate*speed;
    car.loadAy=damp(car.loadAy||0,ay,14,step);
    rb.targetRoll=clamp(-Math.atan2(ay,g)+(lean.x||0)*.11,-.75,.75);
    rb.bank=damp(rb.bank||0,rb.targetRoll,9,step);
    car.roll=rb.bank;
    yaw=wrapA(yaw+car.yawRate*step);
    car.pitch=clamp(Math.atan2(b.y-a.y,2*half),-.82,.82);
    const horizontal=speed*Math.cos(car.pitch),sx=Math.sin(yaw),sz=Math.cos(yaw);
    car.lateral=damp(car.lateral||0,0,9,step);
    rb.v[0]=sx*horizontal+sz*car.lateral;
    rb.v[1]=(a.v+b.v)*.5;
    rb.v[2]=sz*horizontal-sx*car.lateral;
    rb.p[0]+=rb.v[0]*step;
    rb.p[1]=(a.y+b.y)*.5+sp.cgHeight;
    rb.p[2]+=rb.v[2]*step;
    rb.contactNormal=[front.nx??0,front.ny??1,front.nz??0];
    const p=car.pitch*.5,r=car.roll*.5;
    rb.q=qMul(qMul(qYawA(yaw),[Math.sin(p),0,0,Math.cos(p)]),[0,0,Math.sin(r),Math.cos(r)]);
    rb.w[1]=car.yawRate;
    car.yaw=yaw;car.speed=speed;
    if(contacts){
      car.position.x=rb.p[0];car.position.y=rb.p[1]-sp.cgHeight;car.position.z=rb.p[2];
      contacts(car,sx,sz);
      speed=clamp((rb.v[0]*sx+rb.v[2]*sz)/Math.cos(car.pitch),0,sp.topSpeed);
      car.lateral=rb.v[0]*sz-rb.v[2]*sx;
    }
    car.wheelOmega.fill(speed/sp.wheelR);
  }
  car.speed=speed;car.wheelspin=car.kappaDrive=0;
  car.position.x=rb.p[0];car.position.y=rb.p[1]-sp.cgHeight;car.position.z=rb.p[2];
  car.velocity?.set?.(...rb.v);
}
// Steering assistance on mapped singletrack only. Aim through the next few
// metres of the current centreline. Never move the bike or override a
// deliberate steering input. At level zero the bars are entirely manual.
export function trailGuidance(park,car,input,level){
  if(!level||!park||!car.spec.bicycle||Math.abs(input.steer)>=.83)return null;
  const {x,y,z}=car.position;
  const hit=park.nearest(x,z,1.75,y);
  if(!hit||hit.trail.access||Math.abs(hit.y-y)>.85)return null;
  const {trail:t,s,metres}=hit;
  const reach=t.width*.5+.67;
  if(hit.distance>reach)return null;
  const along=Math.cos(hit.yaw-car.yaw);
  if(Math.abs(along)<.48)return null;
  const forward=along>0,speed=Math.max(0,car.speed);
  const distance=clamp(1.52+.26*speed,1.5,4.5);
  const target=metres+(forward?distance:-distance);
  const m=t.metres,p=t.p;
  let j=s.i;
  while(j+2<t.count&&m[j+1]<target)j++;
  while(j>0&&m[j]>target)j--;
  const f=clamp((target-m[j])/(m[j+1]-m[j]||1),0,1);
  const dx=p[j*3]+(p[j*3+3]-p[j*3])*f-x,dz=p[j*3+2]+(p[j*3+5]-p[j*3+2])*f-z;
  const d2=dx*dx+dz*dz;
  if(d2<.75||dx*Math.sin(car.yaw)+dz*Math.cos(car.yaw)<.45)return null;
  const side=dx*Math.cos(car.yaw)-dz*Math.sin(car.yaw);
  const angle=Math.atan2(2*car.spec.wheelbase*side,d2);
  const weight=[0,.34,.72,.97][level]*(1-clamp(Math.abs(input.steer)/.83,0,1))**2;
  return {angle,weight};
}
