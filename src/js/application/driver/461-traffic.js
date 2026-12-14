function trafficAvailable(){
  const track=game.track;
  return !!(track?.roam&&track.nation==='nz'&&track.streets?.traffic&&!game.stageDef?.circuitTrack&&!net.on);
}
function clearTraffic(){
  game.traffic?.view.dispose();
  game.traffic=null;
}
function updateTraffic(dt){
  if(settings.traffic==='off'||!trafficAvailable()){
    if(game.traffic)clearTraffic();
    return;
  }
  if(game.traffic?.track!==game.track){
    clearTraffic();
    const ready=(x,z)=>!!stream?.tiles.get(tileKey(Math.floor(x/TILE),Math.floor(z/TILE)))?.h;
    const flow=RallyRuntime.createTraffic({track:game.track,massOf:type=>SPEC_BASE[type].mass,lanePath:roamLanePath,
      random:mulberry32((stageSeed^0x1f2c5873)>>>0),ready,nearby:citySamplesNear});
    flow.view=RallyRuntime.trafficMeshes({T,scene:game.scene,models:game.car.models,shapes:CAR_SHAPES,
      shadow:contactShadow(),
      ground:contactHeight,capacity:RallyRuntime.trafficCapacity});
    game.traffic=flow;
    game.post?.prepare?.(flow.view.meshes);
  }
  const flow=game.traffic,time=game.race.signalTime;
  flow.tick(dt,time,game.car,settings.traffic,demo.on&&nav.active?nav.pilot?.crossing:null,
    {hour:worldHour(),rain:weather?.rain,wet:weather?.wet});
}

function renderTraffic(){
  const flow=game.traffic;
  if(!flow||flow.track!==game.track)return;
  flow.selectVisible(flow.view.visibility(game.camera));
  flow.view.render(flow.rendered,game.car.position,game.race.signalTime,cityLight.lamps);
}

function prepareTrafficMotion(car,sampleWheels){
  const near=game.track.nearest(car.position.x,car.position.z,car.trackIndex,car.refY);
  car.trackIndex=near.index;car.distance=near.distance;
  car.refY=car.position.y;
  const ctl={steer:0,throttle:0,brake:car.age>.35?.48:0,handbrake:false};
  return prepareRivalMotion({car,ctl,sampleWheels,netAssists:{manual:false,esc:0,tc:0,abs:true}});
}
