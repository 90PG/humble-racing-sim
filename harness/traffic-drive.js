// Executed by roam-soak.js in the same sandbox as the player.
(()=>{
  const {seed,weather:mode,traffic,seconds}=options;
  const env=RallyRuntime.fixedEnvironment({weather:mode,time:'morning'},Date.UTC(2026,11,20),{
    lat:-41.28,lon:174.78,zone:'Pacific/Auckland'},1);
  weather=env;
  applySurfaceWetness();
  settings.traffic=traffic;
  const track=game.track,S=track.samples;
  const flow=game.traffic=RallyRuntime.createTraffic({track,massOf:type=>SPEC_BASE[type].mass,
    lanePath:roamLanePath,nearby:citySamplesNear,ready:()=>true,random:mulberry32(seed^0x1f2c5873),
    addresses:trafficAddresses(NATION)});
  const random=mulberry32(seed^0x718aca);
  const start=[car.position.x,car.position.z],targets=[];
  for(let i=0;i<S.length;i++){
    const p=S[i].p,road=track.roads[S[i].road];
    const d=Math.hypot(p.x-start[0],p.z-start[1]);
    if(d>650&&d<1400&&!road.structure&&!road.roundabout&&road.rank<8)targets.push(i);
  }
  for(let n=0;n<24&&targets.length;n++){
    const i=targets[Math.floor(random()*targets.length)],p=S[i].p;
    navSetTarget(p.x,p.z,'drive',true,-1,p.y,i);
    if(nav.active&&nav.total<2600)break;
  }
  if(!nav.active||nav.total>=2600)throw Error('No route under 2600 m');
  const end=nav.points.at(-1);
  const r={...options,car:settings.car,start,end:[end.x,end.z],metres:nav.total,wet:env.wet,
    mu:SURFACE_PARAMS.tarmac.mu,peakTraffic:0,near:0,maxTilt:0,maxRoll:0,maxError:0,contacts:0,stops:[],trace:[]};
  const close=new Set(),dt=1/60;
  window.SOAK.on=true;
  const tick=t=>flow.tick(dt,t,car,traffic,nav.pilot?.crossing,env);
  for(let k=0;k<180;k++)tick(k*dt);
  for(let k=0;k<seconds*60;k++){
    r.elapsed=k*dt;
    navUpdate(dt);
    if(!nav.active)break;
    game.race.signalTime=3+k*dt;
    tick(game.race.signalTime);
    const motion=preparePlayerMotion(dt);
    motion.traffic=RallyRuntime.trafficContactCandidates([car],flow.cars);
    motion.prepareTraffic=prepareTrafficMotion;
    motion.onTrafficContact=event=>{
      r.contacts++;
      r.firstContact??={t:r.elapsed,id:event.id,x:car.position.x,z:car.position.z,speed:car.speed};
    };
    advanceMotion(motion,dt);
    finishPlayerMotion(motion,dt);
    const {x,y,z}=car.position;
    const roll=Math.abs(car.roll)*180/Math.PI,ct=Math.abs(nav.pilot?.crossTrack||0);
    // Body up includes pitch as well as motorcycle lean.
    const [qx,,qz]=car.rb.q;
    const tilt=Math.acos(Math.max(-1,1-2*(qx*qx+qz*qz)))*180/Math.PI;
    r.maxTilt=Math.max(tilt,r.maxTilt);
    r.maxRoll=Math.max(roll,r.maxRoll);
    r.maxError=Math.max(ct,r.maxError);
    r.peakTraffic=Math.max(r.peakTraffic,flow.cars.length);
    if(k%10===0)for(const c of flow.cars)if(Math.hypot(c.x-x,c.z-z,c.y-y)<45)close.add(c.id);
    if(k%300===0&&Math.abs(car.speed)<.4){
      const pilot=nav.pilot;
      const nearby=flow.cars.filter(c=>Math.hypot(c.x-x,c.z-z,c.y-y)<12)
        .map(c=>[c.id,c.x-x,c.z-z,c.speed,c.reason,c.leaderId,c.still,c.fx,c.fz]);
      r.stops.push({t:r.elapsed,x,z,yaw:car.yaw,goal:pilot?.speedGoal,gap:pilot?.gap,
        turn:pilot?.turn?.dir,blocked:pilot?.blocked,stalled:pilot?.stalled,nearby});
    }
    if(k%60===0)r.trace.push([r.elapsed,x,z,car.speed,roll,ct,nav.pilot?.speedGoal,nav.ptr,car.surface].map(v=>typeof v==='number'?Math.round(v*100)/100:v));
    if(!Number.isFinite(x+y+z+tilt+roll+car.speed)||window.__nanRecoveries)throw Error('Invalid vehicle state');
    if(tilt>75||window.SOAK.offroute||window.SOAK.resets)break;
  }
  r.near=close.size;
  r.spots=window.SOAK.spots;
  r.left=Math.hypot(car.position.x-end.x,car.position.z-end.z);
  r.arrived=window.SOAK.routes===1&&r.left<8;
  r.ok=r.arrived&&r.maxTilt<75&&!r.spots.length&&!r.contacts;
  return r;
})()
