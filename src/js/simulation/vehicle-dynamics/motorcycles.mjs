import {vehicles} from './vehicle-records.mjs';
function bikeWheels(wheels){
  const tyre=a=>[a.widthMm,a.aspect,a.rimIn];
  return {wheels,front:tyre(wheels.front),rear:tyre(wheels.rear),rim:wheels.rimColor};
}
import {clamp,lerp,smooth} from '../math.mjs';

// Stock wheel and steering estimates, in SI. Component masses and effective
// radii are documented in reference/blueprints/摩托车转向标定.md.
function steeringModel({bike,wheels,brakes}){
  const {rakeDeg,trailMm,frontDiscs,rimMassFactor}=bike.steering;
  function wheel(axle,discs){
    const {rimIn,rimWidthIn,widthMm,aspect}=wheels[axle];
    const bead=rimIn*.0127,radius=bead+widthMm*aspect/100000;
    const rotor=brakes[axle].diameter/2000;
    const tyreMass=4.4*(widthMm/120)**.8*radius/.30;
    const rimMass=4.3*(rimIn/17)*(.55+.45*rimWidthIn/3.5)*rimMassFactor;
    const discMass=discs*1.35*(rotor/.16)**2;
    const mass=tyreMass+rimMass+discMass;
    const spin=tyreMass*(.93*radius)**2+rimMass*(.82*bead)**2+discMass*(.8*rotor)**2;
    return {mass,spin,radius};
  }
  const front=wheel('front',frontDiscs),rear=wheel('rear',1);
  const rake=rakeDeg*Math.PI/180,projection=Math.cos(rake);
  const normalTrail=trailMm*.001*projection;
  const offset=front.radius*Math.sin(rake)-normalTrail;
  // Parallel-axis term for the wheel, plus fork legs and bars about the stem.
  const grip=bike.width/2-.073;
  const steerInertia=front.spin/2+front.mass*offset**2+8*.10**2+2*grip**2/3;
  return {...bike.steering,projection,normalTrail,steerInertia,frontRadius:front.radius,frontSpin:front.spin,rearSpin:rear.spin};
}

// Stock specifications for each model. SI units, mass includes a 75 kg rider when
// moving. See reference/blueprints/车型基准.md and each model's notes for estimates.
export const motorcycles=Object.fromEntries(Object.values(vehicles)
  .filter(v=>v.bike&&!v.spec.bicycle).map(v=>[v.id,{...v.bike,...bikeWheels(v.wheels),steering:steeringModel(v)}]));

export function motorcycleShape(id){
  const b=motorcycles[id],x=b.width/2,z=b.base/2;
  const nose=z+.0127*b.front[2]+b.front[0]*b.front[1]/100000;
  return {bike:b,rimColor:b.rim,cockpit:true,sill:b.clearance,
    body:[[nose-b.length,.10,b.seat],[0,x,.95],[nose,.08,.58]],
    cabin:[[b.seat,.18,-.45,.37,.18,b.seat],[b.height,.14,-.2,.35,.14,b.height]],
    roofline:[[.35,b.height]],windscreen:[1.18,.2,.38,b.height]};
}

// A rider controls curvature with the bars, balancing on the two contact
// patches. At speed tan(bank) = v²/(g R). The rider cannot build curvature
// instantaneously: first countersteer, then wind on lock as the bike banks.
// The driver AI supplies road-wheel angles. A full key asks for available
// lateral grip, with direct steering for manoeuvres at walking pace.
// 挂出车体的等效 CG 内移摆角：75 kg 骑手向内侧移 .24 m，组合质心横移 .24·75/mass，
// 绕接地点的平衡摆角偏置 = 横移/质心高（r1 ≈6.6°，monkey125 ≈7.3°）。
export const RIDER_HANG_MASS=.24*75;
function riderRate(sp){
  return sp.bike.rate??(sp.id==='gsxr750'?12:sp.id==='sv650'?10:8.8);
}

