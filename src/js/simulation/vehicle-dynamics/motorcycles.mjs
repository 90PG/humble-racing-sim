import monkey125Wheels from '../../../../reference/blueprints/Honda-Monkey-125/wheels.json' with {type:'json'};
import mc22Wheels from '../../../../reference/blueprints/Honda-CBR250RR-MC22/wheels.json' with {type:'json'};
import r1Wheels from '../../../../reference/blueprints/Yamaha-YZF-R1/wheels.json' with {type:'json'};
import mt03Wheels from '../../../../reference/blueprints/Yamaha-MT-03/wheels.json' with {type:'json'};
import sv650Wheels from '../../../../reference/blueprints/Suzuki-SV650/wheels.json' with {type:'json'};
import gsxr750Wheels from '../../../../reference/blueprints/Suzuki-GSX-R750/wheels.json' with {type:'json'};
import vstrom650Wheels from '../../../../reference/blueprints/Suzuki-V-Strom-650XT/wheels.json' with {type:'json'};
import cf450srWheels from '../../../../reference/blueprints/CFMOTO-450SR/wheels.json' with {type:'json'};
import zx820rrWheels from '../../../../reference/blueprints/ZXMOTO-820RR/wheels.json' with {type:'json'};

function bikeWheels(wheels){
  const tyre=a=>[a.widthMm,a.aspect,a.rimIn];
  return {wheels,front:tyre(wheels.front),rear:tyre(wheels.rear),rim:wheels.rimColor};
}
import {clamp,lerp,smooth} from '../math.mjs';

// Stock specifications for each model. SI units, mass includes a 75 kg rider when
// moving. See reference/blueprints/车型基准.md and each model's notes for estimates.
export const motorcycles={
  r1:{length:2.055,width:.690,height:1.165,base:1.405,seat:.855,clearance:.13,kerb:201,
    ...bikeWheels(r1Wheels),lean:56,rate:12,sport:true,barY:.929},
  cf450sr:{length:1.990,width:.715,height:1.165,base:1.365,seat:.795,clearance:.14,kerb:170,
    ...bikeWheels(cf450srWheels),lean:51,rate:11.7,sport:true,barY:.91,singleFrontDisc:true},
  zx820rr:{length:2.05,width:.745,height:1.16,base:1.42,seat:.825,clearance:.135,kerb:193,
    ...bikeWheels(zx820rrWheels),lean:55,rate:12,sport:true,barY:.918},
  mt03:{length:2.09,width:.755,height:1.075,base:1.38,seat:.78,clearance:.16,kerb:166,
    ...bikeWheels(mt03Wheels),lean:46,rate:10.5,singleFrontDisc:true},
  monkey125:{length:1.71,width:.755,height:1.03,base:1.145,seat:.776,clearance:.175,kerb:104,
    ...bikeWheels(monkey125Wheels),lean:39,rate:9.5,singleFrontDisc:true},
  mc22:{length:1.975,width:.675,height:1.08,base:1.345,seat:.735,clearance:.13,kerb:157,
    ...bikeWheels(mc22Wheels),lean:50,rate:12,sport:true,barY:.852},
  sv650:{length:2.14,width:.76,height:1.09,base:1.445,seat:.785,clearance:.135,kerb:198,
    ...bikeWheels(sv650Wheels),lean:48},
  gsxr750:{length:2.03,width:.71,height:1.135,base:1.39,seat:.81,clearance:.13,kerb:190,
    ...bikeWheels(gsxr750Wheels),lean:55,sport:true,barY:.90},
  vstrom650:{length:2.275,width:.91,height:1.405,base:1.56,seat:.835,clearance:.17,kerb:216,
    ...bikeWheels(vstrom650Wheels),lean:43}
};

