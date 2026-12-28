function trafficReplaySnapshot(reason,events){
  const recorder=game.worldReplay;
  if(!recorder?.enabled)return;
  const world=game.roadWorld,clock=world?.clock;
  const tick=clock?.tick??game.race?.worldTick??game.worldReplayTick;
  if(!reason&&tick%60!==0)return;
  const flow=game.traffic,car=game.car,track=game.track;
  const list=world?.entities??(world?.reader?world.reader.sample():world?flow?.cars:flow?.population)??[];
  const entities=list.map(entity=>({
    id:entity.id,generation:entity.generation??0,tripId:entity.tripId??entity.id,
    x:entity.x,y:entity.y,z:entity.z,yaw:entity.yaw,speed:entity.speed,
    road:entity.edge?.road?.id??entity.road,roadLayer:entity.edge?.road?.structure??entity.roadLayer??null,
  }));
  const players=(world?.players||[{id:'local',car}]).map(row=>{
    const vehicle=row.car||row,p=vehicle.position||vehicle;
    const tr=row.track||track;
    return {id:row.id,x:p.x,y:p.y,z:p.z,yaw:vehicle.yaw,speed:vehicle.speed,
      roadLayer:row.roadLayer??tr.roads[tr.samples[vehicle.trackIndex]?.road]?.structure??null};
  });
  recorder.record({room:world?.room??game.worldReplayRoom,round:clock?.round??game.worldReplayRound,tick,
    role:net.on?net.role:'solo',mapVersion:world?.mapVersion??game.worldReplayMapVersion,
    environmentVersion:clock?.environmentVersion??game.roomEnvironment?.version??1,
    roadLayer:players.find(p=>p.id===0)?.roadLayer??players[0]?.roadLayer??null,
    players,entities,
    ...(events?{events}: {})},reason);
}
function trafficAvailable(){
  const track=game.track;
  return !!(track?.roam&&track.nation==='nz'&&track.streets?.traffic&&!game.stageDef?.circuitTrack&&!net.on);
}
function clearTraffic(){
  const events=game.worldReplay?.enabled?game.traffic?.population.map(entity=>({
    type:'remove',id:entity.id,reason:'world-clear',
  })):null;
  game.traffic?.tripFeed?.close();
  game.traffic?.view?.dispose();
  game.traffic?.dispose?.();
  game.traffic=null;
  if(events)trafficReplaySnapshot('world-clear',events);
}
function trafficAddresses(nation){
  const pending=[];
  const busLineEnds=new Set((RallyRuntime.BUS_LINES||[]).flatMap(l=>l.ends));
  // 巴士端点优先播种：地址包每行自带街道地址质心（末两位），线路端点街道
  // 不必等点流走到那一行——包一加载就注册，时刻表立刻可以激活。
  const busSeeds=[];
  function seedBusTermini(pack){
    for(const entry of pack.streets||[]){
      if(!busLineEnds.has(entry[0]))continue;
      busSeeds.push({x:entry[entry.length-2],z:entry[entry.length-1],street:entry[0]});
    }
  }
  let row=0,points=[],index=0,street,pass=0;
  // 地址点只认离它 30 m 内已加载的路网样点：上一窗口登记的站，到新窗口就是
  // 无效的采样号。窗口重建后从头再遍历一遍地址包（与房主的地址目录 rewind 同义），
  // 否则一次性消费完的地址流让重建后的图永远没有发车站。
  function load(){
    const token=++pass;
    pending.length=busSeeds.length=0;row=0;points=[];index=0;
    for(const id of nation.resident){
      const cached=nation.addrPacks.get(id);
      if(cached){seedBusTermini(cached);pending.push(cached)}
      else nation.loadAddrPack(id).then(pack=>{
        if(token!==pass||!pack||pending.includes(pack))return;
        seedBusTermini(pack);pending.push(pack);
      });
    }
  }
  load();
  const consume=(budget,add)=>{
    // 未加载的公交终点每帧只重试一次，至少留一半预算给普通地址。
    // 同帧把失败项重新吃掉会让整张图只剩下少数公交终点能发车。
    const batch=busSeeds.splice(0,Math.min(busSeeds.length,budget>>1));
    for(const seed of batch)if(add(seed)!==true)busSeeds.push(seed);
    budget-=batch.length;
    while(budget-->0){
      if(!pending.length)return;
      if(index>=points.length){
        const pack=pending[0];
        if(row>=pack.streets.length){pending.shift();row=0;continue}
        // Interleave distant streets while the address index warms up.
        const entry=pack.streets[row%2?pack.streets.length-1-(row>>1):row>>1];
        row++;
        street=entry[0];
        points=nationReadAddrStreet(pack,entry);
        index=0;
        continue;
      }
      const {x,z}=points[index++];
      add({x,z,street});
    }
  };
  consume.rewind=load;
  return consume;
}
function trafficView(ground=contactHeight){
  const view=RallyRuntime.trafficMeshes({T,scene:game.scene,models:game.car.models,shapes:CAR_SHAPES,
    shadow:contactShadow(),ground,compact:isPhone,capacity:RallyRuntime.trafficCapacity,
    regions:typeof NZ_INDEX!=='undefined'?NZ_INDEX:[]});
  game.post?.prepare?.(view.meshes);
  return view;
}
function roomAddressFeed(nation,round,current){
  const catalogue=RallyRuntime.roomAddresses(round);
  const ends=new Set(RallyRuntime.BUS_LINES.flatMap(l=>l.ends));
  // Read each street once, in bounded slices. A stale download must never
  // repopulate the new room, even if it has the same map or room code.
  let pack,row=0;
  const loaded=nation.loadAddrPack('wellington').then(value=>{
    if(!value||!current())return;
    pack=value;
    const seeds=[];
    for(const entry of pack.streets){
      if(ends.has(entry[0]))seeds.push({x:entry.at(-2),z:entry.at(-1),street:entry[0],terminus:true});
    }
    catalogue.register(round,'wellington',seeds);
  });
  function consume(budget,add){
    if(!current())return;
    if(pack){
      let remaining=budget;
      while(remaining>0&&row<pack.streets.length){
        const n=pack.streets.length;
        const entry=pack.streets[row%2?n-1-(row>>1):row>>1];
        row++;
        const rows=nationReadAddrStreet(pack,entry);
        catalogue.register(round,'wellington',rows.map(p=>({...p,street:entry[0]})));
        remaining-=rows.length+1;
      }
    }
    catalogue.consume(budget,add);
  }
  consume.rewind=catalogue.consume.rewind;
  consume.loaded=loaded;
  return consume;
}
function roomTraffic({role,round,seed,resident=false,windows,nation=NATIONS.nz,current=()=>true,onEvent}){
  if(role==='replica')return RallyRuntime.trafficReplica(round);
  let live=true,tracks=windows.values();
  const read=roomAddressFeed(nation,round,()=>live&&current());
  const flow=RallyRuntime.createTraffic({role:'host',round,resident,track:RallyRuntime.trafficGraph(tracks),
    random:mulberry32(seed>>>0),massOf:type=>SPEC_BASE[type].mass,lanePath:roamLanePath,
    ready:(x,z)=>tracks.some(({physicsWindow:p})=>Math.max(Math.abs(x-p.x),Math.abs(z-p.z))<=p.reach),
    nearby:(x,z,r,out,track)=>track.samplesNear(x,z,r,out),addresses:read,onEvent});
  flow.addressesLoaded=read.loaded;
  flow.bindWindows=()=>{
    const next=windows.values();
    if(next.length===tracks.length&&next.every(t=>tracks.includes(t)))return false;
    tracks=next;
    flow.rebind(RallyRuntime.trafficGraph(tracks));
    return true;
  };
  flow.dispose=()=>{live=false;tracks=[]};
  return flow;
}
// Live solo traffic follows the NZ civil calendar even with a fixed sun.
// Only Wellington has a trip dataset. Outside it use the normal local generator.
function soloTripRegion(flow){
  if(!globalThis.NZ_TRIPS||settings.traffic!=='live'||typeof NZ_INDEX==='undefined')return null;
  const {x,z}=game.car.position;
  const recent=flow?.tripRegion;
  if(recent&&Math.max(Math.abs(x-recent.x),Math.abs(z-recent.z))<75)return recent;
  const region=NZ_INDEX.find(row=>row.id==='wellington');
  return {x,z,inside:!!region?.outline&&RallyRuntime.regionDistance(region.outline,x,z)===0};
}
function checkTripStartup(flow){
  const stats=flow.tripFeed?.stats;
  if(!stats||stats.accepted||stats.failed<3||!flow.fallbackToAddresses())return;
  flow.tripFeed.close();
  flow.tripFailure=stats.error;
  flow.tripFeed=null;
  game.race.message(t('view.trafficFallback'),4);
}
function updateTraffic(dt){
  if(dt<=0)return;
  if(params.get('npcDebug')==='1'&&!globalThis.__npcHook){
    globalThis.__npcHook=true;
    const orig=console.warn;
    console.warn=(...a)=>{(globalThis.__warns??=[]).push(a.map(String).join(' ').slice(0,240));orig.apply(console,a)};
  }
  if(globalThis.__npcHook)globalThis.__npc={
    avail:trafficAvailable(),
    streets:!!game.track?.streets,
    trafficFlag:!!game.track?.streets?.traffic,
    flow:!!game.traffic,
    pop:game.traffic?.population?.length??-1,
    cars:game.traffic?.cars?.length??-1,
    stops:game.traffic?.lines?game.traffic.lines.map(l=>[l.a.length,l.b.length]).filter(p=>p[0]||p[1]).length:-2,
    mode:settings.traffic};
  if(params.get('worldReplay')==='1'&&!game.worldReplay){
    game.worldReplay=RallyRuntime.createWorldRecorder({enabled:true});
    game.worldReplayRoom='local-'+Math.random().toString(36).slice(2);
    game.worldReplayRound=0;
    game.worldReplayTick=0;
    game.worldReplayMapVersion=JSON.stringify(Object.entries(window.CITY_WEB_PACKS||{})
      .filter(([name])=>name.startsWith('nz-')||name.startsWith('wellington'))
      .sort(([a],[b])=>a.localeCompare(b)));
  }
  if(game.worldReplay?.enabled)
    game.worldReplayTick=game.roadWorld?.clock?.tick??game.race?.worldTick??game.worldReplayTick+1;
  if(game.traffic?.role==='replica'||game.traffic?.role==='host')return;
  if(settings.traffic==='off'||!trafficAvailable()){
    if(game.traffic)clearTraffic();
    return;
  }
  const current=game.traffic,region=soloTripRegion(current),scheduled=!!region?.inside;
  const flip=!!current&&scheduled!==!!current.scheduled;
  if(!current||current.track!==game.track||flip){
    // 窗口重建与行程区翻转都原地续车——这正是玩家看到的"所有 NPC 突然消失再刷新"。
    // 同区内重绑路网：在途车辆保留受阻计数与绕行进度。跨过惠灵顿大区边界时只换
    // 新行程的来源（时刻表数据 ↔ 本地生成器），路上的车照旧开完自己的行程。
    // 只有流程拒绝（不应发生）才整层重建。
    if(current&&(flip?current.switchRegion?.(game.track,scheduled):current.rebind?.(game.track))){
      if(flip){
        current.tripFeed?.close();
        current.tripFeed=scheduled?RallyRuntime.createTripFeed(globalThis.NZ_TRIPS):null;
        current.nextTrip=0;
        current.scheduled=scheduled;
      }
      current.tripRegion=region;
      trafficReplaySnapshot('window');
    }else{
    const rebuilding=!!current;
    clearTraffic();
    if(game.worldReplay?.enabled){
      if(!rebuilding)game.worldReplayRound++;
    }
    const ready=(x,z)=>!!stream?.tiles.get(tileKey(Math.floor(x/TILE),Math.floor(z/TILE)))?.h;
    const flow=RallyRuntime.createTraffic({track:game.track,resident:scheduled,massOf:type=>SPEC_BASE[type].mass,lanePath:roamLanePath,
      random:mulberry32((stageSeed^0x1f2c5873)>>>0),ready,nearby:citySamplesNear,
      detailLimit:isPhone?32:RallyRuntime.trafficCapacity,
      addresses:trafficAddresses(NATIONS.nz),
      onEvent:event=>{if(game.worldReplay?.enabled)game.worldReplayEvents.push(event)}});
    flow.scheduled=scheduled;
    if(scheduled){
      flow.tripFeed=RallyRuntime.createTripFeed(globalThis.NZ_TRIPS);
      flow.nextTrip=0;
    }
    flow.view=trafficView();
    game.traffic=flow;
    trafficReplaySnapshot(rebuilding?'window':'world-create');
    }
  }
  const flow=game.traffic,time=game.race.signalTime;
  if(game.worldReplay?.enabled)game.worldReplayEvents=[];
  flow.tripRegion=region;
  if(flow.tripFeed&&flow.elapsed>=flow.nextTrip){
    checkTripStartup(flow);
    const {x,z}=game.car.position;
    flow.tripFeed?.sample({centres:[{x,z}],flow,utc:Date.now(),version:1,seconds:flow.elapsed,
      valid:(_,stamp)=>game.traffic===flow&&game.track===flow.track&&settings.traffic==='live'&&flow.elapsed-stamp<2.5});
    flow.nextTrip=flow.elapsed+2;
  }
  flow.tick(dt,time,game.car,settings.traffic,demo.on&&nav.active?nav.pilot?.crossing:null,
    {hour:flow.tripFeed?RallyRuntime.localHour(Date.now()):worldHour(),rain:weather?.rain,wet:weather?.wet});
  const events=game.worldReplayEvents;
  if(events?.length)trafficReplaySnapshot('lifecycle',events);
  trafficReplaySnapshot();
  game.worldReplayEvents=null;
}

