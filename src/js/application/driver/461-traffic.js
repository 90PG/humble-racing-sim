function trafficAvailable(){
  const track=game.track;
  return !!(track?.roam&&track.nation==='nz'&&track.streets?.traffic&&!game.stageDef?.circuitTrack&&!net.on);
}
function clearTraffic(){
  game.traffic?.view.dispose();
  game.traffic=null;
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
  let row=0,points=[],index=0,street;
  for(const id of nation.resident){
    const cached=nation.addrPacks.get(id);
    if(cached){seedBusTermini(cached);pending.push(cached)}
    else nation.loadAddrPack(id).then(pack=>{if(pack){seedBusTermini(pack);pending.push(pack)}});
  }
  return (budget,add)=>{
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
      random:mulberry32((stageSeed^0x1f2c5873)>>>0),ready,nearby:citySamplesNear,
      addresses:trafficAddresses(NATIONS.nz)});
    flow.view=RallyRuntime.trafficMeshes({T,scene:game.scene,models:game.car.models,shapes:CAR_SHAPES,
      shadow:contactShadow(),
      ground:contactHeight,capacity:RallyRuntime.trafficCapacity,
      regions:typeof NZ_INDEX!=='undefined'?NZ_INDEX:[]});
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