// Reuse steerReq as the rider's command so short taps don't queue up behind a second filter.
export function bikeCommand(car,input,speed,dt,digital=true){
  // Keep full stick travel but give fine corrections more room near centre.
  if(!digital)input*=.76+.24*input*input;
  const current=car.steerReq||0, gap=input-current;
  const v=Math.abs(speed), moving=smooth((v-2)/6), fast=smooth((v-7)/31);
  const {steerInertia,normalTrail,frontSpin,frontRadius}=car.spec.bike.steering;
  // Equal rider effort takes longer to build lock with more steering inertia,
  // mechanical trail and wheel angular momentum at road speed.
  const effort=Math.sqrt(steerInertia/.42)*lerp(1,normalTrail/.091,moving)*
    lerp(1,(frontSpin/frontRadius)/(.52/.30),fast);
  const agility=clamp(riderRate(car.spec)/11/Math.sqrt(effort),.72,1.25);
  const bank=clamp(Math.abs(car.rb.bank||0)/(car.spec.bike.lean*Math.PI/180),0,1);
  const crossing=input*current<0;
  const catchSlide=input*car.rearSlip>0?smooth((Math.abs(car.rearSlip)-.09)/.12):0;
  // Full travel per second. Deep lean slows transitions. Release gains restoring
  // authority with speed, and steering into a slide gets priority over inertia.
  const highSpeedAttack=lerp(3.4,1.68,smooth(Math.abs(current)/.26));
  const attack=lerp(5.3,highSpeedAttack,fast)*(1-.16*bank)*(digital?1:1.35);
  const unwind=crossing?lerp(9,2.85,fast)*(1-.15*bank):lerp(4,11,fast);
  const rate=lerp(digital?5.5:9,(gap*current<0?unwind:attack)*agility,moving);
  const delta=lerp(rate,Math.max(rate,10),catchSlide*moving)*dt;
  return current+clamp(gap,-delta,delta);
}

// The input is a rider request. Moving 75 kg takes time even if the stick
// snaps from one stop to the other. Integrate on the fixed physics clock.
export function riderPosture(rb,request,dt){
  const y=clamp(request?.y||0,-1,1);
  rb.bodyY=lerp(rb.bodyY||0,y,1-Math.exp(-dt*10));
  if(Math.abs(rb.bodyY-y)<.0001)rb.bodyY=y;
  return rb.bodyY;
}

// Rounded tyres generate thrust into a bend even at zero sideslip. Express
// this as equivalent slip before combining with acceleration and braking.
export function camberThrust(sinLean,forward){
  return .022*sinLean*smooth((forward-2)/6);
}

