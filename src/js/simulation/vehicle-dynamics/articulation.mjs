import {clamp,wrapA} from '../math.mjs';

// Metres. Tractor origin halfway between front axle and rear bogie. Trailer
// origin at its kingpin. The bogie acts as one no-side-slip rolling constraint.
export const trailers={
  fv2653:{kind:'curtain',hitch:-1.62,height:1.19,front:1.28,length:13.6,width:2.5,roof:4.23,
    bogie:9.36,axles:[8.06,9.36,10.66]},
  fp1640:{kind:'skeletal',hitch:-1.64,height:1.16,front:1.04,length:12.32,width:2.48,roof:3.885,
    bogie:8.59,axles:[6.64,7.94,9.24,10.54]}
};

export const tailReach=rig=>rig.length-rig.front-rig.hitch;

// Integrate actual pin movement, including the arc described by the tractor's
// rear when turning in place. Signed travel makes reversing unstable as in a
// real articulated combination. Limit fold before the cab meets a front corner.
export function trackTrailer(previous,rig,x,z,yaw){
  const px=x+rig.hitch*Math.sin(yaw),pz=z+rig.hitch*Math.cos(yaw);
  const dx=px-(previous?.px??px),dz=pz-(previous?.pz??pz);
  const distance=Math.hypot(dx,dz);
  let angle=yaw,travel=0;
  if(previous&&distance<6&&Math.abs(wrapA(previous.heading-yaw))<1.4){
    angle=previous.yaw;
    const n=Math.max(1,Math.ceil(distance/.35));
    for(let i=0;i<n;i++){
      const mid=angle+.5*(dx*Math.cos(angle)-dz*Math.sin(angle))/(n*rig.bogie);
      angle+=(dx*Math.cos(mid)-dz*Math.sin(mid))/(n*rig.bogie);
      travel+=(dx*Math.sin(mid)+dz*Math.cos(mid))/n;
    }
    angle=yaw+clamp(wrapA(angle-yaw),-1.32,1.32);
  }
  const fx=Math.sin(angle),fz=Math.cos(angle),back=rig.length/2-rig.front;
  return {px,pz,heading:yaw,yaw:wrapA(angle),fx,fz,x:px-back*fx,z:pz-back*fz,
    halfLength:rig.length/2,halfWidth:rig.width/2,travel:(previous?.travel??0)+travel};
}
