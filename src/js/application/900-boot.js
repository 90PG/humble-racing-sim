'use strict';
const nextFrame=()=>new Promise(resolve=>RallyRuntime.scheduleFrame(resolve,60));
// 构建标签（build.js 注入 window.BUILD = 源码提交 hash + 提交时间）：主菜单标题旁与参数面板底部各一处，
// 时间按访客本地时区显示。不显示流水号版本号——timecode+hash 才能对上是哪次提交
function buildTagText(){const b=window.BUILD;if(!b||!b.hash)return '';const d=new Date(b.time),p=n=>String(n).padStart(2,'0');return b.hash+' · '+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())}
function fillBuildTag(){const bt=buildTagText();if(!bt)return;const full=t('boot.builtFrom',{hash:window.BUILD.hash})+' · '+new Date(window.BUILD.time).toLocaleString();const hb=$('home-build');if(hb){hb.innerHTML='<b></b>';hb.firstChild.textContent=window.BUILD.hash;hb.appendChild(document.createTextNode(' · '+bt.slice(bt.indexOf('·')+2)));hb.title=full}const sb=$('spec-build');if(sb){sb.textContent=t('boot.buildShort',{tag:bt});sb.title=full}}

function startFrames(meter){
  const start=RallyRuntime.createFrameLoop({
    input:game.input,race:game.race,replay:game.replay,meter,
    shortcuts:handleShortcuts,
    pausedByHost:()=>net.on&&net.hostPaused,
    // 主菜单打开且未联机时冻结场景视觉管线（frame.mjs 用）；物理与瓦片流不受影响
    sceneIdle:()=>!$('home-screen').classList.contains('hidden')&&!net.on,
    roadHostClock:()=>game.roadWorld?.host&&net.fleetReady&&!net.recovering&&!net.hostAway?
      game.roadWorld.clock:null,
    scene:{
      camera(dt,focus){
        if(flying){updatePlaneCamera(dt);renderTraffic();return}
        updateCamera(dt,focus);renderTraffic();
      },shadow:updateShadowFrame,hud:updateHUD,
      weather:updateWeather,props:updateProps,
      // 飞行时汽车物理暂停（原地停放），玩家对象切到飞机（updatePlane 内部含 240Hz 固定子步）
      visual:(dt,state)=>{if(flying)updatePlane(dt);else game.car.updateVisual(dt,state)},
      particles:dt=>game.particles.update(dt),
      render:time=>game.post.render(time),
      audio(state,driving){
        if(flying){ // 飞机遥测映射进音频面：风噪跟空速、发动机负荷跟油门杆（转速假轴 700-3300）
          game.audio.update(plane.airspeed*1.5,plane.model.rpm,plane.throttle,0,driving,1,false,plane.brakeOn);
          return;
        }
        const car=game.car;
        game.audio.update(car.speed,car.rpm,state.throttleTarget??state.throttle,
          car.slip,driving,car.gear,car.shiftT>0,state.brake);
      }
    },
    stream:{
      preview(focus){if(stream)streamTick(focus)},
      update(time,budget){
        if(window.IMAGERY?.ok&&game.track?.cityMap)time('imagery',()=>window.IMAGERY.pump());
        if(stream){
          stream.budget=budget;
          time('stream',()=>streamTick());
        }
      }
    },
    onError(error){
      const errors=window.__frameErrs??=[];
      errors.push({
        t:new Date().toISOString().slice(11,19),msg:String(error?.message||error),
        at:(error?.stack||'').split('\n')[1]||''
      });
      if(errors.length>20)errors.shift();
      console.error('frame',error);
    }
  });
  start();
}

function bootStatus(percent,message){
  $('boot-fill').style.width=percent+'%';
  $('boot-msg').textContent=message;
}

function initialStage(){
  const id=(params.get('stage')||'').replace(/^jp-/,'japan-');
  const requested=STAGES.findIndex(s=>s.id===id&&!s.menuFallback&&stageAvailable(s));
  if(requested>=0)return requested;
  if(window.WELLINGTON_HD){
    const wellington=STAGES.findIndex(s=>(s.id==='wellington'||s.nation==='nz'&&s.nat?.id==='wellington')&&stageAvailable(s));
    if(wellington>=0)return wellington;
  }
  const allowed=s=>stageAvailable(s)&&siteStageOk(s);
  const saved=settings.stage||0;
  if(allowed(STAGES[saved]))return saved;
  const first=STAGES.findIndex(allowed);
  if(first>=0)return first;
  const fallback=STAGES.findIndex(s=>s.menuFallback&&stageAvailable(s));
  if(fallback>=0)return fallback;
  throw new Error(t('boot.noStage'));
}

