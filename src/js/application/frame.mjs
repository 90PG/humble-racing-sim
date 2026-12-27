import {clamp} from '../simulation/math.mjs';

// Background tabs can suspend animation frames. Retire the other callback
// when the first one arrives, so suspended frames do not accumulate.
export function scheduleFrame(callback,timeout=50,clock=globalThis){
  let done=false;
  function run(time){
    if(done)return;
    done=true;
    clock.clearTimeout(timer);
    clock.cancelAnimationFrame(frame);
    callback(time);
  }
  const frame=clock.requestAnimationFrame(run);
  const timer=clock.setTimeout(()=>run(clock.performance.now()),timeout);
}

// Recover a short main-thread stall over several renders. Only the running
// road host owns this time. Never replay a tab suspension or a previous room.
export function createRoadFrameTime(){
  let previous=null,pending=0;
  return (clock,elapsed)=>{
    if(clock?.paused)clock=null;
    const active=clock&&clock===previous&&elapsed<.5;
    previous=clock;
    const available=active?Math.min(.5,pending+elapsed):elapsed;
    const dt=clamp(available,0,.05);
    pending=active?available-dt:0;
    return dt;
  };
}

export function createFrameLoop({input,race,replay,meter,scene,stream,shortcuts,pausedByHost,roadHostClock,sceneIdle,
  schedule=scheduleFrame,now=performance.now(),onError}){
  let last=now;
  const time=meter.time;
  const hostTime=createRoadFrameTime();

  function advance(now){
    meter.tick(now);
    const elapsed=Math.max(0,(now-last)/1000);
    const dt=Math.min(elapsed,.05);
    last=Math.max(last,now);
    if(replay.active){
      hostTime(null,0);
      if(replay.controller){
        input.update(dt);
        replay.controller(input);
        if(!replay.active)return;
      }
      const focus=replay.tick(dt);
      scene.camera(dt,focus);
      stream.preview(focus);
      scene.shadow();
      scene.render(time);
      return;
    }

    time('input',()=>input.update(dt));
    time('shortcuts',shortcuts);
    const frozen=pausedByHost(),paused=race.state==='paused'||frozen;
    const running=!paused||race.personalMap&&!frozen;
    const raceDt=hostTime(running?roadHostClock?.():null,elapsed);
    if(running)time('race',()=>race.update(raceDt));
    if(!paused){
      time('weather',()=>scene.weather(dt));
      time('visual',()=>scene.visual(dt,input.state));
      replay.capture();
      time('props',()=>scene.props(dt,now));
      time('camera',()=>scene.camera(dt));
    }
    // A paused driver can teleport. Prepare the new map before resuming.
    stream.update(time,race.state==='racing'?6:14);
    // 主菜单盖着时场景完全不可见：输入、物理与瓦片流照跑（出发零等待、联机世界不冻结），
    // 视觉管线整段跳过——与暂停同款的省电姿态，也免得菜单底下白白渲染一座城。
    if(sceneIdle?.()){
      // Garage throttle, release and voice cleanup still need the audio clock.
      if(!paused&&race.state==='title')time('audio',()=>scene.audio(input.state,false));
      return;
    }
    if(paused)return;
    time('particles',()=>scene.particles(dt));
    time('audio',()=>scene.audio(input.state,race.state==='racing'||race.state==='countdown'));
    time('hud',scene.hud);
    time('shadow',scene.shadow);
    time('render',()=>scene.render(time));
  }

  function frame(now){
    try{advance(now)}catch(error){onError(error)}
    finally{
      try{input.end()}catch(error){onError(error)}
      finally{schedule(frame)}
    }
  }
  return ()=>schedule(frame);
}