export function motorcycleSpec(id){
  const {wheels,...bike}=motorcycles[id],sport=bike.sport,adv=id==='vstrom650';
  const mass=bike.kerb+75;
  return {id,bike,wheels,drive:'rwd',cyl:sport?4:2,bodyLength:bike.length,wheelbase:bike.base,
    axleTracks:[0,0],tw:bike.width-.30,
    mass,brakeForce:Math.round(mass*(sport?15:13.5)),cgHeight:sport?.57:adv?.68:.625,
    maxSteer:sport?.49:.59,wdF:sport?.53:adv?.47:.49,bal:.01,rollF:.5,
    paintColor:sport?0x2458bd:adv?0xe7ad22:0x467168,accentColor:sport?0xf3f5f6:0x242b32,
    caliperColor:0xb18c54,rideLift:0,aeroDownforce:0,speedLimiter:false,
    suspK:sport?21000:adv?13200:16500,suspD:sport?1230:adv?950:1070,travel:adv?.17:.13,
    pedalRate:9,shiftTime:sport?.085:.14,idleRpm:1300,reverseRatio:0,
    // Gearbox ratios. Primary reduction and final chain ratio are both included.
    gears:sport?[2.785,2.052,1.714,1.5,1.347,1.208]:[2.461,1.777,1.38,1.125,.961,.851],
    final:sport?1.761*45/17:2.088*(adv?47:46)/15};
}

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
  const current=car.steerReq||0, gap=input-current;
  const v=Math.abs(speed), moving=smooth((v-2)/6), fast=smooth((v-7)/31);
  const agility=clamp(riderRate(car.spec)/11,.78,1.2);
  const bank=clamp(Math.abs(car.rb.bank||0)/(car.spec.bike.lean*Math.PI/180),0,1);
  const crossing=input*current<0;
  const catchSlide=input*car.rearSlip>0?smooth((Math.abs(car.rearSlip)-.09)/.12):0;
  // Full travel per second. Deep lean slows transitions. Release gains restoring
  // authority with speed, and steering into a slide gets priority over inertia.
  const highSpeedAttack=lerp(3.4,1.68,smooth(Math.abs(current)/.26));
  const attack=lerp(5.3,highSpeedAttack,fast)*(1-.16*bank)*(digital?1:1.35);
  const unwind=crossing?lerp(9,2.85,fast)*(1-.15*bank):lerp(4.7,10,fast);
  const rate=lerp(digital?5.5:9,(gap*current<0?unwind:attack)*agility,moving);
  const delta=lerp(rate,Math.max(rate,10),catchSlide*moving)*dt;
  return current+clamp(gap,-delta,delta);
}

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
  const direct=request*sp.maxSteer;
  // 骑手重心轴（手柄右摇杆 / 键盘 Q·E，正=挂向内侧与 request 同号）。挂弯移动组合质心：
  // 平衡倾角内移（balanceRider 的重力摆角偏置），目标倾角同步偏移让平衡弹簧与新平衡一致——
  // 同弯速车体更直立，倾角极限前多一份抓地余量（MotoGP 26 式重心即输入）。
  const leanX=car.riderLean?.x||0;
  // Single opt-in setting matches the former full assistance preset.
  const aided=manual&&car.motoAid===true;
  const cap=Math.min(brakeLimit,aided?limit*.87:limit);
  rb.riderLeanX=blend*clamp(aided&&!leanX?request*.45:leanX,-1,1);
  const desired=clamp(manual?Math.atan(Math.tan(limit)*request):Math.atan(k*Math.tan(direct)),-cap,cap);
  // 用人车组合质心倾角算曲率，转向轴的投影仍取车架本身的倾角。
  const bank=-rb.bank+rb.riderLeanX*hang;
  // Project the steering axis onto the road as the bike banks.
  const lock=Math.atan(Math.tan(clamp(bank,-limit,limit))/(Math.max(.1,k)*Math.max(.5,Math.cos(rb.bank))));

  const turn=Math.tan(clamp(bank,-limit,limit));
  const yawError=car.yawRate-9.81*turn/Math.max(3,v);
  // Keep the front tyre pointed into the slide when braking unloads the
  // rear. Estimate slip at the contact patch, including roll velocity.
  const rear=lateral+rb.w[2]*sp.cgHeight*Math.cos(rb.bank)-car.yawRate*sp.wheelbase*sp.wdF;
  const slip=Math.atan2(rear,Math.max(3,v))+.059*turn/Math.max(.2,mu);
  car.rearSlip=slip;
  const guard=aided?.28*smooth((Math.abs(slip)-.122)/.105)*blend:0;
  const target=desired*(1-guard);
  const counter=clamp((target-bank)*.023+rb.w[2]*.001,-.014,.014);
  const correction=clamp(.8*slip-.104*yawError,-.32,.32);
  // During roll-in the contact patch sweeps sideways under the rider. If
  // treated purely as a rear slide it prolongs the initial countersteer.
  // Anticipate this motion at the bars only. Fade on pickup to avoid a
  // second steering kick when the rider releases the key.
  const pickup=smooth(rb.w[2]*bank/.04);
  const leadGain=lerp(1+.28*smooth((v-18)/10),.42,pickup);
  const lead=manual?clamp(-rb.w[2]*sp.cgHeight/Math.max(4,v),-.08,.08)*leadGain:0;
  const angle=lerp(direct,lock-counter+correction+lead,blend);
  rb.targetRoll=-blend*target+rb.riderLeanX*hang;
  return car.steerAngle=lerp(car.steerAngle,angle,1-Math.exp(-dt*28));
}

// Effective rider/bike roll inertia about the tyre contact line. The rider
// shifts weight and balances with steering. Unbalanced cornering and gravity
// act through the resultant tyre load. No balance authority while airborne.
export function balanceRider(rb,sp,force,normal,dt){
  const g=9.81,weight=sp.mass*g;
  rb.frontLoad=normal[0]+normal[1];
  rb.rearLoad=normal[2]+normal[3];
  const support=clamp((rb.frontLoad+rb.rearLoad)/weight,0,1);
  const h=sp.cgHeight,inertia=rb.I[2]+sp.mass*h*h;
  // 挂出车体把组合质心移向内侧：重力对接触线的摆角按 leanX·hang 偏置（真实车手挂弯的
  // 平衡口径——同横摆需求下车体更直立，倾角极限前多一份抓地）。腾空无配重。
  const leanBias=(rb.riderLeanX||0)*RIDER_HANG_MASS/(sp.mass*h);
  const rollMoment=h*(force*Math.cos(rb.bank-leanBias)+weight*Math.sin(rb.bank-leanBias));
  const rate=riderRate(sp);
  const rider=rate*rate*(rb.targetRoll-rb.bank)-2*rate*rb.w[2];
  const acceleration=support*clamp(rider+rollMoment/inertia,-23,23);
  rb.w[2]+=acceleration*dt;
}