const COUNTER_GAIN=.023;
export function riderSteer(car,request,speed,lateral,mu,manual,dt,brakeAccel=0){
  const {spec:sp,rb}=car,v=Math.abs(speed),blend=smooth((v-2)/6);
  // Keep a line under light trail braking. As the brake consumes more of the
  // traction circle, ask for less bank before the front tyre saturates.
  // Cap the estimate because ABS can release pressure under combined load.
  const brakeUse=manual?clamp(brakeAccel/(9.81*Math.max(.1,mu)),0,.9):0;
  const grip=mu*.97;
  const limit=Math.min(sp.bike.lean*Math.PI/180,Math.atan(grip));
  const brakeLimit=Math.atan(grip*Math.sqrt(1-brakeUse*brakeUse));
  const hang=RIDER_HANG_MASS/(sp.mass*sp.cgHeight);
  const k=v*v/(9.81*sp.wheelbase);
  // Once above walking pace a full bar lock would exceed the available
  // lateral force. Blend into a speed-limited lock before countersteering.
  const directLimit=manual?Math.min(sp.maxSteer,Math.atan(grip/Math.max(.01,k))):sp.maxSteer;
  const direct=request*directLimit;
  // 骑手重心轴（手柄右摇杆 / 键盘 Q·E，正=挂向内侧与 request 同号）。挂弯移动组合质心：
  // 平衡倾角内移（balanceRider 的重力摆角偏置），目标倾角同步偏移让平衡弹簧与新平衡一致——
  // 同弯速车体更直立，倾角极限前多一份抓地余量（MotoGP 26 式重心即输入）。
  const leanX=car.riderLean?.x||0;
  // Single opt-in setting matches the former full assistance preset.
  const aided=manual&&car.motoAid===true;
  const cap=Math.min(brakeLimit,aided?limit*.87:limit);
  rb.riderLeanX=blend*clamp(aided&&!leanX?request*.45:leanX,-1,1);
  const prev=rb.bodyX||0;
  rb.bodyX=manual?lerp(prev,rb.riderLeanX,1-Math.exp(-dt*12)):0;
  if(Math.abs(rb.bodyX-rb.riderLeanX)<.0001)rb.bodyX=rb.riderLeanX;
  const desired=clamp(manual?Math.atan(Math.tan(limit)*request):Math.atan(k*Math.tan(direct)),-cap,cap);
  // 用人车组合质心倾角算曲率，转向轴的投影仍取车架本身的倾角。
  const bank=-rb.bank+rb.bodyX*hang;
  // Project the steering axis onto the road as the bike banks.
  const lock=Math.atan(Math.tan(clamp(bank,-limit,limit))/(Math.max(.1,k)*Math.max(.5,Math.cos(rb.bank))));

  const turn=Math.tan(clamp(bank,-limit,limit));
  const yawError=car.yawRate-9.81*turn/Math.max(3,v);
  // Keep the front tyre pointed into the slide when braking unloads the
  // rear. Estimate slip at the contact patch, including roll velocity.
  const rear=lateral+rb.w[2]*sp.cgHeight*Math.cos(rb.bank)-car.yawRate*sp.wheelbase*sp.wdF;
  const slip=Math.atan2(rear,Math.max(3,v))+.059*turn/Math.max(.2,mu)-
    (manual?camberThrust(-Math.sin(rb.bank),speed):0);
  car.rearSlip=slip;
  const guard=aided?.28*smooth((Math.abs(slip)-.122)/.105)*blend:0;
  const target=desired*(1-guard);
  const counter=clamp((target-bank)*COUNTER_GAIN+rb.w[2]*.001,-.014,.014);
  const correction=clamp(.8*slip-.104*yawError,-.32,.32);
  // During roll-in the contact patch sweeps sideways under the rider. If
  // treated purely as a rear slide it prolongs the initial countersteer.
  // Anticipate this motion at the bars only. Fade on pickup to avoid a
  // second steering kick when the rider releases the key.
  const pickup=smooth(rb.w[2]*bank/.04);
  const leadGain=lerp(1+.28*smooth((v-18)/10),.42,pickup);
  const lead=manual?clamp(-rb.w[2]*sp.cgHeight/Math.max(4,v),-.08,.08)*leadGain:0;
  const angle=lerp(direct,lock-counter+correction+lead,blend);
  // At parking speeds the rider supports part of the lean with body weight.
  const slowBank=manual&&blend<1?.52*Math.atan(k*Math.tan(direct)):0;
  rb.targetRoll=-lerp(slowBank,target,blend)+rb.riderLeanX*hang;
  // Keep the rider's bar command separate from the fork's elastic deflection.
  const offset=rb.forkOffset||0;
  const response=manual&&sp.bike.steering?28*Math.sqrt(.42/sp.bike.steering.steerInertia):28;
  const command=lerp(car.steerAngle-offset,angle,1-Math.exp(-dt*response));
  if(!manual)rb.forkRate=rb.forkOffset=0;
  return car.steerAngle=command+(manual?offset:0);
}

