import {qMul,qYawA,rbAttitude} from '../../simulation/physics-world/rigid-body.mjs';

// Road handoff state contains only simulation values. The receiver supplies
// specifications, terrain and articulation independently.
const scalarLimits={
  speed:1000,lateral:1000,yawRate:1000,yaw:100,pitch:10,roll:10,
  loadAx:1000,loadAy:1000,steerAngle:10,steerReq:10,wheelspin:1000,
  reverseHold:1e6,brakePedal:10,reversePedal:10,age:1e9,distance:1e12,
  gear:32,rpmVal:1e6,rpm:100,shiftT:1e4,shiftDir:32,pedal:10,boost:100,
  burstEnergy:1e12,motionAcc:1000,escAct:100,escCut:100,tcCut:100,absAct:100,
  riderLean:10,cadence:1e4,watts:1e6,crank:1e9,hopTime:1e4,
  impactSpeed:1000,kbCounter:10,kbLimit:10,kbSelf:10,kbSlide:10,kappaDrive:100,rearSlip:100
};
const flags=['reverseGear','hopHeld','roamAutoReverse','motoAid'];
const rbVectors={
  p:[3,1e9],q:[4,1.01],v:[3,1000],w:[3,1000],
  travel:[4,10],compRate:[4,1000],gap:[4,10],absRelease:[4,2],
  tcRelease:[4,2],contactNormal:[3,1.01]
};
const rbLimits={
  bodyX:1,bodyY:1,rearPedal:1,
  forkOffset:.035,forkRate:20,escCorrection:100,escPush:100,bank:10,prevRear:10,slipRate:100,riderLeanX:10,targetRoll:10,frontLoad:1e7,rearLoad:1e7};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function record(o){
  if(!o||typeof o!=='object'||Array.isArray(o))return false;
  const p=Object.getPrototypeOf(o);
  return p===Object.prototype||p===null;
}
// Read data properties only. Accessors must never run during validation.
function read(o,k){
  const d=Object.getOwnPropertyDescriptor(o,k);
  if(!d)return undefined;
  if(!own(d,'value'))throw Error('Invalid state property');
  return d.value;
}
const bounded=(n,limit)=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=limit;
function numbers(o,limits,strict){
  const out={};
  for(const [k,limit] of Object.entries(limits)){
    const v=strict?read(o,k):o?.[k];
    if(v===undefined)continue;
    if(bounded(v,limit))out[k]=v;
    else if(strict)throw Error('Invalid numeric field');
  }
  return out;
}
function vectors(o,shapes,strict){
  const out={};
  for(const [k,[size,limit]] of Object.entries(shapes)){
    const v=strict?read(o,k):o?.[k];
    if(v===undefined)continue;
    let valid=Array.isArray(v)&&v.length===size;
    const a=[];
    if(valid)for(let i=0;i<size;i++){
      const n=strict?read(v,String(i)):v[i];
      if(!bounded(n,limit)){valid=false;break}
      a.push(n);
    }
    if(valid)out[k]=a;
    else if(strict)throw Error('Invalid vector');
  }
  return out;
}
function bikeEnds(raw,strict){
  const ends=strict?read(raw,'ends'):raw?.ends;
  if(ends===undefined)return undefined;
  let valid=Array.isArray(ends)&&ends.length===2;
  const result=[];
  if(valid)for(let i=0;i<2;i++){
    const end=strict?read(ends,String(i)):ends[i];
    if(!record(end)){valid=false;break}
    const v=numbers(end,{y:1e9,h:1e9,v:1000},strict);
    if(!['y','h','v'].every(k=>own(v,k))){valid=false;break}
    result.push(v);
  }
  if(valid)return result;
  if(strict)throw Error('Invalid bike suspension');
}
const wheels={wheelOmega:[4,20000],brakeT:[2,2000]};
const tyres={t:[4,1000],wear:[4,1.001]};
export function saveRoadBody(car){
  if(!car)return null;
  const state={version:1,...numbers(car,scalarLimits,false),...vectors(car,wheels,false)};
  for(const k of flags)if(typeof car[k]==='boolean')state[k]=car[k];
  if(car.rb){
    state.rb={...numbers(car.rb,rbLimits,false),...vectors(car.rb,rbVectors,false)};
    const ends=bikeEnds(car.rb,false);
    if(ends)state.rb.ends=ends;
  }
  if(car.tyreState)state.tyreState={...numbers(car.tyreState,{ta:1000},false),
    ...vectors(car.tyreState,tyres,false)};
  return state;
}
export function restoreRoadBody(car,state,sim){
  if(!car?.spec||!car.position||typeof sim?.resetPowertrain!=='function'||
    typeof sim?.ensureRb!=='function'||!record(state))return false;
  let clean,rb,tyre;
  try{
    if(read(state,'version')!==1)return false;
    const raw=read(state,'rb');
    if(!record(raw))return false;
    rb={...numbers(raw,rbLimits,true),...vectors(raw,rbVectors,true)};
    if(!rb.p||!rb.q||!rb.v||!rb.w)return false;
    const ends=bikeEnds(raw,true);
    if(ends)rb.ends=ends;
    const norm=Math.hypot(...rb.q);
    if(norm<.99||norm>1.01)return false;
    rb.q=rb.q.map(v=>v/norm);
    clean={...numbers(state,scalarLimits,true),...vectors(state,wheels,true)};
    if(clean.gear!==undefined&&!Number.isInteger(clean.gear))return false;
    for(const k of flags){
      const v=read(state,k);
      if(v===undefined)continue;
      if(typeof v!=='boolean')return false;
      clean[k]=v;
    }
    const t=read(state,'tyreState');
    if(t!==undefined){
      if(!record(t))return false;
      tyre={...numbers(t,{ta:1000},true),...vectors(t,tyres,true)};
      if(tyre.wear?.some(v=>v<0))return false;
    }
  }catch{return false}
  // Initialize on a detached vehicle. Failed initialization leaves the live
  // body untouched, and resetPowertrain cannot clear its trailer or wheels.
  let staged;
  try{
    const {x,y,z}=car.position;
    if(![x,y,z].every(Number.isFinite)||!Number.isFinite(car.spec.cgHeight))return false;
    staged={spec:car.spec,position:{x,y,z},yaw:car.yaw,speed:car.speed,
      lateral:car.lateral,pitch:car.pitch,roll:car.roll};
    sim.resetPowertrain(staged);
    const body=sim.ensureRb(staged);
    if(!body)return false;
    Object.assign(body,rb);
    Object.assign(staged,clean);
    if(tyre&&staged.tyreState)Object.assign(staged.tyreState,tyre);
    staged.position.x=rb.p[0];
    staged.position.y=rb.p[1]-car.spec.cgHeight;
    staged.position.z=rb.p[2];
  }catch{return false}
  // Keep the caller's position and velocity objects and its trailer.
  const {spec,position, ...values}=staged;
  delete values.trailer;
  Object.assign(car,values);
  Object.assign(car.position,position);
  if(typeof car.velocity?.set==='function')car.velocity.set(...rb.v);
  return true;
}

// A fresh motion frame is more accurate than the older tyre and drivetrain
// checkpoint. Keep suspension and tilt, but rotate velocity and heading together.
export function reconcileRoadMotion(car,row){
  const rb=car.rb;
  const {yaw}=rbAttitude(rb.q);
  const lateral=rb.v[0]*Math.cos(yaw)-rb.v[2]*Math.sin(yaw);
  rb.q=qMul(qYawA(row.yaw-yaw),rb.q);
  rb.v[0]=Math.sin(row.yaw)*row.speed+Math.cos(row.yaw)*lateral;
  rb.v[2]=Math.cos(row.yaw)*row.speed-Math.sin(row.yaw)*lateral;
  for(const [i,key] of ['x','y','z'].entries()){
    rb.p[i]+=row[key]-car.position[key];
    car.position[key]=row[key];
  }
  car.refY=row.y;
  car.yaw=row.yaw;
  car.steerAngle=row.steerAngle;
  car.speed=row.speed;
  car.lateral=lateral;
}