async function prepareInitialStage(){
  const index=initialStage();
  let stage=STAGES[index];
  // Load the initial window at a shared location before fetching imagery.
  // Clone the stage so the regional catalogue keeps its original start point.
  if(stage.nation&&!stage.circuitTrack&&params.get('stage')===stage.id&&params.has('at')){
    const geo=SAT_GEO[stage.nation],location=coordQueryParse(params.get('at'),geo);
    if(geo?.aeqd&&location&&!location.world&&!coordOutOfBox(geo,location.lat,location.lon)){
      const {x,z}=coordLatLonToWorld(geo,location.lon,location.lat);
      const bounds=stage.nat.bounds;
      if(bounds&&x>=bounds[0]&&x<=bounds[2]&&z>=bounds[1]&&z<=bounds[3]){
        stage=STAGES[index]={...stage,nat:{...stage.nat,start:[x,z]}};
      }
    }
  }
  if(window.IMAGERY?.ok){
    const xy=stage.nation?stage.nat?.start:CITY_API.wellington?.start;
    if(xy){
      bootStatus(55,t('boot.decoding'));
      try{await window.IMAGERY.warmup(xy[0],xy[1])}
      catch(error){console.warn('影像预热失败',error)}
    }
  }
  if(!stage.cityMap)return index;
  try{
    const retry=document.createElement('button');
    retry.type='button';
    retry.className='btn';
    retry.textContent=t('boot.retryMap');
    retry.style.cssText='margin-top:16px;pointer-events:auto';
    retry.onclick=()=>{
      const url=new URL(location.href);
      url.searchParams.set('mapRetry',String(Date.now()));
      location.replace(url);
    };
    const slow=setTimeout(()=>$('boot-msg').after(retry),12000);
    try{
      await prepareStageMap(stage,message=>bootStatus(message===t('pause.build')?64:57,message));
      bootStatus(68,t('boot.layingStage'));
      await nextFrame();
      retry.remove();
    }catch(error){
      $('boot-msg').after(retry);
      throw error;
    }finally{clearTimeout(slow)}
    return index;
  }catch(error){
    homeMapRetryStage=index;
    homeMapError=t('boot.stageFail',{name:stage.name});
    console.warn('地图加载失败',error);
    const reason=error?.message||error;
    $('boot-msg').textContent=t('boot.mapFail',{reason});
    const fallback=STAGES.findIndex(s=>!s.cityMap&&stageAvailable(s));
    if(fallback<0)throw new Error(t('boot.noStageReason',{reason}));
    return fallback;
  }
}

function assembleGame(){
  game.car=makeCar();
  // Direct stage links construct landmarks before the player fleet exists.
  if(game.track.nation==='nz')wellingtonDealerReady(game.stageGroup,game.car.models);
  game.particles=makeParticles();
  game.input=makeInput();
  addEventListener('pagehide',event=>{
    if(!event.persisted&&game.roadWorld?.host&&!roadSaveStandby(game.roadWorld,true))
      netSend({t:'leave',reason:'lostWorld'});
  });
  game.audio=makeAudio();
  game.race=makeRace();
  game.replay=RallyRuntime.installReplay(game,{
    hint:replayHint,
    format:fmt,online:()=>net.on,onSeek:()=>{cameraSnap=true}
  });
  drawMap=buildMap();
  drawOverview=buildOverview();
  buildBigMap();
  bindUI();
  game.car.reset(game.track.startIndex??9,game.track.startPose);
  applyDriveMode();
  fillBuildTag();
}

function suggestHomeScreen(){
  if(!isTouch||navigator.standalone||matchMedia('(display-mode: standalone)').matches)return;
  try{
    if(localStorage.getItem('shanhai.a2hs'))return;
    setTimeout(()=>{
      if(game.race?.state==='racing')return;
      game.race?.message(t('boot.a2hs'),5);
      try{localStorage.setItem('shanhai.a2hs','1')}catch{}
    },2600);
  }catch{ /* Storage is optional in offline mode. */ }
}