// Reduced steering-axis model about the rider's commanded angle. Both front
// half contacts contribute to one physical tyre. Use the stock rake and
// normal trail, with estimated wheel and steering inertias.
export function brakeSteer(car,frontForce,speed,previousSteer,dt){
  const {rb,spec:sp,wheelOmega}=car;
  const width=sp.bike.front[0];
  const {projection,normalTrail,steerInertia:inertia,frontSpin}=sp.bike.steering;
  // Rounded tread displaces the contact patch towards the inside of the bend.
  const crown=width*.00055;
  const scrub=-crown*Math.sin(rb.bank)*projection;
  const torque=frontForce*scrub*smooth((speed-2)/6);
  // The rider can counter small disturbances. Beyond that, the tyre's
  // self-aligning stiffness and the rider's arms resist the remaining torque.
  const residual=torque-clamp(torque,-10,10);
  const stiffness=900+5*speed*speed*(normalTrail/.091);
  const damping=2*Math.sqrt(inertia*stiffness);
  // Backward Euler for the damped fork, SI units (Nm, rad, seconds).
  const offset=rb.forkOffset||0;
  const rate=(inertia*(rb.forkRate||0)+dt*(residual-stiffness*offset))/
    (inertia+dt*damping+dt*dt*stiffness);
  rb.forkOffset=clamp(offset+dt*rate,-.035,.035);
  rb.forkRate=(rb.forkOffset-offset)/dt;
  car.steerAngle+=rb.forkOffset-offset;
  // Reaction to precession of the spinning front wheel about the steering axis.
  const spin=frontSpin*wheelOmega[0];
  return spin*projection*(car.steerAngle-previousSteer)/dt;
}

// Effective rider/bike roll inertia about the tyre contact line. The rider
// shifts weight and balances with steering. Unbalanced cornering and gravity
// act through the resultant tyre load. No balance authority while airborne.
export function balanceRider(rb,sp,force,normal,dt,manual=false,gyroMoment=0){
  const g=9.81,weight=sp.mass*g;
  rb.frontLoad=normal[0]+normal[1];
  rb.rearLoad=normal[2]+normal[3];
  const support=clamp((rb.frontLoad+rb.rearLoad)/weight,0,1);
  const h=sp.cgHeight,inertia=rb.I[2]+sp.mass*h*h;
  // 挂出车体把组合质心移向内侧：重力对接触线的摆角按 leanX·hang 偏置（真实车手挂弯的
  // 平衡口径——同横摆需求下车体更直立，倾角极限前多一份抓地）。腾空无配重。
  const leanBias=(rb.bodyX||0)*RIDER_HANG_MASS/(sp.mass*h);
  const rollMoment=h*(force*Math.cos(rb.bank-leanBias)+weight*Math.sin(rb.bank-leanBias));
  const rate=riderRate(sp);
  // Brake-induced steer opposes the rider's countersteer. The rider can
  // compensate most of it, but loses some roll authority under heavy braking.
  const lostCounter=manual?(rb.forkOffset||0)*.28:0;
  const yieldAngle=clamp(lostCounter/COUNTER_GAIN,-.28,.28);
  const pendingShift=((rb.riderLeanX||0)-(rb.bodyX||0))*RIDER_HANG_MASS/(sp.mass*h);
  const rider=rate*rate*(rb.targetRoll-pendingShift-rb.bank+yieldAngle)-2*rate*rb.w[2];
  let demand=clamp(rider+(rollMoment+gyroMoment)/inertia,-23,23);
  if(manual){
    // CG height ≈ h cos(bank). A fast reversal can launch the bike as it
    // crosses upright. Reserve tyre load for steering and suspension travel.
    const maxRate=Math.sqrt(.32*g/h);
    const limit=clamp((.65*g/h-rb.w[2]**2*Math.cos(rb.bank))/Math.max(.1,Math.abs(Math.sin(rb.bank))),0,23);
    if(demand*rb.bank>0)demand=clamp(demand,-limit,limit);
    demand=clamp(demand,Math.min(0,(-maxRate-rb.w[2])/dt),Math.max(0,(maxRate-rb.w[2])/dt));
  }
  const acceleration=support*demand;
  rb.w[2]+=acceleration*dt;
}
