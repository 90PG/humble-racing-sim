import {pavementContact} from '../../world/terrain/pavement-contact.mjs';
import {boundaryControls} from '../../world/road-network/road-region.mjs';

export const ROAD_MEETINGS={
  lambton:{lon:174.775832,lat:-41.280611,x:165274.67,z:-22536.51,way:362515215},
  hutt:{lon:174.906317,lat:-41.213251,x:176369.5,z:-29776.4,way:29043064},
  porirua:{lon:174.839979,lat:-41.125699,x:171044.77,z:-39654.1,way:17335873},
  carterton:{lon:175.527385,lat:-41.025086,x:229016,z:-49266,way:1169535275},
};

// Preset routes are bounded to roads already inside the Wellington room.
// Gates are checked against real vehicle positions and do not move drivers.
export const ROAD_CHALLENGES={
  'harbour-sprint':{
    name:'Harbour to Hutt',start:ROAD_MEETINGS.lambton,finish:ROAD_MEETINGS.hutt,
    startRadius:85,finishRadius:75,duration:600,aiType:'e90',aiId:220,
  }
};

export function roadInput(driver,packet,now){
  // Expiry applies to held pedals. Reset is an edge, acknowledged exactly
  // once even if rendering a map took longer than the input freshness limit.
  const reset=!!packet&&driver.lastReset!==packet.reset;
  if(packet){driver.lastReset=packet.reset;driver.seq=packet.seq}
  if(!packet||packet.menu||now-packet.at>650)
    return {controls:{throttle:0,brake:.85,steer:0,handbrake:true,reverseRequest:false},reset};
  const {thr,brk,steer,hb,digitalSteer,digitalThrottle,reverseRequest,lean,motoAid}=packet;
  driver.assists=packet.assists;
  return {controls:{throttle:thr,brake:brk,steer,handbrake:hb,digitalSteer,digitalThrottle,
    reverseRequest,lean,motoAid},reset};
}

export function roadSpace(point,occupied,length){
  return !occupied.some(other=>{
    const p=other.position||other;
    return Math.abs(p.y-point.y)<2.3&&Math.hypot(p.x-point.x,p.z-point.z)<
      length/2+(other.spec?.bodyLength/2||other.halfLength||3)+2.5+Math.abs(other.speed||0)*2;
  });
}

// Use actual stations and wheel heights. A survey point is a search centre,
// never a spawn instruction. The caller reserves each accepted pose in order.
export function roadPlacement(track,anchor,occupied,spec){
  const {x,z,way}=anchor;
  const length=spec.bodyLength||5;
  const hits=[];
  for(const i of track.samplesNear(x,z,240)){
    const s=track.samples[i],r=track.roads[s.road];
    if(i>=track.count-1||s.patch||track.junctionBySample.has(i)||r.roundabout||r.structure!==0)continue;
    const posted=track.streets?.traffic?.limit?.(r.id,1)??r.speed??0;
    if(r.rank<=1||r.rank>=8||r.id>=1e10||posted<0||posted>=80||
      track.reports?.segments?.get(i)?.closed||s.deck||s.passage)continue;
    const d=Math.hypot(s.p.x-x,s.p.z-z);
    if(Number.isFinite(anchor.y)&&Math.abs(anchor.y-s.p.y)>2.3+Math.min(3,d*.15))continue;
    if(d>240||!Number.isFinite(d))continue;
    hits.push({i,s,r,score:d+(way&&way!==r.id?50:0)});
  }
  for(const {i,s,r} of hits.sort((a,b)=>a.score-b.score||a.i-b.i)){
    const w=s.w??r.w,lanes=s.lanes??r.lanes??(r.oneway?1:2);
    const lateral=w>=4.6&&lanes>1?Math.min(w*.5-1.25,w*.5*(1-1/lanes)):0;
    const point={x:s.p.x+s.r.x*lateral,y:s.p.y,z:s.p.z+s.r.z*lateral};
    if(!roadSpace(point,occupied,length)||w<(spec.bodyWidth||1.9)+.3)continue;
    const tireHeights=[];
    const front=(spec.wheelbase||2.6)*(1-(spec.wdF||.5));
    for(const a of [front,front-(spec.wheelbase||2.6)])for(const b of [-1,1]){
      const side=spec.bike?0:b*(spec.tw||1.6)/2;
      tireHeights.push(track.contactHeight(point.x+s.r.x*side+s.t.x*a,point.z+s.r.z*side+s.t.z*a,i,s.p.y));
    }
    if(!tireHeights.every(h=>Number.isFinite(h)&&Math.abs(h-s.p.y)<1.8))continue;
    point.y=tireHeights.reduce((a,b)=>a+b)/4;
    return {point,yaw:Math.atan2(s.t.x,s.t.z),index:i,way:r.id,tireHeights};
  }
  return null;
}

