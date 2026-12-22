// A reserved seat owns no physical car until the owner confirms it. While
// assets load, apply dictionary changes immediately and keep one pose per ID.
function beginRoadBoarding(m){
  const message={...m.start,boarding:true};
  const reader=RallyRuntime.roadReader(message.round,{validType:type=>Object.hasOwn(CAR_SPECS,type)});
  reader.history=1;
  net.boarding={message,reader,paused:m.paused,tick:-1,ready:false};
  net.status=t('net.loading');
  netPrepare(message);
  tryRoadBoarding();
}
function bufferRoadBoarding(data){
  const b=net.boarding;
  if(data.byteLength<2)return;
  if(new Uint8Array(data)[1]===3){
    const frame=RallyRuntime.readRoadDrivers(data,b.message.round,b.tick);
    if(frame){b.tick=frame.tick;b.frame=data}
  }else b.reader.accept(data);
  tryRoadBoarding();
}
function tryRoadBoarding(){
  const b=net.boarding;
  if(!b||net.recovering)return;
  if(b.reader.needsBase||!b.frame||b.tick+3<b.reader.tick){
    if(performance.now()>=(b.requestAt||0)){
      b.requestAt=performance.now()+750;
      netRoomCommand('roadBase',{round:b.message.round});
      setTimeout(()=>{if(net.boarding===b)tryRoadBoarding()},800);
    }
    return;
  }
  if(!b.ready)return;
  net.boarding=null;net.status='';
  netMsg({...b.message,version:net.version,config:net.config});
  const w=game.roadWorld;
  b.reader.history=8;
  w.reader=b.reader;
  w.climate.restore(b.reader.environment?.climate);
  receiveRoadFrame(b.frame);
  sampleRoadTraffic(w);
  netSetHostPaused(!!b.paused);
  game.race.message(t(b.paused?'net.hostPaused':'net.observing'),6);
}
function roadResync(w,id){
  sendRoadDrivers(w);
  publishRoadTraffic(w,true,id);
}
function confirmRoadSeat(w,frame){
  if(w.reader.needsBase)return;
  const member=net.members.find(m=>m.id===net.id);
  if(member?.loaded&&frame.players.some(row=>row.id===net.id)){
    w.observing=false;
    w.players.push(w.me);
    w.me.car.root.visible=true;
    game.race.message(t('net.driveReady'),2);
    return;
  }
  if(!member?.loaded&&(w.confirmedBase!==w.reader.base||frame.tick-w.confirmedTick>120)){
    w.confirmedBase=w.reader.base;
    w.confirmedTick=frame.tick;
    netRoomCommand('roadReady',{tick:frame.tick,base:w.reader.base});
  }
}
function addRoadDriver(w,s){
  const local=s.id===net.id;
  // NPC（挑战 AI）优先原厂色；联机真人保持自己选的涂装序号。
  const car=local?game.car:rivalEntry(s.type,s.ai?rivalColorOf(s.paint,s.type):rivalColorOf(s.paint),s.name).car;
  const p={id:s.id,seat:s.id,local,car,s,seq:0,revision:0,lastReset:0,controls:{},
    assists:{manual:s.manual,esc:s.esc,tc:s.tc,abs:s.abs},samples:[]};
  w.players.push(p);
  if(local)w.me=p;
  car.roadSeat=car.gridSlot=s.id;
  return p;
}
function roadReplicaDriver(w,id){
  if(id===net.id)return;
  const m=net.members.find(p=>p.id===id);
  if(m?.loaded&&CAR_SPECS[m.car])return addRoadDriver(w,{...m,type:m.car});
  const ai=net.challenge?.participants?.find(p=>p.ai&&p.wireId===id);
  const preset=RallyRuntime.ROAD_CHALLENGES?.[net.challenge?.id];
  if(net.challenge?.phase==='active'&&ai&&preset&&CAR_SPECS[preset.aiType]){
    const driver=addRoadDriver(w,{id,type:preset.aiType,name:'Harbour AI',paint:7,ai:true});
    driver.ai=true;driver.challengeAi=true;
    return driver;
  }
}
function roadMemberUpdate(w){
  for(const [id] of w.arrivals)if(!net.members.some(m=>m.id===id&&!m.away))w.arrivals.delete(id);
  for(const p of [...w.players]){
    const member=net.members.find(m=>m.id===p.id);
    if(p.challengeAi)continue;
    if(member?.loaded){p.pending=false;continue}
    if(p.local||member&&!member.away)continue;
    net.ctlIn.delete(p.id);
    // A member can leave while still rolling. Keep the braking car visible
    // on replicas until it disappears from a complete authoritative frame.
    if(!p.pending&&!member&&(!w.host||Math.abs(p.car.speed)>.25)){
      p.departing=true;
      continue;
    }
    disposeCar(p.car);
    w.players.splice(w.players.indexOf(p),1);
  }
}
function updateRoadWindows(w){
  const active=w.host?w.players:[w.me];
  const requests=active.map(({id,car:c})=>({seat:id,x:c.position.x,z:c.position.z,vx:c.velocity.x,vz:c.velocity.z}));
  for(const {seat,anchor} of w.arrivals.values())requests.push({seat,x:anchor.x,z:anchor.z});
  return w.windows.update(requests).catch(e=>{if(game.roadWorld===w)console.warn('Road window',e)});
}
function roadWindowCovers(track,point){
  const a=track?.physicsWindow;
  return a&&Math.max(Math.abs(point.x-a.x),Math.abs(point.z-a.z))<a.reach-100;
}
function queueRoadArrival(w,m){
  const member=net.members.find(p=>p.id===m.id);
  const p=w.players.find(p=>p.id===m.id);
  if(!member||member.away||!CAR_SPECS[member.car]||!!p!==(m.t==='roadMeet'))return;
  if(!p&&(m.base!==w.streams.base(m.id)||m.tick>w.clock.tick||w.clock.tick-m.tick>120)){
    roadResync(w,m.id);
    return;
  }
  const anchor=RallyRuntime.ROAD_MEETINGS[net.config.meeting];
  const seat=p?-m.id:m.id;
  const previous=w.arrivals.get(m.id);
  w.arrivals.set(m.id,{...previous,seat,anchor,member,p,base:m.base,next:0});
  updateRoadWindows(w);
}
function placeRoadArrivals(w){
  let moved=false;
  for(const [id,request] of w.arrivals){
    const {seat,anchor,member,p}=request;
    if(w.clock.tick<request.next)continue;
    // The relay can already have reassigned a free seat. Only the host
    // knows when the outgoing body has come to rest.
    if(!p&&(w.players.length>=net.roomV2.capacity||request.base!==w.streams.base(id)))continue;
    const track=w.windows.get(seat);
    if(!roadWindowCovers(track,anchor))continue;
    const pose=RallyRuntime.roadPlacement(track,anchor,roadOccupied(w,p),CAR_SPECS[member.car]);
    if(!pose){
      request.next=w.clock.tick+30;
      if(p?.local)game.race.message(t('net.observing'),2);
      continue;
    }
    w.arrivals.delete(id);
    const driver=p||addRoadDriver(w,{...member,type:member.car,pose});
    driver.track=track;
    driver.transferTrack=track;
    driver.boundary=RallyRuntime.createRoadBoundary(track,w.outline);
    roadLand(driver,pose);
    if(driver.local){
      nav.active=false;
      displayRoadTransfer(w,driver,pose.point);
    }
    if(!p){
      driver.pending=true;
      netRoomCommand('roadAdmit',{id});
    }
    moved=true;
  }
  if(moved)updateRoadWindows(w);
}
async function displayRoadTransfer(w,p,point){
  const current=()=>game.roadWorld===w&&p.transferring===point;
  p.transferring=point;
  try{
    await NATIONS.nz.roadDisplay(point,current);
    if(!current())return;
    if(stream)streamBuildNow(stream,point.x,point.z,110,cityLocalChunks(point.x,point.z,125));
    roadDisplayIndex(p);
    cameraSnap=true;
  }catch(e){
    if(current())console.warn('Road display',e);
  }finally{if(current())p.transferring=null}
}
async function receiveRoadTransfer(w,p,row){
  p.transferring=p.destination=row;
  p.correction=null;
  const ok=await w.windows.update([{seat:p.id,x:row.x,z:row.z}]).catch(()=>false);
  if(game.roadWorld!==w||p.transferring!==row)return;
  if(!ok){p.transferring=null;return}
  roadBindTrack(w,p);
  const q=p.destination;
  if(!roadWindowCovers(p.track,q)){p.transferring=null;return}
  const index=p.track.nearest(q.x,q.z,-1,q.y).index;
  roadLand(p,{index,point:q,yaw:q.yaw});
  p.revision=q.revision;
  nav.active=false;
  await displayRoadTransfer(w,p,q);
}

function retireRoadDrivers(w,roster){
  for(const p of [...w.players]){
    if(!p.departing||(w.host?Math.abs(p.car.speed)>.25:roster.some(r=>r.id===p.id)))continue;
    disposeCar(p.car);
    w.players.splice(w.players.indexOf(p),1);
  }
}
function roadBreak(w){
  game.input?.release?.();
  net.ctlIn.clear();
  w.me.correction=null;
  w.sentInputs.clear();
  w.transit=null;
  for(const p of w.players)p.samples.length=0;
  if(w.host)return;
  w.continuity.break();
  w.reader.needsBase=true;
  w.requestAt=0;
}
function roadWaiting(w){
  const now=performance.now();
  if(!w.continuity.blocked(now)){
    if(w.stalled){w.stalled=false;game.race.message(t('net.hostBack'),2)}
    return false;
  }
  if(!w.stalled){
    w.stalled=true;
    game.input?.release?.();
    w.me.correction=null;
    for(const p of w.players)p.samples.length=0;
    game.race.message(t('net.stalled'),8);
    netSendInput({brake:1},true);
  }
  if(now>=(w.requestAt||0)){
    netRoomCommand('roadBase');
    w.requestAt=now+750;
  }
  return true;
}
