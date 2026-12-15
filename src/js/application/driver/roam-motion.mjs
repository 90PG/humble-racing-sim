import {trackTrailer,tailReach} from '../../simulation/vehicle-dynamics/articulation.mjs';
import {footprintContact,bodyOverlap} from '../../simulation/collision-system/car-pair.mjs';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// Project each vehicle onto the *planned* driving line, including the width
// of a car crossing obliquely. Project Y at the conflict, not at the player.
export function project(nav,at,x,y,z,from,range,hit){
  const {points,cum}=nav;
  let best=Infinity;
  for(let j=from;j+1<points.length&&cum[j]-at<range;j++){
    const a=points[j],b=points[j+1],len=cum[j+1]-cum[j];
    if(len<.01)continue;
    const dx=b.x-a.x,dz=b.z-a.z,u=clamp(((x-a.x)*dx+(z-a.z)*dz)/(len*len),0,1);
    const rx=x-a.x-u*dx,rz=z-a.z-u*dz,err=rx*rx+rz*rz;
    if(err>=best||Math.abs(a.y+u*(b.y-a.y)-y)>2.1)continue;
    if((j===from&&u===0&&rx*dx+rz*dz<0)||(j===points.length-2&&u===1&&rx*dx+rz*dz>0))continue;
    const d=cum[j]+len*u-at;
    if(d< -12||d>range)continue;
    best=err;hit.d=d;hit.side=(rz*dx-rx*dz)/len;
    hit.fx=dx/len;hit.fz=dz/len;
  }
  return best;
}

// On tight bends the car may point well outside the navigation line. Sweep
// the current steering arc with the actual body dimensions in both directions.
export function sweptGap(car,other,curve,distance,speed,point){
  const p=car.position,{spec}=car;
  const length=(spec.bodyLength||4.6)*.5,width=(spec.tw||1.6)*.5+.15;
  const direction=Math.sign(distance),span=Math.abs(distance);
  const grade=-Math.sin(car.pitch||0);
  let x=p.x,z=p.z,trailer=car.trailer;
  const reach=spec.rig?tailReach(spec.rig):length;
  const articulated=spec.rig||other.trailer;
  for(let d=.35;d<span+.35;d+=.35){
    const yaw=car.yaw+direction*curve*d,fx=Math.sin(yaw),fz=Math.cos(yaw);
    x+=direction*.35*fx;z+=direction*.35*fz;
    if(spec.rig)trailer=trackTrailer(trailer,spec.rig,x,z,yaw);
    predict(other,Math.min(2,d/speed),point);
    const dx=point.x-x,dz=point.z-z;
    if(Math.abs(point.y-p.y-direction*d*grade)>1.8)continue;
    if(articulated){
      const t=other.trailer;
      const target={...other,x:point.x,z:point.z,
        trailer:t&&{...t,x:t.x+point.x-other.x,z:t.z+point.z-other.z}};
      if(footprintContact({x,z,fx,fz,halfLength:length,halfWidth:width,rearLength:reach,trailer},target,.2))return d-.35;
      continue;
    }
    if(dx*dx+dz*dz>49)continue;
    if(bodyOverlap(dx,dz,fx,fz,length+.25,width+.12,other.fx,other.fz,
      other.halfLength||2.25,other.halfWidth||.93))return d-.35;
  }
  return Infinity;
}

export function rearObstructed(car,cars,steer=0){
  const {position:p,spec}=car,fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);
  const speed=Math.max(1.8,-car.speed),distance=3.5+speed*.55+speed*speed/8;
  const curve=Math.tan(steer*(spec.maxSteer||.55))/(spec.wheelbase||2.65),point={};
  for(const c of cars){
    const x=c.x-p.x,z=c.z-p.z;
    const reach=(spec.rig?tailReach(spec.rig):3.5)+(c.rearLength||3.5);
    if(x*fx+z*fz>(c.rearLength||3)||x*x+z*z>(distance+reach+2*c.speed)**2)continue;
    if(sweptGap(car,c,curve,-distance,speed,point)<Infinity)return true;
  }
  return false;
}

export function predict(c,t,out,extra=0){
  const path=c.path?.points;
  if(!path){
    out.x=c.x+c.fx*c.speed*t;out.z=c.z+c.fz*c.speed*t;out.y=c.y;
    return;
  }
  const at=c.at+c.speed*t+extra;
  let i=c.ptr;
  while(i<path.length-2&&path[i+1].at<=at)i++;
  const a=path[i],b=path[i+1],u=clamp((at-a.at)/(b.at-a.at||1),0,1);
  out.x=a.x+(b.x-a.x)*u;out.z=a.z+(b.z-a.z)*u;out.y=a.y+(b.y-a.y)*u;
}
