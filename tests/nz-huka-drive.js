// Run after loading the Huka Falls Road junction. Use the actual road
// triangles, contact normals and collision grid, including invisible rails.
() => {
  const t=game.track,site=NZ_SCENIC_ACCESS[0],sp=game.car.spec;
  const end=[285992,-311968];
  const rails=[...new Set([...t.obstacleGrid.values()].flat())].filter(o=>o.rail&&
    o.x>=285880&&o.x<=285905&&o.z>=-311946&&o.z<=-311841);
  if(rails.length)throw Error('Huka fence across the access road');
  const approach=t.roads.filter(r=>r.label===site.name);
  if(approach.length!==site.lanes.length||!t.samples[approach[0]._start].patch)
    throw Error('Missing scenic T junction');
  return [true,false].map(north=>{
    const path=north?[[285893,-311910],[285893,-311888],[285893,-311883],[285894,-311880]]:
      [[285887,-311851],[285889,-311866],[285890,-311871],[285892,-311875]];
    path.push(...site.lanes[0].slice(1),...site.lanes[1].slice(1),...site.lanes[2].slice(1,7));
    const [x,z]=path[0],y=t.nearest(x,z).p.y;
    const car={spec:sp,position:new T.Vector3(x,y,z),speed:0,lateral:0,yaw:north?0:Math.PI,
      yawRate:0,steerAngle:0,loadAx:0,loadAy:0,wheelspin:0,reverseHold:0,impactSpeed:0};
    resetPowertrain(car);
    let i=1,travel=0,maxImpact=0,maxSlope=0,maxDistance=0,minY=y;
    const dt=1/60;
    for(let tick=0;tick<3600;tick++){
      const {x,y,z}=car.position;
      if(Math.hypot(x-end[0],z-end[1])<3)break;
      while(i<path.length-1&&Math.hypot(x-path[i][0],z-path[i][1])<4.8)i++;
      const [px,pz]=path[i],angle=Math.atan2(px-x,pz-z)-car.yaw;
      const steer=clamp(Math.atan2(2*sp.wheelbase*Math.sin(angle),Math.hypot(px-x,pz-z))/sp.maxSteer,-1,1);
      const target=5.2-1.8*Math.abs(steer);
      const controls={steer,digitalSteer:false,throttle:clamp((target-car.speed)*.5,0,.55),
        brake:clamp((car.speed-target)*.32,0,.5),handbrake:false};
      const near=t.nearest(x,z,-1,y),cn=contactNormal(x,z,near.index,y,{});
      const wheels=vehicleWheels(sp,(u,v)=>{
        const c=Math.cos(car.yaw),s=Math.sin(car.yaw);
        const n=t.nearest(x+c*u+s*v,z-s*u+c*v,near.index,y);
        return t.surface(n.index,n.distance);
      });
      const contact=(u,v)=>({h:contactHeight(u,v,near.index,y),nx:cn.nx,ny:cn.ny,nz:cn.nz});
      stepVehicleMotion(car,controls,wheels,t.surface(near.index,near.distance),dt,
        {manual:true,esc:2,tc:2,abs:true},1,resolveVehicleContacts,contact);
      travel+=Math.hypot(x-car.position.x,z-car.position.z);
      minY=Math.min(minY,y);
      maxDistance=Math.max(maxDistance,near.distance);
      maxSlope=Math.max(maxSlope,Math.hypot(cn.nx,cn.nz));
      maxImpact=Math.max(maxImpact,car.impactSpeed||0);
    }
    const result={north,travel,maxImpact,maxSlope,maxDistance,minY,i,position:car.position.toArray()};
    if(!(travel>145&&maxImpact===0&&maxSlope<.24&&minY>350&&
       Math.hypot(car.position.x-end[0],car.position.z-end[1])<3))
      throw Error('Huka drive '+JSON.stringify(result));
    return result;
  });
}
