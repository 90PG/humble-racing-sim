import {trackTrailer,tailReach,trailers} from '../vehicle-dynamics/articulation.mjs';
import {clamp} from '../math.mjs';
import {qRot,qRotInv,v3Add,v3Sub,v3Scale,v3Dot,v3Cross,v3Len,syncFleetVelocity} from '../physics-world/rigid-body.mjs';

const basis=[[1,0,0],[0,1,0],[0,0,1]];
function box(car,points){
  const {rb,spec}=car;
  const floor=Math.min(points[0][1],points[2][1]),roof=points[4][1];
  const axes=basis.map(v=>qRot(rb.q,v));
  const half=[spec.bike?spec.bike.width/2:points[0][0],(roof-floor)/2,(points[0][2]-points[2][2])/2];
  const center=v3Add(rb.p,qRot(rb.q,[0,(floor+roof)/2,(points[0][2]+points[2][2])/2]));
  // Locate the bumper beam above the sill, below the centre of a tall SUV.
  const bumper=v3Add(rb.p,v3Scale(axes[1],floor+.25));
  return {car,rb,axes,half,center,bumper,inv:1/spec.mass};
}

function trailerBox(car){
  const {spec,rb,position,yaw}=car,rig=spec.rig;
  const t=car.trailer??trackTrailer(null,rig,position.x,position.z,yaw);
  const axes=[[t.fz,0,-t.fx],[0,1,0],[t.fx,0,t.fz]];
  const half=[t.halfWidth,(rig.roof-.42)/2,t.halfLength];
  const center=[t.x,position.y+rig.roof-half[1],t.z];
  return {car,rb,axes,half,center,bumper:[t.x,position.y+.69,t.z],inv:1/spec.mass};
}

function radius(box,n){
  return box.axes.reduce((r,u,i)=>r+box.half[i]*Math.abs(v3Dot(u,n)),0);
}
function closest(box,p){
  const d=v3Sub(p,box.center);
  return box.axes.reduce((v,u,i)=>v3Add(v,v3Scale(u,clamp(v3Dot(d,u),-box.half[i],box.half[i]))),box.center);
}

function resolve(a,b){
  const delta=v3Sub(b.center,a.center);
  let depth=Infinity,n;
  const axes=[...a.axes,...b.axes];
  for(const u of a.axes)for(const v of b.axes)axes.push(v3Cross(u,v));
  for(const axis of axes){
    const len=v3Len(axis);
    if(len<1e-6)continue;
    const u=v3Scale(axis,1/len),d=v3Dot(delta,u);
    const overlap=radius(a,u)+radius(b,u)-Math.abs(d);
    if(overlap<=0)return false;
    if(overlap<depth){depth=overlap;n=d<0?v3Scale(u,-1):u}
  }
  const contact=v3Scale(v3Add(closest(a,b.bumper),closest(b,a.bumper)),.5);
  const inv=a.inv+b.inv;
  for(const body of [a,b]){
    const {car,rb}=body;
    body.r=v3Sub(contact,rb.p);
    const shift=(body===a?-1:1)*(depth+.001)*body.inv/inv;
    for(let i=0;i<3;i++)rb.p[i]+=n[i]*shift;
    car.position.x=rb.p[0];car.position.y=rb.p[1]-car.spec.cgHeight;car.position.z=rb.p[2];
    if(car.trailer){
      car.trailer=trackTrailer(car.trailer,car.spec.rig,car.position.x,car.position.z,car.yaw);
    }
  }
  const velocity=({rb,r})=>v3Add(rb.v,v3Cross(qRot(rb.q,rb.w),r));
  function impulse(dir,speed,max){
    const arm=({rb,r})=>qRotInv(rb.q,v3Cross(r,dir));
    const ra=arm(a),rb=arm(b);
    let denom=inv;
    for(let i=0;i<3;i++)denom+=ra[i]**2/a.rb.I[i]+rb[i]**2/b.rb.I[i];
    const j=Math.min(max,speed/denom);
    for(let i=0;i<3;i++){
      a.rb.v[i]-=dir[i]*j*a.inv;b.rb.v[i]+=dir[i]*j*b.inv;
      a.rb.w[i]-=ra[i]*j/a.rb.I[i];b.rb.w[i]+=rb[i]*j/b.rb.I[i];
    }
    return j;
  }
  const closing=v3Dot(v3Sub(velocity(a),velocity(b)),n);
  if(closing>0){
    const j=impulse(n,closing*1.08,Infinity);
    const rel=v3Sub(velocity(a),velocity(b));
    const slip=v3Sub(rel,v3Scale(n,v3Dot(rel,n))),speed=v3Len(slip);
    if(speed>1e-6)impulse(v3Scale(slip,1/speed),speed,.28*j);
    for(const {car} of [a,b])car.impactSpeed=Math.max(car.impactSpeed||0,closing);
  }
  return true;
}

// A race entrant and a civilian combination use the same contact point,
// normal and moment arm, including when only the trailers touch.
export function resolveBodyPair(a,b,bodyContactPoints){
  const cabA=box(a,bodyContactPoints(a.spec)),cabB=box(b,bodyContactPoints(b.spec));
  if(resolve(cabA,cabB))return true;
  const tailA=a.spec.rig&&trailerBox(a),tailB=b.spec.rig&&trailerBox(b);
  return tailA&&resolve(tailA,cabB)||tailB&&resolve(cabA,tailB)||tailA&&tailB&&resolve(tailA,tailB);
}

