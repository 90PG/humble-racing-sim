// Room control only. The relay never steps cars, weather or the simulation clock.
const times=['day','dawn','morning','dusk','night','late','cycle','live'];
const weather=['dry','cloudy','wet','rain','auto','live'];
const valid={
  time:v=>times.includes(v), weather:v=>weather.includes(v),
  meeting:v=>['lambton','hutt','porirua','carterton'].includes(v),
  traffic:v=>['auto','off','light','normal','busy'].includes(v),
  skill:v=>['rookie','amateur','pro'].includes(v),
  laps:v=>Number.isInteger(v)&&v>=1&&v<=9,
  ai:v=>Number.isInteger(v)&&v>=0&&v<=7,
};
export function roomConfig(mode,patch={},base){
  const cfg=base?{...base}:mode==='road'
    ?{time:'day',weather:'dry',meeting:'lambton',traffic:'auto'}
    :{time:'day',weather:'dry',laps:3,skill:'amateur',ai:0};
  if(!patch||Array.isArray(patch)||typeof patch!=='object')return null;
  for(const [key,value] of Object.entries(patch)){
    if(!Object.hasOwn(cfg,key)||!valid[key](value))return null;
    if(mode!=='road'&&key==='weather'&&['live','auto'].includes(value))return null;
    if(mode!=='road'&&key==='time'&&['late','cycle','live'].includes(value))return null;
    cfg[key]=value;
  }
  return cfg;
}
export function invalidateLobby(room){
  if(!room.meta||room.state==='racing')return;
  clearTimeout(room.loadTimer);
  room.state='lobby';
  room.preparing=null;
  room.version++;
  for(const m of room.members.values()){
    m.ready=m.loaded=false;
    m.catchup=null;
    m.resource='';
  }
}
export function tentativeGrid(room,ai,cleanCar,cleanName){
  const slots=[...room.members.values()].map(({id,car,name,paint,manual,esc,tc,abs},slot)=>
    ({slot,id,type:car,name,paint,ai:false,manual,esc,tc,abs}));
  const count=Math.min(room.config.ai||0,8-slots.length);
  if(count&&(!Array.isArray(ai)||ai.length!==count))return;
  for(let i=0;i<count;i++){
    const slot=slots.length;
    slots.push({slot,id:220+i,type:cleanCar(ai[i]?.type),name:cleanName(ai[i]?.name),paint:slot,ai:true});
  }
  return slots;
}
const loadMs=Math.min(30000,Math.max(1,Number(process.env.RELAY_LOAD_MS)||30000));
export function watchLoading(room,notify){
  clearTimeout(room.loadTimer);
  const target=room.preparing;
  room.loadTimer=setTimeout(()=>{
    if(!target||target!==room.preparing)return;
    const missing=[...room.members.values()].filter(m=>!m.loaded)
      .map(({id,resource})=>({id,resource:resource||'map'}));
    notify({t:'loadTimeout',round:target.round,version:target.version,missing});
  },loadMs);
  room.loadTimer.unref();
}

