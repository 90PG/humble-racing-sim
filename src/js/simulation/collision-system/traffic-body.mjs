import {clamp} from '../math.mjs';
import {qRot,qRotInv,v3Add,v3Sub,v3Scale,v3Dot,v3Cross,v3Len} from '../physics-world/rigid-body.mjs';

const basis=[[1,0,0],[0,1,0],[0,0,1]];
function box(car,points){
  const {rb,spec}=car;
  const floor=Math.min(points[0][1],points[2][1]),roof=points[4][1];
  const axes=basis.map(v=>qRot(rb.q,v));
  const half=[points[0][0],(roof-floor)/2,(points[0][2]-points[2][2])/2];
  const center=v3Add(rb.p,qRot(rb.q,[0,(floor+roof)/2,(points[0][2]+points[2][2])/2]));
  // Locate the bumper beam above the sill, below the centre of a tall SUV.
  const bumper=v3Add(rb.p,v3Scale(axes[1],floor+.25));
  return {car,rb,axes,half,center,bumper,inv:1/spec.mass};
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

// Prepare a body on demand. Only commit the switch if the 3D envelopes touch.
export function trafficBodyContacts(player,cars,sim,prepare){
  const active=cars.filter(c=>c.body);
  const candidate=new Map();
  function body(c){
    if(c.body)return c.body;
    if(candidate.has(c))return candidate.get(c);
    const car={spec:sim.SPEC_BASE[c.type],position:{x:c.x,y:c.y,z:c.z},yaw:c.yaw,
      pitch:c.pitch,roll:0,speed:c.speed,lateral:0,yawRate:0,trackIndex:c.edge.from,
      refY:c.y,distance:0,loadAx:0,loadAy:0,steerAngle:0,wheelspin:0,impactSpeed:0,
      reverseHold:0,brakePedal:0,age:0};
    sim.resetPowertrain(car);
    car.wheelOmega.fill(c.speed/car.spec.wheelR);
    sim.ensureRb(car);
    candidate.set(c,car);
    return car;
  }
  function hit(a,c){
    if((a.position.x-c.x)**2+(a.position.z-c.z)**2>42||Math.abs(a.position.y-c.y)>3)return;
    const b=body(c);
    if(!resolve(box(a,sim.bodyContactPoints(a.spec)),box(b,sim.bodyContactPoints(b.spec))))return;
    if(!c.body){c.body=b;active.push(c)}
    sync(c);
  }
  function sync(c){
    const b=c.body;
    c.x=b.position.x;c.y=b.position.y;c.z=b.position.z;
    c.yaw=b.yaw;c.fx=Math.sin(b.yaw);c.fz=Math.cos(b.yaw);
    c.speed=Math.hypot(b.rb.v[0],b.rb.v[2]);
    c.braking=true;c.indicator=0;c.reason='impact';
  }
  const motions=new Map();
  return ()=>{
    for(const c of active){
      const car=c.body;
      const stock=sim.trafficDynamics();
      if(!motions.has(c))motions.set(c,prepare(car,stock.vehicleWheels));
      const m=motions.get(c);
      car.surface=m.surface;
      stock.stepVehicleMotion(car,m.controls,m.wheels,m.surface,sim.FIXED_DT,m.assists,1,
        sim.resolveVehicleContacts,m.groundAt);
      car.age+=sim.FIXED_DT;
      sync(c);
    }
    for(const c of cars)hit(player,c);
    for(const c of active){
      for(const other of cars){
        if(c===other||other.body&&c.id>other.id)continue;
        hit(c.body,other);
      }
      sync(c);
    }
  };
}