function renderTraffic(){
  const flow=game.traffic;
  if(!flow?.view||flow.role==='solo'&&flow.track!==game.track)return;
  flow.selectVisible(flow.view.visibility(game.camera),game.car.position,params.get('farTraffic')==='1');
  flow.view.render(flow.rendered,game.car.position,game.race.signalTime,cityLight.lamps,cityLight.popupTravel);
}

function prepareTrafficMotion(car,sampleWheels){
  const near=game.track.nearest(car.position.x,car.position.z,car.trackIndex,car.refY);
  car.trackIndex=near.index;car.distance=near.distance;
  car.refY=car.position.y;
  const ctl={steer:0,throttle:0,brake:car.age>.35?.48:0,handbrake:false};
  return prepareRivalMotion({car,ctl,sampleWheels,netAssists:{manual:false,esc:0,tc:0,abs:true}});
}

// The host alone creates journeys, queues, stops and contact bodies. The
// replica uses only confirmed events and absolute, interpolated transforms.
function roadEvent(w,event){
  if(game.roadWorld!==w)return;
  if(event.type==='remove')w.removed.set(event.id,event.reason);
  if(event.type==='spawn'||event.type==='remove'){
    if(game.worldReplay?.enabled)w.replayEvents.push(event);
    if(!event.serviceId)return;
  }
  const item={...event,tick:w.clock.tick};
  w.pendingEvents.push(item);
  if(item.type==='collision'){
    game.traffic?.profiles?.record(item.tripId??w.clock.round+'/'+item.id,item);
    trafficReplaySnapshot('collision',[item]);
  }
  w.events.push(item);
  if(w.events.length>512)w.events.shift();
}
function startRoadTraffic(w,message){
  const clientTrips=!message.resident&&!!globalThis.NZ_TRIPS;
  w.signalOffset=Number.isFinite(message.residentSeconds)?message.residentSeconds:
    clientTrips?Math.floor(message.room.epoch/1000)%86400:0;
  Object.assign(w,{resident:(message.resident===true||clientTrips)&&w.host,nextResident:0,events:[],pendingEvents:[],replayEvents:[],removed:new Map(),
    contactAt:new Map(),bytes:0,sendBase:false});
  if(w.host)w.onDriverContact=(a,b)=>{
    const key='driver/'+a+'/'+b,last=w.contactAt.get(key);
    w.contactAt.set(key,w.clock.tick);
    if(last!=null&&w.clock.tick-last<=2)return;
    const event={type:'driver-contact',eventId:w.clock.round+'/'+w.clock.tick+'/'+key,seats:[a,b]};
    roadEvent(w,event);
    trafficReplaySnapshot('collision',[event]);
  };
  if(w.host)w.streams=RallyRuntime.roadStreams(message.round,bytes=>{
    net.ws.send(bytes);
    w.bytes+=bytes.length;
  });
  else w.reader=RallyRuntime.roadReader(message.round,{validType:type=>Object.hasOwn(CAR_SPECS,type)});
  const flow=game.traffic=roomTraffic({role:w.host?'host':'replica',round:message.round,
    seed:message.seed,resident:w.resident,windows:w.windows,current:()=>game.roadWorld===w,onEvent:e=>roadEvent(w,e)});
  if(w.host&&clientTrips)flow.tripFeed=RallyRuntime.createTripFeed(globalThis.NZ_TRIPS);
  // A world-graph edge number is never an index in the local scene.
  flow.view=trafficView((x,z,i,y)=>contactHeight(x,z,game.track.nearest(x,z,-1,y).index,y));
  if(params.get('worldReplay')==='1'){
    game.worldReplay??=RallyRuntime.createWorldRecorder({enabled:true});
    trafficReplaySnapshot('world-create',[]);
  }
}
function advanceRoadTraffic(w,dt){
  const flow=game.traffic;
  if(flow.bindWindows())trafficReplaySnapshot('window',[]);
  if(w.resident&&net.environment.traffic!=='off'&&w.clock.seconds>=w.nextResident&&net.ws?.bufferedAmount<65536){
    const centres=w.players.filter(p=>!p.challengeAi&&p.car?.position).map(({car:{position:{x,z}}})=>({x,z}));
    if(flow.tripFeed){
      checkTripStartup(flow);
      const env=net.environment;
      if(!flow.tripFeed)w.resident=false;
      flow.tripFeed?.sample({centres,flow,utc:env.serviceUtc,version:env.serviceEpoch,seconds:w.clock.seconds,
        valid:(version,stamp)=>game.roadWorld===w&&game.traffic===flow&&net.environment.traffic!=='off'&&
          version===net.environment.serviceEpoch&&w.clock.seconds-stamp<2.5});
    }else if(centres.length)netSend({t:'residentNear',round:w.clock.round,centres,extensions:flow.residentRequests()});
    w.nextResident=w.clock.seconds+2;
  }
  flow.tickPlayers(dt,w.clock.seconds+(w.signalOffset||0),w.players,net.environment.traffic,net.environment);
  if(w.replayEvents.length)trafficReplaySnapshot('lifecycle',w.replayEvents.splice(0));
  for(const [key,t] of w.contactAt)if(t<w.clock.tick-120)w.contactAt.delete(key);
  const candidates=RallyRuntime.trafficContactCandidates(w.players,flow.cars);
  if(!candidates.length)return;
  const prepare=(car,sampleWheels)=>{
    const {x,y,z}=car.position;
    const tr=w.windows.values().reduce((a,b)=>{
      const d=t=>Math.hypot(t.physicsWindow.x-x,t.physicsWindow.z-z);
      return d(a)<d(b)?a:b;
    });
    car.refY=y;
    car.trackIndex=tr.nearest(x,z,-1,y).index;
    const driver={car,track:tr,index:car.trackIndex,assists:{manual:false,esc:0,tc:0,abs:true}};
    return RallyRuntime.roadMotion(driver,{steer:0,throttle:0,brake:car.age>.35?.48:0,handbrake:false},
      dt,game.simulation,null,1,sampleWheels);
  };
  const contact=e=>{
    const key=e.otherKind+'/'+e.otherId+'/'+e.id+'/'+e.generation;
    const last=w.contactAt.get(key);
    w.contactAt.set(key,w.clock.tick);
    if(last!=null&&w.clock.tick-last<=2)return;
    roadEvent(w,{...e,eventId:w.clock.round+'/'+w.clock.tick+'/'+key});
  };
  w.trafficStep=RallyRuntime.trafficBodyContacts(w.players,candidates,game.simulation,prepare,contact);
}
function publishRoadTraffic(w,force,target){
  if(!w.host||!w.streams||w.promoting)return;
  if(net.ws?.readyState!==1||net.ws.bufferedAmount>65536){w.sendBase=true;return}
  const peers=net.members.filter(m=>m.id!==net.id).map(({id,away})=>{
    const driver=w.players.find(p=>p.id===id);
    const position=driver?.car.position||RallyRuntime.ROAD_MEETINGS[net.config.meeting];
    return {id,away,position,windowVersion:driver?.track?.mapVersion??'joining'};
  });
  const environment={version:net.environment.version,climate:w.climate.save()};
  w.streams.send({tick:w.clock.tick,peers,rows:game.traffic.cars,environment,
    events:target==null?w.pendingEvents:[],force,target,reason:id=>w.removed.get(id)||'range'});
  roadSaveStandby(w);
  if(target==null){
    w.pendingEvents.length=0;
    w.removed.clear();
    w.sendBase=false;
  }
}
function receiveRoadTraffic(w,data){
  const result=w.reader.accept(data);
  if(!result){
    if(w.reader.needsBase&&performance.now()>(w.requestAt||0)){
      netRoomCommand('roadBase');w.requestAt=performance.now()+600;
    }
    return;
  }
  if(result.tick>w.clock.tick){
    w.clock.accept({round:w.clock.round,tick:result.tick,environmentVersion:w.clock.environmentVersion});
    game.race.signalTime=w.clock.seconds+(w.signalOffset||0);
    game.race.worldTick=w.clock.tick;
  }
  if(result.kind==='base'){
    w.climate.restore(w.reader.environment?.climate);
    w.continuity.baseline(result.tick);
    if(w.observing)confirmRoadSeat(w,{players:[],tick:w.lastTick});
  }
  updateRoadClimate(w);
  w.bytes+=data.byteLength;
  w.events.push(...result.events);
  if(w.events.length>512)w.events.splice(0,w.events.length-512);
  if(result.events.length)trafficReplaySnapshot('lifecycle',result.events);
}
function sampleRoadTraffic(w){
  if(w.reader.tick<0)return;
  const tick=Math.min(w.reader.tick,w.lastTick-6+Math.min(6,(performance.now()-w.receivedAt)*.06));
  game.traffic.apply(w.clock.round,w.reader.sample(tick));
}