export function roadMotion(driver,controls,dt,sim,wind,power=1,sampleWheels=sim.vehicleWheels){
  const {car,track,index,assists}=driver;
  const {x,z}=car.position,refY=car.refY??car.position.y;
  const fx=Math.sin(car.yaw),fz=Math.cos(car.yaw);
  const surfaceAt=(a,b)=>{
    const near=track.nearest(a,b,index,refY);
    return track.surface(near.index,near.distance);
  };
  const surface=surfaceAt(x,z);
  const wheels=sampleWheels(car.spec,(u,v)=>surfaceAt(x+v*fx+u*fz,z+v*fz-u*fx));
  const {nx,ny,nz}=track.contactNormal(x,z,index,refY);
  const raw=(a,b,y=refY)=>({h:track.contactHeight(a,b,index,y),nx,ny,nz});
  const groundAt=surface==='tarmac'||surface==='wet'?pavementContact(car,raw,track):raw;
  if(assists.manual){
    car.brakePedal=sim.stepBrakePressure(car.brakePedal||0,controls.brake||0,dt);
    controls={...controls,brake:car.brakePedal};
  }
  car.impactSpeed=0;
  controls=boundaryControls(controls,car.roadBoundary,car.speed);
  car.roamAutoReverse=assists.manual===false&&controls.reverseRequest===true&&!controls.handbrake;
  return {car,groundAt,refY,wind,controls,
    wheels,surface,assists,power,resolveContacts:(c,a,b)=>sim.resolveVehicleContacts(c,a,b,track)};
}

const header=12,stride=38;
export function roadDriversFrame(clock,drivers){
  const data=new ArrayBuffer(header+drivers.length*stride);
  const v=new DataView(data);
  v.setUint8(0,2);v.setUint8(1,3);
  v.setUint32(2,clock.round);v.setUint32(6,clock.tick);
  v.setUint8(10,drivers.length);
  let at=header;
  for(const {id,car,seq,lastReset,revision,controls} of drivers){
    v.setUint8(at,id);v.setUint16(at+1,seq||0);v.setUint8(at+3,lastReset||0);
    v.setUint8(at+4,revision||0);
    v.setUint8(at+5,controls?.brake>0?1:0);
    const {x,y,z}=car.position;
    [x,y,z,car.yaw,car.speed,car.pitch||0,car.roll||0,car.steerAngle||0]
      .forEach((n,j)=>v.setFloat32(at+6+j*4,n));
    at+=stride;
  }
  return data;
}
export function readRoadDrivers(data,round,lastTick=-1){
  if(!(data instanceof ArrayBuffer)||data.byteLength<header)return null;
  const v=new DataView(data),tick=v.getUint32(6),n=v.getUint8(10);
  if(v.getUint8(0)!==2||v.getUint8(1)!==3||v.getUint32(2)!==round||
    tick<=lastTick||!n||n>4||data.byteLength!==header+n*stride)return null;
  const players=[];
  for(let at=header;at<data.byteLength;at+=stride){
    const id=v.getUint8(at),values=[];
    for(let j=0;j<8;j++)values.push(v.getFloat32(at+6+4*j));
    if(!id||players.some(p=>p.id===id)||!values.every(Number.isFinite))return null;
    const [x,y,z,yaw,speed,pitch,roll,steerAngle]=values;
    players.push({id,seq:v.getUint16(at+1),reset:v.getUint8(at+3),revision:v.getUint8(at+4),
      brake:v.getUint8(at+5),x,y,z,yaw,speed,pitch,roll,steerAngle});
  }
  return {round,tick,players};
}

// A repeated tick is not a heartbeat. After a break require both motion
// beyond the last confirmed tick and a fresh traffic dictionary.
export function roadContinuity(timeout=1200){
  let last=-1,at=0,floor=-1,base=-1,waiting=false;
  function stop(){
    if(waiting)return;
    floor=last;waiting=true;base=-1;
  }
  return {
    break:stop,
    motion(tick,now){if(tick>last){last=tick;at=now}},
    baseline(tick){base=tick},
    blocked(now){
      if(last>=0&&now-at>timeout)stop();
      if(waiting&&last>floor&&base>=floor&&now-at<=timeout)waiting=false;
      return waiting;
    },
  };
}

// Static friction cancels a velocity-only correction when the brakes are
// held. Translate the body and its ground reference by the same bounded
// horizontal displacement. Leave suspension, wheel speeds and yaw intact.
export function settleRoadPosition(car,x,z,dt){
  if(!car.rb||!(dt>0))return;
  const dx=x-car.position.x,dz=z-car.position.z,d=Math.hypot(dx,dz);
  if(d<.025||!Number.isFinite(d))return;
  const f=Math.min(1-Math.exp(-dt*12),dt*8/d);
  car.position.x+=dx*f;
  car.position.z+=dz*f;
  car.rb.p[0]+=dx*f;
  car.rb.p[2]+=dz*f;
}
