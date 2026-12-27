import {trafficBodyContacts} from '../collision-system/traffic-body.mjs';
import { collideCarPair,resolveTrafficContacts } from '../collision-system/car-pair.mjs';
import { syncFleetVelocity } from './rigid-body.mjs';

export function createFleet(context, sim){
  const {stepVehicleMotion,resolveVehicleContacts,FIXED_DT,MOTION_MAX_STEPS}=sim;
  function advanceMotion(m,dt){
    if(m.wind&&(m.wind.windX||m.wind.windZ)){
      const c=m.car,rx=Math.cos(c.yaw),rz=-Math.sin(c.yaw);
      const cross=m.wind.windX*rx+m.wind.windZ*rz;
      const dv=1.2*cross*Math.min(70,Math.abs(c.speed))*dt/c.spec.mass;
      const rb=c.rb||sim.ensureRb(c);
      rb.v[0]+=rx*dv;rb.v[2]+=rz*dv;
    }
    const stepTraffic=m.prepareTraffic&&m.traffic?.length?
      trafficBodyContacts(m.car,m.traffic,sim,m.prepareTraffic,m.onTrafficContact):null;
    const resolve=m.resolveContacts||resolveVehicleContacts;
    const contacts=m.traffic?.length?(car,fx,fz)=>{
      resolve(car,fx,fz);
      if(stepTraffic)stepTraffic();
      else resolveTrafficContacts(car,fx,fz,m.traffic);
    }:resolve;
    stepVehicleMotion(m.car,m.controls,m.wheels,m.surface,dt,m.assists,m.power,contacts,m.groundAt);
  }

  function stepFleet(world,motions,dt){
    const acc=world.motionAcc+dt;
    const count=Math.floor(acc/FIXED_DT+1e-10);
    world.motionAcc=count>MOTION_MAX_STEPS?0:Math.max(0,acc-count*FIXED_DT);
    const cars=motions.map(m=>m.car).sort((a,b)=>a.gridSlot-b.gridSlot);
    let reported;
    for(let tick=0;tick<Math.min(count,MOTION_MAX_STEPS);tick++){
      for(const m of motions){
        m.car.motionAcc=0;
        advanceMotion(m,FIXED_DT);
      }
      world.trafficStep?.(tick);
      for(let i=0;i<cars.length;i++){
        for(let j=i+1;j<cars.length;j++){
          if(world.layered&&Math.abs(cars[i].position.y-cars[j].position.y)>2.3)continue;
          if(collideCarPair(cars[i],cars[j],sim.bodyContactPoints)&&world.onDriverContact){
            const key=i*cars.length+j;
            reported??=new Set();
            if(!reported.has(key)){
              reported.add(key);
              world.onDriverContact(cars[i].gridSlot,cars[j].gridSlot);
            }
          }
        }
        syncFleetVelocity(cars[i]);
      }
    }
  }

  return { advanceMotion, stepFleet };
}
