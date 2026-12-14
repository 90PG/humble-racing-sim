// 新西兰站从全国路网驶入比赛，暂停或完赛后可返回赛道外的联络线。
const NZ_CIRCUIT_BY_ROAD=new Map(window.WELLINGTON_HD?
  STAGES.filter(st=>st.nation==='nz'&&st.circuitTrack).map(st=>[st.nat.road,st]):[]);

function nzCircuitRoamStage(raceStage){
  return window.WELLINGTON_HD&&raceStage?.real&&
    STAGES.find(st=>st.id==='nz-circuit-'+raceStage.id);
}

function updateNzCircuitArrival(dt){
  const road=ROAM_ROADS[game.track.samples[game.car.trackIndex]?.road];
  const circuit=road&&game.car.distance<=road.w*.5&&NZ_CIRCUIT_BY_ROAD.get(road.id);
  if(!circuit||Math.abs(game.car.speed)<2){
    game.race.nzArrival=null;
    return false;
  }
  if(game.race.nzArrival?.stage!==circuit)game.race.nzArrival={stage:circuit,time:0};
  if((game.race.nzArrival.time+=dt)<.65)return false;
  const index=STAGES.findIndex(st=>st.real&&st.id===circuit.nat.id);
  if(index<0)return false;
  loadStage(index);
  if(demo.on)setDriveMode(true,false);
  game.race.start();
  return true;
}

let nzCircuitReturning=false;
function syncNzCircuitReturn(){
  const show=!!nzCircuitRoamStage(game.stageDef)&&!net.on;
  for(const button of document.querySelectorAll('[data-action="nz-circuit-return"]')){
    button.classList.toggle('hidden',!show);
    button.disabled=nzCircuitReturning;
    button.textContent=nzCircuitReturning?t('nzmap.loading'):t('finish.returnNation');
  }
}

async function returnFromNzCircuit(){
  const from=game.stageDef,roam=nzCircuitRoamStage(from),state=game.race.state;
  if(!roam||nzCircuitReturning||net.on||(state!=='paused'&&state!=='finished'))return;
  nzCircuitReturning=true;
  syncNzCircuitReturn();
  try{
    await nationEnsureStage(roam);
    if(game.stageDef!==from||game.race.state!==state)return;
    loadStage(STAGES.indexOf(roam));
    game.race.start();
    const exit=ROAM_ROADS.find(road=>road.id===roam.nat.linkRoad);
    if(exit)game.car.reset(exit._end);
    game.race.message(t('nzmap.returned',{name:roam.id?tOr('stage.'+roam.id+'.name',roam.name):roam.name}),2.5);
  }catch(error){
    console.warn('返回全国地图失败',error);
    if(game.stageDef===from)game.race.message(t('nzmap.loadFail'),3);
  }finally{
    nzCircuitReturning=false;
    syncNzCircuitReturn();
  }
}
