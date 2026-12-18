// 场地布景：从配置取区段和落点，再把组件挂到场景。道路与车辆物理不依赖此模块。
function circuitStation(m){
  const {samples,count,length}=game.track;
  const station=((m%length)+length)%length;
  let lo=0,hi=count;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(samples[mid].length<=station)lo=mid;else hi=mid;
  }
  return samples[samples[hi].length-station<station-samples[lo].length?hi:lo];
}
function circuitSectionContains(sections,length,side){
  return !sections||sections.some(({from,to,side:bank=0})=>
    length>=from&&length<=to&&(!bank||bank===side));
}
function circuitRunoffAt(x,z,near){
  const sample=near.sample;
  if(!sample||sample.deck)return null;
  const across=(x-sample.p.x)*sample.r.x+(z-sample.p.z)*sample.r.z;
  const edge=game.track.width*.5+1;
  if(Math.abs(across)<edge)return null;
  const strips=game.stageDef.venue?.runoff;
  if(!strips)return null;
  for(const strip of strips){
    const {from,to,side,width}=strip;
    if(sample.length<from||sample.length>to||(side&&Math.sign(across)!==side))continue;
    const taper=smooth(Math.min(sample.length-from,to-sample.length)/18);
    if(Math.abs(across)<edge+width*taper)return strip.kind;
  }
  return null;
}
function setCircuitRunoffTint(color,kind){
  if(kind==='paved')color.setHex(0x697577);
  else if(kind==='gravel')color.setHex(0xb4a38a);
}
function circuitSceneryClear(x,z,near){
  if(circuitRunoffAt(x,z,near))return false;
  const venue=game.stageDef.venue;
  const buildings=[...(venue.garages||[]),...(venue.stands||[])];
  for(const {at,offset,length} of buildings){
    const {p,t,r}=circuitStation(at);
    const dx=x-p.x,dz=z-p.z;
    if(Math.abs(dx*t.x+dz*t.z)<length*.5+8&&Math.abs(dx*r.x+dz*r.z-offset)<13)return false;
  }
  return true;
}
function circuitForestOptions(scn){
  return {...scn,...game.stageDef.venue?.forest};
}
function buildStaticCircuitRoadside(){
  const edge=game.stageDef.venue.edge,scn=circuitForestOptions(game.stageDef.scn);
  for(let k=0;k<Math.ceil(game.track.count/LONG_CHUNK);k++){
    const ctx=chunkCtx(k);
    if(edge)runNow(buildGuardrailChunk(ctx,edge));
    runNow(chunkTrees(ctx,scn));
    game.stageGroup.add(ctx.group);
    for(const obstacle of ctx.obs)obstacles.push(obstacle);
  }
}
function buildCircuitVenue(venue){
  const group=new T.Group();
  group.name='Circuit scenery';
  game.stageGroup.add(group);
  const kit=circuitBuildingKit(group);
  for(const stand of venue.stands||[])buildVenueModules(kit,stand,'stand');
  for(const garage of venue.garages||[])buildVenueModules(kit,garage,'garage');
  if(venue.pitLane)buildVenuePitLane(group,venue.pitLane);
  if(venue.pitWall)buildVenuePitWall(group,kit.materials.base,venue.pitWall);
  if(venue.peak)buildVenuePeak(group,venue.peak);
  if(venue.backdrop)buildVenueBackdrop(group,venue.backdrop);
}
