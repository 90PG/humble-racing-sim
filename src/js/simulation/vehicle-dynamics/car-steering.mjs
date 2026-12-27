import {clamp,lerp,smooth} from '../math.mjs';

// Input toe is the total across an axle. Positive toe points inwards.
// The estimates in each blueprint use the factory mass and tyres.
export function steeringRack({sources,estimated,control}){
  const rack={...estimated,...control};
  for(const {scope,url,...data} of sources)Object.assign(rack,data);
  rack.lockRad=rack.lockDeg*Math.PI/180;
  rack.turnInRate=rack.driverRate*Math.sqrt(16/rack.ratio);
  return rack;
}

// Preserve sourced values and update estimates when the car is modified.
export function currentSteering(sp,frontMm,rearMm){
  const b=sp.steeringFactory,r=sp.steering,record=sp.steeringRecord;
  if(!b||!record)return r;
  const frontRadius=sp.wheelFit?.axles?.[0]?.rolling??sp.wheelR;
  const values=[sp.mass,sp.wdF,sp.wheelbase,sp.tw,sp.bodyLength,frontRadius,frontMm,rearMm];
  const stock=[b.mass,b.wdF,b.wheelbase,b.tw,b.bodyLength,b.wheelR,...b.tyreW];
  if(values.every((v,i)=>v===stock[i]))return r;
  const out={...r},has=k=>Object.hasOwn(record.estimated,k);
  const f=sp.wdF,old=b.wdF,m=sp.mass;
  const inertia=x=>x.mass*(.85*.15*(x.wheelbase**2+x.tw**2)+.15*(x.bodyLength**2+(x.tw+.2)**2)/12);
  if(has('yawKgM2'))out.yawKgM2=r.yawKgM2*inertia(sp)/inertia(b);
  const stiffness=(mass,share,width)=>{const load=mass*9.81*share;return load*clamp((width/225*7200/load)**.12,.93,1.06)};
  if(has('frontNPerRad'))out.frontNPerRad=r.frontNPerRad*stiffness(m,f,frontMm)/stiffness(b.mass,old,b.tyreW[0]);
  if(has('rearNPerRad'))out.rearNPerRad=r.rearNPerRad*stiffness(m,1-f,rearMm)/stiffness(b.mass,1-old,b.tyreW[1]);
  if(has('mechanicalTrailMm'))out.mechanicalTrailMm=r.mechanicalTrailMm*frontRadius/b.wheelR;
  if(has('pneumaticTrailMm'))out.pneumaticTrailMm=clamp(r.pneumaticTrailMm*(m*f/frontMm)/(b.mass*old/b.tyreW[0]),12,42);
  if(has('shaftDampingNms'))out.shaftDampingNms=r.shaftDampingNms*(m*f/(b.mass*old))**.85;
  return out;
}

// Variable racks interpolate inverse ratio over handwheel travel. Normalise
// by the integral at full lock so the measured turning circle takes priority.
export function rackTravel(rack,input){
  if(!rack.edgeRatio)return input;
  const gain=rack.ratio/rack.edgeRatio-1;
  return input*(1+.5*gain*Math.abs(input))/(1+.5*gain);
}

// Normalised at mu=1, slide=.13. Change the linear slope without moving
// the friction peak or altering the tyre's post-peak behaviour.
export function rackSlip(slip,peak,axleStiffness,staticLoad){
  const scale=axleStiffness*.13/(staticLoad*1.35*1.4);
  const linear=1-Math.min(1,Math.abs(slip)/peak);
  return slip*(1+(scale-1)*linear*linear);
}

// Nm at the steering axis. Pneumatic trail collapses as combined slip
// saturates the contact patch. An unloaded front tyre contributes no moment.
export function aligningMoment(rack,sideForce,utilisation){
  const pneumatic=rack.pneumaticTrailMm/(1+2.5*utilisation*utilisation);
  return -sideForce*(rack.mechanicalTrailMm+pneumatic)*.001*Math.cos(rack.casterDeg*Math.PI/180);
}

// Overdamped steering column: B*d(delta)/dt = M_tyre + K*(target-delta).
// Reflect shaft damping to road wheels with the square of the gear ratio.
// A centring spring represents the driver's relaxed grip at parking speeds.
export function freeRack(rack,angle,target,speed,moment,dt){
  const rolling=smooth(Math.abs(speed)/28);
  const travel=clamp(Math.abs(angle)/rack.lockRad,0,1);
  const ratio=lerp(rack.ratio,rack.edgeRatio??rack.ratio,travel);
  const damping=rack.shaftDampingNms*ratio*ratio;
  const feedback={HPS:.165,EHPS:.15,EPS:.13,hydrostatic:.025,manual:1}[rack.assist];
  const spring=(1.55+rolling*.55)*Math.max(.7*damping,rack.ratio*rack.ratio*.575);
  const torque=moment*feedback*smooth(speed/5)*(.6+.4*rolling);
  // Do not let a residual tyre force create a large opposite steering input.
  const limit=damping*6*Math.abs(target-angle);
  const rate=(spring*(target-angle)+clamp(torque,-limit,limit))/(damping+dt*spring);
  return angle+dt*rate;
}
