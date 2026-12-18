import {trafficBodyContacts} from '../collision-system/traffic-body.mjs';
import { collideCarPair,resolveTrafficContacts } from '../collision-system/car-pair.mjs';
import { qRot, v3Dot, v3Norm } from './rigid-body.mjs';

export function createFleet(context, sim){
  const {stepVehicleMotion,resolveVehicleContacts,FIXED_DT,MOTION_MAX_STEPS}=sim;
  function advanceMotion(m,dt){
    const stepTraffic=m.prepareTraffic&&m.traffic?.length?
      trafficBodyContacts(m.car,m.traffic,sim,m.prepareTraffic):null;
    const contacts=m.traffic?.length?(car,fx,fz)=>{
      resolveVehicleContacts(car,fx,fz);
      if(stepTraffic)stepTraffic();
      else resolveTrafficContacts(car,fx,fz,m.traffic);
    }:resolveVehicleContacts;
    stepVehicleMotion(m.car,m.controls,m.wheels,m.surface,dt,m.assists,m.power,contacts,m.groundAt);
  }


  // 冲量改变刚体速度后立即同步驾驶控制与遥测使用的投影。
  function syncFleetVelocity(c){
    const {q,v,w,contactNormal:n}=c.rb;
    const f=qRot(q,[0,0,1]),d=v3Dot(f,n);
    const x=f[0]-n[0]*d,y=f[1]-n[1]*d,z=f[2]-n[2]*d,len=Math.hypot(x,y,z);
    c.speed=len>1e-6?(v[0]*x+v[1]*y+v[2]*z)/len:0;
    const h=v3Norm([f[0],0,f[2]]);
    c.lateral=v[0]*h[2]-v[2]*h[0];
    c.yawRate=qRot(q,w)[1];
    if(c.velocity)c.velocity.set(...v);
  }

  function stepFleet(world,motions,dt){
    const acc=world.motionAcc+dt;
    const count=Math.floor(acc/FIXED_DT+1e-10);
    world.motionAcc=count>MOTION_MAX_STEPS?0:Math.max(0,acc-count*FIXED_DT);
    const cars=motions.map(m=>m.car).sort((a,b)=>a.gridSlot-b.gridSlot);
    for(let tick=0;tick<Math.min(count,MOTION_MAX_STEPS);tick++){
      for(const m of motions){
        m.car.motionAcc=0;
        advanceMotion(m,FIXED_DT);
      }
      for(let i=0;i<cars.length;i++){
        for(let j=i+1;j<cars.length;j++)collideCarPair(cars[i],cars[j],sim.bodyContactPoints);
        syncFleetVelocity(cars[i]);
      }
    }
  }

  return { advanceMotion, stepFleet };
}