// Only the host can turn a loaded observer into a driver. Identity always
// comes from the socket. An old confirmation dies with its connection.
export function roadControl(room,m,msg,{fail,announce,toHost}){
  const {t,round}=msg;
  if(room.state!=='racing')return fail('state');
  if(round!==room.round)return fail('round');
  if(t==='roadAdmit'){
    if(m.id!==room.host)return fail('host');
    const p=room.members.get(msg.id);
    if(!p?.sock||p.loaded||!p.catchup||room.paused)return fail('state');
    p.loaded=true;
    p.resource='';
    p.catchup=null;
    return announce();
  }
  if(t==='roadMeet'){
    if(!m.loaded||room.paused)return fail('state');
    return toHost({t,round,id:m.id});
  }
  if(t==='roadReady'){
    if(m.loaded)return fail('state');
    if(msg.build!==room.meta.build)return fail('build');
    const {tick,base}=msg;
    if(!Number.isSafeInteger(tick)||tick<0||!Number.isSafeInteger(base)||base<=0)return fail('config');
    m.catchup={tick,base};
    m.resource='space';
    return toHost({t,round,id:m.id,tick,base});
  }
}
export function lobbyControl(room,m,msg,services){
  const {all,fail,remove,announce,cleanCar,cleanName,physOf,details,seed}=services;
  const {t}=msg;
  if(['start','prepare','cancel','wait','roomConfig','kick','finish','hostPause','environment'].includes(t)&&m.id!==room.host)
    return fail('host');
  if(t==='start')return fail('state'); // Only the relay commits a prepared grid.
  if(t==='environment'){
    if(room.state!=='racing'||room.meta.mode!=='road')return fail('state');
    if(msg.round!==room.round)return fail('round');
    if(msg.version!==room.version)return fail('stale');
    const config=roomConfig('road',msg.config,room.config);
    if(!config||!msg.config||!Object.keys(msg.config).length||Object.hasOwn(msg.config,'meeting')||
      !Number.isSafeInteger(msg.tick)||msg.tick<0||msg.tick>0xffffffff-180)return fail('config');
    room.config=config;
    room.version++;
    all({t,round:room.round,...details(room),start:msg.tick+180});
    return;
  }
  if(t==='hostPause'||t==='finish'){
    if(room.state!=='racing')return fail('state');
    if(msg.round!==room.round)return fail('round');
    if(t==='hostPause'){
      if(typeof msg.paused!=='boolean')return fail('config');
      room.paused=msg.paused;
      return all({t:'hostPause',round:room.round,paused:room.paused});
    }
    room.state='lobby';
    room.paused=false;
    room.finish={t:'finish',round:room.round,rows:Array.isArray(msg.rows)?msg.rows.slice(0,8):[]};
    all(room.finish);
    invalidateLobby(room);
    return announce();
  }
  if(room.state==='racing')return fail('state');
  if(msg.version!==room.version)return fail('stale');
  if(room.state==='loading'){
    if(!['loaded','loading','cancel','wait'].includes(t))return fail('state');
    if(msg.round!==room.preparing.round)return fail('round');
    if(t==='cancel'){
      invalidateLobby(room);
      return announce();
    }
    if(t==='wait')return watchLoading(room,all);
    if(msg.build!==room.meta.build)return fail('build');
    if(t==='loading'){
      if(!m.loaded)m.resource=String(msg.resource||'map').slice(0,40);
    }else{
      m.loaded=true;
      m.resource='';
    }
    if([...room.members.values()].every(p=>p.loaded&&p.sock)){
      clearTimeout(room.loadTimer);
      room.state='racing';
      room.finish=null;
      room.paused=false;
      room.round=room.preparing.round;
      room.start={...room.preparing,t:'start'};
      room.preparing=null;
      all(room.start);
    }
    return announce();
  }
  switch(t){
    case 'roomConfig':{
      const changed=roomConfig(room.meta.mode,msg.config,room.config);
      if(!changed)return fail('config');
      room.config=changed;
      invalidateLobby(room);
      break;
    }
    case 'sync':{
      const update={name:cleanName(msg.name),car:cleanCar(msg.car),...physOf(msg)};
      if(Object.entries(update).some(([k,v])=>v!==m[k])){
        Object.assign(m,update);
        invalidateLobby(room);
      }
      break;
    }
    case 'kick':{
      const target=room.members.get(msg.id);
      if(!target||target===m)return fail('member');
      return remove(target);
    }
    case 'ready':
      if(msg.build!==room.meta.build)return fail('build');
      m.ready=msg.ready===true;
      break;
    case 'prepare':{
      if(![...room.members.values()].every(p=>p.ready&&p.sock))return fail('ready');
      const slots=tentativeGrid(room,msg.ai,cleanCar,cleanName);
      if(!slots)return fail('config');
      room.state='loading';
      room.nextRound=(room.nextRound||0)+1;
      room.preparing={t:'prepare',round:room.nextRound,seed:seed(),
        ...details(room),stage:room.stage,tag:room.stageTag,laps:room.config.laps,skill:room.config.skill,slots};
      all(room.preparing);
      watchLoading(room,all);
      break;
    }
    default:return fail('state');
  }
  announce();
}

// WebSocket backpressure belongs to a single reader. Dictionary changes
// include all inserts and removals, and must pass even during a slow read.
export function roadOutbox(write,blocked,drain,now=Date.now){
  let driver,traffic,driverAt,trafficAt,scheduled=false;
  function flush(){
    scheduled=false;
    if(driver){write(driver);driver=null}
    if(traffic&&!blocked()){write(traffic);traffic=null}
    if(traffic)watch();
  }
  function watch(){
    if(scheduled)return;
    scheduled=true;
    drain(flush);
  }
  function push(frame){
    const kind=frame[1];
    if(kind!==3&&kind!==5){
      traffic=null;
      write(frame);
      return;
    }
    if(!blocked()&&!scheduled){write(frame);return}
    if(kind===3){driver=frame;driverAt=now()}
    else {traffic=frame;trafficAt=now()}
    watch();
  }
  return {push,
    get pending(){return Number(!!driver)+Number(!!traffic)},
    get bytes(){return (driver?.byteLength||0)+(traffic?.byteLength||0)},
    get oldestMs(){
      return driver||traffic?Math.max(0,now()-Math.min(driver?driverAt:Infinity,traffic?trafficAt:Infinity)):0;
    }};

}