function exposeRuntime(meter){
  window.__RALLY={
    get replayBytes(){return game.replay.bytes},
    get calibration(){
      const pool=game.prewarmer?.pool;
      return {completed:pool?.completed||0,failed:pool?.failures||0,
        active:pool?.running.size||0,cache:planCaps.cache.size};
    },
    renderer:game.renderer,scene:game.scene,camera:game.camera,car:game.car,
    race:game.race,input:game.input,audio:game.audio,settings,
    get track(){return game.track},
    get ghost(){return game.ghost},
    get ghostTraj(){return game.ghostTraj},
    get demo(){return demo},
    get props(){return propsAnim},
    get nations(){return NATIONS},
    get japan(){return NATIONS.japan},
    get roamRoads(){return ROAM_ROADS},
    get debug(){return meter},
    get stream(){return stream},
    get traffic(){return game.traffic},
    get roadsHidden(){return roadsHidden},
    setRoadsHidden,start:()=>game.race.start(),build:window.BUILD||null
  };
}

async function boot(){
  try{
    const meter=RallyRuntime.makeFpsMeter({
      game,params,isSafari,applyQuality,getStream:()=>stream,
      toggleRoads:()=>setRoadsHidden(!roadsHidden)
    });
    bootStatus(12,t('boot.renderer'));
    makeRenderer();
    await nextFrame();
    resize();
    bootStatus(35,t('boot.layingStage'));
    await window.localMaps?.beforeMap();
    loadStage(await prepareInitialStage());
    await nextFrame();
    bootStatus(70,t('boot.assembling'));
    assembleGame();
    const menuLink=homeUrlPage();
    const autoStart=!menuLink&&params.has('autostart')&&!homeMapError&&!game.stageDef.menuFallback;
    const startNow=autoStart&&game.track?.nation==='nz'&&game.track.roam&&game.race.state==='title';
    // Direct NZ links open the driving HUD immediately. Generate the
    // garage portraits when the home menu is actually opened.
    if(!startNow)menuShow('home');
    bindHomeUrl();
    if(stream?.parkStartPending){
      bootStatus(74,t('boot.layingStage'));
      await streamPrepareParkStart();
    }
    if(game.track?.nation==='nz'){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));
      geo.setAttribute('color',new T.BufferAttribute(new Float32Array(9),3));
      geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(6),2));
      const batch=nzStartupMeshes(geo);
      // Resolve linked material variants before accepting driving input.
      const renderer=game.renderer,target=renderer.getRenderTarget();
      try{
        if(renderer.compileAsync){
          game.scene.add(batch);
          renderer.setRenderTarget(game.post.sceneTarget);
          await renderer.compileAsync(game.scene,game.camera);
        }else game.post.prepare([batch]);
      }finally{
        batch.removeFromParent();
        for(const obj of batch.children)if(obj.isInstancedMesh)obj.dispose();
        geo.dispose();
        renderer.setRenderTarget(target);
      }
    }
    suggestHomeScreen();
    await nextFrame();
    // Build the traffic grid and audio graph before the first driving frame.
    if(startNow)game.race.start();
    if(startNow&&params.has('works')){
      try{await inspectNzWorks(Number(params.get('works')),params.get('view'))}
      catch(error){console.warn('NZ worksite preview',error)}
    }
    if(game.track?.nation==='nz'){
      // compileAsync does not draw the post-processing passes, shadow maps
      // or upload every texture. Submit the actual view under the loader,
      // without advancing the simulation or consuming driver input.
      updateWeather(0);
      updateCamera(0);
      if(startNow)updateHUD();
      updateShadowFrame();
      game.post.render();
      await nextFrame();
    }
    bootStatus(100,t('boot.ready'));
    startFrames(meter);
    setTimeout(()=>$('boot').classList.add('done'),250);
    setTimeout(()=>$('boot').classList.add('hidden'),850);
    exposeRuntime(meter);
    if(!autoStart&&!menuLink&&netV2Enabled()&&params.has('room'))openNetPanel();
    if(autoStart&&!startNow){
      const round=game.race.round;
      setTimeout(()=>{
        if(game.race.round===round&&game.race.state==='title')game.race.start();
      },300);
    }
  }catch(error){
    console.error(error);
    $('fatal').classList.remove('hidden');
    $('fatal').textContent=t('boot.fatal',{stack:error.stack||error});
    $('boot-msg').textContent=t('boot.failed');
  }
}
boot();