// Spatial broad phase for the detailed set. Include every displaced body,
// including a hidden one, and any vehicle it could hit in the next step.
export function trafficContactCandidates(players,cars){
  const out=[],bins=new Map(),seen=new Set(),cell=32;
  for(const c of cars){
    const key=Math.floor(c.x/cell)*65536+Math.floor(c.z/cell);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(c);
  }
  const around=p=>{
    for(let i=Math.floor((p.x-44)/cell);i<=Math.floor((p.x+44)/cell);i++)
      for(let j=Math.floor((p.z-44)/cell);j<=Math.floor((p.z+44)/cell);j++)
        for(const c of bins.get(i*65536+j)||[]){
          if(seen.has(c)||Math.abs(p.y-c.y)>3||(p.x-c.x)**2+(p.z-c.z)**2>44**2)continue;
          seen.add(c);out.push(c);
        }
  };
  for(const p of players)around((p.car??p).position);
  for(const c of cars)if(c.body)around(c);
  return out.sort((a,b)=>a.id-b.id);
}

// Prepare a body on demand. Only commit the switch if the 3D envelopes touch.
export function trafficBodyContacts(player,cars,sim,prepare,onContact){
  const drivers=Array.isArray(player)?player.slice().sort((a,b)=>a.seat-b.seat):[{seat:'local',car:player}];
  cars=[...new Map(cars.map(c=>[c.id,c])).values()].sort((a,b)=>a.id-b.id);
  const active=cars.filter(c=>c.body);
  const candidate=new Map();
  function body(c){
    if(c.body)return c.body;
    if(candidate.has(c))return candidate.get(c);
    const car={spec:sim.SPEC_BASE[c.type],position:{x:c.x,y:c.y,z:c.z},yaw:c.yaw,
      pitch:c.pitch,roll:0,speed:c.speed,lateral:0,yawRate:0,trackIndex:c.edge.from,
      refY:c.y,distance:0,loadAx:0,loadAy:0,steerAngle:0,wheelspin:0,impactSpeed:0,
      reverseHold:0,reverseGear:false,brakePedal:0,age:0};
    sim.resetPowertrain(car);
    car.wheelOmega.fill(c.speed/car.spec.wheelR);
    car.trailer=c.trailer;
    if(car.spec.bike)car.roll=c.bank||0;
    sim.ensureRb(car);
    candidate.set(c,car);
    return car;
  }
  function hit(a,c,otherId,kind){
    const rig=trailers[c.type];
    const reach=(a.spec.rig?tailReach(a.spec.rig):a.spec.bodyLength/2)+(rig?tailReach(rig):sim.SPEC_BASE[c.type].bodyLength/2)+2;
    if((a.position.x-c.x)**2+(a.position.z-c.z)**2>reach*reach||Math.abs(a.position.y-c.y)>3)return;
    const b=body(c);
    if(!resolveBodyPair(a,b,sim.bodyContactPoints))return;
    // The tyre step starts from signed speed. Keep both sides of a
    // pile-up in sync with the new rigid-body velocity.
    b.recovery=null;
    syncFleetVelocity(b);
    if(kind==='traffic'){a.recovery=null;syncFleetVelocity(a)}
    if(!c.body){c.body=b;active.push(c)}
    sync(c);
    onContact?.({type:'collision',id:c.id,generation:c.generation??0,otherId,otherKind:kind,reason:'body-contact'});
  }
  function sync(c){
    const b=c.body;
    c.x=b.position.x;c.y=b.position.y;c.z=b.position.z;
    c.trailer=b.trailer;
    c.yaw=b.yaw;c.fx=Math.sin(b.yaw);c.fz=Math.cos(b.yaw);
    c.speed=Math.hypot(b.rb.v[0],b.rb.v[2]);
    c.braking=!b.recovery||b.recovery.brake>0&&!b.recovery.reverseRequest;
    c.indicator=0;c.reason='impact';
  }
  const motions=new Map();
  let lastStep;
  return substep=>{
    if(substep!=null&&substep===lastStep)return;
    lastStep=substep;
    for(const c of active){
      const car=c.body;
      const stock=sim.trafficDynamics();
      if(!motions.has(c))motions.set(c,prepare(car,stock.vehicleWheels,c));
      const m=motions.get(c);
      car.surface=m.surface;
      car.roamAutoReverse=car.recovery?.reverseRequest===true;
      stock.stepVehicleMotion(car,car.recovery??m.controls,m.wheels,m.surface,sim.FIXED_DT,m.assists,1,
        m.resolveContacts??sim.resolveVehicleContacts,m.groundAt);
      car.age+=sim.FIXED_DT;
      sync(c);
    }
    for(const {seat,car} of drivers)for(const c of cars)hit(car,c,seat,'player');
    // Process a pair once, even if the first contact activates another
    // driver in this step. Candidate order never depends on camera culling.
    const solved=new Set();
    for(const c of active){
      for(const other of cars){
        if(c===other)continue;
        const key=c.id<other.id?c.id+'/'+other.id:other.id+'/'+c.id;
        if(solved.has(key))continue;
        solved.add(key);
        hit(c.body,other,c.id,'traffic');
      }
      sync(c);
    }
  };
}
