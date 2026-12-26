// Only a stopped driver in a terminal lane may board. The race stays paused
// through both the film and the road transfer, whichever finishes last.
function nzFerryService(){
  const board=$('ferry-board'),film=$('ferry-film'),skip=$('ferry-skip');
  const timeline=$('ferry-timeline'),leg=$('ferry-leg');
  const keycap=board.querySelector('kbd');
  let voyage=null,lastPrompt='';
  const label=port=>t('ferry.'+port.port);
  const other=port=>NZ_FERRY_PORTS.find(p=>p!==port);
  function dock(){
    if(game.track?.nation!=='nz'||!game.track.roam||game.race?.state!=='racing'||
       !game.race.canTeleport()||game.replay.active||driveGarage||openFlyout||game.photo?.active||
       $('panel').classList.contains('open')||tyreMenuVisible()||assistMenuVisible())return;
    const {x,z}=game.car.position;
    return NZ_FERRY_PORTS.find(p=>Math.hypot(x-p.driveX,z-p.driveZ)<32||
      Math.hypot(x-p.x,z-p.z)<24);
  }
  const stopped=()=>Math.hypot(game.car.speed,game.car.lateral||0)<1.25;
  function update(){
    const port=dock();
    if(!port){board.hidden=true;return false}
    const ready=stopped();
    const prompt=t(ready?'ferry.board':'ferry.slow',{to:label(other(port))});
    if(prompt!==lastPrompt){
      board.firstElementChild.textContent=prompt;
      lastPrompt=prompt;
    }
    const pad=game.input.usingPad;
    const shortcut=pad?padLegend(vehiclePadBindings().quick,homeConfirmKeys().padFamily||'generic'):'E';
    if(keycap.textContent!==shortcut)keycap.textContent=shortcut;
    board.disabled=!ready;
    board.hidden=false;
    if(ready&&game.input.consume('KeyE')){boardShip();return true}
    return false;
  }
  function finish(job,landed){
    if(job!==voyage)return;
    voyage=null;
    cancelAnimationFrame(job.frame);
    clearTimeout(job.timeout);
    film.close();
    document.body.classList.remove('sailing');
    job.movie?.dispose();
    cameraSnap=true;
    game.race.resume();
    game.race.message(landed?t('ferry.arrive',{to:label(job.to)}):t('ferry.fail'),3);
    game.audio.beep(landed?480:195,.25);
  }
  function syncSkipLabel(){
    if(!voyage)return;
    const {confirm,back,padFamily}=homeConfirmKeys();
    const keys=padFamily?confirm+' / '+back+' · ':'';
    skip.textContent=keys+t(voyage.skip?'ferry.cancel':'ferry.skip');
  }
  function skipFilm(){
    if(!voyage)return;
    if(voyage.landed){finish(voyage,true);return}
    if(voyage.skip){finish(voyage,false);return}
    voyage.skip=true;
    syncSkipLabel();
  }
  function boardShip(){
    const from=dock();
    if(!from||voyage||!stopped())return;
    const to=other(from);
    const job=voyage={from,to,landed:false,skip:false,time:0};
    board.hidden=true;
    game.race.pause();
    try{
      closeAssistMenu();
      closeTireMenu();
      if(nav.active||nav.expanding)navClear();
      document.body.classList.add('sailing');
      $('ferry-journey').textContent=label(from)+' → '+label(to);
      syncSkipLabel();
      timeline.setAttribute('aria-label',t('ferry.crossing'));
      film.showModal();
      job.movie=nzFerryFilm(from,to);
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)skipFilm();
      let prev=performance.now(),phase='';
      function animate(now){
        if(voyage!==job)return;
        try{
          job.time+=clamp((now-prev)*.001,0,.2);
          prev=now;
          const done=job.skip||job.time>=14.6;
          if(done&&job.landed){finish(job,true);return}
          const step=job.movie.draw(job.skip?14.6:job.time,job.landed);
          if(phase!==step){
            phase=step;
            leg.textContent=t('ferry.'+step,{to:label(to)});
            film.dataset.leg=step;
          }
          timeline.value=done?.96:Math.min(.96,job.time/14.6);
          job.frame=requestAnimationFrame(animate);
        }catch(error){console.error(error);finish(job,job.landed)}
      }
      animate(prev);
      if(voyage!==job)return;
      // Load while the ship is under way. If the destination is unavailable,
      // the national engine retains/restores the original road window.
      job.timeout=setTimeout(()=>finish(job,job.landed),90000);
      NATIONS.nz.teleport(to.exitX,to.exitZ,null,()=>voyage===job,null,
        {stayPaused:true,maxDistance:32}).then(ok=>{
          if(!ok){finish(job,false);return}
          job.landed=true;
          if(job.skip)finish(job,true);
        }).catch(error=>{console.warn(error);finish(job,false)});
    }catch(error){console.error(error);finish(job,false)}
  }
  board.onclick=boardShip;
  skip.onclick=skipFilm;
  film.oncancel=e=>{e.preventDefault();skipFilm()};
  film.onkeydown=e=>{
    e.stopPropagation();
    if(['Space','Escape'].includes(e.code)){
      e.preventDefault();
      if(!e.repeat)skipFilm();
    }
  };
  return {update,syncSkipLabel,get active(){return !!voyage}};
}
