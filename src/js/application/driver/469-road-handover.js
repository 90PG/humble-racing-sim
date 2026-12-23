// The relay elects one host and one standby. Only the standby receives the
// transient world state. Ordinary guest snapshots remain range-filtered.
function roadHostWeather(w){
  w.forecast=RallyRuntime.roadWeather({seed:w.room,anchor:net.environment,publish:event=>{
    if(game.roadWorld!==w||!w.host)return;
    if(w.climate.observe(w.clock.tick,event))w.sendBase=true;
  }});
}
function roadSaveStandby(w,leaving=false){
  const {handover,standbyId:to,hostTerm}=net.roomV2||{};
  // A receipt is valid only for this connection and this standby. Losing a
  // receipt costs one full frame rather than breaking the next takeover.
  const last=w.pendingStandby;
  if(last&&(last.to!==to||last.socket!==net.ws||last.hostTerm!==hostTerm)){
    w.pendingStandby=null;w.sentStandby=0;
  }
  if(handover!==1||!w.host||w.promoting||!to||net.recovering||net.state!=='racing'||
      net.ws?.readyState!==1||net.ws.bufferedAmount>65536)return;
  const now=performance.now();
  if(!leaving&&(w.saving||w.sentStandby===to&&now-w.savedAt<1000))return;
  const drivers=w.players.filter(p=>!p.departing&&!p.pending).map(p=>({
    id:p.id,revision:p.revision,body:RallyRuntime.saveRoadBody(p.car),
    routeIndex:p.challengeAi?p.challengeRouteIndex:undefined
  }));
  const data={v:1,tick:w.clock.tick,drivers,traffic:game.traffic.saveHandover?.(RallyRuntime.saveRoadBody),
    contacts:[...w.contactAt].slice(-48),events:w.events.slice(-32),
    weather:w.forecast?.save(Date.now()),challengeStart:w.challenge?.startedClock};
  if(!leaving)data.seq=w.standbySeq=(w.standbySeq||0)+1;
  const bytes=RallyRuntime.boundedCheckpoint(data);
  if(!bytes)return;
  const socket=net.ws;
  function send(packet){
    if(game.roadWorld!==w||net.ws!==socket||socket.readyState!==1||socket.bufferedAmount>65536||
      net.roomV2?.hostTerm!==hostTerm||net.roomV2.standbyId!==to||!w.host)return;
    const frame=JSON.stringify({t:leaving?'leave':'hostSave',round:w.clock.round,hostTerm,to,data:packet});
    socket.send(frame);
    w.pendingStandby=leaving?null:{socket,to,hostTerm,data,confirmed:false};
    w.savedAt=performance.now();w.sentStandby=to;w.savedBytes=new TextEncoder().encode(frame).length;
    return true;
  }
  // A closing page cannot wait for compression. The final checkpoint and
  // voluntary leave travel together and invalidate any earlier async encode.
  if(leaving){w.saving=null;return send(data)}
  const base=w.pendingStandby?.confirmed?w.pendingStandby.data:null;
  const saving=w.saving=RallyRuntime.compressCheckpoint(data,bytes,base);
  saving.then(packet=>{
    if(w.saving!==saving)return;
    w.saving=null;
    send(packet);
  });
}
function roadStandbyReceipt(m){
  const w=game.roadWorld,saved=w?.pendingStandby;
  if(!w?.host||!saved||saved.socket!==net.ws||w.clock.round!==m.round||
      saved.hostTerm!==m.hostTerm||saved.to!==m.id||saved.data.seq!==m.seq)return;
  saved.confirmed=true;
}
function roadReceiveStandby(m){
  const w=game.roadWorld,d=m.data,room=net.roomV2;
  if(!w||w.host||w.promoting||room?.standbyId!==net.id||m.to!==net.id||
     m.hostTerm!==room.hostTerm||m.round!==w.clock.round||
     !Number.isSafeInteger(d?.tick)||d.tick<0||d.tick>w.clock.tick+180)return;
  if(w.standby&&w.standby.data.tick>d.tick&&w.standby.hostTerm===m.hostTerm)return;
  if(d.v===2){
    if(w.decoding)return;
    w.decoding=m;
    RallyRuntime.decompressCheckpoint(d).then(data=>{
      if(w.decoding!==m)return;
      w.decoding=null;
      if(data&&game.roadWorld===w)roadReceiveStandby({...m,data});
    });
    return;
  }
  if(d.v!==1||!Array.isArray(d.drivers)||d.drivers.length>4||
     !Array.isArray(d.events)||d.events.length>32||!Array.isArray(d.contacts)||d.contacts.length>48)return;
  if(!RallyRuntime.restoreCheckpointPaths(d,w.standby?.data))return;
  // An uncompressed final save supersedes an in-flight decompression.
  w.decoding=null;
  w.standby=m;
  if(Number.isSafeInteger(d.seq)&&d.seq>0)netSend({t:'hostSaved',round:m.round,hostTerm:m.hostTerm,seq:d.seq});
}
function roadHostChanged(m){
  const room=net.roomV2;
  if(room?.handover!==1||!room.hostId||m.hostId!==room.hostId||net.hostId===m.hostId)return;
  const me=m.hostId===net.id;
  net.hostId=m.hostId;
  net.role=me?'host':'guest';
  net.state=m.state;
  net.hostAway=false;
  net.ctlIn.clear();net.buf.clear();
  const w=game.roadWorld;
  const notice=me?t('net.youAreHost'):t('net.newHost',{name:net.members.find(p=>p.host)?.name||''});
  if(w&&m.state==='racing'){
    if(typeof m.paused==='boolean')netSetHostPaused(m.paused);
    if(me){
      const snapshot=w.standby?.hostTerm===room.hostTerm-1&&
        w.clock.tick-w.standby.data.tick<=180?w.standby.data:null;
      w.standby=null;
      w.promoting=true;
      game.input?.release?.();
      game.race.message(t('net.hostChanging'),5);
      promoteRoadHost(w,snapshot,room.hostTerm).catch(error=>{
        if(game.roadWorld!==w)return;
        console.warn('Road handover',error);
        netSend({t:'leave'});
        netLost(t('net.hostChangeFailed'));
      });
    }else{
      w.standby=null;
      roadBreak(w);
      w.reader=RallyRuntime.roadReader(w.clock.round,{validType:type=>Object.hasOwn(CAR_SPECS,type)});
      w.confirmedBase=0;
      netRoomCommand('roadBase');
      game.race.message(notice,4);
    }
  }else if(net.boarding){
    const b=net.boarding;
    b.reader=RallyRuntime.roadReader(b.message.round,{validType:type=>Object.hasOwn(CAR_SPECS,type)});
    b.reader.history=1;b.tick=-1;b.frame=null;
    netRoomCommand('roadBase',{round:b.message.round});
  }else net.status=notice;
  renderNetPanel();
}
async function promoteRoadHost(w,snapshot,term){
  const current=()=>game.roadWorld===w&&net.role==='host'&&net.roomV2?.hostTerm===term;
  const latest=w.lastRoster?.players||[];
  const members=net.members.filter(m=>m.loaded);
  const ai=net.challenge?.phase==='active'&&net.challenge.participants.find(row=>row.ai);
  const present=id=>members.some(m=>m.id===id)||ai?.wireId===id;
  for(const p of [...w.players]){
    if(present(p.id))continue;
    if(!p.local)disposeCar(p.car);
    w.players.splice(w.players.indexOf(p),1);
  }
  if(!w.players.includes(w.me))w.players.push(w.me);
  w.observing=false;
  for(const member of members)if(!w.players.some(p=>p.id===member.id))roadReplicaDriver(w,member.id);
  const positions=w.players.map(p=>{
    const row=latest.find(r=>r.id===p.id);
    const point=row||p.car.position;
    p.transferring=p.destination=p.correction=null;
    return {seat:p.id,x:point.x,z:point.z};
  });
  // An admitted replica may not have loaded the other drivers' roads yet.
  // Freeze time until the promoted host can stand on every physical lane.
  for(let attempt=0;attempt<3;attempt++){
    await w.windows.update(positions);
    if(!current())return;
    if(positions.every(pos=>roadWindowCovers(w.windows.get(pos.seat),pos)))break;
    if(attempt===2)throw Error('Missing takeover road');
  }
  w.clock.tick=Math.max(w.clock.tick,w.lastTick,snapshot?.tick||0);
  for(const p of w.players){
    p.transferTrack=p.track=null;
    roadBindTrack(w,p);
    const row=latest.find(r=>r.id===p.id);
    if(row){
      const index=p.track.nearest(row.x,row.z,-1,row.y).index;
      roadLand(p,{index,point:row,yaw:row.yaw});
      p.revision=row.revision;
      p.seq=row.seq;p.lastReset=row.reset;
      const saved=snapshot?.drivers.find(d=>d?.id===p.id&&d.revision===p.revision);
      const body=saved?.body;
      const car=p.car;
      if(!body||!RallyRuntime.restoreRoadBody(car,body,game.simulation)){
        car.speed=row.speed;
        car.wheelOmega?.fill(row.speed/car.spec.wheelR);
        const rb=game.simulation.ensureRb(car);
        rb.v[0]=row.speed*Math.sin(row.yaw);rb.v[2]=row.speed*Math.cos(row.yaw);
      }else if(w.lastRoster.tick>snapshot.tick)RallyRuntime.reconcileRoadMotion(car,row);
      car.velocity.set(...car.rb.v);
      if(p.challengeAi){
        const preset=roadChallengePreset(w);
        const route=await NATIONS.nz.challengeRoute(preset.start,preset.finish,current);
        if(!current())return;
        roadChallengeRoute(p,route,saved?.routeIndex);
      }
    }
    p.pending=p.departing=false;p.samples.length=0;
    p.car.root.visible=true;
  }
  w.host=true;
  w.me.lastReset=net.resetSeq;
  w.sentInputs.clear();w.transit=null;w.stalled=false;w.arrivals.clear();
  const events=w.events,oldOffset=w.signalOffset;
  clearTraffic();
  startRoadTraffic(w,net.pl);
  w.signalOffset=oldOffset;
  w.events=events;
  if(snapshot){
    for(const event of snapshot.events.slice(-32))if(event?.eventId&&!w.events.some(e=>e.eventId===event.eventId))
      w.events.push(event);
    for(const pair of snapshot.contacts)if(Array.isArray(pair)&&typeof pair[0]==='string'&&
      Number.isSafeInteger(pair[1])&&pair[1]<=w.clock.tick)w.contactAt.set(...pair);
    w.adopted=game.traffic.restoreHandover?.(snapshot.traffic,w.clock.seconds+w.signalOffset,game.simulation,RallyRuntime.restoreRoadBody);
  }
  roadHostWeather(w);
  w.forecast.restore(snapshot?.weather,w.clock.tick,Date.now());
  updateRoadClimate(w);
  if(net.challenge){
    roadChallengeApply(w,net.challenge);
    const start=w.clock.seconds-net.challenge.elapsed;
    w.challenge.startedClock=Number.isFinite(snapshot?.challengeStart)&&
      Math.abs(snapshot.challengeStart-start)<1?Math.min(snapshot.challengeStart,start):start;
  }
  w.promoting=false;
  game.race.message(t('net.youAreHost'),4);
  roadMenuState(net.hostPaused);
  roadResync(w);
}
