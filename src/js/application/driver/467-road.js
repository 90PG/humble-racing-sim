// A road room never constructs a circuit grid or advances the local traffic
// simulation. Only the owner's window is allowed to touch the scene.
function roadMeeting(slot,config){
  return RallyRuntime.ROAD_MEETINGS[config.meeting];
}

// W24 keeps challenge timing on the room host while the road simulation stays
// authoritative in the same loop as players and social traffic. The preset
// gates are world coordinates, so a loaded window can never move a gate.
function roadChallengePreset(w){
  return RallyRuntime.ROAD_CHALLENGES?.[net.challenge?.id||w.challenge?.id];
}
function roadChallengeApply(w,state){
  if(!state||state.round!==w.clock.round)return;
  const previous=w.challenge,challenge=previous?.round===state.round&&previous?.id===state.id&&
      !(state.phase==='active'&&previous.phase!=='active')
    ?previous:{sentStart:new Set(),sentFinish:new Set(),lastTick:-1,aiReady:false,aiLoading:false};
  Object.assign(challenge,state,{startedClock:challenge.startedClock??w.clock.seconds,
    sentStart:challenge.sentStart||new Set(),sentFinish:challenge.sentFinish||new Set()});
  w.challenge=challenge;
  const preset=roadChallengePreset(w);
  challenge.core??=RallyRuntime.createRoadChallenge({duration:preset?.duration||600});
  challenge.core.restore(state);
  if(state.phase==='finished'){
    for(const p of [...w.players])if(p.challengeAi){
      disposeCar(p.car);
      w.players.splice(w.players.indexOf(p),1);
    }
    if(w.host)updateRoadWindows(w);
  }else if(w.host&&state.phase==='active')roadChallengeEnsureAi(w);
}
function roadChallengeRoute(p,route,savedIndex){
  if(!route||route.length<2)throw Error('challenge-route');
  const origin=p.car.position;
  let nearest=Infinity,index=0;
  p.challengeRoute=route;
  p.challengeRouteDistance=[0];
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i];
    p.challengeRouteDistance[i]=p.challengeRouteDistance[i-1]+Math.hypot(b.x-a.x,b.z-a.z);
    const d=(a.x-origin.x)**2+(a.z-origin.z)**2;
    if(d<nearest){nearest=d;index=i-1}
  }
  p.challengeRouteIndex=Number.isInteger(savedIndex)&&savedIndex>=0&&savedIndex<route.length-1&&
    Math.hypot(route[savedIndex].x-origin.x,route[savedIndex].z-origin.z)<50?savedIndex:index;
}
function roadChallengeEnsureAi(w){
  const challenge=w.challenge,preset=roadChallengePreset(w);
  if(!challenge||challenge.aiReady||challenge.aiLoading||!w.host||!preset)return;
  if(w.players.some(p=>p.challengeAi)){challenge.aiReady=true;return}
  const entry=challenge.participants.find(row=>row.ai),wireId=entry?.wireId;
  if(!Number.isInteger(wireId)||wireId<1||wireId>255)return;
  challenge.aiLoading=true;
  const current=()=>game.roadWorld===w&&w.challenge===challenge&&challenge.phase==='active';
  const requests=w.players.map(({id,car})=>({seat:id,x:car.position.x,z:car.position.z,
    vx:car.velocity.x,vz:car.velocity.z}));
  requests.push({seat:wireId,x:preset.start.x,z:preset.start.z});
  Promise.resolve(w.windows.update(requests)).then(async ok=>{
    if(!ok||!current())return;
    const track=w.windows.get(wireId);
    if(!track)throw Error('challenge-road');
    const route=await NATIONS.nz.challengeRoute?.(preset.start,preset.finish,current);
    if(!current())return;
    if(!route?.length)throw Error('challenge-route');
    const pose=RallyRuntime.roadPlacement(track,preset.start,roadOccupied(w),CAR_SPECS[preset.aiType]);
    if(!pose)throw Error('challenge-space');
    const p=addRoadDriver(w,{id:wireId,type:preset.aiType,name:'Harbour AI',paint:7,ai:true,pose});
    p.ai=true;p.challengeAi=true;
    roadChallengeRoute(p,route,0);
    p.track=track;p.boundary=RallyRuntime.createRoadBoundary(track,w.outline);
    roadLand(p,pose);challenge.aiReady=true;
    updateRoadWindows(w);
  }).catch(error=>{
    if(current()){
      challenge.aiError=String(error?.message||'challenge-ai').slice(0,80);
      console.warn('Road challenge AI',error);
      roadMenuState(net.hostPaused);
    }
  }).finally(()=>{if(w.challenge===challenge)challenge.aiLoading=false});
}
function roadChallengeAiControls(p){
  const route=p.challengeRoute,c=p.car;
  if(!route?.length)return {throttle:0,brake:.8,steer:0,handbrake:false};
  const distances=p.challengeRouteDistance;
  let best=Infinity,bestIndex=p.challengeRouteIndex||0,bestT=0;
  for(let i=Math.max(0,bestIndex-1);i<Math.min(route.length-1,bestIndex+12);i++){
    const a=route[i],b=route[i+1],dx=b.x-a.x,dz=b.z-a.z;
    const t=clamp(((c.position.x-a.x)*dx+(c.position.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const distance=(c.position.x-a.x-dx*t)**2+(c.position.z-a.z-dz*t)**2;
    if(distance<best){best=distance;bestIndex=i;bestT=t}
  }
  p.challengeRouteIndex=bestIndex;
  const routeAt=distances[bestIndex]+bestT*(distances[bestIndex+1]-distances[bestIndex]);
  const lookahead=clamp(12+Math.abs(c.speed||0)*.55,14,30),targetAt=routeAt+lookahead;
  let i=bestIndex;
  while(i<route.length-2&&distances[i+1]<targetAt)i++;
  const span=Math.max(.001,distances[i+1]-distances[i]);
  const f=clamp((targetAt-distances[i])/span,0,1),target={
    x:route[i].x+(route[i+1].x-route[i].x)*f,
    z:route[i].z+(route[i+1].z-route[i].z)*f,
  };
  const heading=Math.atan2(target.x-c.position.x,target.z-c.position.z);
  const delta=wrapA(heading-c.yaw),speed=Math.abs(c.speed||0);
  const steer=clamp(delta*1.65,-.82,.82);
  const desired=clamp(31-Math.abs(delta)*17,8,31);
  const throttle=clamp((desired-speed)*.35,0,1);
  const brake=clamp((speed-desired)*.09,0,.7);
  return {throttle,brake,steer,handbrake:false};
}
function roadChallengeTick(w){
  const c=w.challenge,preset=roadChallengePreset(w);
  if(!w.host||!c||c.phase!=='active'||!preset)return;
  const elapsed=Math.min(preset.duration,Math.max(0,w.clock.seconds-c.startedClock));
  if(elapsed-c.lastTick>.45){
    c.lastTick=elapsed;
    netRoomCommand('roadChallenge',{action:'tick',elapsed});
  }
  for(const row of c.participants){
    const p=w.players.find(item=>String(item.id)===String(row.id)||
      row.ai&&item.challengeAi&&item.id===row.wireId);
    if(!p)continue;
    const point=p.car.position,atStart=Math.hypot(point.x-preset.start.x,point.z-preset.start.z)<=preset.startRadius;
    const atFinish=Math.hypot(point.x-preset.finish.x,point.z-preset.finish.z)<=preset.finishRadius;
    if(row.startedAt==null&&!c.sentStart.has(row.id)&&atStart){
      c.sentStart.add(row.id);
      netRoomCommand('roadChallenge',{action:'participant-start',id:row.id});
    }
    if(row.startedAt!=null&&!row.done&&!c.sentFinish.has(row.id)&&atFinish){c.sentFinish.add(row.id);netRoomCommand('roadChallenge',{action:'participant-finish',id:row.id})}
  }
  if(elapsed>=preset.duration&&!c.sentTimeout){c.sentTimeout=true;netRoomCommand('roadChallenge',{action:'finish',reason:'timeout'})}
}
function roadOpeningPose(track,slot,occupied){
  return RallyRuntime.roadPlacement(track,slot.anchor,occupied,CAR_SPECS[slot.type]);
}
function clearRoadWorld(){
  const w=game.roadWorld;
  if(w){
    game.car.root.visible=true;
    if(game.traffic)clearTraffic();
    for(const p of w.players)if(p.car!==game.car)disposeCar(p.car);
    w.forecast?.close();
    w.windows.clear();
    game.roadWorld=null;
    game.roadRegion=game.car.roadBoundary=null;
    game.car.gridSlot=game.car.roadSeat=0;
  }
  net.roadPlan?.windows.clear();
  net.roadPlan=null;
}
async function prepareRoadWorld(message,current){
  clearRoadWorld();
  const windows=NATIONS.nz.createRoadWindows();
  const slots=message.slots.map(s=>({...s,anchor:roadMeeting(s,message.config)}));
  const local=slots.find(s=>s.id===net.id);
  const plan=net.roadPlan={slots,windows,round:message.round};
  const valid=()=>net.roadPlan===plan&&current();
  const {x,z}=local.anchor;
  if(net.role==='host'&&message.config.traffic!=='off'&&!await NATIONS.nz.loadAddrPack('wellington'))
    throw Error('road-addresses');
  if(!valid())return;
  const drivers=net.role==='host'?slots:[local];
  await windows.update(drivers.map(s=>({seat:s.id,...s.anchor})));
  if(!valid())return;
  const occupied=[];
  for(const s of slots){
    if(message.boarding&&s!==local)continue;
    const tr=windows.get(s.id)||windows.get(net.id);
    if(!windows.get(s.id)&&Math.hypot(s.anchor.x-x,s.anchor.z-z)>400)continue;
    s.pose=roadOpeningPose(tr,s,occupied);
    if(!s.pose)throw Error('road-space');
    occupied.push({position:s.pose.point,spec:CAR_SPECS[s.type]});
  }
  const index=await NATIONS.nz.roadDisplay(local.pose.point,valid);
  if(!valid())return;
  game.track.startIndex=index;
  game.car.reset(index,local.pose);
  if(stream){
    const {x,z}=local.pose.point;
    streamBuildNow(stream,x,z,110,cityLocalChunks(x,z,125));
    if(tileHeightAt(x,z)==null)throw Error('road-terrain');
  }
}
function roadLand(p,pose){
  const c=p.car;
  c.reset(pose.index,pose,p.track);
  p.index=pose.index;p.revision=(p.revision+1)&255;
  p.lastPose=pose;p.water=p.tip=0;c.roadBoundary=null;
  p.waiting=false;
  if(p.local)roadDisplayIndex(p);
}
function roadDisplayIndex(p){
  const c=p.car;
  const near=game.track.nearest(c.position.x,c.position.z,p.displayIndex??-1,c.refY);
  c.trackIndex=p.displayIndex=near.index;
}
function roadBindTrack(w,p){
  const track=w.windows.get(p.id);
  if(p.transferTrack&&!roadWindowCovers(track,p.car.position))return;
  p.transferTrack=null;
  if(track===p.track||!track)return;
  p.track=track;
  p.boundary=RallyRuntime.createRoadBoundary(track,w.outline);
  const c=p.car;
  p.index=track.nearest(c.position.x,c.position.z,-1,c.refY).index;
}
function openRoadWorld(message){
  const plan=net.roadPlan;
  if(plan?.round!==message.round)throw Error('Missing road plan');
  const w=game.roadWorld={
    room:message.seed,host:net.role==='host',mapVersion:message.room.build,windows:plan.windows,
    outline:NZ_INDEX.find(r=>r.id==='wellington').outline,
    clock:RallyRuntime.createWorldClock({round:message.round,environmentVersion:message.version}),
    predict:RallyRuntime.createWorldClock({round:message.round}),lastTick:-1,
    continuity:RallyRuntime.roadContinuity(),sentInputs:new Map(),players:[],motionAcc:0,layered:true,arrivals:new Map(),observing:!!message.boarding,
  };
  net.roadPlan=null;
  for(const s of plan.slots){
    const p=addRoadDriver(w,s);
    const {car,local}=p;
    if(w.host||local){
      roadBindTrack(w,p);
      roadLand(p,s.pose);
    }else car.root.visible=false;
  }
  game.roadRegion=RallyRuntime.createRoadBoundary(game.track,w.outline);
  net.fleetReady=true;
  net.sendT=net.inT=0;
  w.climate=RallyRuntime.roadClimate(net.environment,message.config);
  if(w.host)roadHostWeather(w);
  updateRoadClimate(w);
  startRoadTraffic(w,message);
  if(w.host){sendRoadDrivers(w);publishRoadTraffic(w,true)}
  if(net.challenge?.round===message.round)roadChallengeApply(w,net.challenge);
  if(w.observing){
    w.me.revision=0;
    w.me.car.root.visible=false;
    w.players=w.players.filter(p=>!p.local);
  }
}
function sendRoadDrivers(w){
  if(net.ws?.readyState!==1||net.ws.bufferedAmount>65536)return;
  net.ws.send(RallyRuntime.roadDriversFrame(w.clock,w.players));
}
function receiveRoadFrame(data){
  if(net.boarding)return bufferRoadBoarding(data);
  const w=game.roadWorld;
  if(!w||w.host||!net.fleetReady||net.state!=='racing')return;
  if(data.byteLength>1&&new Uint8Array(data)[1]!==3)return receiveRoadTraffic(w,data);
  const frame=RallyRuntime.readRoadDrivers(data,w.clock.round,w.lastTick);
  if(!frame)return;
  w.lastRoster=frame;
  w.lastTick=frame.tick;
  w.receivedAt=performance.now();
  w.continuity.motion(frame.tick,w.receivedAt);
  w.clock.accept({...frame,environmentVersion:w.clock.environmentVersion});
  game.race.signalTime=w.clock.seconds+(w.signalOffset||0);
  game.race.worldTick=w.clock.tick;
  updateRoadClimate(w);
  retireRoadDrivers(w,frame.players);
  if(w.observing)confirmRoadSeat(w,frame);
  for(const row of frame.players){
    const p=w.players.find(p=>p.id===row.id)||roadReplicaDriver(w,row.id);
    if(!p)continue;
    if(p.local){
      if(p.transferring){p.destination=row;continue}
      if(p.revision!==row.revision){
        if(!roadWindowCovers(p.track,row)){
          receiveRoadTransfer(w,p,row);
          continue;
        }
        const i=p.track.nearest(row.x,row.z,-1,row.y).index;
        roadLand(p,{index:i,point:row,yaw:row.yaw});
        p.revision=row.revision;
      }
      const sent=w.sentInputs.get(row.seq);
      if(sent!=null&&p.ack!==row.seq){
        // The acknowledged pedal packet travelled both ways. Measure
        // elapsed prediction steps so throttled tabs can't inflate lead.
        const lead=clamp((w.predict.tick-sent)/120,0,.15);
        w.transit=lerp(w.transit??lead,lead,.25);
        w.sentInputs.delete(row.seq);
      }
      p.correction={...row,age:0};
      p.ack=row.seq;
      continue;
    }
    if(p.revision!==row.revision)p.samples.length=0;
    p.revision=row.revision;
    p.samples.push({...row,tick:frame.tick});
    if(p.samples.length>8)p.samples.shift();
  }
}
function roadInterpolate(w,p){
  const samples=p.samples;
  if(!samples.length)return;
  const time=w.lastTick-6+Math.min(6,(performance.now()-w.receivedAt)*.06);
  while(samples.length>2&&samples[1].tick<=time)samples.shift();
  const [a,b=a]=samples,f=clamp((time-a.tick)/Math.max(1,b.tick-a.tick),0,1);
  const c=p.car;
  c.position.set(lerp(a.x,b.x,f),lerp(a.y,b.y,f),lerp(a.z,b.z,f));
  c.yaw=a.yaw+wrapA(b.yaw-a.yaw)*f;
  for(const k of ['pitch','roll','speed','steerAngle'])c[k]=lerp(a[k],b[k],f);
  p.controls.brake=b.brake;
}
function roadOccupied(w,p){
  return w.players.filter(o=>o!==p).map(o=>o.car).concat(game.traffic?.cars||[]);
}
function roadReset(w,p){
  const c=p.car,r=p.track.roads[p.track.samples[p.index].road];
  const pose=RallyRuntime.roadPlacement(p.track,{...c.position,way:r.id},roadOccupied(w,p),c.spec);
  if(!pose){p.waiting=true;return}
  roadLand(p,pose);
  if(p.local)game.race.message(t('race.resetRoam'),1.8);
}
function roadControls(w,p){
  if(p.pending||p.transferring||w.arrivals.has(p.id))return RallyRuntime.roadInput(p,null,0);
  if(p.challengeAi)return {controls:game.race.state==='paused'
    ?{throttle:0,brake:.9,steer:0,handbrake:false}:roadChallengeAiControls(p),reset:false};
  if(!p.local)return RallyRuntime.roadInput(p,net.ctlIn.get(p.id),performance.now());
  p.assists=netPhys();
  const reset=p.lastReset!==net.resetSeq;
  p.lastReset=net.resetSeq;
  p.seq=(p.seq+1)&65535;
  const controls=game.race.state==='paused'?RallyRuntime.roadInput(p,null,0).controls:
    {...game.input.state,motoAid:settings.motoAid===true};
  return {controls,reset};
}
function roadPhysics(w,clock,dt){
  if(w.host)updateRoadClimate(w);
  if(w.host&&w.arrivals.size)placeRoadArrivals(w);
  const active=w.host?w.players:[w.me];
  const motions=[];
  for(const p of active){
    roadBindTrack(w,p);
    const c=p.car,tr=p.track;
    const {controls,reset}=roadControls(w,p);
    if(w.host&&(reset||p.water>.6||p.tip>2.5||p.waiting&&clock.tick%30===0))roadReset(w,p);
    c.trackIndex=p.index;
    const ready=point=>{
      const {x,z,reach}=tr.physicsWindow;
      return Math.max(Math.abs(point.x-x),Math.abs(point.z-z))<reach+360;
    };
    const plan=p.boundary.inspect(c,{ready,free:pose=>RallyRuntime.roadSpace(pose.point,roadOccupied(w,p),c.spec.bodyLength)});
    if(p.local&&plan.state!==c.roadBoundary?.state&&['warn','brake','return','waiting'].includes(plan.state))
      game.race.message(t('race.region.'+plan.state,{road:plan.turnaround?.name||''}),4);
    c.roadBoundary=plan;
    if(plan.state==='return'&&w.host){
      roadLand(p,plan.pose);
      if(p.local)nav.active=false;
      c.trackIndex=p.index;
    }
    p.controls=p.waiting?RallyRuntime.roadInput(p,null,0).controls:controls;
    motions.push(RallyRuntime.roadMotion(p,p.controls,dt,game.simulation,net.environment,Math.min(1,game.stageDef.power)));
  }
  if(w.host)roadChallengeTick(w);
  if(w.host){
    w.me.crossing=demo.on&&nav.active?nav.pilot?.crossing:null;
    advanceRoadTraffic(w,dt);
  }
  stepFleet(w,motions,dt);
  w.trafficStep=null;
  for(const p of active){
    const c=p.car,tr=p.track;
    recoverVehicleNaN(c);
    const near=tr.nearest(c.position.x,c.position.z,p.index,c.refY);
    c.trackIndex=p.index=near.index;
    c.surface=tr.surface(near.index,near.distance);c.distance=near.distance;
    c.offroad=c.surface==='grass';
    c.refY=Math.max(c.position.y,c.refY-8*dt);
    c.ax=c.loadAx;c.ay=c.loadAy;
    c.slip=Math.abs(c.lateral)+c.wheelspin*2.4;
    c.topSpeed=Math.max(c.topSpeed,Math.abs(c.speed));
    p.roadLayer=tr.roads[tr.samples[p.index].road].structure;
    p.water=tr.land&&cityCarInWater(c,tr)?p.water+dt:0;
    p.tip=vehicleTipped(c.rb)&&Math.abs(c.speed)<4?p.tip+dt:0;
    if(p.local)game.race.trip+=Math.abs(c.speed)*dt;
  }
  roadDisplayIndex(w.me);
  if(w.host){
    game.race.signalTime=clock.seconds+(w.signalOffset||0);
    game.race.worldTick=clock.tick;
    if(clock.tick%3===0)sendRoadDrivers(w);
    if(clock.tick%5===0||w.pendingEvents.length||w.sendBase)publishRoadTraffic(w,w.sendBase);
    trafficReplaySnapshot();
  }
  if(clock.tick%15===0)updateRoadWindows(w);
}
function stepRoadWorld(w,dt){
  if(!net.fleetReady||w.clock.paused||w.promoting)return true;
  if(!w.host&&!w.observing&&roadWaiting(w))return true;
  if(w.host)retireRoadDrivers(w);
  const observing=w.observing||w.me.transferring&&!w.host;
  if(!observing&&demo.on&&game.race.state!=='paused')demoDrive(dt);
  if(!w.host){
    if(!observing)net.inT-=dt;
    if(!observing&&net.inT<=0){net.inT=1/30;netSendInput(game.input.state,game.race.state==='paused')}
    if(w.lastTick<0)return true;
  }
  if(!observing)(w.host?w.clock:w.predict).advance(dt,(clock,step)=>roadPhysics(w,clock,step));
  if(!w.host&&!observing&&w.me.correction){
    const p=w.me.correction;
    if(p.age<.25){
      const dist=p.speed*Math.min(.18,p.age+dt+(w.transit||0));
      const x=p.x+Math.sin(p.yaw)*dist,z=p.z+Math.cos(p.yaw)*dist;
      netCorrect(x,z,p.yaw,p.speed,dt,p.y);
      RallyRuntime.settleRoadPosition(w.me.car,x,z,dt);
    }
    p.age+=dt;
  }
  if(!w.host)sampleRoadTraffic(w);
  const me=game.car.position;
  for(const p of w.players)if(!p.local){
    if(!w.host)roadInterpolate(w,p);
    const q=p.car.position;
    p.car.root.visible=(w.host||p.samples.length>0)&&Math.hypot(q.x-me.x,q.z-me.z)<1200;
    if(p.car.root.visible)p.car.updateVisual(dt,p.controls);
  }
  if(game.roadRegion?.track!==game.track)game.roadRegion=RallyRuntime.createRoadBoundary(game.track,w.outline);
  const n=NATIONS.nz;
  n.tickT=(n.tickT||0)+dt;
  if(n.tickT>1){n.tickT=0;n.tick()}
  if(game.race.state!=='paused')navUpdate(dt);
  return true;
}
