// Bind legacy scene, menu and network services once. Track, car and role can
// change between rounds, so the controller reads them at the point of use.
function makeRace(){
  const display=RallyRuntime.raceDisplay($,fmt);
  return new RallyRuntime.RaceController({
    after:(fn,ms)=>setTimeout(fn,ms),
    get driver(){return game.demo},
    get audio(){return game.audio},
    world:{
      get track(){return game.track},
      get car(){return game.car},
      get stage(){return game.stageDef},
      get fast(){return params.has('fast')},
      get autoTour(){return settings.autoTour},
      get nextName(){const st=STAGES[(game.stageIndex+1)%STAGES.length];return st.id?tOr('stage.'+st.id+'.name',st.name):st.name},
      nextStage:()=>nextStage(true),
      resetReplay:()=>game.replay?.reset(),
      warm:()=>demoPlanWarm(),
      drive:dt=>updateCar(dt),
    },
    grid:{
      dispose(){rivalsDispose();if(game.traffic)clearTraffic()},
      build(){
        if(net.on&&net.pl&&netFleetBuild(net.pl))return game.rivals;
        return raceModeWanted()?rivalsBuild():null;
      },
      go:()=>rivalsGo(),
      advance:dt=>updateRivals(dt,true),
      settle:(time,pred)=>rivalsSettleRemaining(time,pred),
      project:time=>rivalPaceRemain(playerRaceProgress(),time,game.car.speed),
      over:()=>rivalsRaceOver(),
      order(){rivalsOrder();return game.rivals.standings},
    },
    network:{
      get on(){return net.on},
      get guest(){return net.on&&net.role==='guest'},
      get host(){return net.on&&net.role==='host'},
      get id(){return net.id},
      get hostPaused(){return net.hostPaused},
      get frozen(){return net.on&&(net.recovering||net.hostAway||net.hostPaused)},
      menuPause:paused=>netMenuPause(paused),
      resetCar:()=>net.resetSeq++,
      sendFinish:rows=>netSendFinish(rows),
      frame:dt=>netRaceFrame(dt),
      interpolate:dt=>netGuestFrame(dt),
      input:dt=>netGuestInput(dt),
    },
    lesson:{
      get active(){return typeof lesson!=='undefined'&&!!lesson},
      exit(){if(typeof exitLesson==='function')exitLesson()},
      update:(race,dt,x,z)=>updateLesson(race,dt,x,z),
    },
    records:{
      time:()=>bestTime(),
      splits:()=>bestSplits(),
      save(time,splits,trajectory){
        if(!personalBests.save(game.stageDef.id,stageSeed,settings.car,time,splits,trajectory))return false;
        if(!game.demo.on&&typeof refreshGhost==='function')refreshGhost();
        updateStageUI();
        return true;
      }
    },
    view:{
      ...display,
      open(){
        cameraSnap=true;
        menuShow(null);
        $('hud').classList.add('on');
      },
      reset(){
        display.reset();
        if(game.ghost)game.ghost.root.visible=false;
      },
      pause:()=>pauseShow(),
      hideMenu:()=>menuShow(null),
      results:()=>menuShow('finish'),
      message(text,paused){
        display.message(text);
        if(paused)bigMap?.status(text);
      },
      ghost:(time,index)=>RallyRuntime.showGhost(game.ghost,game.ghostTraj,time,index),
    },
    roam:{
      advance(dt){
        if(window.WELLINGTON_HD&&game.track.nation==='nz'&&updateNzCircuitArrival(dt))return true;
        if(game.track.nation==='nz')updateTraffic(dt);
        if(game.track.nation){
          const region=NATIONS[game.track.nation];
          region.tickT=(region.tickT||0)+dt;
          if(region.tickT>1){region.tickT=0;region.tick()}
        }
        return false;
      },
      inWater:car=>cityCarInWater(car),
      inside:(x,z)=>cityInside(x,z),
      navigate(dt){navUpdate(dt);soakTick(dt)},
    },
  });
}
